import { tokenize, syllables, syllableSimilarity, type Token } from './pinyin';
import { isNumberChar, parseNumber, MEASURES } from './numbers';

export interface ItemDef {
  id: string;
  hanzi: string;
  pinyin: string;
  vi: string;
  measure: string;
  measures: string[];
  price: number;
  model: string;
}

export interface OrderLine {
  itemId: string;
  /** null = người chơi không nói số lượng */
  qty: number | null;
  /** Lượng từ nghe được (đã quy về chữ chuẩn), null nếu không có */
  measure: string | null;
  /** false khi lượng từ không hợp với món (ví dụ 一个豆浆) */
  measureOk: boolean;
  /** 1 = khớp chính xác, < 1 = khớp gần đúng theo pinyin */
  score: number;
}

export type Intent =
  | { type: 'greet' }
  | { type: 'order'; lines: OrderLine[] }
  | { type: 'correct'; lines: OrderLine[] }
  | { type: 'cancel'; itemIds: string[] }
  | { type: 'set_qty'; qty: number; measure: string | null }
  | { type: 'ask_price'; itemId: string | null }
  /** Hỏi nghĩa / cách đọc: 这个汉字是什么意思？ 包子是什么意思？ 这个怎么读？ */
  | { type: 'ask_meaning'; itemId: string | null }
  | { type: 'done' }
  /** Đồng ý nhận việc: 好的, 可以, 没问题 */
  | { type: 'accept' }
  /** Ăn đồ trong túi: 我要吃包子 */
  | { type: 'eat'; itemId: string | null }
  /** Bán đồ hái được: 我想卖草 */
  | { type: 'sell' }
  | { type: 'thanks' }
  | { type: 'unknown' };

export interface MatchResult {
  heard: string;
  pinyin: string;
  intent: Intent;
}

/** Ngưỡng tối thiểu cho mỗi âm tiết khi so món. */
const MIN_SCORE = 0.8;

interface Span {
  itemId: string;
  start: number;
  end: number; // không bao gồm
  score: number;
}

function findItems(tokens: Token[], items: ItemDef[]): Span[] {
  const candidates: Span[] = [];
  for (const item of items) {
    const syl = syllables(item.hanzi);
    const L = syl.length;
    for (let i = 0; i + L <= tokens.length; i++) {
      const window = tokens.slice(i, i + L);
      let score: number;
      if (window.map((t) => t.ch).join('') === item.hanzi) {
        score = 1;
      } else {
        score = Math.min(...window.map((t, k) => syllableSimilarity(t.py, syl[k])));
      }
      if (score >= MIN_SCORE) candidates.push({ itemId: item.id, start: i, end: i + L, score });
    }
  }
  // Ưu tiên điểm cao, sau đó vị trí sớm; bỏ các đoạn chồng lên nhau.
  candidates.sort((a, b) => b.score - a.score || a.start - b.start);
  const taken: Span[] = [];
  for (const c of candidates) {
    if (taken.every((t) => c.end <= t.start || c.start >= t.end)) taken.push(c);
  }
  return taken.sort((a, b) => a.start - b.start);
}

function measureAt(tokens: Token[], i: number): string | null {
  const t = tokens[i];
  if (!t) return null;
  if (Object.values(MEASURES).includes(t.ch)) return t.ch;
  return MEASURES[t.py] ?? null;
}

/** Đọc cụm "số (+ lượng từ)" kết thúc ngay trước vị trí end. */
function quantityBefore(tokens: Token[], end: number, floor: number) {
  let i = end - 1;
  let measure: string | null = null;
  if (i >= floor) {
    const m = measureAt(tokens, i);
    if (m) {
      measure = m;
      i--;
    }
  }
  let j = i;
  while (j >= floor && isNumberChar(tokens[j].ch)) j--;
  const qty = parseNumber(tokens.slice(j + 1, i + 1).map((t) => t.ch).join(''));
  if (qty === null) return null;
  return { qty, measure };
}

/** Đọc cụm "số (+ lượng từ)" bắt đầu tại start (dùng cho 包子两个). */
function quantityAfter(tokens: Token[], start: number, ceil: number) {
  let j = start;
  while (j < ceil && isNumberChar(tokens[j].ch)) j++;
  const qty = parseNumber(tokens.slice(start, j).map((t) => t.ch).join(''));
  if (qty === null) return null;
  const measure = j < ceil ? measureAt(tokens, j) : null;
  return { qty, measure };
}

function findStandaloneQty(tokens: Token[]) {
  for (let i = 0; i < tokens.length; i++) {
    if (isNumberChar(tokens[i].ch)) {
      const q = quantityAfter(tokens, i, tokens.length);
      if (q) return q;
    }
  }
  return null;
}

function has(py: string, phrase: string): boolean {
  return py.includes(` ${phrase} `);
}

