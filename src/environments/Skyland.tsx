import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  IcosahedronGeometry, MeshStandardMaterial, ShaderMaterial, SphereGeometry, TubeGeometry, Vector3, type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLANDS, MOTHER_TREE } from './layout';
import { dayU, envTime, glowU, NOISE_GLSL, rng } from './shared';
import { BIO_COLORS, FOG, GlowStrands, type Strand } from './Bioluminescence';

/**
 * Tầng trời giữa (2026-12-18, đợt 3): những đảo đá bay lơ lửng quanh quần đảo chơi được, chậm rãi nhấp nhô.
 * Mỗi đảo có rừng trên đỉnh, rêu phát sáng, dây leo sáng rủ dài, một số có thác đổ xuống biển mây và
 * "cây ô" khổng lồ với tán dẹt có gân sáng. Không có va chạm (chỉ là cảnh), đặt xa đường đi bộ.
 */

export interface Islet { x: number; y: number; z: number; r: number; depth: number; seed: number; fall: boolean; tree: boolean; bob: number }

/** Sinh danh sách đảo bay: tránh các đảo chơi được, cao thấp nhiều tầng. */
export function makeIslets(count: number): Islet[] {
  const rand = rng(8128);
  const out: Islet[] = [];
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const a = rand() * Math.PI * 2;
    const d = 38 + rand() * 62;
    const x = Math.cos(a) * d - 4;
    const z = Math.sin(a) * d + 18;
    const r = out.length < 6 ? 6 + rand() * 5 : 2.5 + rand() * 4.5;
    const y = 7 + rand() * 34;
    if (ISLANDS.some((i) => Math.hypot(x - i.x, z - i.z) < i.r + r + 7 && Math.abs(y - i.y) < 22)) continue;
    if (Math.hypot(x - MOTHER_TREE.x, z - MOTHER_TREE.z) < MOTHER_TREE.r + r + 14) continue;
    if (ARCHES.some((A) => Math.hypot(x - A.x, z - A.z) < A.span * 0.6 + r)) continue;
    if (out.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + r + 4 && Math.abs(y - o.y) < 12)) continue;
    out.push({ x, y, z, r, depth: r * (1.7 + rand() * 1.3), seed: 300 + out.length * 7, fall: r > 4.5 || rand() < 0.3, tree: r > 5.2, bob: rand() * 6.28 });
  }
  return out;
}

function paint(g: BufferGeometry, fn: (x: number, y: number, z: number, i: number) => Color) {
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const c = fn(p.getX(i), p.getY(i), p.getZ(i), i);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

const ROCK_A = new Color('#3a4157');
const ROCK_B = new Color('#68707e');
const MOSS_A = new Color('#2f6a52');
const MOSS_B = new Color('#4d8a4c');
const LEAF = [new Color('#1f5a4a'), new Color('#2c6d4c'), new Color('#25506a'), new Color('#3b7a3f')];

/** Khối đá đảo: mặt trên gần phẳng có gờ, thân thuôn nhọn xuống dưới, vân đá sọc dọc, rêu trùm mép. */
function rockGeometry(r: number, depth: number, seed: number) {
  const rand = rng(seed);
  const g = new IcosahedronGeometry(1, 3).toNonIndexed();
  const p = g.attributes.position;
  const ph = [rand() * 6.28, rand() * 6.28, rand() * 6.28];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i); let y = p.getY(i); let z = p.getZ(i);
    const a = Math.atan2(z, x);
    const wob = 1 + 0.12 * Math.sin(a * 3 + ph[0]) + 0.07 * Math.sin(a * 7 + ph[1]);
    if (y > 0) {
      y = y * 0.22 * (0.6 + 0.4 * Math.sin(a * 5 + ph[2]));
    } else {
      const t = -y;
      const taper = Math.pow(1 - t, 0.75) + 0.04;
      x *= taper; z *= taper;
      y = -Math.pow(t, 0.9) * depth / r;
      const ridge = 1 + 0.15 * Math.sin(a * 9 + y * 2);
      x *= ridge; z *= ridge;
    }
    p.setXYZ(i, x * r * wob, y * r, z * r * wob);
  }
  g.computeVertexNormals();
  const streak = Array.from({ length: 16 }, () => rand());
  return paint(g, (x, y, z) => {
    const a = Math.atan2(z, x);
    const s = streak[Math.floor(((a + Math.PI) / (Math.PI * 2)) * 16) % 16];
    if (y > -0.35) return MOSS_A.clone().lerp(MOSS_B, s);
    const k = Math.min(1, -y / depth);
    const c = ROCK_A.clone().lerp(ROCK_B, 0.25 + s * 0.55);
    // rêu chảy xuống khe đá gần mép
    return y > -1.6 - s * 1.6 ? c.lerp(MOSS_A, 0.65) : c.multiplyScalar(1 - k * 0.35);
  });
}

