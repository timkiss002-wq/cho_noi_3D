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
import { GATHERS, ITEMS, JOBS, QUESTS, STORY, VOCAB, useGame } from '../store/gameStore';
import { answers, candidates, pickDue, reviewQuestion, type VocabEntry } from '../review/review';
import { longestMatch } from '../nlu/phrase';
import { currentStep } from '../story/story';
import type { NpcDef } from '../npc/NpcLayer';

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
  const [quiz, setQuiz] = useState<VocabEntry | null>(() => {
    if (myStep || !(parrot || npc.role === 'villager')) return null;
    if (!parrot && Math.random() > 0.6) return null;
    const g = useGame.getState();
    return pickDue(candidates(g.wordbook, VOCAB), g.review, Date.now());
  });
  const opening: Reply = myStep ? { ...myStep.intro, mood: 'asking' }
    : quiz ? reviewQuestion(quiz, parrot ? 'parrot' : 'npc')
    : { ...npc.greeting, mood: 'happy' };
  const [bubble, setBubble] = useState<Reply>(opening);
  const [last, setLast] = useState<MatchResult | null>(null);
  const [alts, setAlts] = useState<string[]>([]);
  const [showVi, setShowVi] = useState(true);
  const [showHint, setShowHint] = useState(true);
  const quest = npc.role === 'vendor' ? QUESTS[stall.questIndex] ?? null : null;
  const jobs = useGame((s) => s.jobs);
  const bag = useGame((s) => s.bag);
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
    const intent = r.intent;
    g.boardEvent({ kind: 'say', npc: npc.id, text: alternatives[0] ?? '' });
    const where = quiz || parrot ? null : g.askWhere(r.heard);
    const story = where || quiz || parrot ? null : g.storyTalk(npc.id, r.heard, intent);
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
    } else if (story) {
      reply = story;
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
        <div className="dl-name">{npc.name} <span>{npc.nameVi}</span></div>
        <div className={`dl-bubble ${bubble.mood}`}>
          <div className="bz" lang="zh-CN">{bubble.zh}</div>
          <div className="bp">{pinyinMarks(bubble.zh)}</div>
          {showVi && <div className="bv">{bubble.vi}</div>}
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
        {(npc.id === 'boss' || npc.id === 'zhaolaoshi') && (
          <button className="primary mg-open" onClick={() => useGame.getState().openMinigame(npc.id === 'boss' ? 'shop' : 'riddle')}>
            🎮 {npc.id === 'boss' ? 'Mini-game: 你当老板 (bạn đứng quầy)' : 'Mini-game: 猜灯谜 (đoán đèn lồng)'}
          </button>
        )}
        <div className="toggles">
          <label><input type="checkbox" checked={showHint} onChange={(e) => setShowHint(e.target.checked)} /> Gợi ý</label>
          <label><input type="checkbox" checked={showVi} onChange={(e) => setShowVi(e.target.checked)} /> Dịch tiếng Việt</label>
          <button className="small leave" onClick={close}>Rời đi (Esc)</button>
        </div>
      </div>
    </div>
  );
}
