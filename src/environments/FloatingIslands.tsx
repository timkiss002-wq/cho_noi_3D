import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ConeGeometry, CylinderGeometry, type Group } from 'three';
import { BRIDGES, ISLANDS, OLD_BRIDGE_HEADS, STREET, RIVER, FOOTBRIDGE } from './layout';
import { flat, rng } from './shared';
import { texMat } from './textures';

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
    <group ref={ref} position={[x, y, z]} userData={{ anim: !!bob }}>
      <mesh geometry={top} material={flat(grass)} receiveShadow />
      <mesh geometry={rock} material={flat('#7c7464')} castShadow />
      <mesh position={[0, -1.1, 0]} material={flat('#6e5a4c')}>
        <cylinderGeometry args={[r * 0.985, r * 0.9, 1.2, 28, 1, true]} />
      </mesh>
      {shards.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, s.z]} rotation={[s.rot, s.rot * 2, 0]} scale={s.s} material={flat('#7c7464')}>
          <dodecahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/** Lối đất nện nối phố chợ với các cầu và xóm tây (dẫn mắt người chơi tới điểm quan trọng). */
const PATHS: [number, number, number, number, number][] = [
  // nối đầu cầu cũ ra đầu cầu mới (đảo làng đã rộng thêm)
  ...BRIDGES.filter((b) => OLD_BRIDGE_HEADS[b.id] && b.id !== 'AE').map((b): [number, number, number, number, number] => [...OLD_BRIDGE_HEADS[b.id], b.ax, b.az, 1.5]),
  ...BRIDGES.filter((b) => b.id === 'AE').map((b): [number, number, number, number, number] => [FOOTBRIDGE.x, FOOTBRIDGE.maxZ, b.ax, b.az, 1.5]),
  // x1, z1, x2, z2, rộng
  [-11.2, 2.0, -14.0, 5.2, 1.6], // phố → 村长家
  [-14.0, 5.2, -14.2, 8.4, 1.4], // 村长家 → 练武场
  [1.6, 0.4, 0.4, -11.4, 1.5], // phố → cầu lên 天空之城
  [8.2, 1.4, 10.6, -4.6, 1.5], // phố → cầu sang 山谷
  [-10.6, 0.6, -11.4, -2.6, 1.4], // phố → cầu sang 藏书阁
  [8.4, 3.0, 11.0, 5.2, 1.5], // phố → cầu sang 云巢
];

function GroundPaths() {
  return (
    <group>
      {PATHS.map(([x1, z1, x2, z2, w], i) => {
        const len = Math.hypot(x2 - x1, z2 - z1);
        return (
          <mesh key={i} position={[(x1 + x2) / 2, 0.009, (z1 + z2) / 2]} rotation={[-Math.PI / 2, 0, Math.atan2(x2 - x1, z2 - z1)]} receiveShadow material={texMat('dirt', w / 2, len / 2)}>
            <planeGeometry args={[w, len + w * 0.5]} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Đường lát đá của khu chợ, sân trước quầy và bờ sông. */
function MarketGround() {
  const sw = STREET.maxX - STREET.minX;
  const sd = STREET.maxZ - STREET.minZ;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(STREET.minX + STREET.maxX) / 2, 0.012, (STREET.minZ + STREET.maxZ) / 2]} receiveShadow material={texMat('flagstone', sw / 2.2, sd / 2.2)}>
        <planeGeometry args={[sw, sd]} />
      </mesh>
      {/* quảng trường trước quầy: đá lát, viền đá */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1, 0.011, 4.9]} receiveShadow material={texMat('flagstone', 12 / 2.6, 3.6 / 2.6, '#e8e0d0')}>
        <planeGeometry args={[12, 3.6]} />
      </mesh>
      {/* bờ sông bằng đá */}
      {[RIVER.minZ - 0.15, RIVER.maxZ + 0.15].map((zz) => (
        <mesh key={zz} position={[(RIVER.minX + RIVER.maxX) / 2 - 0.4, 0.06, zz]} castShadow receiveShadow material={texMat('stone', 8, 0.2)}>
          <boxGeometry args={[RIVER.maxX - RIVER.minX - 0.8, 0.16, 0.3]} />
        </mesh>
      ))}
      <GroundPaths />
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
    }).filter((b) => !ISLANDS.some((i) => Math.hypot(b.x - i.x, b.z - i.z) < b.r + i.r + 6));
  }, []);
  return (
    <group>
      {ISLANDS.map((i) => <Island key={i.id} {...i} />)}
      <MarketGround />
      {bg.map((i) => <Island key={i.id} {...i} bob={0.6} />)}
    </group>
  );
}
