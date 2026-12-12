import type { Reply } from '../game/stall';
import { numZh } from '../game/stall';
import { parseNumber, isNumberChar } from '../nlu/numbers';
import { saysAny } from '../nlu/phrase';

/** 商人 bán 药水 (thuốc hồi máu), lượng từ 瓶. */
export const POTION = { id: 'yaoshui', zh: '药水', pinyin: 'yàoshuǐ', vi: 'thuốc hồi máu', measure: '瓶', price: 5, heal: 0.4 };

/** Số lượng nói trước lượng từ/tên món: 两瓶药水 → 2; không nói → 1 */
export function qtyBefore(text: string, word: string): number {
  const i = text.indexOf(word);
  const head = i >= 0 ? text.slice(0, i) : text;
  const m = [...head].reverse();
  let k = 0;
  while (k < m.length && !isNumberChar(m[k])) k++;
  let j = k;
  while (j < m.length && isNumberChar(m[j])) j++;
  const digits = m.slice(k, j).reverse().join('');
  return parseNumber(digits) ?? 1;
}

export interface MerchantOut { reply: Reply; coins: number; potions: number }

export function merchantTalk(text: string, coins: number): MerchantOut | null {
  const about = text.includes('药') || saysAny(text, ['药水']);
  if (!about) return null;
  if (/多少钱|几块/.test(text)) return { reply: { zh: `药水${numZh(POTION.price)}块钱一瓶。`, vi: `Thuốc ${POTION.price} xu một bình (一瓶).`, mood: 'neutral' }, coins: 0, potions: 0 };
  const n = Math.min(9, Math.max(1, qtyBefore(text, '瓶') || qtyBefore(text, '药')));
  const cost = n * POTION.price;
  if (coins < cost) return { reply: { zh: `钱不够。${numZh(n)}瓶要${numZh(cost)}块。`, vi: `Không đủ tiền: ${n} bình giá ${cost} xu, bạn có ${coins}.`, mood: 'confused' }, coins: 0, potions: 0 };
  const fix = /[个只杯本]药/.test(text) ? '药水要说“一瓶”。' : '';
  return { reply: { zh: `${fix}好，${numZh(n)}瓶药水，${numZh(cost)}块。`, vi: `${fix ? 'Thuốc nước dùng lượng từ 瓶. ' : ''}Mua ${n} bình thuốc: -${cost} xu. Uống: phím X hoặc giữ T nói 喝药水.`, mood: 'happy' }, coins: -cost, potions: n };
}
