import levels from '../data/hsk/hsk-levels.json';
import { HSK2_LEVEL } from '../curriculum/vocabularyDatabase';

/**
 * Chuẩn từ vựng chính của game: HSK 2.0 (cấp 1–6, 150/150/300/600/1300/2500 dòng).
 * Dữ liệu: src/data/hsk2/words.json (scripts/import-hsk2.mjs, xem docs/HSK.md).
 * HSK 3.0 (2021) chỉ còn để tham khảo, không trộn vào cấp chính.
 */
type Lists = Record<string, string>;
const toMap = (l: Lists) => {
  const m = new Map<string, number>();
  for (const [k, v] of Object.entries(l)) for (const w of v.split(' ')) if (!m.has(w)) m.set(w, Number(k));
  return m;
};
const HSK30 = toMap((levels as { levels: Lists }).levels);

/** Cấp HSK 2.0 (1–6) mà từ được giới thiệu lần đầu; null nếu không có trong danh sách. */
export function hskLevel(word: string): number | null { return HSK2_LEVEL.get(word) ?? null; }
/** Cấp HSK 3.0 (2021), chỉ tham khảo. */
export function hsk30Level(word: string): number | null { return HSK30.get(word) ?? null; }
/** Số từ MỚI của cấp HSK 2.0 (không tính từ cấp dưới). */
export function hskCount(level: number): number { let n = 0; for (const v of HSK2_LEVEL.values()) if (v === level) n++; return n; }
