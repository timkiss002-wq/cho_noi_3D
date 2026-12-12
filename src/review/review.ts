import { saysAny } from '../nlu/phrase';

/** Một từ ôn được: chữ, pinyin, nghĩa tiếng Việt. */
export interface VocabEntry { zh: string; pinyin: string; vi: string }

/** Hộp Leitner: cấp càng cao càng lâu mới hỏi lại. */
export type ReviewState = Record<string, { level: number; due: number }>;

const MIN = 60_000;
/** Khoảng chờ theo cấp: 10 phút, 1 giờ, 1 ngày, 3 ngày, 7 ngày */
export const INTERVALS = [10 * MIN, 60 * MIN, 24 * 60 * MIN, 3 * 24 * 60 * MIN, 7 * 24 * 60 * MIN];

/** Các từ người chơi đã gặp (có trong sổ từ) và có nghĩa để hỏi. */
export function candidates(wordbook: Record<string, unknown>, vocab: VocabEntry[]): VocabEntry[] {
  return vocab.filter((v) => v.vi && v.zh.length <= 6 && v.zh in wordbook);
}

/** Từ đến hạn ôn: từ chưa ôn lần nào hoặc đã quá hạn, quá hạn lâu nhất trước. */
export function pickDue(cands: VocabEntry[], st: ReviewState, now: number, skip: string[] = []): VocabEntry | null {
  const due = cands
    .filter((c) => !skip.includes(c.zh))
    .map((c) => ({ c, due: st[c.zh]?.due ?? 0 }))
    .filter((x) => x.due <= now)
    .sort((a, b) => a.due - b.due);
  return due[0]?.c ?? null;
}

export function grade(st: ReviewState, zh: string, correct: boolean, now: number): ReviewState {
  const level = correct ? Math.min((st[zh]?.level ?? 0) + 1, INTERVALS.length - 1) : 0;
  return { ...st, [zh]: { level, due: now + INTERVALS[correct ? level : 0] } };
}

/** Người chơi nói đúng từ cần nhớ (so theo chữ hoặc pinyin gần đúng). */
export function answers(text: string, v: VocabEntry): boolean {
  return saysAny(text, [v.zh]);
}

/** Câu đố ôn tập để NPC/vẹt hỏi: “thảo dược màu vàng” tiếng Trung nói thế nào? */
export function reviewQuestion(v: VocabEntry, asker: 'npc' | 'parrot') {
  return asker === 'parrot'
    ? { zh: '考考你！这个中文怎么说？', vi: `🦜 Đố bạn: “${v.vi}” tiếng Trung nói thế nào?`, mood: 'asking' as const }
    : { zh: '考考你！这个中文怎么说？', vi: `Đố cháu: “${v.vi}” tiếng Trung nói thế nào? (Giữ nút micro và nói.)`, mood: 'asking' as const };
}
