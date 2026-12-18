import { useEffect, useState } from 'react';
import { matchBest, type MatchResult } from '../nlu/matcher';
import { pinyinMarks } from '../nlu/display';
import { speak } from '../speech/tts';
import { useRecognizer } from '../speech/useRecognizer';
import { appendLog } from '../game/log';
import { trayText, type Reply } from '../game/stall';
import { useHoldToTalk } from '../ui/useHoldToTalk';
import { MicButton } from '../ui/MicButton';
import { TextFallback } from '../ui/TextFallback';
import { villagerReply } from './villager';
import { meaningReply } from '../reading/meaning';
import { lookupSign } from '../reading/signs';
import { GATHERS, GEAR, ITEMS, SKILL_DEFS, JOBS, MISSIONS, QUESTS, STORY, VOCAB, thingName, useGame } from '../store/gameStore';
import { missionFor, missionHsk, progressOf as missionProgress } from '../quest/missions';
import { unintroduced, wordOf, levelLabel } from '../language/vocab';
import { saysAny } from '../nlu/phrase';
import { readingReply, safeExample, wantsLesson } from '../language/lesson';
import { lookupWord } from '../curriculum/lookup';
import { ArenaMenu } from '../arena/ArenaMenu';
import { BREW, DOCTOR_PRICES } from '../economy/pharmacy';
import { timeWeatherReply } from '../world/dayCycle';
import { hourZh } from '../npc/schedule';
import { clock } from '../combat/runtime';
import { answers, candidates, pickDue, reviewQuestion, type VocabEntry } from '../review/review';
import { longestMatch } from '../nlu/phrase';
import { currentStep } from '../story/story';
import type { NpcDef } from '../npc/NpcLayer';
import { jobOpening } from '../game/jobs';
import { BAG_DEFS, FRIENDS, TRADERS } from '../store/gameStore';
import { FRIEND_LEVELS, friendLevel } from '../npc/friendship';
import { assessPronunciation, type PronounceResult } from '../nlu/pronounce';
import { assistFor } from '../language/assist';
import { studyLevel } from '../curriculum/curriculum';

const INTENT_VI: Record<string, string> = {
  greet: 'chào', order: 'gọi món', correct: 'sửa món', cancel: 'bỏ món', set_qty: 'nói số lượng',
  ask_price: 'hỏi giá', ask_meaning: 'hỏi nghĩa', done: 'xong / tính tiền / đưa đồ', accept: 'đồng ý', eat: 'ăn', sell: 'bán', thanks: 'cảm ơn', unknown: 'không hiểu',
};

