import type { MonsterDef } from './combat';

/**
 * Trí tuệ quái vật dạng máy trạng thái thuần.
 * - territorial (老虎): đi tuần trong lãnh thổ, chỉ tấn công khi người chơi vào lãnh thổ hoặc đánh nó,
 *   đuổi tới mép lãnh thổ rồi quay về.
 * - chase (狼): thấy là đuổi, bỏ cuộc khi người chơi đi xa gấp đôi tầm nhìn.
 * - flee (兔子): thấy người là chạy trốn, không đánh trả.
 * - boss: như territorial, dưới 50% máu sang pha 2 (nhanh hơn, đánh nhanh hơn).
 */
export type MonsterState = 'idle' | 'wander' | 'chase' | 'windup' | 'recover' | 'flee' | 'return' | 'dead';

export interface Monster {
  uid: string;
  def: MonsterDef;
  home: { x: number; z: number };
  x: number;
  z: number;
  heading: number;
  hp: number;
  state: MonsterState;
  /** Thời gian còn lại của trạng thái hiện tại (s) */
  t: number;
  target: { x: number; z: number } | null;
  /** Bị đánh gần đây: giận dù người chơi ngoài lãnh thổ */
  provoked: number;
  /** Mốc hồi sinh (s, đồng hồ game) */
  respawnAt: number;
  /** Lúc bị trúng đòn gần nhất, để nháy đỏ */
  hitAt: number;
  /** Pha boss */
  phase: 1 | 2;
  /** Tốc độ đang đi (để hoạt ảnh chân) */
  speedNow: number;
  /** Bị 冰冻 tới mốc này */
  frozenUntil: number;
}

export function spawnMonster(def: MonsterDef, i: number): Monster {
  const home = def.spawn[i] ?? def.spawn[0] ?? { x: 0, z: 0 };
  const m: Monster = { uid: `${def.id}#${i}`, def, home, x: home.x, z: home.z, heading: 0, hp: def.hp, state: 'idle', t: 1, target: null, provoked: -100, respawnAt: 0, hitAt: -10, phase: 1, speedNow: 0, frozenUntil: -1 };
  if (def.arena) endDuel(m);
  return m;
}

/** Đối thủ đấu trường ra sân: đủ máu, đứng ở vị trí xuất phát, lao vào ngay. */
export function startDuel(m: Monster, now: number) {
  Object.assign(m, { x: m.home.x, z: m.home.z, heading: Math.PI, hp: m.def.hp, state: 'idle', t: 0.8, provoked: now, phase: 1, frozenUntil: -1, respawnAt: 0 });
}
/** Rời sân (thua, bỏ chạy): ẩn đi, chờ lần thách đấu sau. */
export function endDuel(m: Monster) {
  Object.assign(m, { state: 'dead', respawnAt: -1e6, hp: 0 });
}

export interface AiCtx {
  dt: number;
  /** Đồng hồ game (s) */
  now: number;
  px: number;
  pz: number;
  playerAlive: boolean;
  rng: () => number;
  /** Di chuyển có va chạm; trả vị trí mới (null = không đi được, ví dụ mép đảo) */
  move: (x: number, z: number, nx: number, nz: number) => { x: number; z: number } | null;
}

export type AiEvent = { kind: 'attack'; uid: string } | { kind: 'respawn'; uid: string } | { kind: 'aggro'; uid: string };

const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);

function stepToward(m: Monster, tx: number, tz: number, speed: number, ctx: AiCtx, away = false): boolean {
  let dx = tx - m.x;
  let dz = tz - m.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.05) return true;
  dx /= len; dz /= len;
  if (away) { dx = -dx; dz = -dz; }
  const want = Math.atan2(dx, dz);
  const diff = Math.atan2(Math.sin(want - m.heading), Math.cos(want - m.heading));
  m.heading += diff * Math.min(1, ctx.dt * 8);
  const step = Math.min(speed * ctx.dt, away ? Infinity : len);
  const next = ctx.move(m.x, m.z, m.x + dx * step, m.z + dz * step);
  m.speedNow = speed;
  if (!next) return false;
  m.x = next.x; m.z = next.z;
  return true;
}

function faceToward(m: Monster, tx: number, tz: number, dt: number) {
  const want = Math.atan2(tx - m.x, tz - m.z);
  const diff = Math.atan2(Math.sin(want - m.heading), Math.cos(want - m.heading));
  m.heading += diff * Math.min(1, dt * 10);
}

/** Có muốn tấn công người chơi không */
export function wantsFight(m: Monster, px: number, pz: number, now: number): boolean {
  const d = m.def;
  const toPlayer = dist(m.x, m.z, px, pz);
  const provoked = now - m.provoked < 8;
  switch (d.behavior) {
    case 'flee': return false;
    case 'chase': return toPlayer <= d.detectRadius || (provoked && toPlayer <= d.detectRadius * 2);
    case 'territorial':
    case 'boss': {
      const playerFromHome = dist(m.home.x, m.home.z, px, pz);
      if (provoked) return playerFromHome <= d.territory * 1.6;
      return playerFromHome <= d.territory && toPlayer <= d.detectRadius;
    }
  }
}

