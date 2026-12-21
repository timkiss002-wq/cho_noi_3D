import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { STALLS, TABLES, LANTERN_POSTS, type StallDef } from './layout';
import { flat } from './shared';
import { LocalMerge, StaticMerge } from './StaticMerge';
import { Bun, Cup, DumplingPlate, FoodModel } from '../scenes/Food';
import { SignBoard } from '../components/TextSprite';
import { ITEMS, useGame } from '../store/gameStore';

function PopIn({ children, delay = 0, position }: { children: ReactNode; delay?: number; position: [number, number, number] }) {
  const g = useRef<Group>(null);
  const t0 = useRef<number | null>(null);
  useFrame((s) => {
    if (!g.current) return;
    if (t0.current === null) t0.current = s.clock.elapsedTime;
    const t = Math.max(0, s.clock.elapsedTime - t0.current - delay);
    const k = Math.min(1, t * 4);
    g.current.scale.setScalar(Math.max(0.001, 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2)));
  });
  return <group ref={g} scale={0.001} position={position} userData={{ anim: true }}><StaticMerge>{children}</StaticMerge></group>;
}

function Steamer({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[0, 0.11].map((y) => (
        <mesh key={y} position={[0, y + 0.05, 0]} castShadow material={flat('#c99a5b')}>
          <cylinderGeometry args={[0.22, 0.22, 0.1, 10]} />
        </mesh>
      ))}
      <Bun position={[-0.08, 0.23, 0]} />
      <Bun position={[0.08, 0.23, 0.03]} />
      <Bun position={[0, 0.23, -0.1]} />
    </group>
  );
}

/** Đèn lồng đỏ treo, đung đưa nhẹ. */
export function HangingLantern({ position, phase = 0, scale = 1 }: { position: [number, number, number]; phase?: number; scale?: number }) {
  const ref = useRef<Group>(null);
  useFrame((s) => {
    if (ref.current) ref.current.rotation.z = Math.sin(s.clock.elapsedTime * 1.3 + phase) * 0.08;
  });
  return (
    <group ref={ref} position={position} scale={scale} userData={{ anim: true }}><LocalMerge>
      <mesh position={[0, -0.15, 0]} material={flat('#3a2a20')}>
        <cylinderGeometry args={[0.008, 0.008, 0.3, 3]} />
      </mesh>
      <mesh position={[0, -0.45, 0]} scale={[1, 0.85, 1]}>
        <sphereGeometry args={[0.2, 10, 8]} />
        <meshBasicMaterial color={[2.4, 0.55, 0.25]} toneMapped={false} />
      </mesh>
      {[-0.27, -0.63].map((y) => (
        <mesh key={y} position={[0, y, 0]} material={flat('#c9a24a')}>
          <cylinderGeometry args={[0.09, 0.09, 0.05, 8]} />
        </mesh>
      ))}
      <mesh position={[0, -0.75, 0]} material={flat('#e8b84a')}>
        <coneGeometry args={[0.04, 0.16, 5]} />
      </mesh>
    </LocalMerge></group>
  );
}

