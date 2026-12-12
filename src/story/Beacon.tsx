import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, type Group } from 'three';
import { useGame } from '../store/gameStore';
import { groundHeight } from '../physics/world';
import { physics } from '../physics/current';

/** Cột sáng dẫn đường sau khi hỏi …在哪儿？ (tự tắt sau 25 giây hoặc khi tới nơi). */
export function Beacon() {
  const guide = useGame((s) => s.guide);
  const ref = useRef<Group>(null);
  useFrame((st) => {
    const g = useGame.getState().guide;
    if (g && Date.now() > g.until) useGame.setState({ guide: null });
    if (ref.current) ref.current.scale.x = ref.current.scale.z = 1 + Math.sin(st.clock.elapsedTime * 3) * 0.12;
  });
  if (!guide) return null;
  const y = groundHeight(guide.x, guide.z, physics.world) ?? 0;
  return (
    <group ref={ref} position={[guide.x, y, guide.z]}>
      <mesh position={[0, 4, 0]}>
        <cylinderGeometry args={[0.35, 0.5, 8, 16, 1, true]} />
        <meshBasicMaterial color={[1.6, 1.3, 0.4]} toneMapped={false} transparent opacity={0.35} depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.6, 0.75, 32]} />
        <meshBasicMaterial color={[2, 1.6, 0.5]} toneMapped={false} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}
