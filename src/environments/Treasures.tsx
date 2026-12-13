import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { SignBoard } from '../components/TextSprite';
import { CAVE, CAVE_ROCKS, ISLANDS, RUINS, STONE_LANTERN } from './layout';
import { rockMat, rockPile } from './ForestFlora';
import { flat } from './shared';
import { texMat } from './textures';
import { TREASURES, useGame } from '../store/gameStore';

/**
 * Khu bí mật và địa danh (Stage 5): hang đá có pha lê phát sáng ở rừng sâu, phế tích 古庙 có bia đá ở 山谷,
 * đèn đá sau tháp. Mỗi nơi giấu một rương báu mở bằng giọng nói (打开).
 */
const yOf = (x: number, z: number) => ISLANDS.filter((i) => Math.hypot(x - i.x, z - i.z) < i.r).reduce((m, i) => Math.max(m, i.y), -99);

function Chest({ x, z, open }: { x: number; z: number; open: boolean }) {
  const lid = useRef<Group>(null);
  const glow = useRef<Group>(null);
  useFrame((s, dt) => {
    if (lid.current) {
      const target = open ? -1.9 : 0;
      lid.current.rotation.x += (target - lid.current.rotation.x) * Math.min(1, dt * 4);
    }
    if (glow.current) glow.current.scale.setScalar(1 + Math.sin(s.clock.elapsedTime * 2.5) * 0.12);
  });
  const y = yOf(x, z);
  // rương quay mặt về tâm đảo
  const isl = ISLANDS.find((i) => Math.hypot(x - i.x, z - i.z) < i.r)!;
  const rot = Math.atan2(isl.x - x, isl.z - z);
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.22, 0]} castShadow material={texMat('wood', 1, 0.5, '#8a5430')}><boxGeometry args={[0.8, 0.44, 0.5]} /></mesh>
      {[-0.28, 0.28].map((bx) => (
        <mesh key={bx} position={[bx, 0.22, 0]} material={flat('#d4a63a', { metalness: 0.6, roughness: 0.35 })}><boxGeometry args={[0.07, 0.46, 0.52]} /></mesh>
      ))}
      <group ref={lid} position={[0, 0.44, -0.25]}>
        <mesh position={[0, 0.08, 0.25]} castShadow material={texMat('wood', 1, 0.5, '#93592f')}><boxGeometry args={[0.82, 0.16, 0.52]} /></mesh>
        <mesh position={[0, 0.09, 0.515]} material={flat('#e0b84a', { metalness: 0.7, roughness: 0.3 })}><boxGeometry args={[0.14, 0.12, 0.02]} /></mesh>
      </group>
      {!open && (
        <group ref={glow} position={[0, 0.55, 0]}>
          <mesh><sphereGeometry args={[0.07, 8, 6]} /><meshBasicMaterial color={[2.6, 2.0, 0.6]} toneMapped={false} /></mesh>
        </group>
      )}
      {open && <mesh position={[0, 0.4, 0]}><boxGeometry args={[0.7, 0.04, 0.4]} /><meshBasicMaterial color={[1.6, 1.2, 0.4]} toneMapped={false} /></mesh>}
    </group>
  );
}

/** Hang đá: vòng đá rêu chồng lên, mái phiến đá, pha lê xanh/tím phát sáng bên trong, dây leo ở cửa hang. */
function Cave() {
  const y = yOf(CAVE.x, CAVE.z);
  const geo = useMemo(() => rockPile(61, [
    ...CAVE_ROCKS.map(([x, z], i) => ({ x: x - CAVE.x, y: 0.6, z: z - CAVE.z, s: 0.75 + (i % 3) * 0.12, sy: 1.1 })),
    ...CAVE_ROCKS.filter((_, i) => i % 2 === 0).map(([x, z]) => ({ x: (x - CAVE.x) * 0.9, y: 1.7, z: (z - CAVE.z) * 0.9, s: 0.7, sy: 0.9 })),
    { x: 0, y: 2.5, z: 0.35, s: 1.9, sy: 0.38 },
    { x: -0.5, y: 2.75, z: 0.6, s: 1.2, sy: 0.4 },
  ]), []);
  const crystals: [number, number, number, number, string][] = [[-0.9, 0.2, 0.7, 0.35, '#6ff2ff'], [0.95, 0.15, 0.5, 0.28, '#b48aff'], [0.5, 0.1, 1.15, 0.22, '#6ff2ff'], [-0.4, 0.1, 1.25, 0.3, '#b48aff'], [1.15, 0.6, 0.0, 0.18, '#6ff2ff']];
  return (
    <group position={[CAVE.x, y, CAVE.z]}>
      <mesh geometry={geo} material={rockMat} castShadow receiveShadow />
      {crystals.map(([x, yy, z, s, c], i) => (
        <mesh key={i} position={[x, yy + s, z]} rotation={[(i - 2) * 0.2, i, (i % 2 ? 0.3 : -0.25)]}>
          <octahedronGeometry args={[s, 0]} />
          <meshBasicMaterial color={c} toneMapped={false} />
        </mesh>
      ))}
      <pointLight position={[0, 1.0, 0.6]} color="#7fe8ff" intensity={4} distance={5} decay={2} />
      {[-1.1, -0.5, 0.2, 0.9].map((x, i) => (
        <mesh key={i} position={[x, 1.9 - (i % 2) * 0.3, -1.2]} material={flat('#2f6b4a')}>
          <cylinderGeometry args={[0.02, 0.015, 1.2 + (i % 2) * 0.5, 3]} />
        </mesh>
      ))}
    </group>
  );
}

