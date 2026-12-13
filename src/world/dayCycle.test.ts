import { describe, it, expect } from 'vitest';
import { dayLight, dayIndex, weatherAt, weatherOfDay, timeWeatherReply } from './dayCycle';
import { hourZh } from '../npc/schedule';

const secAt = (day: number, hour: number) => ((day * 24 + hour - 8) * 60);

describe('ngày đêm', () => {
  it('trưa sáng, nửa đêm tối, hoàng hôn ấm', () => {
    expect(dayLight(12).day).toBeGreaterThan(0.99);
    expect(dayLight(0).day).toBeLessThan(0.01);
    expect(dayLight(18).dusk).toBeGreaterThan(0.7);
    expect(dayLight(12).dusk).toBeLessThan(0.05);
  });
  it('ngày game bắt đầu lúc 8 giờ sáng ngày 0', () => {
    expect(dayIndex(0)).toBe(0);
    expect(dayIndex(secAt(1, 1))).toBe(1);
  });
});

describe('thời tiết', () => {
  it('ngày đầu luôn nắng; có đủ 3 kiểu trong 30 ngày; cố định theo ngày', () => {
    expect(weatherOfDay(0)).toBe('qing');
    const kinds = new Set(Array.from({ length: 30 }, (_, d) => weatherOfDay(d)));
    expect(kinds.size).toBe(3);
    expect(weatherOfDay(7)).toBe(weatherOfDay(7));
  });
  it('ngày mưa: mưa giữa ngày, tạnh ban đêm', () => {
    const d = Array.from({ length: 60 }, (_, i) => i).find((i) => weatherOfDay(i) === 'yu')!;
    expect(weatherAt(secAt(d, 13)).rain).toBeGreaterThan(0.9);
    expect(weatherAt(secAt(d, 13)).kind).toBe('yu');
    expect(weatherAt(secAt(d, 22)).rain).toBe(0);
  });
  it('hỏi giờ và thời tiết', () => {
    expect(timeWeatherReply('现在几点', 0, hourZh)!.zh).toBe('现在早上八点。');
    expect(timeWeatherReply('今天天气怎么样', 0, hourZh)!.zh).toContain('晴天');
    expect(timeWeatherReply('我要一个包子', 0, hourZh)).toBeNull();
  });
});
