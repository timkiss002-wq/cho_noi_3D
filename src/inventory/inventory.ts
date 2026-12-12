import type { TrayLine } from '../game/stall';

export type Inventory = Record<string, number>;

/** Thêm các món vừa mua (trên quầy) vào túi đồ. */
export function addToInventory(inv: Inventory, lines: TrayLine[]): Inventory {
  const next = { ...inv };
  for (const l of lines) next[l.itemId] = (next[l.itemId] ?? 0) + l.qty;
  return next;
}
