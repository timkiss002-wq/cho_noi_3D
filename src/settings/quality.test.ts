import { describe, expect, it } from 'vitest';
import { QUALITY, presetOf } from './quality';

describe('mức đồ họa', () => {
  it('trung bình nằm giữa thấp và cao', () => {
    for (const k of ['grass', 'glowPlants', 'lanterns', 'fireflies', 'clouds', 'ferns', 'mushrooms', 'rain'] as const) {
      expect(QUALITY.medium[k]).toBeGreaterThan(QUALITY.low[k]);
      expect(QUALITY.medium[k]).toBeLessThan(QUALITY.high[k]);
    }
  });
  it('giá trị lạ trong bản lưu cũ thì dùng mức cao', () => {
    expect(presetOf('ultra')).toBe(QUALITY.high);
    expect(presetOf('low')).toBe(QUALITY.low);
  });
});
