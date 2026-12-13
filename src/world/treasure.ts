import type { Reply } from '../game/stall';

/**
 * Rương báu ở khu bí mật (Stage 5): đứng cạnh rương, giữ T nói 打开 (dǎkāi) để mở.
 * Mỗi rương mở một lần (lưu trong save), cho xu / đồ / 药水 và một từ mới khắc trên nắp.
 */
export interface TreasureDef {
  id: string; island: string; x: number; z: number; name: string;
  coins: number; item: string | null; n: number; potions: number; word: string;
  line: { zh: string; vi: string };
}

export interface ChestOut { reply: Reply; opened: string[]; coins: number; potions: number; item: string | null; n: number; word: string | null }

export function saysOpen(text: string): boolean {
  return /打开|开门|开箱|开宝箱|打开宝箱/.test(text) || text.trim() === '开';
}

export function openChest(defs: TreasureDef[], opened: string[], id: string, text: string): ChestOut | null {
  const d = defs.find((t) => t.id === id);
  if (!d) return null;
  const none = { opened, coins: 0, potions: 0, item: null, n: 0, word: null };
  if (opened.includes(id)) return { ...none, reply: { zh: '宝箱是空的。', vi: 'Rương này đã mở rồi, bên trong trống.', mood: 'neutral' } };
  if (!saysOpen(text)) return { ...none, reply: { zh: '要说“打开”。', vi: 'Muốn mở rương thì nói: 打开 (dǎkāi) = mở ra.', mood: 'asking' } };
  const gifts = [`+${d.coins} xu`, d.potions ? `${d.potions} bình 药水` : '', d.item ? `${d.n} ${d.item === 'lingzhi' ? '灵芝' : d.item}` : ''].filter(Boolean).join(', ');
  return {
    reply: { zh: d.line.zh, vi: `${d.line.vi} ${gifts}.`, mood: 'happy' },
    opened: [...opened, id], coins: d.coins, potions: d.potions, item: d.item, n: d.n, word: d.word,
  };
}

/** Rương chưa mở gần nhất trong bán kính r (m) */
export function nearestChest(defs: TreasureDef[], opened: string[], x: number, z: number, r = 1.6): string | null {
  let best: string | null = null;
  let bd = r;
  for (const t of defs) {
    if (opened.includes(t.id)) continue;
    const d = Math.hypot(t.x - x, t.z - z);
    if (d < bd) { bd = d; best = t.id; }
  }
  return best;
}
