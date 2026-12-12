import { useMemo } from 'react';
import { BRIDGES, gatePosition } from './layout';
import { flat } from './shared';
import { SignBoard } from '../components/TextSprite';
import { AREAS, lockedBridges, selectLevel, useGame } from '../store/gameStore';

/** Cầu đá nối các đảo: mặt cầu chia đốt theo độ dốc, lan can, vòm đá bên dưới. */
function Bridge({ b }: { b: (typeof BRIDGES)[number] }) {
  const segs = useMemo(() => {
    const dx = b.bx - b.ax;
    const dz = b.bz - b.az;
    const len = Math.hypot(dx, dz);
    const n = Math.ceil(len / 1.2);
    const rot = Math.atan2(dx, dz);
    const slope = Math.atan2(b.by - b.ay, len);
    return Array.from({ length: n }, (_, i) => {
      const t = (i + 0.5) / n;
      return { x: b.ax + dx * t, y: b.ay + (b.by - b.ay) * t, z: b.az + dz * t, rot, slope, l: len / n + 0.02, i, n };
    });
  }, [b]);
  return (
    <group>
      {segs.map((s) => (
        <group key={s.i} position={[s.x, s.y, s.z]} rotation={[0, s.rot, 0]}>
          <group rotation={[-s.slope, 0, 0]}>
            <mesh position={[0, -0.12, 0]} castShadow receiveShadow material={flat(s.i % 2 ? '#a49b8f' : '#9a9185')}>
              <boxGeometry args={[b.w, 0.24, s.l]} />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={side}>
                <mesh position={[side * (b.w / 2 - 0.08), 0.32, 0]} material={flat('#8a8278')}>
                  <boxGeometry args={[0.12, 0.08, s.l]} />
                </mesh>
                {s.i % 2 === 0 && (
                  <mesh position={[side * (b.w / 2 - 0.08), 0.15, 0]} material={flat('#8a8278')} castShadow>
                    <boxGeometry args={[0.16, 0.42, 0.16]} />
                  </mesh>
                )}
              </group>
            ))}
          </group>
          {s.i % 3 === 1 && (
            <mesh position={[0, -0.9, 0]} rotation={[0, Math.PI / 2, 0]} material={flat('#857d72')}>
              <torusGeometry args={[0.75, 0.16, 4, 8, Math.PI]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

/** Cổng 牌坊 ở đầu cầu; khóa bằng màn sáng tím cho tới khi đủ cấp. */
function Gate({ b }: { b: (typeof BRIDGES)[number] }) {
  const area = AREAS.find((a) => a.bridge === b.id)!;
  const level = useGame(selectLevel);
  const locked = lockedBridges(level).includes(b.id);
  const g = gatePosition(b);
  return (
    <group position={[g.x, b.ay, g.z]} rotation={[0, g.rot, 0]}>
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} position={[x, 1.6, 0]} castShadow material={flat('#9b2c22')}>
          <cylinderGeometry args={[0.14, 0.16, 3.2, 6]} />
        </mesh>
      ))}
      <mesh position={[0, 3.25, 0]} castShadow material={flat('#2f4a52')}>
        <boxGeometry args={[3.6, 0.22, 0.6]} />
      </mesh>
      <mesh position={[0, 2.95, 0]} material={flat('#6b4026')}>
        <boxGeometry args={[3, 0.16, 0.25]} />
      </mesh>
      <SignBoard text={area.zh} sub={area.name} width={1.5} position={[0, 2.55, -0.14]} rotation={[0, Math.PI, 0]} />
      {locked && (
        <>
          <mesh position={[0, 1.4, 0]}>
            <planeGeometry args={[2.5, 2.8]} />
            <meshBasicMaterial color={[0.55, 0.45, 1.6]} transparent opacity={0.28} side={2} toneMapped={false} depthWrite={false} />
          </mesh>
          <SignBoard text={`🔒 Cấp ${area.requiredLevel}`} width={0.9} position={[0, 1.5, -0.05]} rotation={[0, Math.PI, 0]} bg="#2a2140" color="#e6dcff" />
        </>
      )}
    </group>
  );
}

export function StoneBridges() {
  return (
    <group>
      {BRIDGES.map((b) => <Bridge key={b.id} b={b} />)}
      {BRIDGES.map((b) => <Gate key={`g${b.id}`} b={b} />)}
    </group>
  );
}
