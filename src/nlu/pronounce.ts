import { pinyin } from 'pinyin-pro';
import { splitSyllable, syllableSimilarity } from './pinyin';

/**
 * Chấm phát âm theo CHỮ MÁY NHẬN ĐƯỢC (không phân tích sóng âm).
 *
 * Trình duyệt chỉ trả về chữ Hán nó nghe ra. Khi người học nói sai thanh, máy thường chọn một chữ đồng âm khác thanh
 * (买 mǎi → 卖 mài); khi sai phụ âm/vần, máy chọn chữ có âm gần (是 shì → 四 sì). So từng âm tiết của câu mẫu với câu
 * máy nghe được (có dấu thanh) sẽ chỉ ra âm tiết nào sai thanh, sai âm hay bị thiếu. Đây là ước lượng, không thay được
 * chấm phát âm bằng mô hình âm học; giao diện phải nói rõ điều đó.
 */
export type SylIssue = 'ok' | 'tone' | 'close' | 'sound' | 'missing';

export interface SylResult {
  /** Chữ trong câu mẫu */
  ch: string;
  /** Pinyin có dấu của câu mẫu */
  expected: string;
  /** Pinyin có dấu máy nghe được ('' nếu thiếu) */
  heard: string;
  heardCh: string;
  issue: SylIssue;
  /** Lời giải thích tiếng Việt ngắn cho âm tiết sai */
  note?: string;
}

export interface PronounceResult {
  /** 0–100 */
  score: number;
  syllables: SylResult[];
  /** Phương án máy nghe được dùng để chấm */
  heard: string;
  verdict: 'good' | 'ok' | 'retry';
}

interface Syl { ch: string; base: string; tone: number; marked: string }

const PUNCT = /[\s，。！？、；：,.!?;:"'“”‘’（）()…·~～-]/;

function syls(text: string): Syl[] {
  const clean = text.normalize('NFKC');
  const num = pinyin(clean, { toneType: 'num', type: 'all', v: true });
  const mark = pinyin(clean, { type: 'all' });
  const out: Syl[] = [];
  num.forEach((p, i) => {
    if (!p.isZh || PUNCT.test(p.origin)) return;
    const m = /^([a-zü]+?)([0-5])?$/i.exec(p.pinyin.toLowerCase());
    out.push({ ch: p.origin, base: (m?.[1] ?? p.pinyin).replace('ü', 'v'), tone: Number(m?.[2] ?? 0), marked: mark[i]?.pinyin ?? p.pinyin });
  });
  return out;
}

const TONE_VI = ['nhẹ', 'ngang (1)', 'sắc lên (2)', 'xuống-lên (3)', 'nặng xuống (4)'];

function sylScore(a: Syl, b: Syl): number {
  if (a.ch === b.ch) return 1;
  const s = syllableSimilarity(a.base, b.base);
  if (s === 1) return a.tone === b.tone || a.tone === 0 ? 1 : 0.6;
  return s >= 0.8 ? 0.5 : 0;
}

function judgeSyl(e: Syl, h: Syl | null): SylResult {
  const base = { ch: e.ch, expected: e.marked, heard: h?.marked ?? '', heardCh: h?.ch ?? '' };
  if (!h) return { ...base, issue: 'missing', note: `Thiếu âm “${e.marked}”` };
  if (h.ch === e.ch) return { ...base, issue: 'ok' };
  if (syllableSimilarity(e.base, h.base) === 1) {
    if (e.tone === h.tone || e.tone === 0) return { ...base, issue: 'ok' };
    return { ...base, issue: 'tone', note: `Sai thanh: cần ${e.marked} (thanh ${TONE_VI[e.tone]}), máy nghe ${h.marked} (thanh ${TONE_VI[h.tone]})` };
  }
  if (syllableSimilarity(e.base, h.base) >= 0.8) {
    const [ie, fe] = splitSyllable(e.base);
    const [ih] = splitSyllable(h.base);
    const part = ie !== ih ? `phụ âm đầu “${ie || '∅'}” (máy nghe “${ih || '∅'}”)` : `vần “${fe}”`;
    return { ...base, issue: 'close', note: `Gần đúng: chú ý ${part}` };
  }
  return { ...base, issue: 'sound', note: `Máy nghe “${h.marked}” thay vì “${e.marked}”` };
}

/** Gióng hàng hai dãy âm tiết (quy hoạch động kiểu Needleman–Wunsch, bỏ qua âm thừa của người nói). */
function align(exp: Syl[], got: Syl[]): (Syl | null)[] {
  const n = exp.length; const m = got.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1] + sylScore(exp[i - 1], got[j - 1]));
    }
  }
  const out: (Syl | null)[] = new Array(n).fill(null);
  let i = n; let j = m;
  while (i > 0 && j > 0) {
    const s = sylScore(exp[i - 1], got[j - 1]);
    if (s > 0 && dp[i][j] === dp[i - 1][j - 1] + s) { out[i - 1] = got[j - 1]; i--; j--; }
    else if (dp[i][j] === dp[i - 1][j]) i--;
    else j--;
  }
  return out;
}

const WEIGHT: Record<SylIssue, number> = { ok: 1, tone: 0.6, close: 0.5, sound: 0, missing: 0 };

const MARKS: Record<string, [string, number]> = {};
for (const [v, row] of Object.entries({ a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', v: 'ǖǘǚǜ' })) [...row].forEach((c, k) => { MARKS[c] = [v, k + 1]; });

/** Pinyin có dấu của từ điển ("zhòng", "jiāo shuǐ") → âm tiết + thanh; null nếu số âm tiết không khớp. */
function fromMarked(marked: string, n: number): { base: string; tone: number; marked: string }[] | null {
  const parts = marked.toLowerCase().replace(/[^a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü\s']/g, ' ').split(/[\s']+/).filter(Boolean);
  if (parts.length !== n) return null;
  return parts.map((p) => {
    let tone = 0; let base = '';
    for (const c of p) { const m = MARKS[c]; if (m) { tone = m[1]; base += m[0]; } else base += c === 'ü' ? 'v' : c; }
    return { base, tone, marked: p };
  });
}

function assessOne(expected: string, heard: string, expectedPinyin?: string): PronounceResult {
  let exp = syls(expected);
  // Từ điển biết cách đọc đúng nghĩa (种 zhòng "trồng"), ưu tiên hơn cách đọc mặc định của pinyin-pro
  const fix = expectedPinyin ? fromMarked(expectedPinyin, exp.length) : null;
  if (fix) exp = exp.map((e, i) => ({ ...e, ...fix[i] }));
  const got = syls(heard);
  const al = align(exp, got);
  const res = exp.map((e, k) => judgeSyl(e, al[k]));
  const score = exp.length ? Math.round((res.reduce((s, r) => s + WEIGHT[r.issue], 0) / exp.length) * 100) : 0;
  return { score, syllables: res, heard, verdict: score >= 90 ? 'good' : score >= 60 ? 'ok' : 'retry' };
}

/** Chấm câu mẫu với mọi phương án máy nghe được, lấy phương án tốt nhất. */
export function assessPronunciation(expected: string, alternatives: string[], expectedPinyin?: string): PronounceResult {
  const alts = alternatives.filter((a) => a.trim());
  if (!alts.length) return { ...assessOne(expected, '', expectedPinyin), heard: '' };
  return alts.map((a) => assessOne(expected, a, expectedPinyin)).sort((a, b) => b.score - a.score)[0];
}
