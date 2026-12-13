import { useMemo } from 'react';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type MeshStandardMaterial } from 'three';
import { texMat } from './textures';
import { HangingLantern } from './Market';
import { HOUSES, PAGODA, VILLAGE_GATE, type HouseDef } from './layout';
import { flat } from './shared';
import { SignBoard } from '../components/TextSprite';

const PILLAR = '#9b2c22';
const BEAM = '#4a2c1a';
const GOLD = '#c9a24a';

/**
 * Mái hông cong kiểu Trung Hoa: mặt mái lõm (thoải ở mép, dốc ở đỉnh), bốn góc đầu đao vểnh lên,
 * có độ vươn ra ngoài tường. Dựng bằng các vòng chữ nhật thu nhỏ dần lên nóc.
 */
export function hipRoofGeometry(w: number, d: number, h: number, overhang = 0.7, lift = 0.38) {
  const N = 7;
  const M = 8;
  const per = 4 * M;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const W0 = w / 2 + overhang;
  const D0 = d / 2 + overhang;
  const Wt = Math.max(0.15, w / 2 - d / 2 + 0.15);
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const hw = W0 + (Wt - W0) * t;
    const hd = D0 + (0.05 - D0) * t;
    const y = h * Math.pow(t, 1.55);
    for (let j = 0; j <= per; j++) {
      const side = Math.floor((j % per) / M);
      const f = ((j % per) % M) / M;
      // vòng quanh: trước (+z), phải (+x), sau (-z), trái (-x)
      let x = 0; let z = 0;
      if (side === 0) { x = -hw + 2 * hw * f; z = hd; }
      else if (side === 1) { x = hw; z = hd - 2 * hd * f; }
      else if (side === 2) { x = hw - 2 * hw * f; z = -hd; }
      else { x = -hw; z = -hd + 2 * hd * f; }
      const corner = Math.max(0, 1 - Math.min(f, 1 - f) * 5);
      const yy = y + lift * corner * Math.pow(1 - t, 2.2);
      pos.push(x, yy, z);
      uv.push((j / per) * (W0 + D0) * 2 * 1.2, t * 3);
    }
  }
  const row = per + 1;
  for (let k = 0; k < N; k++) {
    for (let j = 0; j < per; j++) {
      const a = k * row + j; const b = a + 1; const c = a + row; const e = c + 1;
      idx.push(a, b, c, b, e, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Mái hoàn chỉnh: mặt ngói, bờ nóc, hai đầu nóc cong, chóp vàng. */
export function Roof({ w, d, y, h = 1.2, overhang = 0.7 }: { w: number; d: number; y: number; h?: number; overhang?: number }) {
  const geo = useMemo(() => hipRoofGeometry(w, d, h, overhang), [w, d, h, overhang]);
  const ridgeLen = Math.max(0.3, w - d + 0.3);
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={geo} material={roofMat()} castShadow receiveShadow />
      <mesh position={[0, h + 0.06, 0]} material={flat('#24363b')} castShadow>
        <boxGeometry args={[ridgeLen, 0.16, 0.2]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (ridgeLen / 2 + 0.05), h + 0.2, 0]} rotation={[0, 0, sx * -0.5]} material={flat('#24363b')}>
          <coneGeometry args={[0.1, 0.42, 4]} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.26, 0]} material={flat(GOLD, { metalness: 0.3, roughness: 0.5 })}>
        <octahedronGeometry args={[0.13, 0]} />
      </mesh>
    </group>
  );
}

let roofMaterial: MeshStandardMaterial | null = null;
function roofMat() {
  if (!roofMaterial) {
    roofMaterial = texMat('tiles', 1, 1, '#ffffff', 0.75).clone();
    roofMaterial.side = DoubleSide;
  }
  return roofMaterial;
}

