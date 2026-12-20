import { describe, expect, it } from 'vitest';
import { initialGov, limitsFor, lowerQuality, stepGov } from './perfGovernor';

describe('bộ tự chỉnh hiệu năng', () => {
  it('FPS thấp: hạ độ phân giải trước, rồi tầm cây, cuối cùng mới đề nghị hạ mức đồ họa', () => {
    const lim = limitsFor(1.5);
    const g = initialGov(1.5, 2);
    expect(g.dpr).toBe(1.5);
    const acts: string[] = [];
    for (let i = 0; i < 12; i++) acts.push(stepGov(g, 20, lim).kind);
    expect(g.dpr).toBe(lim.minDpr);
    expect(g.cull).toBe(lim.minCull);
    expect(acts.indexOf('downgrade')).toBeGreaterThan(acts.lastIndexOf('apply'));
  });
  it('FPS hơi thấp (40) không bao giờ hạ mức đồ họa', () => {
    const lim = limitsFor(1);
    const g = initialGov(1, 1);
    for (let i = 0; i < 30; i++) expect(stepGov(g, 40, lim).kind).not.toBe('downgrade');
  });
  it('dư sức thì nâng dần trở lại, không vượt mức tối đa', () => {
    const lim = limitsFor(1.5);
    const g = { dpr: 0.7, cull: 0.6, bad: 0, good: 0 };
    for (let i = 0; i < 60; i++) stepGov(g, 60, lim);
    expect(g.cull).toBe(1);
    expect(g.dpr).toBe(1.5);
  });
  it('thứ tự hạ mức đồ họa', () => {
    expect(lowerQuality('high')).toBe('medium');
    expect(lowerQuality('medium')).toBe('low');
    expect(lowerQuality('low')).toBeNull();
  });
});
