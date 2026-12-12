/**
 * Va chạm cơ bản, không dùng engine vật lý: mặt đất là các đảo tròn và cầu (đoạn thẳng có độ dốc),
 * vật cản là hộp và hình tròn trên mặt phẳng XZ. Đủ nhẹ cho máy yếu và dễ kiểm thử.
 */
export interface Island { id: string; x: number; y: number; z: number; r: number }
export interface Bridge { id: string; ax: number; ay: number; az: number; bx: number; by: number; bz: number; w: number }
export interface Box { minX: number; maxX: number; minZ: number; maxZ: number; minY: number; maxY: number; id?: string }
export interface Circle { x: number; z: number; r: number; minY: number; maxY: number; id?: string }

export interface PhysicsWorld {
  islands: Island[];
  bridges: Bridge[];
  boxes: Box[];
  circles: Circle[];
}

/** Lề an toàn ở mép đảo để không đứng sát vực. */
const EDGE = 0.4;

/** Độ cao mặt đất tại (x, z), hoặc null nếu là vực. */
export function groundHeight(x: number, z: number, w: Pick<PhysicsWorld, 'islands' | 'bridges'>): number | null {
  let best: number | null = null;
  for (const i of w.islands) {
    if (Math.hypot(x - i.x, z - i.z) <= i.r - EDGE) best = best === null ? i.y : Math.max(best, i.y);
  }
  for (const b of w.bridges) {
    const dx = b.bx - b.ax;
    const dz = b.bz - b.az;
    const len2 = dx * dx + dz * dz;
    const t = ((x - b.ax) * dx + (z - b.az) * dz) / len2;
    if (t < 0 || t > 1) continue;
    const px = b.ax + dx * t;
    const pz = b.az + dz * t;
    if (Math.hypot(x - px, z - pz) <= b.w / 2) {
      const y = b.ay + (b.by - b.ay) * t;
      best = best === null ? y : Math.max(best, y);
    }
  }
  return best;
}

function active(minY: number, maxY: number, feetY: number) {
  return feetY < maxY - 0.05 && feetY + 1.6 > minY;
}

/** Đẩy hình tròn (x, z, r) ra khỏi các vật cản. */
export function pushOut(x: number, z: number, r: number, feetY: number, w: Pick<PhysicsWorld, 'boxes' | 'circles'>) {
  for (let pass = 0; pass < 2; pass++) {
    for (const b of w.boxes) {
      if (!active(b.minY, b.maxY, feetY)) continue;
      const cx = Math.max(b.minX, Math.min(x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - cx;
      const dz = z - cz;
      const d = Math.hypot(dx, dz);
      if (d > 0 && d < r) {
        x = cx + (dx / d) * r;
        z = cz + (dz / d) * r;
      } else if (d === 0) {
        // Tâm nằm trong hộp: đẩy ra theo trục lún ít nhất.
        const pen = [
          [x - b.minX + r, -1, 0], [b.maxX - x + r, 1, 0], [z - b.minZ + r, 0, -1], [b.maxZ - z + r, 0, 1],
        ].sort((p, q) => p[0] - q[0])[0];
        x += pen[1] * pen[0];
        z += pen[2] * pen[0];
      }
    }
    for (const c of w.circles) {
      if (!active(c.minY, c.maxY, feetY)) continue;
      const dx = x - c.x;
      const dz = z - c.z;
      const d = Math.hypot(dx, dz);
      const min = r + c.r;
      if (d < min) {
        const nx = d > 1e-6 ? dx / d : 1;
        const nz = d > 1e-6 ? dz / d : 0;
        x = c.x + nx * min;
        z = c.z + nz * min;
      }
    }
  }
  return { x, z };
}

/**
 * Di chuyển từ prev tới next: tránh vật cản, không bước ra vực.
 * Nếu bước chéo ra vực thì thử trượt theo từng trục.
 */
export function resolveMove(
  prev: { x: number; z: number },
  next: { x: number; z: number },
  feetY: number,
  r: number,
  w: PhysicsWorld,
): { x: number; z: number } {
  const tries = [next, { x: next.x, z: prev.z }, { x: prev.x, z: next.z }];
  for (const t of tries) {
    const p = pushOut(t.x, t.z, r, feetY, w);
    if (groundHeight(p.x, p.z, w) !== null) return p;
  }
  return prev;
}

/** Đoạn thẳng origin→end cắt hộp 3D ở tỉ lệ t nhỏ nhất (0..1), không cắt thì trả 1. Dùng cho camera. */
export function segmentHit(
  o: [number, number, number],
  e: [number, number, number],
  boxes: Box[],
): number {
  let best = 1;
  const d = [e[0] - o[0], e[1] - o[1], e[2] - o[2]];
  for (const b of boxes) {
    const min = [b.minX, b.minY, b.minZ];
    const max = [b.maxX, b.maxY, b.maxZ];
    let t0 = 0;
    let t1 = 1;
    let hit = true;
    for (let a = 0; a < 3; a++) {
      if (Math.abs(d[a]) < 1e-9) {
        if (o[a] < min[a] || o[a] > max[a]) { hit = false; break; }
      } else {
        let ta = (min[a] - o[a]) / d[a];
        let tb = (max[a] - o[a]) / d[a];
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) { hit = false; break; }
      }
    }
    if (hit && t0 > 0 && t0 < best) best = t0;
  }
  return best;
}
