import wordsJson from '../data/hsk2/words.json';
import metaJson from '../data/hsk2/meta.json';

/**
 * Cơ sở dữ liệu từ vựng HSK 2.0 (nguồn sự thật cho cấp HSK).
 * Mỗi mục là một TỪ (chữ giản thể); từ đa âm/đa loại (长, 得, 还, 只…) có nhiều pinyin và `rows` > 1
 * vì danh sách chính thức tính mỗi cách đọc một dòng.
 * `lv` = cấp đầu tiên từ xuất hiện (từ MỚI của cấp đó); `also` = cấp cao hơn có lặp lại (không tính là từ mới).
 */
export interface HskEntry {
  zh: string;
  py: string[];
  lv: number;
  rows: number;
  also?: number[];
  pos: string[];
  en: string;
  vi: string | null;
  /** 'game' = nghĩa viết tay trong vocab.json; 'reviewed' = đã duyệt tay (vi-overrides.json); 'cvdict' = CVDICT (dịch máy, cần duyệt); null = chưa có */
  viSrc: 'game' | 'reviewed' | 'cvdict' | null;
}

export const HSK_ENTRIES = wordsJson as HskEntry[];
export const HSK_META = metaJson as {
  standard: string; official: number[]; imported: string;
  sources: Record<string, string>;
  patched: { zh: string; level: number }[];
  per: { level: number; words: number; rows: number; checkRows: number; vi: number; viGame: number; viReviewed?: number }[];
};

const byZh = new Map(HSK_ENTRIES.map((e) => [e.zh, e]));
export const HSK2_LEVEL = new Map(HSK_ENTRIES.map((e) => [e.zh, e.lv]));
export const entryOf = (zh: string): HskEntry | undefined => byZh.get(zh);
export const LEVELS = [1, 2, 3, 4, 5, 6] as const;

const NEW = new Map<number, HskEntry[]>(LEVELS.map((l) => [l, HSK_ENTRIES.filter((e) => e.lv === l)]));
/** Từ MỚI của cấp (không lặp từ cấp dưới). */
export const newWords = (level: number): HskEntry[] => NEW.get(level) ?? [];
/** Toàn bộ từ cần biết tới hết cấp (cộng dồn 1…level, mỗi từ một lần). */
export const cumulativeWords = (level: number): HskEntry[] => LEVELS.filter((l) => l <= level).flatMap((l) => newWords(l));

/** Nhãn từ loại tiếng Việt (mã ICTCLAS của nguồn). */
const POS_VI: Record<string, string> = {
  n: 'danh từ', v: 'động từ', vn: 'danh động từ', a: 'tính từ', an: 'danh tính từ', ad: 'phó tính từ', d: 'phó từ',
  b: 'từ khu biệt', q: 'lượng từ', qv: 'lượng từ động', qt: 'lượng từ thời gian', t: 'từ thời gian', c: 'liên từ',
  p: 'giới từ', r: 'đại từ', l: 'thành ngữ', i: 'thành ngữ', m: 'số từ', f: 'phương vị từ', u: 'trợ từ', y: 'trợ từ ngữ khí',
  e: 'thán từ', o: 'tượng thanh', s: 'từ nơi chốn', z: 'từ trạng thái', nr: 'tên người', ns: 'địa danh', nz: 'danh từ riêng',
  g: 'hình vị', tg: 'hình vị thời gian', cc: 'liên từ',
};
export const posLabel = (codes: string[]): string => [...new Set(codes.map((c) => POS_VI[c]).filter(Boolean))].slice(0, 3).join(', ');

/** Kiểm định dữ liệu (dùng trong test và trang thống kê). Trả về danh sách lỗi; rỗng = hợp lệ. */
export function validateDatabase(entries: HskEntry[] = HSK_ENTRIES): string[] {
  const errs: string[] = [];
  const seen = new Set<string>();
  const TONE = /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/;
  for (const e of entries) {
    if (seen.has(e.zh)) errs.push(`trùng từ ${e.zh}`);
    seen.add(e.zh);
    if (!/^[㐀-鿿]+$/.test(e.zh)) errs.push(`${e.zh}: không phải chữ Hán`);
    if (!(e.lv >= 1 && e.lv <= 6)) errs.push(`${e.zh}: cấp ${e.lv}`);
    if (!e.py.length || e.py.some((p) => !p)) errs.push(`${e.zh}: thiếu pinyin`);
    // mỗi chữ (trừ khinh thanh) phải có dấu: ít nhất một pinyin có dấu thanh, trừ từ toàn khinh thanh như 吗/呢/了
    if (!e.py.some((p) => TONE.test(p)) && !['吗', '呢', '了', '的', '吧', '着', '啊', '么', '们', '呀', '嘛', '过'].includes(e.zh)) errs.push(`${e.zh}: pinyin không có dấu thanh (${e.py.join('/')})`);
    if (e.rows < 1) errs.push(`${e.zh}: rows`);
    if (e.also?.some((a) => a <= e.lv)) errs.push(`${e.zh}: cấp lặp lại phải cao hơn cấp mới`);
    if (e.vi && !e.viSrc) errs.push(`${e.zh}: nghĩa Việt không rõ nguồn`);
  }
  return errs;
}

/** Báo cáo độ phủ so với số dòng chính thức — không bao giờ nói "đủ" khi còn thiếu. */
export function coverage() {
  return HSK_META.per.map((p) => ({
    level: p.level,
    words: p.words,
    rows: p.rows,
    official: HSK_META.official[p.level - 1],
    gap: HSK_META.official[p.level - 1] - p.rows,
    viShare: p.vi / p.words,
  }));
}
