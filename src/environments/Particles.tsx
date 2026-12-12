import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, InstancedMesh, MeshBasicMaterial, Object3D, ShaderMaterial, type Points } from 'three';
import { GIANT_TREE } from './layout';
import { envTime, rng } from './shared';

/** Đèn trời bay lên chậm rồi quay vòng (instanced, cập nhật ma trận mỗi khung, ~40 chiếc). */
export function FloatingLanterns({ count }: { count: number }) {
  const ref = useRef<InstancedMesh>(null);
  const data = useMemo(() => {
    const rand = rng(99);
    return Array.from({ length: count }, () => ({
      x: (rand() - 0.5) * 70, z: -10 + (rand() - 0.5) * 60, y0: rand() * 30 - 6, speed: 0.25 + rand() * 0.35, ph: rand() * 6.28, s: 0.6 + rand() * 0.6,
    }));
  }, [count]);
  const mat = useMemo(() => new MeshBasicMaterial({ color: new Color(2.2, 0.95, 0.35), toneMapped: false }), []);
  const o = useMemo(() => new Object3D(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const m = ref.current;
    if (!m) return;
    data.forEach((d, i) => {
      const y = ((d.y0 + t * d.speed + 10) % 40) - 10;
      o.position.set(d.x + Math.sin(t * 0.3 + d.ph) * 0.8, y, d.z + Math.cos(t * 0.25 + d.ph) * 0.8);
      o.rotation.set(Math.sin(t + d.ph) * 0.08, t * 0.2 + d.ph, 0);
      o.scale.setScalar(d.s);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, mat, count]} frustumCulled={false}>
      <cylinderGeometry args={[0.22, 0.16, 0.42, 6]} />
    </instancedMesh>
  );
}

function pointsMaterial(vertex: string, color: [number, number, number], size: number) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { uTime: envTime, uColor: { value: new Color(...color) }, uSize: { value: size } },
    vertexShader: vertex,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5, 0.0, d); a = a*a;
        gl_FragColor = vec4(uColor * (1.0 + a), a * vA); }`,
  });
}

/** Đom đóm: mỗi con bay theo đường Lissajous riêng, nhấp nháy lệch pha (toàn bộ tính trên GPU). */
export function Fireflies({ count }: { count: number }) {
  const ref = useRef<Points>(null);
  const { geo, mat } = useMemo(() => {
    const rand = rng(5);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // tập trung quanh chợ, cây cổ thụ và bờ sông
      const zone = rand();
      const cx = zone < 0.4 ? GIANT_TREE.x : zone < 0.7 ? 0 : -2;
      const cz = zone < 0.4 ? GIANT_TREE.z : zone < 0.7 ? 3 : 9;
      pos[i * 3] = cx + (rand() - 0.5) * 18;
      pos[i * 3 + 1] = 0.4 + rand() * 3.5;
      pos[i * 3 + 2] = cz + (rand() - 0.5) * 12;
      seed[i * 3] = rand(); seed[i * 3 + 1] = rand(); seed[i * 3 + 2] = rand();
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 3));
    const mat = pointsMaterial(/* glsl */ `
      attribute vec3 aSeed; uniform float uTime; uniform float uSize; varying float vA;
      void main(){
        float t = uTime * (0.3 + aSeed.x*0.4);
        vec3 p = position + vec3(sin(t + aSeed.y*6.28)*1.2, sin(t*1.3 + aSeed.z*6.28)*0.5, cos(t*0.8 + aSeed.x*6.28)*1.2);
        vA = pow(0.5 + 0.5*sin(uTime*(1.5+aSeed.y*2.0) + aSeed.z*20.0), 2.0);
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_PointSize = uSize / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`, [0.75, 1.0, 0.45], 120);
    return { geo, mat };
  }, [count]);
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

/** Hạt sáng xanh tím xoay chậm quanh cây cổ thụ. */
export function GlowParticles({ count }: { count: number }) {
  const ref = useRef<Points>(null);
  const { geo, mat } = useMemo(() => {
    const rand = rng(77);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = 2 + rand() * 6;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 1 + rand() * 11;
      pos[i * 3 + 2] = Math.sin(a) * r;
      seed[i * 3] = rand(); seed[i * 3 + 1] = rand(); seed[i * 3 + 2] = rand();
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 3));
    const mat = pointsMaterial(/* glsl */ `
      attribute vec3 aSeed; uniform float uTime; uniform float uSize; varying float vA;
      void main(){
        vec3 p = position; p.y += sin(uTime*0.4 + aSeed.x*6.28)*0.4;
        vA = 0.35 + 0.35*sin(uTime*0.9 + aSeed.y*12.0);
        vec4 mv = modelViewMatrix * vec4(p,1.0);
        gl_PointSize = uSize * (0.5 + aSeed.z) / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`, [0.55, 0.6, 1.0], 70);
    return { geo, mat };
  }, [count]);
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * 0.05; });
  return <points ref={ref} geometry={geo} material={mat} position={[GIANT_TREE.x, 0, GIANT_TREE.z]} frustumCulled={false} />;
}
