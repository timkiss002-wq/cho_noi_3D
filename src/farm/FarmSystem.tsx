import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { COOP, CHICKEN_PEN, COW, FARM_PLOTS } from '../environments/layout';
import { player } from '../characters/playerState';
import { useGame } from '../store/gameStore';
import { waterNear } from '../fishing/spots';

/** Mỗi 0,15 s: người chơi đứng cạnh ô ruộng / chuồng gà / bò / bờ nước nào; cập nhật cá cắn câu. */
export function FarmSystem() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.15) return;
    acc.current = 0;
    const g = useGame.getState();
    if (!g.started || g.paused) return;
    const { x, z } = player.pos;
    let near: string | null = null;
    let bd = 1.7;
    FARM_PLOTS.forEach((p, i) => { const d = Math.max(Math.abs(p.x - x), Math.abs(p.z - z)); if (d < bd) { bd = d; near = `plot:${i}`; } });
    if (!near && (Math.hypot(COOP.x - x, COOP.z - z) < 2.4 || Math.hypot(CHICKEN_PEN.x - x, CHICKEN_PEN.z - z) < CHICKEN_PEN.r + 1)) near = 'coop';
    if (!near && Math.hypot(COW.x - x, COW.z - z) < 2.6) near = 'cow';
    g.setNearFarm(g.dialogueNpc ? null : near);
    g.setNearWater(!g.dialogueNpc && !!waterNear(x, z));
    g.fishTick(Date.now());
  });
  return null;
}