/** Cây ô khổng lồ: thân thon cong, tán dẹt rộng như cái ô (tô ở mặt dưới gân sáng trong shader riêng). */
function umbrellaTrunk(h: number, seed: number) {
  const rand = rng(seed);
  const pts = [0, 0.3, 0.6, 0.85, 1].map((t) => new Vector3(Math.sin(t * 2 + seed) * 0.6 * t, t * h, Math.cos(t * 1.7 + seed) * 0.5 * t));
  const g = new TubeGeometry(new CatmullRomCurve3(pts), 18, 0.5, 8, false);
  const p = g.attributes.position;
  const curve = new CatmullRomCurve3(pts);
  const c = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const t = Math.max(0, Math.min(1, y / h));
    curve.getPointAt(t, c);
    const k = (1.25 - t * 0.85) * (1 + Math.max(0, 0.6 - y) * 0.9) * (1 + 0.08 * Math.sin(Math.atan2(p.getZ(i) - c.z, p.getX(i) - c.x) * 5));
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, y, c.z + (p.getZ(i) - c.z) * k);
  }
  g.computeVertexNormals();
  const top = pts[4];
  const bark = new Color('#3a3346');
  const barkHi = new Color('#5b5068');
  return { geo: paint(g, (_x, y) => bark.clone().lerp(barkHi, 0.5 + 0.5 * Math.sin(y * 3.1 + rand()))), top };
}

const rockMat = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });

