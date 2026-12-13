import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CylinderGeometry, DoubleSide, type BufferGeometry, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SignBoard } from '../components/TextSprite';
import { ISLANDS, NEST, NEST_SIGN, NEST_TREES, PERCHES, SKY_LAKE, SKY_LANTERNS, SKY_PAVILION } from './layout';
import { Roof } from './ChineseBuildings';
import { SmallTree } from './GiantTrees';
import { makeWaterMaterial } from './River';
import { flat, rng } from './shared';
import { texMat } from './textures';

const G = ISLANDS.find((i) => i.id === 'G')!;
const H = ISLANDS.find((i) => i.id === 'H')!;

/** Tổ chim lớn bện bằng cành: ~110 que xếp vòng, nghiêng ngẫu nhiên, gộp thành 1 khối. */
function nestGeometry(r: number) {
  const rand = rng(77);
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 110; i++) {
    const a = rand() * Math.PI * 2;
    const ring = r * (0.72 + rand() * 0.3);
    const y = 0.12 + rand() * 0.75 * (ring / r);
    const len = 0.9 + rand() * 0.9;
    const g = new CylinderGeometry(0.035 + rand() * 0.03, 0.05, len, 4, 1);
    g.rotateZ(Math.PI / 2 + (rand() - 0.5) * 0.5); // nằm ngang theo tiếp tuyến
    g.rotateX((rand() - 0.5) * 0.6);
    g.rotateY(-a);
    g.translate(Math.cos(a) * ring, y, Math.sin(a) * ring);
    parts.push(g.toNonIndexed());
  }
  return mergeGeometries(parts)!;
}

