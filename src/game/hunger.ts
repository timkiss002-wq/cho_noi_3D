import type { Inventory } from '../inventory/inventory';

/** Thanh đói: 100 = no, 0 = đói lả. */
export const HUNGER_MAX = 100;
/** Mức giảm mỗi giây khi đang chơi (100 → 0 trong khoảng 8 phút). */
export const HUNGER_RATE = 0.2;
/** Dưới mức này HUD cảnh báo đỏ. */
export const HUNGER_LOW = 25;

export interface FoodDef { id: string; hanzi: string; food?: number }

export function tickHunger(h: number, dt: number, rate = HUNGER_RATE): number {
  return Math.max(0, Math.min(HUNGER_MAX, h - rate * dt));
}

/** Hệ số tốc độ chạy: đói lả thì đi chậm, không chạy nhanh được. */
export function speedFactor(h: number): number {
  if (h <= 0) return 0.55;
  if (h < HUNGER_LOW) return 0.8;
  return 1;
}

export interface EatResult { ok: boolean; hunger: number; inventory: Inventory; itemId: string | null; reason?: 'none' | 'not_food' | 'full' }

/**
 * Ăn một món trong túi. itemId = null: ăn món đầu tiên có trong túi.
 * Không có món đó → ok = false, reason = 'none'.
 */
export function eat(h: number, inv: Inventory, items: FoodDef[], itemId: string | null): EatResult {
  const id = itemId ?? items.find((i) => (inv[i.id] ?? 0) > 0 && (i.food ?? 0) > 0)?.id ?? null;
  if (!id || (inv[id] ?? 0) <= 0) return { ok: false, hunger: h, inventory: inv, itemId: id, reason: 'none' };
  const def = items.find((i) => i.id === id);
  if (!def || !def.food) return { ok: false, hunger: h, inventory: inv, itemId: id, reason: 'not_food' };
  if (h >= HUNGER_MAX - 1) return { ok: false, hunger: h, inventory: inv, itemId: id, reason: 'full' };
  const inventory = { ...inv, [id]: inv[id] - 1 };
  if (inventory[id] <= 0) delete inventory[id];
  return { ok: true, hunger: Math.min(HUNGER_MAX, h + def.food), inventory, itemId: id };
}
