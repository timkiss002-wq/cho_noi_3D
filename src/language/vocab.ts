import vocabJson from '../data/vocab.json';

export type Pos = 'n' | 'v' | 'adj' | 'num' | 'm' | 'adv' | 'pron' | 'phrase';
export interface Word {
  zh: string;
  pinyin: string;
  vi: string;
  pos: Pos;
  /** Cấp HSK 3.0 (1–6); null = ngoài danh sách (từ riêng của game) */
  hsk: number | null;
  /** Cấp HSK 2.0, chỉ tham khảo */
  hsk2: number | null;
  /** Lượng từ đi kèm */
  measure?: string;
  example: { zh: string; vi: string };
}

export const WORDS = vocabJson as Word[];
const byZh = new Map(WORDS.map((w) => [w.zh, w]));
export const wordOf = (zh: string): Word | undefined => byZh.get(zh);

/** Nhãn cấp để hiện cho người chơi */
export function levelLabel(w: Pick<Word, 'hsk'>): string {
  return w.hsk ? `HSK ${w.hsk}` : 'ngoài HSK 1–6';
}

/** Từ chưa được giới thiệu trong danh sách (để nhiệm vụ dạy trước khi dùng). */
export function unintroduced(needed: string[], known: Record<string, unknown>): string[] {
  return needed.filter((zh) => !(zh in known));
}