/** Khung hội thoại ở cuối màn hình: thế giới 3D và NPC vẫn hiện phía trên. */
export function DialoguePanel({ npc }: { npc: NpcDef }) {
  const rec = useRecognizer();
  const close = useGame((s) => s.closeDialogue);
  const stall = useGame((s) => s.stall);
  const storyAt = useGame((s) => s.story);
  const jobsDoneN = useGame((s) => s.jobs.done);
  const step = currentStep(storyAt, STORY, jobsDoneN);
  const myStep = step && step.npc === npc.id ? step : null;
  const parrot = npc.role === 'parrot';
  // Ôn tập: dân làng (60%) hoặc vẹt hỏi lại một từ đã gặp đến hạn ôn.
  const [quizNow, setQuiz] = useState<VocabEntry | null>(() => {
    if (myStep || !(parrot || npc.role === 'villager')) return null;
    if (missionFor(MISSIONS, useGame.getState().missions, npc.id)) return null;
    if (!parrot && Math.random() > 0.6) return null;
    const g = useGame.getState();
    return pickDue(candidates(g.wordbook, VOCAB), g.review, Date.now());
  });
  const missionsSt = useGame((s) => s.missions);
  const kills = useGame((s) => s.kills);
  const mission = myStep ? null : missionFor(MISSIONS, missionsSt, npc.id);
  // Từ mới phải học trước khi nhận nhiệm vụ
  const [lesson, setLesson] = useState<string[]>(() => mission && !mission.active ? unintroduced(mission.def.teach, useGame.getState().wordbook) : []);
  const [reading, setReading] = useState(false);
  const lessonLine = (zh: string): Reply => {
    const w = lookupWord(zh);
    return { zh: `先学一个新词：${zh}。请你说：${zh}。`, vi: `Học từ mới trước: ${zh} (${w?.pinyin ?? ''}) = ${w?.vi ?? ''}. Hãy nói: ${zh}`, mood: 'asking' };
  };
  const opening: Reply = myStep ? { ...myStep.intro, mood: 'asking' }
    : lesson.length ? lessonLine(lesson[0])
    : mission ? (mission.active ? (missionProgress(mission.def, missionsSt[mission.def.id], kills, { ...useGame.getState().bag, ...useGame.getState().keyItems }, thingName).every((p) => p.ok)
      ? { zh: '你回来了！完成了吗？', vi: 'Cháu về rồi! Xong việc chưa?', mood: 'asking', tip: mission.def.turnInHint }
      : { ...mission.def.remind, mood: 'asking' }) : { ...mission.def.offer, mood: 'asking', tip: mission.def.acceptHint })
    : quizNow ? reviewQuestion(quizNow, parrot ? 'parrot' : 'npc')
    : (npc.role === 'herbalist' && jobOpening(useGame.getState().jobs, useGame.getState().bag, JOBS, GATHERS))
      || useGame.getState().friendOpening(npc.id)
      || { ...npc.greeting, mood: 'happy' };
  const [bubble, setBubble] = useState<Reply>(opening);
  const [last, setLast] = useState<MatchResult | null>(null);
  const [alts, setAlts] = useState<string[]>([]);
  const assist = assistFor(studyLevel(useGame.getState().hsk), useGame.getState().settings.alwaysReveal);
  const [showVi, setShowVi] = useState(assist.vi);
  const [showPy, setShowPy] = useState(assist.pinyin);
  const [pron, setPron] = useState<PronounceResult | null>(null);
  const friendPts = useGame((s) => s.friendship.points[npc.id] ?? 0);
  const friendDef = FRIENDS.find((f) => f.npc === npc.id);
  const trader = TRADERS[npc.id];
  const [showHint, setShowHint] = useState(true);
  const quest = npc.role === 'vendor' ? QUESTS[stall.questIndex] ?? null : null;
  const jobs = useGame((s) => s.jobs);
  const bag = useGame((s) => s.bag);
  const gearOwned = useGame((s) => s.gear.owned);
  const learned = useGame((s) => s.skills);
  const [skillPending, setSkillPending] = useState<string | null>(null);
  const herb = npc.role === 'herbalist';
  const job = herb ? JOBS.find((j) => j.id === (jobs.active ?? jobs.offer)) ?? null : null;
  const jobG = job ? GATHERS.find((g) => g.id === job.item)! : null;

  async function say(r: Reply) {
    const g = useGame.getState();
    setBubble(r);
    g.setNpcMood(npc.id, r.mood);
    g.setTalking(npc.id);
    await speak(r.zh);
    useGame.getState().setTalking(null);
  }

  useEffect(() => {
    useGame.getState().greetNpc(npc.id);
    void say(opening);
    return () => { useGame.getState().setTalking(null); speechSynthesis?.cancel?.(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [npc.id]);

  function handle(alternatives: string[], source: 'voice' | 'text') {
    setAlts(alternatives);
    const r = matchBest(alternatives, ITEMS);
    setLast(r);
    const g = useGame.getState();
    let reply: Reply;
    let tw: Reply | null = null;
    const intent = r.intent;
    g.boardEvent({ kind: 'say', npc: npc.id, text: alternatives[0] ?? '' });
    if (lesson.length) {
      const word = lesson[0];
      const said = alternatives.some((a) => saysAny(a, [word]));
      // Chấm phát âm theo chữ máy nghe được (chỉ khi nói bằng micro)
      setPron(source === 'voice' ? assessPronunciation(word, alternatives, lookupWord(word)?.pinyin) : null);
      // lần nhắc lại trong bài: chấm như bài "chữ Hán → phát âm"
      g.practice(word, 'speak', said);
      if (said) {
        g.meetWord(word);
        const rest = lesson.slice(1);
        setLesson(rest);
        const w = lookupWord(word);
        const next: Reply = rest.length ? lessonLine(rest[0])
          : mission ? { ...mission.def.offer, mood: 'asking', tip: mission.def.acceptHint }
          : reading ? { zh: '很好！还想学吗？请说：新词。', vi: 'Tốt lắm! Muốn học tiếp thì nói: 新词 (xīncí).', mood: 'happy', tip: '新词' }
          : { zh: '很好！', vi: 'Tốt lắm!', mood: 'happy' };
        void say({ ...next, zh: `对！${word}。${next.zh}`, vi: `Đúng: ${word} = ${w?.vi ?? ''}. ${next.vi}` });
      } else {
        void say({ zh: `再说一次：${word}。`, vi: `Nói lại nhé: ${word} (${lookupWord(word)?.pinyin ?? ''}). Bấm 🔊 ở thẻ từ để nghe mẫu.`, mood: 'confused' });
      }
      return;
    }
    // Xin học kỹ năng thì bỏ câu đố ôn tập đang chờ
    let quiz = quizNow;
    const teacher = npc.id === 'zhaolaoshi' || npc.role === 'librarian';
    if (quiz && teacher && (skillPending || alternatives.some((a) => /学|教|技能/.test(a)))) { quiz = null; setQuiz(null); }
    // Tặng quà: 送你一个鸡蛋 (độ thân thiết, nhiệm vụ quan hệ)
    const gift = quiz || parrot ? null : g.giftTalk(npc.id, alternatives.find((a) => /送/.test(a)) ?? r.heard);
    if (gift) {
      appendLog({ time: new Date().toISOString(), scene: `world:${npc.id}`, source, heard: r.heard, alternatives, pinyin: r.pinyin, intent: 'gift', understood: gift.mood !== 'confused', questId: null });
      void say(gift);
      return;
    }
    const where = quiz || parrot ? null : g.askWhere(r.heard);
    const mis = where || quiz || parrot ? null : g.missionTalk(npc.id, r.heard, intent);
    const teach = where || mis || quiz || parrot || !teacher ? null : g.teachSkill(r.heard || alternatives[0] || '', skillPending, npc.role === 'librarian');
    if (teach) setSkillPending(teach.pending);
    // Bài đọc HSK: 我想学习新词 / 我要读书 ở 赵老师 và 书生
    const read = where || mis || teach || quiz || parrot || !teacher || !alternatives.some(wantsLesson) ? null : (() => { const o = readingReply(g.learning, g.hsk); return { word: o.word, reply: o.reply as Reply }; })();
    if (read?.word) { setLesson([read.word]); setReading(true); }
    const story = where || mis || teach || read || quiz || parrot ? null : g.storyTalk(npc.id, r.heard, intent);
    if (quiz) {
      const ok = g.reviewAnswer(quiz, alternatives.find((a) => answers(a, quiz)) ?? alternatives[0] ?? '');
      reply = ok
        ? { zh: parrot ? `对！对！${quiz.zh}！${quiz.zh}！` : `对了！“${quiz.zh}”。你真棒！`, vi: `Đúng rồi: ${quiz.zh} (${quiz.pinyin}) = ${quiz.vi}. +1 xu`, mood: 'happy' }
        : { zh: `不对，是“${quiz.zh}”。`, vi: `Chưa đúng. “${quiz.vi}” là ${quiz.zh} (${quiz.pinyin}). Lần sau sẽ hỏi lại sớm.`, mood: 'confused' };
      setQuiz(null);
    } else if (parrot) {
      const w = longestMatch(alternatives[0] ?? '', VOCAB.map((v) => ({ ...v, id: v.zh, names: [v.zh] })));
      if (!w) reply = { zh: '听不懂！听不懂！', vi: '🦜 Không hiểu! Hãy nói một từ bạn đã học (tên món ăn, cây, biển hiệu…).', mood: 'confused' };
      else if (g.teachParrot(w.zh) === 'new') reply = { zh: `${w.zh}！${w.zh}！谢谢！`, vi: `🦜 Vẹt học được “${w.zh}” (${w.pinyin}: ${w.vi}). +1 xu`, mood: 'happy' };
      else reply = { zh: `${w.zh}！${w.zh}！我会了！`, vi: `🦜 Vẹt biết từ này rồi. Dạy từ khác đi!`, mood: 'neutral' };
    } else if (where) {
      reply = where;
    } else if (mis) {
      reply = mis;
    } else if (teach) {
      reply = teach.reply;
    } else if (read) {
      reply = read.reply;
    } else if (story) {
      reply = story;
    } else if ((tw = timeWeatherReply(r.heard || alternatives[0] || '', clock.now, hourZh))) {
      reply = tw;
    } else if (intent.type === 'ask_meaning') {
      g.boardEvent({ kind: 'ask' });
      // Hỏi nghĩa: món được nhắc tới, nếu không thì biển vừa nhìn, nếu không thì tên NPC này.
      const it = intent.itemId ? ITEMS.find((i) => i.id === intent.itemId) : undefined;
      const entry = it ? { zh: it.hanzi, pinyin: it.pinyin, vi: it.vi, words: [] as [string, string, string][] } : lookupSign(g.lastSign ?? npc.name);
      reply = meaningReply(entry);
    } else if (intent.type === 'eat' && npc.role === 'vendor' && intent.itemId && !(g.inventory[intent.itemId] > 0)) {
      // Ở quầy mà túi chưa có món đó: 我要吃包子 nghĩa là gọi món.
      reply = g.stallIntent({ type: 'order', lines: [{ itemId: intent.itemId, qty: null, measure: null, measureOk: true, score: 1 }] });
    } else if (intent.type === 'eat') {
      reply = g.eatItem(intent.itemId);
    } else if (npc.role === 'vendor') {
      reply = g.stallIntent(intent);
    } else if (npc.role === 'herbalist') {
      reply = g.jobIntent(intent);
    } else if (npc.role === 'merchant') {
      reply = g.merchantTalk(r.heard || alternatives[0] || '') ?? villagerReply(npc.lines, intent);
    } else if (npc.role === 'arena') {
      reply = g.arenaTalk(r.heard || alternatives[0] || '') ?? villagerReply(npc.lines, intent);
    } else if (npc.role === 'smith') {
      reply = g.smithTalk(r.heard || alternatives[0] || '');
    } else if (npc.id === 'chenyisheng') {
      reply = g.pharmacyTalk(r.heard || alternatives[0] || '') ?? villagerReply(npc.lines, intent);
    } else if (trader) {
      reply = g.tradeWith(npc.id, r.heard || alternatives[0] || '') ?? villagerReply(npc.lines, intent);
    } else {
      reply = villagerReply(npc.lines, intent);
    }
    appendLog({
      time: new Date().toISOString(), scene: `world:${npc.id}`, source, heard: r.heard, alternatives,
      pinyin: r.pinyin, intent: r.intent.type, understood: r.intent.type !== 'unknown', questId: quest?.id ?? (herb ? jobs.active : null),
    });
    void say(reply);
  }

  const mic = useHoldToTalk(rec, (a) => {
    if (a.length === 0) {
      setLast({ heard: '', pinyin: '', intent: { type: 'unknown' } });
      void say({ zh: '你说什么？', vi: '(Máy không nghe được gì. Giữ nút lâu hơn và nói to hơn.)', mood: 'confused' });
      return;
    }
    handle(a, 'voice');
  });

  return (
    <div className="dialogue" onMouseDown={(e) => e.stopPropagation()}>
      <div className="dl-left">
        <div className="dl-name">{npc.name} <span>{npc.nameVi}</span>
          {(friendDef || trader || herb) && (() => {
            const lv = friendLevel(friendPts);
            const next = FRIEND_LEVELS[lv + 1];
            return <span className="friend" title={`Thân thiết ${friendPts}${next ? `/${next.min}` : ''} · chào mỗi ngày, làm việc giúp, tặng quà (送你…) để tăng`}>
              {'♥'.repeat(lv)}{'♡'.repeat(FRIEND_LEVELS.length - 1 - lv)} <span lang="zh-CN">{FRIEND_LEVELS[lv].zh}</span>
            </span>;
          })()}
        </div>
        <div className={`dl-bubble ${bubble.mood}`}>
          <div className="bz" lang="zh-CN">{bubble.zh}</div>
          {showPy && <div className="bp">{pinyinMarks(bubble.zh)}</div>}
          {showVi && <div className="bv">{bubble.vi}</div>}
          {!showVi && <button className="small reveal-vi" onClick={() => setShowVi(true)} title={`Mức hỗ trợ theo HSK: ${assist.label}`}>Xem nghĩa</button>}
          <button className="icon" onClick={() => speak(bubble.zh)} title="Nghe lại">🔊</button>
        </div>
        {bubble.tip && <div className="tip">💡 {bubble.tip}</div>}
        {quest && (
          <div className="dl-quest">
            <b>Nhiệm vụ:</b> {quest.title}
            {showHint && (
              <div className="q-hint">
                Gợi ý: <b lang="zh-CN">{quest.hint}</b> <span className="py">{pinyinMarks(quest.hint)}</span>
                <button className="small" onClick={() => speak(quest.hint)}>🔊 Nghe mẫu</button>
              </div>
            )}
            <div className="q-sub">Trên quầy: {stall.tray.length ? trayText(stall.tray, ITEMS) : '(trống)'} · nói <b>就这些</b> để tính tiền</div>
          </div>
        )}
        {myStep && (
          <div className="dl-quest story">
            <b>Câu chuyện:</b> {myStep.title}
            {showHint && <div className="q-hint">{myStep.hint}</div>}
          </div>
        )}
        {lesson.length > 0 && (() => {
          const w = lookupWord(lesson[0]);
          return w ? (
            <div className="dl-quest lesson">
              <b>Từ mới</b>{mission?.def.teach.length ? ` (${mission.def.teach.length - lesson.length + 1}/${mission.def.teach.length})` : ''} · {w.hsk ? `HSK ${w.hsk}` : 'từ riêng của game'}
              <div className="lesson-word"><span lang="zh-CN">{w.zh}</span> <span className="py">{w.pinyin}</span> <span>{w.vi || w.en}{w.viMachine ? ' *' : ''}</span>
                <button className="small" onClick={() => speak(w.zh)}>🔊</button></div>
              {(() => { const ex = safeExample(w.zh, useGame.getState().learning); return showHint && ex ? <div className="q-hint">Ví dụ: <b lang="zh-CN">{ex.zh}</b> <span className="py">{pinyinMarks(ex.zh)}</span> · {ex.vi}</div> : null; })()}
              {w.viMachine && <div className="q-hint">* nghĩa tham khảo (CVDICT, chưa duyệt){w.pos ? ` · ${w.pos}` : ''}</div>}
            </div>
          ) : null;
        })()}
        {mission && lesson.length === 0 && (
          <div className="dl-quest story">
            <b>{mission.active ? 'Nhiệm vụ' : 'Ông đề nghị'}:</b> <span lang="zh-CN">{mission.def.titleZh}</span> · {mission.def.title} · HSK {missionHsk(mission.def)} · thưởng {mission.def.reward.coins} xu, {mission.def.reward.xp} XP
            {mission.active && (
              <ul className="q-prog">
                {missionProgress(mission.def, missionsSt[mission.def.id], kills, { ...bag, ...useGame.getState().keyItems }, thingName).map((p) => (
                  <li key={p.label} className={p.ok ? 'done' : ''}>{p.label}: {p.have}/{p.need}</li>
                ))}
              </ul>
            )}
            {showHint && <div className="q-hint">{mission.active ? mission.def.turnInHint : mission.def.acceptHint}</div>}
          </div>
        )}
        {herb && (
          <div className="dl-quest">
            {job && jobG ? (
              <>
                <b>{jobs.active ? 'Việc đang làm' : 'Bà đề nghị'}:</b> hái {job.count} <b lang="zh-CN">{jobG.hanzi}</b> <span className="py">{jobG.pinyin}</span> ({jobG.vi}) · thưởng {job.reward} xu
                {showHint && (
                  <div className="q-hint">
                    {jobs.active
                      ? <>Đã có {bag[job.item] ?? 0}/{job.count}. Đủ rồi thì nói <b lang="zh-CN">给你</b> <span className="py">gěi nǐ</span></>
                      : <>Nhận việc: nói <b lang="zh-CN">好的</b> <span className="py">hǎo de</span> hoặc <b lang="zh-CN">可以</b> <span className="py">kěyǐ</span></>}
                    <button className="small" onClick={() => speak(jobs.active ? '给你' : '好的')}>🔊 Nghe mẫu</button>
                  </div>
                )}
              </>
            ) : (
              <>Nói <b lang="zh-CN">你好</b> để bà giao việc. Có đồ hái sẵn thì nói <b lang="zh-CN">我想卖</b> để bán.</>
            )}
          </div>
        )}
      </div>

      <div className="dl-right">
        <MicButton supported={rec.supported} listening={mic.listening} onDown={mic.down} onUp={() => void mic.up()} />
        {mic.error && <div className="err">{mic.error}</div>}
        <div className="heard">
          <div className="label">Máy nghe được</div>
          <div className="heard-text" lang="zh-CN">{mic.listening ? mic.interim || '…' : last?.heard || '—'}</div>
          {last && !mic.listening && (
            <div className="heard-meta">
              {last.pinyin} · ý định: <b>{INTENT_VI[last.intent.type]}</b>
              {alts.length > 1 && <div className="alts">Phương án khác: {alts.slice(1).join(' / ')}</div>}
            </div>
          )}
        </div>
        <TextFallback onSubmit={(t) => handle([t], 'text')} />
        {npc.role === 'vendor' && (
          <div className="menu">
            {ITEMS.map((it) => (
              <button key={it.id} className="menu-item" onClick={() => speak(it.hanzi)} title="Nghe mẫu">
                <span className="mz" lang="zh-CN">{it.hanzi}</span>
                <span className="mp">{it.pinyin}</span>
                <span className="mv">{it.vi} · {it.price} tệ/{it.measure}</span>
              </button>
            ))}
          </div>
        )}
        {herb && (
          <div className="menu">
            {GATHERS.map((it) => (
              <button key={it.id} className="menu-item" onClick={() => speak(it.hanzi)} title="Nghe mẫu">
                <span className="mz" lang="zh-CN">{it.hanzi}</span>
                <span className="mp">{it.pinyin}</span>
                <span className="mv">{it.vi} · {it.price} xu/{it.measure} · trong giỏ: {bag[it.id] ?? 0}</span>
              </button>
            ))}
          </div>
        )}
        {(npc.id === 'zhaolaoshi' || npc.role === 'librarian') && (
          <div className="menu">
            <button className="menu-item" onClick={() => speak('新词')} title="Nghe mẫu">
              <span className="mz" lang="zh-CN">新词</span>
              <span className="mp">xīncí</span>
              <span className="mv">Bài đọc HSK: học một từ mới của cấp kế tiếp · nói 我想学新词</span>
            </button>
            {SKILL_DEFS.map((it) => (
              <button key={it.id} className="menu-item" onClick={() => speak(it.zh)} title="Nghe mẫu">
                <span className="mz" lang="zh-CN">{it.zh}</span>
                <span className="mp">{it.pinyin} · phím {it.key}</span>
                <span className="mv">{it.desc} · {learned.includes(it.id) ? 'đã học' : npc.role === 'librarian' ? `miễn phí nếu đã đọc sách trên giá · nói 我要学${it.zh}` : `${it.price} xu · nói 我要学${it.zh}`}</span>
              </button>
            ))}
          </div>
        )}
        {npc.id === 'chenyisheng' && (
          <div className="menu">
            {GATHERS.filter((g) => DOCTOR_PRICES[g.id]).map((it) => (
              <button key={it.id} className="menu-item" onClick={() => speak(`我想卖${it.hanzi}`)} title="Nghe mẫu">
                <span className="mz" lang="zh-CN">{it.hanzi}</span>
                <span className="mp">{it.pinyin}</span>
                <span className="mv">{it.vi} · bác sĩ mua {DOCTOR_PRICES[it.id]} xu/{it.measure} · trong giỏ: {bag[it.id] ?? 0} · nói 我想卖{it.hanzi}</span>
              </button>
            ))}
            <button className="menu-item" onClick={() => speak('请帮我做药水')} title="Nghe mẫu">
              <span className="mz" lang="zh-CN">做药水</span>
              <span className="mp">zuò yàoshuǐ</span>
              <span className="mv">{BREW.need} 黄色的草药 → 1 bình 药水 (hồi máu) · nói 请帮我做药水</span>
            </button>
          </div>
        )}
        {pron && !mic.listening && (
          <div className={`pron ${pron.verdict}`}>
            <div className="pron-head">Phát âm: <b>{pron.score}</b>/100 <span className="muted">(ước lượng từ chữ máy nghe được, không phải phân tích âm thanh)</span></div>
            <div className="pron-syl">
              {pron.syllables.map((x, i) => (
                <span key={i} className={`syl ${x.issue}`} title={x.note ?? 'Đúng'}>
                  <b lang="zh-CN">{x.ch}</b><small>{x.expected}</small>{x.issue !== 'ok' && <small className="got">{x.heard || '—'}</small>}
                </span>
              ))}
            </div>
            {pron.syllables.filter((x) => x.note).slice(0, 2).map((x, i) => <div key={i} className="q-hint">{x.note}</div>)}
          </div>
        )}
        {trader && (
          <div className="menu">
            {trader.sells.map((id) => BAG_DEFS.find((g) => g.id === id)!).map((it) => (
              <button key={it.id} className="menu-item" onClick={() => speak(`我要买${it.hanzi}`)} title="Nghe mẫu">
                <span className="mz" lang="zh-CN">{it.hanzi}</span>
                <span className="mp">{it.pinyin} · 一{it.measure}</span>
                <span className="mv">{it.vi} · {it.price} xu · nói 我要买{it.hanzi}{bag[it.id] ? ` · đang có ${bag[it.id]}` : ''}</span>
              </button>
            ))}
            <button className="menu-item" onClick={() => speak('我想卖')} title="Nghe mẫu">
              <span className="mz" lang="zh-CN">我想卖</span>
              <span className="mp">wǒ xiǎng mài</span>
              <span className="mv">Thu mua: {trader.buys.map((id) => { const g = BAG_DEFS.find((x) => x.id === id)!; return `${g.hanzi} ${g.price} xu${bag[id] ? ` (có ${bag[id]})` : ''}`; }).join(' · ')}</span>
            </button>
          </div>
        )}
        {friendDef && (() => {
          const fr = useGame.getState().friendship;
          const req = friendDef.request;
          const reqOn = req && fr.asked.includes(npc.id) && !fr.done.includes(npc.id);
          return (
            <div className="q-hint friend-hint">
              Tặng quà: nói <b lang="zh-CN">送你</b> + món trong giỏ (thích nhất: <span lang="zh-CN">{friendDef.loves.map((id) => BAG_DEFS.find((g) => g.id === id)?.hanzi ?? id).join('、')}</span>)
              {reqOn && <> · <b>Việc nhờ:</b> tặng {req!.count} <span lang="zh-CN">{BAG_DEFS.find((g) => g.id === req!.item)?.hanzi}</span></>}
            </div>
          );
        })()}
        {npc.role === 'arena' && <ArenaMenu />}
        {npc.role === 'smith' && (
          <div className="menu">
            {GEAR.map((it) => (
              <button key={it.id} className="menu-item" onClick={() => speak(`一${it.measure}${it.zh}`)} title="Nghe mẫu">
                <span className="mz" lang="zh-CN">{it.zh}</span>
                <span className="mp">{it.pinyin} · 一{it.measure}</span>
                <span className="mv">{it.vi} · {it.price} xu · {it.atk ? `công +${it.atk}` : `thủ +${it.def}`}{gearOwned.includes(it.id) ? ' · đã có' : ''}</span>
              </button>
            ))}
          </div>
        )}
        {(npc.id === 'boss' || npc.id === 'zhaolaoshi') && (
          <button className="primary mg-open" onClick={() => useGame.getState().openMinigame(npc.id === 'boss' ? 'shop' : 'riddle')}>
            🎮 {npc.id === 'boss' ? 'Mini-game: 你当老板 (bạn đứng quầy)' : 'Mini-game: 猜灯谜 (đoán đèn lồng)'}
          </button>
        )}
        <div className="toggles">
          <label><input type="checkbox" checked={showHint} onChange={(e) => setShowHint(e.target.checked)} /> Gợi ý</label>
          <label><input type="checkbox" checked={showPy} onChange={(e) => setShowPy(e.target.checked)} /> Pinyin</label>
          <label><input type="checkbox" checked={showVi} onChange={(e) => setShowVi(e.target.checked)} /> Dịch tiếng Việt</label>
          <button className="small leave" onClick={close}>Rời đi (Esc)</button>
        </div>
      </div>
    </div>
  );
}
