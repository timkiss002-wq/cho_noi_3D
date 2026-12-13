import { describe, expect, it } from 'vitest';
import { HIP, REST, blendJoints, poseAt, strideLength, type PoseName } from './humanPose';

const ALL: PoseName[] = ['idle', 'walk', 'run', 'jump', 'wave', 'punch', 'death', 'sit'];

describe('humanPose', () => {
  it('mọi tư thế cho số hữu hạn ở nhiều pha', () => {
    for (const n of ALL) for (let p = 0; p < 7; p += 0.5) {
      const j = poseAt(n, p, p * 0.7, p * 0.1);
      for (const v of Object.values(j)) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it('đi bộ: hai chân và hai tay đưa ngược chiều nhau, tay ngược chân', () => {
    const j = poseAt('walk', Math.PI / 2, 0);
    expect(j.legLX).toBeLessThan(0);
    expect(j.legRX).toBeGreaterThan(0);
    expect(Math.sign(j.armLX)).toBe(-Math.sign(j.legLX));
  });
  it('chạy cúi người và sải rộng hơn đi bộ', () => {
    const w = poseAt('walk', Math.PI / 2, 0); const r = poseAt('run', Math.PI / 2, 0);
    expect(r.torsoX).toBeGreaterThan(w.torsoX);
    expect(Math.abs(r.legLX)).toBeGreaterThan(Math.abs(w.legLX));
    expect(strideLength(5.6)).toBeGreaterThan(strideLength(2.6));
  });
  it('ngồi chim: đùi gần nằm ngang, hông thấp, hai chân dạng ra', () => {
    const j = poseAt('sit', 0, 0);
    expect(j.legLX).toBeLessThan(-1.2);
    expect(j.hipY).toBeLessThan(HIP);
    expect(j.legLZ).toBeLessThan(0); expect(j.legRZ).toBeGreaterThan(0);
  });
  it('đấm: tay phải duỗi ra trước giữa đòn rồi thu về', () => {
    expect(poseAt('punch', 0, 0, 0.25).armRX).toBeLessThan(-1.2);
    expect(poseAt('punch', 0, 0, 0.6).armRX).toBeGreaterThan(-0.2);
  });
  it('trộn tư thế tiến dần về đích', () => {
    const cur = { ...REST };
    const target = poseAt('sit', 0, 0);
    blendJoints(cur, target, 0.5);
    expect(cur.legLX).toBeCloseTo(target.legLX / 2, 5);
    blendJoints(cur, target, 1);
    expect(cur.legLX).toBeCloseTo(target.legLX, 5);
  });
});
