import { pinyin } from 'pinyin-pro';

/** Một ký tự sau khi chuẩn hoá: chữ gốc + pinyin không dấu (rỗng nếu không phải chữ Hán). */
export interface Token {
  ch: string;
  py: string;
}

const PUNCT = /[\s，。！？、；：,.!?;:"'“”‘’（）()…·~～-]/;

/** Đổi chuỗi nghe được thành dãy token (bỏ dấu câu, giữ chữ số và chữ Latin). */
export function tokenize(text: string): Token[] {
  const clean = text.normalize('NFKC');
  const parts = pinyin(clean, { toneType: 'none', type: 'all', v: true });
  const out: Token[] = [];
  for (const p of parts) {
    if (PUNCT.test(p.origin)) continue;
    out.push({ ch: p.origin, py: p.isZh ? p.pinyin.toLowerCase() : '' });
  }
  return out;
}

/** Pinyin không dấu của một từ, dạng mảng âm tiết. */
export function syllables(word: string): string[] {
  return tokenize(word).map((t) => t.py).filter(Boolean);
}

const INITIALS = ['zh', 'ch', 'sh', 'b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'h', 'j', 'q', 'x', 'r', 'z', 'c', 's', 'y', 'w'];

export function splitSyllable(s: string): [string, string] {
  for (const i of INITIALS) if (s.startsWith(i)) return [i, s.slice(i.length)];
  return ['', s];
}

/** Các cặp người Việt (và máy nhận giọng) hay lẫn. */
const CLOSE_INITIALS = [
  ['b', 'p'], ['d', 't'], ['g', 'k'], ['z', 'zh'], ['c', 'ch'], ['s', 'sh'], ['n', 'l'], ['f', 'h'], ['r', 'l'], ['j', 'z'], ['q', 'c'], ['x', 's'],
];
const CLOSE_FINALS = [
  ['an', 'ang'], ['en', 'eng'], ['in', 'ing'], ['ian', 'iang'], ['uan', 'uang'], ['ong', 'eng'],
];

function close(pairs: string[][], a: string, b: string): boolean {
  return pairs.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

/**
 * Độ giống nhau của hai âm tiết không dấu (0..1).
 * Giống hệt = 1; lệch một phần (thanh mẫu hoặc vận mẫu) trong cặp hay lẫn = 0.8; còn lại = 0.
 */
export function syllableSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const [ia, fa] = splitSyllable(a);
  const [ib, fb] = splitSyllable(b);
  if (fa === fb && close(CLOSE_INITIALS, ia, ib)) return 0.8;
  if (ia === ib && close(CLOSE_FINALS, fa, fb)) return 0.8;
  return 0;
}
