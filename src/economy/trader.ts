import type { Reply } from '../game/stall';
import { numZh } from '../game/stall';
import { parseNumber } from '../nlu/numbers';
import { saysAny } from '../nlu/phrase';
import type { Bag } from '../game/jobs';

/** Hàng hóa đơn giản (nông sản, cá, hạt giống, đồ nghề). */
export interface Goods { id: string; hanzi: string; pinyin: string; vi: string; measure: string; price: number }

export interface TraderDef {
  /** Bán cho người chơi (giá gốc) */
  sells: string[];
  /** Mua lại của người chơi (giá gốc) */
  buys: string[];
}

export interface TradeOut { coins: number; bag: Bag; reply: Reply; changed: boolean }

/** Số lượng trong câu (我要买三包菜种子 → 3), mặc định 1. */
export function qtyIn(text: string): number {
  const m = /([0-9]+|[一二两三四五六七八九十]+)\s*[包个条杯棵把只朵]/.exec(text) ?? /([0-9]+|[两三四五六七八九十]+)/.exec(text);
  const n = m ? parseNumber(m[1]) : null;
  return n && n > 0 && n < 100 ? n : 1;
}

function goodsIn(text: string, ids: string[], goods: Goods[]): Goods | null {
  const list = goods.filter((g) => ids.includes(g.id)).sort((a, b) => b.hanzi.length - a.hanzi.length);
  return list.find((g) => text.includes(g.hanzi)) ?? list.find((g) => saysAny(text, [g.hanzi])) ?? null;
}

/**
 * Mua bán theo câu nói: 我要买菜种子 / 我要买两包西瓜种子 / 西瓜种子多少钱 / 我想卖鱼 / 我想卖西瓜.
 * Trả null nếu câu không phải mua bán (để NPC xử lý tiếp).
 */
export function tradeTalk(text: string, def: TraderDef, goods: Goods[], coins: number, bag: Bag): TradeOut | null {
  const G = (id: string) => goods.find((g) => g.id === id)!;
  const askPrice = /多少钱|几块/.test(text) || saysAny(text, ['多少钱']);
  const sell = /卖/.test(text);
  const buy = !sell && (/买|要/.test(text) || askPrice);
  if (askPrice) {
    const g = goodsIn(text, def.sells, goods);
    if (g) return { coins, bag, changed: false, reply: { zh: `${g.hanzi}${numZh(g.price, true)}块一${g.measure}。`, vi: `${g.vi}: ${g.price} xu một ${g.measure}.`, mood: 'neutral' } };
    const list = def.sells.map(G);
    return { coins, bag, changed: false, reply: { zh: `我卖${list.map((x) => x.hanzi).join('、')}。`, vi: `Bán: ${list.map((x) => `${x.vi} ${x.price} xu`).join(', ')}.`, mood: 'neutral' } };
  }
  if (sell) {
    const g = goodsIn(text, def.buys, goods);
    const ids = g ? [g.id] : def.buys.filter((id) => (bag[id] ?? 0) > 0);
    const have = ids.filter((id) => (bag[id] ?? 0) > 0);
    if (!have.length) return { coins, bag, changed: false, reply: { zh: g ? `你没有${g.hanzi}。` : '你没有我要的东西。', vi: g ? `Bạn không có ${g.vi}.` : 'Bạn chưa có thứ tôi thu mua.', mood: 'confused' } };
    let total = 0;
    const nb = { ...bag };
    for (const id of have) { total += nb[id] * G(id).price; delete nb[id]; }
    return { coins: coins + total, bag: nb, changed: true, reply: { zh: `好，我都买了。一共${numZh(total, false)}块。`, vi: `Được, mua hết. Tổng ${total} xu.`, mood: 'happy' } };
  }
  if (buy) {
    const g = goodsIn(text, def.sells, goods);
    if (!g) return null;
    const n = qtyIn(text);
    const cost = n * g.price;
    if (cost > coins) return { coins, bag, changed: false, reply: { zh: `${numZh(n)}${g.measure}${g.hanzi}${numZh(cost, false)}块。你的钱不够。`, vi: `${n} ${g.vi} giá ${cost} xu. Bạn không đủ tiền (có ${coins}).`, mood: 'confused' } };
    return { coins: coins - cost, bag: { ...bag, [g.id]: (bag[g.id] ?? 0) + n }, changed: true,
      reply: { zh: `好的，${numZh(n)}${g.measure}${g.hanzi}，${numZh(cost, false)}块。`, vi: `Được, ${n} ${g.measure} ${g.vi}, ${cost} xu.`, mood: 'happy' } };
  }
  return null;
}
