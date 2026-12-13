import { useLayoutEffect, useMemo, useRef } from 'react';
import { BufferGeometry, Color, ConeGeometry, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute, InstancedMesh, MeshStandardMaterial, Object3D, PlaneGeometry, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ANCIENT_TREES, BRIDGES, FOREST_CLIFF, FOREST_LOG, FOREST_POND, ISLANDS } from './layout';
import { rng } from './shared';
import { makeWaterMaterial } from './River';
import { Waterfall } from './Waterfalls';
import { physics } from '../physics/current';
import { pushOut } from '../physics/world';
import { GATHERS } from '../store/gameStore';

/**
 * Rừng phát sáng 发光森林 (đảo E) và rừng sâu 森林深处 (đảo F), Stage 2:
 * dương xỉ, cụm nấm tím (trang trí), ao có sen phát sáng, vách đá có thác,
 * đèn điểm xanh/tím. Đồ hái được (蓝色的蘑菇, 发光的花, 灵芝) vẽ ở Gatherables
 * và có hạt lấp lánh riêng để không lẫn với cây trang trí.
 */
const FOREST = ISLANDS.filter((i) => i.id === 'E' || i.id === 'F');
const SPOTS_XZ = GATHERS.flatMap((g) => g.spots);

/** Lối đi chính giữa hai đầu cầu: giữ trống cho người chơi. */
function onTrail(x: number, z: number) {
  return BRIDGES.filter((b) => b.id === 'AE' || b.id === 'EF').some((b) => {
    const dx = b.bx - b.ax; const dz = b.bz - b.az;
    const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (b.ax + dx * t), z - (b.az + dz * t)) < 1.6;
  }) || (x > -3.6 && x < 0.2 && z > 19 && z < 35) || (x > -5 && x < -2.4 && z > 39 && z < 44);
}

function forestScatter(count: number, seed: number, margin: number) {
  const rand = rng(seed);
  const out: [number, number, number, number][] = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 30) {
    const isl = FOREST[Math.floor(rand() * FOREST.length * 0.999)];
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * (isl.r - margin);
    const x = isl.x + Math.cos(a) * d;
    const z = isl.z + Math.sin(a) * d;
    if (onTrail(x, z)) continue;
    if (Math.hypot(x - FOREST_POND.x, z - FOREST_POND.z) < FOREST_POND.r + 0.5) continue;
    if (SPOTS_XZ.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 0.9)) continue;
    const p = pushOut(x, z, 0.25, isl.y, physics.world);
    if (Math.abs(p.x - x) > 1e-3 || Math.abs(p.z - z) > 1e-3) continue;
    out.push([x, isl.y, z, rand()]);
  }
  return out;
}

function colored(g: BufferGeometry, c: Color) {
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes)) if (k === 'uv') g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
}

/** Dương xỉ: 7 lá kép cong tỏa tròn, gộp thành một lưới instanced. */
function fernGeometry() {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const g = new PlaneGeometry(0.16, 0.9, 1, 4);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k) + 0.45; // 0..0.9
      const w = Math.sin((y / 0.9) * Math.PI) * 1.4 + 0.2;
      p.setXYZ(k, p.getX(k) * w, y * 0.75 - y * y * 0.35, y * 0.55);
    }
    g.rotateY((i / 7) * Math.PI * 2);
    parts.push(colored(g, new Color(i % 2 ? '#2f6b45' : '#3b7f50')));
  }
  const m = mergeGeometries(parts)!;
  m.computeVertexNormals();
  return m;
}

