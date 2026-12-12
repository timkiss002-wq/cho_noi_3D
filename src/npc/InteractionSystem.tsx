import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { player } from '../characters/playerState';
import { npcPositions } from './registry';
import { NPCS } from './NpcLayer';
import { BRIDGES, gatePosition } from '../environments/layout';
import { lockedBridges, selectLevel, useGame } from '../store/gameStore';

/** Mỗi 0,1 s tìm NPC gần nhất trong tầm nói chuyện và cổng khóa ở gần (chỉ cập nhật store khi đổi). */
export function InteractionSystem() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.1) return;
    acc.current = 0;
    const g = useGame.getState();
    let near: string | null = null;
    let best = Infinity;
    for (const n of NPCS) {
      const p = npcPositions.get(n.id);
      if (!p) continue;
      const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
      if (d < n.talkRadius && d < best) { best = d; near = n.id; }
    }
    let gate: string | null = null;
    const locked = lockedBridges(selectLevel(g));
    for (const b of BRIDGES) {
      if (!locked.includes(b.id)) continue;
      const gp = gatePosition(b);
      if (Math.hypot(gp.x - player.pos.x, gp.z - player.pos.z) < 3.4) gate = b.id;
    }
    g.setNear(near, gate);
  });
  return null;
}
