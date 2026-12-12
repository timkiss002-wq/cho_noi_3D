import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { Color, MeshStandardMaterial, type Group, type Mesh, type Sprite, type Texture } from 'three';
import { physics } from '../physics/current';
import { groundHeight } from '../physics/world';
import { player } from '../characters/playerState';
import { NameTag, makeTextTexture } from '../components/TextSprite';
import { clock, drops, floats, monsters } from './runtime';
import type { Monster } from './ai';

interface Look { body: string; belly: string; stripe?: string; ears: 'round' | 'long' | 'pointy'; len: number; tall: number; tail: number }
const LOOKS: Record<string, Look> = {
  tiger: { body: '#e3832b', belly: '#f6ead6', stripe: '#1c1410', ears: 'round', len: 1.5, tall: 0.62, tail: 0.9 },
  rabbit: { body: '#f2efe8', belly: '#ffffff', ears: 'long', len: 0.5, tall: 0.32, tail: 0.1 },
  wolf: { body: '#7d8088', belly: '#c9c6bf', ears: 'pointy', len: 1.2, tall: 0.55, tail: 0.7 },
};

/** Thú bốn chân dựng bằng khối đơn giản (không dùng mô hình có bản quyền). */
function Beast({ m }: { m: Monster }) {
  const look = LOOKS[m.def.id] ?? LOOKS.wolf;
  const s = m.def.size;
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const legs = useRef<(Group | null)[]>([]);
  const hpFill = useRef<Mesh>(null);
  const hpGroup = useRef<Group>(null);
  const mats = useMemo(() => ({
    body: new MeshStandardMaterial({ color: look.body, roughness: 0.8 }),
    belly: new MeshStandardMaterial({ color: look.belly, roughness: 0.9 }),
    stripe: new MeshStandardMaterial({ color: look.stripe ?? look.body, roughness: 0.9 }),
    eye: new MeshStandardMaterial({ color: '#111', emissive: m.def.behavior === 'flee' ? '#000' : '#ffcc33', emissiveIntensity: 0.6 }),
    nose: new MeshStandardMaterial({ color: '#3a2020' }),
  }), [look, m.def.behavior]);
  useEffect(() => () => { for (const v of Object.values(mats)) v.dispose(); }, [mats]);
  const walk = useRef(0);
  const red = useMemo(() => new Color('#ff2222'), []);
  const black = useMemo(() => new Color('#000000'), []);

  useFrame((_, dt) => {
    const r = root.current;
    if (!r) return;
    const y = groundHeight(m.x, m.z, physics.world) ?? 0;
    r.position.set(m.x, y, m.z);
    r.rotation.y = m.heading;
    const deadFor = m.state === 'dead' ? clock.now - (m.respawnAt - m.def.respawnSec) : -1;
    r.visible = deadFor < 2.5;
    // Chân bước theo tốc độ
    walk.current += dt * (m.speedNow > 0 ? 4 + m.speedNow * 2.2 : 0);
    const swing = m.speedNow > 0 ? Math.sin(walk.current) * 0.6 : 0;
    legs.current.forEach((l, i) => { if (l) l.rotation.x = (i % 2 === 0 ? 1 : -1) * (i < 2 ? swing : -swing); });
    const b = body.current;
    if (b) {
      if (deadFor >= 0) {
        b.rotation.z = Math.min(Math.PI / 2, deadFor * 4);
        b.position.y = -Math.min(0.6, Math.max(0, deadFor - 1.2) * 0.5) * s;
      } else {
        b.rotation.z = 0;
        b.position.y = 0;
        // Chồm lên khi chuẩn bị vồ
        b.rotation.x += ((m.state === 'windup' ? -0.35 : 0) - b.rotation.x) * Math.min(1, dt * 10);
        b.position.y = m.state === 'windup' ? -0.05 * s : 0;
      }
    }
    // Nháy đỏ khi trúng đòn
    const hit = clock.now - m.hitAt < 0.14;
    mats.body.emissive.copy(hit ? red : black);
    mats.belly.emissive.copy(hit ? red : black);
    // Thanh máu
    const near = Math.hypot(m.x - player.pos.x, m.z - player.pos.z) < 9;
    if (hpGroup.current) hpGroup.current.visible = deadFor < 0 && (near || m.hp < m.def.hp);
    if (hpFill.current) {
      const f = Math.max(0, m.hp / m.def.hp);
      hpFill.current.scale.x = Math.max(0.001, f);
      hpFill.current.position.x = -(1 - f) * 0.5;
    }
  });

  const L = look.len * s; const T = look.tall * s; const W = (m.def.id === 'rabbit' ? 0.32 : 0.55) * s;
  const legH = T * 0.75;
  const legPos: [number, number][] = [[W * 0.32, L * 0.32], [-W * 0.32, L * 0.32], [W * 0.32, -L * 0.32], [-W * 0.32, -L * 0.32]];
  return (
    <group ref={root}>
      <group ref={body}>
        {/* thân */}
        <mesh position={[0, legH + T * 0.35, 0]} castShadow material={mats.body}>
          <boxGeometry args={[W, T * 0.7, L]} />
        </mesh>
        <mesh position={[0, legH + T * 0.08, 0]} material={mats.belly}>
          <boxGeometry args={[W * 0.9, T * 0.18, L * 0.8]} />
        </mesh>
        {look.stripe && [-0.3, -0.1, 0.1, 0.3].map((z) => (
          <mesh key={z} position={[0, legH + T * 0.71, z * L]} material={mats.stripe}>
            <boxGeometry args={[W * 1.02, T * 0.06, L * 0.06]} />
          </mesh>
        ))}
        {look.stripe && [-0.25, 0.05, 0.3].map((z) => [1, -1].map((side) => (
          <mesh key={`${z}${side}`} position={[side * W * 0.51, legH + T * 0.45, z * L]} material={mats.stripe}>
            <boxGeometry args={[0.02, T * 0.4, L * 0.05]} />
          </mesh>
        )))}
        {/* đầu */}
        <group position={[0, legH + T * 0.65, L * 0.55]}>
          <mesh castShadow material={mats.body}>
            <boxGeometry args={[W * 0.95, T * 0.6, T * 0.6]} />
          </mesh>
          <mesh position={[0, -T * 0.1, T * 0.33]} material={mats.belly}>
            <boxGeometry args={[W * 0.55, T * 0.3, T * 0.2]} />
          </mesh>
          <mesh position={[0, -T * 0.02, T * 0.44]} material={mats.nose}>
            <boxGeometry args={[W * 0.16, T * 0.1, T * 0.05]} />
          </mesh>
          {[1, -1].map((side) => (
            <mesh key={side} position={[side * W * 0.24, T * 0.1, T * 0.31]} material={mats.eye}>
              <boxGeometry args={[W * 0.1, T * 0.08, 0.02]} />
            </mesh>
          ))}
          {look.stripe && (
            <mesh position={[0, T * 0.31, 0]} material={mats.stripe}>
              <boxGeometry args={[W * 0.1, 0.02, T * 0.4]} />
            </mesh>
          )}
          {[1, -1].map((side) => (
            <mesh key={side} position={[side * W * 0.32, T * (look.ears === 'long' ? 0.75 : 0.38), -T * 0.1]} rotation={[look.ears === 'long' ? -0.2 : 0, 0, side * (look.ears === 'pointy' ? -0.15 : 0)]} material={mats.body}>
              <boxGeometry args={look.ears === 'long' ? [W * 0.16, T * 1.0, W * 0.08] : [W * 0.2, T * (look.ears === 'pointy' ? 0.35 : 0.2), W * 0.1]} />
            </mesh>
          ))}
        </group>
        {/* đuôi */}
        <mesh position={[0, legH + T * 0.55, -L * 0.5 - look.tail * s * 0.4]} rotation={[0.9, 0, 0]} material={look.tail < 0.2 ? mats.belly : mats.body}>
          <boxGeometry args={look.tail < 0.2 ? [0.14 * s, 0.14 * s, 0.14 * s] : [0.08 * s, 0.08 * s, look.tail * s]} />
        </mesh>
        {/* chân */}
        {legPos.map(([x, z], i) => (
          <group key={i} ref={(el) => { legs.current[i] = el; }} position={[x, legH, z]}>
            <mesh position={[0, -legH / 2, 0]} castShadow material={mats.body}>
              <boxGeometry args={[W * 0.26, legH, W * 0.26]} />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={hpGroup} position={[0, legH + T * 1.35 + 0.25, 0]}>
        <Billboard>
          <mesh renderOrder={11}>
            <planeGeometry args={[1.04, 0.13]} />
            <meshBasicMaterial color="#1a1010" transparent opacity={0.75} depthWrite={false} />
          </mesh>
          <mesh ref={hpFill} position={[0, 0, 0.001]} renderOrder={12}>
            <planeGeometry args={[1, 0.09]} />
            <meshBasicMaterial color={m.def.behavior === 'flee' ? '#7ddc6b' : '#e84b3c'} depthWrite={false} />
          </mesh>
        </Billboard>
      </group>
      <NameTag title={m.def.zh} subtitle={`${m.def.vi} · Lv ${m.def.level}`} position={[0, legH + T * 1.35 + 0.6, 0]} height={0.32} />
    </group>
  );
}

const texCache = new Map<string, { texture: Texture; aspect: number }>();
function textTex(text: string, color: string) {
  const k = `${text}|${color}`;
  let t = texCache.get(k);
  if (!t) {
    t = makeTextTexture([{ text, size: 64, color }], { pad: 6 });
    texCache.set(k, t);
    if (texCache.size > 120) { const first = texCache.keys().next().value!; texCache.get(first)!.texture.dispose(); texCache.delete(first); }
  }
  return t;
}

const POOL = 16;
/** Số sát thương, chữ 闪开/挡住 bay lên rồi mờ dần. */
function FloatLayer() {
  const refs = useRef<(Sprite | null)[]>([]);
  useFrame(() => {
    for (let i = 0; i < POOL; i++) {
      const sp = refs.current[i];
      if (!sp) continue;
      const f = floats[floats.length - 1 - i];
      const age = f ? clock.now - f.born : 99;
      if (!f || age > 1.2) { sp.visible = false; continue; }
      const { texture, aspect } = textTex(f.text, f.color);
      const mat = sp.material;
      if (mat.map !== texture) { mat.map = texture; mat.needsUpdate = true; }
      mat.opacity = Math.min(1, (1.2 - age) * 2.5);
      const h = (f.big ? 0.5 : 0.36) * (age < 0.12 ? 0.7 + age * 2.5 : 1);
      sp.scale.set(h * aspect, h, 1);
      sp.position.set(f.x, f.y + age * 0.9, f.z);
      sp.visible = true;
    }
  });
  return (
    <>
      {Array.from({ length: POOL }, (_, i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el; }} visible={false} renderOrder={20}>
          <spriteMaterial transparent depthTest={false} depthWrite={false} toneMapped={false} />
        </sprite>
      ))}
    </>
  );
}

/** Đồ rơi: viên sáng xoay, đi tới là nhặt. */
function DropLayer() {
  const refs = useRef<(Group | null)[]>([]);
  useFrame(() => {
    for (let i = 0; i < 6; i++) {
      const g = refs.current[i];
      if (!g) continue;
      const d = drops[i];
      g.visible = !!d;
      if (!d) continue;
      g.position.set(d.x, d.y + 0.45 + Math.sin(clock.now * 3) * 0.08, d.z);
      g.rotation.y = clock.now * 2;
    }
  });
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }} visible={false}>
          <mesh>
            <octahedronGeometry args={[0.2]} />
            <meshStandardMaterial color="#ffd34d" emissive="#ffb300" emissiveIntensity={1.6} toneMapped={false} />
          </mesh>
          <pointLight color="#ffcc55" intensity={2} distance={3} />
        </group>
      ))}
    </>
  );
}

export function MonsterLayer() {
  return (
    <>
      {monsters.map((m) => <Beast key={m.uid} m={m} />)}
      <FloatLayer />
      <DropLayer />
    </>
  );
}
