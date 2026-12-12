import { describe, expect, it } from 'vitest';
import monstersJson from '../data/monsters.json';
import { calcDamage, inArc, playerStats, resolveHitOnPlayer, rollLoot, BLOCK_STAMINA, type MonsterDef } from './combat';
import { damageMonster, spawnMonster, stepMonster, type AiCtx, type Monster } from './ai';
import { buildPhysics } from '../environments/layout';
import { groundHeight, pushOut } from '../physics/world';

const DEFS = monstersJson as MonsterDef[];
const def = (id: string) => DEFS.find((d) => d.id === id)!;
const world = buildPhysics([]);

function ctx(px: number, pz: number, now: number, extra: Partial<AiCtx> = {}): AiCtx {
  return {
    dt: 0.05, now, px, pz, playerAlive: true, rng: () => 0.5,
    move: (_x, _z, nx, nz) => (groundHeight(nx, nz, world) === null ? null : pushOut(nx, nz, 0.5, groundHeight(nx, nz, world)!, world)),
    ...extra,
  };
}
function run(m: Monster, seconds: number, px: number, pz: number, t0 = 0) {
  const events: string[] = [];
  let now = t0;
  for (let i = 0; i < seconds / 0.05; i++) { now += 0.05; for (const e of stepMonster(m, ctx(px, pz, now))) events.push(e.kind); }
  return { events, now };
}

describe('dữ liệu quái', () => {
  it('đủ trường bắt buộc', () => {
    for (const d of DEFS) {
      for (const k of ['id', 'zh', 'pinyin', 'vi', 'level', 'hp', 'attack', 'defense', 'speed', 'detectRadius', 'attackRange', 'respawnSec', 'drops', 'gold', 'xp', 'behavior', 'spawn'] as const) expect(d[k], `${d.id}.${k}`).toBeDefined();
    }
  });
  it('điểm sinh nằm trên mặt đất, không kẹt trong vật cản, lãnh thổ trên đảo', () => {
    for (const d of DEFS) for (const s of d.spawn) {
      const y = groundHeight(s.x, s.z, world);
      expect(y, `${d.id} ${s.x},${s.z}`).not.toBeNull();
      const p = pushOut(s.x, s.z, 0.5, y!, world);
      expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeLessThan(0.01);
    }
  });
});

describe('sát thương', () => {
  it('công trừ thủ, tối thiểu 1', () => {
    expect(calcDamage(16, 4)).toBe(14);
    expect(calcDamage(1, 100)).toBe(1);
    expect(calcDamage(10, 0, 2.2)).toBe(22);
  });
  it('chỉ số tăng theo cấp nhân vật', () => {
    expect(playerStats(2).attack).toBeGreaterThan(playerStats(1).attack);
    expect(playerStats(1).maxHp).toBe(90);
  });
  it('cung đánh phía trước', () => {
    // heading 0 = nhìn về +Z
    expect(inArc(0, 0, 0, 0, 1.5, 2, 110)).toBe(true);
    expect(inArc(0, 0, 0, 0, -1.5, 2, 110)).toBe(false);
    expect(inArc(0, 0, 0, 0, 3, 2, 110)).toBe(false);
  });
  it('né thì không mất máu, đỡ đúng hướng giảm 75%', () => {
    expect(resolveHitOnPlayer(20, { dodging: true, blocking: false, facingHit: true, stamina: 50 }).damage).toBe(0);
    const b = resolveHitOnPlayer(20, { dodging: false, blocking: true, facingHit: true, stamina: 50 });
    expect(b).toMatchObject({ damage: 5, blocked: true, stamina: 50 - BLOCK_STAMINA });
    expect(resolveHitOnPlayer(20, { dodging: false, blocking: true, facingHit: false, stamina: 50 }).damage).toBe(20);
    expect(resolveHitOnPlayer(20, { dodging: false, blocking: true, facingHit: true, stamina: 5 }).damage).toBe(20);
  });
  it('hổ rơi 老虎的牙齿, xu, kinh nghiệm', () => {
    const l = rollLoot(def('tiger'), () => 0.3);
    expect(l.items.laohu_yachi).toBe(1);
    expect(l.gold).toBeGreaterThanOrEqual(8);
    expect(l.xp).toBe(40);
  });
});