/** Vật liệu tán ô: mặt trên xanh thẫm được chiếu sáng, mặt dưới có gân sáng tỏa tròn, xung chạy ra mép. */
function canopyMaterial() {
  return new ShaderMaterial({
    side: DoubleSide, fog: true,
    uniforms: { ...FOG(), uTime: envTime, uGlow: glowU, uDay: dayU },
    vertexShader: /* glsl */ `
      varying vec2 vP; varying float vUp; varying vec3 vN; uniform float uTime;
      #include <fog_pars_vertex>
      void main(){
        vP = position.xz; vec3 p = position;
        p.y += sin(uTime * 0.6 + length(p.xz) * 0.8) * 0.08 * length(p.xz);
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * modelMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP; varying vec3 vN; uniform float uTime; uniform float uGlow; uniform float uDay;
      ${NOISE_GLSL}
      #include <fog_pars_fragment>
      void main(){
        float r = length(vP); float a = atan(vP.y, vP.x);
        float under = gl_FrontFacing ? 0.0 : 1.0;
        float lit = 0.35 + 0.65 * max(0.0, normalize(vN).y);
        vec3 top = mix(vec3(0.05, 0.12, 0.14), vec3(0.15, 0.36, 0.32) * lit, uDay);
        float rib = pow(abs(sin(a * 11.0 + fbm(vP * 0.4) * 2.0)), 40.0);
        float ring = pow(0.5 + 0.5 * sin(r * 2.2 - uTime * 1.4), 8.0);
        vec3 glow = mix(vec3(0.25, 1.6, 2.0), vec3(1.2, 0.5, 2.0), 0.5 + 0.5 * sin(a * 3.0)) * (rib * (0.6 + ring) + ring * 0.25);
        vec3 col = top + glow * (0.12 + uGlow) * mix(0.35, 1.0, under);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  });
}

/** Tán dẹt: chỏm cầu bẹt, mép cụp xuống. */
function canopyGeometry(R: number) {
  const g = new SphereGeometry(R, 28, 10, 0, Math.PI * 2, 0, Math.PI * 0.42);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const z = p.getZ(i);
    const rr = Math.hypot(x, z) / R;
    p.setY(i, (p.getY(i) - R * 0.97) * 0.9 + 0.35 * R * 0.25 - rr * rr * R * 0.12);
  }
  g.computeVertexNormals();
  return g;
}

/** Vật liệu phát sáng theo màu đỉnh, nhân với glowU. */
const glowVertexMat = new ShaderMaterial({
  fog: true,
  uniforms: { ...FOG(), uGlow: glowU, uTime: envTime },
  vertexColors: true,
  vertexShader: /* glsl */ `
    varying vec3 vCol; uniform float uTime;
    #include <fog_pars_vertex>
    void main(){ vCol = color; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vCol; uniform float uGlow;
    #include <fog_pars_fragment>
    void main(){ gl_FragColor = vec4(vCol * (0.25 + uGlow), 1.0);
      #include <fog_fragment>
    }`,
});

/** Thác từ mép đảo bay: dải nước dài, vệt chảy, tan thành sương ở đáy; ban đêm ánh lam ngọc. */
const fallMat = new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, fog: false,
  uniforms: { uTime: envTime, uDay: dayU },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; vec3 p = position; p.z += pow(1.0 - uv.y, 2.0) * 1.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform float uTime; uniform float uDay;
    ${NOISE_GLSL}
    void main(){
      vec2 p = vec2(vUv.x * 5.0, vUv.y * 2.0 + uTime * 0.9);
      float streak = fbm(vec2(p.x * 1.8, p.y * 0.5));
      float fine = noise(vec2(vUv.x * 30.0, vUv.y * 6.0 + uTime * 3.0));
      float side = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
      float fade = smoothstep(0.0, 0.55, vUv.y);
      float spread = mix(1.0, 0.35, 1.0 - vUv.y);
      float night = clamp((1.0 - uDay) / 0.78, 0.0, 1.0);
      vec3 col = mix(vec3(0.55, 0.72, 0.8), vec3(0.95, 0.98, 1.0), streak * 0.8 + fine * 0.3) * uDay
               + vec3(0.1, 0.85, 1.0) * smoothstep(0.55, 0.9, streak + fine * 0.3) * (0.05 + night * 0.45);
      gl_FragColor = vec4(col, side * fade * spread * (0.35 + streak * 0.45));
      #include <colorspace_fragment>
    }`,
});

interface IsletParts { rock: BufferGeometry; leaves: BufferGeometry; glow: BufferGeometry; strands: Strand[]; trunk?: BufferGeometry; canopy?: { geo: BufferGeometry; y: number; x: number; z: number }; falls: { x: number; z: number; rot: number; w: number; h: number }[] }

function buildIslet(I: Islet): IsletParts {
  const rand = rng(I.seed);
  const rock = rockGeometry(I.r, I.depth, I.seed);
  // cây bụi tròn và cây thông thấp trên đỉnh
  const leaves: BufferGeometry[] = [];
  const nTrees = Math.round(I.r * 1.6);
  for (let k = 0; k < nTrees; k++) {
    const a = rand() * 6.28; const d = Math.sqrt(rand()) * I.r * 0.8;
    const s = 0.5 + rand() * 1.1;
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    const col = LEAF[Math.floor(rand() * LEAF.length)];
    if (rand() < 0.55) {
      const b = new IcosahedronGeometry(s, 0); b.scale(1, 0.75, 1); b.translate(x, s * 0.5, z);
      leaves.push(paint(b.toNonIndexed(), () => col));
    } else {
      const c = new ConeGeometry(s * 0.7, s * 3, 6); c.translate(x, s * 1.5, z);
      leaves.push(paint(c.toNonIndexed(), () => col));
      const t = new CylinderGeometry(0.06 * s, 0.1 * s, s * 0.6, 4); t.translate(x, 0.2, z);
      leaves.push(paint(t.toNonIndexed(), () => new Color('#3a3040')));
    }
  }
  // cây đèn phát sáng nhỏ: thân mảnh + bầu sáng
  const glow: BufferGeometry[] = [];
  const nGlow = Math.round(I.r * 4);
  for (let k = 0; k < nGlow; k++) {
    const a = rand() * 6.28; const d = Math.sqrt(rand()) * I.r * 0.92;
    const x = Math.cos(a) * d; const z = Math.sin(a) * d;
    const c = BIO_COLORS[Math.floor(rand() * 3.999)];
    const col = new Color(c[0], c[1], c[2]);
    const h = 0.4 + rand() * 1.1;
    const b = new IcosahedronGeometry(0.1 + rand() * 0.12, 0); b.translate(x, h, z);
    glow.push(paint(b.toNonIndexed(), () => col));
    const st = new CylinderGeometry(0.015, 0.025, h, 3); st.translate(x, h / 2, z);
    glow.push(paint(st.toNonIndexed(), () => col.clone().multiplyScalar(0.25)));
  }
  // viền rêu sáng quanh mép
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * 6.28 + rand() * 0.2; const d = I.r * (0.9 + rand() * 0.08);
    const s = 0.15 + rand() * 0.2;
    const m = new IcosahedronGeometry(s, 0); m.scale(1.6, 0.4, 1.6); m.translate(Math.cos(a) * d, 0.02, Math.sin(a) * d);
    const c = BIO_COLORS[k % 2];
    glow.push(paint(m.toNonIndexed(), () => new Color(c[0], c[1], c[2]).multiplyScalar(0.6)));
  }
  // dây leo sáng rủ từ mép và đáy
  const strands: Strand[] = [];
  const nS = Math.round(I.r * 3);
  for (let k = 0; k < nS; k++) {
    const a = rand() * 6.28; const d = I.r * (0.75 + rand() * 0.22);
    strands.push({ x: Math.cos(a) * d, y: -0.4 - rand() * 1.2, z: Math.sin(a) * d, len: 2 + rand() * (I.depth * 0.9 + 4), rot: rand() * 3 });
  }
  const parts: IsletParts = { rock, leaves: mergeGeometries(leaves)!, glow: mergeGeometries(glow)!, strands, falls: [] };
  if (I.tree) {
    const h = I.r * (1.6 + rand() * 0.6);
    const { geo, top } = umbrellaTrunk(h, I.seed);
    parts.trunk = geo;
    const R = I.r * (1.1 + rand() * 0.3);
    parts.canopy = { geo: canopyGeometry(R), y: top.y, x: top.x, z: top.z };
    // rèm sợi sáng từ mép tán
    for (let k = 0; k < 40; k++) {
      const a = rand() * 6.28; const d = R * (0.35 + Math.sqrt(rand()) * 0.6);
      strands.push({ x: top.x + Math.cos(a) * d, y: top.y - 0.2 - (d / R) * R * 0.15, z: top.z + Math.sin(a) * d, len: 1.5 + rand() * h * 0.4, rot: rand() * 3 });
    }
  }
  if (I.fall) {
    const a = rand() * 6.28;
    parts.falls.push({ x: Math.cos(a) * I.r * 0.86, z: Math.sin(a) * I.r * 0.86, rot: -a + Math.PI / 2, w: 0.8 + I.r * 0.25, h: 40 + rand() * 30 });
  }
  return parts;
}

function IsletView({ I, low }: { I: Islet; low: boolean }) {
  const parts = useMemo(() => buildIslet(I), [I]);
  const canopyMat = useMemo(() => (parts.canopy ? canopyMaterial() : null), [parts]);
  return (
    <>
      <mesh geometry={parts.rock} material={rockMat} castShadow={false} receiveShadow />
      <mesh geometry={parts.leaves} material={rockMat} />
      <mesh geometry={parts.glow} material={glowVertexMat} />
      {parts.trunk && <mesh geometry={parts.trunk} material={rockMat} />}
      {parts.canopy && canopyMat && <mesh geometry={parts.canopy.geo} material={canopyMat} position={[parts.canopy.x, parts.canopy.y, parts.canopy.z]} />}
      {!low && <GlowStrands items={parts.strands} seed={I.seed} width={0.09} sway={0.6} base={0.06} far={600} />}
      {parts.falls.map((f, i) => (
        <group key={i} position={[f.x, 0.05, f.z]} rotation={[0, f.rot, 0]}>
          <mesh material={fallMat} position={[0, -f.h / 2, 0.15]}>
            <planeGeometry args={[f.w, f.h, 1, 12]} />
          </mesh>
        </group>
      ))}
    </>
  );
}

/** Các đảo bay nhấp nhô chậm (mỗi đảo một nhịp). */
export function FloatingIslets({ count, low = false }: { count: number; low?: boolean }) {
  const islets = useMemo(() => makeIslets(count), [count]);
  const refs = useRef<(Group | null)[]>([]);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    islets.forEach((I, i) => {
      const g = refs.current[i];
      if (!g) return;
      g.position.y = I.y + Math.sin(t * 0.18 + I.bob) * (0.5 + I.r * 0.08);
      g.rotation.z = Math.sin(t * 0.11 + I.bob) * 0.012;
      g.rotation.x = Math.cos(t * 0.09 + I.bob) * 0.012;
    });
  });
  if (!count) return null;
  return (
    <group>
      {islets.map((I, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }} position={[I.x, I.y, I.z]}>
          <IsletView I={I} low={low} />
        </group>
      ))}
    </group>
  );
}

