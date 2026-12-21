import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { Mood } from '../game/stall';

/** 老板 low-poly dựng từ hình khối Three.js (không cần tải mô hình ngoài). */
const LOOKS = {
  boss: { cloth: '#3b6ea5', apron: '#f4f1e8', skin: '#f0c8a0', scale: 1 },
  granny: { cloth: '#8a4f7d', apron: '#d9c49a', skin: '#eac2a0', scale: 0.92 },
  grandpa: { cloth: '#7a5a3a', apron: '#a8865e', skin: '#e8be98', scale: 0.95 },
  doctor: { cloth: '#f2f2ee', apron: '#dfe8ef', skin: '#f0c8a0', scale: 1.02 },
  aunt: { cloth: '#c24a4a', apron: '#f1e3c8', skin: '#f2c9a4', scale: 0.97 },
  fisher: { cloth: '#4f7f8f', apron: '#3d6370', skin: '#d9ad85', scale: 1 },
  farmer: { cloth: '#7a8f4a', apron: '#5b6b36', skin: '#c99872', scale: 1.04 },
  teacher: { cloth: '#3a4a6b', apron: '#5b6c8f', skin: '#f0c8a0', scale: 1 },
  chief: { cloth: '#7a2424', apron: '#d4a63a', skin: '#e8be98', scale: 1.04 },
  smith: { cloth: '#4a4038', apron: '#2a221c', skin: '#d49c74', scale: 1.08 },
  merchant: { cloth: '#2f7a5a', apron: '#e6c35c', skin: '#f0c8a0', scale: 1 },
  hunter: { cloth: '#5d6b34', apron: '#7a5a3a', skin: '#d9ad85', scale: 1.02 },
  guard: { cloth: '#3a3f6b', apron: '#a33b2b', skin: '#e8be98', scale: 1.06 },
  arena: { cloth: '#1f1f24', apron: '#c23a2a', skin: '#d9ad85', scale: 1.12 },
};
export type NpcLook = keyof typeof LOOKS;