/** Cửa sổ song gỗ: ánh đèn ấm sau khung lưới. */
function LatticeWindow({ x, y, z, w = 0.7, h = 0.6 }: { x: number; y: number; z: number; w?: number; h?: number }) {
  const bars = 3;
  return (
    <group position={[x, y, z]}>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color="#ffd89a" emissive="#ff9a3c" emissiveIntensity={0.9} />
      </mesh>
      {Array.from({ length: bars }, (_, i) => (
        <mesh key={`v${i}`} position={[-w / 2 + (w / (bars + 1)) * (i + 1), 0, 0.02]} material={flat(BEAM)}>
          <boxGeometry args={[0.035, h, 0.03]} />
        </mesh>
      ))}
      {Array.from({ length: bars - 1 }, (_, i) => (
        <mesh key={`h${i}`} position={[0, -h / 2 + (h / bars) * (i + 1), 0.02]} material={flat(BEAM)}>
          <boxGeometry args={[w, 0.035, 0.03]} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.01]} material={flat(BEAM)}>
        <boxGeometry args={[w + 0.12, h + 0.12, 0.02]} />
      </mesh>
    </group>
  );
}

/**
 * Nhà gỗ khung cột: nền đá có bậc, tường vôi kẹp giữa khung gỗ, hiên cột đỏ, cửa đôi,
 * cửa sổ song, hàng đấu củng dưới mái, mái ngói cong, đèn lồng hai bên cửa.
 */
export function ChineseHouse({ def }: { def: HouseDef }) {
  const { w, d, h } = def;
  const base = 0.3;
  const top = base + h;
  return (
    <group position={[def.x, def.y, def.z]} rotation={[0, def.rot, 0]}>
      <mesh position={[0, base / 2, 0.15]} receiveShadow castShadow material={texMat('stone', 2, 1)}>
        <boxGeometry args={[w + 0.7, base, d + 0.9]} />
      </mesh>
      <mesh position={[0, base / 4, d / 2 + 0.75]} receiveShadow material={texMat('stone', 1, 0.3)}>
        <boxGeometry args={[1.4, base / 2, 0.35]} />
      </mesh>
      <mesh position={[0, base + h / 2, 0]} castShadow receiveShadow material={texMat('plaster', Math.max(1, w / 2.5), 1, def.wall)}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {/* khung gỗ: cột góc, xà ngang chân tường và đỉnh tường */}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[sx * (w / 2), base + h / 2, sz * (d / 2)]} castShadow material={flat(BEAM)}>
          <boxGeometry args={[0.16, h, 0.16]} />
        </mesh>
      ))}
      {[base + 0.32, top - 0.12].map((yy) => (
        <group key={yy}>
          <mesh position={[0, yy, d / 2 + 0.01]} material={flat(BEAM)}><boxGeometry args={[w + 0.1, 0.14, 0.06]} /></mesh>
          <mesh position={[0, yy, -d / 2 - 0.01]} material={flat(BEAM)}><boxGeometry args={[w + 0.1, 0.14, 0.06]} /></mesh>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * (w / 2 + 0.01), yy, 0]} material={flat(BEAM)}><boxGeometry args={[0.06, 0.14, d + 0.1]} /></mesh>
          ))}
        </group>
      ))}
      {/* hiên trước: cột đỏ chân đá, xà, đấu củng */}
      {[-w / 2, -w / 6, w / 6, w / 2].map((x) => (
        <group key={x} position={[x, 0, d / 2 + 0.45]}>
          <mesh position={[0, base + 0.06, 0]} material={flat('#77706a')}><cylinderGeometry args={[0.15, 0.17, 0.12, 8]} /></mesh>
          <mesh position={[0, base + h / 2, 0]} castShadow material={flat(PILLAR)}><cylinderGeometry args={[0.09, 0.1, h, 8]} /></mesh>
          <mesh position={[0, top + 0.02, 0]} material={flat(BEAM)}><boxGeometry args={[0.3, 0.12, 0.3]} /></mesh>
        </group>
      ))}
      <mesh position={[0, top - 0.06, d / 2 + 0.45]} material={flat(PILLAR)}><boxGeometry args={[w + 0.3, 0.16, 0.16]} /></mesh>
      {Array.from({ length: Math.round(w / 0.55) }, (_, i) => (
        <mesh key={i} position={[-w / 2 + (w / (Math.round(w / 0.55) - 1)) * i, top + 0.1, d / 2 + 0.45]} material={flat(GOLD, { roughness: 0.6 })}>
          <boxGeometry args={[0.12, 0.08, 0.22]} />
        </mesh>
      ))}
      {/* cửa đôi có khung và bậc cửa */}
      <mesh position={[0, base + 0.85, d / 2 + 0.02]} material={flat(BEAM)}><boxGeometry args={[1.1, 1.8, 0.06]} /></mesh>
      {[-0.24, 0.24].map((x) => (
        <group key={x} position={[x, base + 0.82, d / 2 + 0.06]}>
          <mesh material={texMat('wood', 0.5, 1, '#c07a4a')}><boxGeometry args={[0.44, 1.6, 0.04]} /></mesh>
          {[0.45, 0, -0.45].map((yy) => (
            <mesh key={yy} position={[0, yy, 0.025]} material={flat(GOLD)}><boxGeometry args={[0.3, 0.03, 0.01]} /></mesh>
          ))}
          <mesh position={[x > 0 ? -0.15 : 0.15, 0, 0.04]} material={flat(GOLD, { metalness: 0.5, roughness: 0.4 })}><torusGeometry args={[0.04, 0.012, 4, 8]} /></mesh>
        </group>
      ))}
      {[-w / 3, w / 3].map((x) => <LatticeWindow key={x} x={x} y={base + h * 0.58} z={d / 2 + 0.03} />)}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * (w / 2 + 0.03), 0, 0]} rotation={[0, sx * Math.PI / 2, 0]}>
          <LatticeWindow x={0} y={base + h * 0.58} z={0} w={0.6} h={0.5} />
        </group>
      ))}
      <Roof w={w} d={d + 0.9} y={top + 0.14} h={h * 0.45 + 0.4} />
      <HangingLantern position={[-0.85, top - 0.05, d / 2 + 0.62]} phase={def.x} scale={0.8} />
      <HangingLantern position={[0.85, top - 0.05, d / 2 + 0.62]} phase={def.z} scale={0.8} />
      {def.sign && <SignBoard text={def.sign} width={1.2} position={[0, base + 2.05, d / 2 + 0.1]} />}
    </group>
  );
}

