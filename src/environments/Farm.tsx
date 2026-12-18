import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { SignBoard } from '../components/TextSprite';
import { COOP, COW, CHICKEN_PEN, FARM_FENCE, FARM_PLOTS, FARM_SIGN, FARM_Y, FISH_SIGN, HAYSTACKS, SCARECROW, WELL, BRIDGES } from './layout';
import { Roof } from './ChineseBuildings';
import { ANIM } from './StaticMerge';
import { flat, rng } from './shared';
import { texMat } from './textures';
import { plotGrowth, plotStage } from '../farm/farm';
import { useGame } from '../store/gameStore';
import { player } from '../characters/playerState';
import { waterNear } from '../fishing/spots';

const Y = FARM_Y;

/** Phần tĩnh của nông trại 农场 (được gộp lưới): ruộng, hàng rào, chuồng gà, giếng, rơm, bù nhìn, biển. */
export function FarmStatic() {
  const f = FARM_FENCE;
  const vk = BRIDGES.find((b) => b.id === 'VK')!;
  const posts = useMemo(() => {
    const out: [number, number][] = [];
    for (let x = f.minX; x <= f.maxX + 0.01; x += 1.2) { out.push([x, f.minZ]); if (Math.abs(x - f.gateX) > 0.9) out.push([x, f.maxZ]); }
    for (let z = f.minZ + 1.2; z < f.maxZ - 0.1; z += 1.2) { out.push([f.minX, z]); out.push([f.maxX, z]); }
    return out;
  }, [f]);
  const rails: [number, number, number, number][] = [
    [f.minX, f.maxX, f.minZ, f.minZ], [f.minX, f.minX, f.minZ, f.maxZ], [f.maxX, f.maxX, f.minZ, f.maxZ],
    [f.minX, f.gateX - 0.9, f.maxZ, f.maxZ], [f.gateX + 0.9, f.maxX, f.maxZ, f.maxZ],
  ];
  // Lối đất từ đầu cầu VK vào cổng ruộng
  const path = useMemo(() => {
    const ax = vk.bx; const az = vk.bz; const bx = f.gateX; const bz = f.maxZ + 0.9;
    return { x: (ax + bx) / 2, z: (az + bz) / 2, len: Math.hypot(bx - ax, bz - az), rot: Math.atan2(bx - ax, bz - az) };
  }, [vk, f]);
  return (
    <group>
      <mesh position={[path.x, Y + 0.012, path.z]} rotation={[-Math.PI / 2, 0, path.rot]} receiveShadow material={texMat('dirt', 1, 4)}>
        <planeGeometry args={[1.6, path.len]} />
      </mesh>
      {/* 6 ô ruộng: đất nâu có luống */}
      {FARM_PLOTS.map((p, i) => (
        <group key={i} position={[p.x, Y, p.z]}>
          <mesh position={[0, 0.06, 0]} receiveShadow material={texMat('dirt', 1, 1, '#8a6a4a')}><boxGeometry args={[2.1, 0.12, 2.1]} /></mesh>
          {[-0.6, 0, 0.6].map((z) => <mesh key={z} position={[0, 0.14, z]} material={flat('#6e5038')}><boxGeometry args={[1.9, 0.07, 0.22]} /></mesh>)}
        </group>
      ))}
      {posts.map(([x, z], i) => <mesh key={i} position={[x, Y + 0.45, z]} castShadow material={flat('#7a5434')}><boxGeometry args={[0.1, 0.9, 0.1]} /></mesh>)}
      {rails.flatMap(([x0, x1, z0, z1], i) => [0.35, 0.7].map((h) => (
        <mesh key={`${i}-${h}`} position={[(x0 + x1) / 2, Y + h, (z0 + z1) / 2]} material={flat('#8a6240')}>
          <boxGeometry args={[Math.max(0.06, x1 - x0), 0.06, Math.max(0.06, z1 - z0)]} />
        </mesh>
      )))}
      {/* Chuồng gà: nhà gỗ nhỏ mái đỏ, quây rào tròn */}
      <group position={[COOP.x, Y, COOP.z]} rotation={[0, COOP.rot, 0]}>
        <mesh position={[0, 0.65, 0]} castShadow receiveShadow material={texMat('wood', 1, 1, '#c79a6a')}><boxGeometry args={[1.8, 1.3, 1.4]} /></mesh>
        <mesh position={[0, 0.45, 0.71]} material={flat('#3a2618')}><boxGeometry args={[0.5, 0.6, 0.02]} /></mesh>
        <mesh position={[0, 0.12, 1.05]} rotation={[0.45, 0, 0]} material={flat('#8a6240')}><boxGeometry args={[0.45, 0.04, 0.8]} /></mesh>
        <Roof w={2.2} d={1.8} y={1.3} h={0.55} overhang={0.3} />
      </group>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i / 16) * Math.PI * 2;
        return <mesh key={i} position={[CHICKEN_PEN.x + Math.cos(a) * CHICKEN_PEN.r, Y + 0.25, CHICKEN_PEN.z + Math.sin(a) * CHICKEN_PEN.r]} material={flat('#8a6240')}><boxGeometry args={[0.07, 0.5, 0.07]} /></mesh>;
      })}
      {/* Chuồng bò: rào vuông + máng cỏ */}
      <group position={[COW.x, Y, COW.z]} rotation={[0, COW.rot, 0]}>
        {[[-1.6, 0, 0.06, 2.6], [1.6, 0, 0.06, 2.6], [0, -1.3, 3.2, 0.06]].map(([x, z, w, d], i) => (
          <group key={i}>
            {[0.4, 0.8].map((h) => <mesh key={h} position={[x, h, z]} material={flat('#7a5434')}><boxGeometry args={[w, 0.07, d]} /></mesh>)}
          </group>
        ))}
        <mesh position={[0, 0.25, -1.0]} material={flat('#6b4a2a')}><boxGeometry args={[1.2, 0.3, 0.4]} /></mesh>
        <mesh position={[0, 0.42, -1.0]} material={flat('#d8c060')}><boxGeometry args={[1.05, 0.08, 0.3]} /></mesh>
      </group>
      {/* Đống rơm */}
      {HAYSTACKS.map(([x, z, s], i) => (
        <group key={i} position={[x, Y, z]} scale={s}>
          <mesh position={[0, 0.55, 0]} castShadow material={flat('#e0bf5c')}><cylinderGeometry args={[0.85, 0.95, 1.1, 10]} /></mesh>
          <mesh position={[0, 1.35, 0]} castShadow material={flat('#d6b04e')}><coneGeometry args={[0.9, 0.7, 10]} /></mesh>
        </group>
      ))}
      {/* Bù nhìn rơm */}
      <group position={[SCARECROW.x, Y, SCARECROW.z]}>
        <mesh position={[0, 0.9, 0]} material={flat('#6b4a2a')}><boxGeometry args={[0.08, 1.8, 0.08]} /></mesh>
        <mesh position={[0, 1.35, 0]} material={flat('#6b4a2a')}><boxGeometry args={[1.3, 0.07, 0.07]} /></mesh>
        <mesh position={[0, 1.2, 0]} castShadow material={flat('#5b7fb0')}><boxGeometry args={[0.55, 0.6, 0.3]} /></mesh>
        <mesh position={[0, 1.7, 0]} material={flat('#e8d08a')}><sphereGeometry args={[0.2, 8, 6]} /></mesh>
        <mesh position={[0, 1.9, 0]} castShadow material={flat('#d9b86c')}><coneGeometry args={[0.42, 0.2, 10]} /></mesh>
      </group>
      {/* Giếng nước để 浇水 */}
      <group position={[WELL.x, Y, WELL.z]}>
        <mesh position={[0, 0.35, 0]} castShadow material={texMat('stone', 2, 1, '#9a9a92')}><cylinderGeometry args={[0.65, 0.7, 0.7, 12, 1, true]} /></mesh>
        <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]} material={flat('#2f6f86', { roughness: 0.2 })}><circleGeometry args={[0.6, 12]} /></mesh>
        {[-0.55, 0.55].map((x) => <mesh key={x} position={[x, 1.0, 0]} material={flat('#6b4a2a')}><boxGeometry args={[0.08, 1.3, 0.08]} /></mesh>)}
        <mesh position={[0, 1.65, 0]} rotation={[0, 0, Math.PI / 2]} material={flat('#9e1f1a')}><coneGeometry args={[0.6, 1.4, 4]} /></mesh>
        <mesh position={[0.25, 0.85, 0]} material={flat('#7a5434')}><cylinderGeometry args={[0.13, 0.1, 0.22, 8]} /></mesh>
      </group>
      {/* Biển */}
      <group position={[FARM_SIGN.x, Y, FARM_SIGN.z]} rotation={[0, FARM_SIGN.rot, 0]}>
        <mesh position={[0, 0.9, 0]} material={flat('#5a3a22')}><boxGeometry args={[0.12, 1.8, 0.12]} /></mesh>
        <SignBoard text="农场" width={1.0} position={[0, 1.8, 0.08]} />
        <SignBoard text="菜地" width={0.8} position={[0, 1.25, 0.08]} bg="#2f5a2a" color="#f6ead0" />
      </group>
      <group position={[FISH_SIGN.x, 0, FISH_SIGN.z]} rotation={[0, FISH_SIGN.rot, 0]}>
        <mesh position={[0, 0.8, 0]} material={flat('#5a3a22')}><boxGeometry args={[0.1, 1.6, 0.1]} /></mesh>
        <SignBoard text="河边" width={0.8} position={[0, 1.6, 0.07]} />
        <SignBoard text="钓鱼" width={0.8} position={[0, 1.12, 0.07]} bg="#1f4f6a" color="#f6ead0" />
      </group>
    </group>
  );
}