/** Cột đậu chim: cột gỗ, xà ngang, dải lụa màu bay theo gió. */
function Perch({ x, z, phase }: { x: number; z: number; phase: number }) {
  const flags = useRef<Group>(null);
  useFrame((s) => {
    if (!flags.current) return;
    flags.current.children.forEach((c, i) => { c.rotation.y = Math.sin(s.clock.elapsedTime * 2.2 + phase + i) * 0.35; });
  });
  return (
    <group position={[x, G.y, z]}>
      <mesh position={[0, 1.9, 0]} castShadow material={flat('#6b4a30')}><cylinderGeometry args={[0.09, 0.14, 3.8, 6]} /></mesh>
      <mesh position={[0, 3.6, 0]} rotation={[0, phase, Math.PI / 2]} castShadow material={flat('#7a5636')}><cylinderGeometry args={[0.06, 0.06, 1.6, 5]} /></mesh>
      <group ref={flags} position={[0, 3.3, 0]} userData={{ anim: true }}>
        {['#c8372d', '#f2c66d', '#6fd3b2'].map((c, i) => (
          <mesh key={c} position={[0, -i * 0.42, 0]} rotation={[0, i, 0]}>
            <planeGeometry args={[0.9, 0.22]} />
            <meshStandardMaterial color={c} side={DoubleSide} roughness={0.8} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Đảo 云巢: tổ chim, cột đậu, cây, đá, biển tên. */
function NestIsland() {
  const nest = useMemo(() => nestGeometry(NEST.r), []);
  return (
    <group>
      <group position={[NEST.x, G.y, NEST.z]}>
        <mesh geometry={nest} material={flat('#7a5a3a')} castShadow receiveShadow />
        <mesh position={[0, 0.25, 0]} rotation={[-Math.PI / 2, 0, 0]} material={flat('#cdb58a')}><circleGeometry args={[NEST.r * 0.78, 18]} /></mesh>
        {/* lông vũ rơi trong tổ */}
        {[[0.4, 0.3, 0.2, 0.3], [-0.6, 0.27, -0.3, 1.4], [0.1, 0.28, -0.7, 2.2]].map(([fx, fy, fz, r], i) => (
          <mesh key={i} position={[fx, fy, fz]} rotation={[-Math.PI / 2, 0, r]} material={flat('#eef6f2')}><planeGeometry args={[0.12, 0.5]} /></mesh>
        ))}
        {/* đá tảng làm bệ phía sau tổ */}
        <mesh position={[1.9, 0.5, 1.4]} scale={[1.2, 0.8, 1]} castShadow material={flat('#8a8275')}><dodecahedronGeometry args={[0.9, 0]} /></mesh>
      </group>
      {PERCHES.map(([x, z], i) => <Perch key={i} x={x} z={z} phase={i * 1.9} />)}
      {NEST_TREES.map(([x, z, s], i) => <SmallTree key={i} x={x} y={G.y} z={z} s={s} kind={(i + 1) % 3} phase={i * 2.1} />)}
      <group position={[NEST_SIGN.x, G.y, NEST_SIGN.z]} rotation={[0, NEST_SIGN.rot, 0]}>
        <mesh position={[0, 0.9, 0]} castShadow material={flat('#5a3b22')}><boxGeometry args={[0.12, 1.8, 0.12]} /></mesh>
        <SignBoard text="云巢" width={0.9} position={[0, 1.75, 0.08]} />
        <SignBoard text="小云的家" width={1.1} position={[0, 1.2, 0.08]} bg="#21414a" color="#bff2e0" />
      </group>
    </group>
  );
}

/** Đảo 天湖: hồ trong vắt, đình nghỉ mái cong, đèn đá — chỉ bay tới được. */
function SkyLake() {
  const water = useMemo(() => makeWaterMaterial([0.15, 0.05], '#2a6f86', '#8fe0e6'), []);
  return (
    <group>
      <mesh position={[SKY_LAKE.x, H.y + 0.03, SKY_LAKE.z]} rotation={[-Math.PI / 2, 0, 0]} material={water}><circleGeometry args={[SKY_LAKE.r, 32]} /></mesh>
      <mesh position={[SKY_LAKE.x, H.y + 0.05, SKY_LAKE.z]} rotation={[-Math.PI / 2, 0, 0]} material={texMat('stone', 6, 1)}><ringGeometry args={[SKY_LAKE.r, SKY_LAKE.r + 0.35, 32]} /></mesh>
      {/* đình nghỉ 亭 */}
      <group position={[SKY_PAVILION.x, H.y, SKY_PAVILION.z]} rotation={[0, SKY_PAVILION.rot, 0]}>
        <mesh position={[0, 0.12, 0]} receiveShadow material={texMat('stone', 1.5, 1.5)}><boxGeometry args={[3.4, 0.24, 3.4]} /></mesh>
        {[[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].map(([px, pz]) => (
          <mesh key={`${px}${pz}`} position={[px, 1.45, pz]} castShadow material={flat('#a8322a')}><cylinderGeometry args={[0.1, 0.12, 2.5, 8]} /></mesh>
        ))}
        <Roof w={3.4} d={3.4} y={2.7} h={1.1} overhang={0.6} />
        <SignBoard text="天湖" width={0.8} position={[0, 2.45, 1.75]} />
      </group>
      {SKY_LANTERNS.map(([x, z]) => (
        <group key={x} position={[x, H.y, z]}>
          <mesh position={[0, 0.35, 0]} material={flat('#9a958b')}><boxGeometry args={[0.35, 0.7, 0.35]} /></mesh>
          <mesh position={[0, 0.85, 0]} material={flat('#fff0c0', { emissive: '#ffb050', emissiveIntensity: 1.4 })}><boxGeometry args={[0.28, 0.25, 0.28]} /></mesh>
          <mesh position={[0, 1.08, 0]} material={flat('#7d786f')}><coneGeometry args={[0.32, 0.25, 4]} /></mesh>
        </group>
      ))}
    </group>
  );
}

export function SkyIslands() {
  return (
    <group>
      <NestIsland />
      <SkyLake />
    </group>
  );
}
