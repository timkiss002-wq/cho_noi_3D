import type { Box, Bridge, Circle, Island, PhysicsWorld } from '../physics/world';
import { EXPANDED, shiftXZ, toNewEdge } from './expand';

/** Dời đối tượng {x, z} / cặp [x, z] của bố cục cũ sang đảo mới (xem expand.ts). */
function sp<T extends { x: number; z: number }>(o: T): T { const [x, z] = shiftXZ(o.x, o.z); return { ...o, x, z }; }
function sa<T extends number[]>(a: T): T { const [x, z] = shiftXZ(a[0], a[1]); const c = [...a] as T; c[0] = x; c[1] = z; return c; }

/**
 * Bố cục của làng nổi: một nguồn dữ liệu duy nhất cho cả hình vẽ lẫn va chạm.
 * Đơn vị: mét. Trục -Z là hướng bắc (phía cây cổ thụ), +Z là phía sông.
 */
const BASE_ISLANDS: (Island & { depth: number; grass: string })[] = [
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
  // 农场: đảo nông trại phía tây nam xóm V (2026-12-18), cầu VK; tọa độ đã là bố cục mới
  { id: 'K', x: -38, y: 0.3, z: 24, r: 13, depth: 13, grass: '#6a9a4e' },
];
/** Đảo sau khi mở rộng: tâm/bán kính mới, khối đá treo sâu hơn theo tỉ lệ. */
export const ISLANDS: (Island & { depth: number; grass: string })[] = BASE_ISLANDS.map((i) => {
  const n = EXPANDED[i.id];
  return { ...i, x: n.x, z: n.z, r: n.r, depth: Math.round(i.depth * Math.sqrt(n.r / i.r) * 10) / 10 };
});
const isl = (id: string) => ISLANDS.find((i) => i.id === id)!;
/** Cầu thẳng giữa hai đảo, theo đường nối tâm, mỗi đầu ăn vào đảo 0,8 m. */
function bridge(id: string, from: string, to: string, w = 2.2): Bridge {
  const a = isl(from); const b = isl(to);
  const dx = b.x - a.x; const dz = b.z - a.z; const d = Math.hypot(dx, dz);
  const ux = dx / d; const uz = dz / d;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  return { id, ax: r2(a.x + ux * (a.r - 0.8)), ay: a.y, az: r2(a.z + uz * (a.r - 0.8)), bx: r2(b.x - ux * (b.r - 0.8)), by: b.y, bz: r2(b.z - uz * (b.r - 0.8)), w };
}

/** Cầu đá nối đảo A với các đảo khác (đầu a ở đảo A). */
export const BRIDGES: Bridge[] = [
  bridge('AB', 'A', 'B'),
  bridge('AC', 'A', 'C'),
  bridge('AD', 'A', 'D'),
  bridge('AE', 'A', 'E'),
  bridge('EF', 'E', 'F'),
  bridge('AG', 'A', 'G'),
  bridge('VK', 'V', 'K'),
];
/** Đầu cầu cũ trên đảo A (trước khi mở rộng): lối đất nối tiếp từ đây ra đầu cầu mới. */
export const OLD_BRIDGE_HEADS: Record<string, [number, number]> = { AB: [-11.6, -2.95], AC: [10.9, -5], AD: [0, -12], AE: [-1, 12.3], AG: [11.3, 5.4] };

export const STREET = { minX: -11.5, maxX: 8.5, minZ: 0.6, maxZ: 3.4 };

export interface StallDef { id: string; x: number; z: number; sign: string; kind: 'breakfast' | 'noodle' | 'tea' }
export const STALLS: StallDef[] = [
  { id: 'wang', x: -1, z: -0.9, sign: '王记早点', kind: 'breakfast' },
  { id: 'noodle', x: -6, z: -0.9, sign: '兰州拉面', kind: 'noodle' },
  { id: 'tea', x: 4, z: -0.9, sign: '云雾茶', kind: 'tea' },
];