/** Cây trên ô ruộng theo trạng thái (hạt → mầm → lớn → chín), gà đi lại, bò vẫy đuôi, phao câu cá. */
export function FarmLive({ low }: { low: boolean }) {
  return (
    <group userData={ANIM}>
      {FARM_PLOTS.map((p, i) => <Crop key={i} index={i} x={p.x} z={p.z} />)}
      {Array.from({ length: low ? 2 : 4 }, (_, i) => <Chicken key={i} seed={i + 1} />)}
      <Cow />
      <Bobber />
    </group>
  );
}

function Crop({ index, x, z }: { index: number; x: number; z: number }) {
  const plot = useGame((s) => s.farm.plots[index]);
  const g = useRef<Group>(null);
  const glow = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!g.current || !plot?.crop) return;
    const now = Date.now();
    const k = plotGrowth(plot, now);
    const ripe = plotStage(plot, now) === 'ripe';
    g.current.scale.setScalar(plot.wateredAt ? 0.25 + 0.75 * k : 0.18);
    if (glow.current) { glow.current.visible = ripe; glow.current.position.y = 1.0 + Math.sin(clock.elapsedTime * 3) * 0.08; }
  });
  if (!plot?.crop) return null;
  const melon = plot.crop === 'xigua';
  const spots: [number, number][] = melon ? [[-0.45, -0.4], [0.45, 0.4]] : [[-0.6, -0.6], [0, -0.6], [0.6, -0.6], [-0.6, 0.6], [0, 0.6], [0.6, 0.6]];
  return (
    <group position={[x, Y + 0.14, z]}>
      {plot.wateredAt > 0 && <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]} material={flat('#4a3424', { roughness: 0.5 })}><planeGeometry args={[2.0, 2.0]} /></mesh>}
      <group ref={g}>
        {spots.map(([sx, sz], i) => (
          <group key={i} position={[sx, 0, sz]}>
            {melon ? (
              <>
                <mesh position={[0, 0.3, 0]} scale={[1.25, 0.95, 1]} castShadow material={flat('#2f7a34')}><sphereGeometry args={[0.32, 10, 8]} /></mesh>
                <mesh position={[0, 0.3, 0]} scale={[1.27, 0.97, 1.02]} material={flat('#9fd36a')}><sphereGeometry args={[0.32, 6, 8, 0, Math.PI * 2, 0, Math.PI]} /></mesh>
                {[0, 2, 4].map((a) => <mesh key={a} position={[Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5]} rotation={[-Math.PI / 2, 0, a]} material={flat('#3f8f3a')}><circleGeometry args={[0.2, 5]} /></mesh>)}
              </>
            ) : (
              <>
                <mesh position={[0, 0.18, 0]} castShadow material={flat('#7cc45a')}><icosahedronGeometry args={[0.22, 0]} /></mesh>
                {[0, 1.6, 3.2, 4.8].map((a) => <mesh key={a} position={[Math.cos(a) * 0.14, 0.2, Math.sin(a) * 0.14]} rotation={[Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7]} material={flat('#4f9a3c')}><boxGeometry args={[0.18, 0.3, 0.03]} /></mesh>)}
              </>
            )}
          </group>
        ))}
      </group>
      <mesh ref={glow} visible={false} material={flat('#ffe27a', { emissive: '#ffcf4a', emissiveIntensity: 1.6 })}>
        <octahedronGeometry args={[0.16, 0]} />
      </mesh>
    </group>
  );
}

