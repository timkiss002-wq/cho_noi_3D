import { LEVELS, newWords, entryOf, type HskEntry } from './vocabularyDatabase';
import { MASTERY, stateOf, type LearningBook, type MasteryConfig } from './mastery';

/**
 * Engine giáo trình HSK 2.0.
 * Cấp HSK của người chơi = số bài thi lên cấp đã đậu (tách hẳn khỏi cấp nhân vật).
 * Đang học cấp N = passed + 1. Từ của cấp > N bị LOCKED (không mở bài, trừ khi game cần dạy riêng).
 * Lên cấp N+1 chỉ khi: mọi từ mới cấp N đã giới thiệu, đủ phần MASTERED theo cấu hình, không còn từ cần ôn,
 * và đậu bài thi tổng hợp — mọi điều kiện kiểm tra ở logic game, không chỉ ở giao diện.
 */
export interface HskRecord {
  /** cấp đã đậu, tăng dần 1,2,3… */
  passed: number[];
  /** lần thi gần nhất mỗi cấp: [thời điểm, điểm 0..1] */
  exams: Record<number, [number, number][]>;
}
export const freshHsk = (): HskRecord => ({ passed: [], exams: {} });

/** Cấp đã đạt (0 = chưa đạt cấp nào). Chỉ tính chuỗi liên tục 1,2,3… */
export function passedLevel(r: HskRecord): number {
  let n = 0;
  while (r.passed.includes(n + 1)) n++;
  return n;
}
export const studyLevel = (r: HskRecord): number => Math.min(6, passedLevel(r) + 1);

export interface LevelProgress {
  level: number;
  total: number;
  introduced: number;
  learning: number;
  mastered: number;
  review: number;
  /** % hoàn thành = từ MASTERED / tổng */
  percent: number;
  /** số từ còn thiếu để đủ điều kiện thi */
  remaining: number;
  locked: boolean;
  passed: boolean;
}

export function levelProgress(book: LearningBook, r: HskRecord, level: number, now: number, cfg: MasteryConfig = MASTERY): LevelProgress {
  const words = newWords(level);
  let introduced = 0, mastered = 0, review = 0, learning = 0;
  for (const w of words) {
    const st = stateOf(book, w.zh, now);
    if (st === 'LOCKED') continue;
    introduced++;
    if (st === 'MASTERED') mastered++;
    else if (st === 'NEEDS_REVIEW') review++;
    else learning++;
  }
  const need = Math.ceil(words.length * cfg.levelShare);
  return {
    level, total: words.length, introduced, learning, mastered, review,
    percent: words.length ? mastered / words.length : 0,
    remaining: Math.max(0, need - mastered) + review,
    locked: level > studyLevel(r),
    passed: r.passed.includes(level),
  };
}

export type ExamBlock = 'locked' | 'passed' | 'not_introduced' | 'not_mastered' | 'needs_review';
/** Có được thi lên cấp không; nếu không thì lý do. */
export function examGate(book: LearningBook, r: HskRecord, level: number, now: number, cfg: MasteryConfig = MASTERY): { ok: boolean; why?: ExamBlock; p: LevelProgress } {
  const p = levelProgress(book, r, level, now, cfg);
  if (p.passed) return { ok: false, why: 'passed', p };
  if (level !== studyLevel(r)) return { ok: false, why: 'locked', p };
  if (p.introduced < p.total) return { ok: false, why: 'not_introduced', p };
  if (p.review > 0) return { ok: false, why: 'needs_review', p };
  if (p.mastered < Math.ceil(p.total * cfg.levelShare)) return { ok: false, why: 'not_mastered', p };
  return { ok: true, p };
}

/** Ghi kết quả thi. Chỉ đậu khi đủ điều kiện VÀ điểm ≥ ngưỡng; nếu chưa đủ điều kiện thì không ghi. */
export function submitExam(book: LearningBook, r: HskRecord, level: number, score: number, now: number, cfg: MasteryConfig = MASTERY): { record: HskRecord; passed: boolean; why?: ExamBlock } {
  const g = examGate(book, r, level, now, cfg);
  if (!g.ok) return { record: r, passed: false, why: g.why };
  const exams = { ...r.exams, [level]: [...(r.exams[level] ?? []), [now, score] as [number, number]].slice(-10) };
  const passed = score >= cfg.examPass;
  return { record: { passed: passed ? [...r.passed, level] : r.passed, exams }, passed };
}

/** Từ có thể mở bài không: từ HSK của cấp ≤ cấp đang học; từ ngoài HSK (từ riêng của game) luôn mở được. */
export function canIntroduce(r: HskRecord, zh: string): boolean {
  const e = entryOf(zh);
  return !e || e.lv <= studyLevel(r);
}

/** Từ mới kế tiếp để dạy ở cấp đang học (ưu tiên danh sách `prefer`, ví dụ từ có câu ví dụ trong game). */
export function nextNewWord(book: LearningBook, r: HskRecord, prefer: string[] = []): HskEntry | null {
  const lv = studyLevel(r);
  const pool = newWords(lv).filter((w) => !book[w.zh]);
  const pref = new Set(prefer);
  return pool.find((w) => pref.has(w.zh)) ?? pool[0] ?? null;
}

export function allProgress(book: LearningBook, r: HskRecord, now: number, cfg: MasteryConfig = MASTERY): LevelProgress[] {
  return LEVELS.map((l) => levelProgress(book, r, l, now, cfg));
}
