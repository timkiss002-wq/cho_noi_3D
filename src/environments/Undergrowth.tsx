import { useMemo, useRef } from 'react';
import { cullInstances } from './instanceCull';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, DoubleSide, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Object3D, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { dayU, envTime, glowU, rng, sky } from './shared';
import { BIO_COLORS, FOG, forestBiased, inForest } from './Bioluminescence';
import { player } from '../characters/playerState';
import { FOOTBRIDGE, ISLANDS, RIVER, SKY_LAKE } from './layout';

/**
 * Tầng thực vật dưới tán (đợt 3):
 *  - FanLeaves: khóm lá quạt to bản, cong, có gân giữa; được chiếu sáng theo mặt trời, đêm gân ánh lam ngọc.
 *  - CoilTorches: "đuốc xoắn" — dải lá xoắn ốc cao, cam hồng phát sáng ở mép; khi người chơi lại gần thì
 *    cuộn tròn rụt xuống đất rồi từ từ vươn lên lại khi đi xa (trạng thái giữ trên CPU, dễ chịu như sinh vật thật).
 */

/** Một lá: dải cong hình thuyền dài, thon hai đầu; aL = vị trí dọc lá 0..1, aW = ngang -1..1. */
function leafGeometry(len: number, width: number, seg = 10) {
  const pos: number[] = []; const L: number[] = []; const W: number[] = []; const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * width * (1 - t * 0.25);
    // lá vươn ra rồi rủ xuống (parabol), mép hơi cụp lên tạo lòng thuyền
    const x = t * len;
    const y = Math.sin(t * Math.PI * 0.9) * len * 0.35 - t * t * len * 0.28;
    for (const s of [-1, 0, 1]) {
      pos.push(x, y + Math.abs(s) * w * 0.25, s * w);
      L.push(t); W.push(s);
    }
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 3;
    const b = a + 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aL', new BufferAttribute(new Float32Array(L), 1));
  g.setAttribute('aW', new BufferAttribute(new Float32Array(W), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function fanClump(seed: number) {
  const rand = rng(seed);
  const parts: BufferGeometry[] = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const g = leafGeometry(0.9 + rand() * 0.7, 0.2 + rand() * 0.1);
    g.rotateZ(0.25 + rand() * 0.35);
    g.rotateY((i / n) * Math.PI * 2 + rand() * 0.4);
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

export function FanLeaves({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const pts = useMemo(() => forestBiased(count, 2718), [count]);
  const { geo, mat } = useMemo(() => {
    const geo = fanClump(11);
    const rand = rng(3);
    const tint = new Float32Array(pts.length * 4);
    for (let i = 0; i < pts.length; i++) tint.set([0.85 + rand() * 0.3, 0.85 + rand() * 0.3, 0.8 + rand() * 0.4, rand()], i * 4);
    geo.setAttribute('aTint', new InstancedBufferAttribute(tint, 4));
    const mat = new ShaderMaterial({
      side: DoubleSide, fog: true,
      uniforms: { ...FOG(), uTime: envTime, uGlow: glowU, uDay: dayU, uSun: { value: sky.sunDir } },
      vertexShader: /* glsl */ `
        attribute float aL; attribute float aW; attribute vec4 aTint;
        varying float vL; varying float vW; varying vec3 vN; varying vec4 vTint;
        uniform float uTime;
        #include <fog_pars_vertex>
        void main(){
          vL = aL; vW = aW; vTint = aTint;
          vec3 p = position;
          p.y += sin(uTime * 1.1 + aTint.w * 30.0 + aL * 2.0) * 0.05 * aL * aL;
          vN = normalize(mat3(modelMatrix * instanceMatrix) * normal);
          vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying float vL; varying float vW; varying vec3 vN; varying vec4 vTint;
        uniform float uTime; uniform float uGlow; uniform float uDay; uniform vec3 uSun;
        #include <fog_pars_fragment>
        void main(){
          vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
          float diff = max(dot(n, normalize(uSun)), 0.0);
          float sss = pow(max(dot(-n, normalize(uSun)), 0.0), 2.0) * 0.5; // ánh xuyên lá
          vec3 leaf = mix(vec3(0.07, 0.24, 0.17), vec3(0.2, 0.5, 0.33), vL) * vTint.rgb;
          float rib = smoothstep(0.12, 0.0, abs(vW)) ;
          float veins = pow(abs(sin((vL * 6.0 - abs(vW) * 2.0) * 3.14159)), 30.0) * (1.0 - rib) * smoothstep(0.1, 0.4, vL);
          vec3 col = leaf * (0.28 + (diff * 0.9 + sss) * uDay) + vec3(0.35, 0.5, 0.25) * rib * 0.18 * uDay;
          col += (vec3(0.2, 1.4, 1.6) * (rib * 0.45 + veins * 0.2) + vec3(0.8, 0.4, 1.6) * smoothstep(0.85, 1.0, vL) * 0.4)
                 * max(uGlow - 0.3, 0.0) * 0.9;
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }`,
    });
    return { geo, mat };
  }, [pts]);
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D();
    const rand = rng(91);
    pts.forEach(([x, y, z], i) => {
      const s = inForest(x, z) ? 0.9 + rand() * 1.3 : 0.6 + rand() * 0.5;
      o.position.set(x, y - 0.03, z);
      o.rotation.set(0, rand() * 6.28, 0);
      o.scale.setScalar(s);
      o.updateMatrix();
      ref.current!.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    cullInstances(ref.current, { far: 80, pad: 6 });
    done.current = geo;
  });
  if (!count) return null;
  return <instancedMesh ref={ref} args={[geo, mat, pts.length]} frustumCulled={false} castShadow />;
}

/** Dải xoắn ốc: một băng mỏng quấn quanh trục đứng, bán kính nhỏ dần lên ngọn; aH = độ cao 0..1, aE = mép 0..1. */
function coilGeometry(turns = 3.2, h = 1, r0 = 0.16, seg = 90) {
  const pos: number[] = []; const H: number[] = []; const E: number[] = []; const idx: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const a = t * turns * Math.PI * 2;
    const r = r0 * (1 - t * 0.7);
    const w = 0.09 * (1 - t * 0.6) + 0.02;
    const cx = Math.cos(a) * r; const cz = Math.sin(a) * r; const y = t * h;
    // băng nằm theo phương bán kính, hơi nghiêng lên
    pos.push(cx * (1 - w / r0 * 0.6), y - w * 0.3, cz * (1 - w / r0 * 0.6));
    pos.push(cx * (1 + w / r0 * 1.4), y + w * 0.5, cz * (1 + w / r0 * 1.4));
    H.push(t, t); E.push(0, 1);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aH', new BufferAttribute(new Float32Array(H), 1));
  g.setAttribute('aE', new BufferAttribute(new Float32Array(E), 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function CoilTorches({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const pts = useMemo(() => forestBiased(count, 1618), [count]);
  const state = useMemo(() => new Float32Array(pts.length), [pts]);
  const { geo, mat, retract } = useMemo(() => {
    const geo = coilGeometry();
    const retract = new InstancedBufferAttribute(new Float32Array(pts.length), 1);
    geo.setAttribute('aR', retract);
    const rand = rng(17);
    const hue = new Float32Array(pts.length);
    for (let i = 0; i < pts.length; i++) hue[i] = rand();
    geo.setAttribute('aHue', new InstancedBufferAttribute(hue, 1));
    const mat = new ShaderMaterial({
      side: DoubleSide, fog: true,
      uniforms: { ...FOG(), uTime: envTime, uGlow: glowU, uDay: dayU },
      vertexShader: /* glsl */ `
        attribute float aH; attribute float aE; attribute float aR; attribute float aHue;
        varying float vH; varying float vE; varying float vHue; varying float vR;
        uniform float uTime;
        #include <fog_pars_vertex>
        void main(){
          vH = aH; vE = aE; vHue = aHue; vR = aR;
          vec3 p = position;
          // rụt: nén chiều cao, xoắn thêm và thu vào trục
          float k = 1.0 - aR * 0.86;
          float tw = aR * aH * 5.0;
          p.xz = mat2(cos(tw), -sin(tw), sin(tw), cos(tw)) * p.xz * (1.0 + aR * 0.6);
          p.y *= k;
          p.x += sin(uTime * 0.9 + aHue * 20.0) * 0.06 * aH * aH * (1.0 - aR);
          vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying float vH; varying float vE; varying float vHue; varying float vR;
        uniform float uTime; uniform float uGlow; uniform float uDay;
        #include <fog_pars_fragment>
        void main(){
          vec3 warm = mix(vec3(0.95, 0.38, 0.22), vec3(0.95, 0.25, 0.55), vHue);
          vec3 body = mix(vec3(0.35, 0.12, 0.1), warm, vH) * (0.25 + 0.75 * uDay);
          float edge = smoothstep(0.6, 1.0, vE);
          float pulse = pow(0.5 + 0.5 * sin(vH * 18.0 - uTime * 2.2 + vHue * 30.0), 5.0);
          vec3 glow = mix(vec3(1.9, 0.7, 0.3), vec3(0.3, 1.6, 2.0), smoothstep(0.55, 1.0, vH)) * (edge * 0.7 + pulse * 0.4 * edge + smoothstep(0.92, 1.0, vH));
          vec3 col = body + glow * (max(uGlow - 0.15, 0.1) + vR * 1.2);
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }`,
    });
    return { geo, mat, retract };
  }, [pts]);
  const done = useRef<unknown>(null);
  useFrame((_, rawDt) => {
    const m = ref.current;
    if (!m) return;
    if (done.current !== geo) {
      const o = new Object3D();
      const rand = rng(29);
      pts.forEach(([x, y, z], i) => {
        const s = inForest(x, z) ? 1.6 + rand() * 1.6 : 1.0 + rand() * 0.8;
        o.position.set(x, y - 0.02, z);
        o.rotation.set(0, rand() * 6.28, 0);
        o.scale.set(s * 0.9, s, s * 0.9);
        o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
      done.current = geo;
    }
    // rụt nhanh khi người chơi tới gần (0,25 s), vươn lại chậm (~3 s) khi đã đi xa
    const dt = Math.min(rawDt, 0.1);
    let changed = false;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, z] = pts[i];
      const near = Math.abs(player.pos.y - y) < 2 && Math.hypot(player.pos.x - x, player.pos.z - z) < 2.1;
      const target = near ? 1 : 0;
      const cur = state[i];
      if (cur === target) continue;
      const next = near ? Math.min(1, cur + dt * 4) : Math.max(0, cur - dt * 0.35);
      state[i] = next;
      retract.setX(i, next * next * (3 - 2 * next));
      changed = true;
    }
    if (changed) retract.needsUpdate = true;
  });
  if (!count) return null;
  return <instancedMesh ref={ref} args={[geo, mat, pts.length]} frustumCulled={false} />;
}

/**
 * Bào tử tung lên theo bước chân: khi người chơi đi/chạy trên mặt đất, cây cỏ "thở" ra những hạt sáng nhỏ
 * bay lên rồi tắt dần. Ban đêm rõ, ban ngày gần như không thấy. Một bể hạt cố định, cập nhật trên CPU.
 */
export function WakeSpores({ count }: { count: number }) {
  const sim = useMemo(() => ({
    pos: new Float32Array(count * 3), vel: new Float32Array(count * 3), life: new Float32Array(count), max: new Float32Array(count),
    next: 0, acc: 0, rand: rng(606), px: NaN, pz: NaN,
  }), [count]);
  const { geo, mat } = useMemo(() => {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(sim.pos, 3));
    const lifeAttr = new BufferAttribute(new Float32Array(count), 1);
    geo.setAttribute('aLife', lifeAttr);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const c = BIO_COLORS[[0, 1, 0, 2][i % 4]];
      col.set([c[0], c[1], c[2]], i * 3);
    }
    geo.setAttribute('aCol', new BufferAttribute(col, 3));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uGlow: glowU },
      vertexShader: /* glsl */ `
        attribute float aLife; attribute vec3 aCol; varying float vL; varying vec3 vC;
        void main(){
          vL = aLife; vC = aCol;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aLife > 0.0 ? 22.0 * (0.5 + aLife * 0.5) / max(-mv.z, 0.5) * 6.0 : 0.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vL; varying vec3 vC; uniform float uGlow;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d); a = a * a;
          a *= smoothstep(0.0, 0.25, vL) * (0.04 + uGlow * 0.75);
          if (a < 0.003) discard;
          gl_FragColor = vec4(vC * a * 1.4, 1.0);
        }`,
    });
    return { geo, mat };
  }, [count, sim]);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    const { pos, vel, life, max, rand } = sim;
    // tốc độ đo từ độ dời vị trí (player.speed không phải lúc nào cũng được cập nhật)
    const spd = Number.isNaN(sim.px) || dt <= 0 ? 0 : Math.hypot(player.pos.x - sim.px, player.pos.z - sim.pz) / dt;
    sim.px = player.pos.x; sim.pz = player.pos.z;
    const moving = player.grounded && spd > 0.6 && spd < 30;
    if (moving) {
      sim.acc += dt * Math.min(spd, 7) * 5;
      while (sim.acc > 1) {
        sim.acc -= 1;
        const i = sim.next; sim.next = (sim.next + 1) % count;
        const a = rand() * 6.28; const r = 0.15 + rand() * 0.45;
        pos[i * 3] = player.pos.x + Math.cos(a) * r; pos[i * 3 + 1] = player.pos.y + 0.08; pos[i * 3 + 2] = player.pos.z + Math.sin(a) * r;
        vel[i * 3] = Math.cos(a) * (0.2 + rand() * 0.3); vel[i * 3 + 1] = 0.5 + rand() * 0.8; vel[i * 3 + 2] = Math.sin(a) * (0.2 + rand() * 0.3);
        max[i] = 1.8 + rand() * 1.8; life[i] = max[i];
      }
    } else sim.acc = 0;
    const la = geo.attributes.aLife as BufferAttribute;
    for (let i = 0; i < count; i++) {
      if (life[i] <= 0) { (la.array as Float32Array)[i] = 0; continue; }
      life[i] -= dt;
      const k = i * 3;
      vel[k] *= 1 - dt * 0.8; vel[k + 2] *= 1 - dt * 0.8; vel[k + 1] *= 1 - dt * 0.35;
      pos[k] += (vel[k] + Math.sin(life[i] * 3 + i) * 0.15) * dt; pos[k + 1] += vel[k + 1] * dt; pos[k + 2] += vel[k + 2] * dt;
      (la.array as Float32Array)[i] = Math.max(0, life[i] / max[i]);
    }
    la.needsUpdate = true;
    geo.attributes.position.needsUpdate = true;
  });
  if (!count) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/** Vị trí lá súng sáng: dọc hai mép sông (tránh cầu tre) và vòng trong hồ trời. */
export function lilySpots(seed = 4711) {
  const rand = rng(seed);
  const out: { x: number; y: number; z: number; s: number; bud: boolean }[] = [];
  let guard = 0;
  while (out.length < 26 && guard++ < 400) {
    const x = RIVER.minX + 0.6 + rand() * (RIVER.maxX - RIVER.minX - 1.2);
    if (Math.abs(x - FOOTBRIDGE.x) < FOOTBRIDGE.w + 0.6) continue;
    const near = rand() < 0.5;
    const z = near ? RIVER.minZ + 0.3 + rand() * 0.35 : RIVER.maxZ - 0.3 - rand() * 0.35;
    if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.55)) continue;
    out.push({ x, y: RIVER.y + 0.05, z, s: 0.18 + rand() * 0.16, bud: rand() < 0.35 });
  }
  const H = ISLANDS.find((i) => i.id === 'H');
  if (H) for (let k = 0; k < 16; k++) {
    const a = rand() * 6.28; const d = SKY_LAKE.r * (0.35 + rand() * 0.5);
    out.push({ x: SKY_LAKE.x + Math.cos(a) * d, y: H.y + 0.06, z: SKY_LAKE.z + Math.sin(a) * d, s: 0.22 + rand() * 0.2, bud: rand() < 0.4 });
  }
  return out;
}

/** Lá súng có gân và viền phát sáng ban đêm, nụ hoa nhỏ sáng hồng/lam; dập dềnh nhẹ trên mặt nước. */
export function GlowLilies({ on }: { on: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  const spots = useMemo(() => lilySpots(), []);
  const { geo, mat } = useMemo(() => {
    const pad = new CircleGeometry(1, 16, 0.25, Math.PI * 2 - 0.5); pad.rotateX(-Math.PI / 2);
    const pk = new Float32Array(pad.attributes.position.count).fill(0);
    pad.setAttribute('aPart', new BufferAttribute(pk, 1));
    const bud = new IcosahedronGeometry(0.22, 0); bud.scale(1, 1.4, 1); bud.translate(0.05, 0.16, 0.05);
    bud.deleteAttribute('uv'); bud.setAttribute('uv', new BufferAttribute(new Float32Array(bud.attributes.position.count * 2).fill(0.5), 2));
    bud.setAttribute('aPart', new BufferAttribute(new Float32Array(bud.attributes.position.count).fill(1), 1));
    const geo = mergeGeometries([pad.toNonIndexed(), bud])!;
    const rand = rng(12);
    const bio = new Float32Array(spots.length * 4);
    spots.forEach((sp, i) => {
      const c = BIO_COLORS[sp.bud ? [3, 2][i % 2] : 0];
      bio.set([c[0], c[1], c[2], sp.bud ? 1 + rand() : rand()], i * 4);
    });
    geo.setAttribute('aBio', new InstancedBufferAttribute(bio, 4));
    const mat = new ShaderMaterial({
      side: DoubleSide, fog: true,
      uniforms: { ...FOG(), uTime: envTime, uGlow: glowU, uDay: dayU },
      vertexShader: /* glsl */ `
        attribute vec4 aBio; attribute float aPart; varying vec2 vUv; varying vec3 vCol; varying float vPart; varying float vBud;
        uniform float uTime;
        #include <fog_pars_vertex>
        void main(){
          vUv = uv; vCol = aBio.rgb; vPart = aPart; vBud = step(1.0, aBio.a);
          float s = fract(aBio.a);
          vec3 p = position;
          if (aPart > 0.5 && vBud < 0.5) p *= 0.0; // không có nụ
          vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
          wp.y += sin(uTime * 1.3 + s * 30.0 + wp.x) * 0.012;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vCol; varying float vPart; varying float vBud;
        uniform float uGlow; uniform float uDay;
        #include <fog_pars_fragment>
        void main(){
          vec3 col;
          if (vPart > 0.5) {
            col = mix(vec3(0.9, 0.55, 0.75), vCol * 1.6, 0.4 + 0.6 * uGlow);
          } else {
            vec2 c = vUv - 0.5; float r = length(c) * 2.0; float a = atan(c.y, c.x);
            float vein = pow(abs(sin(a * 7.0)), 30.0) * smoothstep(0.15, 0.6, r);
            float rim = smoothstep(0.82, 1.0, r);
            vec3 leaf = mix(vec3(0.07, 0.2, 0.12), vec3(0.12, 0.3, 0.16), r) * (0.35 + 0.65 * uDay);
            col = leaf + vCol * (rim * 0.9 + vein * 0.5) * max(uGlow - 0.25, 0.0) * 1.3;
          }
          gl_FragColor = vec4(col, 1.0);
          #include <fog_fragment>
        }`,
    });
    return { geo, mat };
  }, [spots]);
  const done = useRef<unknown>(null);
  useFrame(() => {
    if (done.current === geo || !ref.current) return;
    const o = new Object3D(); const rand = rng(99);
    spots.forEach((sp, i) => { o.position.set(sp.x, sp.y, sp.z); o.rotation.set(0, rand() * 6.28, 0); o.scale.setScalar(sp.s * 1.25); o.updateMatrix(); ref.current!.setMatrixAt(i, o.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
    cullInstances(ref.current, { far: 90 });
    done.current = geo;
  });
  if (!on) return null;
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} frustumCulled={false} />;
}