function Chicken({ seed }: { seed: number }) {
  const ref = useRef<Group>(null);
  const st = useRef((() => { const r = rng(seed * 77); return { x: CHICKEN_PEN.x + (r() - 0.5) * 2, z: CHICKEN_PEN.z + (r() - 0.5) * 2, tx: CHICKEN_PEN.x, tz: CHICKEN_PEN.z, wait: r() * 2, r }; })());
  useFrame(({ clock }, dt) => {
    const s = st.current; const g = ref.current;
    if (!g) return;
    if (Math.hypot(player.pos.x - CHICKEN_PEN.x, player.pos.z - CHICKEN_PEN.z) > 40) return;
    const dx = s.tx - s.x; const dz = s.tz - s.z; const d = Math.hypot(dx, dz);
    if (s.wait > 0) s.wait -= dt;
    else if (d < 0.05) { const a = s.r() * Math.PI * 2; const rr = Math.sqrt(s.r()) * (CHICKEN_PEN.r - 0.45); s.tx = CHICKEN_PEN.x + Math.cos(a) * rr; s.tz = CHICKEN_PEN.z + Math.sin(a) * rr; s.wait = 0.5 + s.r() * 2.5; }
    else { const v = Math.min(d, dt * 0.9); s.x += (dx / d) * v; s.z += (dz / d) * v; g.rotation.y = Math.atan2(dx, dz); }
    const t = clock.elapsedTime * 9 + seed;
    g.position.set(s.x, Y + (s.wait > 0 ? 0 : Math.abs(Math.sin(t)) * 0.04), s.z);
    const head = g.children[1];
    if (head) head.rotation.x = s.wait > 0 ? Math.max(0, Math.sin(clock.elapsedTime * 4 + seed)) * 0.9 : 0;
  });
  return (
    <group ref={ref} scale={0.9}>
      <mesh position={[0, 0.22, 0]} scale={[0.9, 0.8, 1.15]} castShadow material={flat(seed % 3 ? '#f4efe6' : '#c9783a')}><sphereGeometry args={[0.17, 8, 6]} /></mesh>
      <group position={[0, 0.36, 0.14]}>
        <mesh material={flat(seed % 3 ? '#f4efe6' : '#c9783a')}><sphereGeometry args={[0.09, 8, 6]} /></mesh>
        <mesh position={[0, 0.08, 0]} material={flat('#d8322a')}><boxGeometry args={[0.03, 0.06, 0.08]} /></mesh>
        <mesh position={[0, -0.01, 0.1]} rotation={[Math.PI / 2, 0, 0]} material={flat('#f0b030')}><coneGeometry args={[0.03, 0.07, 4]} /></mesh>
      </group>
      <mesh position={[0, 0.3, -0.18]} rotation={[-0.6, 0, 0]} material={flat(seed % 3 ? '#e6e0d4' : '#8a4a22')}><boxGeometry args={[0.12, 0.14, 0.05]} /></mesh>
      {[-0.06, 0.06].map((x) => <mesh key={x} position={[x, 0.06, 0]} material={flat('#f0b030')}><boxGeometry args={[0.02, 0.12, 0.02]} /></mesh>)}
    </group>
  );
}

