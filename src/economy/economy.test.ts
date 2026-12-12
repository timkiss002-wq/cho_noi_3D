import { describe, it, expect } from 'vitest';
import { levelFromXp, levelProgress } from './level';
import { addToInventory } from '../inventory/inventory';

describe('cấp độ', () => {
  it('ngưỡng', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(49)).toBe(1);
    expect(levelFromXp(50)).toBe(2);
    expect(levelFromXp(130)).toBe(3);
    expect(levelFromXp(9999)).toBe(5);
  });
  it('tiến độ', () => {
    expect(levelProgress(25)).toBeCloseTo(0.5);
    expect(levelProgress(9999)).toBe(1);
  });
});

describe('túi đồ', () => {
  it('cộng dồn', () => {
    expect(addToInventory({ baozi: 1 }, [{ itemId: 'baozi', qty: 2 }, { itemId: 'doujiang', qty: 1 }])).toEqual({ baozi: 3, doujiang: 1 });
  });
});