/** Phế tích 古庙: cột đỏ gãy, mảnh mái ngói đổ, bia đá khắc chữ. */
function Ruins() {
  const y = yOf(RUINS.stele.x, RUINS.stele.z);
  const h = [1.6, 0.9, 2.3];
  return (
    <group>
      {RUINS.pillars.map(([x, z], i) => (
        <group key={i} position={[x, y, z]}>
          <mesh position={[0, 0.1, 0]} material={texMat('stone', 1, 0.3)}><cylinderGeometry args={[0.32, 0.36, 0.2, 8]} /></mesh>
          <mesh position={[0, 0.2 + h[i] / 2, 0]} rotation={[0, 0, i === 1 ? 0.05 : 0]} castShadow material={flat('#8a3a2e', { roughness: 0.95 })}>
            <cylinderGeometry args={[0.2, 0.22, h[i], 8]} />
          </mesh>
          <mesh position={[0, 0.2 + h[i] + 0.05, 0]} rotation={[0.3, i, 0.4]} material={flat('#6a2c24')}><dodecahedronGeometry args={[0.2, 0]} /></mesh>
        </group>
      ))}
      <mesh position={[23.2, y + 0.18, -14.9]} rotation={[0.25, 0.5, 0.15]} castShadow material={texMat('tiles', 1, 1)}>
        <boxGeometry args={[1.4, 0.12, 0.9]} />
      </mesh>
      <group position={[RUINS.stele.x, y, RUINS.stele.z]} rotation={[0, RUINS.stele.rot, 0]}>
        <mesh position={[0, 0.2, 0]} material={texMat('stone', 1, 0.4)}><boxGeometry args={[0.9, 0.4, 0.5]} /></mesh>
        <mesh position={[0, 1.2, 0]} castShadow material={texMat('stone', 1, 2, '#9a958a')}><boxGeometry args={[0.7, 1.6, 0.18]} /></mesh>
        <SignBoard text="古庙" width={0.5} position={[0, 1.45, 0.1]} bg="#8c877c" color="#2b2620" />
      </group>
    </group>
  );
}

/** Đèn đá 石灯 sau tháp: đánh dấu góc bí mật, sáng nhẹ vào ban đêm. */
function StoneLantern() {
  const y = yOf(STONE_LANTERN.x, STONE_LANTERN.z);
  const m = texMat('stone', 1, 1, '#a19c90');
  return (
    <group position={[STONE_LANTERN.x, y, STONE_LANTERN.z]}>
      <mesh position={[0, 0.1, 0]} material={m}><cylinderGeometry args={[0.3, 0.34, 0.2, 6]} /></mesh>
      <mesh position={[0, 0.55, 0]} material={m}><cylinderGeometry args={[0.09, 0.11, 0.7, 6]} /></mesh>
      <mesh position={[0, 1.05, 0]} material={m}><boxGeometry args={[0.36, 0.3, 0.36]} /></mesh>
      <mesh position={[0, 1.05, 0]}><boxGeometry args={[0.2, 0.18, 0.38]} /><meshBasicMaterial color={[2.2, 1.4, 0.5]} toneMapped={false} /></mesh>
      <mesh position={[0, 1.32, 0]} material={m}><coneGeometry args={[0.34, 0.26, 6]} /></mesh>
    </group>
  );
}

export function Treasures() {
  const chests = useGame((s) => s.chests ?? []);
  return (
    <group>
      <Cave />
      <Ruins />
      <StoneLantern />
      {TREASURES.map((t) => <Chest key={t.id} x={t.x} z={t.z} open={chests.includes(t.id)} />)}
    </group>
  );
}
