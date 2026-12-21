import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { cullInstances } from './instanceCull';
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh,
  LatheGeometry, Object3D, PlaneGeometry, ShaderMaterial, TubeGeometry, UniformsLib, UniformsUtils, Vector2, Vector3, type Points,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLANDS } from './layout';
import { dayU, envTime, glowU, playerU, rng } from './shared';
import { scatter } from './Vegetation';
import { player } from '../characters/playerState';

/**
 * Hệ sinh thái phát quang (thiết kế gốc, cảm hứng "rừng đêm phát sáng"):
 *  - LumenFronds: cây dương xỉ cuộn đầu, có xung sáng chạy dọc thân, bừng sáng và nghiêng ra khi người chơi đi qua.
 *  - LumenBells: hoa chén úp phát quang trong lòng.
 *  - GlowMoss: thảm rêu sáng loang trên mặt đảo.
 *  - GlowSteps: dấu chân sáng lan vòng trên mặt đất theo bước người chơi.
 *  - HangingVines: dây leo phát sáng rủ dưới mép đảo bay, hạt sáng chảy xuống.
 *  - DriftSpores: bào tử sáng to bay lơ lửng giữa các đảo.
 * Tất cả đọc glowU (ngày ~0.35, đêm ~1.1+) nên ban ngày chỉ ánh nhẹ, đêm xuống cả thế giới bừng lên.
 */

/** Bảng màu phát quang (giá trị HDR để bloom bắt). */
export const BIO_COLORS: [number, number, number][] = [
  [0.25, 1.6, 2.0], // lam ngọc
  [0.15, 1.9, 1.15], // xanh ngọc bích
  [1.05, 0.55, 2.1], // tím
  [1.9, 0.45, 1.5], // hồng sen
];

export const FOG = () => UniformsUtils.clone(UniformsLib.fog);

const INSTANCE_POS = /* glsl */ `
  #ifdef USE_INSTANCING
    vec3 iPos = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #else
    vec3 iPos = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  #endif
`;

/** Cây dương xỉ cuộn: một ống cong thon dần, đỉnh cuộn tròn. Thuộc tính aH = độ cao dọc thân 0..1. */
function frondGeometry(seg = 28, rad = 5) {
  const pts: Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    if (t < 0.7) pts.push(new Vector3(Math.sin(t * 2.2) * 0.12, t * 1.0, 0));
    else {
      // cuộn đầu (xoắn ốc nhỏ dần)
      const k = (t - 0.7) / 0.3;
      const a = k * Math.PI * 1.6;
      const r = 0.16 * (1 - k * 0.55);
      pts.push(new Vector3(0.12 + Math.sin(a) * r * 1.1 + 0.02, 0.72 + (1 - Math.cos(a)) * r * 0.9 + k * 0.05, 0));
    }
  }
  const curve = new CatmullRomCurve3(pts);
  const g = new TubeGeometry(curve, seg, 0.03, rad, false);
  const uv = g.attributes.uv;
  const pos = g.attributes.position;
  const h = new Float32Array(pos.count);
  // thon dần về ngọn: kéo các đỉnh về trục ống theo uv.x
  const center = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    h[i] = u;
    curve.getPointAt(Math.min(1, u), center);
    const k = 1 - u * 0.75;
    pos.setXYZ(i, center.x + (pos.getX(i) - center.x) * k, center.y + (pos.getY(i) - center.y) * k, center.z + (pos.getZ(i) - center.z) * k);
  }
  g.setAttribute('aH', new BufferAttribute(h, 1));
  g.computeVertexNormals();
  return g;
}

/** Ba cây cuộn quay lệch nhau thành một khóm. */
function frondClump(seg = 28, rad = 5) {
  const parts = [0, 1, 2].map((i) => {
    const g = frondGeometry(seg, rad);
    const s = [1, 0.78, 0.62][i];
    g.scale(s, s, s);
    g.rotateZ([0.08, -0.22, 0.3][i]);
    g.rotateY(i * 2.2 + 0.4);
    return g;
  });
  return mergeGeometries(parts)!;
}

