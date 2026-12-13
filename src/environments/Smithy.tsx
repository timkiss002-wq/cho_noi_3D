import { SignBoard } from '../components/TextSprite';
import { ANVIL } from './layout';

/** Lò rèn nhỏ của 铁匠: đe sắt, lò than đỏ, biển 铁匠. */
export function Smithy() {
  return (
    <group position={[ANVIL.x, 0, ANVIL.z]}>
      <mesh position={[0, 0.25, 0]} castShadow><boxGeometry args={[0.35, 0.5, 0.35]} /><meshStandardMaterial color="#5b4636" /></mesh>
      <mesh position={[0, 0.58, 0]} castShadow><boxGeometry args={[0.7, 0.16, 0.3]} /><meshStandardMaterial color="#3d3f45" metalness={0.6} roughness={0.4} /></mesh>
      <group position={[-0.9, 0, 0.3]}>
        <mesh position={[0, 0.35, 0]} castShadow><cylinderGeometry args={[0.42, 0.5, 0.7, 8]} /><meshStandardMaterial color="#6e6258" flatShading /></mesh>
        <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.32, 0.32, 0.06, 8]} /><meshStandardMaterial color="#ff6a1f" emissive="#ff4a10" emissiveIntensity={2.2} toneMapped={false} /></mesh>
        <pointLight position={[0, 1.1, 0]} color="#ff7a30" intensity={3} distance={4} />
      </group>
      <group position={[0.2, 0, -0.7]}>
        <mesh position={[0, 0.9, 0]}><boxGeometry args={[0.1, 1.8, 0.1]} /><meshStandardMaterial color="#5a3b22" /></mesh>
        <SignBoard text="铁匠铺" width={1.0} position={[0, 1.7, 0.07]} />
      </group>
    </group>
  );
}
