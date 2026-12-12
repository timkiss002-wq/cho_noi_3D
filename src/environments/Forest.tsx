import { SignBoard } from '../components/TextSprite';
import { FOREST_SIGN, ISLANDS } from './layout';

/** Rừng đảo E: biển 森林 / 小心老虎 ở đầu cầu và nấm phát sáng. */
export function Forest() {
  const e = ISLANDS.find((i) => i.id === 'E')!;
  const y = e.y;
  const shrooms: [number, number, number][] = [[-6, 25, 1], [-4.5, 30, 0.8], [1, 32, 1.2], [4.8, 29, 0.9], [-7.5, 29.5, 1.1], [3, 23.5, 0.7], [-0.5, 25.5, 0.6]];
  return (
    <group>
      <group position={[FOREST_SIGN.x, y, FOREST_SIGN.z]} rotation={[0, FOREST_SIGN.rot, 0]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <boxGeometry args={[0.12, 1.8, 0.12]} />
          <meshStandardMaterial color="#5a3b22" />
        </mesh>
        <SignBoard text="森林" width={0.9} position={[0, 1.75, 0.08]} />
        <SignBoard text="小心老虎" width={1.1} position={[0, 1.2, 0.08]} bg="#2b2b2b" color="#ffcf4a" />
      </group>
      {shrooms.map(([x, z, s], i) => (
        <group key={i} position={[x, y, z]} scale={s}>
          <mesh position={[0, 0.15, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.3, 6]} />
            <meshStandardMaterial color="#e8f0e0" />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <sphereGeometry args={[0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#5fe0ff" emissive="#2bc8ff" emissiveIntensity={1.4} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
