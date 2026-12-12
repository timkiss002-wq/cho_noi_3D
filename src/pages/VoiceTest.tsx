import { useState } from 'react';
import { useRecognizer } from '../speech/useRecognizer';
import { speak } from '../speech/tts';
import { pinyinMarks } from '../nlu/display';
import { judge, type Judgement } from '../nlu/voiceTest';
import { downloadCsv } from '../game/log';
import { useHoldToTalk } from '../ui/useHoldToTalk';
import { MicButton } from '../ui/MicButton';
import words from '../data/words30.json';

const TRIES = 5;
const KEY = 'cho-noi.voicetest';

interface Attempt extends Judgement {
  word: string;
  trial: number;
  heard: string;
  alternatives: string[];
  time: string;
  browser: string;
}

function load(): Attempt[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '—');

export function VoiceTest() {
  const rec = useRecognizer();
  const [attempts, setAttempts] = useState<Attempt[]>(load);
  const [idx, setIdx] = useState(() => {
    const a = load();
    const i = (words as string[]).findIndex((w) => a.filter((x) => x.word === w).length < TRIES);
    return i < 0 ? 0 : i;
  });
  const [confirmClear, setConfirmClear] = useState(false);
  const word = (words as string[])[idx];
  const mine = attempts.filter((a) => a.word === word);

  function save(next: Attempt[]) {
    setAttempts(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  }

  const mic = useHoldToTalk(rec, (alts) => {
    const j = judge(word, alts);
    const a: Attempt = {
      word, trial: mine.length + 1, heard: alts[0] ?? '', alternatives: alts, ...j,
      time: new Date().toISOString(), browser: navigator.userAgent,
    };
    const next = [...attempts, a];
    save(next);
    if (mine.length + 1 >= TRIES && idx < words.length - 1) setTimeout(() => setIdx(idx + 1), 700);
  });

  const total = attempts.length;
  const exact = attempts.filter((a) => a.exact).length;
  const top = attempts.filter((a) => a.pinyinTop).length;
  const any = attempts.filter((a) => a.pinyinAny).length;
  const lastA = mine.at(-1);

  return (
    <div className="voicetest">
      <h2>Chặng 0 · Thử giọng: {words.length} từ × {TRIES} lần</h2>
      <p className="note">
        Mục đích: đo xem bộ nhận giọng đang dùng ({rec.name}, zh-CN) nghe đúng từ ngắn được bao nhiêu trước khi đầu tư dựng 3D.
        Âm thanh được gửi đi để nhận dạng (Web Speech API gửi lên máy chủ của trình duyệt; bản chạy trên claude.ai dùng chức năng đọc chính tả của Claude); trang này chỉ lưu chữ nghe được, trong máy bạn.
      </p>

      <div className="vt-card">
        <div className="vt-nav">
          <button onClick={() => setIdx(Math.max(0, idx - 1))} disabled={idx === 0}>◀</button>
          <span>Từ {idx + 1}/{words.length} · lần {Math.min(mine.length + 1, TRIES)}/{TRIES}</span>
          <button onClick={() => setIdx(Math.min(words.length - 1, idx + 1))} disabled={idx === words.length - 1}>▶</button>
        </div>
        <div className="vt-word" lang="zh-CN">{word}</div>
        <div className="vt-py">{pinyinMarks(word)}</div>
        <button className="small" onClick={() => speak(word)}>🔊 Nghe mẫu</button>
        <div className="vt-mic">
          <MicButton supported={rec.supported} listening={mic.listening} onDown={mic.down} onUp={() => void mic.up()} />
        </div>
        {mic.error && <div className="err">{mic.error}</div>}
        <div className="heard">
          <div className="label">Máy nghe được</div>
          <div className="heard-text" lang="zh-CN">{mic.listening ? mic.interim || '…' : lastA?.heard || '—'}</div>
          {lastA && !mic.listening && (
            <div className="heard-meta">
              {lastA.exact ? '✅ đúng chữ' : lastA.pinyinTop ? '🟡 đúng pinyin, khác chữ' : lastA.pinyinAny ? '🟠 chỉ đúng ở phương án phụ' : '❌ sai'}
              {lastA.alternatives.length > 1 && <div className="alts">Phương án: {lastA.alternatives.join(' / ')}</div>}
            </div>
          )}
        </div>
        <div className="dots">
          {Array.from({ length: TRIES }, (_, i) => {
            const a = mine[i];
            return <span key={i} className={`dot ${a ? (a.pinyinTop ? 'ok' : 'bad') : ''}`} />;
          })}
        </div>
      </div>

      <div className="vt-summary">
        <div><b>{total}</b> lượt / {words.length * TRIES}</div>
        <div>Đúng chữ Hán: <b>{pct(exact, total)}</b></div>
        <div>Đúng pinyin (phương án đầu): <b>{pct(top, total)}</b></div>
        <div>Đúng pinyin (bất kỳ phương án): <b>{pct(any, total)}</b></div>
        <button className="small" disabled={!total} onClick={() => downloadCsv('cho-noi-thu-giong.csv', attempts as unknown as Record<string, unknown>[])}>Tải CSV</button>
        {confirmClear ? (
          <>
            <span>Xoá hết?</span>
            <button className="small" onClick={() => { save([]); setIdx(0); setConfirmClear(false); }}>Xoá</button>
            <button className="small" onClick={() => setConfirmClear(false)}>Thôi</button>
          </>
        ) : (
          <button className="small" onClick={() => setConfirmClear(true)}>Xoá kết quả</button>
        )}
      </div>

      <table className="vt-table">
        <thead><tr><th>Từ</th><th>Pinyin</th><th>Lượt</th><th>Đúng chữ</th><th>Đúng pinyin</th><th>Bất kỳ</th></tr></thead>
        <tbody>
          {(words as string[]).map((w, i) => {
            const a = attempts.filter((x) => x.word === w);
            return (
              <tr key={w} className={i === idx ? 'cur' : ''} onClick={() => setIdx(i)}>
                <td lang="zh-CN">{w}</td><td>{pinyinMarks(w)}</td><td>{a.length}</td>
                <td>{a.filter((x) => x.exact).length}</td>
                <td>{a.filter((x) => x.pinyinTop).length}</td>
                <td>{a.filter((x) => x.pinyinAny).length}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
