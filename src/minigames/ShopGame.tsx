import { useEffect, useMemo, useState } from 'react';
import { CUSTOMERS, checkOrder, makeOrder, parseAmount, type ShopOrder } from './shop';
import { rng } from '../environments/shared';
import { pinyinMarks } from '../nlu/display';
import { speak } from '../speech/tts';
import { useRecognizer } from '../speech/useRecognizer';
import { useHoldToTalk } from '../ui/useHoldToTalk';
import { MicButton } from '../ui/MicButton';
import { TextFallback } from '../ui/TextFallback';
import { appendLog } from '../game/log';
import { numZh, type Reply } from '../game/stall';
import { ITEMS, useGame } from '../store/gameStore';

const ROUNDS = 5;

/**
 * Mini-game 你当老板: đảo vai, khách gọi món (máy đọc), người chơi NGHE rồi chọn món và số lượng.
 * Giao đúng thì khách hỏi 一共多少钱？ và người chơi NÓI tổng tiền để lấy thêm xu.
 */
export function ShopGame() {
  const rand = useMemo(() => rng(Date.now() % 100000), []);
  const [round, setRound] = useState(0);
  const [order, setOrder] = useState<ShopOrder>(() => makeOrder(rand, ITEMS));
  const [picked, setPicked] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<'listen' | 'pay' | 'next' | 'end'>('listen');
  const [showText, setShowText] = useState(false);
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [line, setLine] = useState<Reply | null>(null);
  const [endReply, setEndReply] = useState<Reply | null>(null);
  const rec = useRecognizer();
  const cust = CUSTOMERS[round % CUSTOMERS.length];

  async function customerSays(r: Reply) { setLine(r); await speak(r.zh, 0.8); }

  useEffect(() => {
    if (phase === 'listen') void customerSays({ zh: order.zh, vi: '(Nghe kỹ: khách gọi gì, bao nhiêu?)', mood: 'neutral' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);

  function bump(id: string, d: number) {
    setPicked((p) => ({ ...p, [id]: Math.max(0, Math.min(9, (p[id] ?? 0) + d)) }));
  }

  function deliver() {
    const ok = checkOrder(order, picked);
    appendLog({ time: new Date().toISOString(), scene: 'minigame:shop', source: 'text', heard: JSON.stringify(picked), alternatives: [order.zh],
      pinyin: '', intent: ok ? 'shop_correct' : 'shop_wrong', understood: ok, questId: null });
    if (ok) {
      setScore((s) => s + 1);
      setCoins((c) => c + (showText ? 1 : 2));
      setPhase('pay');
      void customerSays({ zh: '谢谢！一共多少钱？', vi: `Đúng rồi! Khách hỏi tổng bao nhiêu tiền. Giữ Space nói, ví dụ: 一共${numZh(order.total)}块。`, mood: 'asking' });
    } else {
      setPhase('next');
      void customerSays({ zh: `不对，我要${order.zh.replace(/^.*?(我想要|我要|给我|来)/, '')}`, vi: order.vi, mood: 'confused' });
    }
  }

  function pay(text: string, alts: string[], source: 'voice' | 'text') {
    const n = parseAmount(text);
    const ok = n === order.total;
    appendLog({ time: new Date().toISOString(), scene: 'minigame:shop_pay', source, heard: text, alternatives: alts,
      pinyin: pinyinMarks(text), intent: ok ? 'pay_correct' : 'pay_wrong', understood: n !== null, questId: null });
    if (ok) setCoins((c) => c + 1);
    setPhase('next');
    void customerSays(ok
      ? { zh: `好，${numZh(order.total)}块，给你。再见！`, vi: `Đúng ${order.total} tệ. Khách trả tiền (+1 xu thưởng).`, mood: 'happy' }
      : { zh: `是${numZh(order.total)}块吧？给你。`, vi: `Tổng đúng là ${order.total} tệ (${numZh(order.total)}块).`, mood: 'confused' });
  }

  function next() {
    if (round + 1 >= ROUNDS) { setPhase('end'); return; }
    setRound((r) => r + 1);
    setPicked({});
    setShowText(false);
    setPhase('listen');
    setOrder(makeOrder(rand, ITEMS));
  }

  function finish() {
    const r = useGame.getState().finishMinigame('shop', score, coins);
    if (r) { setEndReply(r); void speak(r.zh); }
    else useGame.setState({ minigame: null });
  }

  const mic = useHoldToTalk(rec, (alts) => { if (phase === 'pay') pay(alts[0] ?? '', alts, 'voice'); });

  return (
    <div className="minigame" onMouseDown={(e) => e.stopPropagation()}>
      <div className="mg-head">
        <b>你当老板 · Bạn là chủ quán</b>
        <span>Khách {Math.min(round + 1, ROUNDS)}/{ROUNDS} · đúng {score} · 🪙 +{coins}</span>
        <button className="small" onClick={() => useGame.setState({ minigame: null })}>Thoát (Esc)</button>
      </div>
      {phase === 'end' ? (
        <div className="mg-end">
          <div className="mg-big">{score}/{ROUNDS} khách hài lòng</div>
          <p>Nhận {coins} xu.</p>
          {endReply ? (
            <div className="mg-line"><span lang="zh-CN">{endReply.zh}</span><div className="bp">{pinyinMarks(endReply.zh)}</div><div className="bv">{endReply.vi}</div>
              <button className="primary" onClick={() => useGame.setState({ minigame: null })}>Đóng</button></div>
          ) : <button className="primary" onClick={finish}>Nhận thưởng</button>}
        </div>
      ) : (
        <>
          <div className="mg-customer">
            <span className="mg-emoji">{cust.emoji}</span>
            <div>
              <div className="mg-name" lang="zh-CN">{cust.name} <span>{cust.vi}</span></div>
              {line && (
                <div className="mg-line">
                  {(showText || phase !== 'listen') ? <><span lang="zh-CN">{line.zh}</span><div className="bp">{pinyinMarks(line.zh)}</div></> : <span className="muted">🔊 (chữ đang ẩn: hãy nghe)</span>}
                  <div className="bv">{line.vi}</div>
                </div>
              )}
              <button className="small" onClick={() => speak(line?.zh ?? order.zh, 0.7)}>🔊 Nghe lại (chậm)</button>
              {phase === 'listen' && !showText && <button className="small" onClick={() => setShowText(true)}>Hiện chữ (thưởng còn 1 xu)</button>}
            </div>
          </div>
          {phase === 'listen' && (
            <>
              <div className="mg-items">
                {ITEMS.map((it) => (
                  <div key={it.id} className="mg-item">
                    <div className="mz" lang="zh-CN">{it.hanzi}</div>
                    <div className="mp">{it.pinyin} · {it.vi}</div>
                    <div className="mg-qty">
                      <button onClick={() => bump(it.id, -1)}>−</button>
                      <b>{picked[it.id] ?? 0}</b>
                      <button onClick={() => bump(it.id, 1)}>+</button>
                      <small>{it.measure} · {it.price}块</small>
                    </div>
                  </div>
                ))}
              </div>
              <button className="primary" onClick={deliver}>Đưa cho khách</button>
            </>
          )}
          {phase === 'pay' && (
            <div className="mg-pay">
              <MicButton supported={rec.supported} listening={mic.listening} onDown={mic.down} onUp={() => void mic.up()} />
              {mic.error && <div className="err">{mic.error}</div>}
              <TextFallback onSubmit={(t) => pay(t, [t], 'text')} placeholder="Gõ tổng tiền, ví dụ 一共七块" />
            </div>
          )}
          {phase === 'next' && <button className="primary" onClick={next}>{round + 1 >= ROUNDS ? 'Xem kết quả' : 'Khách tiếp theo'}</button>}
        </>
      )}
    </div>
  );
}
