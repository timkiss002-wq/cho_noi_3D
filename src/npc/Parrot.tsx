import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3, type Group } from 'three';
import { npcPositions } from './registry';
import { NameTag } from '../components/TextSprite';
import { player } from '../characters/playerState';
import { speak } from '../speech/tts';
import { useGame } from '../store/gameStore';
import type { NpcDef } from './NpcLayer';

/**
 * Vẹt quán trà 鹦鹉: dạy nó từ trong sổ từ, nó đố lại bạn.
 * Khi bạn đứng gần (ngoài hội thoại), cứ ~9 giây nó nhại một từ đã học: nghe lại từ cũ mà không phải làm bài.
 */
export function ParrotNpc({ def }: { def: NpcDef }) {
  const pos = def.position as [number, number, number];
  const p = useMemo(() => new Vector3(pos[0], pos[1], pos[2]), [pos]);
  useEffect(() => { npcPositions.set(def.id, p); }, [def.id, p]);
  const bird = useRef<Group>(null);
  const near = useGame((s) => s.nearNpc === def.id);
  const talking = useGame((s) => s.talkingNpc === def.id);
  const [said, setSaid] = useState<string | null>(null);
  const timer = useRef(4);

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    if (bird.current) {
      bird.current.position.y = 1.55 + Math.abs(Math.sin(t * (talking ? 14 : 2))) * (talking ? 0.05 : 0.02);
      bird.current.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z) + Math.sin(t * 1.3) * 0.3;
    }
    const g = useGame.getState();
    const d = Math.hypot(player.pos.x - p.x, player.pos.z - p.z);
    if (g.dialogueNpc || g.minigame || d > 5 || g.parrot.length === 0) return;
    timer.current -= dt;
    if (timer.current > 0) return;
    timer.current = 9;
    const w = g.parrot[Math.floor(Math.random() * g.parrot.length)];
    setSaid(w);
    void speak(`${w}！${w}！`, 1.05);
    setTimeout(() => setSaid((x) => (x === w ? null : x)), 3500);
  });

  return (
    <group>
      <group position={pos}>
        {/* cột đậu */}
        <mesh position={[0, 0.7, 0]} castShadow><cylinderGeometry args={[0.04, 0.05, 1.4, 6]} /><meshStandardMaterial color="#6b4a2b" flatShading /></mesh>
        <mesh position={[0, 1.42, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.5, 6]} /><meshStandardMaterial color="#6b4a2b" /></mesh>
        <group ref={bird} position={[0, 1.55, 0]}>
          <mesh scale={[0.8, 1.1, 0.8]} castShadow><icosahedronGeometry args={[0.12, 1]} /><meshStandardMaterial color="#2fb35a" flatShading /></mesh>
          <mesh position={[0, 0.15, 0.02]}><icosahedronGeometry args={[0.08, 1]} /><meshStandardMaterial color="#e23b3b" flatShading /></mesh>
          <mesh position={[0, 0.13, 0.1]} rotation={[Math.PI / 2.4, 0, 0]}><coneGeometry args={[0.03, 0.08, 5]} /><meshStandardMaterial color="#f5c542" /></mesh>
          <mesh position={[-0.035, 0.17, 0.065]}><sphereGeometry args={[0.012, 5, 5]} /><meshStandardMaterial color="#111" /></mesh>
          <mesh position={[0.035, 0.17, 0.065]}><sphereGeometry args={[0.012, 5, 5]} /><meshStandardMaterial color="#111" /></mesh>
          <mesh position={[0, -0.16, -0.08]} rotation={[-0.5, 0, 0]}><boxGeometry args={[0.06, 0.2, 0.02]} /><meshStandardMaterial color="#2a6fd0" /></mesh>
        </group>
      </group>
      <NameTag title={said ?? def.name} subtitle={said ? '🦜' : def.nameVi} position={[pos[0], pos[1] + 2.15, pos[2]]} height={0.32} highlight={near || !!said} />
    </group>
  );
}
