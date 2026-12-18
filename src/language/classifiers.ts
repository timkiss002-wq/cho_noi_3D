import { wordOf } from './vocab';
import { numZh } from '../game/stall';

/**
 * Lượng từ: 只 (con vật), 棵 (cây, cỏ), 朵 (bông hoa), 杯 (cốc), 本 (sách), 个 (chung).
 * Ưu tiên lượng từ ghi trong từ điển game; sau đó theo nhóm; cuối cùng là 个.
 */
const GROUPS: [string, string[]][] = [
  ['只', ['老虎', '兔子', '狼', '鸡', '鸭', '猫', '狗', '鸟', '鹦鹉']],
  ['棵', ['草', '树', '草药']],
  ['朵', ['花']],
  ['杯', ['茶', '水', '咖啡', '豆浆', '牛奶']],
  ['本', ['书']],
  ['条', ['鱼']],
];

export function measureFor(noun: string): string {
  const w = wordOf(noun);
  if (w?.measure) return w.measure;
  for (const [m, list] of GROUPS) if (list.some((n) => noun === n || noun.endsWith(n))) return m;
  return '个';
}

/** "一只老虎", "两棵草" (2 dùng 两 trước lượng từ) */
export function countPhrase(n: number, noun: string): string {
  const num = n === 2 ? '两' : numZh(n);
  return `${num}${measureFor(noun)}${noun}`;
}