export interface HouseDef { id: string; x: number; z: number; w: number; d: number; h: number; rot: number; wall: string; sign?: string; island: string; y: number }
export const HOUSES: HouseDef[] = ([
  { id: 'h1', x: -8.6, z: -6.2, w: 4.4, d: 3.4, h: 2.8, rot: 0, wall: '#e9dcc2', sign: '客栈', island: 'A', y: 0 },
  { id: 'h2', x: 5.6, z: -6.6, w: 4.2, d: 3.2, h: 2.6, rot: 0, wall: '#ead8b8', sign: '药店', island: 'A', y: 0 },
  { id: 'h3', x: 23, z: -12.5, w: 4, d: 3, h: 2.4, rot: -0.4, wall: '#e5d6bd', island: 'C', y: -2 },
  { id: 'h5', x: -18.2, z: 4.6, w: 4, d: 3, h: 2.6, rot: Math.PI / 2, wall: '#efe3c8', sign: '村长家', island: 'V', y: -0.02 },
  { id: 'h4', x: 25.5, z: -8.4, w: 3, d: 2.6, h: 2.2, rot: -0.9, wall: '#efe0c6', island: 'C', y: -2 },
] as HouseDef[]).map(sp).concat([
  // Nhà 刘大叔 ở nông trại (tọa độ mới, không dời)
  { id: 'h6', x: -44.5, z: 17.2, w: 4.2, d: 3.2, h: 2.6, rot: 0.35, wall: '#f0e2c4', sign: '农家', island: 'K', y: 0.3 },
]);

/** Tháp chùa trên đảo B. */
export const PAGODA = sp({ x: -26, y: 3, z: -8, size: 4.2, tiers: 4 });

export const GIANT_TREE = { x: -3.6, z: -8.4, trunkR: 1.25, height: 9 };

const BASE_TREES: [number, number, number][] = ([
  // x, z, scale
  [-11, -1.8, 1.1], [9.2, -2.5, 1], [10.2, 3.8, 0.9], [-10.5, 5.5, 1.2], [1.9, -10.6, 0.9], [8.6, -9.2, 1],
  [-25, -2, 1], [-30.2, -10.3, 1.1], [-21.5, -10.5, 0.9], [20, -9.5, 0.9], [26.5, -12.6, 1], [-5.2, -27.6, 1.1], [3.8, -27.6, 1],
  // Rừng đảo E
  [-8.5, 27.5, 1.3], [-1.5, 33.5, 1.4], [3.5, 31.4, 1.2], [5.2, 25.0, 1.1], [-5.5, 21.5, 1], [2.5, 21.5, 1],
  // Rừng sâu đảo F
  [-9, 44, 1.5], [-6.4, 52.0, 1.5], [1.5, 48.5, 1.3], [0.8, 42.5, 1.2], [-7.5, 40.5, 1.1],
] as [number, number, number][]).map(sa);

