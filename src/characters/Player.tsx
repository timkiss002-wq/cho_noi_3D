import { use, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useAnimations } from '@react-three/drei';
import { loadRobot } from './robotModel';
import { Box3, LoopOnce, type Group, type Object3D } from 'three';
import { keys } from '../controls/keyboard';
import { player } from './playerState';
import { cam } from '../camera/cameraState';
import { physics } from '../physics/current';
import { groundHeight, resolveMove } from '../physics/world';
import { useGame } from '../store/gameStore';
import { speedFactor } from '../game/hunger';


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

type Anim = 'Idle' | 'Walking' | 'Running' | 'Jump' | 'Wave';

/** Nhân vật người chơi: mô hình RobotExpressive (CC0) với AnimationMixer. */
export function Player() {
  const root = useRef<Group>(null);
  const { scene, animations } = use(loadRobot());
  const { actions } = useAnimations(animations, root);
  const current = useRef<Anim>('Idle');

  // Chuẩn hoá chiều cao khoảng 1.7 m.
  const scale = useMemo(() => 1.7 / naturalHeight(scene), [scene]);

  useEffect(() => {
    scene.traverse((o) => { o.castShadow = true; });
    const j = actions.Jump;
    if (j) { j.setLoop(LoopOnce, 1); j.clampWhenFinished = true; }
    const w = actions.Wave;
    if (w) { w.setLoop(LoopOnce, 1); w.clampWhenFinished = true; }
    actions.Idle?.play();
  }, [actions, scene]);

  function play(name: Anim) {
    if (current.current === name) return;
    const prev = actions[current.current];
    const next = actions[name];
    if (!next) return;
    next.reset().fadeIn(0.18).play();
    prev?.fadeOut(0.18);
    current.current = name;
  }

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const g = useGame.getState();
    const canMove = g.started && !g.paused && !g.dialogueNpc && !g.cinematic && !g.minigame;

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
    const targetSpeed = moving ? (keys.run && hungry >= 1 ? RUN : WALK) * hungry : 0;
    player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 10);

    const w = physics.world;
    if (player.speed > 0.01 && moving) {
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
      actions.Jump?.reset();
      current.current = 'Idle';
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

    // Chọn hoạt ảnh.
    const waving = performance.now() - g.interactAt < 1600;
    if (!player.grounded) play('Jump');
    else if (waving && !moving) play('Wave');
    else if (player.speed > 4) play('Running');
    else if (player.speed > 0.4) play('Walking');
    else play('Idle');

    if (root.current) {
      root.current.position.copy(player.pos);
      root.current.rotation.y = player.heading;
    }
  });

  return (
    <group ref={root}>
      <primitive object={scene} scale={scale} />
    </group>
  );
}