/** Đá vụn bay gần các đảo chơi được: viên đá nhỏ có rêu sáng, trôi và xoay chậm. */
export function DriftingRocks({ count }: { count: number }) {
  const ref = useRef<Group>(null);
  const rocks = useMemo(() => {
    const rand = rng(6060);
    const out: { x: number; y: number; z: number; s: number; ph: number; geo: BufferGeometry }[] = [];
    let guard = 0;
    while (out.length < count && guard++ < count * 30) {
      const isl = ISLANDS[Math.floor(rand() * ISLANDS.length * 0.999)];
      const a = rand() * 6.28; const d = isl.r + 2.5 + rand() * 9;
      const x = isl.x + Math.cos(a) * d; const z = isl.z + Math.sin(a) * d;
      if (ISLANDS.some((i) => Math.hypot(x - i.x, z - i.z) < i.r + 1.8)) continue;
      const s = 0.4 + rand() * 1.4;
      out.push({ x, y: isl.y - 2 + rand() * 7, z, s, ph: rand() * 6.28, geo: rockGeometry(s, s * (1.2 + rand()), 7000 + out.length) });
    }
    return out;
  }, [count]);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const g = ref.current;
    if (!g) return;
    g.children.forEach((c, i) => {
      const r = rocks[i];
      c.position.set(r.x, r.y + Math.sin(t * 0.35 + r.ph) * 0.35, r.z);
      c.rotation.y = t * 0.05 + r.ph;
    });
  });
  if (!count) return null;
  return (
    <group ref={ref}>
      {rocks.map((r, i) => <mesh key={i} geometry={r.geo} material={rockMat} position={[r.x, r.y, r.z]} />)}
    </group>
  );
}

