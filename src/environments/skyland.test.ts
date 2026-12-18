import { describe, expect, it } from 'vitest';
import { ARCHES, makeIslets } from './Skyland';
import { ISLANDS } from './layout';
import { jellyAnchors } from './SkyJellies';

describe('đảo bay trang trí', () => {
  const islets = makeIslets(18);
  it('sinh đủ số đảo yêu cầu', () => { expect(islets.length).toBe(18); });
  it('không chồng lên đảo chơi được (chừa khoảng trống để đi bộ và bay)', () => {
    for (const o of islets) for (const i of ISLANDS) {
      const near = Math.hypot(o.x - i.x, o.z - i.z) < i.r + o.r + 7;
      expect(near && Math.abs(o.y - i.y) < 22).toBe(false);
    }
  });
  it('các đảo bay không đâm vào nhau', () => {
    for (let a = 0; a < islets.length; a++) for (let b = a + 1; b < islets.length; b++) {
      const A = islets[a]; const B = islets[b];
      expect(Math.hypot(A.x - B.x, A.z - B.z) < A.r + B.r + 4 && Math.abs(A.y - B.y) < 12).toBe(false);
    }
  });
});

describe('đèn mây', () => {
  it('trôi cao hơn mặt đảo, không chạm mái nhà', () => {
    const a = jellyAnchors(40);
    expect(a.length).toBe(40);
    for (const j of a) expect(j.y).toBeGreaterThan(8);
  });
});

describe('vòm đá', () => {
  it('ở vành ngoài, cách đảo chơi được', () => {
    for (const A of ARCHES) for (const i of ISLANDS) expect(Math.hypot(A.x - i.x, A.z - i.z)).toBeGreaterThan(i.r + A.span / 2 + 10);
  });
});
