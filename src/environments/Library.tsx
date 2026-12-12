import { SignBoard } from '../components/TextSprite';
import { BOOKSHELVES, ISLANDS } from './layout';
import skills from '../data/skills.json';

const COLORS = ['#b33a2a', '#2f7a5a', '#d9a441', '#3a5a9b', '#5fb8d9', '#7a4ab0'];

/** Giá sách quanh tháp 藏书阁: mỗi giá một cuốn sách kỹ năng có tên chữ Hán. */
export function Library() {
  const b = ISLANDS.find((i) => i.id === 'B')!;
  return (
    <group>
      {BOOKSHELVES.map((s, i) => {
        const sk = skills.find((k) => k.id === s.skill)!;
        return (
          <group key={s.skill} position={[s.x, b.y, s.z]} rotation={[0, s.rot, 0]}>
            <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[0.9, 1.4, 0.35]} /><meshStandardMaterial color="#6b4a2a" /></mesh>
            {[0.35, 0.75, 1.15].map((y) => (
              <mesh key={y} position={[0, y, 0.12]}><boxGeometry args={[0.78, 0.26, 0.14]} /><meshStandardMaterial color={COLORS[i]} emissive={COLORS[i]} emissiveIntensity={0.25} /></mesh>
            ))}
            <SignBoard text={sk.zh} width={0.7} position={[0, 1.65, 0.19]} bg="#2a1c10" color="#ffd979" />
          </group>
        );
      })}
    </group>
  );
}