/** Một bước AI. Trả các sự kiện cho lớp gọi (gây sát thương, âm thanh...). */
export function stepMonster(m: Monster, ctx: AiCtx): AiEvent[] {
  const d = m.def;
  const ev: AiEvent[] = [];
  m.speedNow = 0;
  if (m.state === 'dead') {
    if (d.arena) return ev; // đối thủ đấu trường không tự hồi sinh
    if (ctx.now >= m.respawnAt) {
      Object.assign(m, { x: m.home.x, z: m.home.z, hp: d.hp, state: 'idle', t: 1, provoked: -100, phase: 1 });
      ev.push({ kind: 'respawn', uid: m.uid });
    }
    return ev;
  }
  if (ctx.now < m.frozenUntil) return ev;
  const boss2 = d.behavior === 'boss' && m.hp <= d.hp / 2;
  if (boss2) m.phase = 2;
  const speedMul = m.phase === 2 ? 1.3 : 1;
  const toPlayer = dist(m.x, m.z, ctx.px, ctx.pz);
  const fromHome = dist(m.x, m.z, m.home.x, m.home.z);
  m.t -= ctx.dt;

  // Thỏ: chạy trốn
  if (d.behavior === 'flee') {
    if (ctx.playerAlive && toPlayer < d.detectRadius) {
      m.state = 'flee';
      const ok = stepToward(m, ctx.px, ctx.pz, d.runSpeed, ctx, true);
      if (!ok) {
        // Bị dồn vào mép: chạy vòng về phía nhà
        stepToward(m, m.home.x + (m.home.x - ctx.px) * 0.3, m.home.z + (m.home.z - ctx.pz) * 0.3, d.runSpeed, ctx);
      }
      return ev;
    }
    if (m.state === 'flee') { m.state = 'idle'; m.t = 1 + ctx.rng() * 2; }
  }

  const fight = ctx.playerAlive && wantsFight(m, ctx.px, ctx.pz, ctx.now);

  if (m.state === 'windup') {
    faceToward(m, ctx.px, ctx.pz, ctx.dt * 0.4);
    if (m.t <= 0) {
      ev.push({ kind: 'attack', uid: m.uid });
      m.state = 'recover';
      m.t = d.attackCooldown / speedMul;
    }
    return ev;
  }
  if (m.state === 'recover') {
    faceToward(m, ctx.px, ctx.pz, ctx.dt);
    if (m.t <= 0) m.state = fight ? 'chase' : 'return';
    return ev;
  }

  if (fight) {
    if (m.state !== 'chase') ev.push({ kind: 'aggro', uid: m.uid });
    m.state = 'chase';
    if (toPlayer <= d.attackRange) {
      faceToward(m, ctx.px, ctx.pz, ctx.dt);
      m.state = 'windup';
      m.t = d.windup / speedMul;
    } else {
      stepToward(m, ctx.px, ctx.pz, d.runSpeed * speedMul, ctx);
    }
    return ev;
  }

  if (m.state === 'chase') { m.state = 'return'; }
  if (m.state === 'return') {
    if (fromHome < 0.6) { m.state = 'idle'; m.t = 1.5; m.hp = Math.min(d.hp, m.hp); return ev; }
    stepToward(m, m.home.x, m.home.z, d.speed * 1.6, ctx);
    // Hồi máu khi về nhà
    m.hp = Math.min(d.hp, m.hp + d.hp * 0.15 * ctx.dt);
    return ev;
  }
  if (m.state === 'idle') {
    if (m.t <= 0) {
      const a = ctx.rng() * Math.PI * 2;
      const r = ctx.rng() * d.territory * 0.7;
      m.target = { x: m.home.x + Math.sin(a) * r, z: m.home.z + Math.cos(a) * r };
      m.state = 'wander';
      m.t = 6;
    }
    return ev;
  }
  if (m.state === 'wander') {
    const tg = m.target ?? m.home;
    const ok = stepToward(m, tg.x, tg.z, d.speed, ctx);
    if (!ok || dist(m.x, m.z, tg.x, tg.z) < 0.3 || m.t <= 0) { m.state = 'idle'; m.t = 1.5 + ctx.rng() * 3; }
  }
  return ev;
}

/** Quái bị trúng đòn: trừ máu, nổi giận; trả true nếu chết. */
export function damageMonster(m: Monster, dmg: number, now: number): boolean {
  if (m.state === 'dead') return false;
  m.hp = Math.max(0, m.hp - dmg);
  m.hitAt = now;
  m.provoked = now;
  if (m.hp <= 0) {
    m.state = 'dead';
    m.respawnAt = now + m.def.respawnSec;
    return true;
  }
  // Bị đánh lúc đang ra đòn thì không ngắt (quái mạnh); thỏ chạy ngay
  if (m.def.behavior === 'flee') m.state = 'flee';
  return false;
}
