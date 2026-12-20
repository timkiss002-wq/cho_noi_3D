import { ISLANDS, MOTHER_TREE } from './layout';
import { ARCHES } from './Skyland';
import { useMemo } from 'react';
import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './shared';

/**
 * Cột đá vôi kiểu núi Trương Gia Giới (cảnh quan có thật ở Trung Quốc): thân cao, vách sọc dọc,
 * đỉnh phủ cây xanh. Mỗi vòng xa được gộp thành một khối hình học (một lần vẽ).
 */
const ROCK_LIGHT = new Color('#a39a86');
const ROCK_DARK = new Color('#5e5a4c');
const MOSS = new Color('#55703f');
const CANOPY = [new Color('#3f6b35'), new Color('#4f7d3a'), new Color('#35582f')];

function paint(g: BufferGeometry, fn: (y: number, i: number) => Color) {
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const c = fn(pos.getY(i), i);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}

/** Một cột đá: thân trụ 7 cạnh, méo theo nhiễu, sọc dọc tối sáng, rêu gần đỉnh, cụm cây trên đỉnh. */
export function pillarGeometry(h: number, r: number, seed: number): BufferGeometry {
  const rand = rng(seed);
  const sides = 7;
  const g = new CylinderGeometry(r * (0.75 + rand() * 0.2), r, h, sides, 10, false);
  g.translate(0, h / 2, 0);
  const pos = g.attributes.position;
  const bulge = Array.from({ length: 11 }, () => 0.85 + rand() * 0.3);
  const shade = Array.from({ length: sides + 1 }, () => rand());
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ring = Math.round((y / h) * 10);
    pos.setX(i, pos.getX(i) * bulge[ring]);
    pos.setZ(i, pos.getZ(i) * bulge[ring]);
  }
  // Vách: sọc dọc theo cạnh, rêu xanh ở 25% trên cùng
  paint(g, (y, i) => {
    const side = i % (sides + 1);
    const base = ROCK_DARK.clone().lerp(ROCK_LIGHT, 0.35 + shade[side] * 0.6);
    const t = y / h;
    return t > 0.72 ? base.lerp(MOSS, Math.min(1, (t - 0.72) * 3.2)) : base;
  });
  const parts: BufferGeometry[] = [g.toNonIndexed()];
  // Cụm cây trên đỉnh
  const topR = r * 0.8;
  const n = 4 + Math.floor(rand() * 4);
  for (let k = 0; k < n; k++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * topR * 0.7;
    const s = topR * (0.35 + rand() * 0.35);
    const c = new IcosahedronGeometry(s, 0);
    c.scale(1, 0.75 + rand() * 0.6, 1);
    c.translate(Math.cos(a) * d, h + s * 0.45, Math.sin(a) * d);
    const col = CANOPY[Math.floor(rand() * CANOPY.length)];
    parts.push(paint(c.toNonIndexed(), () => col));
  }
  return mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }))!;
}

/** Đảo đá treo lơ lửng: mặt cỏ có cây, đáy đá nhọn chĩa xuống. */
function hangingGeometry(r: number, depth: number, seed: number): BufferGeometry {
  const rand = rng(seed);
  const g = new CylinderGeometry(r, r * 0.12, depth, 7, 6);
  g.translate(0, -depth / 2, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > -0.3) continue;
    const k = 0.8 + rand() * 0.4;
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  const shade = Array.from({ length: 8 }, () => rand());
  paint(g, (y, i) => {
    const base = ROCK_DARK.clone().lerp(ROCK_LIGHT, 0.3 + shade[i % 8] * 0.6);
    return y > -depth * 0.18 ? base.lerp(MOSS, 0.7) : base;
  });
  const parts: BufferGeometry[] = [g.toNonIndexed()];
  for (let k = 0; k < 5; k++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.6;
    const s = r * (0.25 + rand() * 0.3);
    const c = new IcosahedronGeometry(s, 0);
    c.scale(1, 0.8 + rand() * 0.5, 1);
    c.translate(Math.cos(a) * d, s * 0.4, Math.sin(a) * d);
    const col = CANOPY[Math.floor(rand() * CANOPY.length)];
    parts.push(paint(c.toNonIndexed(), () => col));
  }
  // Dây leo rủ xuống mép
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + rand();
    const len = depth * (0.25 + rand() * 0.35);
    const v = new CylinderGeometry(0.06 * r, 0.02 * r, len, 3, 1);
    v.translate(Math.cos(a) * r * 0.92, -len / 2, Math.sin(a) * r * 0.92);
    parts.push(paint(v.toNonIndexed(), () => MOSS));
  }
  return mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }))!;
}