export function Ferns({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const { geo, mat } = useMemo(() => ({ geo: fernGeometry(), mat: new MeshStandardMaterial({ vertexColors: true, side: 2, roughness: 0.9 }) }), []);
  useLayoutEffect(() => {
    const pts = forestScatter(count, 41, 0.7);
    const o = new Object3D();
    const c = new Color();
    pts.forEach(([x, y, z, r], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, r * 6.28, 0);
      o.scale.setScalar(0.7 + r * 0.8);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
      ref.current!.setColorAt(i, c.setHSL(0.36 + r * 0.08, 0.45, 0.32 + r * 0.12));
    });
    ref.current!.count = pts.length;
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [count]);
  return <instancedMesh ref={ref} args={[geo, mat, count]} receiveShadow frustumCulled={false} />;
}

/** Cụm nấm tím trang trí (khác hẳn nấm lam hái được): thân trắng, mũ tím phát sáng nhẹ. */
export function PurpleMushrooms({ count }: { count: number }) {
  const stems = useRef<InstancedMesh>(null);
  const caps = useRef<InstancedMesh>(null);
  const { stemGeo, capGeo, stemMat, capMat } = useMemo(() => {
    const stemGeo = new CylinderGeometry(0.03, 0.045, 0.24, 6);
    stemGeo.translate(0, 0.12, 0);
    const capGeo = new SphereGeometry(0.13, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    capGeo.scale(1, 0.7, 1);
    capGeo.translate(0, 0.22, 0);
    return {
      stemGeo, capGeo,
      stemMat: new MeshStandardMaterial({ color: '#e6e0f0', roughness: 0.8 }),
      capMat: new MeshStandardMaterial({ color: '#8a4fd6', emissive: '#7a3cff', emissiveIntensity: 0.9, roughness: 0.5 }),
    };
  }, []);
  useLayoutEffect(() => {
    const pts = forestScatter(Math.ceil(count / 3), 57, 0.8);
    const o = new Object3D();
    let n = 0;
    for (const [x, y, z, r] of pts) {
      for (let k = 0; k < 3 && n < count; k++) {
        const a = r * 9 + k * 2.1;
        o.position.set(x + Math.cos(a) * 0.18 * k, y, z + Math.sin(a) * 0.18 * k);
        o.rotation.set((r - 0.5) * 0.2, a, 0);
        o.scale.setScalar(0.6 + ((r * 7 + k * 0.37) % 1) * 0.9);
        o.updateMatrix();
        stems.current!.setMatrixAt(n, o.matrix);
        caps.current!.setMatrixAt(n, o.matrix);
        n++;
      }
    }
    stems.current!.count = n;
    caps.current!.count = n;
    stems.current!.instanceMatrix.needsUpdate = true;
    caps.current!.instanceMatrix.needsUpdate = true;
  }, [count]);
  return (
    <group>
      <instancedMesh ref={stems} args={[stemGeo, stemMat, count]} frustumCulled={false} />
      <instancedMesh ref={caps} args={[capGeo, capMat, count]} frustumCulled={false} />
    </group>
  );
}

/** Đá có rêu, gộp thành một lưới (vách thác, bờ ao). */
export function rockPile(seed: number, items: { x: number; y: number; z: number; s: number; sy?: number }[]) {
  const rand = rng(seed);
  const rock = new Color('#6f6a5e');
  const moss = new Color('#476f3a');
  const parts = items.map((it) => {
    const g = new DodecahedronGeometry(1, 0);
    g.scale(it.s * (0.9 + rand() * 0.3), it.s * (it.sy ?? 0.7), it.s * (0.9 + rand() * 0.3));
    g.rotateY(rand() * 6.28);
    g.translate(it.x, it.y, it.z);
    const ng = g.toNonIndexed();
    ng.computeVertexNormals();
    const pos = ng.attributes.position;
    const nor = ng.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      c.copy(rock).offsetHSL(0, 0, (rand() - 0.5) * 0.05).lerp(moss, Math.max(0, nor.getY(i)) * 0.8);
      col.set([c.r, c.g, c.b], i * 3);
    }
    ng.setAttribute('color', new Float32BufferAttribute(col, 3));
    ng.deleteAttribute('uv');
    return ng;
  });
  return mergeGeometries(parts)!;
}

export const rockMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });

