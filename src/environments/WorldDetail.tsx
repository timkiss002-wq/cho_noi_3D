import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, DoubleSide, InstancedBufferAttribute, InstancedMesh, Object3D, PlaneGeometry, ShaderMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ANCIENT_TREES, GIANT_TREE, ISLANDS } from './layout';
import { dayU, envTime, glowU, NOISE_GLSL, rng, sky } from './shared';
import { BIO_COLORS, FOG, GlowStrands, type Strand } from './Bioluminescence';

/**
 * Lớp chi tiết "thế giới mở" (2026-12-18, đợt 2): rèm sợi sáng dưới tán cây cổ thụ, gân rễ phát sáng
 * loang trên mặt đất, cá đuối trời lượn giữa các đảo, đàn bướm đêm phát quang. Thiết kế gốc.
 */

const islandY = (id: string) => ISLANDS.find((i) => i.id === id)?.y ?? 0;
const TREES = [
  { x: GIANT_TREE.x, y: 0, z: GIANT_TREE.z, h: GIANT_TREE.height, r: GIANT_TREE.trunkR, n: 0.6 },
  ...ANCIENT_TREES.map((t) => ({ x: t.x, y: islandY(t.island), z: t.z, h: t.height, r: t.trunkR, n: 1 })),
];

/** Rèm sợi sáng rủ từ tán cây cổ thụ xuống gần mặt đất. */
export function TreeVeils({ perTree }: { perTree: number }) {
  const items = useMemo(() => {
    const rand = rng(5150);
    const out: Strand[] = [];
    for (const t of TREES) {
      const n = Math.round(perTree * t.n);
      for (let k = 0; k < n; k++) {
        const a = rand() * Math.PI * 2;
        const rr = t.r * 1.6 + Math.sqrt(rand()) * t.h * 0.48;
        const top = t.h * (0.62 + rand() * 0.28) - (rr / (t.h * 0.6)) * 1.2;
        const len = Math.max(1.2, top - 0.6 - rand() * 2.2);
        out.push({ x: t.x + Math.cos(a) * rr, y: t.y + top, z: t.z + Math.sin(a) * rr, len, rot: rand() * 3.14 });
      }
    }
    return out;
  }, [perTree]);
  if (!perTree) return null;
  return <GlowStrands items={items} seed={777} width={0.05} palette={[0, 0, 1, 2]} sway={0.45} />;
}

