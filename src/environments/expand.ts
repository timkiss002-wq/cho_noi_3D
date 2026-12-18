/**
 * Mở rộng quần đảo (2026-12-13): mỗi đảo to hơn và dời ra xa tâm. Đồ vật, NPC, quái, chỗ hái... trên một đảo
 * giữ nguyên bố cục, chỉ tịnh tiến theo tâm đảo mới (đảo làng A và xóm V giữ nguyên chỗ, chỉ rộng thêm viền).
 * ORIGINAL là bố cục cũ, dùng để biết một điểm cũ thuộc đảo nào.
 */
export interface IslandSpec { id: string; x: number; y: number; z: number; r: number }

export const ORIGINAL: IslandSpec[] = [
  { id: 'A', x: 0, y: 0, z: 0, r: 13 },
  { id: 'B', x: -25, y: 3, z: -7, r: 7 },
  { id: 'C', x: 23, y: -2, z: -11, r: 6.5 },
  { id: 'D', x: 0, y: 6, z: -31, r: 7 },
  { id: 'E', x: -2, y: -0.6, z: 27, r: 8.5 },
  { id: 'F', x: -4, y: 0.4, z: 46, r: 7.5 },
  { id: 'V', x: -15.5, y: -0.02, z: 6.5, r: 6.2 },
  { id: 'G', x: 27, y: 1.5, z: 13, r: 10 },
  { id: 'H', x: -38, y: 14, z: 30, r: 9 },
];

/** Tâm và bán kính mới. */
export const EXPANDED: Record<string, { x: number; z: number; r: number }> = {
  A: { x: 0, z: 0, r: 21 },
  V: { x: -15.5, z: 6.5, r: 7.5 },
  B: { x: -40, z: -11, r: 12 },
  C: { x: 37, z: -18, r: 11.5 },
  D: { x: 0, z: -50, r: 12.5 },
  E: { x: -3, z: 44, r: 14 },
  F: { x: -6, z: 76, r: 13 },
  G: { x: 46, z: 12, r: 15 },
  H: { x: -60, z: 48, r: 14 },
  K: { x: -38, z: 24, r: 13 },
};

/** Đảo cũ chứa điểm (x, z) — đảo nhỏ ngoài làng được ưu tiên vì A/V không dời. */
export function originalIslandAt(x: number, z: number, margin = 1.5): IslandSpec | undefined {
  const hits = ORIGINAL.filter((i) => Math.hypot(x - i.x, z - i.z) <= i.r + margin);
  return hits.find((i) => i.id !== 'A' && i.id !== 'V') ?? hits[0];
}

export function deltaOf(id: string): [number, number] {
  const o = ORIGINAL.find((i) => i.id === id)!;
  const n = EXPANDED[id];
  return [n.x - o.x, n.z - o.z];
}

/** Dời một điểm của bố cục cũ sang bố cục mới (điểm ngoài mọi đảo giữ nguyên). */
export function shiftXZ(x: number, z: number): [number, number] {
  const i = originalIslandAt(x, z);
  if (!i) return [x, z];
  const [dx, dz] = deltaOf(i.id);
  return [Math.round((x + dx) * 100) / 100, Math.round((z + dz) * 100) / 100];
}

/** Điểm nằm sát mép đảo cũ (thác, cổng...): giữ hướng từ tâm, đặt ở mép đảo mới. */
export function toNewEdge(x: number, z: number, inset: number): [number, number] {
  const i = originalIslandAt(x, z, 3)!;
  const n = EXPANDED[i.id];
  const a = Math.atan2(z - i.z, x - i.x);
  return [n.x + Math.cos(a) * (n.r - inset), n.z + Math.sin(a) * (n.r - inset)];
}
