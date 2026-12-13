import type { Box, Bridge, Circle, Island, PhysicsWorld } from '../physics/world';

/**
 * Bố cục của làng nổi: một nguồn dữ liệu duy nhất cho cả hình vẽ lẫn va chạm.
 * Đơn vị: mét. Trục -Z là hướng bắc (phía cây cổ thụ), +Z là phía sông.
 */
export const ISLANDS: (Island & { depth: number; grass: string })[] = [
  { id: 'A', x: 0, y: 0, z: 0, r: 13, depth: 16, grass: '#4b7a4f' },
  { id: 'B', x: -25, y: 3, z: -7, r: 7, depth: 11, grass: '#4f7a5e' },
  { id: 'C', x: 23, y: -2, z: -11, r: 6.5, depth: 10, grass: '#567c4c' },
  { id: 'D', x: 0, y: 6, z: -31, r: 7, depth: 12, grass: '#5c8550' },
  // Rừng phía nam (bên kia sông), nơi có 老虎: mở từ đầu.
  { id: 'E', x: -2, y: -0.6, z: 27, r: 8.5, depth: 13, grass: '#3f6b46' },
  // Rừng sâu 森林深处 (sói), sau rừng phát sáng
  { id: 'F', x: -4, y: 0.4, z: 46, r: 7.5, depth: 12, grass: '#2f5a3c' },
  // Xóm tây của làng (nối liền đảo A, thấp hơn 2 cm để mặt cỏ không chồng hình): 村长家 và 练武场
  { id: 'V', x: -15.5, y: -0.02, z: 6.5, r: 6.2, depth: 9, grass: '#4b7a4f' },
  // 云巢: đảo tổ chim phía đông nam (cầu từ làng), nơi chim cưỡi 小云 sống
  { id: 'G', x: 27, y: 1.5, z: 13, r: 10, depth: 15, grass: '#5a8a5a' },
  // 天湖: đảo hồ trên trời ở phía tây nam, chỉ bay tới được
  { id: 'H', x: -38, y: 14, z: 30, r: 9, depth: 14, grass: '#5f9068' },
];

/** Cầu đá nối đảo A với các đảo khác (đầu a ở đảo A). */
export const BRIDGES: Bridge[] = [
  { id: 'AB', ax: -11.6, ay: 0, az: -2.95, bx: -19.2, by: 3, bz: -5.4, w: 2.2 },
  { id: 'AC', ax: 10.9, ay: 0, az: -5, bx: 17.8, by: -2, bz: -8.8, w: 2.2 },
  { id: 'AD', ax: 0, ay: 0, az: -12, bx: 0, by: 6, bz: -24.6, w: 2.2 },
  { id: 'AE', ax: -1, ay: 0, az: 12.3, bx: -1.6, by: -0.6, bz: 19.4, w: 2.2 },
  { id: 'EF', ax: -2.6, ay: -0.6, az: 34.6, bx: -3.6, by: 0.4, bz: 39.4, w: 2.2 },
  { id: 'AG', ax: 11.3, ay: 0, az: 5.4, bx: 18.4, by: 1.5, bz: 8.8, w: 2.2 },
];

export const STREET = { minX: -11.5, maxX: 8.5, minZ: 0.6, maxZ: 3.4 };

export interface StallDef { id: string; x: number; z: number; sign: string; kind: 'breakfast' | 'noodle' | 'tea' }
export const STALLS: StallDef[] = [
  { id: 'wang', x: -1, z: -0.9, sign: '王记早点', kind: 'breakfast' },
  { id: 'noodle', x: -6, z: -0.9, sign: '兰州拉面', kind: 'noodle' },
  { id: 'tea', x: 4, z: -0.9, sign: '云雾茶', kind: 'tea' },
];

