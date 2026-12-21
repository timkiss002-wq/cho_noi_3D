import { ARENA } from '../arena/arena';
import { cullInstances } from './instanceCull';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Color, DodecahedronGeometry, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BRIDGES, ISLANDS, TRAINING } from './layout';
import { dayU, envTime, rng, wind } from './shared';
import { physics } from '../physics/current';
import { pushOut } from '../physics/world';

/** Chọn điểm rải cỏ/cây trên đảo, tránh đường đi, nhà, sông. */
export function scatter(count: number, seed: number, avoidStreet: boolean) {
  const rand = rng(seed);
  const out: [number, number, number][] = [];
  const w = physics.world;
  let guard = 0;
  while (out.length < count && guard++ < count * 20) {
    const isl = ISLANDS[Math.floor(rand() * ISLANDS.length * 0.999)];
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * (isl.r - 0.6);
    const x = isl.x + Math.cos(a) * d;
    const z = isl.z + Math.sin(a) * d;
    if (avoidStreet && isl.id === 'A' && z > -0.2 && z < 7.2 && x > -12 && x < 9) continue;
    if (isl.id === 'A' && z > 7.9 && z < 10.5) continue; // sông
    if (isl.id === 'V' && Math.hypot(x - TRAINING.x, z - TRAINING.z) < TRAINING.r + 0.8) continue; // 练武场
    if (isl.id === 'D' && Math.hypot(x - ARENA.x, z - ARENA.z) < ARENA.r + 0.3) continue; // sàn đấu trường
    const p = pushOut(x, z, 0.2, isl.y, w);
    if (Math.abs(p.x - x) > 1e-3 || Math.abs(p.z - z) > 1e-3) continue;
    out.push([x, isl.y, z]);
  }
  return out;
}

/** Cỏ: lưới instanced, ngọn lay theo gió trong vertex shader (không tốn CPU). */
export function Grass({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const { geo, mat } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, 0, 0.45, 0, -0.04, 0, 0.03, 0.04, 0, -0.03, 0.02, 0.38, 0], 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0, 0.5, 1], 2));
    g.computeVertexNormals();
    const m = new ShaderMaterial({
      side: 2,
      uniforms: { uTime: envTime, uWind: wind, uDay: dayU, uBase: { value: new Color('#2e5a3c') }, uTip: { value: new Color('#9ccf7a') } },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uWind; varying float vH; varying vec3 vW;
        void main(){
          vH = uv.y;
          vec4 w = modelMatrix * instanceMatrix * vec4(position,1.0);
          float sway = (sin(uTime*1.8 + w.x*0.7 + w.z*0.5) * 0.12 + sin(uTime*3.1 + w.x*2.0)*0.03) * uWind;
          w.x += sway * uv.y * uv.y; w.z += sway*0.5 * uv.y * uv.y;
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uBase; uniform vec3 uTip; uniform float uDay; varying float vH; varying vec3 vW;
        void main(){ vec3 c = mix(uBase, uTip, vH); gl_FragColor = vec4(c*0.9*uDay, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    return { geo: g, mat: m };
  }, []);
  useLayoutEffect(() => {
    const pts = scatter(count, 11, true);
    const o = new Object3D();
    pts.forEach(([x, y, z], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, (i * 2.399) % 6.28, 0);
      o.scale.setScalar(0.7 + ((i * 7919) % 100) / 120);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current!.count = pts.length;
    ref.current!.instanceMatrix.needsUpdate = true;
    cullInstances(ref.current!, { far: 55 });
  }, [count]);
  return <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false} />;
}

/** Cây phát sáng xanh lam / tím: thân + củ sáng, nhịp sáng lệch pha giữa hai nhóm (bloom bắt được). */
export function GlowingPlants({ count }: { count: number }) {
  const stems = useRef<InstancedMesh>(null);
  const bulbsA = useRef<InstancedMesh>(null);
  const bulbsB = useRef<InstancedMesh>(null);
  const matA = useMemo(() => new MeshBasicMaterial({ color: new Color(0.3, 1.3, 2.0), toneMapped: false }), []);
  const matB = useMemo(() => new MeshBasicMaterial({ color: new Color(1.4, 0.5, 2.0), toneMapped: false }), []);
  useLayoutEffect(() => {
    const pts = scatter(count, 23, true);
    const o = new Object3D();
    let a = 0;
    let b = 0;
    pts.forEach(([x, y, z], i) => {
      const h = 0.35 + ((i * 37) % 10) / 14;
      o.position.set(x, y + h / 2, z);
      o.rotation.set(((i % 5) - 2) * 0.08, 0, ((i % 3) - 1) * 0.1);
      o.scale.set(1, h, 1);
      o.updateMatrix();
      stems.current!.setMatrixAt(i, o.matrix);
      o.position.set(x, y + h, z);
      o.scale.setScalar(0.6 + ((i * 13) % 10) / 18);
      o.updateMatrix();
      if (i % 2) bulbsA.current!.setMatrixAt(a++, o.matrix);
      else bulbsB.current!.setMatrixAt(b++, o.matrix);
    });
    stems.current!.count = pts.length;
    bulbsA.current!.count = a;
    bulbsB.current!.count = b;
    for (const m of [stems, bulbsA, bulbsB]) { m.current!.instanceMatrix.needsUpdate = true; m.current!.frustumCulled = false; cullInstances(m.current!, { far: 75 }); }
  }, [count]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const ka = 0.75 + 0.25 * Math.sin(t * 1.4);
    const kb = 0.75 + 0.25 * Math.sin(t * 1.1 + 2);
    matA.color.setRGB(0.3 * ka, 1.3 * ka, 2.0 * ka);
    matB.color.setRGB(1.4 * kb, 0.5 * kb, 2.0 * kb);
  });
  return (
    <group>
      <instancedMesh ref={stems} args={[undefined, undefined, count]} castShadow={false}>
        <cylinderGeometry args={[0.015, 0.03, 1, 4]} />
        <meshStandardMaterial color="#2c5a58" />
      </instancedMesh>
      <instancedMesh ref={bulbsA} args={[undefined, matA, count]}>
        <icosahedronGeometry args={[0.07, 0]} />
      </instancedMesh>
      <instancedMesh ref={bulbsB} args={[undefined, matB, count]}>
        <icosahedronGeometry args={[0.07, 0]} />
      </instancedMesh>
    </group>
  );
}

/** Bụi cây tròn nhiều khối, màu lá thay đổi theo từng bụi (instanced, một lần vẽ). */
export function Bushes({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const { geo, mat } = useMemo(() => {
    const rand = rng(5);
    const parts = Array.from({ length: 4 }, (_, i) => {
      const g = new IcosahedronGeometry(0.42 - i * 0.05, 0);
      g.translate((rand() - 0.5) * 0.5, 0.3 + rand() * 0.2, (rand() - 0.5) * 0.5);
      return g;
    });
    const merged = mergeGeometries(parts.map((p) => p.toNonIndexed()))!;
    return { geo: merged, mat: new MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 0.9 }) };
  }, []);
  useLayoutEffect(() => {
    // rừng E/F dùng dương xỉ thay bụi tròn: bỏ 2/3 bụi ở đó
    const pts = scatter(count, 23, true).filter(([x, , z], i) => i % 3 === 0 || !ISLANDS.some((is) => (is.id === 'E' || is.id === 'F') && Math.hypot(x - is.x, z - is.z) < is.r));
    const o = new Object3D();
    const c = new Color();
    const greens = ['#3f6f3a', '#4d7f3f', '#5b8a43', '#36603a', '#6b8f45'];
    pts.forEach(([x, y, z], i) => {
      o.position.set(x, y - 0.05, z);
      o.rotation.set(0, i * 1.7, 0);
      const s = 0.7 + ((i * 7919) % 100) / 110;
      o.scale.set(s, s * (0.75 + ((i * 31) % 10) / 25), s);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
      ref.current!.setColorAt(i, c.set(greens[i % greens.length]));
    });
    ref.current!.count = pts.length;
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
    cullInstances(ref.current!, { far: 90 });
  }, [count]);
  return <instancedMesh ref={ref} args={[geo, mat, count]} castShadow receiveShadow frustumCulled={false} />;
}

