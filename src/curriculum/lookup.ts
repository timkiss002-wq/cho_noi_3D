import { wordOf, type Word } from '../language/vocab';
import { entryOf, posLabel } from './vocabularyDatabase';

/** Thông tin một từ để hiện trên thẻ học: ưu tiên dữ liệu viết tay của game, sau đó cơ sở dữ liệu HSK 2.0. */
export interface WordCard {
  zh: string;
  pinyin: string;
  vi: string;
  /** nghĩa Việt từ CVDICT (dịch máy, chưa duyệt) */
  viMachine: boolean;
  en: string;
  pos: string;
  hsk: number | null;
  example: Word['example'] | null;
  /** từ riêng của game (không có trong HSK 2.0) */
  gameOnly: boolean;
}

export function lookupWord(zh: string): WordCard | null {
  const g = wordOf(zh);
  const e = entryOf(zh);
  if (!g && !e) return null;
  return {
    zh,
    pinyin: g?.pinyin ?? e!.py.join(' / '),
    vi: g?.vi ?? e?.vi ?? '',
    viMachine: !g && e?.viSrc === 'cvdict',
    en: e?.en ?? '',
    pos: e ? posLabel(e.pos) : '',
    hsk: e?.lv ?? null,
    example: g?.example ?? null,
    gameOnly: !e,
  };
}
