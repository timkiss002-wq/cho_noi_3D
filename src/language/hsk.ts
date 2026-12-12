import levels from '../data/hsk/hsk-levels.json';

/**
 * Chuẩn từ vựng của game: HSK 3.0 (2021, GF0025-2021, 国际中文教育中文水平等级标准), cấp 1–6.
 * Danh sách lấy từ drkameleon/complete-hsk-vocabulary (MIT); xem docs/HSK.md.
 * Cấp HSK 2.0 chỉ để tham khảo, không trộn vào cấp chính.
 */
type Lists = Record<string, string>;
const toMap = (l: Lists) => {
  const m = new Map<string, number>();
  for (const [k, v] of Object.entries(l)) for (const w of v.split(' ')) if (!m.has(w)) m.set(w, Number(k));
  return m;
};
const NEW = toMap((levels as { levels: Lists }).levels);
const OLD = toMap((levels as { hsk2: Lists }).hsk2);

/** Cấp HSK 3.0 (1–6) của từ; null nếu không có trong danh sách 1–6. */
export function hskLevel(word: string): number | null { return NEW.get(word) ?? null; }
/** Cấp HSK 2.0 (tham khảo). */
export function hsk2Level(word: string): number | null { return OLD.get(word) ?? null; }
/** Số từ mỗi cấp HSK 3.0 */
export function hskCount(level: number): number { let n = 0; for (const v of NEW.values()) if (v === level) n++; return n; }
