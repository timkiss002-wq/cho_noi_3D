import { describe, it, expect } from 'vitest';
import { buildPhysics, BRIDGES, PLAYER_SPAWN } from '../environments/layout';
import { groundHeight, pushOut } from './world';

describe('bố cục làng nổi', () => {
  it('chỗ xuất hiện đứng được và không kẹt', () => {
    const w = buildPhysics([]);
    expect(groundHeight(PLAYER_SPAWN[0], PLAYER_SPAWN[2], w)).toBe(0);
    expect(pushOut(PLAYER_SPAWN[0], PLAYER_SPAWN[2], 0.35, 0, w)).toEqual({ x: PLAYER_SPAWN[0], z: PLAYER_SPAWN[2] });
  });
  it.each(BRIDGES.map((b) => [b.id, b] as const))('cầu %s nối liền hai đảo (không có khe)', (_, b) => {
    const w = buildPhysics([]);
    for (let t = -0.05; t <= 1.05; t += 0.01) {
      const x = b.ax + (b.bx - b.ax) * t;
      const z = b.az + (b.bz - b.az) * t;
      expect(groundHeight(x, z, w), `t=${t.toFixed(2)}`).not.toBeNull();
    }
  });
  it('cổng khóa chặn đầu cầu', () => {
    const w = buildPhysics(['AB']);
    expect(w.boxes.some((b) => b.id === 'gate-AB')).toBe(true);
    expect(buildPhysics([]).boxes.some((b) => b.id === 'gate-AB')).toBe(false);
  });
});