function plantMaterial(kind: 'frond' | 'bell') {
  return new ShaderMaterial({
    fog: true, side: kind === 'bell' ? DoubleSide : undefined,
    uniforms: { ...FOG(), uTime: envTime, uGlow: glowU, uPlayer: playerU, uDay: dayU },
    vertexShader: /* glsl */ `
      attribute float aH; attribute vec4 aBio; varying float vH; varying vec3 vCol; varying float vSeed; varying float vNear; varying vec3 vN; varying vec3 vView;
      uniform float uTime; uniform vec3 uPlayer;
      #include <fog_pars_vertex>
      void main(){
        ${INSTANCE_POS}
        vH = aH; vCol = aBio.rgb; vSeed = aBio.a;
        float d = distance(iPos.xz, uPlayer.xz);
        vNear = smoothstep(2.6, 0.5, d) * step(abs(iPos.y - uPlayer.y), 2.5);
        vec3 p = position;
        // lay theo gió + rùng mình nghiêng ra khi có người đi qua
        float sway = sin(uTime * 1.3 + vSeed * 30.0) * 0.06 + sin(uTime * 2.7 + vSeed * 11.0) * 0.025;
        p.x += sway * aH * aH;
        #ifdef USE_INSTANCING
          vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
          vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        #else
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
        #endif
        vec2 away = iPos.xz - uPlayer.xz; float la = length(away);
        wp.xz += (la > 0.001 ? away / la : vec2(0.0)) * vNear * aH * aH * 0.35;
        vView = normalize(cameraPosition - wp.xyz);
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      varying float vH; varying vec3 vCol; varying float vSeed; varying float vNear; varying vec3 vN; varying vec3 vView;
      uniform float uTime; uniform float uGlow; uniform float uDay;
      #include <fog_pars_fragment>
      void main(){
        // ban ngày: thân/cánh màu nhạt trong mờ, có sáng tối giả theo pháp tuyến; đêm: tối hẳn, chỉ còn phát quang
        float lit = (0.55 + 0.45 * normalize(vN).y) * uDay;
        vec3 pastel = mix(vec3(0.16, 0.34, 0.3), normalize(vCol + 0.4) * 0.75, ${kind === 'bell' ? '0.75' : 'smoothstep(0.3, 1.0, vH) * 0.6'});
        vec3 base = mix(vec3(0.02, 0.05, 0.08), pastel, lit);
        ${kind === 'frond'
          ? `float tip = smoothstep(0.45, 1.0, vH);
             float pulse = pow(0.5 + 0.5 * sin(vH * 14.0 - uTime * 2.6 + vSeed * 40.0), 6.0);
             float g = tip * 0.85 + pulse * 0.55 + 0.08;`
          : `float tip = smoothstep(0.1, 0.95, vH);
             float pulse = 0.65 + 0.35 * sin(uTime * 1.7 + vSeed * 50.0);
             float g = (0.35 + tip * 0.9) * pulse;`}
        float rim = pow(1.0 - abs(dot(normalize(vN), vView)), 2.0);
        float glow = (g + rim * 0.35) * (max(uGlow - 0.18, 0.08) * 1.15 + vNear * 1.4);
        vec3 col = base + vCol * glow;
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
      }`,
  });
}

export function bioAttr(count: number, seed: number, palette: number[] = [0, 1, 2, 3]) {
  const rand = rng(seed);
  const a = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const c = BIO_COLORS[palette[Math.floor(rand() * palette.length * 0.999)]];
    const k = 0.75 + rand() * 0.45;
    a.set([c[0] * k, c[1] * k, c[2] * k, rand()], i * 4);
  }
  return new InstancedBufferAttribute(a, 4);
}

