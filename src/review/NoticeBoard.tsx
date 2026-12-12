import { NOTICE_BOARD } from '../environments/layout';
import { SignBoard } from '../components/TextSprite';

/** Bảng tin làng: hai cột gỗ, mái nhỏ, biển 公告栏 (đọc được như mọi biển hiệu). */
export function NoticeBoard() {
  const { x, z, rot } = NOTICE_BOARD;
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {[-0.6, 0.6].map((dx) => (
        <mesh key={dx} position={[dx, 0.95, 0]} castShadow><cylinderGeometry args={[0.06, 0.07, 1.9, 6]} /><meshStandardMaterial color="#6b4226" flatShading /></mesh>
      ))}
      <mesh position={[0, 1.25, 0]} castShadow><boxGeometry args={[1.3, 0.8, 0.06]} /><meshStandardMaterial color="#c9a46a" flatShading /></mesh>
      {[[-0.32, 1.38], [0.28, 1.3], [-0.05, 1.08]].map(([px, py], i) => (
        <mesh key={i} position={[px, py, 0.04]} rotation={[0, 0, (i - 1) * 0.08]}><planeGeometry args={[0.34, 0.26]} /><meshStandardMaterial color="#f6efe0" /></mesh>
      ))}
      <mesh position={[0, 1.98, 0]} rotation={[0, 0, 0]}><boxGeometry args={[1.6, 0.08, 0.4]} /><meshStandardMaterial color="#7a2a1e" flatShading /></mesh>
      <SignBoard text="公告栏" width={0.9} position={[0, 1.78, 0.06]} />
    </group>
  );
}