/** Ao nhỏ: mặt nước động, bờ đá rêu, lá sen và hoa sen phát sáng. */
function ForestPond({ y }: { y: number }) {
  const { x, z, r } = FOREST_POND;
  const water = useMemo(() => makeWaterMaterial([0.15, 0.1], '#0f3a4c', '#3aa9b8'), []);
  const rim = useMemo(() => {
    const n = 16;
    return rockPile(5, Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return { x: Math.cos(a) * (r + 0.15), y: 0.02, z: Math.sin(a) * (r + 0.15), s: 0.28 + (i % 3) * 0.06, sy: 0.55 };
    }));
  }, [r]);
  const pads = [[-0.6, 0.3, 0.32], [0.5, -0.5, 0.26], [0.2, 0.7, 0.22], [-0.3, -0.7, 0.24]];
  return (
    <group position={[x, y, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} material={water}>
        <circleGeometry args={[r + 0.05, 28]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.25, 0]}>
        <circleGeometry args={[r + 0.1, 20]} />
        <meshStandardMaterial color="#0b2a33" />
      </mesh>
      <mesh geometry={rim} material={rockMat} castShadow receiveShadow />
      {pads.map(([px, pz, s], i) => (
        <group key={i} position={[px, 0.06, pz]}>
          <mesh rotation={[-Math.PI / 2, 0, i]}>
            <circleGeometry args={[s, 12, 0.3, Math.PI * 2 - 0.6]} />
            <meshStandardMaterial color="#2f6e3f" side={2} />
          </mesh>
          {i % 2 === 0 && (
            <group position={[0.05, 0.02, 0.02]}>
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <mesh key={k} rotation={[0.6, (k / 6) * Math.PI * 2, 0]} position={[Math.sin((k / 6) * Math.PI * 2) * 0.04, 0.06, Math.cos((k / 6) * Math.PI * 2) * 0.04]}>
                  <coneGeometry args={[0.04, 0.14, 4]} />
                  <meshBasicMaterial color={[1.6, 1.1, 2.4]} toneMapped={false} />
                </mesh>
              ))}
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

/** Vách đá rêu có thác nhỏ đổ xuống ao. */
function CliffFall({ y }: { y: number }) {
  const { x, z, r, h } = FOREST_CLIFF;
  const rocks = useMemo(() => rockPile(9, [
    { x: 0, y: 0.5, z: 0, s: r, sy: 0.9 },
    { x: 0.3, y: 1.5, z: 0.25, s: r * 0.85, sy: 0.8 },
    { x: 0.1, y: 2.4, z: 0.1, s: r * 0.65, sy: 0.7 },
    { x: -0.7, y: 0.3, z: 0.6, s: 0.5 },
    { x: 0.8, y: 0.3, z: -0.7, s: 0.6 },
  ]), [r]);
  const dx = FOREST_POND.x - x;
  const dz = FOREST_POND.z - z;
  const rot = Math.atan2(dx, dz);
  const len = Math.hypot(dx, dz);
  const lip = 0.55;
  return (
    <group>
      <mesh geometry={rocks} material={rockMat} position={[x, y, z]} castShadow receiveShadow />
      {/* rêu phát sáng trên đỉnh vách */}
      {[[0.2, h - 0.05, 0.3], [-0.3, h - 0.25, -0.1], [0.5, h - 0.4, -0.4]].map(([a, b, c], i) => (
        <mesh key={i} position={[x + a, y + b, z + c]}>
          <sphereGeometry args={[0.1, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color={[0.5, 2.0, 2.4]} toneMapped={false} />
        </mesh>
      ))}
      <Waterfall x={x + (dx / len) * lip} y={y + h - 0.15} z={z + (dz / len) * lip} w={0.75} h={h - 0.1} rot={rot} small />
    </group>
  );
}

/** Rễ gỗ mục nằm ngang (trang trí, rừng sâu F) có nấm bám. */
function FallenLog({ x, y, z, rot }: { x: number; y: number; z: number; rot: number }) {
  const geo = useMemo(() => {
    const trunk = new CylinderGeometry(0.32, 0.38, 3.2, 9, 1, false);
    trunk.rotateZ(Math.PI / 2);
    const g = colored(trunk, new Color('#4d3a2c'));
    const mossTop = new CylinderGeometry(0.34, 0.4, 2.6, 9, 1, true, -0.9, 1.8);
    mossTop.rotateZ(Math.PI / 2);
    const stump = new ConeGeometry(0.4, 0.5, 7);
    stump.rotateZ(-Math.PI / 2);
    stump.translate(1.75, 0, 0);
    return mergeGeometries([g, colored(mossTop, new Color('#4f7f3d')), colored(stump, new Color('#3f3024'))])!;
  }, []);
  return (
    <group position={[x, y + 0.3, z]} rotation={[0, rot, 0]}>
      <mesh geometry={geo} material={rockMat} castShadow receiveShadow />
      {[-0.9, -0.3, 0.6].map((px, i) => (
        <mesh key={i} position={[px, 0.36, 0.08 * i]}>
          <sphereGeometry args={[0.07, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshBasicMaterial color={[0.6, 2.2, 2.6]} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Ánh sáng lạnh của rừng: đèn điểm xanh ngọc/tím ở các điểm nhấn (tắt ở mức thấp). */
function ForestLights() {
  const e = ISLANDS.find((i) => i.id === 'E')!;
  const [te, tf] = ANCIENT_TREES;
  const yf = ISLANDS.find((i) => i.id === 'F')!.y;
  return (
    <>
      <pointLight position={[FOREST_POND.x, e.y + 0.9, FOREST_POND.z]} color="#4fe3ff" intensity={4} distance={7} decay={2} />
      <pointLight position={[te.x + 1, e.y + 2.2, te.z]} color="#5cc8ff" intensity={5} distance={9} decay={2} />
      <pointLight position={[tf.x + 1.2, yf + 2.4, tf.z - 0.6]} color="#a070ff" intensity={6} distance={10} decay={2} />
    </>
  );
}

export function ForestFlora({ ferns, mushrooms, low }: { ferns: number; mushrooms: number; low: boolean }) {
  const e = ISLANDS.find((i) => i.id === 'E')!;
  const f = ISLANDS.find((i) => i.id === 'F')!;
  return (
    <group>
      <Ferns count={ferns} />
      <PurpleMushrooms count={mushrooms} />
      <ForestPond y={e.y} />
      <CliffFall y={e.y} />
      <FallenLog x={FOREST_LOG.x} y={f.y} z={FOREST_LOG.z} rot={FOREST_LOG.rot} />
      {!low && <ForestLights />}
    </group>
  );
}
