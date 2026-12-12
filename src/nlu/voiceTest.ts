import { tokenize, syllables } from './pinyin';

export interface Judgement {
  /** Phương án đầu đúng y chữ Hán (bỏ dấu câu) */
  exact: boolean;
  /** Phương án đầu chứa đúng âm tiết pinyin không dấu của từ */
  pinyinTop: boolean;
  /** Có ít nhất một phương án chứa đúng pinyin (cách game đang dùng) */
  pinyinAny: boolean;
}

function containsSeq(hay: string[], needle: string[]): boolean {
  if (needle.length === 0) return false;
  for (let i = 0; i + needle.length <= hay.length; i++) {
    if (needle.every((s, k) => hay[i + k] === s)) return true;
  }
  return false;
}

export function judge(word: string, alts: string[]): Judgement {
  const target = syllables(word);
  const strip = (s: string) => tokenize(s).map((t) => t.ch).join('');
  const pyOf = (s: string) => tokenize(s).map((t) => t.py).filter(Boolean);
  const top = alts[0] ?? '';
  return {
    exact: strip(top) === word,
    pinyinTop: containsSeq(pyOf(top), target),
    pinyinAny: alts.some((a) => containsSeq(pyOf(a), target)),
  };
}
