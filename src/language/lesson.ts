import { WORDS, type Word } from './vocab';

/**
 * Bài đọc HSK ở 藏书阁 / 赵老师: mỗi lần dạy một từ mới của cấp kế tiếp.
 * Từ HSK L chỉ mở khi cấp tiếng Trung của người chơi ≥ L − 1 (học lần lượt).
 */
export const LESSON_ASK = /新词|生词|读书|看书|学习|学汉语|学中文|教我/;

export function wantsLesson(text: string): boolean {
  return LESSON_ASK.test(text);
}

export interface LessonPick {
  word: Word | null;
  /** Cấp HSK đang mở cho người chơi */
  open: number;
  /** Từ còn lại chưa học ở các cấp đang mở */
  left: number;
  /** Cấp thấp nhất còn từ nhưng đang khóa (cần lên cấp trước) */
  locked: number | null;
}

export function nextLessonWord(known: Record<string, unknown>, langLevel: number, words: Word[] = WORDS): LessonPick {
  const open = Math.min(6, langLevel + 1);
  const todo = words.filter((w) => w.hsk && !(w.zh in known)).sort((a, b) => a.hsk! - b.hsk!);
  const avail = todo.filter((w) => w.hsk! <= open);
  const locked = todo.find((w) => w.hsk! > open)?.hsk ?? null;
  return { word: avail[0] ?? null, open, left: avail.length, locked };
}

export const LEVEL_ZH = ['', '一', '二', '三', '四', '五', '六'];

/** Câu trả lời của thầy khi được xin học từ mới. */
export function readingReply(known: Record<string, unknown>, langLevel: number, words: Word[] = WORDS):
  { word: string | null; reply: { zh: string; vi: string; mood: 'asking' | 'happy' | 'neutral' } } {
  const p = nextLessonWord(known, langLevel, words);
  if (p.word) {
    const w = p.word;
    return { word: w.zh, reply: {
      zh: `我们读HSK${LEVEL_ZH[w.hsk!]}级的书。新词：${w.zh}。${w.example.zh}请你说：${w.zh}。`,
      vi: `Đọc sách HSK ${w.hsk}. Từ mới: ${w.zh} (${w.pinyin}) = ${w.vi}. Ví dụ: ${w.example.vi} Hãy nói: ${w.zh}`,
      mood: 'asking' } };
  }
  if (p.locked) return { word: null, reply: {
    zh: `HSK${LEVEL_ZH[p.open]}级的词你都学了！先多用这些词，再来学HSK${LEVEL_ZH[p.locked]}级。`,
    vi: `Bạn đã học hết từ HSK ${p.open} trong game. Hãy dùng chúng nhiều hơn (nhiệm vụ, ôn tập) để lên cấp tiếng Trung, rồi quay lại học HSK ${p.locked}.`,
    mood: 'neutral' } };
  return { word: null, reply: { zh: '书上的词你都学会了！太棒了！', vi: 'Bạn đã học hết từ trong sách rồi. Giỏi quá!', mood: 'happy' } };
}