describe('AI 老虎 (giữ lãnh thổ)', () => {
  const tiger = def('tiger');
  const home = tiger.spawn[0];
  it('đi tuần nhưng không rời lãnh thổ khi không có ai', () => {
    const m = spawnMonster(tiger, 0);
    let now = 0;
    for (let i = 0; i < 1200; i++) {
      now += 0.05;
      stepMonster(m, ctx(100, 100, now, { rng: () => (i * 0.37) % 1 }));
      expect(Math.hypot(m.x - home.x, m.z - home.z)).toBeLessThanOrEqual(tiger.territory);
    }
  });
  it('không tấn công người đứng ngoài lãnh thổ', () => {
    const m = spawnMonster(tiger, 0);
    const { events } = run(m, 5, home.x, home.z - tiger.territory - 1);
    expect(events).not.toContain('attack');
    expect(m.state).not.toBe('chase');
  });
  it('vào lãnh thổ thì bị đuổi và vồ', () => {
    const m = spawnMonster(tiger, 0);
    const { events } = run(m, 4, home.x + 2, home.z);
    expect(events).toContain('aggro');
    expect(events).toContain('attack');
  });
  it('người chạy khỏi lãnh thổ thì hổ quay về', () => {
    const m = spawnMonster(tiger, 0);
    run(m, 1, home.x + 3, home.z);
    expect(m.state).not.toBe('idle');
    let minD = Infinity;
    let now = 1;
    for (let i = 0; i < 200; i++) { now += 0.05; stepMonster(m, ctx(home.x, home.z - 20, now)); minD = Math.min(minD, Math.hypot(m.x - home.x, m.z - home.z)); }
    expect(minD).toBeLessThan(0.7);
    expect(['idle', 'wander']).toContain(m.state);
  });
  it('bị đánh thì chết, hồi sinh sau respawnSec', () => {
    const m = spawnMonster(tiger, 0);
    expect(damageMonster(m, 50, 1)).toBe(false);
    expect(damageMonster(m, 500, 2)).toBe(true);
    expect(m.state).toBe('dead');
    expect(stepMonster(m, ctx(0, 0, 2 + tiger.respawnSec - 1))).toEqual([]);
    expect(stepMonster(m, ctx(0, 0, 2 + tiger.respawnSec + 0.1))[0]?.kind).toBe('respawn');
    expect(m.hp).toBe(tiger.hp);
  });
});

describe('các kiểu hành vi khác', () => {
  it('兔子 chạy trốn, không đánh', () => {
    const r = def('rabbit');
    const m = spawnMonster(r, 0);
    const s = r.spawn[0];
    const before = Math.hypot(m.x - s.x - 1.5, m.z - s.z);
    const { events } = run(m, 1, s.x + 1.5, s.z);
    expect(events).not.toContain('attack');
    expect(Math.hypot(m.x - s.x - 1.5, m.z - s.z)).toBeGreaterThan(before);
  });
  it('狼 thấy là đuổi', () => {
    const w = { ...def('wolf'), spawn: [{ x: -2, z: 28 }] };
    const m = spawnMonster(w, 0);
    const { events } = run(m, 3, 1.5, 28);
    expect(events).toContain('aggro');
  });
  it('boss sang pha 2 dưới nửa máu', () => {
    const b = { ...def('tiger'), behavior: 'boss' as const };
    const m = spawnMonster(b, 0);
    damageMonster(m, b.hp * 0.6, 1);
    stepMonster(m, ctx(100, 100, 1.1));
    expect(m.phase).toBe(2);
  });
});

describe('rừng đảo E', () => {
  it('đi bộ từ làng qua cầu nhỏ và cầu AE tới lãnh thổ hổ', async () => {
    const { resolveMove } = await import('../physics/world');
    let p = { x: -1, z: 5.2 };
    const target = { x: -1.6, z: 23 };
    for (let i = 0; i < 400; i++) {
      const dx = target.x - p.x; const dz = target.z - p.z; const l = Math.hypot(dx, dz);
      if (l < 0.2) break;
      const y = groundHeight(p.x, p.z, world)!;
      p = resolveMove(p, { x: p.x + dx / l * 0.1, z: p.z + dz / l * 0.1 }, y, 0.35, world);
      expect(groundHeight(p.x, p.z, world)).not.toBeNull();
    }
    expect(Math.hypot(p.x - target.x, p.z - target.z)).toBeLessThan(0.3);
  });
});

describe('冰冻', () => {
  it('quái bị đóng băng không đi, không đánh', () => {
    const t = def('tiger');
    const m = spawnMonster(t, 0);
    m.frozenUntil = 3;
    const { events } = run(m, 2.5, t.spawn[0].x + 1.5, t.spawn[0].z);
    expect(events).toEqual([]);
    expect(m.x).toBe(t.spawn[0].x);
  });
});
