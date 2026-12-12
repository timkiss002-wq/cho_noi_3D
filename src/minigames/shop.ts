import type { ItemDef } from '../nlu/matcher';
import { isNumberChar, parseNumber } from '../nlu/numbers';
import { numZh } from '../game/stall';

/** Mini-game 你当老板: khách gọi món bằng giọng đọc, người chơi nghe và chọn đúng. */
export interface ShopOrder { lines: { itemId: string; qty: number }[]; zh: string; vi: string; total: number }

export const CUSTOMERS = [
  { name: '小明', vi: 'Tiểu Minh', emoji: '🧒' },
  { name: '王奶奶', vi: 'Bà Vương', emoji: '👵' },
  { name: '孙爷爷', vi: 'Ông Tôn', emoji: '👴' },
  { name: '张阿姨', vi: 'Cô Trương', emoji: '👩' },
  { name: '李师傅', vi: 'Bác Lý', emoji: '🎣' },
  { name: '游客', vi: 'Du khách', emoji: '🧳' },
];

const OPENERS = ['老板，', '你好，', '早！', ''];
const VERBS = ['我要', '我想要', '给我', '来'];

/** Sinh đơn hàng 1–2 món, mỗi món 1–3 phần, câu tự nhiên dùng đúng lượng từ. */
export function makeOrder(rand: () => number, items: ItemDef[]): ShopOrder {
  const pick = [...items].sort(() => rand() - 0.5).slice(0, rand() < 0.45 ? 2 : 1);
  const lines = pick.map((it) => ({ itemId: it.id, qty: 1 + Math.floor(rand() * 3) }));
  const part = (l: { itemId: string; qty: number }) => {
    const it = items.find((i) => i.id === l.itemId)!;
    return `${numZh(l.qty)}${it.measure}${it.hanzi}`;
  };
  const partVi = (l: { itemId: string; qty: number }) => `${l.qty} ${items.find((i) => i.id === l.itemId)!.vi}`;
  const op = OPENERS[Math.floor(rand() * OPENERS.length)];
  const vb = VERBS[Math.floor(rand() * VERBS.length)];
  const zh = `${op}${vb}${lines.map(part).join('和')}。`;
  const total = lines.reduce((s, l) => s + l.qty * items.find((i) => i.id === l.itemId)!.price, 0);
  return { lines, zh, vi: `Khách gọi: ${lines.map(partVi).join(' và ')}.`, total };
}

export function checkOrder(order: ShopOrder, picked: Record<string, number>): boolean {
  const want: Record<string, number> = {};
  for (const l of order.lines) want[l.itemId] = l.qty;
  const keys = new Set([...Object.keys(want), ...Object.keys(picked).filter((k) => picked[k] > 0)]);
  for (const k of keys) if ((want[k] ?? 0) !== (picked[k] ?? 0)) return false;
  return true;
}

/** Đọc số tiền người chơi nói: 一共十一块 / 11块 / 十一. Lấy số cuối cùng trong câu. */
export function parseAmount(text: string): number | null {
  const runs = text.match(/[0-9]+|[零一二两俩三四五六七八九十]+/g);
  if (!runs) return null;
  for (let i = runs.length - 1; i >= 0; i--) {
    if (![...runs[i]].every(isNumberChar)) continue;
    const n = parseNumber(runs[i]);
    if (n !== null) return n;
  }
  return null;
}