export interface HouseDef { id: string; x: number; z: number; w: number; d: number; h: number; rot: number; wall: string; sign?: string; island: string; y: number }
export const HOUSES: HouseDef[] = [
  { id: 'h1', x: -8.6, z: -6.2, w: 4.4, d: 3.4, h: 2.8, rot: 0, wall: '#e9dcc2', sign: '客栈', island: 'A', y: 0 },
  { id: 'h2', x: 5.6, z: -6.6, w: 4.2, d: 3.2, h: 2.6, rot: 0, wall: '#ead8b8', sign: '药店', island: 'A', y: 0 },
  { id: 'h3', x: 23, z: -12.5, w: 4, d: 3, h: 2.4, rot: -0.4, wall: '#e5d6bd', island: 'C', y: -2 },
  { id: 'h5', x: -18.2, z: 4.6, w: 4, d: 3, h: 2.6, rot: Math.PI / 2, wall: '#efe3c8', sign: '村长家', island: 'V', y: -0.02 },
  { id: 'h4', x: 25.5, z: -8.4, w: 3, d: 2.6, h: 2.2, rot: -0.9, wall: '#efe0c6', island: 'C', y: -2 },
];

/** Tháp chùa trên đảo B. */
export const PAGODA = { x: -26, y: 3, z: -8, size: 4.2, tiers: 4 };

export const GIANT_TREE = { x: -3.6, z: -8.4, trunkR: 1.25, height: 9 };

export const SMALL_TREES: [number, number, number][] = [
  // x, z, scale
  [-11, -1.8, 1.1], [9.2, -2.5, 1], [10.2, 3.8, 0.9], [-10.5, 5.5, 1.2], [1.9, -10.6, 0.9], [8.6, -9.2, 1],
  [-25, -2, 1], [-30.2, -10.3, 1.1], [-21.5, -10.5, 0.9], [20, -9.5, 0.9], [26.5, -12.6, 1], [-5.2, -27.6, 1.1], [3.8, -27.6, 1],
  // Rừng đảo E
  [-8.5, 27.5, 1.3], [-1.5, 33.5, 1.4], [3.5, 31.4, 1.2], [5.2, 25.0, 1.1], [-5.5, 21.5, 1], [2.5, 21.5, 1],
  // Rừng sâu đảo F
  [-9, 44, 1.5], [-6.4, 52.0, 1.5], [1.5, 48.5, 1.3], [0.8, 42.5, 1.2], [-7.5, 40.5, 1.1],
];

/**
 * Cây cổ thụ phát sáng của rừng (Stage 2): rễ bạnh, tán xanh ngọc có đốm sáng, dây leo.
 * glow: 0 = cây làng (ít phát sáng), 1 = cây rừng.
 */
export const ANCIENT_TREES: { id: string; island: string; x: number; z: number; trunkR: number; height: number; seed: number; glow: number }[] = [
  { id: 'ancient-e', island: 'E', x: -6.6, z: 30.4, trunkR: 0.95, height: 8.5, seed: 21, glow: 1 },
  { id: 'ancient-f', island: 'F', x: -8.2, z: 48.8, trunkR: 1.1, height: 10, seed: 33, glow: 1 },
];

/** Ao nhỏ trong rừng phát sáng và vách đá có thác chảy xuống ao. */
export const FOREST_POND = { x: 3.0, z: 28.2, r: 1.6 };
export const FOREST_CLIFF = { x: 5.3, z: 29.6, r: 1.25, h: 2.8 };
/** Khúc gỗ mục nằm ở rừng sâu F (trục gỗ theo hướng (cos rot, -sin rot)). */
export const FOREST_LOG = { x: -0.4, z: 49.8, rot: 0.5, len: 3.2 };

/** Khu NPC (Stage 3): đồ của 药店, lò rèn, cờ quán trọ, sư tử đá trước 村长家. */
export const PHARMACY = { cabinet: { x: 8.05, z: -6.6 }, rack: { x: 8.5, z: -4.5 }, jars: { x: 3.2, z: -4.4 } };
export const FORGE = { bellows: { x: -11.3, z: -1.15 }, barrel: { x: -9.65, z: -1.55 } };
export const INN_FLAG = { x: -6.2, z: -4.3 };
export const CHIEF_LIONS: [number, number][] = [[-15.75, 3.55], [-15.75, 5.65]];

