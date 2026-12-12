import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ConeGeometry, CylinderGeometry, type Group } from 'three';
import { BRIDGES, ISLANDS, STREET, RIVER } from './layout';
import { flat, rng } from './shared';

/** Khối đá treo dưới đảo: hình nón úp ngược, đỉnh được làm méo để trông như đá tự nhiên. */
function rockGeometry(r: number, depth: number, seed: number) {
  const g = new ConeGeometry(r, depth, 11, 5, true);
  g.rotateX(Math.PI);
  g.translate(0, -depth / 2 - 0.5, 0);
  const pos = g.attributes.position;
  const rand = rng(seed);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y > -0.6) continue; // giữ vành trên khít với mặt đảo
    const k = 0.75 + rand() * 0.5;
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
    pos.setY(i, y + (rand() - 0.5) * 1.2);
  }
  g.computeVertexNormals();
  return g;
}

function topGeometry(r: number) {
  const g = new CylinderGeometry(r, r * 0.97, 1, 28, 1);
  g.translate(0, -0.5, 0);
  return g;
}

/** Đá vụn ở gần cầu sẽ che camera khi đi qua: bỏ đi. */
function nearBridge(px: number, pz: number) {
  return BRIDGES.some((b) => {
    const dx = b.bx - b.ax; const dz = b.bz - b.az;
    const t = Math.max(0, Math.min(1, ((px - b.ax) * dx + (pz - b.az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(px - (b.ax + dx * t), pz - (b.az + dz * t)) < 6;
  });
}

export function Island({ id, x, y, z, r, depth, grass, bob = 0 }: { id: string; x: number; y: number; z: number; r: number; depth: number; grass: string; bob?: number }) {
  const seed = id.charCodeAt(0) * 97 + Math.round(r * 13);
  const rock = useMemo(() => rockGeometry(r, depth, seed), [r, depth, seed]);
  const top = useMemo(() => topGeometry(r), [r]);
  const ref = useRef<Group>(null);
  useFrame((s) => {
    if (bob && ref.current) ref.current.position.y = y + Math.sin(s.clock.elapsedTime * 0.3 + seed) * bob;
  });
  // Vài tảng đá nhỏ lơ lửng quanh đảo
  const shards = useMemo(() => {
    const rand = rng(seed + 7);
    return Array.from({ length: 4 }, () => {
      const a = rand() * Math.PI * 2;
      const d = r * (1.05 + rand() * 0.35);
      return { x: Math.cos(a) * d, y: -2 - rand() * 4, z: Math.sin(a) * d, s: 0.4 + rand() * 0.9, rot: rand() * 3 };
    }).filter((s) => !nearBridge(x + s.x, z + s.z));
  }, [r, seed, x, z]);
  return (
    <group ref={ref} position={[x, y, z]}>
      <mesh geometry={top} material={flat(grass)} receiveShadow />
      <mesh geometry={rock} material={flat('#5d5466')} castShadow />
      <mesh position={[0, -1.1, 0]} material={flat('#6e5a4c')}>
        <cylinderGeometry args={[r * 0.985, r * 0.9, 1.2, 28, 1, true]} />
      </mesh>
      {shards.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, s.z]} rotation={[s.rot, s.rot * 2, 0]} scale={s.s} material={flat('#5d5466')}>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/** Đường lát đá của khu chợ và lòng sông trên đảo A. */
function MarketGround() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(STREET.minX + STREET.maxX) / 2, 0.012, (STREET.minZ + STREET.maxZ) / 2]} receiveShadow material={flat('#a39684')}>
        <planeGeometry args={[STREET.maxX - STREET.minX, STREET.maxZ - STREET.minZ]} />
      </mesh>
      {/* sân trước quầy */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1, 0.011, 4.8]} receiveShadow material={flat('#b2a490')}>
        <planeGeometry args={[12, 3.4]} />
      </mesh>
      {/* bờ sông bằng đá */}
      {[RIVER.minZ - 0.15, RIVER.maxZ + 0.15].map((zz) => (
        <mesh key={zz} position={[(RIVER.minX + RIVER.maxX) / 2 - 0.4, 0.06, zz]} castShadow receiveShadow material={flat('#7d7468')}>
          <boxGeometry args={[RIVER.maxX - RIVER.minX - 0.8, 0.16, 0.3]} />
        </mesh>
      ))}
    </group>
  );
}

/** Các đảo nổi chơi được + đảo nền xa để tạo lớp cảnh giữa. */
export function FloatingIslands() {
  const bg = useMemo(() => {
    const rand = rng(42);
    return Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + rand() * 0.4;
      const d = 48 + rand() * 30;
      return { id: `bg${i}`, x: Math.cos(a) * d, y: -4 + rand() * 22, z: Math.sin(a) * d - 12, r: 3 + rand() * 5, depth: 8 + rand() * 10, grass: '#53805a' };
    });
  }, []);
  return (
    <group>
      {ISLANDS.map((i) => <Island key={i.id} {...i} />)}
      <MarketGround />
      {bg.map((i) => <Island key={i.id} {...i} bob={0.6} />)}
    </group>
  );
}