/** Đá phủ rêu ven mép đảo: mặt trên xanh rêu, thân xám (màu đỉnh tô sẵn trong hình học). */
export function MossRocks({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const { geo, mat } = useMemo(() => {
    const g = new DodecahedronGeometry(0.5, 0).toNonIndexed();
    g.scale(1.2, 0.7, 1);
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    const moss = new Color('#5b7a3e'); const rock = new Color('#8a8475');
    for (let i = 0; i < pos.count; i++) {
      const cc = pos.getY(i) > 0.18 ? moss : rock;
      col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    }
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return { geo: g, mat: new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }) };
  }, []);
  useLayoutEffect(() => {
    const rand = rng(91);
    const o = new Object3D();
    let n = 0;
    for (let i = 0; i < count * 4 && n < count; i++) {
      const isl = ISLANDS[Math.floor(rand() * ISLANDS.length * 0.999)];
      const a = rand() * Math.PI * 2;
      const d = isl.r - 0.4 - rand() * 1.6; // gần mép đảo
      const x = isl.x + Math.cos(a) * d; const z = isl.z + Math.sin(a) * d;
      const p = pushOut(x, z, 0.6, isl.y, physics.world);
      if (Math.abs(p.x - x) > 1e-3 || Math.abs(p.z - z) > 1e-3) continue;
      if (onBridgeLine(x, z)) continue;
      o.position.set(x, isl.y - 0.1, z);
      o.rotation.set(rand() * 0.3, rand() * 6, rand() * 0.3);
      o.scale.setScalar(0.5 + rand() * 0.9);
      o.updateMatrix();
      ref.current!.setMatrixAt(n++, o.matrix);
    }
    ref.current!.count = n;
    ref.current!.instanceMatrix.needsUpdate = true;
    cullInstances(ref.current!, { far: 110 });
  }, [count]);
  return <instancedMesh ref={ref} args={[geo, mat, count]} castShadow receiveShadow frustumCulled={false} />;
}

/** Điểm nằm trên lối lên cầu (không đặt đá chắn đường). */
function onBridgeLine(x: number, z: number) {
  return BRIDGES.some((b) => {
    const dx = b.bx - b.ax; const dz = b.bz - b.az;
    const t = Math.max(0, Math.min(1, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - (b.ax + dx * t), z - (b.az + dz * t)) < 2.2 || Math.hypot(x - b.ax, z - b.az) < 3 || Math.hypot(x - b.bx, z - b.bz) < 3;
  });
}
