import { pinyinMarks } from '../nlu/display';
import signs from '../data/signs.json';

export interface SignEntry {
  zh: string;
  pinyin: string;
  vi: string;
  /** Từng từ trong biển: [chữ, pinyin, nghĩa] */
  words: [string, string, string][];
}

const BY_ZH = new Map((signs as SignEntry[]).map((s) => [s.zh, s]));

/** Tra chữ trên biển hiệu/tên. Chữ chưa có trong dữ liệu vẫn có pinyin tự sinh (chưa có nghĩa). */
export function lookupSign(zh: string): SignEntry {
  return BY_ZH.get(zh) ?? { zh, pinyin: pinyinMarks(zh), vi: '', words: [] };
}

export function hasChinese(s: string): boolean {
  return /[㐀-鿿]/.test(s);
}
