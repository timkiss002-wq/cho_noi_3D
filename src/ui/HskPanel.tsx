import { useEffect, useMemo, useState } from 'react';
import { useGame } from '../store/gameStore';
import { allProgress, examGate, studyLevel, type ExamBlock } from '../curriculum/curriculum';
import { coverage, HSK_META, newWords } from '../curriculum/vocabularyDatabase';
import { MASTERY, reviewQueue, stateOf, type WordState } from '../curriculum/mastery';
import { lookupWord } from '../curriculum/lookup';
import { speak } from '../speech/tts';

const STATE_VI: Record<WordState, string> = {
  LOCKED: 'chưa học', INTRODUCED: 'đã giới thiệu', LEARNING: 'đang học', PRACTICING: 'đang luyện', MASTERED: 'đã thuộc', NEEDS_REVIEW: 'cần ôn',
};
const WHY_VI: Record<ExamBlock, string> = {
  locked: 'Cấp này còn khóa: phải đậu cấp trước.',
  passed: 'Đã đậu cấp này.',
  not_introduced: 'Chưa được giới thiệu đủ từ của cấp.',
  not_mastered: 'Chưa thuộc đủ từ (mỗi từ phải đúng ở nhiều kiểu bài, nhiều lần liên tiếp).',
  needs_review: 'Còn từ cần ôn lại.',
};

/**
 * Bảng tiến độ HSK 2.0 (phím K): số liệu thật từ trạng thái học từng từ.
 * Không có thanh tiến độ giả: % = số từ đã thuộc / số từ mới của cấp.
 */
export function HskPanel() {
  const open = useGame((s) => s.hskOpen);
  const learning = useGame((s) => s.learning);
  const hsk = useGame((s) => s.hsk);
  const [sel, setSel] = useState<number | null>(null);
  const [card, setCard] = useState<string | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.target instanceof HTMLInputElement) return;
      const g = useGame.getState();
      if (e.code === 'KeyK' && g.started && !g.dialogueNpc && !g.minigame) g.setHskOpen(!g.hskOpen);
      if (e.code === 'Escape' && g.hskOpen) g.setHskOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const now = Date.now();
  const study = studyLevel(hsk);
  const level = sel ?? study;
  const rows = useMemo(() => allProgress(learning, hsk, now), [learning, hsk, now]);
  const cov = useMemo(coverage, []);
  const gate = examGate(learning, hsk, study, now);
  const due = useMemo(() => reviewQueue(learning, now, 999).length, [learning, now]);
  if (!open) return null;
  const words = newWords(level);
  const c = card ? lookupWord(card) : null;
  return (
    <div className="hsk-panel" role="dialog" aria-label="Tiến độ HSK">
      <div className="scroll bamboo">
        <header>
          <h2><span className="seal" lang="zh-CN" aria-hidden="true">学</span><span lang="zh-CN">汉语水平</span> · Tiến độ HSK 2.0</h2>
          <button className="small" onClick={() => useGame.getState().setHskOpen(false)}>Đóng (K)</button>
        </header>
        <p className="hsk-now">
          Đang học <b>HSK {study}</b> · cấp nhân vật không mở được cấp HSK; phải thuộc từ và thi đậu.
          {due ? <> · <b>{due}</b> từ đến hạn ôn</> : null}
        </p>
        <table className="hsk-table">
          <thead><tr><th>Cấp</th><th>Từ mới</th><th>Đã học</th><th>Đã thuộc</th><th>Cần ôn</th><th>%</th><th>Còn lại</th><th></th></tr></thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.level} className={(p.level === level ? 'sel ' : '') + (p.locked ? 'locked' : '')} onClick={() => setSel(p.level)}>
                <td>HSK {p.level}</td><td>{p.total}</td><td>{p.introduced}</td><td>{p.mastered}</td><td>{p.review}</td>
                <td>{Math.floor(p.percent * 100)}%</td><td>{p.remaining}</td>
                <td>{p.passed ? '✅ đậu' : p.locked ? '🔒' : '📖 đang học'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="hsk-gate">
          Thi lên HSK {study + 1 > 6 ? '—' : study + 1}: {gate.ok ? 'đủ điều kiện (bài thi tổng hợp mở ở giai đoạn sau).' : WHY_VI[gate.why!]}
          {' '}Điều kiện: giới thiệu đủ từ, thuộc {Math.round(MASTERY.levelShare * 100)}% từ, không còn từ cần ôn, thi đạt {Math.round(MASTERY.examPass * 100)}%.
          Thuộc một từ = đúng ở {MASTERY.kinds} kiểu bài khác nhau, {MASTERY.streak} lần liên tiếp.
        </p>
        <h3>Từ mới HSK {level} ({words.length})</h3>
        <div className="hsk-words">
          {words.map((w) => {
            const st = stateOf(learning, w.zh, now);
            return <button key={w.zh} lang="zh-CN" className={`hw ${st.toLowerCase()}`} title={STATE_VI[st]} onClick={() => { setCard(w.zh); void speak(w.zh); }}>{w.zh}</button>;
          })}
        </div>
        {c && (
          <div className="hsk-card">
            <span lang="zh-CN" className="zh">{c.zh}</span> <span className="py">{c.pinyin}</span> <button className="small" onClick={() => speak(c.zh)}>🔊</button>
            <div>{c.vi || '—'}{c.viMachine && <small className="warn"> (nghĩa tham khảo từ CVDICT, chưa duyệt)</small>}</div>
            <small>{c.pos}{c.en ? ` · EN: ${c.en}` : ''} · {STATE_VI[stateOf(learning, c.zh, now)]}</small>
          </div>
        )}
        <details className="hsk-data">
          <summary>Dữ liệu từ vựng</summary>
          <p>{HSK_META.standard}. Nhập ngày {HSK_META.imported}.</p>
          <ul>
            {cov.map((x) => <li key={x.level}>HSK {x.level}: {x.words} từ ({x.rows} dòng / chuẩn {x.official}{x.gap ? `, ${x.gap > 0 ? 'thiếu' : 'dư'} ${Math.abs(x.gap)}` : ''}) · nghĩa Việt {Math.round(x.viShare * 100)}%</li>)}
          </ul>
          <p>Nguồn: {Object.values(HSK_META.sources).join(' · ')}. Chưa khẳng định đủ toàn bộ HSK 2.0 khi còn lệch số dòng.</p>
        </details>
      </div>
    </div>
  );
}
