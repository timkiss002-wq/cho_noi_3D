import { useEffect, useRef, useState } from 'react';
import { decideVoice } from './command';
import { skillFromSpeech } from '../combat/skills';
import { commands } from '../combat/runtime';
import { pinyinMarks } from '../nlu/display';
import { speak } from '../speech/tts';
import { useRecognizer } from '../speech/useRecognizer';
import { useHoldToTalk } from '../ui/useHoldToTalk';
import { appendLog } from '../game/log';
import { meaningReply } from '../reading/meaning';
import { lookupSign } from '../reading/signs';
import type { Reply } from '../game/stall';
import { GATHERS, ITEMS, SKILL_DEFS, useGame } from '../store/gameStore';
import { parseBirdCommand } from '../mount/mount';
import { bird, birdCommand, nearNest } from '../mount/birdRuntime';
import { useMount } from '../mount/mountStore';

/**
 * Giữ T ngoài hội thoại: một micro chung cho cả thế giới.
 * - Cạnh cây hái được: nói tên cây (草, 黄色的草药, 蓝色的花) để hái; máy đọc lại từ đó mỗi lần.
 * - Ở đâu cũng được: 我要吃包子 để ăn, 这个汉字是什么意思？ để hỏi nghĩa biển đang nhìn.
 */
