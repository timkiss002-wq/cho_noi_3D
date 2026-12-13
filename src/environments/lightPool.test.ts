import { describe, expect, it } from 'vitest';
import { fadeAt, lightAnchors, pickNearest } from './LightPool';
import { QUALITY } from '../settings/quality';

describe('bể đèn điểm (Stage 6)', () => {
  const A = lightAnchors();
  it('có đủ điểm sáng, mỗi điểm một id', () => {
    expect(A.length).toBeGreaterThanOrEqual(7);
    expect(new Set(A.map((a) => a.id)).size).toBe(A.length);
  });
  it('chọn điểm gần nhất trước', () => {
    const forge = A.findIndex((a) => a.id === 'forge');
    expect(pickNearest(A, A[forge].pos[0], A[forge].pos[2], 3)[0]).toBe(forge);
    const cave = A.findIndex((a) => a.id === 'cave');
    expect(pickNearest(A, A[cave].pos[0], A[cave].pos[2], 2)[0]).toBe(cave);
  });
  it('số đèn cố định theo mức đồ họa, giảm dần', () => {
    expect(QUALITY.high.lights).toBeGreaterThan(QUALITY.medium.lights);
    expect(QUALITY.medium.lights).toBeGreaterThan(QUALITY.low.lights);
    expect(pickNearest(A, 0, 0, QUALITY.high.lights)).toHaveLength(QUALITY.high.lights);
  });
  it('đèn mờ dần theo khoảng cách', () => {
    expect(fadeAt(5)).toBe(1);
    expect(fadeAt(31)).toBeGreaterThan(0);
    expect(fadeAt(31)).toBeLessThan(1);
    expect(fadeAt(60)).toBe(0);
  });
});
