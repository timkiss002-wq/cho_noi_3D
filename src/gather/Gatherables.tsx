import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { GATHERS, JOBS, spotKey, useGame } from '../store/gameStore';
import { groundHeight } from '../physics/world';
import { physics } from '../physics/current';
import { player } from '../characters/playerState';

/** Vị trí 3D các chỗ hái (tính độ cao mặt đất một lần). */
export const SPOTS = GATHERS.flatMap((g) =>
  g.spots.map(([x, z], i) => ({ key: spotKey(g.id, i), id: g.id, model: g.model, x, z, y: groundHeight(x, z, physics.world) ?? 0 })),
);

/** Bụi cỏ 草: các lá nhọn xanh tươi. */
function GrassTuft() {
  const blades = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, r: 0.08 + (i % 3) * 0.05, h: 0.38 + (i % 4) * 0.08, t: 0.25 + (i % 2) * 0.15 })), []);
  return (
    <group>
      {blades.map((b, i) => (
        <mesh key={i} position={[Math.cos(b.a) * b.r, b.h / 2, Math.sin(b.a) * b.r]} rotation={[Math.sin(b.a) * b.t, 0, -Math.cos(b.a) * b.t]} castShadow>
          <coneGeometry args={[0.035, b.h, 4]} />
          <meshStandardMaterial color={i % 2 ? '#5fae3c' : '#79c94a'} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** Thảo dược vàng 黄色的草药: lá xanh đậm, chùm hoa vàng phát sáng nhẹ. */
function YellowHerb() {
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0.12, 0.12, 0]} rotation={[0, 0, -0.7]} castShadow>
              <boxGeometry args={[0.26, 0.02, 0.09]} />
              <meshStandardMaterial color="#3d7d3a" flatShading />
            </mesh>
            <mesh position={[0.07, 0.42 + (i % 2) * 0.08, 0]}>
              <icosahedronGeometry args={[0.055, 0]} />
              <meshStandardMaterial color="#ffd23a" emissive="#ffb400" emissiveIntensity={0.9} flatShading />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.015, 0.02, 0.44, 4]} />
        <meshStandardMaterial color="#4c8b3f" />
      </mesh>
    </group>
  );
}

/** Hoa lam 蓝色的花: thân cao, 5 cánh xanh lam, nhụy trắng. */
function BlueFlower() {
  return (
    <group>
      {[[-0.08, 0, 0.55], [0.1, 0.05, 0.45], [0, -0.1, 0.62]].map(([x, z, h], k) => (
        <group key={k} position={[x, 0, z]}>
          <mesh position={[0, h / 2, 0]}>
            <cylinderGeometry args={[0.012, 0.015, h, 4]} />
            <meshStandardMaterial color="#3f8a3c" />
          </mesh>
          <group position={[0, h, 0]}>
            {[0, 1, 2, 3, 4].map((i) => (
              <mesh key={i} rotation={[0.5, (i / 5) * Math.PI * 2, 0]} position={[Math.sin((i / 5) * Math.PI * 2) * 0.05, 0, Math.cos((i / 5) * Math.PI * 2) * 0.05]}>
                <sphereGeometry args={[0.05, 6, 4]} />
                <meshStandardMaterial color="#3d7bff" emissive="#1a3fb0" emissiveIntensity={0.6} flatShading />
              </mesh>
            ))}
            <mesh><sphereGeometry args={[0.025, 6, 4]} /><meshStandardMaterial color="#fff6d8" emissive="#ffffff" emissiveIntensity={0.4} /></mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/** Vòng sáng dưới cây thuộc việc đang làm, để người chơi dễ tìm. */
function JobRing() {
  const ref = useRef<Group>(null);
  useFrame((s) => {
    if (!ref.current) return;
    const k = 1 + Math.sin(s.clock.elapsedTime * 3) * 0.08;
    ref.current.scale.set(k, 1, k);
  });
  return (
    <group ref={ref} position={[0, 0.03, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.5, 24]} />
        <meshBasicMaterial color={[2.2, 1.8, 0.5]} toneMapped={false} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

const MODELS: Record<string, () => React.JSX.Element> = { grass: GrassTuft, herb: YellowHerb, flower: BlueFlower };

/** Cây hái được: ẩn khi đã hái, mọc lại sau RESPAWN_MS. */
export function Gatherables() {
  const taken = useGame((s) => s.taken);
  const jobItem = useGame((s) => JOBS.find((j) => j.id === s.jobs.active)?.item ?? null);
  const near = useGame((s) => s.nearSpot);
  const now = Date.now();
  return (
    <group>
      {SPOTS.map((s) => {
        if ((taken[s.key] ?? 0) > now) return null;
        const M = MODELS[s.model] ?? GrassTuft;
        return (
          <group key={s.key} position={[s.x, s.y, s.z]} scale={near === s.key ? 1.15 : 1}>
            <M />
            {jobItem === s.id && <JobRing />}
          </group>
        );
      })}
    </group>
  );
}

/** Mỗi 0,15 s: tìm chỗ hái gần nhất còn cây; đồng thời trừ thanh đói và làm cây mọc lại. */
export function GatherSystem() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.15) return;
    const step = acc.current;
    acc.current = 0;
    const g = useGame.getState();
    if (!g.started || g.paused || g.cinematic || g.minigame) return;
    if (!g.dialogueNpc) g.tickHunger(step);
    const now = Date.now();
    // Mọc lại: xóa các mốc đã qua (store đổi → Gatherables vẽ lại cây)
    const expired = Object.entries(g.taken).filter(([, t]) => t <= now);
    if (expired.length) {
      const taken = { ...g.taken };
      for (const [k] of expired) delete taken[k];
      useGame.setState({ taken });
    }
    let best: string | null = null;
    let bd = 1.5;
    for (const s of SPOTS) {
      if ((g.taken[s.key] ?? 0) > now) continue;
      const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z);
      if (d < bd) { bd = d; best = s.key; }
    }
    g.setNearSpot(g.dialogueNpc ? null : best);
  });
  return null;
}
