import { describe, it, expect } from 'vitest';
import { openChest, nearestChest, saysOpen, type TreasureDef } from './treasure';
import treasures from '../data/treasures.json';
import { buildPhysics, CHEST_SPOTS, ISLANDS } from '../environments/layout';
import { groundHeight, pushOut } from '../physics/world';
import vocab from '../data/vocab.json';

const T = treasures as TreasureDef[];

describe('rương báu', () => {
  it('nói 打开 thì mở, nhận thưởng và từ mới; mở lại thì trống', () => {
    const out = openChest(T, [], 'cave', '打开')!;
    expect(out.coins).toBe(30);
    expect(out.item).toBe('lingzhi');
    expect(out.word).toBe('发现');
    expect(out.opened).toEqual(['cave']);
    const again = openChest(T, out.opened, 'cave', '打开')!;
    expect(again.coins).toBe(0);
    expect(again.reply.zh).toContain('空');
  });
  it('nói câu khác thì nhắc', () => {
    const out = openChest(T, [], 'ruins', '你好')!;
    expect(out.coins).toBe(0);
    expect(out.reply.zh).toContain('打开');
    expect(saysOpen('打开宝箱')).toBe(true);
  });
  it('tìm rương gần, bỏ rương đã mở', () => {
    expect(nearestChest(T, [], -4.4, 81.2)).toBe('cave');
    expect(nearestChest(T, ['cave'], -4.4, 81.2)).toBeNull();
  });
  it('vị trí va chạm của rương khớp dữ liệu', () => {
    expect(CHEST_SPOTS.map(([id, x, z]) => `${id}:${x}:${z}`).sort()).toEqual(T.map((t) => `${t.id}:${t.x}:${t.z}`).sort());
  });
  it('mọi rương nằm trên đảo của nó, đứng cạnh được, từ khắc trên nắp có trong từ điển', () => {
    const w = buildPhysics([]);
    for (const t of T) {
      const isl = ISLANDS.find((i) => i.id === t.island)!;
      expect(Math.hypot(t.x - isl.x, t.z - isl.z)).toBeLessThan(isl.r - 0.6);
      expect(groundHeight(t.x, t.z, w)).not.toBeNull();
      // điểm đứng mở rương (ngay trước rương, phía tâm đảo) không kẹt
      const dx = isl.x - t.x; const dz = isl.z - t.z; const l = Math.hypot(dx, dz);
      const sx = t.x + (dx / l) * 1.0; const sz = t.z + (dz / l) * 1.0;
      const p = pushOut(sx, sz, 0.3, isl.y, w);
      expect(Math.hypot(p.x - sx, p.z - sz)).toBeLessThan(0.05);
      expect((vocab as { zh: string }[]).some((v) => v.zh === t.word)).toBe(true);
    }
  });
});

import { clearRadius } from '../environments/Karst';
describe('cột đá nền không đâm vào đảo', () => {
  it('đẩy cột ra xa khỏi rừng sâu F', () => {
    const F = ISLANDS.find((i) => i.id === 'F')!;
    const a = Math.atan2(F.z + 10, F.x);
    const d = clearRadius(a, Math.hypot(F.x, F.z + 10), 10);
    expect(Math.hypot(Math.cos(a) * d - F.x, Math.sin(a) * d - 10 - F.z)).toBeGreaterThanOrEqual(F.r + 10);
  });
});
