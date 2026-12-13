import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, ConeGeometry, DoubleSide, Euler, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { ISLANDS } from '../environments/layout';
import { dayU, rng } from '../environments/shared';

/**
 * Đàn chim bay lượn quanh các đảo (trang trí): thân + 2 cánh tam giác là 3 InstancedMesh,
 * cập nhật ma trận mỗi khung hình. Vài con "hạc" lớn lượn chậm ở xa. Ban đêm bay thấp về gần đảo, ít vỗ cánh.
 */
interface BirdDef { cx: number; cy: number; cz: number; r: number; speed: number; phase: number; bob: number; scale: number; flap: number; dir: 1 | -1 }

function wingGeometry() {
  // tam giác: gốc cánh ở x=0, đầu cánh ở x=1, mép sau vát
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0.18, 0, 0, -0.2, 1, 0, -0.32]), 3));
  g.setIndex([0, 1, 2]);
  g.computeVertexNormals();
  return g;
}

export function AmbientBirds({ count }: { count: number }) {
  const body = useRef<InstancedMesh>(null);
  const wl = useRef<InstancedMesh>(null);
  const wr = useRef<InstancedMesh>(null);
  const defs = useMemo<BirdDef[]>(() => {
    const rand = rng(909);
    const centers = ISLANDS.filter((i) => ['A', 'G', 'E', 'B', 'D', 'H'].includes(i.id));
    const out: BirdDef[] = [];
    for (let i = 0; i < count; i++) {
      const crane = i % 9 === 8;
      const c = centers[i % centers.length];
      out.push({
        cx: c.x + (rand() - 0.5) * 6, cy: c.y + (crane ? 16 : 7) + rand() * 9, cz: c.z + (rand() - 0.5) * 6,
        r: (crane ? 26 : 9) + rand() * 12, speed: (crane ? 0.06 : 0.16) + rand() * 0.1, phase: rand() * Math.PI * 2,
        bob: 0.6 + rand() * 1.4, scale: crane ? 1.6 : 0.32 + rand() * 0.12, flap: crane ? 2.2 : 9 + rand() * 4, dir: rand() > 0.5 ? 1 : -1,
      });
    }
    return out;
  }, [count]);
  const geos = useMemo(() => {
    const b = new ConeGeometry(0.12, 0.7, 5);
    b.rotateX(Math.PI / 2); // mũi về +z
    return { body: b, wing: wingGeometry() };
  }, []);
  const mats = useMemo(() => ({
    body: new MeshStandardMaterial({ color: '#f1efe8', roughness: 0.8, flatShading: true }),
    wing: new MeshStandardMaterial({ color: '#e9ece6', roughness: 0.85, side: DoubleSide, flatShading: true }),
  }), []);
  const tmp = useMemo(() => ({ m: new Matrix4(), w: new Matrix4(), q: new Quaternion(), e: new Euler(0, 0, 0, 'YXZ'), p: new Vector3(), s: new Vector3(), we: new Euler(), wq: new Quaternion(), wp: new Vector3(), one: new Vector3(1, 1, 1) }), []);

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const night = 1 - dayU.value;
    if (!body.current || !wl.current || !wr.current) return;
    for (let i = 0; i < defs.length; i++) {
      const d = defs[i];
      const a = d.phase + t * d.speed * d.dir;
      const r = d.r * (1 + Math.sin(t * 0.13 + d.phase) * 0.18) * (1 - night * 0.35);
      tmp.p.set(d.cx + Math.cos(a) * r, d.cy + Math.sin(t * 0.5 + d.phase) * d.bob - night * 3, d.cz + Math.sin(a) * r);
      // hướng bay = tiếp tuyến vòng tròn
      const heading = Math.atan2(-Math.sin(a) * d.dir, Math.cos(a) * d.dir);
      tmp.e.set(Math.sin(t * 0.5 + d.phase) * 0.15, heading, -0.35 * d.dir);
      tmp.q.setFromEuler(tmp.e);
      tmp.s.setScalar(d.scale);
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      body.current.setMatrixAt(i, tmp.m);
      // vỗ cánh theo nhịp, thỉnh thoảng lượn (cánh dang ngang)
      const glide = Math.sin(t * 0.4 + d.phase * 3) > 0.3 ? 0.15 : 1;
      const flap = Math.sin(t * d.flap * (1 - night * 0.4) + d.phase) * 0.7 * glide;
      for (const [mesh, side] of [[wl.current, -1], [wr.current, 1]] as const) {
        tmp.we.set(0, 0, side * flap);
        tmp.wq.setFromEuler(tmp.we);
        tmp.wp.set(side * 0.06, 0.03, 0.05);
        tmp.one.set(side, 1, 1); // cánh trái = cánh phải lật gương
        tmp.w.compose(tmp.wp, tmp.wq, tmp.one);
        mesh.setMatrixAt(i, tmp.w.premultiply(tmp.m));
      }
    }
    body.current.instanceMatrix.needsUpdate = true;
    wl.current.instanceMatrix.needsUpdate = true;
    wr.current.instanceMatrix.needsUpdate = true;
  });

  if (count <= 0) return null;
  return (
    <group>
      <instancedMesh ref={body} args={[geos.body, mats.body, defs.length]} frustumCulled={false} />
      <instancedMesh ref={wl} args={[geos.wing, mats.wing, defs.length]} frustumCulled={false} />
      <instancedMesh ref={wr} args={[geos.wing, mats.wing, defs.length]} frustumCulled={false} />
    </group>
  );
}