/** Mây biển rộng dưới chân quần đảo: cuộn chậm, trắng xanh ban ngày, đêm có ánh sáng lam tím. */
export function CloudSea() {
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: envTime, uDay: dayU, uGlow: glowU },
    vertexShader: /* glsl */ `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vW; varying vec2 vUv; uniform float uTime; uniform float uDay; uniform float uGlow;
      ${NOISE_GLSL}
      void main(){
        vec2 p = vW.xz * 0.012 + vec2(uTime * 0.004, uTime * 0.002);
        float n = fbm(p) * 0.65 + fbm(p * 3.1 - uTime * 0.01) * 0.35;
        float edge = smoothstep(0.5, 0.25, length(vUv - 0.5));
        float night = clamp((1.0 - uDay) / 0.78, 0.0, 1.0);
        vec3 dayC = mix(vec3(0.62, 0.78, 0.84), vec3(0.97, 0.98, 1.0), smoothstep(0.35, 0.8, n));
        vec3 nightC = mix(vec3(0.03, 0.04, 0.12), vec3(0.12, 0.1, 0.3), n) + vec3(0.1, 0.6, 0.8) * pow(n, 6.0) * 1.6 * uGlow;
        vec3 col = mix(dayC * uDay, nightC, night);
        gl_FragColor = vec4(col, edge * smoothstep(0.25, 0.6, n) * 0.92);
        #include <colorspace_fragment>
      }`,
  }), []);
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, -22, 10]} renderOrder={-2}>
      <planeGeometry args={[700, 700]} />
    </mesh>
  );
}


