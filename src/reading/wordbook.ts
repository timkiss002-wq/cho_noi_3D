export type Wordbook = Record<string, { first: number; seen: number }>;

/** Ghi một chữ đã tra vào sổ từ của người chơi. */
export function addWord(book: Wordbook, zh: string, now = Date.now()): Wordbook {
  const old = book[zh];
  return { ...book, [zh]: { first: old?.first ?? now, seen: (old?.seen ?? 0) + 1 } };
}
