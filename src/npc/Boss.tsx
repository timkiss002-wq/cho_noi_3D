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
    if (body.current) body.current.position.y = Math.sin(t * 1.6) * 0.01;
    if (arm.current) {
      const target = mood === 'confused' ? -2.4 : talking ? -0.6 + Math.sin(t * 5) * 0.2 : -0.15;
      arm.current.rotation.z += (target - arm.current.rotation.z) * k;
    }
  });

  return (
    <group position={position} rotation={[0, facing, 0]} scale={L.scale}>
      <group ref={body}>
        {/* thân + tạp dề */}
        <mesh position={[0, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.26, 0.32, 0.7, 8]} />
          <meshStandardMaterial color={L.cloth} flatShading />
        </mesh>
        <mesh position={[0, 0.95, 0.2]} castShadow>
          <boxGeometry args={[0.34, 0.5, 0.05]} />
          <meshStandardMaterial color={L.apron} flatShading />
        </mesh>
        {/* tay trái cố định */}
        <mesh position={[-0.33, 1.05, 0]} rotation={[0, 0, 0.15]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 0.5, 6]} />
          <meshStandardMaterial color={L.cloth} flatShading />
        </mesh>
        {/* tay phải chuyển động (gãi đầu khi không hiểu) */}
        <group ref={arm} position={[0.3, 1.28, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.06, 0.5, 6]} />
            <meshStandardMaterial color={L.cloth} flatShading />
          </mesh>
          <mesh position={[0, -0.5, 0]}>
            <icosahedronGeometry args={[0.07, 0]} />
            <meshStandardMaterial color={L.skin} flatShading />
          </mesh>
        </group>
      </group>
      <group ref={head} position={[0, 1.55, 0]}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.22, 1]} />
          <meshStandardMaterial color={L.skin} flatShading />
        </mesh>
        {/* mắt */}
        <mesh position={[-0.08, 0.03, 0.19]}>
          <sphereGeometry args={[0.025, 6, 6]} />
          <meshStandardMaterial color="#222" />
        </mesh>
        <mesh position={[0.08, 0.03, 0.19]}>
          <sphereGeometry args={[0.025, 6, 6]} />
          <meshStandardMaterial color="#222" />
        </mesh>
        {/* miệng */}
        <mesh position={[0, -0.08, 0.2]} scale={[1, talking ? 1.8 : mood === 'happy' ? 0.6 : 0.4, 1]}>
          <boxGeometry args={[0.08, 0.03, 0.02]} />
          <meshStandardMaterial color="#8a3b2e" />
        </mesh>
        <Headwear variant={variant} />
      </group>
    </group>
  );
}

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
    case 'fisher':
      return (
        <mesh position={[0, 0.2, 0]} castShadow><coneGeometry args={[0.42, 0.22, 12]} /><meshStandardMaterial color="#d9b86c" flatShading /></mesh>
      );
  }
}