/** Cây ở phần đất mới mở rộng (vành ngoài mỗi đảo): sinh cố định theo hạt, tránh cầu và sông. */
function rimTrees(): [number, number, number][] {
  let seed = 4242;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const out: [number, number, number][] = [];
  const nearBridge = (x: number, z: number) => BRIDGES.some((b) => {
    const dx = b.bx - b.ax; const dz = b.bz - b.az;
    const t = Math.max(-0.6, Math.min(1, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (b.ax + dx * t), z - (b.az + dz * t)) < 3.2;
  }) || Object.entries(OLD_BRIDGE_HEADS).some(([id, [hx, hz]]) => {
    const b = BRIDGES.find((q) => q.id === id)!;
    const dx = b.ax - hx; const dz = b.az - hz;
    const t = Math.max(0, Math.min(1, ((x - hx) * dx + (z - hz) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (hx + dx * t), z - (hz + dz * t)) < 2.6;
  });
  for (const i of ISLANDS) {
    if (i.id === 'V') continue;
    const old = BASE_ISLANDS.find((b) => b.id === i.id)!;
    const n = Math.round((i.r * i.r - old.r * old.r) / 34);
    for (let k = 0, tries = 0; k < n && tries < n * 12; tries++) {
      const a = rand() * Math.PI * 2;
      const d = old.r + 1.2 + rand() * (i.r - old.r - 2.6);
      const x = i.x + Math.cos(a) * d; const z = i.z + Math.sin(a) * d;
      if (nearBridge(x, z)) continue;
      if (i.id === 'A' && z > 6.8 && z < 22 && x > -10) continue; // sông, cầu nhỏ, lối xuống rừng
      if (i.id === 'A' && Math.hypot(x + 15.5, z - 6.5) < 8.5) continue; // xóm tây
      if (i.id === 'H' && Math.hypot(x - (i.x + 9.5), z - (i.z + 1)) < 4) continue; // mép thác
      if (out.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 3)) continue;
      out.push([Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.round((0.9 + rand() * 0.5) * 100) / 100]);
      k++;
    }
  }
  return out;
}
export const SMALL_TREES: [number, number, number][] = [...BASE_TREES, ...rimTrees()];

/**
 * Cây cổ thụ phát sáng của rừng (Stage 2): rễ bạnh, tán xanh ngọc có đốm sáng, dây leo.
 * glow: 0 = cây làng (ít phát sáng), 1 = cây rừng.
 */
export const ANCIENT_TREES: { id: string; island: string; x: number; z: number; trunkR: number; height: number; seed: number; glow: number }[] = ([
  { id: 'ancient-e', island: 'E', x: -6.6, z: 30.4, trunkR: 0.95, height: 8.5, seed: 21, glow: 1 },
  { id: 'ancient-f', island: 'F', x: -8.2, z: 48.8, trunkR: 1.1, height: 10, seed: 33, glow: 1 },
]).map(sp);

/** Ao nhỏ trong rừng phát sáng và vách đá có thác chảy xuống ao. */
export const FOREST_POND = sp({ x: 3.0, z: 28.2, r: 1.6 });
export const FOREST_CLIFF = sp({ x: 5.3, z: 29.6, r: 1.25, h: 2.8 });
/** Khúc gỗ mục nằm ở rừng sâu F (trục gỗ theo hướng (cos rot, -sin rot)). */
export const FOREST_LOG = sp({ x: -0.4, z: 49.8, rot: 0.5, len: 3.2 });

/** Khu NPC (Stage 3): đồ của 药店, lò rèn, cờ quán trọ, sư tử đá trước 村长家. */
export const PHARMACY = { cabinet: { x: 8.05, z: -6.6 }, rack: { x: 8.5, z: -4.5 }, jars: { x: 3.2, z: -4.4 } };
export const FORGE = { bellows: { x: -11.3, z: -1.15 }, barrel: { x: -9.65, z: -1.55 } };
export const INN_FLAG = { x: -6.2, z: -4.3 };
export const CHIEF_LIONS: [number, number][] = [[-15.75, 3.55], [-15.75, 5.65]];

/** Khu bí mật (Stage 5): hang đá ở rừng sâu F, phế tích 古庙 ở 山谷 C, góc sau tháp ở B. Rương: data/treasures.json */
export const CAVE = sp({ x: -2.4, z: 51.4, r: 1.75 });
/** Góc (độ) các tảng đá vách hang; cửa hang quay về phía bắc (−z) */
export const CAVE_ROCKS: [number, number][] = [-20, 10, 40, 65, 90, 115, 140, 170, 200].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return [CAVE.x + Math.cos(a) * CAVE.r, CAVE.z + Math.sin(a) * CAVE.r];
});
export const RUINS = { pillars: ([[22.1, -16.1], [25.1, -15.7], [24.6, -17.0]] as [number, number][]).map(sa), stele: sp({ x: 21.8, z: -14.9, rot: 0.6 }), roof: sp({ x: 23.2, z: -14.9 }) };
export const STONE_LANTERN = sp({ x: -28.4, z: -12.0 });
export const CHEST_SPOTS: [string, number, number][] = ([['cave', -2.4, 52.2], ['ruins', 23.6, -16.3], ['pagoda', -27.0, -12.6], ['skylake', -42.6, 27.6]] as [string, number, number][]).map(([id, x, z]) => [id, ...shiftXZ(x, z)]);

/** 云巢 (đảo G): tổ chim lớn, cột đậu, biển tên. 天湖 (đảo H): hồ, đình nghỉ. */
export const NEST = sp({ x: 29.5, z: 15.0, r: 2.1 });
export const PERCHES: [number, number][] = ([[23.5, 18.5], [33.5, 9.5], [31.5, 20.0]] as [number, number][]).map(sa);
export const NEST_SIGN = sp({ x: 20.6, z: 10.6, rot: -2.1 });
export const NEST_TREES: [number, number, number][] = ([[24.5, 6.5, 1.2], [34.5, 14.5, 1.1], [22.0, 15.5, 1.0], [27.5, 21.0, 1.3]] as [number, number, number][]).map(sa);
export const SKY_LAKE = sp({ x: -37.0, z: 31.5, r: 3.6 });
export const SKY_PAVILION = sp({ x: -41.5, z: 25.2, rot: 0.6 });
export const SKY_LANTERNS: [number, number][] = ([[-33.5, 26.5], [-40.5, 34.5]] as [number, number][]).map(sa);

