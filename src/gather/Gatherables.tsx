import { jobNeeds } from '../game/jobs';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, type Group } from 'three';
import { envTime } from '../environments/shared';
import { GATHERS, JOBS, TREASURES, spotKey, useGame } from '../store/gameStore';
import { nearestChest } from '../world/treasure';
import { groundHeight } from '../physics/world';
import { physics } from '../physics/current';
import { player } from '../characters/playerState';
import { StaticMerge } from '../environments/StaticMerge';

/** Vị trí 3D các chỗ hái (tính độ cao mặt đất một lần). */
export const SPOTS = GATHERS.flatMap((g) =>
  g.spots.map(([x, z], i) => ({ key: spotKey(g.id, i), id: g.id, model: g.model, x, z, y: groundHeight(x, z, physics.world) ?? 0 })),
);

/** Bụi cỏ 草: các lá nhọn xanh tươi. */
function GrassTuft() {
  const blades = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ a: (i / 9) * Math.PI * 2, r: 0.08 + (i % 3) * 0.05, h: 0.38 + (i % 4) * 0.08, t: 0.25 + (i % 2) * 0.15 })), []);
  return (
    <group>
      {blades.map((b, i) => (
        <mesh key={i} position={[Math.cos(b.a) * b.r, b.h / 2, Math.sin(b.a) * b.r]} rotation={[Math.sin(b.a) * b.t, 0, -Math.cos(b.a) * b.t]} castShadow>
          <coneGeometry args={[0.035, b.h, 4]} />
          <meshStandardMaterial color={i % 2 ? '#5fae3c' : '#79c94a'} flatShading />
        </mesh>
      ))}
    </group>
  );
}

/** Thảo dược vàng 黄色的草药: lá xanh đậm, chùm hoa vàng phát sáng nhẹ. */
function YellowHerb() {
  return (
    <group>
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={i} rotation={[0, a, 0]}>
            <mesh position={[0.12, 0.12, 0]} rotation={[0, 0, -0.7]} castShadow>
              <boxGeometry args={[0.26, 0.02, 0.09]} />
              <meshStandardMaterial color="#3d7d3a" flatShading />
            </mesh>
            <mesh position={[0.07, 0.42 + (i % 2) * 0.08, 0]}>
              <icosahedronGeometry args={[0.055, 0]} />
              <meshStandardMaterial color="#ffd23a" emissive="#ffb400" emissiveIntensity={0.9} flatShading />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.015, 0.02, 0.44, 4]} />
        <meshStandardMaterial color="#4c8b3f" />
      </mesh>
    </group>
  );
}

