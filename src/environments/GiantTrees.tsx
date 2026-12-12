import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, ShaderMaterial, type Group } from 'three';
import { GIANT_TREE, SMALL_TREES, ISLANDS } from './layout';
import { envTime, flat, rng } from './shared';

const LEAF = ['#2f5d4a', '#3a6b52', '#2b5560'];

/** Cây cổ thụ khổng lồ: rễ lồi, thân xoắn, tán nhiều tầng, dây leo phát sáng; tán lay rất chậm. */
function GiantTree() {
  const { x, z, trunkR, height } = GIANT_TREE;
  const canopy = useRef<Group>(null);
  const parts = useMemo(() => {
    const rand = rng(7);
    const roots = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * Math.PI * 2 + rand() * 0.3, l: 2 + rand() * 1.4 }));
    const blobs = Array.from({ length: 9 }, () => {
      const a = rand() * Math.PI * 2;
      const d = 1.5 + rand() * 3.4;
      return { x: Math.cos(a) * d, y: height - 0.5 + rand() * 2.6, z: Math.sin(a) * d, s: 1.8 + rand() * 1.6, c: LEAF[Math.floor(rand() * 3)] };
    });
    const vines = Array.from({ length: 14 }, () => {
      const a = rand() * Math.PI * 2;
      const d = 1.8 + rand() * 3.2;
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, l: 1.5 + rand() * 2.8, top: height - 0.6 + rand() * 0.8 };
    });
    return { roots, blobs, vines };
  }, [height]);
  useFrame((s) => {
    if (canopy.current) {
      const t = s.clock.elapsedTime;
      canopy.current.rotation.z = Math.sin(t * 0.35) * 0.012;
      canopy.current.rotation.x = Math.cos(t * 0.27) * 0.01;
    }
  });
  return (
    <group position={[x, 0, z]}>
      {parts.roots.map((r, i) => (
        <mesh key={i} position={[Math.cos(r.a) * trunkR * 1.1, 0.25, Math.sin(r.a) * trunkR * 1.1]} rotation={[0, -r.a, Math.PI / 2 - 0.35]} castShadow material={flat('#5a4334')}>
          <coneGeometry args={[0.42, r.l, 5]} />
        </mesh>
      ))}
      <mesh position={[0, height * 0.35, 0]} castShadow material={flat('#5e4636')}>
        <cylinderGeometry args={[trunkR * 0.75, trunkR * 1.15, height * 0.7, 8]} />
      </mesh>
      <mesh position={[0.2, height * 0.78, 0.1]} rotation={[0, 0, 0.12]} castShadow material={flat('#5e4636')}>
        <cylinderGeometry args={[trunkR * 0.45, trunkR * 0.75, height * 0.35, 7]} />
      </mesh>
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} position={[Math.cos(a) * 1.4, height * 0.8, Math.sin(a) * 1.4]} rotation={[Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]} castShadow material={flat('#5e4636')}>
          <cylinderGeometry args={[0.18, 0.32, 3.2, 5]} />
        </mesh>
      ))}
      <group ref={canopy}>
        {parts.blobs.map((b, i) => (
          <mesh key={i} position={[b.x, b.y, b.z]} scale={[b.s, b.s * 0.7, b.s]} castShadow material={flat(b.c)}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
        ))}
        {parts.vines.map((v, i) => (
          <group key={i} position={[v.x, v.top - v.l / 2, v.z]}>
            <mesh material={flat('#2f6b62')}>
              <cylinderGeometry args={[0.02, 0.02, v.l, 3]} />
            </mesh>
            <mesh position={[0, -v.l / 2, 0]}>
              <sphereGeometry args={[0.07, 6, 5]} />
              <meshBasicMaterial color={[0.4, 1.6, 2.2]} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

/** Cây nhỏ (thông/đào) lay theo gió, mỗi cây lệch pha. */
function SmallTree({ x, y, z, s, kind, phase }: { x: number; y: number; z: number; s: number; kind: number; phase: number }) {
  const top = useRef<Group>(null);
  useFrame((st) => {
    if (top.current) top.current.rotation.z = Math.sin(st.clock.elapsedTime * 0.9 + phase) * 0.04;
  });
  const leaf = kind === 0 ? '#e39ab8' : kind === 1 ? '#3d6e4f' : '#6a5aa8';
  return (
    <group position={[x, y, z]} scale={s}>
      <mesh position={[0, 0.9, 0]} castShadow material={flat('#5a4334')}>
        <cylinderGeometry args={[0.12, 0.2, 1.8, 6]} />
      </mesh>
      <group ref={top} position={[0, 1.6, 0]}>
        {kind === 1 ? (
          [0, 0.7, 1.3].map((yy, i) => (
            <mesh key={i} position={[0, yy + 0.4, 0]} castShadow material={flat(leaf)}>
              <coneGeometry args={[1.1 - i * 0.28, 1.1, 7]} />
            </mesh>
          ))
        ) : (
          [[0, 0.6, 0, 1], [0.55, 0.3, 0.2, 0.7], [-0.5, 0.35, -0.2, 0.75], [0.1, 1.1, -0.1, 0.65]].map(([a, b, c, r], i) => (
            <mesh key={i} position={[a, b, c]} scale={r} castShadow material={flat(leaf)}>
              <icosahedronGeometry args={[0.9, 0]} />
            </mesh>
          ))
        )}
      </group>
    </group>
  );
}

/** Tia sáng giả thể tích: các chóp nón trong suốt cộng sáng, nhạt dần theo chiều dài, chập chờn nhẹ. */
function LightRays() {
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2,
    uniforms: { uTime: envTime, uColor: { value: new Color('#ffd7a0') } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform float uTime; uniform vec3 uColor;
      void main(){
        float along = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.6, vUv.y);
        float bands = 0.6 + 0.4*sin(vUv.x*40.0 + uTime*0.6);
        float flick = 0.8 + 0.2*sin(uTime*0.7 + vUv.x*6.0);
        gl_FragColor = vec4(uColor, along * bands * flick * 0.07);
      }`,
  }), []);
  const { x, z, height } = GIANT_TREE;
  return (
    <group position={[x, height * 0.55, z]}>
      {[[-0.6, 2.2, 0.35], [0.4, 2.8, 0.5], [1.4, 1.8, 0.3], [-1.6, 2.5, 0.45]].map(([ox, oz, r], i) => (
        <mesh key={i} material={mat} position={[ox + 1.5, -1.6, oz]} rotation={[0.35, 0, -0.55]}>
          <coneGeometry args={[r * 3, 9, 10, 1, true]} />
        </mesh>
      ))}
    </group>
  );
}

export function GiantTrees({ low }: { low: boolean }) {
  return (
    <group>
      <GiantTree />
      {SMALL_TREES.map(([x, z, s], i) => {
        const isl = ISLANDS.find((is) => Math.hypot(x - is.x, z - is.z) < is.r)!;
        return <SmallTree key={i} x={x} y={isl.y} z={z} s={s} kind={i % 3} phase={i * 1.7} />;
      })}
      {!low && <LightRays />}
    </group>
  );
}
