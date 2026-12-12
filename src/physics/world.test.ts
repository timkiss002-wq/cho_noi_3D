import { describe, it, expect } from 'vitest';
import { groundHeight, pushOut, resolveMove, segmentHit, type PhysicsWorld } from './world';

const w: PhysicsWorld = {
  islands: [{ id: 'a', x: 0, y: 0, z: 0, r: 10 }, { id: 'b', x: 30, y: 4, z: 0, r: 5 }],
  bridges: [{ id: 'ab', ax: 9, ay: 0, az: 0, bx: 26, by: 4, bz: 0, w: 2 }],
  boxes: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1, minY: 0, maxY: 3 }],
  circles: [{ x: 5, z: 5, r: 1, minY: 0, maxY: 5 }],
};

describe('groundHeight', () => {
  it('trên đảo', () => expect(groundHeight(3, 3, w)).toBe(0));
  it('ngoài vực', () => expect(groundHeight(0, 20, w)).toBeNull());
  it('giữa cầu dốc', () => expect(groundHeight(17.5, 0, w)).toBeCloseTo(2));
  it('cạnh cầu quá rộng là vực', () => expect(groundHeight(17.5, 1.5, w)).toBeNull());
  it('đảo cao hơn', () => expect(groundHeight(30, 0, w)).toBe(4));
});

describe('pushOut', () => {
  it('đẩy ra khỏi hộp', () => {
    const p = pushOut(1.2, 0, 0.4, 0, w);
    expect(p.x).toBeCloseTo(1.4);
  });
  it('tâm trong hộp thì đẩy ra cạnh gần nhất', () => {
    const p = pushOut(0.8, 0, 0.4, 0, w);
    expect(p.x).toBeCloseTo(1.4);
  });
  it('đẩy ra khỏi hình tròn', () => {
    const p = pushOut(5, 4.5, 0.4, 0, w);
    expect(Math.hypot(p.x - 5, p.z - 5)).toBeCloseTo(1.4);
  });
  it('nhảy cao hơn vật cản thì không bị đẩy', () => {
    const p = pushOut(0.5, 0, 0.4, 3.5, w);
    expect(p).toEqual({ x: 0.5, z: 0 });
  });
});

describe('resolveMove', () => {
  it('không cho bước ra vực', () => {
    expect(resolveMove({ x: 0, z: 9 }, { x: 0, z: 9.8 }, 0, 0.4, w)).toEqual({ x: 0, z: 9 });
  });
  it('trượt dọc mép khi đi chéo ra vực', () => {
    const p = resolveMove({ x: 3, z: 9 }, { x: 2.8, z: 9.6 }, 0, 0.4, w);
    expect(p).toEqual({ x: 2.8, z: 9 });
  });
  it('đi lên cầu được', () => {
    const p = resolveMove({ x: 9.3, z: 0 }, { x: 9.8, z: 0 }, 0, 0.4, w);
    expect(p.x).toBeCloseTo(9.8);
  });
});

describe('segmentHit (camera)', () => {
  it('bị tường chắn', () => {
    expect(segmentHit([0, 1, 5], [0, 1, -5], w.boxes)).toBeCloseTo(0.4);
  });
  it('không chắn', () => {
    expect(segmentHit([5, 1, 5], [5, 1, -5], w.boxes)).toBe(1);
  });
});
