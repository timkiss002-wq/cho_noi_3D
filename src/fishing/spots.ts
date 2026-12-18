import { FOOTBRIDGE, FOREST_POND, ISLANDS, RIVER, SKY_LAKE } from '../environments/layout';

/**
 * Điểm câu cá gần nhất: bờ sông làng (trừ cầu nhỏ), hồ nhỏ trong rừng, hồ trên trời.
 * Trả về điểm phao (trên mặt nước) nếu người chơi đứng trong 1,6 m tính từ mép nước.
 */
export function waterNear(x: number, z: number, reach = 1.6): { x: number; y: number; z: number } | null {
  // Sông: hộp chữ nhật
  if (x > RIVER.minX + 0.3 && x < RIVER.maxX - 0.3 && Math.abs(x - FOOTBRIDGE.x) > FOOTBRIDGE.w / 2 + 0.6) {
    const mid = (RIVER.minZ + RIVER.maxZ) / 2;
    const dz = z < mid ? RIVER.minZ - z : z - RIVER.maxZ;
    if (dz >= -0.2 && dz <= reach) return { x, y: RIVER.y, z: mid };
  }
  const e = ISLANDS.find((i) => i.id === 'E')!;
  const h = ISLANDS.find((i) => i.id === 'H')!;
  for (const [c, y] of [[FOREST_POND, e.y], [SKY_LAKE, h.y]] as const) {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d - c.r <= reach && d > 0.01) {
      const k = Math.max(0, c.r - 0.9) / d;
      return { x: c.x + (x - c.x) * k, y: y + 0.02, z: c.z + (z - c.z) * k };
    }
  }
  return null;
}
