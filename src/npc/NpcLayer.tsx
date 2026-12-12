import { use, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations } from '@react-three/drei';
import { loadRobot } from '../characters/robotModel';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Color, Vector3, type Group, type Mesh, type MeshStandardMaterial } from 'three';
import { Boss, type NpcLook } from './Boss';
import { ParrotNpc } from './Parrot';
import { npcPositions } from './registry';
import { NameTag } from '../components/TextSprite';
import { naturalHeight } from '../characters/Player';
import { player } from '../characters/playerState';
import { useGame, QUESTS, JOBS, STORY, MISSIONS, thingName } from '../store/gameStore';
import { missionFor, progressOf as missionProgress } from '../quest/missions';
import { currentStep } from '../story/story';
import npcsJson from '../data/npcs.json';

export interface NpcDef {
  id: string; name: string; nameVi: string; role: 'vendor' | 'villager' | 'herbalist' | 'parrot' | 'smith'; model: 'robot' | 'parrot' | NpcLook;
  position?: number[]; facing?: number; path?: number[][]; speed?: number; tint?: string; talkRadius: number;
  greeting: { zh: string; vi: string };
  lines?: Record<string, { zh: string; vi: string }>;
}
export const NPCS = npcsJson as NpcDef[];

function QuestMarker({ y }: { y: number }) {
  const ref = useRef<Group>(null);
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.rotation.y = s.clock.elapsedTime * 1.6;
    ref.current.position.y = y + Math.sin(s.clock.elapsedTime * 2.4) * 0.08;
  });
  return (
    <group ref={ref}>
      <mesh>
        <octahedronGeometry args={[0.16, 0]} />
        <meshBasicMaterial color={[3, 2.2, 0.6]} toneMapped={false} />
      </mesh>
    </group>
  );
}

function BossNpc({ def }: { def: NpcDef }) {
  const mood = useGame((s) => s.npcMood[def.id] ?? 'neutral');
  const talking = useGame((s) => s.talkingNpc === def.id);
  const near = useGame((s) => s.nearNpc === def.id);
  const hasQuest = useGame((s) => {
    if (currentStep(s.story, STORY, s.jobs.done)?.npc === def.id) return true;
    if (def.role === 'vendor') return s.stall.questIndex < QUESTS.length;
    const m = missionFor(MISSIONS, s.missions, def.id);
    // Người giao nhiệm vụ: dấu vàng khi có việc mới hoặc việc đã đủ điều kiện nộp
    if (m) return !m.active || missionProgress(m.def, s.missions[m.def.id], s.kills, { ...s.bag, ...s.keyItems }, thingName).every((p) => p.ok);
    if (def.role !== 'herbalist') return false;
    const job = JOBS.find((j) => j.id === s.jobs.active);
    // 王奶奶: dấu vàng khi có việc mới để nhận, hoặc khi đã hái đủ
    return !job || (s.bag[job.item] ?? 0) >= job.count;
  });
  const pos = def.position as [number, number, number];
  useEffect(() => { npcPositions.set(def.id, new Vector3(pos[0], pos[1], pos[2])); }, [def.id, pos]);
  return (
    <group>
      <Boss mood={mood} talking={talking} position={pos} variant={def.model as NpcLook} facing={def.facing ?? 0} />
      <NameTag title={def.name} subtitle={def.nameVi} position={[pos[0], pos[1] + 2.35, pos[2]]} highlight={near} />
      {hasQuest && <group position={[pos[0], 0, pos[2]]}><QuestMarker y={pos[1] + 2.85} /></group>}
    </group>
  );
}

/** NPC dân làng đi dạo theo lộ trình (mô hình robot CC0 nhuộm màu riêng). */
function WalkerNpc({ def }: { def: NpcDef }) {
  const { scene, animations } = use(loadRobot());
  const model = useMemo(() => {
    const m = clone(scene) as Group;
    m.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        const mat = (mesh.material as MeshStandardMaterial).clone();
        if (mat.name.includes('Main') && def.tint) mat.color = new Color(def.tint);
        mesh.material = mat;
      }
    });
    return m;
  }, [scene, def.tint]);
  const scale = useMemo(() => 1.35 / naturalHeight(scene), [scene]);
  const root = useRef<Group>(null);
  const { actions } = useAnimations(animations, root);
  const st = useRef({ seg: 0, t: 0, wait: 0, anim: '' });
  const near = useGame((s) => s.nearNpc === def.id);
  const pos = useMemo(() => new Vector3(...(def.path![0] as [number, number, number])), [def.path]);

  useEffect(() => { npcPositions.set(def.id, pos); }, [def.id, pos]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const g = useGame.getState();
    const path = def.path!;
    const s = st.current;
    const talking = g.dialogueNpc === def.id;
    const play = (name: string) => {
      if (s.anim === name) return;
      actions[s.anim]?.fadeOut(0.25);
      actions[name]?.reset().fadeIn(0.25).play();
      s.anim = name;
    };
    let heading = root.current?.rotation.y ?? 0;
    if (talking || g.nearNpc === def.id) {
      // Dừng lại, quay mặt về người chơi.
      heading = Math.atan2(player.pos.x - pos.x, player.pos.z - pos.z);
      play(talking && performance.now() - g.interactAt < 2200 ? 'Wave' : 'Idle');
    } else if (s.wait > 0) {
      s.wait -= dt;
      play('Idle');
    } else {
      const a = path[s.seg];
      const b = path[(s.seg + 1) % path.length];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      s.t += ((def.speed ?? 1) * dt) / len;
      if (s.t >= 1) { s.t = 0; s.seg = (s.seg + 1) % path.length; s.wait = 1.5 + Math.random() * 2; }
      pos.set(a[0] + (b[0] - a[0]) * s.t, a[1], a[2] + (b[2] - a[2]) * s.t);
      heading = Math.atan2(b[0] - a[0], b[2] - a[2]);
      play('Walking');
    }
    if (root.current) {
      root.current.position.copy(pos);
      const r = root.current.rotation.y;
      let d = heading - r;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      root.current.rotation.y = r + d * Math.min(1, dt * 6);
    }
  });

  const tag = useRef<Group>(null);
  useFrame(() => { tag.current?.position.set(pos.x, pos.y + 1.75, pos.z); });

  return (
    <>
      <group ref={root}><primitive object={model} scale={scale} /></group>
      <group ref={tag}><NameTag title={def.name} subtitle={def.nameVi} position={[0, 0, 0]} height={0.36} highlight={near} /></group>
    </>
  );
}

export function NpcLayer() {
  return (
    <>
      {NPCS.map((n) => (n.model === 'parrot' ? <ParrotNpc key={n.id} def={n} /> : n.model !== 'robot' ? <BossNpc key={n.id} def={n} /> : <WalkerNpc key={n.id} def={n} />))}
    </>
  );
}