function Stall({ def, children }: { def: StallDef; children?: ReactNode }) {
  const awning = def.kind === 'tea' ? ['#2f6d5f', '#efe7d4'] : def.kind === 'noodle' ? ['#c0802a', '#f4ead2'] : ['#c8372d', '#f6efe2'];
  return (
    <group position={[def.x, 0, def.z]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow material={flat('#8c5f37')}>
        <boxGeometry args={[2.6, 0.9, 0.7]} />
      </mesh>
      <mesh position={[0, 0.91, 0]} receiveShadow material={flat('#d9b98c')}>
        <boxGeometry args={[2.7, 0.04, 0.8]} />
      </mesh>
      {[-1.3, 1.3].map((x) => (
        <mesh key={x} position={[x, 1.25, -0.75]} castShadow material={flat('#6b4528')}>
          <boxGeometry args={[0.08, 2.5, 0.08]} />
        </mesh>
      ))}
      {[-1.3, 1.3].map((x) => (
        <mesh key={`f${x}`} position={[x, 1.15, 0.45]} castShadow material={flat('#6b4528')}>
          <boxGeometry args={[0.07, 2.3, 0.07]} />
        </mesh>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={[-1.225 + i * 0.35, 2.4, -0.15]} rotation={[0.3, 0, 0]} castShadow material={flat(awning[i % 2])}>
          <boxGeometry args={[0.35, 0.04, 1.4]} />
        </mesh>
      ))}
      <SignBoard text={def.sign} width={1.25} position={[0, 0.55, 0.36]} />
      <HangingLantern position={[-1.3, 2.25, 0.55]} phase={def.x} />
      <HangingLantern position={[1.3, 2.25, 0.55]} phase={def.x + 1} />
      {children}
    </group>
  );
}

/** Đồ 老板 đưa ra, bày ở mép trước quầy 王记早点. */
function Tray() {
  const tray = useGame((s) => s.stall.tray);
  const xs = tray.length === 1 ? [0] : tray.map((_, i) => -0.8 + (1.6 / Math.max(1, tray.length - 1)) * i);
  return (
    <group position={[0, 0.93, 0.22]}>
      {tray.map((line, r) => {
        const it = ITEMS.find((i) => i.id === line.itemId)!;
        const n = Math.min(line.qty, 10);
        const gap = it.model === 'dumpling' ? 0.2 : 0.17;
        return (
          <group key={line.itemId} position={[xs[r], 0, 0]}>
            {Array.from({ length: n }, (_, k) => (
              <PopIn key={`${line.itemId}-${k}-${line.qty}`} delay={k * 0.08} position={[((k % 5) - (Math.min(n, 5) - 1) / 2) * gap, Math.floor(k / 5) * 0.12, Math.floor(k / 5) * -0.14]}>
                <FoodModel model={it.model} />
              </PopIn>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function TableSet({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow material={flat('#7a4b2a')}>
        <cylinderGeometry args={[0.6, 0.6, 0.06, 10]} />
      </mesh>
      <mesh position={[0, 0.36, 0]} material={flat('#5c3820')}>
        <cylinderGeometry args={[0.07, 0.12, 0.72, 6]} />
      </mesh>
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} position={[Math.cos(k * 1.57 + 0.4) * 0.95, 0.22, Math.sin(k * 1.57 + 0.4) * 0.95]} castShadow material={flat('#8c5f37')}>
          <cylinderGeometry args={[0.18, 0.16, 0.44, 7]} />
        </mesh>
      ))}
      <group position={[0.15, 0.75, 0.05]}><Cup /></group>
      <group position={[-0.2, 0.75, -0.1]}><Cup /></group>
    </group>
  );
}

/** Xe ba bánh chở hàng đỗ cạnh chợ (xe cộ trong làng). */
function Tricycle({ position, rot }: { position: [number, number, number]; rot: number }) {
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.55, -0.3]} castShadow material={flat('#3b6ea5')}>
        <boxGeometry args={[1.1, 0.45, 1.1]} />
      </mesh>
      <mesh position={[0, 0.75, 0.6]} rotation={[0.3, 0, 0]} material={flat('#2b2b2b')}>
        <cylinderGeometry args={[0.03, 0.03, 0.9, 5]} />
      </mesh>
      <mesh position={[0, 1.15, 0.72]} rotation={[0, 0, Math.PI / 2]} material={flat('#2b2b2b')}>
        <cylinderGeometry args={[0.025, 0.025, 0.6, 5]} />
      </mesh>
      {[[-0.55, -0.3], [0.55, -0.3], [0, 0.75]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.25, z]} rotation={[0, 0, Math.PI / 2]} castShadow material={flat('#1e1e1e')}>
          <torusGeometry args={[0.2, 0.06, 5, 10]} />
        </mesh>
      ))}
      <group position={[0, 0.8, -0.3]}>
        <Bun position={[-0.2, 0, 0]} /><Bun position={[0.2, 0, 0.1]} /><Bun position={[0, 0, -0.2]} />
      </group>
    </group>
  );
}

/** Dây đèn lồng giăng ngang phố chợ. */
function LanternString({ from, to, count }: { from: [number, number, number]; to: [number, number, number]; count: number }) {
  return (
    <group>
      {Array.from({ length: count }, (_, i) => {
        const t = (i + 0.5) / count;
        const sag = Math.sin(t * Math.PI) * 0.45;
        return <HangingLantern key={i} phase={i} scale={0.75} position={[from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag, from[2] + (to[2] - from[2]) * t]} />;
      })}
    </group>
  );
}

export function Market() {
  return (
    <group>
      {STALLS.map((s) => (
        <Stall key={s.id} def={s}>
          {s.kind === 'breakfast' && (
            <>
              <Steamer position={[-0.95, 0.93, -0.15]} />
              <DumplingPlate position={[-0.45, 0.94, -0.2]} />
              <mesh position={[0.45, 1.08, -0.2]} castShadow material={flat('#9aa3ad', { metalness: 0.4, roughness: 0.5 })}>
                <cylinderGeometry args={[0.18, 0.16, 0.3, 10]} />
              </mesh>
              <Cup position={[0.85, 0.93, -0.2]} />
              <Cup position={[1.0, 0.93, -0.1]} />
              <Tray />
            </>
          )}
          {s.kind === 'noodle' && (
            <>
              <mesh position={[-0.4, 1.12, -0.15]} castShadow material={flat('#555c63', { metalness: 0.5, roughness: 0.4 })}>
                <cylinderGeometry args={[0.3, 0.26, 0.38, 10]} />
              </mesh>
              {[0.3, 0.75].map((x) => (
                <mesh key={x} position={[x, 0.98, 0]} material={flat('#f3efe6')}>
                  <cylinderGeometry args={[0.14, 0.09, 0.1, 10]} />
                </mesh>
              ))}
            </>
          )}
          {s.kind === 'tea' && [-0.6, -0.2, 0.2, 0.6].map((x) => (
            <mesh key={x} position={[x, 1.0, -0.1]} castShadow material={flat(x < 0 ? '#5e8c6a' : '#c9a24a')}>
              <cylinderGeometry args={[0.1, 0.1, 0.18, 8]} />
            </mesh>
          ))}
        </Stall>
      ))}
      {TABLES.map(([x, z]) => <TableSet key={`${x}${z}`} x={x} z={z} />)}
      <Tricycle position={[7.4, 0, 4.6]} rot={-0.8} />
      <LanternString from={[-8.5, 3.0, 3.6]} to={[-3.5, 3.0, 3.6]} count={5} />
      <LanternString from={[1.5, 3.0, 3.6]} to={[6.5, 3.0, 3.6]} count={5} />
      {/* cột treo dây đèn */}
      {LANTERN_POSTS.map((x) => (
        <mesh key={x} position={[x, 1.55, 3.6]} castShadow material={flat('#6b4528')}>
          <cylinderGeometry args={[0.06, 0.08, 3.1, 6]} />
        </mesh>
      ))}
    </group>
  );
}
