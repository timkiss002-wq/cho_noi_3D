import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { readables } from './registry';
import { pickSign, type Candidate } from './pickSign';
import { player } from '../characters/playerState';
import { useGame } from '../store/gameStore';

/** Mỗi 0,15 s chọn biển hiệu/bảng tên người chơi đang nhìn ở gần để hiện thẻ đọc. */
export function ReadingSystem() {
  const acc = useRef(0);
  const tmp = useMemo(() => new Vector3(), []);
  const dir = useMemo(() => new Vector3(), []);
  useFrame(({ camera }, dt) => {
    acc.current += dt;
    if (acc.current < 0.15) return;
    acc.current = 0;
    const g = useGame.getState();
    if (!g.started || g.dialogueNpc || g.cinematic || g.minigame) {
      if (g.nearSign && !g.dialogueNpc) g.setNearSign(null);
      return;
    }
    camera.getWorldDirection(dir);
    const cands: Candidate[] = [];
    for (const r of readables.values()) {
      r.getPos(tmp);
      cands.push({ zh: r.zh, x: tmp.x, y: tmp.y, z: tmp.z });
    }
    g.setNearSign(pickSign(cands, player.pos, camera.position, dir));
  });
  return null;
}
