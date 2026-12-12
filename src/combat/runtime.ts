import monstersJson from '../data/monsters.json';
import { endDuel, spawnMonster, startDuel, type Monster } from './ai';
import { STAMINA_MAX, type AttackKind, type Loot, type MonsterDef } from './combat';

/** Trạng thái chiến đấu đổi theo khung hình (không qua React, như `player`). */
export const MONSTER_DEFS = monstersJson as MonsterDef[];

export const fighter = {
  hp: 90,
  maxHp: 90,
  stamina: STAMINA_MAX,
  blocking: false,
  /** Đồng hồ game (s) khi hết né */
  dodgeUntil: -1,
  dodgeCd: 0,
  dodgeDir: { x: 0, z: 1 },
  attackCd: 0,
  /** Đòn đang vung: trúng khi tới `at` */
  swing: null as null | { kind: AttackKind; at: number; started: number },
  dead: false,
  respawnAt: 0,
  hurtAt: -10,
  hasteUntil: -1,
  shieldUntil: -1,
  healAt: -10,
};

/** Mốc hết hồi chiêu của từng kỹ năng (đồng hồ game) */
export const skillReady: Record<string, number> = {};
export interface Projectile { id: number; x: number; y: number; z: number; dx: number; dz: number; left: number; power: number }
export const projectiles: Projectile[] = [];
let pid = 0;
export function addProjectile(p: Omit<Projectile, 'id'>) { projectiles.push({ ...p, id: ++pid }); }
export interface Bolt { x: number; y: number; z: number; born: number }
export const bolts: Bolt[] = [];

export const clock = { now: 0 };

export const monsters: Monster[] = MONSTER_DEFS.flatMap((d) => d.spawn.map((_, i) => spawnMonster(d, i)));

export interface FloatText { id: number; x: number; y: number; z: number; text: string; color: string; born: number; big?: boolean }
export const floats: FloatText[] = [];
let fid = 0;
export function addFloat(f: Omit<FloatText, 'id' | 'born'>) {
  floats.push({ ...f, id: ++fid, born: clock.now });
  if (floats.length > 30) floats.shift();
}

export interface Drop { id: number; x: number; y: number; z: number; loot: Loot; label: string; born: number }
export const drops: Drop[] = [];
let did = 0;
export function addDrop(d: Omit<Drop, 'id' | 'born'>) { drops.push({ ...d, id: ++did, born: clock.now }); }

/** Hàng đợi lệnh từ bàn phím/chuột, xử lý trong vòng lặp khung hình. */
export const commands: ('light' | 'heavy' | 'dodge' | `skill:${string}`)[] = [];

export function resetFighter(maxHp: number) {
  fighter.maxHp = maxHp;
  fighter.hp = maxHp;
  fighter.stamina = STAMINA_MAX;
  fighter.dead = false;
  fighter.swing = null;
  fighter.blocking = false;
}

/** Trận đấu trường đang diễn ra (uid đối thủ) */
export const duel = { uid: null as string | null };
/** Đưa đối thủ đấu trường lên sàn; trả false nếu không tìm thấy. */
export function beginDuel(defId: string): boolean {
  const m = monsters.find((x) => x.def.id === defId);
  if (!m) return false;
  if (duel.uid && duel.uid !== m.uid) { const old = monsters.find((x) => x.uid === duel.uid); if (old) endDuel(old); }
  startDuel(m, clock.now);
  duel.uid = m.uid;
  return true;
}
/** Kết thúc trận (bỏ cuộc/thua): đối thủ rời sàn. */
export function cancelDuel() {
  const m = monsters.find((x) => x.uid === duel.uid);
  if (m && m.state !== 'dead') endDuel(m);
  duel.uid = null;
}
