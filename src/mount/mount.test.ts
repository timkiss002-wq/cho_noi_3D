import { describe, it, expect } from 'vitest';
import { canLand, FLIGHT, flyTo, parseBirdCommand, stepFlight, type Flight } from './mount';

const base: Flight = { pos: { x: 0, y: 10, z: 0 }, heading: Math.PI, speed: 0, vy: 0, bank: 0, gear: 1 };
const noGround = () => null;
const inp = { forward: false, back: false, up: false, boost: false, camYaw: 0, camPitch: FLIGHT.neutralPitch, lift: 0 };

describe('lệnh nói cho chim 小云', () => {
  it('gọi chim: chữ Hán và chữ máy nghe nhầm cùng âm', () => {
    expect(parseBirdCommand(['小云，过来！'], false)).toBe('call');
    expect(parseBirdCommand(['晓云过来'], false)).toBe('call');
    expect(parseBirdCommand(['小芸'], false)).toBe('call');
    expect(parseBirdCommand(['过来'], false)).toBe('call');
  });
  it('khi đang cưỡi: nhanh, chậm, lên, xuống, đáp, về tổ', () => {
    expect(parseBirdCommand(['快一点'], true)).toBe('fast');
    expect(parseBirdCommand(['慢一点'], true)).toBe('slow');
    expect(parseBirdCommand(['上去'], true)).toBe('up');
    expect(parseBirdCommand(['下去'], true)).toBe('down');
    expect(parseBirdCommand(['下来'], true)).toBe('land');
    expect(parseBirdCommand(['回家'], true)).toBe('home');
    expect(parseBirdCommand(['飞吧'], true)).toBe('fly');
  });
  it('câu không liên quan thì bỏ qua', () => {
    expect(parseBirdCommand(['我要吃包子'], false)).toBeNull();
    expect(parseBirdCommand(['你好'], true)).toBeNull();
  });
});

describe('bay', () => {
  it('W bay theo hướng camera nhìn (camera ở +Z → bay về -Z)', () => {
    let f = base;
    for (let i = 0; i < 120; i++) f = stepFlight(f, { ...inp, forward: true }, 1 / 30, noGround);
    expect(f.pos.z).toBeLessThan(-20);
    expect(Math.abs(f.pos.x)).toBeLessThan(0.5);
    expect(f.speed).toBeGreaterThan(FLIGHT.cruise * 0.8);
  });
  it('nhìn xuống thì bổ nhào, Space thì bay lên', () => {
    let down = base; let up = base;
    for (let i = 0; i < 60; i++) {
      down = stepFlight(down, { ...inp, forward: true, camPitch: 1.1 }, 1 / 30, noGround);
      up = stepFlight(up, { ...inp, up: true }, 1 / 30, noGround);
    }
    expect(down.pos.y).toBeLessThan(base.pos.y - 3);
    expect(up.pos.y).toBeGreaterThan(base.pos.y + 3);
  });
  it('quay đầu từ từ, không vượt quá vùng bay, không cắm xuống đất', () => {
    const f = stepFlight(base, { ...inp, forward: true, camYaw: Math.PI / 2 }, 0.1, noGround);
    expect(Math.abs(f.heading - base.heading)).toBeLessThanOrEqual(FLIGHT.turnRate * 0.1 + 1e-9);
    const far = stepFlight({ ...base, pos: { x: 500, y: 100, z: 0 } }, inp, 0.05, noGround);
    expect(Math.hypot(far.pos.x - FLIGHT.cx, far.pos.z - FLIGHT.cz)).toBeLessThanOrEqual(FLIGHT.radius + 1e-6);
    expect(far.pos.y).toBeLessThanOrEqual(FLIGHT.maxY);
    const low = stepFlight({ ...base, pos: { x: 0, y: 0.2, z: 0 } }, { ...inp, forward: true, camPitch: 1.2 }, 0.1, () => 0);
    expect(low.pos.y).toBeGreaterThanOrEqual(FLIGHT.clearance);
  });
  it('bay tới đích rồi dừng; chỉ đáp khi có đất gần bên dưới', () => {
    let p = { x: 0, y: 5, z: 0 }; let arrived = false;
    for (let i = 0; i < 200 && !arrived; i++) ({ pos: p, arrived } = flyTo(p, { x: 10, y: 0, z: 0 }, 12, 1 / 30));
    expect(arrived).toBe(true);
    expect(p).toEqual({ x: 10, y: 0, z: 0 });
    expect(canLand({ x: 0, y: 2, z: 0 }, () => 0)).toBe(0);
    expect(canLand({ x: 0, y: 9, z: 0 }, () => 0)).toBeNull();
    expect(canLand({ x: 0, y: 2, z: 0 }, noGround)).toBeNull();
  });
});

describe('đảo mới: 云巢 và 天湖', async () => {
  const { buildPhysics, BRIDGES, ISLANDS, NEST, PERCHES } = await import('../environments/layout');
  const { groundHeight } = await import('../physics/world');
  const w = buildPhysics([]);
  it('tổ chim và cột đậu nằm trên đảo G, cầu AG đi được từ làng', () => {
    const g = ISLANDS.find((i) => i.id === 'G')!;
    expect(groundHeight(NEST.x, NEST.z, w)).toBe(g.y);
    for (const [x, z] of PERCHES) expect(groundHeight(x, z, w)).toBe(g.y);
    expect(BRIDGES.some((b) => b.id === 'AG')).toBe(true);
  });
  it('天湖 chỉ bay tới được: không cầu nào chạm đảo H, nhưng có đất để đáp', () => {
    const h = ISLANDS.find((i) => i.id === 'H')!;
    for (const b of BRIDGES) {
      expect(Math.hypot(b.ax - h.x, b.az - h.z)).toBeGreaterThan(h.r);
      expect(Math.hypot(b.bx - h.x, b.bz - h.z)).toBeGreaterThan(h.r);
    }
    expect(groundHeight(h.x + 4, h.z - 4, w)).toBe(h.y);
    // đảo không chồng lên nhau
    for (const a of ISLANDS) for (const b of ISLANDS) {
      if (a.id >= b.id || [a.id, b.id].includes('V')) continue;
      expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id}-${b.id}`).toBeGreaterThan(a.r + b.r);
    }
  });
});
