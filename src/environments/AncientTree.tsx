import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from './shared';

/**
 * Cây cổ thụ dựng thủ tục: thân xoắn có khía, rễ bạnh uốn cong xuống đất, cành lớn,
 * tán nhiều cụm xanh ngọc và đốm/dây leo phát sáng. Gộp thành 3 lưới (vỏ, tán, phần sáng)
 * để mỗi cây chỉ tốn 3 lần vẽ.
 */
export interface AncientTreeParams { trunkR: number; height: number; seed: number; glow: number }

const BARK_DARK = new Color('#3e2f27');
const BARK_LIGHT = new Color('#6b5444');
const MOSS = new Color('#4f7a3c');
const LEAVES = ['#24584f', '#2e6a58', '#1f4d55', '#3a7356'].map((c) => new Color(c));
const LEAVES_GLOW = ['#1f5a63', '#2a5f6e', '#244f66', '#2f6a5c'].map((c) => new Color(c));

/** Ống thuôn theo đường cong: bán kính đi từ r0 (gốc) đến r1 (ngọn). */
function taperedTube(points: Vector3[], r0: number, r1: number, radial = 7, seg = 10) {
  const curve = new CatmullRomCurve3(points);
  const g = new TubeGeometry(curve, seg, 1, radial, false);
  const pos = g.attributes.position;
  const c = new Vector3();
  const v = new Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    curve.getPointAt(t, c);
    const r = r0 + (r1 - r0) * Math.pow(t, 0.8);
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** Tô màu đỉnh: vỏ tối có vằn, rêu xanh ở phần thấp / mặt trên. */
function paintBark(g: BufferGeometry, rand: () => number, mossBelow: number) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const stripe = 0.5 + 0.5 * Math.sin(pos.getX(i) * 9 + pos.getZ(i) * 7 + y * 2.3);
    c.copy(BARK_DARK).lerp(BARK_LIGHT, stripe * 0.6 + rand() * 0.15);
    const moss = Math.max(0, Math.min(1, (mossBelow - y) / mossBelow)) * 0.7 + Math.max(0, nor.getY(i)) * 0.35;
    c.lerp(MOSS, Math.min(0.85, moss));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return g;
}

function paintSolid(g: BufferGeometry, color: Color) {
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  if (g.index) return g.toNonIndexed();
  return g;
}