/** Khu bí mật (Stage 5): hang đá ở rừng sâu F, phế tích 古庙 ở 山谷 C, góc sau tháp ở B. Rương: data/treasures.json */
export const CAVE = { x: -2.4, z: 51.4, r: 1.75 };
/** Góc (độ) các tảng đá vách hang; cửa hang quay về phía bắc (−z) */
export const CAVE_ROCKS: [number, number][] = [-20, 10, 40, 65, 90, 115, 140, 170, 200].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return [CAVE.x + Math.cos(a) * CAVE.r, CAVE.z + Math.sin(a) * CAVE.r];
});
export const RUINS = { pillars: [[22.1, -16.1], [25.1, -15.7], [24.6, -17.0]] as [number, number][], stele: { x: 21.8, z: -14.9, rot: 0.6 } };
export const STONE_LANTERN = { x: -28.4, z: -12.0 };
export const CHEST_SPOTS: [string, number, number][] = [['cave', -2.4, 52.2], ['ruins', 23.6, -16.3], ['pagoda', -27.0, -12.6], ['skylake', -42.6, 27.6]];

/** 云巢 (đảo G): tổ chim lớn, cột đậu, biển tên. 天湖 (đảo H): hồ, đình nghỉ. */
export const NEST = { x: 29.5, z: 15.0, r: 2.1 };
export const PERCHES: [number, number][] = [[23.5, 18.5], [33.5, 9.5], [31.5, 20.0]];
export const NEST_SIGN = { x: 20.6, z: 10.6, rot: -2.1 };
export const NEST_TREES: [number, number, number][] = [[24.5, 6.5, 1.2], [34.5, 14.5, 1.1], [22.0, 15.5, 1.0], [27.5, 21.0, 1.3]];
export const SKY_LAKE = { x: -37.0, z: 31.5, r: 3.6 };
export const SKY_PAVILION = { x: -41.5, z: 25.2, rot: 0.6 };
export const SKY_LANTERNS: [number, number][] = [[-33.5, 26.5], [-40.5, 34.5]];

/** Bảng tin làng 公告栏 bên đường */
export const NOTICE_BOARD = { x: 7.6, z: 1.8, rot: -0.5 };

/** Giá sách kỹ năng quanh tháp 藏书阁 (đảo B): đọc tên sách để học miễn phí ở 书生 */
export const BOOKSHELVES: { x: number; z: number; rot: number; skill: string }[] = [100, 130, 160, 200, 230, 260].map((deg, i) => {
  const a = (deg * Math.PI) / 180;
  return { x: -25 + Math.cos(a) * 4.6, z: -7 + Math.sin(a) * 4.6, rot: Math.atan2(Math.cos(a), Math.sin(a)), skill: ['huoqiu', 'zhiliao', 'kuaipao', 'baohu', 'bingdong', 'leidian'][i] };
});

/** Đấu trường 竞技场 trên 天空之城 (đảo D): sàn tròn, 4 cột đèn, biển ở lối vào */
export const ARENA_PILLARS: [number, number][] = [45, 135, 225, 315].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * 5.1, -32 + Math.cos(a) * 5.1];
});
export const ARENA_SIGN = { x: 2.1, z: -26.0, rot: 0 };

/** 练武场: sân đất nện với cọc gỗ (木桩, đánh được) và giá binh khí */
export const TRAINING = { x: -15.2, z: 10.2, r: 2.6, rack: { x: -12.6, z: 11.4, rot: -0.6 }, sign: { x: -12.4, z: 8.6, rot: Math.PI / 2 } };

/** Cổng chào 牌坊 新手村 ở đầu cầu nhỏ qua sông (lối vào làng từ phía rừng) */
export const VILLAGE_GATE = { x: -1, z: 7.25, rot: 0, width: 5.2 };
export const VILLAGE_GATE_POSTS: number[] = [-0.5, -1 / 6, 1 / 6, 0.5].map((k) => VILLAGE_GATE.x + k * VILLAGE_GATE.width);

/** Đe và lò của 铁匠 */
export const ANVIL = { x: -10.4, z: -2.2 };

/** Biển rừng ở đầu cầu đảo E */
export const FOREST_SIGN = { x: 0.4, z: 20.6, rot: Math.PI };

export const LANTERN_POSTS = [-8.5, -3.5, 1.5, 6.5];
export const TABLES: [number, number][] = [[-6.5, 5.4], [-2.6, 5.4], [2.4, 5.4]];

