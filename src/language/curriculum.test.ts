import { describe, expect, it } from 'vitest';
import { CURRICULUM } from '../store/gameStore';
import { curriculum } from './level';

describe('chương trình từ của game', () => {
  it('có đủ từ HSK 1 và HSK 2 cho nhiệm vụ hằng ngày', () => {
    const c = curriculum(CURRICULUM);
    expect((c.get(1) ?? []).length).toBeGreaterThanOrEqual(10);
    expect((c.get(2) ?? []).length).toBeGreaterThanOrEqual(5);
  });
});
