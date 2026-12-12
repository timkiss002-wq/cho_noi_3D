import { Vector3 } from 'three';
import { PLAYER_SPAWN } from '../environments/layout';

/** Trạng thái nhân vật dùng chung giữa nhân vật, camera và hệ thống tương tác (không qua React). */
export const player = {
  pos: new Vector3(...PLAYER_SPAWN),
  vy: 0,
  grounded: true,
  heading: Math.PI, // nhìn về phía bắc (-Z)
  speed: 0,
};

export function resetPlayer() {
  player.pos.set(...PLAYER_SPAWN);
  player.vy = 0;
  player.grounded = true;
  player.heading = Math.PI;
}