/** Bảng tin làng 公告栏 bên đường */
export const NOTICE_BOARD = { x: 7.6, z: 1.8, rot: -0.5 };

/** Giá sách kỹ năng quanh tháp 藏书阁 (đảo B): đọc tên sách để học miễn phí ở 书生 */
export const BOOKSHELVES: { x: number; z: number; rot: number; skill: string }[] = [100, 130, 160, 200, 230, 260].map((deg, i) => {
  const a = (deg * Math.PI) / 180;
  return { x: isl('B').x + Math.cos(a) * 4.6, z: isl('B').z + Math.sin(a) * 4.6, rot: Math.atan2(Math.cos(a), Math.sin(a)), skill: ['huoqiu', 'zhiliao', 'kuaipao', 'baohu', 'bingdong', 'leidian'][i] };
});

/** Đấu trường 竞技场 trên 天空之城 (đảo D): sàn tròn, 4 cột đèn, biển ở lối vào */
export const ARENA_CENTER = sp({ x: 0, z: -32 });
export const ARENA_PILLARS: [number, number][] = [45, 135, 225, 315].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return [ARENA_CENTER.x + Math.sin(a) * 5.1, ARENA_CENTER.z + Math.cos(a) * 5.1];
});
export const ARENA_SIGN = sp({ x: 2.1, z: -26.0, rot: 0 });

/** 练武场: sân đất nện với cọc gỗ (木桩, đánh được) và giá binh khí */
export const TRAINING = { x: -15.2, z: 10.2, r: 2.6, rack: { x: -12.6, z: 11.4, rot: -0.6 }, sign: { x: -12.4, z: 8.6, rot: Math.PI / 2 } };

/** Cổng chào 牌坊 新手村 ở đầu cầu nhỏ qua sông (lối vào làng từ phía rừng) */
export const VILLAGE_GATE = { x: -1, z: 7.25, rot: 0, width: 5.2 };
/** Hộp chỉ dành cho camera (người chơi đi qua được): biển và mái cổng làng che nhân vật khi camera ở sau cổng. */
export const CAMERA_OCCLUDERS: Box[] = [
  { minX: VILLAGE_GATE.x - VILLAGE_GATE.width / 2 - 0.6, maxX: VILLAGE_GATE.x + VILLAGE_GATE.width / 2 + 0.6, minZ: VILLAGE_GATE.z - 0.45, maxZ: VILLAGE_GATE.z + 0.45, minY: 1.85, maxY: 4.3 },
];
export const VILLAGE_GATE_POSTS: number[] = [-0.5, -1 / 6, 1 / 6, 0.5].map((k) => VILLAGE_GATE.x + k * VILLAGE_GATE.width);

/** Đe và lò của 铁匠 */
export const ANVIL = { x: -10.4, z: -2.2 };

/** Biển rừng ở đầu cầu đảo E */
export const FOREST_SIGN = sp({ x: 0.4, z: 20.6, rot: Math.PI });

export const LANTERN_POSTS = [-8.5, -3.5, 1.5, 6.5];
export const TABLES: [number, number][] = [[-6.5, 5.4], [-2.6, 5.4], [2.4, 5.4]];

/** Sông chảy theo trục X ở phía nam đảo A rồi đổ thành thác ở mép đông. */
export const RIVER = { minX: -8.2, maxX: 18.6, minZ: 8.3, maxZ: 10.1, y: 0.05 };
export const FOOTBRIDGE = { x: -1, minZ: 7.6, maxZ: 10.8, w: 1.8 };

