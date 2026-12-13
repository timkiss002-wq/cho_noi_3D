/**
 * Luật chiến đấu thuần (không phụ thuộc three/React) để kiểm thử được.
 * Đơn vị: mét, giây.
 */

export interface MonsterDef {
  id: string;
  zh: string;
  pinyin: string;
  vi: string;
  level: number;
  hp: number;
  attack: number;
  defense: number;
  speed: number;
  runSpeed: number;
  detectRadius: number;
  attackRange: number;
  windup: number;
  attackCooldown: number;
  respawnSec: number;
  drops: { item: string; chance: number; min: number; max: number }[];
  gold: [number, number];
  xp: number;
  behavior: 'territorial' | 'chase' | 'flee' | 'boss';
  territory: number;
  spawn: { x: number; z: number }[];
  size: number;
  /** Đối thủ đấu trường (bậc 1–3): không tự xuất hiện, chỉ ra sân khi được thách đấu */
  arena?: number;
  /** Màu người đấu (đối thủ hình người) */
  look?: { body: string; trim: string; kind?: 'dummy' };
  /** Cọc tập ở 练武场: không đánh trả, không rơi đồ, dựng lại ngay */
  training?: boolean;
}

export interface PlayerStats { maxHp: number; attack: number; defense: number }

/** Chỉ số nhân vật theo cấp nhân vật (khác cấp HSK). */
export function playerStats(level: number): PlayerStats {
  const l = Math.max(1, level);
  return { maxHp: 90 + 12 * (l - 1), attack: 12 + 3 * (l - 1), defense: 3 + l };
}

export type AttackKind = 'light' | 'heavy';
export const ATTACKS: Record<AttackKind, { mult: number; range: number; arc: number; windup: number; cooldown: number; stamina: number }> = {
  light: { mult: 1, range: 2.0, arc: 110, windup: 0.15, cooldown: 0.45, stamina: 0 },
  heavy: { mult: 2.2, range: 2.3, arc: 140, windup: 0.45, cooldown: 1.1, stamina: 30 },
};
export const STAMINA_MAX = 100;
export const STAMINA_REGEN = 22;
export const DODGE = { stamina: 25, time: 0.35, speed: 9, cooldown: 0.5 };
/** Đỡ đòn: chỉ chịu phần này của sát thương nếu quay mặt về phía đòn */
export const BLOCK_FACTOR = 0.25;
export const BLOCK_STAMINA = 15;
export const BLOCK_ARC = 140;

/** Sát thương: (công × hệ số − thủ/2) × dao động ±10%, tối thiểu 1. `rng` ∈ [0,1). */
export function calcDamage(attack: number, defense: number, mult = 1, rng = 0.5): number {
  return Math.max(1, Math.round((attack * mult - defense * 0.5) * (0.9 + rng * 0.2)));
}

/** Góc lệch (độ) giữa hướng `heading` (atan2(dx,dz)) và hướng tới điểm đích. */
export function angleTo(fromX: number, fromZ: number, heading: number, toX: number, toZ: number): number {
  const want = Math.atan2(toX - fromX, toZ - fromZ);
  const d = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
  return Math.abs(d) * 180 / Math.PI;
}

/** Mục tiêu nằm trong tầm và cung đánh trước mặt. */
export function inArc(fromX: number, fromZ: number, heading: number, toX: number, toZ: number, range: number, arcDeg: number, targetR = 0): boolean {
  const dist = Math.hypot(toX - fromX, toZ - fromZ);
  if (dist > range + targetR) return false;
  if (dist < 0.6) return true;
  return angleTo(fromX, fromZ, heading, toX, toZ) <= arcDeg / 2;
}

export interface Defense { dodging: boolean; blocking: boolean; facingHit: boolean; stamina: number }
export interface HitResult { damage: number; blocked: boolean; dodged: boolean; stamina: number }

/** Áp một đòn vào người chơi: né = không mất máu; đỡ đúng hướng còn đủ thể lực = giảm 75%. */
export function resolveHitOnPlayer(raw: number, d: Defense): HitResult {
  if (d.dodging) return { damage: 0, blocked: false, dodged: true, stamina: d.stamina };
  if (d.blocking && d.facingHit && d.stamina >= BLOCK_STAMINA) {
    return { damage: Math.max(1, Math.round(raw * BLOCK_FACTOR)), blocked: true, dodged: false, stamina: d.stamina - BLOCK_STAMINA };
  }
  return { damage: raw, blocked: false, dodged: false, stamina: d.stamina };
}

export interface Loot { items: Record<string, number>; gold: number; xp: number }

/** Phần thưởng khi hạ quái. `rng` trả số trong [0,1). */
export function rollLoot(def: MonsterDef, rng: () => number = Math.random): Loot {
  const items: Record<string, number> = {};
  for (const d of def.drops) {
    if (rng() < d.chance) items[d.item] = (items[d.item] ?? 0) + d.min + Math.floor(rng() * (d.max - d.min + 1));
  }
  const [lo, hi] = def.gold;
  return { items, gold: lo + Math.floor(rng() * (hi - lo + 1)), xp: def.xp };
}
