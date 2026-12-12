import { SignBoard } from '../components/TextSprite';
import { ARENA } from '../arena/arena';
import { ARENA_PILLARS, ARENA_SIGN } from './layout';

/** 竞技场 trên 天空之城: sàn đá tròn, viền đỏ, bốn cột đèn lồng. */
export function Arena() {
  const y = ARENA.y;
  return (
    <group>
      <mesh position={[ARENA.x, y + 0.03, ARENA.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[ARENA.r, 40]} />
        <meshStandardMaterial color="#b9ad98" roughness={0.9} />
      </mesh>
      <mesh position={[ARENA.x, y + 0.05, ARENA.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[ARENA.r - 0.25, ARENA.r, 48]} />
        <meshStandardMaterial color="#9e1f1a" roughness={0.6} />
      </mesh>
      <mesh position={[ARENA.x, y + 0.05, ARENA.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.0, 1.15, 32]} />
        <meshStandardMaterial color="#d9a441" roughness={0.6} />
      </mesh>
      {ARENA_PILLARS.map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, y, z]}>
          <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.22, 0.28, 2.8, 10]} /><meshStandardMaterial color="#8a2a20" /></mesh>
          <mesh position={[0, 2.95, 0]}><boxGeometry args={[0.6, 0.15, 0.6]} /><meshStandardMaterial color="#3a2a1a" /></mesh>
          <mesh position={[0, 3.3, 0]}><sphereGeometry args={[0.26, 14, 10]} /><meshStandardMaterial color="#ff5a3a" emissive="#ff6a2a" emissiveIntensity={1.4} /></mesh>
        </group>
      ))}
      <group position={[ARENA_SIGN.x, y, ARENA_SIGN.z]} rotation={[0, ARENA_SIGN.rot, 0]}>
        <mesh position={[0, 0.9, 0]}><boxGeometry args={[0.12, 1.8, 0.12]} /><meshStandardMaterial color="#5a3a22" /></mesh>
        <SignBoard text="竞技场" width={1.2} position={[0, 1.95, 0.08]} />
        <SignBoard text="挑战" width={0.8} position={[0, 1.35, 0.08]} bg="#2b2b2b" color="#ffcf4a" />
      </group>
    </group>
  );
}