/** Gân rễ phát sáng tỏa ra quanh gốc cây cổ thụ, xung sáng chạy từ gốc ra ngoài. */
export function RootVeins() {
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3,
    uniforms: { uTime: envTime, uGlow: glowU },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform float uGlow;
      ${NOISE_GLSL}
      void main(){
        vec2 c = (vUv - 0.5) * 2.0; float r = length(c); float a = atan(c.y, c.x);
        if (r > 1.0) discard;
        float wob = fbm(vec2(r * 3.0, a * 2.0)) * 1.4;
        float v1 = pow(abs(sin(a * 7.0 + wob + r * 1.5)), 60.0);
        float v2 = pow(abs(sin(a * 13.0 - wob * 1.3 + r * 3.0)), 90.0) * smoothstep(0.3, 0.6, r);
        float veins = (v1 + v2 * 0.7) * smoothstep(1.0, 0.35, r) * smoothstep(0.12, 0.25, r);
        float pulse = 0.55 + 0.45 * pow(0.5 + 0.5 * sin(r * 10.0 - uTime * 1.6), 4.0);
        vec3 col = mix(vec3(0.2, 1.7, 2.0), vec3(1.0, 0.5, 2.0), smoothstep(0.3, 0.95, r));
        float halo = smoothstep(0.6, 0.15, r) * 0.08;
        gl_FragColor = vec4(col * (veins * pulse + halo) * (0.2 + uGlow * 0.9), 1.0);
      }`,
  }), []);
  return (
    <group>
      {TREES.map((t, i) => (
        <mesh key={i} material={mat} position={[t.x, t.y + 0.03, t.z]} rotation={[-Math.PI / 2, 0, i * 1.3]} renderOrder={2}>
          <planeGeometry args={[t.h * 1.5, t.h * 1.5]} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Cá đuối trời: thân dẹt hình thoi cánh rộng, đuôi roi, vỗ cánh chậm như bơi; lưng chàm sẫm có đốm và
 * viền phát quang. Bay theo vòng lớn giữa các đảo, nghiêng theo khúc quẹo.
 */
const RAY_FRAG_SHAPE = /* glsl */ `
  // x: sải cánh -0.5..0.5, y: dọc thân (0.5 đầu, -0.5 đuôi)
  float rayShape(vec2 p){
    float body = 1.0 - smoothstep(0.0, 0.02, abs(p.x) - (0.5 - abs(p.y + 0.06) * 1.05) * (p.y > -0.06 ? 1.0 : 0.85));
    float front = step(p.y, 0.32 - abs(p.x) * 0.25);
    float tail = step(abs(p.x), 0.012) * step(p.y, -0.2);
    return max(body * front, tail);
  }
`;
export function SkyRays({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const paths = useMemo(() => {
    const rand = rng(31337);
    return Array.from({ length: count }, (_, i) => ({
      cx: (rand() - 0.5) * 60 - 5, cz: (rand() - 0.5) * 70 + 15, r: 22 + rand() * 40, y: 9 + rand() * 18,
      speed: (0.035 + rand() * 0.03) * (i % 2 ? 1 : -1), ph: rand() * 6.28, bob: rand() * 6.28, s: 3.2 + rand() * 3.5,
    }));
  }, [count]);
  const { geo, mat } = useMemo(() => {
    const geo = new PlaneGeometry(1, 1.6, 24, 16);
    geo.rotateX(-Math.PI / 2); // nằm ngang, đầu hướng -z
    const ph = new Float32Array(count);
    paths.forEach((p, i) => { ph[i] = p.ph; });
    geo.setAttribute('aPh', new InstancedBufferAttribute(ph, 1));
    const mat = new ShaderMaterial({
      side: DoubleSide, transparent: true, fog: true,
      uniforms: { ...FOG(), uTime: envTime, uGlow: glowU, uDay: dayU },
      vertexShader: /* glsl */ `
        attribute float aPh; varying vec2 vP; varying float vFlap; uniform float uTime;
        #include <fog_pars_vertex>
        void main(){
          vP = vec2(position.x, -position.z / 1.6);
          vec3 p = position;
          float ax = abs(p.x);
          float flap = sin(uTime * 1.1 + aPh * 3.0 - ax * 2.5);
          p.y += flap * pow(ax, 1.4) * 0.55;
          p.y += sin(uTime * 2.0 + aPh - p.z * 3.0) * 0.04 * smoothstep(-0.3, -0.8, -p.z); // đuôi uốn
          vFlap = flap;
          vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP; varying float vFlap; uniform float uTime; uniform float uGlow; uniform float uDay;
        ${NOISE_GLSL}
        ${RAY_FRAG_SHAPE}
        #include <fog_pars_fragment>
        void main(){
          float m = rayShape(vP);
          if (m < 0.5) discard;
          float ax = abs(vP.x);
          // lưng: chàm sẫm pha lam, sáng dần theo nắng; đốm và vạch phát quang theo cặp đối xứng
          vec3 base = mix(vec3(0.03, 0.05, 0.13), vec3(0.16, 0.27, 0.42), uDay) * (0.85 + 0.15 * vFlap);
          vec2 q = vec2(ax * 9.0, vP.y * 7.0);
          float spots = smoothstep(0.42, 0.1, length(fract(q) - 0.5)) * step(0.55, hash(floor(q))) * step(ax, 0.42);
          float stripe = smoothstep(0.03, 0.0, abs(vP.y - 0.05 - ax * 0.35)) * step(ax, 0.4);
          float edge = smoothstep(0.06, 0.0, (0.5 - abs(vP.y + 0.06) * 1.05) - ax) * step(-0.25, vP.y);
          vec3 glow = vec3(0.25, 1.6, 2.0) * (spots * 0.9 + stripe * 0.8) + vec3(1.3, 0.45, 1.8) * edge * 0.9;
          float tail = step(vP.y, -0.2) * step(ax, 0.02);
          glow += vec3(0.3, 1.4, 2.0) * tail * (0.5 + 0.5 * sin(vP.y * 40.0 - uTime * 4.0));
          vec3 col = base + glow * (0.25 + uGlow * 0.9);
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }`,
    });
    return { geo, mat };
  }, [count, paths]);
  const o = useMemo(() => new Object3D(), []);
  const tmp = useMemo(() => new Vector3(), []);
  useFrame((s) => {
    const m = ref.current;
    if (!m) return;
    const t = s.clock.elapsedTime;
    paths.forEach((p, i) => {
      const a = p.ph + t * p.speed;
      const x = p.cx + Math.cos(a) * p.r;
      const z = p.cz + Math.sin(a) * p.r * 0.7;
      const y = p.y + Math.sin(t * 0.3 + p.bob) * 2.2;
      // hướng bay = đạo hàm quỹ đạo
      tmp.set(-Math.sin(a) * p.r * Math.sign(p.speed), 0, Math.cos(a) * p.r * 0.7 * Math.sign(p.speed));
      o.position.set(x, y, z);
      o.rotation.set(0, Math.atan2(-tmp.x, -tmp.z), 0);
      o.rotateZ(-Math.sign(p.speed) * 0.28 + Math.sin(t * 0.4 + p.bob) * 0.08);
      o.rotateX(Math.cos(t * 0.3 + p.bob) * 0.12);
      o.scale.set(p.s, p.s, p.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  if (!count) return null;
  return <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false} />;
}

/** Bướm đêm phát quang: hai cánh vỗ nhanh, bay vòng quanh các điểm trong rừng và quanh cây cổ thụ. */
export function LumenMoths({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const anchors = useMemo(() => {
    const rand = rng(4242);
    const forest = ISLANDS.filter((i) => i.id === 'E' || i.id === 'F' || i.id === 'A' || i.id === 'G' || i.id === 'H');
    return Array.from({ length: count }, (_, i) => {
      if (i % 4 === 0) {
        const t = TREES[i % TREES.length];
        const a = rand() * 6.28; const r = 2 + rand() * t.h * 0.5;
        return [t.x + Math.cos(a) * r, t.y + 1.2 + rand() * 3.5, t.z + Math.sin(a) * r] as const;
      }
      const isl = forest[Math.floor(rand() * forest.length * 0.999)];
      const a = rand() * 6.28; const r = Math.sqrt(rand()) * isl.r * 0.9;
      return [isl.x + Math.cos(a) * r, isl.y + 0.6 + rand() * 2.6, isl.z + Math.sin(a) * r] as const;
    });
  }, [count]);
  const { geo, mat } = useMemo(() => {
    const L = new PlaneGeometry(0.16, 0.13); L.translate(-0.08, 0, 0);
    const R = new PlaneGeometry(0.16, 0.13); R.translate(0.08, 0, 0);
    L.rotateX(-Math.PI / 2); R.rotateX(-Math.PI / 2);
    const geo = mergeGeometries([L, R])!;
    const rand = rng(77);
    const bio = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const c = BIO_COLORS[[0, 2, 3, 1][i % 4]];
      bio.set([c[0], c[1], c[2], rand()], i * 4);
    }
    geo.setAttribute('aBio', new InstancedBufferAttribute(bio, 4));
    const mat = new ShaderMaterial({
      side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: envTime, uGlow: glowU },
      vertexShader: /* glsl */ `
        attribute vec4 aBio; varying vec3 vCol; varying vec2 vUv; varying float vA; uniform float uTime; uniform float uGlow;
        void main(){
          vCol = aBio.rgb; float s = aBio.a; vUv = uv;
          vec3 p = position;
          float side = sign(p.x);
          float flap = sin(uTime * (14.0 + s * 8.0) + s * 40.0) * 0.9 + 0.3;
          float c = cos(flap); float sn = sin(flap);
          p = vec3(side * abs(p.x) * c, abs(p.x) * sn, p.z);
          // bay vòng ngẫu nhiên quanh điểm neo
          float t = uTime * (0.35 + s * 0.4) + s * 50.0;
          vec3 off = vec3(sin(t) * 1.4 + sin(t * 2.3) * 0.4, sin(t * 1.7) * 0.5, cos(t * 0.9) * 1.4);
          vec3 vel = normalize(vec3(cos(t) * 1.4 + cos(t * 2.3) * 0.92, 0.0, -sin(t * 0.9) * 1.26) + 1e-4);
          float yaw = atan(vel.x, vel.z);
          mat2 r = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw));
          p.xz = r * p.xz;
          vec4 base = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec4 wp = vec4(base.xyz + off + p * 1.6, 1.0);
          vA = (0.12 + uGlow * 0.9);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol; varying vec2 vUv; varying float vA;
        void main(){
          vec2 c = vUv - vec2(0.5, 0.5);
          float wing = smoothstep(0.5, 0.35, length(c * vec2(1.0, 1.25)));
          float eye = smoothstep(0.16, 0.05, length(c - vec2(0.0, 0.08)));
          float a = (wing * 0.45 + eye * 1.1) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vCol * a, 1.0);
        }`,
    });
    return { geo, mat };
  }, [count]);
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    anchors.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
    done.current = geo;
  });
  if (!count) return null;
  return <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false} />;
}

/** Cột sáng xuyên tán rừng: nắng vàng xanh ban ngày, ánh trăng lam nhạt ban đêm. */
export function ForestShafts({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const spots = useMemo(() => {
    const rand = rng(909);
    const isl = ISLANDS.filter((i) => i.id === 'E' || i.id === 'F');
    return Array.from({ length: count }, (_, k) => {
      const I = isl[k % isl.length];
      const a = rand() * 6.28; const r = Math.sqrt(rand()) * I.r * 0.8;
      return { x: I.x + Math.cos(a) * r, y: I.y, z: I.z + Math.sin(a) * r, w: 1.2 + rand() * 1.8, rot: rand() * 3.14 };
    });
  }, [count]);
  const { geo, mat } = useMemo(() => {
    const a = new PlaneGeometry(1, 10, 1, 1); a.translate(0, 5, 0);
    const b = a.clone(); b.rotateY(Math.PI / 2);
    const geo = mergeGeometries([a, b])!;
    geo.translate(0, 0, 0);
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
      uniforms: { uTime: envTime, uDay: { value: 1 } },
      vertexShader: /* glsl */ `varying vec2 vUv; varying float vSeed; void main(){ vUv = uv; vSeed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying float vSeed; uniform float uTime; uniform float uDay;
        void main(){
          float across = smoothstep(0.5, 0.0, abs(vUv.x - 0.5));
          float along = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          float dust = 0.75 + 0.25 * sin(vUv.y * 30.0 + uTime * 0.6 + vSeed * 9.0) * sin(vUv.x * 17.0 - uTime * 0.3);
          float flick = 0.7 + 0.3 * sin(uTime * 0.25 + vSeed * 5.0);
          vec3 col = mix(vec3(0.35, 0.55, 0.85), vec3(1.0, 0.92, 0.6), uDay);
          gl_FragColor = vec4(col * across * along * dust * flick * mix(0.06, 0.11, uDay), 1.0);
        }`,
    });
    return { geo, mat };
  }, []);
  const done = useRef<unknown>(null);
  useFrame(() => {
    mat.uniforms.uDay.value = sky.day;
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    spots.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.rotation.set(0.32, s.rot, 0.18);
      o.scale.set(s.w, 1, s.w);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    done.current = geo;
  });
  if (!count) return null;
  return <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false} renderOrder={4} />;
}
