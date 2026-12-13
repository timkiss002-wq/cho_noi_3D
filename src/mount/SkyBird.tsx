import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MeshStandardMaterial, type Group } from 'three';
import { player } from '../characters/playerState';
import { cam } from '../camera/cameraState';
import { keys } from '../controls/keyboard';
import { physics } from '../physics/current';
import { groundHeight } from '../physics/world';
import { useGame } from '../store/gameStore';
import { fighter } from '../combat/runtime';
import { playSfx } from '../audio/sfx';
import { flat } from '../environments/shared';
import { FLIGHT, flyTo, stepFlight } from './mount';
import { bird, dismount, mountBird, nearBird, nearNest, NEST_SPOT, setBirdMode } from './birdRuntime';
import { useMount } from './mountStore';

/**
 * 小云 — chim cưỡi 云羽鸟 (thiết kế riêng cho game, dựng bằng khối hình học):
 * thân trắng ngọc, cánh hai đốt sải ~8 m mặt dưới xanh ngọc, mào ba lông vàng, hai dải đuôi dài đầu phát sáng,
 * yên lụa đỏ viền vàng có tua. Bay theo hướng camera, vỗ cánh theo tốc độ, nghiêng khi rẽ.
 */
/** độ cao chân người cưỡi so với gốc chim (yên ở ~2,08 m, tư thế ngồi hạ hông) */
const RIDER_Y = 1.62;
const WHITE = '#eef6f1';
const SHADE = '#cfe3dc';
const JADE = '#3fa89a';
const GOLD = '#e8b44a';
const glowMat = (c: [number, number, number]) => new MeshStandardMaterial({ color: '#ffffff', emissive: `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`, emissiveIntensity: 1.3, toneMapped: false, side: DoubleSide });