/** variant 'granny' = 王奶奶: áo tím, búi tóc bạc, không mũ đầu bếp. */
export function Boss({ mood, talking, position = [0, 0, 0] as [number, number, number], variant = 'boss', facing = 0 }: {
  mood: Mood;
  talking: boolean;
  position?: [number, number, number];
  variant?: NpcLook;
  facing?: number;
}) {
  const L = LOOKS[variant];
  const head = useRef<Group>(null);
  const body = useRef<Group>(null);
  const arm = useRef<Group>(null);
  const eyes = useRef<(Group | null)[]>([]);
  const blinkAt = useRef(2 + Math.random() * 3);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const k = Math.min(1, dt * 6);
    if (head.current) {
      const tiltZ = mood === 'confused' ? 0.35 : 0;
      const nodX = mood === 'happy' ? Math.sin(t * 6) * 0.08 : mood === 'asking' ? 0.12 : 0;
      head.current.rotation.z += (tiltZ - head.current.rotation.z) * k;
      head.current.rotation.x += (nodX - head.current.rotation.x) * k;
      head.current.position.y = 1.55 + (talking ? Math.abs(Math.sin(t * 12)) * 0.02 : 0);
    }
    if (body.current) { body.current.position.y = Math.sin(t * 1.6) * 0.01; body.current.scale.set(1 + Math.sin(t * 1.6) * 0.012, 1, 1 + Math.sin(t * 1.6) * 0.012); }
    // chớp mắt
    if (t > blinkAt.current + 0.14) blinkAt.current = t + 2.5 + Math.random() * 3.5;
    const shut = t > blinkAt.current;
    for (const e of eyes.current) if (e) e.scale.y = shut ? 0.12 : 1;
    if (arm.current) {
      const target = mood === 'confused' ? -2.4 : talking ? -0.6 + Math.sin(t * 5) * 0.2 : -0.15;
      arm.current.rotation.z += (target - arm.current.rotation.z) * k;
    }
  });

  return (
    <group position={position} rotation={[0, facing, 0]} scale={L.scale}>
      <group ref={body}>
        {/* áo dài giao lĩnh 交领: thân trên + vạt váy loe chạm đất */}
        <mesh position={[0, 1.08, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.29, 0.56, 12]} />
          <meshStandardMaterial color={L.cloth} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.29, 0.38, 0.72, 12, 1, true]} />
          <meshStandardMaterial color={L.cloth} roughness={0.85} side={2} />
        </mesh>
        {/* viền cổ áo chéo phải đè trái */}
        <mesh position={[0.04, 1.2, 0.235]} rotation={[0.12, 0, -0.62]}><boxGeometry args={[0.05, 0.36, 0.02]} /><meshStandardMaterial color={L.apron} /></mesh>
        <mesh position={[-0.06, 1.24, 0.225]} rotation={[0.12, 0, 0.55]}><boxGeometry args={[0.04, 0.22, 0.02]} /><meshStandardMaterial color={L.apron} /></mesh>
        {/* đai lưng + tua */}
        <mesh position={[0, 0.84, 0]}><cylinderGeometry args={[0.3, 0.3, 0.1, 12]} /><meshStandardMaterial color={L.apron} roughness={0.6} /></mesh>
        <mesh position={[0.12, 0.66, 0.29]} rotation={[0.15, 0, 0]}><boxGeometry args={[0.05, 0.3, 0.015]} /><meshStandardMaterial color={L.apron} /></mesh>
        <mesh position={[0.12, 0.49, 0.31]}><coneGeometry args={[0.03, 0.08, 6]} /><meshStandardMaterial color="#c8372d" /></mesh>
        {/* gấu áo viền màu + giày vải */}
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.385, 0.39, 0.05, 12, 1, true]} /><meshStandardMaterial color={L.apron} side={2} /></mesh>
        {[-0.11, 0.11].map((x) => (
          <mesh key={x} position={[x, 0.05, 0.12]} scale={[1, 0.6, 1.5]}><sphereGeometry args={[0.07, 8, 6]} /><meshStandardMaterial color="#2a2420" roughness={0.9} /></mesh>
        ))}
        {/* tay trái: tay áo rộng buông */}
        <group position={[-0.29, 1.28, 0]} rotation={[0, 0, 0.18]}>
          <mesh position={[0, -0.2, 0]} castShadow><cylinderGeometry args={[0.065, 0.08, 0.42, 8]} /><meshStandardMaterial color={L.cloth} roughness={0.85} /></mesh>
          <mesh position={[0, -0.45, 0]}><cylinderGeometry args={[0.08, 0.13, 0.16, 8, 1, true]} /><meshStandardMaterial color={L.apron} side={2} /></mesh>
          <mesh position={[0, -0.53, 0]}><sphereGeometry args={[0.055, 8, 6]} /><meshStandardMaterial color={L.skin} /></mesh>
        </group>
        {/* tay phải chuyển động (gãi đầu khi không hiểu) */}
        <group ref={arm} position={[0.29, 1.28, 0]}>
          <mesh position={[0, -0.2, 0]} castShadow><cylinderGeometry args={[0.065, 0.08, 0.42, 8]} /><meshStandardMaterial color={L.cloth} roughness={0.85} /></mesh>
          <mesh position={[0, -0.45, 0]}><cylinderGeometry args={[0.08, 0.13, 0.16, 8, 1, true]} /><meshStandardMaterial color={L.apron} side={2} /></mesh>
          <mesh position={[0, -0.53, 0]}><sphereGeometry args={[0.055, 8, 6]} /><meshStandardMaterial color={L.skin} /></mesh>
        </group>
        {variant === 'boss' && (
          <mesh position={[0, 0.82, 0.25]} castShadow><boxGeometry args={[0.36, 0.56, 0.03]} /><meshStandardMaterial color="#f4f1e8" /></mesh>
        )}
      </group>
      <group ref={head} position={[0, 1.55, 0]}>
        <mesh position={[0, -0.2, 0]}><cylinderGeometry args={[0.07, 0.08, 0.12, 8]} /><meshStandardMaterial color={L.skin} /></mesh>
        <mesh castShadow scale={[1, 1.06, 0.98]}>
          <sphereGeometry args={[0.22, 18, 14]} />
          <meshStandardMaterial color={L.skin} roughness={0.75} />
        </mesh>
        {/* tai */}
        {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.215, 0, 0.01]} scale={[0.5, 1, 0.8]}><sphereGeometry args={[0.05, 8, 6]} /><meshStandardMaterial color={L.skin} /></mesh>)}
        {/* mắt: tròng trắng, con ngươi, đốm sáng; lông mày; má hồng; mũi */}
        {[-1, 1].map((sx) => (
          <group key={`e${sx}`} position={[sx * 0.08, 0.035, 0.19]}>
            <group ref={(g) => { eyes.current[sx < 0 ? 0 : 1] = g; }}>
              <mesh scale={[1, 1.15, 0.6]}><sphereGeometry args={[0.034, 10, 8]} /><meshStandardMaterial color="#fbfaf6" /></mesh>
              <mesh position={[0, -0.002, 0.016]}><sphereGeometry args={[0.022, 10, 8]} /><meshStandardMaterial color="#2a1d16" /></mesh>
              <mesh position={[0.008, 0.01, 0.034]}><sphereGeometry args={[0.006, 6, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>
            <mesh userData={{ anim: true }} position={[0, 0.058, 0.012]} rotation={[0, 0, sx * (mood === 'confused' ? -0.35 : 0.12)]}><boxGeometry args={[0.07, 0.014, 0.012]} /><meshStandardMaterial color="#3a2a22" /></mesh>
            <mesh position={[sx * 0.035, -0.06, 0.005]} scale={[1, 0.6, 0.3]}><sphereGeometry args={[0.03, 8, 6]} /><meshStandardMaterial color="#e89a8a" transparent opacity={0.55} /></mesh>
          </group>
        ))}
        <mesh position={[0, -0.02, 0.215]} scale={[0.8, 1, 0.9]}><sphereGeometry args={[0.025, 8, 6]} /><meshStandardMaterial color={L.skin} /></mesh>
        {/* miệng */}
        <mesh userData={{ anim: true }} position={[0, -0.095, 0.2]} scale={[1, talking ? 1.8 : mood === 'happy' ? 0.7 : 0.45, 1]}>
          <boxGeometry args={[0.07, 0.025, 0.02]} />
          <meshStandardMaterial color="#8a3b2e" />
        </mesh>
        {NEEDS_HAIR.has(variant) && (
          <mesh position={[0, 0.06, -0.025]} scale={[1.05, 0.92, 1.05]}><sphereGeometry args={[0.225, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.9]} /><meshStandardMaterial color="#231a16" roughness={0.6} /></mesh>
        )}
        <Headwear variant={variant} />
      </group>
    </group>
  );
}