/** Đảo rừng (E/F) được rải dày hơn và cây to hơn. */
const FOREST_IDS = new Set(['E', 'F']);
export function inForest(x: number, z: number) {
  return ISLANDS.some((i) => FOREST_IDS.has(i.id) && Math.hypot(x - i.x, z - i.z) < i.r);
}

export function forestBiased(count: number, seed: number) {
  // 55% điểm ở rừng, phần còn lại rải khắp đảo
  const all = scatter(count * 3, seed, true);
  const forest = all.filter(([x, , z]) => inForest(x, z));
  const other = all.filter(([x, , z]) => !inForest(x, z));
  const nf = Math.min(forest.length, Math.round(count * 0.55));
  return [...forest.slice(0, nf), ...other.slice(0, count - nf)];
}

export function LumenFronds({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const pts = useMemo(() => forestBiased(count, 311), [count]);
  const { geo, mat } = useMemo(() => {
    const geo = frondClump();
    geo.setAttribute('aBio', bioAttr(pts.length, 41, [0, 1, 2]));
    return { geo, mat: plantMaterial('frond') };
  }, [pts]);
  const n = pts.length;
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    const rand = rng(97);
    pts.forEach(([x, y, z], i) => {
      const s = (inForest(x, z) ? 0.9 + rand() * 1.5 : 0.55 + rand() * 0.6);
      o.position.set(x, y - 0.02, z);
      o.rotation.set(0, rand() * Math.PI * 2, 0);
      o.scale.set(s, s * (0.9 + rand() * 0.5), s);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
    cullInstances(ref.current, { far: 80, lod: { geometry: frondClump(9, 3), dist: 22 } });
    done.current = geo;
  });
  return <instancedMesh ref={ref} args={[geo, mat, n]} frustumCulled={false} />;
}

/** Hoa chén úp: cánh mỏng cong như chuông, lòng hoa sáng nhất. */
function bellGeometry(lathe = 9, tube = 6) {
  const prof: Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    prof.push(new Vector2(0.02 + Math.sin(t * Math.PI * 0.55) * 0.22 + t * t * 0.06, 0.5 - t * 0.32));
  }
  const cup = new LatheGeometry(prof, lathe);
  const stem = new TubeGeometry(new CatmullRomCurve3([new Vector3(0, -0.2, 0), new Vector3(0.05, 0.15, 0), new Vector3(0, 0.5, 0)]), tube, 0.018, 4, false);
  const hc = new Float32Array(cup.attributes.position.count);
  for (let i = 0; i < hc.length; i++) hc[i] = 0.4 + (0.5 - cup.attributes.position.getY(i)) / 0.32 * 0.6;
  cup.setAttribute('aH', new BufferAttribute(hc, 1));
  stem.deleteAttribute('uv');
  cup.deleteAttribute('uv');
  const hs = new Float32Array(stem.attributes.position.count).fill(0.05);
  stem.setAttribute('aH', new BufferAttribute(hs, 1));
  const g = mergeGeometries([cup.toNonIndexed(), stem.toNonIndexed()])!;
  g.translate(0, 0.2, 0);
  return g;
}