function Cow() {
  const tail = useRef<Group>(null);
  const head = useRef<Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (tail.current) tail.current.rotation.z = Math.sin(t * 2.2) * 0.4;
    if (head.current) head.current.rotation.x = 0.25 + Math.max(0, Math.sin(t * 0.5)) * 0.45;
  });
  const white = flat('#f2efe8'); const black = flat('#2a2522'); const pink = flat('#e9a7a0');
  return (
    <group position={[COW.x, Y, COW.z]} rotation={[0, COW.rot + Math.PI, 0]}>
      <mesh position={[0, 0.95, 0]} castShadow material={white}><boxGeometry args={[0.8, 0.7, 1.5]} /></mesh>
      <mesh position={[0.41, 1.0, 0.2]} material={black}><boxGeometry args={[0.02, 0.4, 0.5]} /></mesh>
      <mesh position={[-0.41, 0.9, -0.3]} material={black}><boxGeometry args={[0.02, 0.35, 0.45]} /></mesh>
      <mesh position={[0.1, 1.31, -0.2]} material={black}><boxGeometry args={[0.4, 0.02, 0.4]} /></mesh>
      {[[-0.28, -0.55], [0.28, -0.55], [-0.28, 0.55], [0.28, 0.55]].map(([x, z]) => <mesh key={`${x}${z}`} position={[x, 0.3, z]} castShadow material={white}><boxGeometry args={[0.16, 0.6, 0.16]} /></mesh>)}
      <mesh position={[0, 0.58, 0.25]} material={pink}><sphereGeometry args={[0.16, 8, 6]} /></mesh>
      <group ref={head} position={[0, 1.15, 0.8]}>
        <mesh position={[0, 0, 0.22]} castShadow material={white}><boxGeometry args={[0.42, 0.42, 0.5]} /></mesh>
        <mesh position={[0, -0.1, 0.5]} material={pink}><boxGeometry args={[0.36, 0.22, 0.12]} /></mesh>
        {[-0.24, 0.24].map((x) => <mesh key={x} position={[x, 0.22, 0.15]} rotation={[0, 0, x > 0 ? -0.6 : 0.6]} material={flat('#e8dcc0')}><coneGeometry args={[0.04, 0.18, 5]} /></mesh>)}
        {[-0.12, 0.12].map((x) => <mesh key={x} position={[x, 0.07, 0.48]} material={black}><sphereGeometry args={[0.03, 6, 4]} /></mesh>)}
      </group>
      <group ref={tail} position={[0, 1.15, -0.76]}>
        <mesh position={[0, -0.3, 0]} material={white}><boxGeometry args={[0.05, 0.6, 0.05]} /></mesh>
        <mesh position={[0, -0.62, 0]} material={black}><sphereGeometry args={[0.06, 6, 4]} /></mesh>
      </group>
    </group>
  );
}