/** Nghề không có tóc riêng trong Headwear: thêm mái tóc đen dưới mũ. */
const NEEDS_HAIR = new Set<NpcLook>(['boss', 'merchant', 'fisher', 'farmer', 'hunter', 'guard', 'smith', 'chief', 'arena']);

/** Mũ, tóc, kính theo nghề: nhận ra từng người từ xa. */
function Headwear({ variant }: { variant: NpcLook }) {
  switch (variant) {
    case 'boss':
      return (
        <>
          <mesh position={[0, 0.22, 0]} castShadow><cylinderGeometry args={[0.2, 0.17, 0.18, 8]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>
          <mesh position={[0, 0.34, 0]} castShadow><icosahedronGeometry args={[0.2, 0]} /><meshStandardMaterial color="#ffffff" flatShading /></mesh>
        </>
      );
    case 'granny':
      return (
        <>
          <mesh position={[0, 0.07, -0.03]} scale={[1.05, 0.9, 1.05]} castShadow><sphereGeometry args={[0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d8d6d2" flatShading /></mesh>
          <mesh position={[0, 0.2, -0.14]} castShadow><icosahedronGeometry args={[0.1, 1]} /><meshStandardMaterial color="#d8d6d2" flatShading /></mesh>
          <mesh position={[0.04, 0.24, -0.15]} rotation={[0, 0, 1.1]}><cylinderGeometry args={[0.012, 0.012, 0.26, 5]} /><meshStandardMaterial color="#3fae7a" emissive="#1d6b47" /></mesh>
        </>
      );
    case 'merchant':
      return <mesh position={[0, 0.2, 0]} castShadow><coneGeometry args={[0.36, 0.2, 10]} /><meshStandardMaterial color="#c9a45a" flatShading /></mesh>;
    case 'hunter':
      return (
        <>
          <mesh position={[0, 0.16, 0]} scale={[1, 0.5, 1]}><sphereGeometry args={[0.21, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#6b4a2a" flatShading /></mesh>
          <mesh position={[0.08, 0.3, -0.08]} rotation={[0.3, 0, -0.4]}><coneGeometry args={[0.03, 0.3, 4]} /><meshStandardMaterial color="#d84a2a" /></mesh>
        </>
      );
    case 'guard':
      return (
        <>
          <mesh position={[0, 0.17, 0]} castShadow><cylinderGeometry args={[0.2, 0.22, 0.2, 8]} /><meshStandardMaterial color="#8a8f99" metalness={0.5} roughness={0.4} flatShading /></mesh>
          <mesh position={[0, 0.34, 0]}><coneGeometry args={[0.05, 0.16, 6]} /><meshStandardMaterial color="#c0392b" /></mesh>
        </>
      );
    case 'smith':
      return (
        <>
          {/* khăn buộc đầu */}
          <mesh position={[0, 0.12, 0]} scale={[1, 0.4, 1]}><sphereGeometry args={[0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#9b3b2b" flatShading /></mesh>
        </>
      );
    case 'chief':
      return (
        <>
          {/* mũ quan cánh chuồn đơn giản, râu ngắn */}
          <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.17, 0.2, 0.16, 8]} /><meshStandardMaterial color="#1f1c26" flatShading /></mesh>
          <mesh position={[0, 0.24, -0.05]}><boxGeometry args={[0.62, 0.04, 0.05]} /><meshStandardMaterial color="#1f1c26" /></mesh>
          <mesh position={[0, -0.19, 0.15]} rotation={[0.25, 0, 0]}><coneGeometry args={[0.06, 0.16, 6]} /><meshStandardMaterial color="#3a3330" flatShading /></mesh>
        </>
      );
    case 'grandpa':
      return (
        <>
          {/* vành tóc bạc hai bên, râu dài, mũ tròn nhỏ */}
          <mesh position={[0, 0.02, -0.04]} scale={[1.08, 0.55, 1.08]}><torusGeometry args={[0.18, 0.05, 6, 12]} /><meshStandardMaterial color="#e8e6e1" flatShading /></mesh>
          <mesh position={[0, -0.2, 0.15]} rotation={[0.25, 0, 0]}><coneGeometry args={[0.08, 0.26, 6]} /><meshStandardMaterial color="#efedea" flatShading /></mesh>
          <mesh position={[0, 0.17, 0]} scale={[1, 0.45, 1]}><sphereGeometry args={[0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#2c2a33" flatShading /></mesh>
        </>
      );
    case 'doctor':
    case 'teacher':
      return (
        <>
          <mesh position={[0, 0.08, -0.03]} scale={[1.04, 0.85, 1.04]}><sphereGeometry args={[0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#1f1b1a" flatShading /></mesh>
          {/* kính */}
          <mesh position={[-0.08, 0.03, 0.205]}><torusGeometry args={[0.04, 0.008, 5, 12]} /><meshStandardMaterial color="#222" /></mesh>
          <mesh position={[0.08, 0.03, 0.205]}><torusGeometry args={[0.04, 0.008, 5, 12]} /><meshStandardMaterial color="#222" /></mesh>
          <mesh position={[0, 0.03, 0.205]}><boxGeometry args={[0.08, 0.008, 0.008]} /><meshStandardMaterial color="#222" /></mesh>
        </>
      );
    case 'aunt':
      return (
        <>
          <mesh position={[0, 0.07, -0.03]} scale={[1.07, 0.95, 1.07]}><sphereGeometry args={[0.22, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#2a1d1a" flatShading /></mesh>
          <mesh position={[0, 0.12, -0.2]}><icosahedronGeometry args={[0.09, 1]} /><meshStandardMaterial color="#2a1d1a" flatShading /></mesh>
          <mesh position={[0.15, 0.13, 0.05]}><icosahedronGeometry args={[0.04, 0]} /><meshStandardMaterial color="#ff5f7a" emissive="#a0203a" /></mesh>
        </>
      );
    case 'farmer':
      return (
        <>
          {/* nón lá rộng vành + khăn vắt vai */}
          <mesh position={[0, 0.2, 0]} castShadow><coneGeometry args={[0.5, 0.2, 14]} /><meshStandardMaterial color="#e2c47a" flatShading /></mesh>
          <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.015, 5, 14]} /><meshStandardMaterial color="#8a5a2b" /></mesh>
        </>
      );
    case 'fisher':
      return (
        <mesh position={[0, 0.2, 0]} castShadow><coneGeometry args={[0.42, 0.22, 12]} /><meshStandardMaterial color="#d9b86c" flatShading /></mesh>
      );
  }
}