// Cảnh xa không dùng fog chung (sẽ trắng xóa): tự pha màu về phía sương theo độ xa.
const material = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, fog: false });
const HAZE = new Color('#a9c6cc');
function haze(g: BufferGeometry, k: number) {
  const c = g.attributes.color;
  for (let i = 0; i < c.count; i++) {
    c.setXYZ(i, c.getX(i) + (HAZE.r - c.getX(i)) * k, c.getY(i) + (HAZE.g - c.getY(i)) * k, c.getZ(i) + (HAZE.b - c.getZ(i)) * k);
  }
  return g;
}

function place(g: BufferGeometry, x: number, y: number, z: number, rotY: number) {
  g.rotateY(rotY);
  g.translate(x, y, z);
  return g;
}

/** Đẩy một điểm trên tia góc a (tâm (0, −10)) ra xa cho tới khi cách mọi đảo ít nhất `gap` + bán kính đảo. */
export function clearRadius(a: number, d: number, gap: number): number {
  let dd = d;
  for (let k = 0; k < 40 && ISLANDS.some((i) => Math.hypot(Math.cos(a) * dd - i.x, Math.sin(a) * dd - 10 - i.z) < i.r + gap); k++) dd += 3;
  return dd;
}

/** Ba vòng cột đá quanh thế giới + đảo đá treo ở tầng trời, tạo chiều sâu nhiều lớp. */
export function KarstLandscape({ detail = 1 }: { detail?: number }) {
  const geos = useMemo(() => {
    const rand = rng(2024);
    const rings = [
      { d: 62, n: Math.round(16 * detail), h: [38, 70], r: [3.5, 7], k: 0.12 },
      { d: 100, n: Math.round(22 * detail), h: [55, 95], r: [5, 10], k: 0.35 },
      { d: 150, n: Math.round(26 * detail), h: [70, 120], r: [8, 15], k: 0.55 },
    ];
    const out: BufferGeometry[] = [];
    for (const ring of rings) {
      const parts: BufferGeometry[] = [];
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2 + rand() * 0.25;
        let d = ring.d * (0.88 + rand() * 0.28);
        const h = ring.h[0] + rand() * (ring.h[1] - ring.h[0]);
        const r = ring.r[0] + rand() * (ring.r[1] - ring.r[0]);
        // Không để cột đá đâm vào đảo chơi được (rừng sâu F ở xa tâm): đẩy cột ra xa hơn
        d = clearRadius(a, d, r * 1.5 + 6);
        // chừa chỗ cho cây cổ thụ Hồn Sương
        if (Math.hypot(Math.cos(a) * d - MOTHER_TREE.x, Math.sin(a) * d - 10 - MOTHER_TREE.z) < MOTHER_TREE.r + r + 18) continue;
        // chừa chỗ cho vòm đá
        if (ARCHES.some((A) => Math.hypot(Math.cos(a) * d - A.x, Math.sin(a) * d - 10 - A.z) < A.span * 0.6 + r + 4)) continue;
        // Chân cột chìm trong biển mây bên dưới các đảo
        parts.push(place(pillarGeometry(h, r, 100 + parts.length + ring.d), Math.cos(a) * d, -45 + rand() * 6, Math.sin(a) * d - 10, rand() * 6));
      }
      out.push(haze(mergeGeometries(parts)!, ring.k));
    }
    const hang: BufferGeometry[] = [];
    for (let i = 0; i < Math.round(9 * detail); i++) {
      const a = (i / 9) * Math.PI * 2 + 0.4 + rand() * 0.4;
      const d0 = 75 + rand() * 45;
      const r = 4 + rand() * 6;
      const d = clearRadius(a, d0, r * 2 + 6);
      if (Math.hypot(Math.cos(a) * d - MOTHER_TREE.x, Math.sin(a) * d - 10 - MOTHER_TREE.z) < MOTHER_TREE.r + r + 14) continue;
      hang.push(place(hangingGeometry(r, r * (2.4 + rand() * 1.5), 900 + i), Math.cos(a) * d, 18 + rand() * 26, Math.sin(a) * d - 10, rand() * 6));
    }
    out.push(haze(mergeGeometries(hang)!, 0.25));
    return out;
  }, [detail]);
  return (
    <group>
      {geos.map((g, i) => <mesh key={i} geometry={g} material={material} frustumCulled={false} />)}
    </group>
  );
}
