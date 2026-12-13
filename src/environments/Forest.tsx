import { SignBoard } from '../components/TextSprite';
import { FOREST_SIGN, ISLANDS } from './layout';

/** Rừng đảo E: biển 森林 / 小心老虎 ở đầu cầu (cây cỏ rừng ở ForestFlora). */
export function Forest() {
  const e = ISLANDS.find((i) => i.id === 'E')!;
  const y = e.y;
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
    </group>
  );
}