const MEANING = ['shen me yi si', 'sha yi si', 'zen me du', 'zen me nian', 'zen me shuo', 'shi shen me zi', 'shi shen me'];
const PRICE = ['duo shao qian', 'duo shao', 'ji kuai', 'ji kuai qian'];
const DONE = ['gei ni', 'zhao dao le', 'jiu zhe xie', 'hao le', 'mai dan', 'jie zhang', 'gou le', 'mei le', 'bu yao le', 'jiu zhe yang'];
const ACCEPT_PHRASES = ['hao de', 'ke yi', 'mei wen ti', 'dang ran', 'hao ba', 'hao a', 'xing a', 'mei wen ti'];
const ACCEPT_EXACT = ['hao', 'xing', 'dui', 'en', 'hao hao', 'hao de hao de'];
const THANKS = ['xie xie', 'zai jian', 'xie le'];
const GREET = ['ni hao', 'nin hao', 'lao ban hao', 'zao shang hao', 'zao'];

export function matchIntent(text: string, items: ItemDef[]): MatchResult {
  const tokens = tokenize(text);
  const pyList = tokens.map((t) => t.py || t.ch);
  const py = ` ${pyList.join(' ')} `;
  const result = (intent: Intent): MatchResult => ({ heard: text, pinyin: pyList.join(' '), intent });

  if (tokens.length === 0) return result({ type: 'unknown' });

  const spans = findItems(tokens, items);
  const itemById = new Map(items.map((it) => [it.id, it]));

  if (spans.length > 0) {
    const lines: (OrderLine & { negated: boolean })[] = spans.map((s, k) => {
      const prevEnd = k === 0 ? 0 : spans[k - 1].end;
      const nextStart = k === spans.length - 1 ? tokens.length : spans[k + 1].start;
      // Số lượng đứng sau món (包子两个) chỉ xét cho món cuối, để không "cướp" số của món kế tiếp.
      const isLast = k === spans.length - 1;
      const q = quantityBefore(tokens, s.start, prevEnd) ?? (isLast ? quantityAfter(tokens, s.end, nextStart) : null);
      const item = itemById.get(s.itemId)!;
      const measure = q?.measure ?? null;
      // "不要" ngay trước món (cho phép chen số/lượng từ ở giữa)
      const before = tokens.slice(Math.max(prevEnd, s.start - 4), s.start).map((t) => t.py).join(' ');
      const negated = /(^| )bu yao( |$)/.test(before);
      return {
        itemId: s.itemId,
        qty: q?.qty ?? null,
        measure,
        measureOk: measure === null || item.measures.includes(measure),
        score: s.score,
        negated,
      };
    });
    const clean = (l: (typeof lines)[number]): OrderLine => ({
      itemId: l.itemId, qty: l.qty, measure: l.measure, measureOk: l.measureOk, score: l.score,
    });
    const neg = lines.filter((l) => l.negated);
    const pos = lines.filter((l) => !l.negated).map(clean);

    if (neg.length > 0 && pos.length > 0) return result({ type: 'correct', lines: pos });
    if (neg.length > 0) return result({ type: 'cancel', itemIds: neg.map((l) => l.itemId) });
    if (has(py, 'bu shi') || has(py, 'bu dui')) return result({ type: 'correct', lines: pos });
    if (MEANING.some((p) => has(py, p))) return result({ type: 'ask_meaning', itemId: pos[0]?.itemId ?? null });
    if (has(py, 'chi')) return result({ type: 'eat', itemId: pos[0]?.itemId ?? null });
    if (PRICE.some((p) => has(py, p))) return result({ type: 'ask_price', itemId: pos[0].itemId });
    return result({ type: 'order', lines: pos });
  }

  if (MEANING.some((p) => has(py, p))) return result({ type: 'ask_meaning', itemId: null });
  if (text.includes('卖')) return result({ type: 'sell' });
  if (has(py, 'chi') || has(py, 'e le')) return result({ type: 'eat', itemId: null });
  if (PRICE.some((p) => has(py, p))) return result({ type: 'ask_price', itemId: null });
  const q = findStandaloneQty(tokens);
  if (q) return result({ type: 'set_qty', qty: q.qty, measure: q.measure });
  if (DONE.some((p) => has(py, p))) return result({ type: 'done' });
  if (ACCEPT_PHRASES.some((p) => has(py, p)) || ACCEPT_EXACT.includes(pyList.join(' '))) return result({ type: 'accept' });
  if (THANKS.some((p) => has(py, p))) return result({ type: 'thanks' });
  if (GREET.some((p) => has(py, p))) return result({ type: 'greet' });
  return result({ type: 'unknown' });
}

/**
 * Máy nhận giọng trả về vài phương án; lấy phương án đầu tiên hiểu được.
 * Nếu không phương án nào hiểu được thì trả về phương án đầu với ý định unknown.
 */
export function matchBest(alternatives: string[], items: ItemDef[]): MatchResult {
  const alts = alternatives.filter((a) => a.trim().length > 0);
  if (alts.length === 0) return { heard: '', pinyin: '', intent: { type: 'unknown' } };
  let first: MatchResult | null = null;
  for (const a of alts) {
    const r = matchIntent(a, items);
    first ??= r;
    if (r.intent.type !== 'unknown') return r;
  }
  return first!;
}