export function LumenBells({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const pts = useMemo(() => forestBiased(count, 733), [count]);
  const { geo, mat } = useMemo(() => {
    const geo = bellGeometry();
    geo.setAttribute('aBio', bioAttr(pts.length, 59, [2, 3, 0]));
    return { geo, mat: plantMaterial('bell') };
  }, [pts]);
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    const rand = rng(13);
    pts.forEach(([x, y, z], i) => {
      const s = inForest(x, z) ? 0.55 + rand() * 0.7 : 0.4 + rand() * 0.3;
      o.position.set(x, y, z);
      o.rotation.set((rand() - 0.5) * 0.3, rand() * 6.28, (rand() - 0.5) * 0.3);
      o.scale.setScalar(s);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    cullInstances(ref.current, { far: 80, lod: { geometry: bellGeometry(5, 3), dist: 22 } });
    done.current = geo;
  });
  return <instancedMesh ref={ref} args={[geo, mat, pts.length]} frustumCulled={false} />;
}

/** Thảm rêu sáng: đĩa phẳng sát đất, vân loang, cộng màu (không che vật khác). */
export function GlowMoss({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const pts = useMemo(() => forestBiased(count, 1201), [count]);
  const { geo, mat } = useMemo(() => {
    const geo = new PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    geo.setAttribute('aBio', bioAttr(pts.length, 88, [0, 1, 1, 2]));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2,
      uniforms: { uTime: envTime, uGlow: glowU, uPlayer: playerU },
      vertexShader: /* glsl */ `
        attribute vec4 aBio; varying vec2 vUv; varying vec3 vCol; varying float vSeed; varying float vNear; uniform vec3 uPlayer;
        void main(){
          ${INSTANCE_POS}
          vUv = uv; vCol = aBio.rgb; vSeed = aBio.a;
          vNear = smoothstep(2.2, 0.3, distance(iPos.xz, uPlayer.xz));
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vCol; varying float vSeed; varying float vNear; uniform float uTime; uniform float uGlow;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec2 c = vUv - 0.5; float r = length(c) * 2.0;
          float blob = smoothstep(1.0, 0.15, r + 0.18 * sin(atan(c.y, c.x) * 5.0 + vSeed * 20.0));
          vec2 g = floor(vUv * 18.0);
          float dots = step(0.82, h(g + vSeed)) * smoothstep(0.5, 0.0, length(fract(vUv * 18.0) - 0.5));
          float tw = 0.6 + 0.4 * sin(uTime * 1.2 + vSeed * 60.0 + r * 4.0);
          float a = (blob * 0.22 + dots * blob * 0.9) * tw * (uGlow * 0.8 + vNear * 1.2);
          gl_FragColor = vec4(vCol * a, 1.0);
        }`,
    });
    return { geo, mat };
  }, [pts]);
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    const rand = rng(5);
    pts.forEach(([x, y, z], i) => {
      const s = (inForest(x, z) ? 1.4 : 0.8) + rand() * 1.4;
      o.position.set(x, y + 0.025, z);
      o.rotation.set(0, rand() * 6.28, 0);
      o.scale.set(s, 1, s * (0.6 + rand() * 0.5));
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    cullInstances(ref.current, { far: 70 });
    done.current = geo;
  });
  return <instancedMesh ref={ref} args={[geo, mat, pts.length]} frustumCulled={false} renderOrder={2} />;
}

/** Dấu chân sáng: mỗi bước để lại một vệt sáng hình bầu dục + vòng lan ra, mờ dần sau ~3 giây. */
const STEP_SLOTS = 28;
const STEP_LIFE = 3.2;
export function GlowSteps() {
  const ref = useRef<InstancedMesh>(null);
  const state = useRef({ i: 0, last: new Vector3(1e9, 0, 0), side: 1 });
  const { geo, mat, born } = useMemo(() => {
    const geo = new PlaneGeometry(0.9, 0.9);
    geo.rotateX(-Math.PI / 2);
    const born = new InstancedBufferAttribute(new Float32Array(STEP_SLOTS).fill(-100), 1);
    geo.setAttribute('aBorn', born);
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4,
      uniforms: { uTime: envTime, uGlow: glowU },
      vertexShader: /* glsl */ `
        attribute float aBorn; varying vec2 vUv; varying float vAge;
        uniform float uTime;
        void main(){ vUv = uv; vAge = (uTime - aBorn) / ${STEP_LIFE.toFixed(1)};
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vAge; uniform float uGlow;
        void main(){
          if (vAge < 0.0 || vAge > 1.0) discard;
          vec2 c = (vUv - 0.5) * 2.0;
          float foot = smoothstep(0.32, 0.05, length(c * vec2(2.2, 1.15)));
          float rr = length(c);
          float ring = smoothstep(0.07, 0.0, abs(rr - (0.2 + vAge * 0.8))) * (1.0 - vAge);
          float fade = pow(1.0 - vAge, 1.6);
          vec3 col = mix(vec3(0.3, 1.7, 2.1), vec3(1.2, 0.6, 2.1), vAge);
          float a = (foot * fade * 1.1 + ring * 0.7) * (0.35 + uGlow * 0.9);
          gl_FragColor = vec4(col * a, 1.0);
        }`,
    });
    return { geo, mat, born };
  }, []);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const s = state.current;
    if (!player.grounded) return;
    const p = player.pos;
    if (Math.hypot(p.x - s.last.x, p.z - s.last.z) < 0.62) return;
    s.last.copy(p);
    s.side = -s.side;
    const o = new Object3D();
    const hx = Math.cos(player.heading); const hz = -Math.sin(player.heading);
    o.position.set(p.x + hx * 0.13 * s.side, p.y + 0.03, p.z + hz * 0.13 * s.side);
    o.rotation.set(0, player.heading, 0);
    o.updateMatrix();
    m.setMatrixAt(s.i, o.matrix);
    m.instanceMatrix.needsUpdate = true;
    born.setX(s.i, envTime.value);
    born.needsUpdate = true;
    s.i = (s.i + 1) % STEP_SLOTS;
  });
  return <instancedMesh ref={ref} args={[geo, mat, STEP_SLOTS]} frustumCulled={false} renderOrder={3} />;
}

