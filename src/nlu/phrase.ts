import { tokenize, syllables, syllableSimilarity } from './pinyin';

/** Chuỗi âm tiết `needle` có nằm trong `hay` không (cho phép sai thanh/âm gần). */
export function containsSyl(hay: string[], needle: string[]): boolean {
  for (let i = 0; i + needle.length <= hay.length; i++) {
    if (needle.every((s, k) => syllableSimilarity(hay[i + k], s) >= 0.8)) return true;
  }
  return false;
}

export const sylOf = (text: string) => tokenize(text).map((t) => t.py).filter(Boolean);

/** Câu có chứa một trong các cụm (so theo pinyin) không. */
export function saysAny(text: string, phrases: string[]): boolean {
  const hay = sylOf(text);
  return phrases.some((p) => text.includes(p) || containsSyl(hay, syllables(p)));
}

/** Cụm dài nhất khớp trong danh sách (id → các cách gọi). */
export function longestMatch<T extends { id: string; names: string[] }>(text: string, entries: T[]): T | null {
  const hay = sylOf(text);
  let best: { e: T; len: number } | null = null;
  for (const e of entries) {
    for (const n of e.names) {
      const syl = syllables(n);
      if ((text.includes(n) || containsSyl(hay, syl)) && (!best || syl.length > best.len)) best = { e, len: syl.length };
    }
  }
  return best?.e ?? null;
}