export const WATERFALLS: { x: number; y: number; z: number; w: number; h: number; rot: number }[] = [
  { x: 18.85, y: 0.05, z: 9.2, w: 1.8, h: 28, rot: Math.PI / 2 },
  { ...edge(-30.6, -4.5), y: 2.9, w: 1.6, h: 22, rot: -Math.PI / 2 - 0.5 },
  { ...edge(3.6, -24.9), y: 5.9, w: 2.2, h: 26, rot: 0.25 },
  { x: 40, y: 18, z: -72, w: 6, h: 60, rot: 0.3 },
  // tràn từ 天湖 xuống biển mây
  { ...edge(-29.1, 31), y: 14.02, w: 2.4, h: 34, rot: Math.PI / 2 },
];
function edge(x: number, z: number) { const [nx, nz] = toNewEdge(x, z, 0.05); return { x: nx, z: nz }; }

/** Nông trại 农场 (đảo K): 6 ô ruộng 2×2 m, chuồng gà, bò, bù nhìn, đống rơm, biển. */
export const FARM_Y = 0.3;
export const FARM_PLOTS: { x: number; z: number }[] = [-41, -38.4, -35.8].flatMap((x) => [22.2, 24.8].map((z) => ({ x, z })));
export const FARM_FENCE = { minX: -42.6, maxX: -34.2, minZ: 20.6, maxZ: 26.4, gateX: -38.4 };
export const COOP = { x: -32.2, z: 28.6, rot: -0.6 };
export const CHICKEN_PEN = { x: -33.6, z: 30.6, r: 2.2 };
export const COW = { x: -43.2, z: 29.4, rot: 0.9 };
export const SCARECROW = { x: -38.4, z: 28.0 };
export const HAYSTACKS: [number, number, number][] = [[-47.5, 23.5, 1], [-46.6, 26.2, 0.8], [-30.4, 22.8, 0.7]];
export const FARM_SIGN = { x: -30.6, z: 19.4, rot: -2.2 };
export const WELL = { x: -33.4, z: 24.6 };
/** Chỗ câu cá: dọc bờ sông làng (trừ cầu nhỏ), quanh hồ rừng và hồ trên trời */
export const FISH_SIGN = { x: 9.5, z: 7.25, rot: 0 };

/** Cây cổ thụ Hồn Sương: mốc cảnh xa phía bắc, sau đấu trường (chỉ là cảnh, không va chạm). */
export const MOTHER_TREE = { x: 6, y: -6, z: -92, h: 72, r: 22 };

export const PLAYER_SPAWN: [number, number, number] = [-1, 0, 1.8];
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
  {
    // Nông trại: hàng rào quanh ruộng (chừa cổng phía nam), giếng, chuồng gà, bò, đống rơm, bù nhìn
    const y = FARM_Y; const f = FARM_FENCE;
    const fence = (id: string, minX: number, maxX: number, minZ: number, maxZ: number) => boxes.push({ id, minX, maxX, minZ, maxZ, minY: y, maxY: y + 1 });
    fence('fence-n', f.minX, f.maxX, f.minZ - 0.08, f.minZ + 0.08);
    fence('fence-w', f.minX - 0.08, f.minX + 0.08, f.minZ, f.maxZ);
    fence('fence-e', f.maxX - 0.08, f.maxX + 0.08, f.minZ, f.maxZ);
    fence('fence-s1', f.minX, f.gateX - 0.9, f.maxZ - 0.08, f.maxZ + 0.08);
    fence('fence-s2', f.gateX + 0.9, f.maxX, f.maxZ - 0.08, f.maxZ + 0.08);
    circles.push({ id: 'well', x: WELL.x, z: WELL.z, r: 0.75, minY: y, maxY: y + 1.2 });
    circles.push({ id: 'coop', x: COOP.x, z: COOP.z, r: 1.2, minY: y, maxY: y + 2.2 });
    circles.push({ id: 'cow', x: COW.x, z: COW.z, r: 1.0, minY: y, maxY: y + 1.6 });
    circles.push({ id: 'scarecrow', x: SCARECROW.x, z: SCARECROW.z, r: 0.25, minY: y, maxY: y + 2 });
    for (const [x, z, s] of HAYSTACKS) circles.push({ id: 'hay', x, z, r: 0.9 * s, minY: y, maxY: y + 1.4 * s });
    circles.push({ id: 'farm-sign', x: FARM_SIGN.x, z: FARM_SIGN.z, r: 0.2, minY: y, maxY: y + 2.4 });
    circles.push({ id: 'fish-sign', x: FISH_SIGN.x, z: FISH_SIGN.z, r: 0.15, minY: 0, maxY: 2.2 });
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
