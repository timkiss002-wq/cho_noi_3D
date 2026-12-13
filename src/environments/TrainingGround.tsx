import { SignBoard } from '../components/TextSprite';
import { TRAINING } from './layout';
import { flat } from './shared';
import { texMat } from './textures';

/** 练武场: sân đất nện có viền gỗ, giá binh khí, biển tên. Cọc 木桩 là quái tập (MonsterLayer). */
export function TrainingGround() {
  const y = -0.02;
  return (
    <group>
      <mesh position={[TRAINING.x, y + 0.02, TRAINING.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={texMat('dirt', 2, 2)}>
        <circleGeometry args={[TRAINING.r + 0.4, 32]} />
      </mesh>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        if (Math.cos(a) > 0.82) return null; // lối vào phía đông
        return (
          <mesh key={i} position={[TRAINING.x + Math.cos(a) * (TRAINING.r + 0.45), y + 0.12, TRAINING.z + Math.sin(a) * (TRAINING.r + 0.45)]} rotation={[0, -a, 0]} material={flat('#6b4a2a')}>
            <boxGeometry args={[0.18, 0.24, 1.2]} />
          </mesh>
        );
      })}
      <group position={[TRAINING.rack.x, y, TRAINING.rack.z]} rotation={[0, TRAINING.rack.rot, 0]}>
        {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 0.7, 0]} castShadow material={flat('#5a3a22')}><boxGeometry args={[0.1, 1.4, 0.1]} /></mesh>)}
        {[0.5, 1.15].map((yy) => <mesh key={yy} position={[0, yy, 0]} material={flat('#5a3a22')}><boxGeometry args={[1.3, 0.08, 0.12]} /></mesh>)}
        {[-0.35, -0.1, 0.15, 0.4].map((x, i) => (
          <group key={x} position={[x, 0.85, 0.08]} rotation={[0.12, 0, 0]}>
            <mesh material={flat(i % 2 ? '#cfd6de' : '#7a5a3a', { metalness: i % 2 ? 0.6 : 0 })}><boxGeometry args={[0.04, 1.3, 0.03]} /></mesh>
            {i % 2 === 0 && <mesh position={[0, 0.7, 0]} material={flat('#cfd6de', { metalness: 0.6 })}><coneGeometry args={[0.06, 0.22, 4]} /></mesh>}
          </group>
        ))}
      </group>
      <group position={[TRAINING.sign.x, y, TRAINING.sign.z]} rotation={[0, TRAINING.sign.rot, 0]}>
        <mesh position={[0, 0.9, 0]} material={flat('#5a3a22')}><boxGeometry args={[0.12, 1.8, 0.12]} /></mesh>
        <SignBoard text="练武场" width={1.1} position={[0, 1.85, 0.08]} />
      </group>
    </group>
  );
}
