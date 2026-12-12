import { useMemo } from 'react';
import { ConeGeometry } from 'three';
import { HOUSES, PAGODA, ISLANDS, type HouseDef } from './layout';
import { flat } from './shared';
import { SignBoard } from '../components/TextSprite';

const ROOF = '#2f4a52';
const PILLAR = '#9b2c22';
const WOOD = '#6b4026';

/** Mái cong kiểu Trung Hoa: chóp 4 mặt dẹt + vành mái hơi vểnh. */
function Roof({ w, d, y, h = 1.2 }: { w: number; d: number; y: number; h?: number }) {
  const geo = useMemo(() => {
    const g = new ConeGeometry(Math.SQRT1_2, 1, 4, 2);
    g.rotateY(Math.PI / 4);
    // kéo vành dưới (hàng đỉnh giữa) xuống để tạo độ cong lõm
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const yy = pos.getY(i);
      if (Math.abs(yy) < 0.01) pos.setY(i, yy - 0.18);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={geo} material={flat(ROOF)} scale={[w * 1.35, h, d * 1.45]} position={[0, h / 2, 0]} castShadow />
      {/* đầu đao vểnh ở 4 góc */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz], i) => (
        <mesh key={i} position={[sx * w * 0.68, 0.12, sz * d * 0.72]} rotation={[sz * 0.5, 0, -sx * 0.5]} material={flat(ROOF)}>
          <coneGeometry args={[0.09, 0.5, 4]} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.02, 0]} material={flat('#c9a24a', { metalness: 0.3, roughness: 0.5 })}>
        <octahedronGeometry args={[0.16, 0]} />
      </mesh>
    </group>
  );
}

export function ChineseHouse({ def }: { def: HouseDef }) {
  const { w, d, h } = def;
  return (
    <group position={[def.x, def.y, def.z]} rotation={[0, def.rot, 0]}>
      {/* nền đá */}
      <mesh position={[0, 0.15, 0]} receiveShadow castShadow material={flat('#8f877c')}>
        <boxGeometry args={[w + 0.6, 0.3, d + 0.6]} />
      </mesh>
      {/* tường */}
      <mesh position={[0, 0.3 + h / 2, 0]} castShadow receiveShadow material={flat(def.wall)}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {/* cột đỏ ở hiên trước */}
      {[-w / 2, -w / 6, w / 6, w / 2].map((x) => (
        <mesh key={x} position={[x, 0.3 + h / 2, d / 2 + 0.25]} castShadow material={flat(PILLAR)}>
          <cylinderGeometry args={[0.09, 0.1, h, 6]} />
        </mesh>
      ))}
      {/* xà gỗ, cửa, cửa sổ phát sáng ấm */}
      <mesh position={[0, 0.3 + h - 0.1, d / 2 + 0.25]} material={flat(WOOD)}>
        <boxGeometry args={[w + 0.2, 0.2, 0.2]} />
      </mesh>
      <mesh position={[0, 0.3 + 0.8, d / 2 + 0.01]} material={flat(WOOD)}>
        <boxGeometry args={[0.9, 1.6, 0.05]} />
      </mesh>
      {[-w / 3, w / 3].map((x) => (
        <mesh key={x} position={[x, 0.3 + h * 0.55, d / 2 + 0.015]}>
          <planeGeometry args={[0.7, 0.6]} />
          <meshStandardMaterial color="#ffcf7a" emissive="#ff9a3c" emissiveIntensity={1.4} />
        </mesh>
      ))}
      <Roof w={w} d={d} y={0.3 + h} />
      {def.sign && <SignBoard text={def.sign} width={1.3} position={[0, 0.3 + h + 0.05, d / 2 + 0.37]} />}
    </group>
  );
}

/** Tháp chùa nhiều tầng trên đảo B. */
export function Pagoda() {
  const tiers = Array.from({ length: PAGODA.tiers }, (_, i) => {
    const s = PAGODA.size * (1 - i * 0.18);
    return { s, y: i * 2.1 };
  });
  return (
    <group position={[PAGODA.x, PAGODA.y, PAGODA.z]}>
      <mesh position={[0, 0.2, 0]} material={flat('#8f877c')} receiveShadow castShadow>
        <boxGeometry args={[PAGODA.size + 1.2, 0.4, PAGODA.size + 1.2]} />
      </mesh>
      {tiers.map(({ s, y }, i) => (
        <group key={i} position={[0, 0.4 + y, 0]}>
          <mesh position={[0, 0.75, 0]} castShadow material={flat(i % 2 ? '#e7d6b8' : '#b8382c')}>
            <boxGeometry args={[s * 0.62, 1.5, s * 0.62]} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[Math.sin((k * Math.PI) / 2) * s * 0.32, 0.8, Math.cos((k * Math.PI) / 2) * s * 0.32]} rotation={[0, (k * Math.PI) / 2, 0]}>
              <planeGeometry args={[0.45, 0.55]} />
              <meshStandardMaterial color="#ffd18a" emissive="#ff9a3c" emissiveIntensity={1.6} />
            </mesh>
          ))}
          <Roof w={s * 0.75} d={s * 0.75} y={1.5} h={0.8} />
        </group>
      ))}
      <mesh position={[0, 0.4 + tiers.length * 2.1 + 0.5, 0]} material={flat('#c9a24a', { metalness: 0.4, roughness: 0.4 })}>
        <cylinderGeometry args={[0.03, 0.12, 1.6, 6]} />
      </mesh>
    </group>
  );
}

/** Vài mái nhà nhỏ trên đảo nông trại (D) để đảo xa không trống. */
function FarmHut() {
  const d = ISLANDS.find((i) => i.id === 'D')!;
  return (
    <group position={[d.x + 2.5, d.y, d.z - 1.5]} rotation={[0, 0.4, 0]}>
      <mesh position={[0, 0.9, 0]} material={flat('#c8a879')} castShadow>
        <boxGeometry args={[2.6, 1.8, 2]} />
      </mesh>
      <Roof w={2.6} d={2} y={1.8} h={0.9} />
      {/* ruộng rau */}
      {[-1, 0, 1].map((r) => (
        <mesh key={r} position={[-4, 0.08, r * 1.1 + 1]} material={flat('#3f6b35')} receiveShadow>
          <boxGeometry args={[3, 0.16, 0.6]} />
        </mesh>
      ))}
    </group>
  );
}

export function ChineseBuildings() {
  return (
    <group>
      {HOUSES.map((h) => <ChineseHouse key={h.id} def={h} />)}
      <Pagoda />
      <FarmHut />
    </group>
  );
}