/** Sông chảy theo trục X ở phía nam đảo A rồi đổ thành thác ở mép đông. */
export const RIVER = { minX: -8.2, maxX: 9.4, minZ: 8.3, maxZ: 10.1, y: 0.05 };
export const FOOTBRIDGE = { x: -1, minZ: 7.6, maxZ: 10.8, w: 1.8 };

export const WATERFALLS: { x: number; y: number; z: number; w: number; h: number; rot: number }[] = [
  { x: 9.45, y: 0.05, z: 9.2, w: 1.8, h: 28, rot: Math.PI / 2 },
  { x: -30.6, y: 2.9, z: -4.5, w: 1.6, h: 22, rot: -Math.PI / 2 - 0.5 },
  { x: 3.6, y: 5.9, z: -24.9, w: 2.2, h: 26, rot: 0.25 },
  { x: 40, y: 18, z: -58, w: 6, h: 60, rot: 0.3 },
  // tràn từ 天湖 xuống biển mây
  { x: -29.1, y: 14.02, z: 31, w: 2.4, h: 34, rot: Math.PI / 2 },
];

export const PLAYER_SPAWN: [number, number, number] = [-1, 0, 5.2];
export const MARKER_HEIGHT = 2.6;

function boxAround(x: number, z: number, w: number, d: number, rot: number, minY: number, maxY: number): Box {
  // Hộp quay được xấp xỉ bằng hộp bao (đủ cho va chạm cơ bản).
  const c = Math.abs(Math.cos(rot));
  const s = Math.abs(Math.sin(rot));
  const hw = (w * c + d * s) / 2;
  const hd = (w * s + d * c) / 2;
  return { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, minY, maxY };
}

