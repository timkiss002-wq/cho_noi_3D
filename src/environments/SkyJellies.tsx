import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedMesh, Object3D, PlaneGeometry, ShaderMaterial, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ISLANDS, MOTHER_TREE } from './layout';
import { envTime, glowU, rng } from './shared';
import { BIO_COLORS, FOG } from './Bioluminescence';

/**
 * "Đèn mây": sinh vật trôi lơ lửng giữa các đảo, thân hình chuông trong suốt co bóp nhịp nhàng,
 * kéo theo các dải tua sáng. Thiết kế gốc; ban ngày gần như trong suốt, ban đêm phát sáng.
 * Toàn bộ chuyển động (trôi, co bóp, tua uốn) chạy trên GPU nên chỉ 1 draw call.
 */

export interface JellyAnchor { x: number; y: number; z: number; s: number }

/** Điểm neo: lơ lửng phía trên các đảo (cao hơn mái nhà) và quanh cây mẹ ở phía bắc. */
export function jellyAnchors(count: number, seed = 5150): JellyAnchor[] {
  const rand = rng(seed);
  const out: JellyAnchor[] = [];
  const isl = ISLANDS.filter((i) => i.id !== 'V');
  for (let k = 0; k < count; k++) {
    if (k % 4 === 3) {
      const a = rand() * 6.28; const r = 14 + rand() * 26;
      out.push({ x: MOTHER_TREE.x + Math.cos(a) * r, y: 14 + rand() * 26, z: MOTHER_TREE.z + Math.sin(a) * r, s: 1.4 + rand() * 1.8 });
      continue;
    }
    const I = isl[Math.floor(rand() * isl.length * 0.999)];
    const a = rand() * 6.28; const r = Math.sqrt(rand()) * (I.r + 8);
    out.push({ x: I.x + Math.cos(a) * r, y: I.y + 9 + rand() * 12, z: I.z + Math.sin(a) * r, s: 0.7 + rand() * 1.1 });
  }
  return out;
}

function jellyGeometry() {
  const parts = [];
  // chuông: nửa cầu trên, hơi dẹt
  const dome = new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
  dome.scale(1, 0.72, 1);
  const n = dome.attributes.position.count;
  const kd = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { kd[i * 2] = 0; kd[i * 2 + 1] = dome.attributes.position.getY(i) / 0.72; }
  dome.setAttribute('aK', new BufferAttribute(kd, 2));
  parts.push(dome.toNonIndexed());
  // tua: 7 dải dài + 4 dải ngắn xoăn ở giữa
  for (let j = 0; j < 11; j++) {
    const inner = j >= 7;
    const len = inner ? 1.6 : 3.2 + (j % 3) * 0.7;
    const t = new PlaneGeometry(inner ? 0.22 : 0.09, len, 1, 14);
    t.translate(0, -len / 2, 0);
    const a = (j / (inner ? 4 : 7)) * Math.PI * 2 + (inner ? 0.4 : 0);
    t.rotateY(a + Math.PI / 2);
    const rr = inner ? 0.25 : 0.78;
    t.translate(Math.cos(a) * rr, 0.05, Math.sin(a) * rr);
    const m = t.attributes.position.count;
    const k = new Float32Array(m * 2);
    for (let i = 0; i < m; i++) { k[i * 2] = inner ? 2 : 1; k[i * 2 + 1] = -t.attributes.position.getY(i) / len; }
    t.setAttribute('aK', new BufferAttribute(k, 2));
    // đồng bộ thuộc tính với chuông
    parts.push(t.toNonIndexed());
  }
  return mergeGeometries(parts)!;
}

