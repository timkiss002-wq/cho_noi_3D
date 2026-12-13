import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { Color, MeshStandardMaterial, type Group, type Mesh, type Sprite, type Texture } from 'three';
import { physics } from '../physics/current';
import { groundHeight } from '../physics/world';
import { player } from '../characters/playerState';
import { NameTag, makeTextTexture } from '../components/TextSprite';
import { bolts, clock, drops, fighter, floats, monsters, projectiles } from './runtime';
import type { Monster } from './ai';

interface Look { body: string; belly: string; stripe?: string; ears: 'round' | 'long' | 'pointy'; len: number; tall: number; tail: number }
const LOOKS: Record<string, Look> = {
  tiger: { body: '#e3832b', belly: '#f6ead6', stripe: '#1c1410', ears: 'round', len: 1.5, tall: 0.62, tail: 0.9 },
  rabbit: { body: '#f2efe8', belly: '#ffffff', ears: 'long', len: 0.5, tall: 0.32, tail: 0.1 },
  wolf: { body: '#7d8088', belly: '#c9c6bf', ears: 'pointy', len: 1.2, tall: 0.55, tail: 0.7 },
  langwang: { body: '#3c3f4a', belly: '#9aa0ad', stripe: '#b8c2d8', ears: 'pointy', len: 1.5, tall: 0.7, tail: 0.9 },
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
  const ice = useMemo(() => new Color('#2a7fb0'), []);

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
    const frozen = clock.now < m.frozenUntil;
    mats.body.emissive.copy(hit ? red : frozen ? ice : black);
    mats.belly.emissive.copy(hit ? red : frozen ? ice : black);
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

/** Người đấu ở đấu trường: hình người dựng bằng khối, cầm kiếm gỗ. */
function Warrior({ m }: { m: Monster }) {
  const s = m.def.size;
  const look = m.def.look ?? { body: '#8a3b32', trim: '#d9b45a' };
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const armR = useRef<Group>(null);
  const legs = useRef<(Group | null)[]>([]);
  const hpFill = useRef<Mesh>(null);
  const hpGroup = useRef<Group>(null);
  const mats = useMemo(() => ({
    body: new MeshStandardMaterial({ color: look.body, roughness: 0.7 }),
    trim: new MeshStandardMaterial({ color: look.trim, roughness: 0.5, metalness: 0.3 }),
    skin: new MeshStandardMaterial({ color: m.def.id === 'mutouren' ? '#c49a6c' : '#e8be98', roughness: 0.8 }),
    blade: new MeshStandardMaterial({ color: m.def.id === 'mutouren' ? '#8a6a44' : '#cfd6de', metalness: 0.6, roughness: 0.3 }),
  }), [look.body, look.trim, m.def.id]);
  useEffect(() => () => { for (const v of Object.values(mats)) v.dispose(); }, [mats]);
  const walk = useRef(0);
  const red = useMemo(() => new Color('#ff2222'), []);
  const black = useMemo(() => new Color('#000000'), []);
  const ice = useMemo(() => new Color('#2a7fb0'), []);
  useFrame((_, dt) => {
    const r = root.current;
    if (!r) return;
    const y = groundHeight(m.x, m.z, physics.world) ?? 0;
    r.position.set(m.x, y, m.z);
    r.rotation.y = m.heading;
    const deadFor = m.state === 'dead' ? clock.now - (m.respawnAt - m.def.respawnSec) : -1;
    r.visible = deadFor < 2.5;
    walk.current += dt * (m.speedNow > 0 ? 3 + m.speedNow * 2 : 0);
    const swing = m.speedNow > 0 ? Math.sin(walk.current) * 0.7 : 0;
    legs.current.forEach((l, i) => { if (l) l.rotation.x = i === 0 ? swing : -swing; });
    if (armR.current) {
      const want = m.state === 'windup' ? -2.4 : m.state === 'recover' ? 0.4 : -0.4 - swing * 0.3;
      armR.current.rotation.x += (want - armR.current.rotation.x) * Math.min(1, dt * 12);
    }
    if (body.current) body.current.rotation.x = deadFor >= 0 ? -Math.min(Math.PI / 2, deadFor * 3) : 0;
    const hit = clock.now - m.hitAt < 0.14;
    const frozen = clock.now < m.frozenUntil;
    mats.body.emissive.copy(hit ? red : frozen ? ice : black);
    if (hpGroup.current) hpGroup.current.visible = deadFor < 0;
    if (hpFill.current) {
      const f = Math.max(0, m.hp / m.def.hp);
      hpFill.current.scale.x = Math.max(0.001, f);
      hpFill.current.position.x = -(1 - f) * 0.5;
    }
  });
  const H = 1.8 * s;
  return (
    <group ref={root}>
      <group ref={body}>
        {[1, -1].map((side, i) => (
          <group key={side} ref={(el) => { legs.current[i] = el; }} position={[side * 0.13 * s, H * 0.46, 0]}>
            <mesh position={[0, -H * 0.23, 0]} castShadow material={mats.body}><boxGeometry args={[0.16 * s, H * 0.46, 0.18 * s]} /></mesh>
          </group>
        ))}
        <mesh position={[0, H * 0.64, 0]} castShadow material={mats.body}><boxGeometry args={[0.5 * s, H * 0.36, 0.28 * s]} /></mesh>
        <mesh position={[0, H * 0.5, 0]} material={mats.trim}><boxGeometry args={[0.52 * s, 0.07 * s, 0.3 * s]} /></mesh>
        <mesh position={[0, H * 0.78, 0.01]} material={mats.trim}><boxGeometry args={[0.56 * s, 0.08 * s, 0.32 * s]} /></mesh>
        <mesh position={[0, H * 0.9, 0]} castShadow material={mats.skin}><boxGeometry args={[0.28 * s, 0.28 * s, 0.28 * s]} /></mesh>
        <mesh position={[0, H * 0.99, -0.02]} material={mats.trim}><boxGeometry args={[0.3 * s, 0.08 * s, 0.3 * s]} /></mesh>
        <group position={[-0.31 * s, H * 0.78, 0]} rotation={[-0.3, 0, 0.1]}>
          <mesh position={[0, -H * 0.15, 0]} material={mats.body}><boxGeometry args={[0.12 * s, H * 0.32, 0.12 * s]} /></mesh>
        </group>
        <group ref={armR} position={[0.31 * s, H * 0.78, 0]}>
          <mesh position={[0, -H * 0.15, 0]} material={mats.body}><boxGeometry args={[0.12 * s, H * 0.32, 0.12 * s]} /></mesh>
          <mesh position={[0, -H * 0.3, 0.32 * s]} material={mats.blade}><boxGeometry args={[0.05 * s, 0.05 * s, 0.75 * s]} /></mesh>
          <mesh position={[0, -H * 0.3, 0.02 * s]} material={mats.trim}><boxGeometry args={[0.16 * s, 0.05 * s, 0.05 * s]} /></mesh>
        </group>
      </group>
      <group ref={hpGroup} position={[0, H + 0.35, 0]}>
        <Billboard>
          <mesh renderOrder={11}>
            <planeGeometry args={[1.04, 0.13]} />
            <meshBasicMaterial color="#1a1010" transparent opacity={0.75} depthWrite={false} />
          </mesh>
          <mesh ref={hpFill} position={[0, 0, 0.001]} renderOrder={12}>
            <planeGeometry args={[1, 0.09]} />
            <meshBasicMaterial color="#e84b3c" depthWrite={false} />
          </mesh>
        </Billboard>
      </group>
      <NameTag title={m.def.zh} subtitle={`${m.def.vi} · Lv ${m.def.level}`} position={[0, H + 0.7, 0]} height={0.32} />
    </group>
  );
}

/** Cọc gỗ 木桩 ở 练武场: lắc khi bị đánh, đổ xuống rồi dựng lại. */
function Dummy({ m }: { m: Monster }) {
  const root = useRef<Group>(null);
  const body = useRef<Group>(null);
  const hpFill = useRef<Mesh>(null);
  const hpGroup = useRef<Group>(null);
  const mats = useMemo(() => ({
    wood: new MeshStandardMaterial({ color: '#8a6a44', roughness: 0.9 }),
    straw: new MeshStandardMaterial({ color: '#d8b964', roughness: 1 }),
    rope: new MeshStandardMaterial({ color: '#9e1f1a', roughness: 0.8 }),
  }), []);
  useEffect(() => () => { for (const v of Object.values(mats)) v.dispose(); }, [mats]);
  const red = useMemo(() => new Color('#ff2222'), []);
  const black = useMemo(() => new Color('#000000'), []);
  useFrame(() => {
    const r = root.current;
    if (!r) return;
    const y = groundHeight(m.home.x, m.home.z, physics.world) ?? 0;
    r.position.set(m.home.x, y, m.home.z);
    const deadFor = m.state === 'dead' ? clock.now - (m.respawnAt - m.def.respawnSec) : -1;
    const sinceHit = clock.now - m.hitAt;
    if (body.current) {
      body.current.rotation.x = deadFor >= 0 ? -Math.min(1.2, deadFor * 4) : sinceHit < 0.6 ? Math.sin(sinceHit * 30) * 0.18 * (1 - sinceHit / 0.6) : 0;
    }
    const hit = sinceHit < 0.14;
    mats.straw.emissive.copy(hit ? red : black);
    if (hpGroup.current) hpGroup.current.visible = deadFor < 0 && m.hp < m.def.hp;
    if (hpFill.current) {
      const f = Math.max(0, m.hp / m.def.hp);
      hpFill.current.scale.x = Math.max(0.001, f);
      hpFill.current.position.x = -(1 - f) * 0.5;
    }
  });
  return (
    <group ref={root}>
      <group ref={body}>
        <mesh position={[0, 0.8, 0]} castShadow material={mats.wood}><cylinderGeometry args={[0.1, 0.12, 1.6, 8]} /></mesh>
        <mesh position={[0, 1.05, 0]} castShadow material={mats.straw}><cylinderGeometry args={[0.24, 0.22, 0.75, 10]} /></mesh>
        {[0.82, 1.3].map((yy) => <mesh key={yy} position={[0, yy, 0]} material={mats.rope}><torusGeometry args={[0.235, 0.025, 4, 12]} /></mesh>)}
        <mesh position={[0, 1.18, 0]} rotation={[0, 0, Math.PI / 2]} material={mats.wood}><cylinderGeometry args={[0.04, 0.04, 1.1, 6]} /></mesh>
        <mesh position={[0, 1.62, 0]} castShadow material={mats.straw}><sphereGeometry args={[0.18, 10, 8]} /></mesh>
      </group>
      <mesh position={[0, 0.04, 0]} material={mats.wood}><cylinderGeometry args={[0.3, 0.34, 0.08, 10]} /></mesh>
      <group ref={hpGroup} position={[0, 2.1, 0]}>
        <Billboard>
          <mesh renderOrder={11}><planeGeometry args={[1.04, 0.13]} /><meshBasicMaterial color="#1a1010" transparent opacity={0.75} depthWrite={false} /></mesh>
          <mesh ref={hpFill} position={[0, 0, 0.001]} renderOrder={12}><planeGeometry args={[1, 0.09]} /><meshBasicMaterial color="#e6c35c" depthWrite={false} /></mesh>
        </Billboard>
      </group>
      {m.uid.endsWith('#1') && <NameTag title={m.def.zh} subtitle={m.def.vi} position={[0, 2.35, 0]} height={0.28} />}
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

/** Hiệu ứng kỹ năng: cầu lửa, tia sét, khiên, vòng hồi máu, vệt chạy nhanh. */
function SkillFx() {
  const balls = useRef<(Group | null)[]>([]);
  const boltRefs = useRef<(Mesh | null)[]>([]);
  const shield = useRef<Mesh>(null);
  const heal = useRef<Mesh>(null);
  const haste = useRef<Mesh>(null);
  useFrame(() => {
    for (let i = 0; i < 4; i++) {
      const b = balls.current[i];
      if (!b) continue;
      const p = projectiles[i];
      b.visible = !!p;
      if (p) { b.position.set(p.x, p.y, p.z); b.rotation.y += 0.3; }
    }
    for (let i = 0; i < 2; i++) {
      const b = boltRefs.current[i];
      if (!b) continue;
      const bo = bolts[bolts.length - 1 - i];
      const age = bo ? clock.now - bo.born : 9;
      b.visible = !!bo && age < 0.5;
      if (bo) { b.position.set(bo.x, bo.y + 4, bo.z); b.scale.set(1 + Math.random() * 0.6, 1, 1 + Math.random() * 0.6); }
    }
    const pp = player.pos;
    if (shield.current) { shield.current.visible = clock.now < fighter.shieldUntil; shield.current.position.set(pp.x, pp.y + 0.9, pp.z); }
    if (heal.current) {
      const age = clock.now - fighter.healAt;
      heal.current.visible = age < 1;
      heal.current.position.set(pp.x, pp.y + 0.1 + age * 1.6, pp.z);
      heal.current.scale.setScalar(0.6 + age);
    }
    if (haste.current) { haste.current.visible = clock.now < fighter.hasteUntil; haste.current.position.set(pp.x, pp.y + 0.05, pp.z); haste.current.rotation.z += 0.2; }
  });
  return (
    <>
      {Array.from({ length: 4 }, (_, i) => (
        <group key={i} ref={(el) => { balls.current[i] = el; }} visible={false}>
          <mesh><icosahedronGeometry args={[0.28, 1]} /><meshStandardMaterial color="#ff7a1a" emissive="#ff5500" emissiveIntensity={3} toneMapped={false} /></mesh>
          <pointLight color="#ff8a3d" intensity={4} distance={5} />
        </group>
      ))}
      {Array.from({ length: 2 }, (_, i) => (
        <mesh key={i} ref={(el) => { boltRefs.current[i] = el; }} visible={false}>
          <cylinderGeometry args={[0.08, 0.2, 8, 5]} />
          <meshBasicMaterial color="#d9ccff" toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={shield} visible={false}>
        <sphereGeometry args={[1.05, 20, 14]} />
        <meshBasicMaterial color="#7fc8ff" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <mesh ref={heal} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.7, 0.05, 6, 24]} />
        <meshBasicMaterial color="#7dff8a" toneMapped={false} />
      </mesh>
      <mesh ref={haste} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.7, 6]} />
        <meshBasicMaterial color="#ffe27a" transparent opacity={0.6} toneMapped={false} />
      </mesh>
    </>
  );
}

export function MonsterLayer() {
  return (
    <>
      <SkillFx />
      {monsters.map((m) => (m.def.look?.kind === 'dummy' ? <Dummy key={m.uid} m={m} /> : m.def.look ? <Warrior key={m.uid} m={m} /> : <Beast key={m.uid} m={m} />))}
      <FloatLayer />
      <DropLayer />
    </>
  );
}