/** Cổng chào 牌坊: ba gian, bốn cột đỏ chân đá, hai tầng mái ngói, biển giữa ghi tên làng. */
export function Paifang({ x, z, rot = 0, y = 0, text, width = 5.2 }: { x: number; z: number; rot?: number; y?: number; text: string; width?: number }) {
  const cols = [-width / 2, -width / 6, width / 6, width / 2];
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      {cols.map((cx, i) => {
        const tall = i === 1 || i === 2;
        const hh = tall ? 3.6 : 2.9;
        return (
          <group key={cx} position={[cx, 0, 0]}>
            <mesh position={[0, 0.3, 0]} castShadow material={texMat('stone', 1, 0.5)}><boxGeometry args={[0.5, 0.6, 0.5]} /></mesh>
            <mesh position={[0, hh / 2, 0]} castShadow material={flat(PILLAR)}><cylinderGeometry args={[0.13, 0.15, hh, 10]} /></mesh>
          </group>
        );
      })}
      {/* xà và mái gian giữa (cao) */}
      <mesh position={[0, 3.3, 0]} material={flat(BEAM)}><boxGeometry args={[width / 3 + 0.5, 0.2, 0.3]} /></mesh>
      <mesh position={[0, 2.95, 0]} material={flat(PILLAR)}><boxGeometry args={[width / 3 + 0.3, 0.14, 0.24]} /></mesh>
      <Roof w={width / 3 + 0.4} d={0.5} y={3.45} h={0.55} overhang={0.45} />
      {/* hai gian bên (thấp) */}
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * (width / 3), 0, 0]}>
          <mesh position={[0, 2.65, 0]} material={flat(BEAM)}><boxGeometry args={[width / 3 + 0.3, 0.18, 0.28]} /></mesh>
          <Roof w={width / 3 + 0.1} d={0.4} y={2.78} h={0.42} overhang={0.35} />
        </group>
      ))}
      <SignBoard text={text} width={1.5} position={[0, 2.4, 0.17]} />
      <SignBoard text={text} width={1.5} position={[0, 2.4, -0.17]} rotation={[0, Math.PI, 0]} />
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
          <Roof w={s * 0.62} d={s * 0.62} y={1.5} h={0.8} overhang={0.5} />
        </group>
      ))}
      <mesh position={[0, 0.4 + tiers.length * 2.1 + 0.5, 0]} material={flat('#c9a24a', { metalness: 0.4, roughness: 0.4 })}>
        <cylinderGeometry args={[0.03, 0.12, 1.6, 6]} />
      </mesh>
    </group>
  );
}


export function ChineseBuildings() {
  return (
    <group>
      {HOUSES.map((h) => <ChineseHouse key={h.id} def={h} />)}
      <Pagoda />
      <Paifang x={VILLAGE_GATE.x} z={VILLAGE_GATE.z} rot={VILLAGE_GATE.rot} text="新手村" width={VILLAGE_GATE.width} />
    </group>
  );
}