export function SkyJellies({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const anchors = useMemo(() => jellyAnchors(count), [count]);
  const { geo, mat } = useMemo(() => {
    const geo = jellyGeometry();
    const rand = rng(31);
    const bio = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const c = BIO_COLORS[[0, 1, 3, 0, 2][i % 5]];
      bio.set([c[0], c[1], c[2], rand()], i * 4);
    }
    geo.setAttribute('aBio', new InstancedBufferAttribute(bio, 4));
    const mat = new ShaderMaterial({
      side: DoubleSide, transparent: true, depthWrite: false, blending: AdditiveBlending, fog: true,
      uniforms: { ...FOG(), uTime: envTime, uGlow: glowU },
      vertexShader: /* glsl */ `
        attribute vec4 aBio; attribute vec2 aK;
        varying vec3 vCol; varying vec2 vK; varying float vFres; varying float vPulse; varying vec2 vUv;
        uniform float uTime;
        #include <fog_pars_vertex>
        void main(){
          vCol = aBio.rgb; vK = aK; vUv = uv;
          float s = aBio.a;
          float ph = uTime * (1.1 + s * 0.6) + s * 40.0;
          float pulse = sin(ph);
          vPulse = pulse;
          vec3 p = position;
          if (aK.x < 0.5) {
            // chuông co bóp: hẹp lại + cao lên khi đẩy nước
            float rim = 1.0 - aK.y;
            p.xz *= 1.0 - 0.16 * pulse * (0.4 + rim);
            p.y *= 1.0 + 0.12 * pulse;
          } else {
            float t = aK.y;
            float lag = ph - t * 3.0;
            p.x += sin(lag + s * 9.0 + p.z * 2.0) * 0.28 * t;
            p.z += cos(lag * 0.8 + s * 5.0 + p.x * 2.0) * 0.28 * t;
            p.y *= 1.0 - 0.08 * sin(lag);
            if (aK.x > 1.5) { p.x += sin(t * 9.0 + uTime * 1.5) * 0.12 * t; p.z += cos(t * 9.0 + uTime * 1.3) * 0.12 * t; }
          }
          // trôi chậm: vòng lớn + nhấp nhô theo nhịp đẩy
          vec4 base = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sc = length((instanceMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          float tt = uTime * (0.03 + s * 0.03) + s * 60.0;
          vec3 drift = vec3(sin(tt) * 5.0, sin(uTime * 0.25 + s * 20.0) * 1.2 + max(pulse, 0.0) * 0.25, cos(tt * 0.8) * 5.0);
          vec4 wp = vec4(base.xyz + drift + p * sc, 1.0);
          vec4 mvPosition = viewMatrix * wp;
          vec3 n = normalize(mat3(viewMatrix) * normalize(position));
          vFres = aK.x < 0.5 ? 1.0 - abs(dot(n, normalize(-mvPosition.xyz))) : 0.0;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol; varying vec2 vK; varying float vFres; varying float vPulse; varying vec2 vUv;
        uniform float uTime; uniform float uGlow;
        #include <fog_pars_fragment>
        void main(){
          float a;
          vec3 col = vCol;
          if (vK.x < 0.5) {
            float h = vK.y; // 0 vành → 1 đỉnh
            float rim = pow(vFres, 2.2) * 0.9;
            float ribs = pow(abs(sin(vUv.x * 6.2831 * 4.0)), 24.0) * 0.35 * (1.0 - h);
            float core = smoothstep(0.55, 1.0, h) * (0.5 + 0.3 * vPulse);
            float edge = smoothstep(0.12, 0.0, h) * 0.9;
            a = 0.05 + rim + ribs + core + edge;
            col = mix(vCol, vec3(1.0, 0.95, 0.9), core * 0.35);
          } else {
            float t = vK.y;
            float side = smoothstep(0.5, 0.0, abs(vUv.x - 0.5));
            float bead = pow(0.5 + 0.5 * sin(t * 26.0 - uTime * 3.0), 8.0);
            a = side * (0.25 + bead * 0.7) * smoothstep(1.0, 0.55, t);
          }
          a *= 0.06 + uGlow * 0.85;
          gl_FragColor = vec4(col * a, 1.0);
          #include <fog_fragment>
        }`,
    });
    return { geo, mat };
  }, [count]);
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    anchors.forEach((v, i) => { o.position.set(v.x, v.y, v.z); o.scale.setScalar(v.s); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
    done.current = geo;
  });
  if (!count) return null;
  return <instancedMesh ref={ref} args={[geo, mat, count]} frustumCulled={false} />;
}
