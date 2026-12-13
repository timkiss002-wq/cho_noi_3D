import type { Reply } from '../game/stall';
import { numZh } from '../game/stall';
import type { Bag } from '../game/jobs';
import { matchGather, type GatherDef } from '../nlu/gather';

/**
 * 药店 của 陈医生: mua cây thuốc (giá cao hơn 王奶奶 với đồ rừng) và bào chế 药水 từ thảo dược.
 * Thuần, không phụ thuộc React.
 */
export const DOCTOR_PRICES: Record<string, number> = { lingzhi: 15, faguanghua: 6, lanmogu: 5, huangcaoyao: 4 };
/** Bào chế: 2 cây 黄色的草药 → 1 bình 药水 */
export const BREW = { herb: 'huangcaoyao', need: 2 };

export interface PharmacyOut { reply: Reply; bag: Bag; coins: number; potions: number }

export function pharmacyTalk(text: string, bag: Bag, gathers: GatherDef[]): PharmacyOut | null {
  const G = (id: string) => gathers.find((g) => g.id === id)!;
  const keep = (reply: Reply): PharmacyOut => ({ reply, bag, coins: 0, potions: 0 });
  const buyable = gathers.filter((g) => DOCTOR_PRICES[g.id]);

  if (/做药水|做药|配药/.test(text)) {
    const h = G(BREW.herb);
    const have = bag[BREW.herb] ?? 0;
    if (have < BREW.need) {
      return keep({ zh: `做一瓶药水要${numZh(BREW.need)}${h.measure}${h.hanzi}。你有${numZh(have)}${h.measure}。`, vi: `Một bình thuốc cần ${BREW.need} cây ${h.vi} (${h.hanzi}), bạn có ${have}.`, mood: 'confused' });
    }
    const n = Math.floor(have / BREW.need);
    const nb = { ...bag, [BREW.herb]: have - n * BREW.need };
    if (nb[BREW.herb] <= 0) delete nb[BREW.herb];
    return { reply: { zh: `好，我给你做了${numZh(n)}瓶药水。`, vi: `Bác sĩ bào chế ${n} bình 药水 từ ${n * BREW.need} cây ${h.vi}. Uống: phím X.`, mood: 'happy' }, bag: nb, coins: 0, potions: n };
  }

  if (/你买什么|收什么|买不买|你要什么药/.test(text)) {
    const lines = buyable.map((g) => `${g.hanzi}${numZh(DOCTOR_PRICES[g.id])}块一${g.measure}`).join('，');
    return keep({ zh: `我买草药：${lines}。我也会做药水。`, vi: `Bác sĩ mua: ${buyable.map((g) => `${g.vi} ${DOCTOR_PRICES[g.id]} xu`).join(', ')}. Nói 请帮我做药水 để đổi 2 thảo dược vàng lấy 1 bình thuốc.`, mood: 'happy' });
  }

  if (!text.includes('卖')) return null;
  const m = matchGather(text, gathers);
  if (m && !m.partial && !DOCTOR_PRICES[m.id]) {
    const g = G(m.id);
    return keep({ zh: `我不买${g.hanzi}。你去找王奶奶吧。`, vi: `Bác sĩ không mua ${g.vi}. Hãy bán cho 王奶奶.`, mood: 'neutral' });
  }
  const ids = m && !m.partial ? [m.id] : buyable.map((g) => g.id).filter((id) => (bag[id] ?? 0) > 0);
  const sell = ids.filter((id) => (bag[id] ?? 0) > 0);
  if (!sell.length) {
    const what = m && !m.partial ? G(m.id).hanzi : '草药';
    return keep({ zh: `你没有${what}。森林里有很多草药。`, vi: `Bạn chưa có ${what}. Trong rừng có nhiều cây thuốc (灵芝, 发光的花, 蓝色的蘑菇).`, mood: 'neutral' });
  }
  const nb = { ...bag };
  let coins = 0;
  const parts: string[] = [];
  for (const id of sell) {
    const n = nb[id];
    coins += n * DOCTOR_PRICES[id];
    parts.push(`${numZh(n)}${G(id).measure}${G(id).hanzi}`);
    delete nb[id];
  }
  return { reply: { zh: `好！${parts.join('，')}，一共${numZh(coins)}块钱。`, vi: `Bán cho bác sĩ: +${coins} xu.`, mood: 'happy' }, bag: nb, coins, potions: 0 };
}