/** Hoa lam 蓝色的花: thân cao, 5 cánh xanh lam, nhụy trắng. */
function BlueFlower() {
  return (
    <group>
      {[[-0.08, 0, 0.55], [0.1, 0.05, 0.45], [0, -0.1, 0.62]].map(([x, z, h], k) => (
        <group key={k} position={[x, 0, z]}>
          <mesh position={[0, h / 2, 0]}>
            <cylinderGeometry args={[0.012, 0.015, h, 4]} />
            <meshStandardMaterial color="#3f8a3c" />
          </mesh>
          <group position={[0, h, 0]}>
            {[0, 1, 2, 3, 4].map((i) => (
              <mesh key={i} rotation={[0.5, (i / 5) * Math.PI * 2, 0]} position={[Math.sin((i / 5) * Math.PI * 2) * 0.05, 0, Math.cos((i / 5) * Math.PI * 2) * 0.05]}>
                <sphereGeometry args={[0.05, 6, 4]} />
                <meshStandardMaterial color="#3d7bff" emissive="#1a3fb0" emissiveIntensity={0.6} flatShading />
              </mesh>
            ))}
            <mesh><sphereGeometry args={[0.025, 6, 4]} /><meshStandardMaterial color="#fff6d8" emissive="#ffffff" emissiveIntensity={0.4} /></mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/** Nấm lam 蓝色的蘑菇 (hái được): ba mũ nấm to màu lam đậm, viền dưới phát sáng xanh. */
function BlueMushroom() {
  return (
    <group>
      {[[0, 0, 1], [0.16, 0.08, 0.7], [-0.12, 0.12, 0.6]].map(([x, z, s], i) => (
        <group key={i} position={[x, 0, z]} scale={s} rotation={[0, 0, (i - 1) * 0.15]}>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[0.045, 0.06, 0.32, 7]} />
            <meshStandardMaterial color="#dfe9f2" />
          </mesh>
          <mesh position={[0, 0.33, 0]} scale={[1, 0.62, 1]} castShadow>
            <sphereGeometry args={[0.2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#1f5fe0" emissive="#1a48c8" emissiveIntensity={0.7} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.33, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.05, 0.2, 14]} />
            <meshBasicMaterial color={[0.4, 1.4, 2.6]} toneMapped={false} side={2} />
          </mesh>
          {[0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[Math.cos(k * 1.7) * 0.1, 0.4, Math.sin(k * 1.7) * 0.1]}>
              <sphereGeometry args={[0.022, 5, 4]} />
              <meshBasicMaterial color={[1.6, 1.9, 2.2]} toneMapped={false} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Hoa phát sáng 发光的花 (hái được): thân cao, hoa chuông cánh xanh ngọc tỏa sáng, hai lá to. */
function GlowFlower() {
  return (
    <group>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * 0.13, 0.12, 0]} rotation={[0, 0, -k * 1.0]} scale={[1, 1, 0.35]}>
          <sphereGeometry args={[0.16, 6, 4]} />
          <meshStandardMaterial color="#2f7a4c" flatShading />
        </mesh>
      ))}
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.014, 0.02, 0.76, 5]} />
        <meshStandardMaterial color="#3f8a4c" />
      </mesh>
      <group position={[0, 0.78, 0]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} rotation={[0.75, (i / 6) * Math.PI * 2, 0]} position={[Math.sin((i / 6) * Math.PI * 2) * 0.06, 0, Math.cos((i / 6) * Math.PI * 2) * 0.06]}>
            <sphereGeometry args={[0.075, 7, 5]} />
            <meshBasicMaterial color={[0.35, 1.7, 1.9]} toneMapped={false} transparent opacity={0.85} />
          </mesh>
        ))}
        <mesh>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshBasicMaterial color={[2.6, 2.4, 1.4]} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Linh chi 灵芝 (hiếm): gốc gỗ nhỏ, các tán nấm hình quạt đỏ nâu bóng, viền vàng sáng. */
function Lingzhi() {
  return (
    <group>
      <mesh position={[0, 0.14, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.2, 0.28, 8]} />
        <meshStandardMaterial color="#4a3627" flatShading />
      </mesh>
      {[[0, 0.3, 0.12, 0, 1], [0.12, 0.22, 0.02, 1.4, 0.8], [-0.1, 0.4, -0.04, -1.6, 0.75]].map(([x, y, z, ry, s], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, ry, 0]} scale={s}>
          <mesh rotation={[-0.15, 0, 0]} scale={[1, 0.22, 0.8]}>
            <sphereGeometry args={[0.2, 12, 6, -Math.PI / 2, Math.PI, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#8a2a1a" emissive="#3a0c04" roughness={0.25} metalness={0.15} side={2} />
          </mesh>
          <mesh rotation={[-Math.PI / 2 - 0.15, 0, 0]} position={[0, 0.005, 0]}>
            <ringGeometry args={[0.17, 0.2, 14, 1, 0, Math.PI]} />
            <meshBasicMaterial color={[2.4, 1.7, 0.4]} toneMapped={false} side={2} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Lấp lánh quanh mọi chỗ hái còn cây: vài đốm vàng bay vòng tròn, giúp phân biệt đồ hái được
 * với cây trang trí. Một lưới điểm duy nhất, chuyển động trong shader.
 */
function CollectSparkles({ spots }: { spots: { x: number; y: number; z: number }[] }) {
  const { geo, mat } = useMemo(() => {
    const per = 3;
    const pos = new Float32Array(spots.length * per * 3);
    const ph = new Float32Array(spots.length * per);
    spots.forEach((s, i) => {
      for (let k = 0; k < per; k++) {
        const j = i * per + k;
        pos.set([s.x, s.y, s.z], j * 3);
        ph[j] = k * 2.09 + i * 0.7;
      }
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aPh', new BufferAttribute(ph, 1));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: envTime },
      vertexShader: /* glsl */ `
        attribute float aPh; uniform float uTime; varying float vA;
        void main(){
          float t = uTime * 0.9 + aPh;
          vec3 p = position + vec3(cos(t) * 0.38, 0.45 + 0.25 * sin(t * 1.3 + aPh), sin(t) * 0.38);
          vA = 0.55 + 0.45 * sin(uTime * 3.0 + aPh * 3.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = 70.0 / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vec3(1.0, 0.86, 0.45) * 1.6, a * a * vA); }`,
    });
    return { geo, mat };
  }, [spots]);
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/** Vòng sáng dưới cây thuộc việc đang làm, để người chơi dễ tìm. */
function JobRing() {
  const ref = useRef<Group>(null);
  useFrame((s) => {
    if (!ref.current) return;
    const k = 1 + Math.sin(s.clock.elapsedTime * 3) * 0.08;
    ref.current.scale.set(k, 1, k);
  });
  return (
    <group ref={ref} position={[0, 0.03, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.42, 0.5, 24]} />
        <meshBasicMaterial color={[2.2, 1.8, 0.5]} toneMapped={false} transparent opacity={0.85} />
      </mesh>
    </group>
  );
}

const MODELS: Record<string, () => React.JSX.Element> = { grass: GrassTuft, herb: YellowHerb, flower: BlueFlower, mushroom: BlueMushroom, glowflower: GlowFlower, lingzhi: Lingzhi };

const CULL_DIST = 34;

/** Cây hái được: ẩn khi đã hái, mọc lại sau RESPAWN_MS. */
export function Gatherables() {
  const taken = useGame((s) => s.taken);
  const jobItems = useGame((s) => { const j = JOBS.find((x) => x.id === s.jobs.active); return j ? jobNeeds(j).map((n) => n.item).join(',') : ''; });
  const near = useGame((s) => s.nearSpot);
  const now = Date.now();
  const live = useMemo(() => SPOTS.filter((s) => (taken[s.key] ?? 0) <= Date.now()), [taken]);
  // Stage 6: ẩn mô hình ở xa (> CULL_DIST m) — mỗi chỗ hái có hàng chục mesh nhỏ.
  const refs = useRef(new Map<string, Group>());
  const acc = useRef(1);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.25) return;
    acc.current = 0;
    for (const g of refs.current.values()) g.visible = Math.hypot(g.position.x - player.pos.x, g.position.z - player.pos.z) < CULL_DIST;
  });
  return (
    <group>
      <CollectSparkles spots={live} />
      {SPOTS.map((s) => {
        if ((taken[s.key] ?? 0) > now) return null;
        const M = MODELS[s.model] ?? GrassTuft;
        return (
          <group key={s.key} ref={(el) => { if (el) refs.current.set(s.key, el); else refs.current.delete(s.key); }} position={[s.x, s.y, s.z]} scale={near === s.key ? 1.15 : 1}>
            <StaticMerge><M /></StaticMerge>
            {jobItems.split(',').includes(s.id) && <JobRing />}
          </group>
        );
      })}
    </group>
  );
}

/** Mỗi 0,15 s: tìm chỗ hái gần nhất còn cây; đồng thời trừ thanh đói và làm cây mọc lại. */
export function GatherSystem() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.15) return;
    const step = acc.current;
    acc.current = 0;
    const g = useGame.getState();
    if (!g.started || g.paused || g.cinematic || g.minigame) return;
    if (!g.dialogueNpc) g.tickHunger(step);
    const now = Date.now();
    // Mọc lại: xóa các mốc đã qua (store đổi → Gatherables vẽ lại cây)
    const expired = Object.entries(g.taken).filter(([, t]) => t <= now);
    if (expired.length) {
      const taken = { ...g.taken };
      for (const [k] of expired) delete taken[k];
      useGame.setState({ taken });
    }
    let best: string | null = null;
    let bd = 1.5;
    for (const s of SPOTS) {
      if ((g.taken[s.key] ?? 0) > now) continue;
      const d = Math.hypot(s.x - player.pos.x, s.z - player.pos.z);
      if (d < bd) { bd = d; best = s.key; }
    }
    g.setNearSpot(g.dialogueNpc ? null : best);
    g.setNearChest(g.dialogueNpc ? null : nearestChest(TREASURES, g.chests ?? [], player.pos.x, player.pos.z));
  });
  return null;
}