/** Sợi sáng treo: vị trí gốc (đỉnh sợi), độ dài, góc xoay. Dùng cho dây leo mép đảo và rèm sáng dưới tán cây. */
export interface Strand { x: number; y: number; z: number; len: number; rot: number }

/** Dây leo rủ dưới mép đảo: hai tấm chéo, hạt sáng chảy dần xuống, đung đưa theo gió. */
export function HangingVines({ perMeter }: { perMeter: number }) {
  const items = useMemo(() => {
    const rand = rng(404);
    const out: Strand[] = [];
    for (const i of ISLANDS) {
      const n = Math.round(i.r * Math.PI * 2 * perMeter);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + rand() * 0.2;
        const rr = i.r * (0.93 + rand() * 0.05);
        out.push({ x: i.x + Math.cos(a) * rr, y: i.y - 0.25, z: i.z + Math.sin(a) * rr, len: 1.5 + rand() * Math.min(9, i.depth * 0.55), rot: rand() * 3.14 });
      }
    }
    return out;
  }, [perMeter]);
  return <GlowStrands items={items} seed={919} />;
}

export function GlowStrands({ items, seed, width = 0.07, palette = [0, 1, 2, 3], sway = 1, base = 0.18, far = 130 }: { items: Strand[]; seed: number; width?: number; palette?: number[]; sway?: number; base?: number; far?: number }) {
  const ref = useRef<InstancedMesh>(null);
  const { geo, mat } = useMemo(() => {
    const a = new PlaneGeometry(width, 1, 1, 12); a.translate(0, -0.5, 0);
    const b = a.clone(); b.rotateY(Math.PI / 2);
    const geo = mergeGeometries([a, b])!;
    geo.setAttribute('aBio', bioAttr(items.length, seed, palette));
    const len = new Float32Array(items.length);
    items.forEach((v, i) => { len[i] = v.len; });
    geo.setAttribute('aLen', new InstancedBufferAttribute(len, 1));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: true,
      uniforms: { ...FOG(), uTime: envTime, uGlow: glowU, uSway: { value: sway }, uBase: { value: base } },
      vertexShader: /* glsl */ `
        attribute vec4 aBio; attribute float aLen; varying float vT; varying vec3 vCol; varying float vSeed; varying float vLen; varying float vX;
        uniform float uTime; uniform float uSway;
        #include <fog_pars_vertex>
        void main(){
          vT = -position.y; vCol = aBio.rgb; vSeed = aBio.a; vLen = aLen; vX = uv.x;
          vec3 p = position;
          float k = pow(vT, 1.5) * uSway;
          p.x += sin(uTime * 0.7 + vSeed * 20.0 + vT * 2.0) * 0.35 * k / max(aLen, 1.0) * 3.0;
          p.z += cos(uTime * 0.55 + vSeed * 13.0) * 0.25 * k / max(aLen, 1.0) * 3.0;
          vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying float vT; varying vec3 vCol; varying float vSeed; varying float vLen; varying float vX; uniform float uTime; uniform float uGlow; uniform float uBase;
        #include <fog_pars_fragment>
        void main(){
          float edge = smoothstep(0.5, 0.0, abs(vX - 0.5));
          float bead = pow(0.5 + 0.5 * sin(vT * vLen * 2.4 - uTime * 2.0 + vSeed * 30.0), 10.0);
          float tipFade = smoothstep(1.0, 0.75, vT);
          float tip = smoothstep(0.88, 1.0, vT) * 1.5;
          float a = edge * (uBase + bead * 0.9 + tip) * tipFade * (0.1 + uGlow * 0.9);
          gl_FragColor = vec4(vCol * a, 1.0);
          #include <fog_fragment>
        }`,
    });
    return { geo, mat };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, seed, width, palette.join(), sway, base]);
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    items.forEach((v, i) => {
      o.position.set(v.x, v.y, v.z);
      o.rotation.set(0, v.rot, 0);
      o.scale.set(1, v.len, 1);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (far > 0) cullInstances(ref.current, { far });
    done.current = geo;
  });
  return <instancedMesh ref={ref} args={[geo, mat, items.length]} frustumCulled={false} />;
}