export function buildAncientTree({ trunkR, height, seed, glow }: AncientTreeParams) {
  const rand = rng(seed);
  const bark: BufferGeometry[] = [];
  const leaves: BufferGeometry[] = [];
  const lights: BufferGeometry[] = [];
  const lean = (rand() - 0.5) * 0.6;
  // Thân: hơi nghiêng, xoắn, có khía (biến dạng theo góc quanh trục)
  const trunkPts = [0, 0.25, 0.5, 0.75, 1].map((t) => new Vector3(Math.sin(t * 2.4 + seed) * 0.35 * t + lean * t, t * height * 0.78, Math.cos(t * 2.1 + seed) * 0.3 * t));
  const trunk = taperedTube(trunkPts, trunkR * 1.25, trunkR * 0.55, 14, 16);
  {
    const p = trunk.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const base = 1 + Math.max(0, 1.4 - y) * 0.35; // chân thân bè ra
      const t = Math.max(0, Math.min(1, y / (height * 0.78)));
      const cx = Math.sin(t * 2.4 + seed) * 0.35 * t + lean * t;
      const cz = Math.cos(t * 2.1 + seed) * 0.3 * t;
      const a = Math.atan2(z - cz, x - cx);
      const k = base * (1 + 0.12 * Math.sin(a * 6 + y * 0.6)); // khía dọc thân
      p.setXYZ(i, cx + (x - cx) * k, y, cz + (z - cz) * k);
    }
    trunk.computeVertexNormals();
  }
  bark.push(paintBark(trunk, rand, 2.5));
  // Rễ bạnh: từ thân cong ra rồi cắm xuống đất
  const nRoots = 7 + Math.floor(rand() * 3);
  for (let i = 0; i < nRoots; i++) {
    const a = (i / nRoots) * Math.PI * 2 + rand() * 0.4;
    const reach = trunkR * (2.2 + rand() * 1.6);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts = [
      new Vector3(ca * trunkR * 0.5, 1.4 + rand() * 0.6, sa * trunkR * 0.5),
      new Vector3(ca * trunkR * 1.2, 0.7, sa * trunkR * 1.2),
      new Vector3(ca * reach * 0.7, 0.18, sa * reach * 0.7),
      new Vector3(ca * reach, -0.15, sa * reach),
    ];
    bark.push(paintBark(taperedTube(pts, trunkR * 0.42, 0.06, 6, 8), rand, 3));
  }
  // Cành chính: tỏa ra từ 60–85% chiều cao
  const top = trunkPts[4];
  const crowns: Vector3[] = [];
  const nBranches = 5 + Math.floor(rand() * 2);
  for (let i = 0; i < nBranches; i++) {
    const a = (i / nBranches) * Math.PI * 2 + rand() * 0.5;
    const y0 = height * (0.5 + rand() * 0.25);
    const len = height * (0.35 + rand() * 0.2);
    const s = new Vector3(top.x * (y0 / (height * 0.78)), y0, top.z * (y0 / (height * 0.78)));
    const end = new Vector3(s.x + Math.cos(a) * len, y0 + len * (0.45 + rand() * 0.3), s.z + Math.sin(a) * len);
    const mid = s.clone().lerp(end, 0.5).add(new Vector3(0, -0.4, 0));
    bark.push(paintBark(taperedTube([s, mid, end], trunkR * 0.38, 0.1, 6, 8), rand, 0));
    crowns.push(end);
  }
  crowns.push(top.clone().add(new Vector3(0, 0.8, 0)));
  // Tán: nhiều cụm tròn dẹt quanh đầu cành
  const palette = glow > 0.5 ? LEAVES_GLOW : LEAVES;
  for (const c of crowns) {
    const n = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < n; k++) {
      const s = 1.4 + rand() * 1.5;
      const g = new IcosahedronGeometry(1, 1);
      g.scale(s, s * (0.55 + rand() * 0.2), s);
      g.translate(c.x + (rand() - 0.5) * 2.4, c.y + (rand() - 0.3) * 1.2, c.z + (rand() - 0.5) * 2.4);
      const col = palette[Math.floor(rand() * palette.length)].clone().offsetHSL(0, 0, (rand() - 0.5) * 0.06);
      leaves.push(paintSolid(g, col));
      // đốm sáng dưới tán
      if (glow > 0) {
        const nd = Math.round((2 + rand() * 3) * glow);
        for (let d = 0; d < nd; d++) {
          const dg = new SphereGeometry(0.06 + rand() * 0.06, 5, 4);
          const a = rand() * Math.PI * 2;
          dg.translate(c.x + Math.cos(a) * s * 0.8, c.y - s * 0.35 + (rand() - 0.5) * 0.3, c.z + Math.sin(a) * s * 0.8);
          lights.push(paintSolid(dg, new Color(rand() < 0.7 ? '#7ff3ff' : '#c8a2ff')));
        }
      }
    }
  }
  // Dây leo rủ xuống, đầu dây phát sáng
  const nVines = Math.round(10 + 14 * glow);
  for (let i = 0; i < nVines; i++) {
    const c = crowns[Math.floor(rand() * crowns.length)];
    const a = rand() * Math.PI * 2;
    const d = 0.6 + rand() * 1.8;
    const x = c.x + Math.cos(a) * d;
    const z = c.z + Math.sin(a) * d;
    const y0 = c.y - 0.6;
    const l = 1.6 + rand() * 3.2;
    const vine = taperedTube([new Vector3(x, y0, z), new Vector3(x + 0.1, y0 - l * 0.5, z + 0.08), new Vector3(x - 0.05, y0 - l, z)], 0.035, 0.015, 3, 4);
    leaves.push(paintSolid(vine, new Color('#2d5f4e')));
    if (glow > 0) {
      const tip = new SphereGeometry(0.07, 6, 4);
      tip.translate(x - 0.05, y0 - l - 0.04, z);
      lights.push(paintSolid(tip, new Color(i % 3 ? '#86f5ff' : '#b99bff')));
    }
  }
  // Nấm/rêu phát sáng bám chân rễ
  if (glow > 0) {
    for (let i = 0; i < Math.round(8 * glow); i++) {
      const a = rand() * Math.PI * 2;
      const r = trunkR * (1.1 + rand() * 0.8);
      const g = new SphereGeometry(0.09 + rand() * 0.05, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2);
      g.scale(1, 0.5, 1);
      g.translate(Math.cos(a) * r, 0.25 + rand() * 0.6, Math.sin(a) * r);
      lights.push(paintSolid(g, new Color('#6fe9ff')));
    }
  }
  const strip = (gs: BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => {
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') g.deleteAttribute(k);
    return g;
  }));
  return { bark: strip(bark), leaves: strip(leaves), lights: lights.length ? strip(lights) : null, crownY: top.y };
}

const barkMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
const leafMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
const glowMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
glowMat.color.setScalar(2.2);

export function AncientTree({ x, y, z, ...p }: AncientTreeParams & { x: number; y: number; z: number }) {
  const geo = useMemo(() => buildAncientTree(p), [p.trunkR, p.height, p.seed, p.glow]); // eslint-disable-line react-hooks/exhaustive-deps
  const crown = useRef<Group>(null);
  useFrame((s) => {
    if (!crown.current) return;
    const t = s.clock.elapsedTime + p.seed;
    crown.current.rotation.z = Math.sin(t * 0.35) * 0.008;
    crown.current.rotation.x = Math.cos(t * 0.27) * 0.007;
  });
  return (
    <group position={[x, y, z]}>
      <mesh geometry={geo.bark} material={barkMat} castShadow receiveShadow />
      <group ref={crown} userData={{ anim: true }}>
        <mesh geometry={geo.leaves} material={leafMat} castShadow />
        {geo.lights && <mesh geometry={geo.lights} material={glowMat} />}
      </group>
    </group>
  );
}