/** Ống thon dần theo đường cong (bán kính r0 ở gốc → r1 ở ngọn). */
function taper(points: Vector3[], r0: number, r1: number, radial = 8, seg = 24) {
  const curve = new CatmullRomCurve3(points);
  const g = new TubeGeometry(curve, seg, 1, radial, false);
  const p = g.attributes.position; const uv = g.attributes.uv;
  const c = new Vector3();
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    curve.getPointAt(Math.min(1, u), c);
    const r = r0 + (r1 - r0) * u;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r);
  }
  g.computeVertexNormals();
  return { g, curve };
}


/**
 * Cây cổ thụ khổng lồ "Hồn Sương" (thiết kế riêng): ba thân bện xoắn vào nhau, rễ trùm kín một đảo đá lớn,
 * tám cành vòng cung rủ hàng trăm sợi sáng dài như thác ánh sáng. Ban ngày là bóng cây xanh thẫm trong sương,
 * đêm xuống cả tán phát quang lam tím.
 */
export function MotherTree({ strands }: { strands: number }) {
  const T = MOTHER_TREE;
  const built = useMemo(() => {
    const rand = rng(1234);
    const bark: BufferGeometry[] = [];
    const leaves: BufferGeometry[] = [];
    const lights: BufferGeometry[] = [];
    const out: Strand[] = [];
    const barkA = new Color('#2d2a3d'); const barkB = new Color('#4a4560');
    const shade = (g: BufferGeometry) => paint(g, (_x, y) => barkA.clone().lerp(barkB, 0.5 + 0.5 * Math.sin(y * 0.7)));
    // đảo đá đế
    const base = rockGeometry(T.r, T.r * 1.6, 77);
    // ba thân bện
    for (let k = 0; k < 3; k++) {
      const pts: Vector3[] = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const a = k * 2.094 + t * Math.PI * 2.2;
        const rr = 4.2 * (1 - t * 0.75);
        pts.push(new Vector3(Math.cos(a) * rr, t * T.h * 0.62, Math.sin(a) * rr));
      }
      bark.push(shade(taper(pts, 4.2, 1.4, 9, 30).g));
    }
    // rễ trùm đảo
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * 6.28 + rand() * 0.3;
      const reach = T.r * (0.75 + rand() * 0.25);
      const pts = [new Vector3(Math.cos(a) * 3, 7, Math.sin(a) * 3), new Vector3(Math.cos(a) * 7, 1.5, Math.sin(a) * 7), new Vector3(Math.cos(a) * reach, 0.2, Math.sin(a) * reach), new Vector3(Math.cos(a) * (reach + 2), -4, Math.sin(a) * (reach + 2))];
      bark.push(shade(taper(pts, 2.2, 0.35, 6, 14).g));
    }
    // cành vòng cung + sợi sáng
    const top = new Vector3(0, T.h * 0.6, 0);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 6.28 + rand() * 0.4;
      const L = 20 + rand() * 10;
      const pts = [top.clone(), new Vector3(Math.cos(a) * L * 0.4, T.h * 0.6 + 9 + rand() * 6, Math.sin(a) * L * 0.4), new Vector3(Math.cos(a) * L * 0.85, T.h * 0.62 + 4, Math.sin(a) * L * 0.85), new Vector3(Math.cos(a) * L, T.h * 0.55, Math.sin(a) * L)];
      const { g, curve } = taper(pts, 1.6, 0.35, 6, 18);
      bark.push(shade(g));
      const nLeaf = 7;
      for (let j = 0; j < nLeaf; j++) {
        const q = curve.getPointAt(0.3 + (j / nLeaf) * 0.7);
        const s = 3 + rand() * 3;
        const b = new IcosahedronGeometry(s, 1); b.scale(1.3, 0.55, 1.3); b.translate(q.x + (rand() - 0.5) * 3, q.y + 1.5, q.z + (rand() - 0.5) * 3);
        const col = new Color('#1c4a4a').lerp(new Color('#2d3f6b'), rand());
        leaves.push(paint(b.toNonIndexed(), () => col));
        for (let m = 0; m < 4; m++) {
          const lb = new IcosahedronGeometry(0.35 + rand() * 0.3, 0);
          lb.translate(q.x + (rand() - 0.5) * s * 2.2, q.y + (rand() - 0.2) * s * 0.6, q.z + (rand() - 0.5) * s * 2.2);
          const c = BIO_COLORS[Math.floor(rand() * 3.999)];
          lights.push(paint(lb.toNonIndexed(), () => new Color(c[0], c[1], c[2])));
        }
      }
      const per = Math.round(strands / 8);
      for (let j = 0; j < per; j++) {
        const q = curve.getPointAt(0.15 + rand() * 0.85);
        const off = 2.5 + rand() * 4;
        const aa = rand() * 6.28;
        out.push({ x: q.x + Math.cos(aa) * off, y: q.y + 0.5, z: q.z + Math.sin(aa) * off, len: 5 + rand() * Math.min(q.y * 0.45, 20), rot: rand() * 3 });
      }
    }
    return { base, bark: mergeGeometries(bark)!, leaves: mergeGeometries(leaves)!, lights: mergeGeometries(lights)!, strands: out };
  }, [T.h, T.r, strands]);
  if (!strands) return null;
  return (
    <group position={[T.x, T.y, T.z]}>
      <mesh geometry={built.base} material={rockMat} />
      <mesh geometry={built.bark} material={rockMat} />
      <mesh geometry={built.leaves} material={rockMat} />
      <mesh geometry={built.lights} material={glowVertexMat} />
      <GlowStrands items={built.strands} seed={4040} width={0.2} palette={[0, 0, 2, 1]} sway={0.25} base={0.04} far={600} />
    </group>
  );
}

