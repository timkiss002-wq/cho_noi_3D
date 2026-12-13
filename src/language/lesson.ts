import { WORDS, wordOf, type Word } from './vocab';
import { nextNewWord, studyLevel, type HskRecord } from '../curriculum/curriculum';
import { newWords } from '../curriculum/vocabularyDatabase';
import type { LearningBook } from '../curriculum/mastery';
import { unknownWords } from '../curriculum/textValidation';
import { lookupWord } from '../curriculum/lookup';

/**
 * Bài đọc HSK 2.0 ở 藏书阁 / 赵老师: mỗi lần dạy một từ MỚI của cấp đang học (cấp HSK đã đậu + 1).
 * Từ của game có câu ví dụ được dạy trước; câu ví dụ chỉ hiện khi mọi từ khác trong câu người chơi đã học.
 */
export const LESSON_ASK = /新词|生词|读书|看书|学习|学汉语|学中文|教我/;

export function wantsLesson(text: string): boolean {
  return LESSON_ASK.test(text);
}

export const LEVEL_ZH = ['', '一', '二', '三', '四', '五', '六'];

/** Câu ví dụ hợp lệ với vốn từ của người chơi (ngoài từ đang dạy), hoặc null. */
export function safeExample(target: string, book: LearningBook, words: Word[] = WORDS): Word['example'] | null {
  const w = words.find((x) => x.zh === target) ?? wordOf(target);
  if (!w?.example) return null;
  const extra = (s: string) => words.some((x) => x.zh === s);
  const bad = unknownWords(w.example.zh, (zh) => zh in book, { allow: [target], extra, knownList: Object.keys(book) });
  return bad.length ? null : w.example;
}

/** Câu trả lời của thầy khi được xin học từ mới. */
export function readingReply(book: LearningBook, hsk: HskRecord, words: Word[] = WORDS):
  { word: string | null; reply: { zh: string; vi: string; mood: 'asking' | 'happy' | 'neutral' } } {
  const lv = studyLevel(hsk);
  const prefer = words.filter((w) => w.hsk === lv).map((w) => w.zh);
  const next = nextNewWord(book, hsk, prefer);
  if (next) {
    const c = lookupWord(next.zh)!;
    const ex = safeExample(next.zh, book, words);
    return { word: next.zh, reply: {
      zh: `我们学HSK${LEVEL_ZH[lv]}级的词。新词：${next.zh}。${ex ? ex.zh : ''}请你说：${next.zh}。`,
      vi: `Từ mới HSK ${lv}: ${next.zh} (${c.pinyin}) = ${c.vi || c.en}${c.viMachine ? ' (nghĩa tham khảo)' : ''}.${ex ? ` Ví dụ: ${ex.vi}` : ''} Hãy nói: ${next.zh}`,
      mood: 'asking' } };
  }
  const total = newWords(lv).length;
  return { word: null, reply: {
    zh: `HSK${LEVEL_ZH[lv]}级的${total}个词你都见过了！我们多复习，然后考试。`,
    vi: `Bạn đã được giới thiệu đủ ${total} từ HSK ${lv}. Giờ cần ôn cho thuộc (bảng HSK, phím K) rồi thi lên cấp.`,
    mood: 'happy' } };
}
