import { use, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box3, type Group, type Object3D } from 'three';
import { keys } from '../controls/keyboard';
import { player } from './playerState';
import { cam } from '../camera/cameraState';
import { physics } from '../physics/current';
import { groundHeight, resolveMove } from '../physics/world';
import { useGame } from '../store/gameStore';
import { speedFactor } from '../game/hunger';
import { clock, fighter } from '../combat/runtime';
import { DODGE } from '../combat/combat';
import { bird } from '../mount/birdRuntime';
import { HumanBody } from './HumanBody';
import { LocalMerge } from '../environments/StaticMerge';
import { REST, blendJoints, poseAt, strideLength, type PoseName } from './humanPose';


const WALK = 2.6;
const RUN = 5.6;
const JUMP_V = 6.2;
const GRAVITY = 18;
const RADIUS = 0.35;

const heights = new WeakMap<Object3D, number>();
/** Chiều cao gốc của mô hình (đo khi tỉ lệ = 1, nhớ lại để lần gắn sau không đo nhầm). */
export function naturalHeight(o: Object3D): number {
  let h = heights.get(o);
  if (h === undefined) {
    const saved = o.scale.clone();
    o.scale.set(1, 1, 1);
    o.updateMatrixWorld(true);
    const b = new Box3().setFromObject(o);
    o.scale.copy(saved);
    h = Math.max(1e-3, b.max.y - b.min.y);
    heights.set(o, h);
  }
  return h;
}

const getSpeed = () => player.speed;

/** Nhân vật người chơi: thân người dựng thủ tục (HumanBody) với tư thế tính tại chỗ (humanPose). */
export function Player() {
  const root = useRef<Group>(null);
  const joints = useMemo(() => ({ ...REST }), []);
  const pose = useRef<PoseName>('idle');
  const phase = useRef(0);
  const lastSwing = useRef(-1);
  function play(name: PoseName) { pose.current = name; }

  useFrame((st, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = st.clock.elapsedTime;
    // tư thế đích theo trạng thái (được chọn bên dưới, khung hình trước), trộn mượt
    const target = poseAt(pose.current, phase.current, t, clock.now - lastSwing.current);
    blendJoints(joints, target, Math.min(1, dt * (pose.current === 'punch' ? 30 : 12)));
    const g = useGame.getState();
    // Đang cưỡi chim: vị trí do chim đặt (SkyBird chạy trước), chỉ đổi hoạt ảnh và nghiêng theo chim
    if (bird.mode === 'riding') {
      play('sit');
      player.speed = 0;
      if (root.current) {
        root.current.position.copy(player.pos);
        root.current.rotation.set(0, player.heading, (bird.flight?.bank ?? 0) * 0.6, 'YXZ');
      }
      return;
    }
    const canMove = g.started && !g.paused && !g.dialogueNpc && !g.cinematic && !g.minigame && !fighter.dead;
    const dodging = canMove && clock.now < fighter.dodgeUntil;

    // Hướng đi theo góc camera.
    let ix = 0;
    let iz = 0;
    if (canMove) {
      if (keys.forward) iz += 1;
      if (keys.back) iz -= 1;
      if (keys.left) ix -= 1;
      if (keys.right) ix += 1;
    }
    const fx = -Math.sin(cam.yaw);
    const fz = -Math.cos(cam.yaw);
    let dx = fx * iz + -fz * ix;
    let dz = fz * iz + fx * ix;
    const len = Math.hypot(dx, dz);
    const moving = len > 0.01;
    if (moving) { dx /= len; dz /= len; }
    const hungry = speedFactor(useGame.getState().hunger);
    const slow = (fighter.blocking ? 0.4 : fighter.swing ? 0.3 : 1) * (clock.now < fighter.hasteUntil ? 1.6 : 1);
    const targetSpeed = moving ? (keys.run && hungry >= 1 && slow >= 1 ? RUN : WALK) * hungry * slow : 0;
    player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 10);

    const w = physics.world;
    if (dodging) {
      // Lướt né: đi nhanh theo hướng đã chọn
      const next = resolveMove(
        { x: player.pos.x, z: player.pos.z },
        { x: player.pos.x + fighter.dodgeDir.x * DODGE.speed * dt, z: player.pos.z + fighter.dodgeDir.z * DODGE.speed * dt },
        player.pos.y, RADIUS, w,
      );
      if (groundHeight(next.x, next.z, w) !== null) { player.pos.x = next.x; player.pos.z = next.z; }
    } else if (player.speed > 0.01 && moving) {
      const next = resolveMove(
        { x: player.pos.x, z: player.pos.z },
        { x: player.pos.x + dx * player.speed * dt, z: player.pos.z + dz * player.speed * dt },
        player.pos.y, RADIUS, w,
      );
      player.pos.x = next.x;
      player.pos.z = next.z;
      // Xoay mặt theo hướng đi (đường ngắn nhất).
      const want = Math.atan2(dx, dz);
      let diff = want - player.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      player.heading += diff * Math.min(1, dt * 12);
    }

    const ground = groundHeight(player.pos.x, player.pos.z, w) ?? player.pos.y;
    if (canMove && keys.jump && player.grounded) {
      player.vy = JUMP_V;
      player.grounded = false;
    }
    if (player.grounded && Math.abs(ground - player.pos.y) < 0.5) {
      player.pos.y = ground; // bám mặt cầu dốc
    } else {
      player.vy -= GRAVITY * dt;
      player.pos.y += player.vy * dt;
      if (player.pos.y <= ground) {
        player.pos.y = ground;
        player.vy = 0;
        player.grounded = true;
      } else {
        player.grounded = false;
      }
    }

    // Chọn tư thế.
    phase.current += (player.speed * dt / strideLength(player.speed)) * Math.PI * 2;
    const waving = performance.now() - g.interactAt < 1600;
    const sw = fighter.swing;
    if (sw && sw.started !== lastSwing.current) lastSwing.current = sw.started;
    const punching = clock.now - lastSwing.current < 0.5;
    if (fighter.dead) play('death');
    else if (dodging) play('run');
    else if (punching) play('punch');
    else if (!player.grounded) play('jump');
    else if (waving && !moving) play('wave');
    else if (player.speed > 4) play('run');
    else if (player.speed > 0.4) play('walk');
    else play('idle');

    if (root.current) {
      root.current.position.copy(player.pos);
      root.current.rotation.set(0, player.heading, 0);
    }
  });

  return (
    <>
      <group ref={root}>
        <LocalMerge><HumanBody joints={joints} getSpeed={getSpeed} /></LocalMerge>
      </group>
    </>
  );
}