/**
 * Vòm đá tự nhiên: dải đá khổng lồ uốn cong mọc lên từ biển mây, đỉnh phủ rêu và cây,
 * mặt dưới rủ rèm sợi sáng. Chỉ là phông cảnh xa (vành ngoài, cách đảo chơi được ≥ 25 m).
 */
export const ARCHES = [
  { x: -98, z: -16, rot: 0.9, span: 50, top: 40, seed: 11 },
  { x: 86, z: -60, rot: -0.8, span: 42, top: 34, seed: 23 },
  { x: -58, z: 106, rot: 0.3, span: 56, top: 44, seed: 37 },
  { x: 100, z: 62, rot: 2.0, span: 40, top: 30, seed: 41 },
];
const ARCH_BASE = -26;

function buildArch(A: (typeof ARCHES)[number]) {
  const rand = rng(A.seed);
  const pts: Vector3[] = [];
  for (let k = 0; k <= 12; k++) {
    const u = k / 12;
    pts.push(new Vector3((u - 0.5) * A.span, ARCH_BASE + (A.top - ARCH_BASE) * Math.pow(Math.sin(Math.PI * u), 0.7), Math.sin(u * 7 + A.seed) * 1.6));
  }
  const curve = new CatmullRomCurve3(pts);
  const g = new TubeGeometry(curve, 48, 1, 9, false).toNonIndexed();
  const p = g.attributes.position; const uv = g.attributes.uv;
  const c = new Vector3();
  const ph = rand() * 6.28;
  for (let i = 0; i < p.count; i++) {
    const u = Math.min(1, uv.getX(i)); const v = uv.getY(i);
    curve.getPointAt(u, c);
    const r = (2.6 + 4.4 * Math.pow(1 - Math.sin(Math.PI * u), 1.6)) * (1 + 0.18 * Math.sin(v * 6.28 * 3 + u * 20 + ph) + 0.1 * Math.sin(u * 53 + v * 17));
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r * 0.85, c.z + (p.getZ(i) - c.z) * r);
  }
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  const rock = paint(g, (x, y, _z, i) => {
    const up = nrm.getY(i);
    const s = 0.5 + 0.5 * Math.sin(x * 0.7 + y * 0.3);
    if (up > 0.45 && y > ARCH_BASE + 10) return MOSS_A.clone().lerp(MOSS_B, s);
    const c2 = ROCK_A.clone().lerp(ROCK_B, 0.2 + s * 0.5);
    return y < ARCH_BASE + 14 ? c2.multiplyScalar(0.75) : c2;
  });
  // rừng trên sống lưng vòm + đèn sáng nhỏ
  const leaves: BufferGeometry[] = []; const glow: BufferGeometry[] = []; const strands: Strand[] = [];
  for (let k = 0; k < 46; k++) {
    const u = 0.12 + rand() * 0.76;
    curve.getPointAt(u, c);
    const r = 2.2 + 3.8 * Math.pow(1 - Math.sin(Math.PI * u), 1.6);
    const s = 0.9 + rand() * 1.8;
    const b = new IcosahedronGeometry(s, 0); b.scale(1.2, 0.8, 1.2);
    b.translate(c.x + (rand() - 0.5) * r, c.y + r * 0.75 + s * 0.4, c.z + (rand() - 0.5) * r);
    const col = LEAF[Math.floor(rand() * 3.999)];
    leaves.push(paint(b, () => col));
    if (k % 2 === 0) {
      const bc = BIO_COLORS[Math.floor(rand() * 3.999)];
      const gl = new IcosahedronGeometry(0.18 + rand() * 0.2, 0).toNonIndexed();
      gl.translate(c.x + (rand() - 0.5) * r, c.y + r * 0.8 + 0.3, c.z + (rand() - 0.5) * r);
      glow.push(paint(gl, () => new Color(bc[0], bc[1], bc[2])));
    }
  }
  for (let k = 0; k < 70; k++) {
    const u = 0.2 + rand() * 0.6;
    curve.getPointAt(u, c);
    const r = 2.2 + 3.8 * Math.pow(1 - Math.sin(Math.PI * u), 1.6);
    const a = rand() * 6.28;
    strands.push({ x: c.x + Math.cos(a) * r * 0.6, y: c.y - r * 0.7, z: c.z + Math.sin(a) * r * 0.6, len: 3 + rand() * 12, rot: rand() * 3 });
  }
  return { rock, leaves: mergeGeometries(leaves.map((l) => (l.index ? l.toNonIndexed() : l)))!, glow: mergeGeometries(glow)!, strands };
}

function ArchView({ A, low }: { A: (typeof ARCHES)[number]; low: boolean }) {
  const parts = useMemo(() => buildArch(A), [A]);
  return (
    <group position={[A.x, 0, A.z]} rotation={[0, A.rot, 0]}>
      <mesh geometry={parts.rock} material={rockMat} />
      <mesh geometry={parts.leaves} material={rockMat} />
      <mesh geometry={parts.glow} material={glowVertexMat} />
      {!low && <GlowStrands items={parts.strands} seed={A.seed * 13} width={0.12} sway={0.4} base={0.05} far={600} />}
    </group>
  );
}

export function StoneArches({ low = false }: { low?: boolean }) {
  return <>{ARCHES.map((A) => <ArchView key={A.seed} A={A} low={low} />)}</>;
}