/** Phao câu: hiện khi đang câu; nhấp nhô, cắn câu thì chìm và có vòng sóng. */
function Bobber() {
  const ref = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const f = useGame.getState().fishing;
    if (f.phase === 'idle') { g.visible = false; return; }
    const w = waterNear(player.pos.x, player.pos.z);
    if (!w) { g.visible = false; return; }
    g.visible = true;
    const t = clock.elapsedTime;
    const bite = f.phase === 'bite';
    g.position.set(w.x, w.y + (bite ? -0.08 + Math.sin(t * 18) * 0.05 : Math.sin(t * 2.4) * 0.025), w.z);
    if (ring.current) { const k = (t * (bite ? 2.5 : 0.8)) % 1; ring.current.scale.setScalar(0.3 + k * (bite ? 1.6 : 0.8)); (ring.current.material as { opacity: number }).opacity = (1 - k) * (bite ? 0.9 : 0.4); }
  });
  return (
    <group ref={ref} visible={false}>
      <mesh position={[0, 0.06, 0]} material={flat('#e8322a', { emissive: '#801010', emissiveIntensity: 0.6 })}><sphereGeometry args={[0.07, 8, 6]} /></mesh>
      <mesh position={[0, 0.13, 0]} material={flat('#ffffff')}><cylinderGeometry args={[0.01, 0.01, 0.12, 4]} /></mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.18, 0.22, 20]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} />
      </mesh>
    </group>
  );
}