export function VoiceCommand() {
  const rec = useRecognizer();
  const [msg, setMsg] = useState<{ heard: string; reply: Reply; id: number } | null>(null);
  const hideAt = useRef(0);

  useEffect(() => {
    if (!msg) return;
    const id = msg.id;
    const t = setTimeout(() => setMsg((m) => (m?.id === id ? null : m)), 7000);
    return () => clearTimeout(t);
  }, [msg]);

  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  // Enter: ô gõ lệnh khi không dùng được micro (cùng luật với giữ T)
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.code !== 'Enter' || e.repeat) return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement) return;
      const g = useGame.getState();
      if (!g.started || g.paused || g.dialogueNpc || g.minigame || g.hskOpen) return;
      e.preventDefault();
      if (document.pointerLockElement) document.exitPointerLock();
      setTyping(true);
    };
    window.addEventListener('keydown', kd);
    return () => window.removeEventListener('keydown', kd);
  }, []);

  const handleAlts = async (alts: string[], source: 'voice' | 'text') => {
    const g = useGame.getState();
    const spotId = g.nearSpot?.split(':')[0] ?? null;
    if (alts.length === 0) {
      const reply: Reply = { zh: '你说什么？', vi: 'Máy không nghe được gì. Giữ T lâu hơn và nói to hơn.', mood: 'confused' };
      setMsg({ heard: '', reply, id: Date.now() });
      return;
    }
    // Câu cá: đang chờ cá / cá cắn câu thì mọi câu là để kéo; ở bờ nước nói 钓鱼 để thả câu
    {
      const said = (g.fishing.phase === 'bite' ? alts.find((a) => /拉|啦/.test(a)) : alts.find((a) => /钓/.test(a))) ?? alts[0];
      const r = g.fishVoice(said);
      if (r) {
        setMsg({ heard: said, reply: r, id: Date.now() });
        appendLog({ time: new Date().toISOString(), scene: 'world:fishing', source, heard: said, alternatives: alts,
          pinyin: pinyinMarks(said), intent: g.fishing.phase === 'idle' ? 'fish_cast' : 'fish_pull', understood: r.mood !== 'confused', questId: null });
        void speak(r.zh);
        return;
      }
    }
    // Nông trại: 种菜 / 浇水 / 收 / 喂鸡 / 牛奶
    if (g.nearFarm) {
      const said = alts.find((a) => /种|浇|收|摘|鸡|牛/.test(a)) ?? alts[0];
      const r = g.farmTalk(said);
      if (r) {
        setMsg({ heard: said, reply: r, id: Date.now() });
        appendLog({ time: new Date().toISOString(), scene: `farm:${g.nearFarm}`, source, heard: said, alternatives: alts,
          pinyin: pinyinMarks(said), intent: 'farm', understood: r.mood !== 'confused', questId: null });
        await speak(r.zh);
        return;
      }
    }
    // Chim cưỡi 小云: gọi, bay, nhanh/chậm, lên/xuống, đáp, về tổ
    {
      const riding = bird.mode === 'riding';
      const cmd = parseBirdCommand(alts, riding);
      if (cmd && (riding || useMount.getState().met || nearNest() || cmd === 'call')) {
        const reply = birdCommand(cmd);
        setMsg({ heard: alts[0], reply, id: Date.now() });
        appendLog({ time: new Date().toISOString(), scene: 'world:bird', source, heard: alts[0], alternatives: alts,
          pinyin: pinyinMarks(alts[0]), intent: `bird:${cmd}`, understood: reply.mood !== 'confused', questId: null });
        await speak(reply.zh);
        return;
      }
    }
    // Uống thuốc: 喝药水
    if (alts.some((a) => a.includes('药水') && /喝|吃|用/.test(a))) {
      const ok = g.drinkPotion();
      setMsg({ heard: alts[0], reply: ok ? { zh: '喝药水！', vi: 'Uống thuốc, hồi máu.', mood: 'happy' } : { zh: '没有药水。', vi: 'Không còn thuốc.', mood: 'confused' }, id: Date.now() });
      return;
    }
    // Gọi tên kỹ năng đã học: 火球！
    const sk = alts.map((a) => skillFromSpeech(a, SKILL_DEFS.filter((x) => g.skills.includes(x.id)))).find(Boolean);
    if (sk) {
      commands.push(`skill:${sk.id}`);
      setMsg({ heard: alts[0], reply: { zh: `${sk.zh}！`, vi: `Dùng kỹ năng ${sk.zh} (${sk.vi})`, mood: 'happy' }, id: Date.now() });
      appendLog({ time: new Date().toISOString(), scene: 'world:voice', source, heard: alts[0], alternatives: alts,
        pinyin: pinyinMarks(alts[0]), intent: `skill:${sk.id}`, understood: true, questId: null });
      return;
    }
    // Rương báu ở gần: 打开
    if (g.nearChest) {
      const said = alts.find((a) => /开/.test(a)) ?? alts[0] ?? '';
      const r = g.chestTalk(said);
      if (r) {
        setMsg({ heard: said, reply: r, id: Date.now() });
        hideAt.current = Date.now() + 8000;
        appendLog({ time: new Date().toISOString(), scene: 'world:chest', source, heard: said, alternatives: alts,
          pinyin: pinyinMarks(said), intent: 'open_chest', understood: /开/.test(said), questId: null });
        await speak(r.zh);
        return;
      }
    }
    const where = g.askWhere(alts[0]);
    if (where) {
      setMsg({ heard: alts[0], reply: where, id: Date.now() });
      appendLog({ time: new Date().toISOString(), scene: 'world:voice', source, heard: alts[0], alternatives: alts,
        pinyin: pinyinMarks(alts[0]), intent: 'ask_where', understood: true, questId: null });
      await speak(where.zh);
      return;
    }
    const { heard, action } = decideVoice(alts, { spotId, sign: g.nearSign }, ITEMS, GATHERS);
    let reply: Reply;
    let sayText: string | null = null;
    const G = (id: string) => GATHERS.find((x) => x.id === id)!;
    switch (action.kind) {
      case 'pick':
        reply = g.pick(g.nearSpot!);
        break;
      case 'partial': {
        const d = G(action.id);
        reply = { zh: `要说“${d.hanzi}”。`, vi: `Gần đúng rồi! Nói đủ tên: ${d.hanzi} (${d.pinyin}) = ${d.vi}.`, mood: 'asking' };
        sayText = d.hanzi;
        break;
      }
      case 'wrong': {
        const said = G(action.said);
        const here = G(action.here);
        reply = { zh: `这不是${said.hanzi}，这是${here.hanzi}。`, vi: `Đây không phải ${said.vi}, đây là ${here.vi}: ${here.hanzi} (${here.pinyin}).`, mood: 'confused' };
        break;
      }
      case 'eat':
        reply = g.eatItem(action.itemId);
        break;
      case 'meaning': {
        g.boardEvent({ kind: 'ask' });
        const it = action.itemId ? ITEMS.find((i) => i.id === action.itemId) : undefined;
        const plant = spotId ? G(spotId) : undefined;
        const zh = g.nearSign ?? g.lastSign;
        reply = meaningReply(
          it ? { zh: it.hanzi, pinyin: it.pinyin, vi: it.vi, words: [] }
            : plant ? { zh: plant.hanzi, pinyin: plant.pinyin, vi: plant.vi, words: [] }
            : zh ? lookupSign(zh) : null,
        );
        break;
      }
      default:
        if (spotId) {
          const d = G(spotId);
          reply = { zh: `这是${d.hanzi}。`, vi: `Đây là ${d.vi}. Muốn hái thì nói: ${d.hanzi} (${d.pinyin}).`, mood: 'asking' };
        } else {
          reply = { zh: '你想做什么？', vi: 'Giữ T để: hái cây (đứng cạnh cây, nói tên cây), ăn (我要吃包子), hỏi nghĩa biển (这个汉字是什么意思？), hỏi đường (药店在哪儿？).', mood: 'asking' };
        }
    }
    appendLog({
      time: new Date().toISOString(), scene: spotId ? `gather:${spotId}` : 'world:voice', source, heard, alternatives: alts,
      pinyin: pinyinMarks(heard), intent: `voice_${action.kind}`, understood: action.kind !== 'help', questId: g.jobs.active,
    });
    setMsg({ heard, reply, id: Date.now() });
    hideAt.current = Date.now() + 7000;
    await speak(reply.zh);
    if (sayText) await speak(sayText, 0.7);
  };
  const mic = useHoldToTalk(rec, (alts) => { void handleAlts(alts, 'voice'); }, true, 'KeyT');

  if (!mic.listening && !msg && !mic.error && !typing) return null;
  return (
    <div className="voicecmd">
      {typing && (
        <form className="vc-type" onSubmit={(e) => { e.preventDefault(); const t = draft.trim(); setTyping(false); setDraft(''); if (t) void handleAlts([t], 'text'); }}>
          <span>Gõ lệnh tiếng Trung (như giữ T):</span>
          <input autoFocus lang="zh-CN" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="钓鱼 · 种菜 · 浇水 · 药店在哪儿？"
            onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setTyping(false); setDraft(''); } }} onBlur={() => { if (!draft) setTyping(false); }} />
        </form>
      )}
      {mic.listening && <div className="vc-listen">🎙 Đang nghe… thả <kbd>T</kbd> {mic.interim && <span lang="zh-CN">{mic.interim}</span>}</div>}
      {mic.error && <div className="vc-err">{mic.error}</div>}
      {!mic.listening && msg && (
        <>
          <div className="vc-heard">Máy nghe được: <span lang="zh-CN">{msg.heard || '—'}</span></div>
          <div className={`vc-reply ${msg.reply.mood}`}>
            <div className="bz" lang="zh-CN">{msg.reply.zh} <button className="icon" onClick={() => speak(msg.reply.zh)} title="Nghe lại">🔊</button></div>
            <div className="bp">{pinyinMarks(msg.reply.zh)}</div>
            <div className="bv">{msg.reply.vi}</div>
            {msg.reply.tip && <div className="tip">💡 {msg.reply.tip}</div>}
          </div>
        </>
      )}
    </div>
  );
}