/** Bào tử sáng: quả cầu mềm có lõi sáng và quầng, trôi lên xuống chậm giữa và quanh các đảo. */
export function DriftSpores({ count }: { count: number }) {
  const ref = useRef<Points>(null);
  const { geo, mat } = useMemo(() => {
    const rand = rng(2027);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const isl = ISLANDS[Math.floor(rand() * ISLANDS.length * 0.999)];
      const forest = FOREST_IDS.has(isl.id);
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * (isl.r + 6);
      pos[i * 3] = isl.x + Math.cos(a) * d;
      pos[i * 3 + 1] = isl.y + (d > isl.r ? -4 + rand() * 9 : 0.8 + rand() * (forest ? 7 : 5));
      pos[i * 3 + 2] = isl.z + Math.sin(a) * d;
      const c = BIO_COLORS[Math.floor(rand() * 3.999)];
      seed[i * 4] = c[0]; seed[i * 4 + 1] = c[1]; seed[i * 4 + 2] = c[2]; seed[i * 4 + 3] = rand();
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aBio', new BufferAttribute(seed, 4));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: envTime, uGlow: glowU, uSize: { value: 260 } },
      vertexShader: /* glsl */ `
        attribute vec4 aBio; uniform float uTime; uniform float uSize; uniform float uGlow; varying vec3 vCol; varying float vA;
        void main(){
          float s = aBio.a; float t = uTime * (0.12 + s * 0.1);
          vec3 p = position + vec3(sin(t + s * 6.28) * 1.6, sin(t * 1.7 + s * 9.0) * 0.9, cos(t * 0.8 + s * 4.0) * 1.6);
          vCol = aBio.rgb;
          vA = (0.55 + 0.45 * sin(uTime * (0.6 + s) + s * 30.0)) * (0.25 + uGlow * 0.75);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uSize * (0.5 + s * 0.8) / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float core = smoothstep(0.28, 0.0, d);
          float halo = smoothstep(1.0, 0.2, d) * 0.28;
          float ring = smoothstep(0.06, 0.0, abs(d - 0.55)) * 0.25;
          float a = (core + halo + ring) * vA;
          gl_FragColor = vec4(vCol * a, 1.0);
        }`,
    });
    return { geo, mat };
  }, [count]);
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

/** Màu lấy theo chỉ số (dùng cho test/HUD nếu cần). */
export const bioColor = (i: number) => new Color(...BIO_COLORS[i % BIO_COLORS.length]);
