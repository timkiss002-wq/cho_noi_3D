import { useEffect, useMemo, useState } from 'react';
import { rng } from '../environments/shared';
import { pinyinMarks } from '../nlu/display';
import { speak } from '../speech/tts';
import { useRecognizer } from '../speech/useRecognizer';
import { useHoldToTalk } from '../ui/useHoldToTalk';
import { MicButton } from '../ui/MicButton';
import { TextFallback } from '../ui/TextFallback';
import { appendLog } from '../game/log';
import { answers } from '../review/review';
import { WORDS } from '../language/vocab';
import { useGame } from '../store/gameStore';
import { PK_TIERS } from './arena';
import { playSfx } from '../audio/sfx';
import { PK_HP, pkOver, pkTurn, pkWords, type PkState } from './pk';

const MAX_ROUNDS = 10;

/** 词语PK ở 竞技场: 擂主 đưa nghĩa tiếng Việt, người chơi nói từ tiếng Trung trước khi hết giờ. */
export function PkGame() {
  const tierNo = useGame((s) => s.pkTier) ?? 1;
  const tier = PK_TIERS.find((t) => t.tier === tierNo)!;
  const list = useMemo(() => pkWords(WORDS, useGame.getState().wordbook, tier.maxHsk, MAX_ROUNDS, rng(Date.now() % 100000)), [tier.maxHsk]);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(tier.seconds);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong' | 'end'>('ask');
  const [hp, setHp] = useState<PkState>({ me: PK_HP, foe: PK_HP, combo: 0 });
  const [score, setScore] = useState(0);
  const [heard, setHeard] = useState('');
  const rec = useRecognizer();
  const w = list[i];
  const result = pkOver(hp) ?? (phase === 'end' ? (hp.foe < hp.me ? 'win' : 'lose') : null);

  function miss(text: string) {
    const next = pkTurn(hp, false);
    setHp(next);
    setPhase('wrong');
    playSfx('wrong');
    useGame.getState().meetWord(w.zh);
    void speak(`是“${w.zh}”。`);
    setHeard(text);
  }

  useEffect(() => {
    if (phase !== 'ask' || !w) return;
    if (left <= 0) { miss('(hết giờ)'); return; }
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, phase, w]);

  function answer(text: string, alts: string[], source: 'voice' | 'text') {
    if (phase !== 'ask' || !w) return;
    const ok = alts.some((a) => answers(a, w));
    appendLog({ time: new Date().toISOString(), scene: `arena:pk:${tier.tier}`, source, heard: text, alternatives: alts,
      pinyin: pinyinMarks(text), intent: ok ? 'pk_correct' : 'pk_wrong', understood: ok, questId: null });
    if (!ok) { miss(text || '(không nghe được)'); return; }
    setHeard(text);
    setHp(pkTurn(hp, true));
    setScore((s) => s + 1);
    setPhase('right');
    playSfx('correct');
    void speak(`对！${w.zh}！`);
  }

  function next() {
    if (pkOver(hp) || i + 1 >= list.length) { setPhase('end'); return; }
    setI(i + 1); setLeft(tier.seconds); setPhase('ask'); setHeard('');
  }

  const mic = useHoldToTalk(rec, (alts) => answer(alts[0] ?? '', alts, 'voice'));
  const bar = (v: number, color: string) => <div className="pk-bar"><div style={{ width: `${v}%`, background: color }} /></div>;

  return (
    <div className="minigame riddle pk" onMouseDown={(e) => e.stopPropagation()}>
      <div className="mg-head">
        <b>{tier.zh}词语PK · Đấu từ vựng</b>
        <span>Lượt {Math.min(i + 1, list.length)} · đúng {score}{hp.combo >= 2 ? ` · 🔥 chuỗi ${hp.combo}` : ''}</span>
        <button className="small" onClick={() => useGame.setState({ minigame: null, pkTier: null })}>Thoát (Esc)</button>
      </div>
      <div className="pk-hp">
        <div><b>Bạn</b> {bar(hp.me, '#5ccf6b')}</div>
        <div><b lang="zh-CN">擂主</b> {bar(hp.foe, '#e84b3c')}</div>
      </div>
      {phase === 'end' ? (
        <div className="mg-end">
          <div className="mg-big">{result === 'win' ? '🏆 胜利！Bạn thắng!' : '失败… Bạn thua'}</div>
          <p>{score} từ đúng. {result === 'win' ? '' : 'Những từ trả lời sai đã được ghi vào sổ từ để ôn.'}</p>
          <button className="primary" onClick={() => useGame.getState().finishPk(tier.tier, result === 'win', score)}>Nhận thưởng</button>
        </div>
      ) : w ? (
        <>
          <div className={`lantern ${phase === 'wrong' ? 'miss' : phase}`}>
            <div className="lt-eq">“{w.vi}”</div>
            <div className="lt-parts"><span>HSK {w.hsk} · nói từ tiếng Trung có nghĩa này</span></div>
            {phase === 'ask' && <div className="lt-timer"><div style={{ width: `${(left / tier.seconds) * 100}%` }} /></div>}
          </div>
          {phase === 'ask' ? (
            <>
              <p className="muted">Giữ Space và nói từ tiếng Trung. Đúng thì 擂主 mất máu (đúng liền 3 câu đánh mạnh hơn), sai hoặc hết giờ thì bạn mất máu.</p>
              <MicButton supported={rec.supported} listening={mic.listening} onDown={mic.down} onUp={() => void mic.up()} />
              {mic.error && <div className="err">{mic.error}</div>}
              <TextFallback onSubmit={(t) => answer(t, [t], 'text')} placeholder="Gõ từ tiếng Trung" />
            </>
          ) : (
            <div className="mg-line">
              {phase === 'right' ? '✅ Đúng! ' : `❌ ${heard}. Đáp án: `}
              <b lang="zh-CN">{w.zh}</b> {w.pinyin}: {w.vi}
              <button className="small" onClick={() => speak(w.zh)}>🔊</button>
              <div className="muted" lang="zh-CN">{w.example.zh} <span className="py">{pinyinMarks(w.example.zh)}</span> · {w.example.vi}</div>
              <div><button className="primary" onClick={next}>{pkOver(hp) || i + 1 >= list.length ? 'Xem kết quả' : 'Lượt tiếp'}</button></div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
