import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, ShaderMaterial, type Group } from 'three';
import { ANCIENT_TREES, GIANT_TREE, SMALL_TREES, ISLANDS } from './layout';
import { AncientTree } from './AncientTree';
import { envTime, flat, rng } from './shared';
import { StaticMerge } from './StaticMerge';

/** Cây nhỏ (thông/đào) lay theo gió, mỗi cây lệch pha. */
export function SmallTree({ x, y, z, s, kind, phase }: { x: number; y: number; z: number; s: number; kind: number; phase: number }) {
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
      <group ref={top} position={[0, 1.6, 0]} userData={{ anim: true }}><StaticMerge>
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
      </StaticMerge></group>
    </group>
  );
}

/**
 * Cây rừng phát sáng (đảo E/F): thân mảnh cong, tán rủ xanh ngọc nhiều tầng, quả sáng treo dưới tán.
 * Thay cho thông/đào của làng để rừng có bản sắc riêng.
 */
function GlowTree({ x, y, z, s, phase }: { x: number; y: number; z: number; s: number; phase: number }) {
  const top = useRef<Group>(null);
  useFrame((st) => {
    if (top.current) top.current.rotation.z = Math.sin(st.clock.elapsedTime * 0.7 + phase) * 0.03;
  });
  const leaf = phase % 2 < 1 ? '#2f7a70' : '#3a6f8c';
  const tiers = [[0, 2.9, 1.25], [0.15, 3.5, 0.95], [-0.1, 4.0, 0.65]];
  return (
    <group position={[x, y, z]} scale={s}>
      <mesh position={[0.1, 1.5, 0]} rotation={[0, 0, -0.06]} castShadow material={flat('#4a3a33')}>
        <cylinderGeometry args={[0.1, 0.2, 3.1, 6]} />
      </mesh>
      <group ref={top} userData={{ anim: true }}><StaticMerge>
        {tiers.map(([ox, yy, r], i) => (
          <mesh key={i} position={[ox, yy, 0]} scale={[r, r * 0.42, r]} castShadow material={flat(leaf)}>
            <icosahedronGeometry args={[1, 1]} />
          </mesh>
        ))}
        {[0, 1, 2, 3, 4, 5].map((k) => {
          const a = (k / 6) * Math.PI * 2 + phase;
          const r = 0.7 + (k % 2) * 0.35;
          return (
            <group key={k} position={[Math.cos(a) * r, 2.45 - (k % 3) * 0.25, Math.sin(a) * r]}>
              <mesh position={[0, 0.25, 0]} material={flat('#2f5f50')}>
                <cylinderGeometry args={[0.01, 0.01, 0.5, 3]} />
              </mesh>
              <mesh>
                <sphereGeometry args={[0.065, 6, 5]} />
                <meshBasicMaterial color={k % 3 ? [0.5, 1.9, 2.3] : [1.6, 1.0, 2.4]} toneMapped={false} />
              </mesh>
            </group>
          );
        })}
      </StaticMerge></group>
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
      <AncientTree x={GIANT_TREE.x} y={0} z={GIANT_TREE.z} trunkR={GIANT_TREE.trunkR} height={GIANT_TREE.height} seed={7} glow={0.35} />
      {ANCIENT_TREES.map((t) => (
        <AncientTree key={t.id} x={t.x} y={ISLANDS.find((i) => i.id === t.island)!.y} z={t.z} trunkR={t.trunkR} height={t.height} seed={t.seed} glow={t.glow} />
      ))}
      {SMALL_TREES.map(([x, z, s], i) => {
        const isl = ISLANDS.find((is) => Math.hypot(x - is.x, z - is.z) < is.r)!;
        if (isl.id === 'E' || isl.id === 'F') return <GlowTree key={i} x={x} y={isl.y} z={z} s={s * 0.9} phase={i * 1.7} />;
        return <SmallTree key={i} x={x} y={isl.y} z={z} s={s} kind={i % 3} phase={i * 1.7} />;
      })}
      {!low && <LightRays />}
    </group>
  );
}
