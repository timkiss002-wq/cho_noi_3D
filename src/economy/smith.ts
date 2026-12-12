import type { Reply } from '../game/stall';
import { numZh } from '../game/stall';
import { saysAny } from '../nlu/phrase';

/** Trang bị bán ở lò rèn 铁匠 (`src/data/gear.json`). */
export interface GearDef {
  id: string; zh: string; pinyin: string; vi: string;
  slot: 'weapon' | 'head' | 'body' | 'feet';
  measure: string; atk: number; def: number; price: number;
}
export interface GearState { owned: string[]; equip: Partial<Record<GearDef['slot'], string>> }
export const emptyGear: GearState = { owned: [], equip: {} };

/** Đồ thu mua: id → giá */
export const BUYBACK: Record<string, { zh: string; price: number }> = { laohu_yachi: { zh: '老虎的牙齿', price: 25 }, langwang_maopi: { zh: '狼王的毛皮', price: 60 } };

export function gearBonus(g: GearState, defs: GearDef[]): { atk: number; def: number } {
  let atk = 0; let def = 0;
  for (const id of Object.values(g.equip)) {
    const d = defs.find((x) => x.id === id);
    if (d) { atk += d.atk; def += d.def; }
  }
  return { atk, def };
}

const MEASURES = ['把', '顶', '件', '双', '个', '只', '本', '杯', '朵', '棵', '条', '张'];

/** Tìm món được nhắc tới; 剑 một mình thì mơ hồ. */
function findGear(text: string, defs: GearDef[]): GearDef | 'ambiguous' | null {
  const exact = defs.filter((d) => text.includes(d.zh));
  if (exact.length) return exact.sort((a, b) => b.zh.length - a.zh.length)[0];
  const byPy = defs.filter((d) => saysAny(text, [d.zh]));
  if (byPy.length === 1) return byPy[0];
  if (text.includes('剑') || saysAny(text, ['剑'])) return 'ambiguous';
  return null;
}

/** Lượng từ người chơi dùng ngay trước tên món (nếu có). */
export function usedMeasure(text: string, itemZh: string): string | null {
  const i = text.indexOf(itemZh);
  if (i <= 0) return null;
  const ch = text[i - 1];
  return MEASURES.includes(ch) ? ch : null;
}

export interface SmithOut { reply: Reply; coins: number; gear: GearState; sold?: string }

export function smithTalk(text: string, coins: number, g: GearState, defs: GearDef[], hold: Record<string, number>): SmithOut {
  const keep = (reply: Reply): SmithOut => ({ reply, coins: 0, gear: g });
  // Bán đồ săn được
  if (text.includes('卖')) {
    for (const [id, b] of Object.entries(BUYBACK)) {
      const key = b.zh.split('的')[1] ?? b.zh;
      if (!text.includes(b.zh) && !text.includes(key) && !saysAny(text, [key])) continue;
      if (!(hold[id] > 0)) return keep({ zh: `你没有${b.zh}。`, vi: `Bạn không có ${b.zh}.`, mood: 'confused' });
      return { reply: { zh: `好，${b.zh}，${numZh(b.price)}块钱。`, vi: `Được, ${b.zh} giá ${b.price} xu.`, mood: 'happy' }, coins: b.price, gear: g, sold: id };
    }
    return keep({ zh: '你想卖什么？', vi: 'Bạn muốn bán gì? Ở đây thu mua 老虎的牙齿 (25 xu).', mood: 'asking' });
  }
  const item = findGear(text, defs);
  if (item === 'ambiguous') return keep({ zh: '木剑还是铁剑？', vi: 'Kiếm gỗ (木剑) hay kiếm sắt (铁剑)?', mood: 'asking' });
  if (!item) {
    if (saysAny(text, ['你好'])) return keep({ zh: '你好！要买剑吗？我还有帽子、衣服和鞋。', vi: 'Chào! Mua kiếm không? Còn có mũ, áo và giày.', mood: 'happy' });
    return keep({ zh: '你要买什么？', vi: 'Bạn muốn mua gì? Ví dụ: 我要买一把木剑。', mood: 'asking' });
  }
  if (/多少钱|几块/.test(text) || saysAny(text, ['多少钱'])) {
    return keep({ zh: `${item.zh}${numZh(item.price)}块钱一${item.measure}。`, vi: `${item.zh} ${item.price} xu một ${item.measure}.`, mood: 'neutral' });
  }
  if (g.owned.includes(item.id)) return keep({ zh: `你已经有${item.zh}了。`, vi: `Bạn đã có ${item.zh} rồi.`, mood: 'neutral' });
  if (coins < item.price) {
    return keep({ zh: `钱不够。${item.zh}要${numZh(item.price)}块。`, vi: `Không đủ tiền: ${item.zh} giá ${item.price} xu, bạn có ${coins}.`, mood: 'confused', tip: 'Đi săn ở rừng, bán 老虎的牙齿 (我要卖老虎的牙齿) hoặc làm việc cho 王奶奶.' });
  }
  const m = usedMeasure(text, item.zh);
  const fix = m && m !== item.measure ? `不是“一${m}”，是“一${item.measure}${item.zh}”。` : '';
  const owned = [...g.owned, item.id];
  const cur = defs.find((d) => d.id === g.equip[item.slot]);
  const better = !cur || cur.atk + cur.def < item.atk + item.def;
  const equip = better ? { ...g.equip, [item.slot]: item.id } : g.equip;
  return {
    reply: {
      zh: `${fix}好，一${item.measure}${item.zh}，${numZh(item.price)}块。`,
      vi: `${fix ? `Lượng từ của ${item.zh} là ${item.measure}. ` : ''}Mua ${item.zh} (${item.vi}): -${item.price} xu.${better ? ' Đã trang bị.' : ''}`,
      mood: 'happy',
    },
    coins: -item.price,
    gear: { owned, equip },
  };
}
