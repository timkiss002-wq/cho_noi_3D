import { useEffect, useMemo, useState } from 'react';
import { pickRiddles, riddleCorrect, type Riddle } from './riddle';
import { rng } from '../environments/shared';
import { pinyinMarks } from '../nlu/display';
import { speak } from '../speech/tts';
import { useRecognizer } from '../speech/useRecognizer';
import { useHoldToTalk } from '../ui/useHoldToTalk';
import { MicButton } from '../ui/MicButton';
import { TextFallback } from '../ui/TextFallback';
import { appendLog } from '../game/log';
import type { Reply } from '../game/stall';
import { useGame } from '../store/gameStore';
import riddlesJson from '../data/riddles.json';

const ROUNDS = 5;
const SECONDS = 30;

/** Mini-game 猜灯谜 (赵老师): đèn lồng ghép chữ 日 + 月 = ?, người chơi NÓI chữ đáp án trước khi đèn bay mất. */
export function RiddleGame() {
  const list = useMemo(() => pickRiddles(riddlesJson as Riddle[], ROUNDS, rng(Date.now() % 100000)), []);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(SECONDS);
  const [state, setState] = useState<'ask' | 'right' | 'miss' | 'end'>('ask');
  const [hint, setHint] = useState(false);
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [heard, setHeard] = useState('');
  const [endReply, setEndReply] = useState<Reply | null>(null);
  const rec = useRecognizer();
  const r = list[i];

  useEffect(() => {
    if (state !== 'ask') return;
    if (left <= 0) {
      setState('miss');
      void speak(`是“${r.answer}”。${r.word}。`);
      return;
    }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left, state, r]);

  function answer(text: string, alts: string[], source: 'voice' | 'text') {
    if (state !== 'ask') return;
    setHeard(text || '(không nghe được)');
    const ok = alts.some((a) => riddleCorrect(a, r));
    appendLog({ time: new Date().toISOString(), scene: `minigame:riddle:${r.id}`, source, heard: text, alternatives: alts,
      pinyin: pinyinMarks(text), intent: ok ? 'riddle_correct' : 'riddle_wrong', understood: ok, questId: null });
    if (ok) {
      setScore((s) => s + 1);
      setCoins((c) => c + (hint ? 1 : 2));
      setState('right');
      void speak(`对！${r.answer}，${r.word}。`);
    } else {
      void speak('不对，再想想。');
    }
  }

  function next() {
    if (i + 1 >= ROUNDS) { setState('end'); return; }
    setI(i + 1); setLeft(SECONDS); setState('ask'); setHint(false); setHeard('');
  }

  function finish() {
    const rep = useGame.getState().finishMinigame('riddle', score, coins);
    if (rep) { setEndReply(rep); void speak(rep.zh); } else useGame.setState({ minigame: null });
  }

  const mic = useHoldToTalk(rec, (alts) => answer(alts[0] ?? '', alts, 'voice'));

  return (
    <div className="minigame riddle" onMouseDown={(e) => e.stopPropagation()}>
      <div className="mg-head">
        <b>猜灯谜 · Đoán đèn lồng</b>
        <span>Đèn {Math.min(i + 1, ROUNDS)}/{ROUNDS} · đúng {score} · 🪙 +{coins}</span>
        <button className="small" onClick={() => useGame.setState({ minigame: null })}>Thoát (Esc)</button>
      </div>
      {state === 'end' ? (
        <div className="mg-end">
          <div className="mg-big">{score}/{ROUNDS} đèn đoán đúng</div>
          <p>Nhận {coins} xu.</p>
          {endReply ? (
            <div className="mg-line"><span lang="zh-CN">{endReply.zh}</span><div className="bp">{pinyinMarks(endReply.zh)}</div><div className="bv">{endReply.vi}</div>
              <button className="primary" onClick={() => useGame.setState({ minigame: null })}>Đóng</button></div>
          ) : <button className="primary" onClick={finish}>Nhận thưởng</button>}
        </div>
      ) : (
        <>
          <div className={`lantern ${state}`}>
            <div className="lt-eq" lang="zh-CN">{r.parts.map((p) => p[0]).join(' + ')} = {state === 'ask' ? '？' : r.answer}</div>
            <div className="lt-parts">{r.parts.map((p, k) => <span key={k}><b lang="zh-CN">{p[0]}</b> {p[1]}: {p[2]}</span>)}</div>
            {state === 'ask' && <div className="lt-timer"><div style={{ width: `${(left / SECONDS) * 100}%` }} /></div>}
          </div>
          {state === 'ask' && (
            <>
              <p className="muted">Hai bộ phận ghép thành chữ gì? Giữ Space và nói chữ đó (nói trong một từ cũng được). {hint
                ? <b>Gợi ý: nghĩa là “{r.vi}”, có trong từ “{r.wordVi}”.</b>
                : <button className="small" onClick={() => setHint(true)}>Gợi ý (thưởng còn 1 xu)</button>}</p>
              <MicButton supported={rec.supported} listening={mic.listening} onDown={mic.down} onUp={() => void mic.up()} />
              {mic.error && <div className="err">{mic.error}</div>}
              {heard && <div className="muted">Máy nghe được: <span lang="zh-CN">{heard}</span></div>}
              <TextFallback onSubmit={(t) => answer(t, [t], 'text')} placeholder="Gõ chữ đáp án" />
            </>
          )}
          {state !== 'ask' && (
            <div className="mg-line">
              {state === 'right' ? '✅ Đúng! ' : '⏰ Hết giờ. '}
              <b lang="zh-CN">{r.answer}</b> {r.pinyin}: {r.vi} · <b lang="zh-CN">{r.word}</b> {pinyinMarks(r.word)}: {r.wordVi}
              <button className="small" onClick={() => speak(r.word)}>🔊</button>
              <div><button className="primary" onClick={next}>{i + 1 >= ROUNDS ? 'Xem kết quả' : 'Đèn tiếp theo'}</button></div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