function Wing({ side, wingRef, outerRef }: { side: 1 | -1; wingRef: React.RefObject<Group | null>; outerRef: React.RefObject<Group | null> }) {
  const under = flat(JADE);
  return (
    <group ref={wingRef} position={[side * 0.45, 1.55, 0.25]}>
      {/* đốt trong */}
      <mesh position={[side * 0.78, 0, 0]} castShadow material={flat(WHITE)}><boxGeometry args={[1.55, 0.09, 0.95]} /></mesh>
      <mesh position={[side * 0.78, -0.05, -0.05]} rotation={[Math.PI / 2, 0, 0]} material={under}><planeGeometry args={[1.5, 0.95]} /></mesh>
      {/* lông phủ cánh (lớp vảy lông) */}
      {[0.2, 0.6, 1.0, 1.4].map((x, i) => (
        <mesh key={i} position={[side * x, 0.02, -0.5]} rotation={[0, side * 0.1, 0]} castShadow material={flat(i % 2 ? WHITE : SHADE)}><boxGeometry args={[0.42, 0.06, 0.5]} /></mesh>
      ))}
      <group ref={outerRef} position={[side * 1.55, 0, 0]}>
        <mesh position={[side * 0.6, 0, 0.05]} castShadow material={flat(WHITE)}><boxGeometry args={[1.2, 0.07, 0.72]} /></mesh>
        <mesh position={[side * 0.6, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]} material={under}><planeGeometry args={[1.15, 0.7]} /></mesh>
        {/* lông bay chính xòe ra sau */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[side * (0.45 + i * 0.27), -0.01, -0.42 - i * 0.03]} rotation={[0, side * (0.15 + i * 0.12), 0]} castShadow material={flat(i > 3 ? JADE : WHITE)}>
            <boxGeometry args={[0.17, 0.035, 0.95 + i * 0.06]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Ribbon({ x, color, refs }: { x: number; color: [number, number, number]; refs: React.RefObject<(Group | null)[]> }) {
  const tip = useMemo(() => glowMat(color), [color]);
  // chuỗi 5 đốt lồng nhau: mỗi đốt xoay nhẹ theo sóng → dải lụa uốn lượn
  const seg = (i: number): React.ReactNode => (
    <group ref={(g) => { refs.current[i] = g; }} position={[0, 0, i === 0 ? 0 : -0.62]}>
      <mesh position={[0, 0, -0.31]} rotation={[Math.PI / 2, 0, 0]} material={i === 4 ? tip : flat(i > 2 ? JADE : WHITE)}>
        <planeGeometry args={[i === 4 ? 0.12 : 0.16, 0.64]} />
      </mesh>
      {i < 4 && seg(i + 1)}
    </group>
  );
  return <group position={[x, 1.35, -1.25]}>{seg(0)}</group>;
}

export function SkyBird() {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const wingL = useRef<Group>(null);
  const wingR = useRef<Group>(null);
  const outerL = useRef<Group>(null);
  const outerR = useRef<Group>(null);
  const legs = useRef<Group>(null);
  const head = useRef<Group>(null);
  const ribL = useRef<(Group | null)[]>([]);
  const ribR = useRef<(Group | null)[]>([]);
  const fold = useRef(1);
  const flapPhase = useRef(0);
  const lastFlapSfx = useRef(0);
  const acc = useRef(0);

  // Phím E: cưỡi khi chim chờ bên cạnh, đáp khi đang bay
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyE' || e.repeat) return;
      const g = useGame.getState();
      if (!g.started || g.paused || g.dialogueNpc || g.minigame || g.cinematic) return;
      if (bird.mode === 'riding') {
        if (!dismount()) g.showToast('Bên dưới là vực: bay tới trên một hòn đảo (cách mặt đất < 4 m) rồi nhấn E để đáp.');
        return;
      }
      if (!g.nearNpc && mountBird()) g.showToast('Đã lên lưng 小云! W bay theo hướng nhìn · Space lên · Shift nhanh · E đáp');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useFrame((st, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = st.clock.elapsedTime;
    const g = useGame.getState();
    const frozen = !g.started || g.paused || g.minigame || g.cinematic;
    const ground = (x: number, z: number) => groundHeight(x, z, physics.world);
    let flapAmp = 0;
    let flapHz = 2;
    let wantFold = 1;
    let bank = 0;
    let pitch = 0;

    if (bird.mode === 'riding' && bird.flight) {
      if (!frozen) {
        if (fighter.dead) { dismount(); }
        const sec = performance.now() / 1000;
        const lift = sec < bird.liftUntil ? bird.lift : 0;
        // A/D xoay camera (và hướng bay theo camera)
        if (keys.left) cam.yaw += 1.5 * dt;
        if (keys.right) cam.yaw -= 1.5 * dt;
        if (bird.autopilot) {
          const target = { x: NEST_SPOT.x, y: NEST_SPOT.y + 2.5, z: NEST_SPOT.z };
          const r = flyTo(bird.flight.pos, target, 15, dt);
          const turn = Math.atan2(Math.sin(r.heading - bird.flight.heading), Math.cos(r.heading - bird.flight.heading));
          bird.flight = { ...bird.flight, pos: r.pos, heading: bird.flight.heading + turn * Math.min(1, dt * 3), speed: 15, vy: 0, bank: -turn * 0.5 };
          cam.yaw += Math.atan2(Math.sin(bird.flight.heading - Math.PI - cam.yaw), Math.cos(bird.flight.heading - Math.PI - cam.yaw)) * Math.min(1, dt * 2);
          if (r.arrived) { bird.autopilot = false; bird.flight.pos.y = NEST_SPOT.y + 1; dismount(); }
        } else {
          bird.flight = stepFlight({ ...bird.flight, gear: bird.gear }, {
            forward: keys.forward, back: keys.back, up: keys.jump, boost: keys.run, camYaw: cam.yaw, camPitch: cam.pitch, lift,
          }, dt, ground);
        }
      }
      const f = bird.flight;
      if (f) {
        bird.pos = { ...f.pos };
        bird.heading = f.heading;
        bank = f.bank;
        pitch = Math.max(-0.5, Math.min(0.5, -f.vy * 0.05));
        const climbing = f.vy > 1.5 || f.speed < 7;
        flapAmp = f.speed > FLIGHT.cruise * 1.3 ? 0.12 : climbing ? 0.75 : 0.38;
        flapHz = climbing ? 3.6 : 2.3;
        wantFold = f.speed > FLIGHT.cruise * 1.3 ? 0.35 : 0;
        // người cưỡi ngồi trên yên
        const sx = Math.sin(f.heading) * 0.05;
        const sz = Math.cos(f.heading) * 0.05;
        player.pos.set(f.pos.x + sx, f.pos.y + RIDER_Y, f.pos.z + sz);
        player.heading = f.heading;
      }
    } else if (bird.mode === 'coming' || bird.mode === 'home') {
      if (!frozen) {
        const dest = bird.mode === 'home' ? NEST_SPOT : bird.target;
        const r = flyTo(bird.pos, dest, 14, dt);
        bird.pos = r.pos;
        const turn = Math.atan2(Math.sin(r.heading - bird.heading), Math.cos(r.heading - bird.heading));
        bird.heading += turn * Math.min(1, dt * 4);
        bank = -turn * 0.4;
        if (r.arrived) {
          const next = bird.mode === 'home' ? 'nest' : 'waiting';
          setBirdMode(next);
          if (next === 'waiting') {
            bird.heading = Math.atan2(player.pos.x - bird.pos.x, player.pos.z - bird.pos.z) + Math.PI / 2;
            playSfx('chirp');
          }
        }
      }
      flapAmp = 0.7; flapHz = 3.2; wantFold = 0;
    } else {
      // đậu ở tổ / chờ bên cạnh: thỉnh thoảng rỉa lông, quay đầu
      wantFold = 1;
      if (!frozen && bird.mode === 'waiting' && Math.hypot(player.pos.x - bird.pos.x, player.pos.z - bird.pos.z) > 45) setBirdMode('home');
    }

    // Gợi ý cho HUD (10 lần/giây)
    acc.current += dt;
    if (acc.current > 0.1) {
      acc.current = 0;
      const m = useMount.getState();
      const near = bird.mode === 'waiting' && nearBird() ? 'ready' : bird.mode === 'nest' && nearNest() ? 'nest' : null;
      m.setNear(g.dialogueNpc ? null : near);
    }

    // ---------- hoạt ảnh ----------
    fold.current += (wantFold - fold.current) * Math.min(1, dt * 4);
    flapPhase.current += dt * flapHz * Math.PI * 2;
    const flap = Math.sin(flapPhase.current) * flapAmp;
    const outer = Math.sin(flapPhase.current - 0.7) * flapAmp * 0.8;
    const k = fold.current;
    if (flapAmp > 0.5 && Math.sin(flapPhase.current) > 0.95 && t - lastFlapSfx.current > 0.5 && bird.mode !== 'nest') {
      lastFlapSfx.current = t;
      const d = Math.hypot(player.pos.x - bird.pos.x, player.pos.z - bird.pos.z);
      if (d < 18) playSfx('flap');
    }
    for (const [w, o, s] of [[wingL, outerL, -1], [wingR, outerR, 1]] as const) {
      if (w.current) {
        w.current.rotation.z = s * (flap * (1 - k) + -0.25 * k);
        w.current.rotation.y = s * -1.35 * k; // gập cánh dọc thân
        w.current.rotation.x = 0.1 * k;
      }
      if (o.current) {
        o.current.rotation.z = s * outer * (1 - k);
        o.current.rotation.y = s * -2.4 * k; // đốt ngoài gập ngược về sau
      }
    }
    if (legs.current) legs.current.rotation.x += ((k > 0.5 ? 0 : 1.25) - legs.current.rotation.x) * Math.min(1, dt * 5);
    if (head.current) {
      head.current.rotation.y = k > 0.5 ? Math.sin(t * 0.7) * 0.5 : 0;
      head.current.rotation.x = k > 0.5 ? Math.max(0, Math.sin(t * 0.37 + 1) - 0.8) * 2 : -pitch * 0.6;
    }
    ribL.current.forEach((r, i) => { if (r) { r.rotation.x = Math.sin(t * 3 - i * 0.9) * 0.22 + (i === 0 ? 0.25 * k : 0); r.rotation.y = Math.sin(t * 2.1 - i) * 0.08; } });
    ribR.current.forEach((r, i) => { if (r) { r.rotation.x = Math.sin(t * 3 - i * 0.9 + 0.6) * 0.22 + (i === 0 ? 0.25 * k : 0); r.rotation.y = Math.sin(t * 2.1 - i + 0.4) * 0.08; } });
    if (body.current) body.current.position.y = flapAmp > 0 ? -flap * 0.12 : Math.sin(t * 1.4) * 0.02;
    if (root.current) {
      root.current.position.set(bird.pos.x, bird.pos.y, bird.pos.z);
      root.current.rotation.set(pitch, bird.heading, bank, 'YXZ');
    }
  }, -1);

  const ribbonGold = useMemo<[number, number, number]>(() => [1.0, 0.8, 0.35], []);
  const ribbonJade = useMemo<[number, number, number]>(() => [0.35, 1.0, 0.85], []);
  return (
    <group ref={root} rotation-order="YXZ" scale={1.15}>
      <group ref={body}>
        {/* thân + ức */}
        <mesh position={[0, 1.25, 0]} scale={[0.62, 0.55, 1.25]} castShadow material={flat(WHITE)}><sphereGeometry args={[1, 14, 10]} /></mesh>
        <mesh position={[0, 1.12, 0.72]} scale={[0.5, 0.5, 0.55]} castShadow material={flat('#f7fbf8')}><sphereGeometry args={[1, 10, 8]} /></mesh>
        <mesh position={[0, 1.02, -0.2]} scale={[0.5, 0.3, 0.9]} material={flat(SHADE)}><sphereGeometry args={[1, 10, 6]} /></mesh>
        {/* cổ + đầu */}
        <mesh position={[0, 1.62, 1.12]} rotation={[0.75, 0, 0]} castShadow material={flat(WHITE)}><cylinderGeometry args={[0.2, 0.32, 0.8, 9]} /></mesh>
        <group ref={head} position={[0, 1.95, 1.42]}>
          <mesh castShadow material={flat(WHITE)}><sphereGeometry args={[0.32, 12, 9]} /></mesh>
          <mesh position={[0, -0.05, 0.42]} rotation={[Math.PI / 2, 0, 0]} castShadow material={flat(GOLD, { metalness: 0.2, roughness: 0.5 })}><coneGeometry args={[0.09, 0.42, 6]} /></mesh>
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.2, 0.07, 0.18]}>
              <mesh material={flat('#1b2430')}><sphereGeometry args={[0.06, 8, 6]} /></mesh>
              <mesh position={[s * 0.01, 0.02, 0.05]} material={glowMat([0.6, 1, 0.95])}><sphereGeometry args={[0.018, 6, 4]} /></mesh>
              {/* vệt xanh ngọc quanh mắt */}
              <mesh position={[s * 0.035, 0, -0.08]} rotation={[0, s * 0.5, 0]} material={flat(JADE)}><boxGeometry args={[0.03, 0.05, 0.22]} /></mesh>
            </group>
          ))}
          {/* mào ba lông vàng cong ra sau */}
          {[[0, 0.62, 0.0], [-0.09, 0.5, -0.06], [0.09, 0.5, -0.06]].map(([x, len, z], i) => (
            <mesh key={i} position={[x, 0.3, -0.12 + z]} rotation={[-1.05 - i * 0.12, 0, x * 2]} material={flat(GOLD, { emissive: '#7a4a00', emissiveIntensity: 0.3 })}>
              <coneGeometry args={[0.045, len, 5]} />
            </mesh>
          ))}
        </group>
        {/* yên lụa */}
        <group position={[0, 1.76, 0.05]}>
          <mesh castShadow material={flat('#b3261e')}><boxGeometry args={[0.8, 0.1, 0.85]} /></mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.42, -0.18, 0]} rotation={[0, 0, s * 0.35]} material={flat('#b3261e')}><boxGeometry args={[0.06, 0.4, 0.8]} /></mesh>
              <mesh position={[s * 0.47, -0.4, 0]} rotation={[0, 0, s * 0.35]} material={flat(GOLD, { metalness: 0.5, roughness: 0.4 })}><boxGeometry args={[0.04, 0.05, 0.82]} /></mesh>
              <mesh position={[s * 0.5, -0.55, 0.3]} material={flat(GOLD)}><coneGeometry args={[0.04, 0.22, 5]} /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.12, 0.38]} material={flat(GOLD, { metalness: 0.5, roughness: 0.4 })}><torusGeometry args={[0.1, 0.025, 6, 12]} /></mesh>
        </group>
        <Wing side={-1} wingRef={wingL} outerRef={outerL} />
        <Wing side={1} wingRef={wingR} outerRef={outerR} />
        {/* quạt đuôi */}
        {[-2, -1, 0, 1, 2].map((i) => (
          <mesh key={i} position={[i * 0.12, 1.32, -1.45]} rotation={[-0.1, i * 0.22, 0]} castShadow material={flat(i === 0 ? JADE : WHITE)}><boxGeometry args={[0.2, 0.04, 1.1]} /></mesh>
        ))}
        <Ribbon x={-0.12} color={ribbonJade} refs={ribL} />
        <Ribbon x={0.12} color={ribbonGold} refs={ribR} />
        {/* chân */}
        <group ref={legs} position={[0, 0.95, 0.05]}>
          {[-1, 1].map((s) => (
            <group key={s} position={[s * 0.25, 0, 0]}>
              <mesh position={[0, -0.45, 0]} material={flat(GOLD)}><cylinderGeometry args={[0.05, 0.06, 0.9, 6]} /></mesh>
              {[-0.5, 0, 0.5].map((a) => (
                <mesh key={a} position={[Math.sin(a) * 0.14, -0.9, Math.cos(a) * 0.14]} rotation={[Math.PI / 2, 0, -a]} material={flat(GOLD)}><coneGeometry args={[0.035, 0.3, 4]} /></mesh>
              ))}
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