/** Tạo thế giới va chạm; cổng của khu chưa mở khóa là vật cản. */
export function buildPhysics(lockedBridges: string[]): PhysicsWorld {
  const boxes: Box[] = [];
  const circles: Circle[] = [];
  for (const s of STALLS) boxes.push({ id: `stall-${s.id}`, minX: s.x - 1.35, maxX: s.x + 1.35, minZ: s.z - 0.4, maxZ: s.z + 0.4, minY: 0, maxY: 2.6 });
  // Sau quầy là chỗ của người bán: chặn lối vòng ra sau.
  for (const s of STALLS) boxes.push({ id: `back-${s.id}`, minX: s.x - 1.4, maxX: s.x + 1.4, minZ: s.z - 1.6, maxZ: s.z - 1.3, minY: 0, maxY: 2.6 });
  for (const h of HOUSES) {
    const isl = ISLANDS.find((i) => i.id === h.island)!;
    boxes.push({ id: h.id, ...boxAround(h.x, h.z, h.w + 0.3, h.d + 0.3, h.rot, isl.y, isl.y + h.h + 2) });
  }
  boxes.push({ id: 'pagoda', minX: PAGODA.x - 2.4, maxX: PAGODA.x + 2.4, minZ: PAGODA.z - 2.4, maxZ: PAGODA.z + 2.4, minY: PAGODA.y, maxY: PAGODA.y + 12 });
  circles.push({ id: 'giant-tree', x: GIANT_TREE.x, z: GIANT_TREE.z, r: GIANT_TREE.trunkR + 0.5, minY: 0, maxY: 20 });
  for (const t of ANCIENT_TREES) {
    const isl = ISLANDS.find((i) => i.id === t.island)!;
    circles.push({ id: t.id, x: t.x, z: t.z, r: t.trunkR + 0.55, minY: isl.y, maxY: isl.y + 20 });
  }
  {
    const e = ISLANDS.find((i) => i.id === 'E')!;
    circles.push({ id: 'forest-pond', x: FOREST_POND.x, z: FOREST_POND.z, r: FOREST_POND.r + 0.1, minY: e.y - 1, maxY: e.y + 0.4 });
    const f = ISLANDS.find((i) => i.id === 'F')!;
    for (const k of [-1, 0, 1]) circles.push({ id: 'forest-log', x: FOREST_LOG.x + Math.cos(FOREST_LOG.rot) * k * 1.1, z: FOREST_LOG.z - Math.sin(FOREST_LOG.rot) * k * 1.1, r: 0.45, minY: f.y, maxY: f.y + 0.75 });
    circles.push({ id: 'forest-cliff', x: FOREST_CLIFF.x, z: FOREST_CLIFF.z, r: FOREST_CLIFF.r, minY: e.y - 1, maxY: e.y + FOREST_CLIFF.h + 0.5 });
  }
  for (const [x, z, s] of SMALL_TREES) {
    const isl = ISLANDS.find((i) => Math.hypot(x - i.x, z - i.z) < i.r)!;
    circles.push({ x, z, r: 0.35 * s, minY: isl?.y ?? 0, maxY: (isl?.y ?? 0) + 5 });
  }
  for (const [x, z] of TABLES) circles.push({ x, z, r: 1.05, minY: 0, maxY: 0.8 });
  for (const b of BOOKSHELVES) circles.push({ id: `shelf-${b.skill}`, x: b.x, z: b.z, r: 0.45, minY: 3, maxY: 5.5 });
  circles.push({ id: 'anvil', x: ANVIL.x - 0.4, z: ANVIL.z + 0.15, r: 0.9, minY: 0, maxY: 1.2 });
  circles.push({ id: 'forest-sign', x: FOREST_SIGN.x, z: FOREST_SIGN.z, r: 0.2, minY: -1, maxY: 2.4 });
  for (const [x, z] of ARENA_PILLARS) circles.push({ id: 'arena-pillar', x, z, r: 0.4, minY: 6, maxY: 10 });
  circles.push({ id: 'arena-sign', x: ARENA_SIGN.x, z: ARENA_SIGN.z, r: 0.2, minY: 6, maxY: 8.4 });
  for (const x of VILLAGE_GATE_POSTS) circles.push({ id: 'village-gate', x, z: VILLAGE_GATE.z, r: 0.3, minY: 0, maxY: 4 });
  circles.push({ id: 'weapon-rack', x: TRAINING.rack.x, z: TRAINING.rack.z, r: 0.6, minY: 0, maxY: 2 });
  circles.push({ id: 'training-sign', x: TRAINING.sign.x, z: TRAINING.sign.z, r: 0.2, minY: 0, maxY: 2.4 });
  circles.push({ id: 'pharmacy-rack', x: PHARMACY.rack.x, z: PHARMACY.rack.z, r: 0.55, minY: 0, maxY: 1.8 });
  circles.push({ id: 'pharmacy-jars', x: PHARMACY.jars.x, z: PHARMACY.jars.z, r: 0.45, minY: 0, maxY: 1 });
  boxes.push({ id: 'pharmacy-cabinet', minX: PHARMACY.cabinet.x - 0.25, maxX: PHARMACY.cabinet.x + 0.25, minZ: PHARMACY.cabinet.z - 0.65, maxZ: PHARMACY.cabinet.z + 0.65, minY: 0, maxY: 1.8 });
  circles.push({ id: 'forge-bellows', x: FORGE.bellows.x, z: FORGE.bellows.z, r: 0.35, minY: 0, maxY: 0.8 });
  circles.push({ id: 'forge-barrel', x: FORGE.barrel.x, z: FORGE.barrel.z, r: 0.32, minY: 0, maxY: 1 });
  circles.push({ id: 'inn-flag', x: INN_FLAG.x, z: INN_FLAG.z, r: 0.12, minY: 0, maxY: 4 });
  for (const [x, z] of CHIEF_LIONS) circles.push({ id: 'stone-lion', x, z, r: 0.35, minY: -0.02, maxY: 1.4 });
  {
    const f = ISLANDS.find((i) => i.id === 'F')!;
    for (const [x, z] of CAVE_ROCKS) circles.push({ id: 'cave-rock', x, z, r: 0.6, minY: f.y - 1, maxY: f.y + 4 });
    const c = ISLANDS.find((i) => i.id === 'C')!;
    for (const [x, z] of RUINS.pillars) circles.push({ id: 'ruin-pillar', x, z, r: 0.35, minY: c.y, maxY: c.y + 3 });
    circles.push({ id: 'stele', x: RUINS.stele.x, z: RUINS.stele.z, r: 0.5, minY: c.y, maxY: c.y + 2.4 });
    const b = ISLANDS.find((i) => i.id === 'B')!;
    circles.push({ id: 'stone-lantern', x: STONE_LANTERN.x, z: STONE_LANTERN.z, r: 0.3, minY: b.y, maxY: b.y + 1.6 });
    for (const [id, x, z] of CHEST_SPOTS) {
      const isl = ISLANDS.find((i) => Math.hypot(x - i.x, z - i.z) < i.r)!;
      circles.push({ id: `chest-${id}`, x, z, r: 0.45, minY: isl.y, maxY: isl.y + 0.8 });
    }
  }
  {
    const g = ISLANDS.find((i) => i.id === 'G')!;
    circles.push({ id: 'nest', x: NEST.x, z: NEST.z, r: NEST.r, minY: g.y, maxY: g.y + 1.2 });
    for (const [x, z] of PERCHES) circles.push({ id: 'perch', x, z, r: 0.25, minY: g.y, maxY: g.y + 4 });
    for (const [x, z, s] of NEST_TREES) circles.push({ id: 'nest-tree', x, z, r: 0.4 * s, minY: g.y, maxY: g.y + 6 });
    circles.push({ id: 'nest-sign', x: NEST_SIGN.x, z: NEST_SIGN.z, r: 0.2, minY: g.y, maxY: g.y + 2.4 });
    const h = ISLANDS.find((i) => i.id === 'H')!;
    circles.push({ id: 'sky-lake', x: SKY_LAKE.x, z: SKY_LAKE.z, r: SKY_LAKE.r, minY: h.y - 1, maxY: h.y + 0.4 });
    const c = Math.cos(SKY_PAVILION.rot), sn = Math.sin(SKY_PAVILION.rot);
    for (const [dx, dz] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) circles.push({ id: 'pavilion', x: SKY_PAVILION.x + dx * c + dz * sn, z: SKY_PAVILION.z - dx * sn + dz * c, r: 0.2, minY: h.y, maxY: h.y + 3 });
    for (const [x, z] of SKY_LANTERNS) circles.push({ id: 'sky-lantern', x, z, r: 0.3, minY: h.y, maxY: h.y + 1.2 });
  }
  circles.push({ id: 'notice', x: NOTICE_BOARD.x, z: NOTICE_BOARD.z, r: 0.75, minY: 0, maxY: 2.4 });
  for (const x of LANTERN_POSTS) circles.push({ x, z: 3.6, r: 0.12, minY: 0, maxY: 3 });
  circles.push({ id: 'tricycle', x: 7.4, z: 4.6, r: 0.9, minY: 0, maxY: 1.2 });
  // Sông: chặn trừ đoạn cầu nhỏ.
  const fbMin = FOOTBRIDGE.x - FOOTBRIDGE.w / 2;
  const fbMax = FOOTBRIDGE.x + FOOTBRIDGE.w / 2;
  boxes.push({ id: 'river-w', minX: RIVER.minX, maxX: fbMin, minZ: RIVER.minZ, maxZ: RIVER.maxZ, minY: -1, maxY: 0.3 });
  boxes.push({ id: 'river-e', minX: fbMax, maxX: RIVER.maxX, minZ: RIVER.minZ, maxZ: RIVER.maxZ, minY: -1, maxY: 0.3 });
  // Cổng khóa: hộp chắn ngang đầu cầu.
  for (const b of BRIDGES) {
    if (!lockedBridges.includes(b.id)) continue;
    const dx = b.bx - b.ax;
    const dz = b.bz - b.az;
    const len = Math.hypot(dx, dz);
    const gx = b.ax + (dx / len) * 1.2;
    const gz = b.az + (dz / len) * 1.2;
    boxes.push({ id: `gate-${b.id}`, minX: gx - 1.5, maxX: gx + 1.5, minZ: gz - 1.5, maxZ: gz + 1.5, minY: -5, maxY: 10 });
  }
  return { islands: ISLANDS, bridges: BRIDGES, boxes, circles };
}

/** Vị trí cổng (đầu cầu trên đảo A) để vẽ và để hiện thông báo khi đến gần. */
export function gatePosition(b: Bridge): { x: number; z: number; rot: number } {
  const dx = b.bx - b.ax;
  const dz = b.bz - b.az;
  const len = Math.hypot(dx, dz);
  return { x: b.ax + (dx / len) * 1.2, z: b.az + (dz / len) * 1.2, rot: Math.atan2(dx, dz) };
}
