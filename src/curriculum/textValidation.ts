import { entryOf } from './vocabularyDatabase';

/**
 * Kiểm tra câu chữ Hán theo vốn từ của người chơi (tất định, không dùng LLM).
 * Tách từ bằng khớp dài nhất theo từ điển (HSK 2.0 + từ riêng của game), rồi báo các từ chưa học.
 */
const HAN = /[㐀-鿿]/;

export function tokenize(text: string, extra: (zh: string) => boolean = () => false, maxLen = 6): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    if (!HAN.test(text[i])) { i++; continue; }
    let len = Math.min(maxLen, text.length - i);
    for (; len > 1; len--) {
      const s = text.slice(i, i + len);
      if (entryOf(s) || extra(s)) break;
    }
    out.push(text.slice(i, i + len));
    i += len;
  }
  return out;
}

/**
 * Từ chưa biết trong câu. `known(zh)` cho biết người chơi đã được giới thiệu từ đó chưa.
 * `allow` = từ đang dạy (được phép mới). Một chữ đơn lẻ không phải từ trong từ điển được coi là biết
 * nếu nó nằm trong một từ đã biết (ví dụ 们 trong 我们).
 */
export function unknownWords(text: string, known: (zh: string) => boolean, opts: { allow?: string[]; extra?: (zh: string) => boolean; knownList?: string[] } = {}): string[] {
  const allow = new Set(opts.allow ?? []);
  const inKnown = (ch: string) => (opts.knownList ?? []).some((w) => w.includes(ch));
  const toks = tokenize(text, (s) => allow.has(s) || !!opts.extra?.(s));
  const bad: string[] = [];
  for (const t of toks) {
    if (allow.has(t) || known(t)) continue;
    if (t.length === 1 && !entryOf(t) && !opts.extra?.(t) && inKnown(t)) continue;
    if (!bad.includes(t)) bad.push(t);
  }
  return bad;
}
