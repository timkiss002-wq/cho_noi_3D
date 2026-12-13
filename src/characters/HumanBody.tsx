import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MeshStandardMaterial, type Group } from 'three';
import { flat } from '../environments/shared';
import type { Joints } from './humanPose';

/**
 * Thân người dựng thủ tục cho người chơi, "lữ khách học chữ" (thiết kế riêng):
 * áo ngắn đỏ son viền ngà, đai lưng xanh ngọc, quần sẫm, ủng nâu, tóc búi, nón lá 斗笠 có dải lụa,
 * khăn quàng bay theo tốc độ, ống tre đựng thẻ chữ sau lưng. Khớp: hông → thân → cổ/đầu, vai → khuỷu, đùi → gối.
 */
const C = {
  skin: '#f1c9a5', cloth: '#b2372c', trim: '#efe3c6', sash: '#2f8f83', pants: '#3a3340',
  boot: '#5a3b26', hair: '#1f1715', straw: '#d9b46a', strawDark: '#b8914c',
};

const THIGH = 0.44;
const SHIN = 0.42;
const UPPER = 0.29;
const FORE = 0.27;

export function HumanBody({ joints, getSpeed }: { joints: Joints; getSpeed?: () => number }) {
  const root = useRef<Group>(null);
  const hips = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const head = useRef<Group>(null);
  const armL = useRef<Group>(null); const armR = useRef<Group>(null);
  const foreL = useRef<Group>(null); const foreR = useRef<Group>(null);
  const legL = useRef<Group>(null); const legR = useRef<Group>(null);
  const shinL = useRef<Group>(null); const shinR = useRef<Group>(null);
  const tails = useRef<(Group | null)[]>([]);
  const eyes = useRef<(Group | null)[]>([]);
  const blinkAt = useRef(2);

  const mats = useMemo(() => ({
    skin: new MeshStandardMaterial({ color: C.skin, roughness: 0.7 }),
    cloth: new MeshStandardMaterial({ color: C.cloth, roughness: 0.75 }),
    clothSide: new MeshStandardMaterial({ color: C.cloth, roughness: 0.75, side: DoubleSide }),
    trim: new MeshStandardMaterial({ color: C.trim, roughness: 0.8 }),
    sash: new MeshStandardMaterial({ color: C.sash, roughness: 0.75, side: DoubleSide }),
    pants: new MeshStandardMaterial({ color: C.pants, roughness: 0.9 }),
    boot: new MeshStandardMaterial({ color: C.boot, roughness: 0.85 }),
    hair: new MeshStandardMaterial({ color: C.hair, roughness: 0.55 }),
    straw: new MeshStandardMaterial({ color: C.straw, roughness: 0.85, flatShading: true, side: DoubleSide }),
    ribbon: new MeshStandardMaterial({ color: '#c8372d', roughness: 0.7, side: DoubleSide }),
  }), []);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const j = joints;
    if (root.current) root.current.rotation.x = j.fall;
    if (hips.current) hips.current.position.y = j.hipY;
    if (torso.current) torso.current.rotation.set(j.torsoX, j.torsoY, 0);
    if (head.current) head.current.rotation.set(j.headX, j.headY, 0);
    armL.current?.rotation.set(j.armLX, 0, j.armLZ);
    armR.current?.rotation.set(j.armRX, 0, j.armRZ);
    foreL.current?.rotation.set(j.foreL, 0, 0);
    foreR.current?.rotation.set(j.foreR, 0, 0);
    legL.current?.rotation.set(j.legLX, 0, j.legLZ);
    legR.current?.rotation.set(j.legRX, 0, j.legRZ);
    shinL.current?.rotation.set(j.shinL, 0, 0);
    shinR.current?.rotation.set(j.shinR, 0, 0);
    // khăn bay theo tốc độ
    const v = Math.min(1, Math.abs(getSpeed?.() ?? 0) / 6);
    tails.current.forEach((g, i) => {
      if (!g) return;
      g.rotation.x = 0.25 + v * 1.0 + Math.sin(t * (4 + v * 8) + i * 0.8) * (0.08 + v * 0.18);
      g.rotation.z = Math.sin(t * 3 + i) * 0.06;
    });
    // chớp mắt
    if (t > blinkAt.current + 0.13) blinkAt.current = t + 2.2 + Math.random() * 3.5;
    const shut = t > blinkAt.current;
    for (const e of eyes.current) if (e) e.scale.y = shut ? 0.12 : 1;
  });

  const leg = (side: -1 | 1) => (
    <group ref={side < 0 ? legL : legR} position={[side * 0.1, -0.02, 0]}>
      <mesh position={[0, -THIGH / 2, 0]} material={mats.pants} castShadow><cylinderGeometry args={[0.085, 0.07, THIGH, 8]} /></mesh>
      <group ref={side < 0 ? shinL : shinR} position={[0, -THIGH, 0]}>
        <mesh material={mats.pants}><sphereGeometry args={[0.07, 8, 6]} /></mesh>
        {/* ủng cao cổ, có viền */}
        <mesh position={[0, -SHIN / 2 - 0.02, 0]} material={mats.boot} castShadow><cylinderGeometry args={[0.072, 0.065, SHIN - 0.04, 8]} /></mesh>
        <mesh position={[0, -0.09, 0]} material={mats.trim}><cylinderGeometry args={[0.078, 0.078, 0.03, 8]} /></mesh>
        <mesh position={[0, -SHIN - 0.01, 0.05]} scale={[1, 0.62, 1.7]} material={mats.boot} castShadow><sphereGeometry args={[0.07, 8, 6]} /></mesh>
      </group>
    </group>
  );

  const arm = (side: -1 | 1) => (
    <group ref={side < 0 ? armL : armR} position={[side * 0.215, 0.43, 0]}>
      <mesh material={mats.cloth}><sphereGeometry args={[0.075, 8, 6]} /></mesh>
      <mesh position={[0, -UPPER / 2, 0]} material={mats.cloth} castShadow><cylinderGeometry args={[0.07, 0.062, UPPER, 8]} /></mesh>
      <group ref={side < 0 ? foreL : foreR} position={[0, -UPPER, 0]}>
        {/* ống tay áo loe + cổ tay quấn vải */}
        <mesh position={[0, -0.06, 0]} material={mats.clothSide}><cylinderGeometry args={[0.064, 0.085, 0.12, 8, 1, true]} /></mesh>
        <mesh position={[0, -0.16, 0]} material={mats.trim}><cylinderGeometry args={[0.05, 0.05, 0.12, 8]} /></mesh>
        <mesh position={[0, -FORE + 0.02, 0.01]} scale={[0.9, 1.1, 0.8]} material={mats.skin}><sphereGeometry args={[0.055, 8, 6]} /></mesh>
      </group>
    </group>
  );

  return (
    <group ref={root}>
      <group ref={hips} position={[0, 0.92, 0]}>
        {/* xương chậu + vạt áo ngắn trước/sau */}
        <mesh material={mats.pants} castShadow><cylinderGeometry args={[0.17, 0.16, 0.14, 10]} /></mesh>
        <mesh position={[0, -0.1, 0.06]} rotation={[0.12, 0, 0]} material={mats.clothSide}><boxGeometry args={[0.3, 0.26, 0.02]} /></mesh>
        <mesh position={[0, -0.1, -0.08]} rotation={[-0.12, 0, 0]} material={mats.clothSide}><boxGeometry args={[0.32, 0.26, 0.02]} /></mesh>
        <mesh position={[0, -0.225, 0.075]} rotation={[0.12, 0, 0]} material={mats.trim}><boxGeometry args={[0.3, 0.025, 0.025]} /></mesh>
        {leg(-1)}
        {leg(1)}
        <group ref={torso} position={[0, 0.05, 0]}>
          {/* thân áo: bụng + ngực, cổ áo chéo, đai lưng có nút thắt */}
          <mesh position={[0, 0.14, 0]} material={mats.cloth} castShadow><cylinderGeometry args={[0.175, 0.17, 0.26, 10]} /></mesh>
          <mesh position={[0, 0.36, 0]} scale={[1, 1, 0.78]} material={mats.cloth} castShadow><cylinderGeometry args={[0.225, 0.18, 0.24, 10]} /></mesh>
          <mesh position={[0.035, 0.34, 0.15]} rotation={[0.25, 0, -0.6]} material={mats.trim}><boxGeometry args={[0.045, 0.3, 0.02]} /></mesh>
          <mesh position={[-0.05, 0.38, 0.145]} rotation={[0.25, 0, 0.55]} material={mats.trim}><boxGeometry args={[0.035, 0.18, 0.02]} /></mesh>
          <mesh position={[0, 0.06, 0]} material={mats.sash}><cylinderGeometry args={[0.18, 0.18, 0.09, 10]} /></mesh>
          <mesh position={[0.1, 0.05, 0.15]} material={mats.sash}><icosahedronGeometry args={[0.04, 0]} /></mesh>
          <mesh position={[0.11, -0.07, 0.16]} rotation={[0.2, 0, 0.12]} material={mats.sash}><planeGeometry args={[0.05, 0.2]} /></mesh>
          {/* khăn quàng cổ + 2 đuôi khăn bay sau lưng */}
          <group position={[0, 0.5, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.sash} castShadow><torusGeometry args={[0.1, 0.045, 6, 14]} /></mesh>
            {[-0.05, 0.05].map((x, i) => (
              <group key={i} ref={(g) => { tails.current[i] = g; }} position={[x, -0.01, -0.1]}>
                <mesh position={[0, -0.02, -0.18]} rotation={[Math.PI / 2 - 0.15, 0, 0]} material={mats.sash}><planeGeometry args={[0.09, 0.38]} /></mesh>
              </group>
            ))}
          </group>
          {/* ống tre đựng thẻ chữ đeo chéo sau lưng */}
          <group position={[0, 0.3, -0.19]} rotation={[0.1, 0, 0.5]}>
            <mesh material={flat('#8fa94e')} castShadow><cylinderGeometry args={[0.055, 0.055, 0.5, 8]} /></mesh>
            {[-0.16, 0, 0.16].map((y) => <mesh key={y} position={[0, y, 0]} material={flat('#6c8236')}><cylinderGeometry args={[0.06, 0.06, 0.025, 8]} /></mesh>)}
            {[-0.025, 0, 0.025].map((x, i) => <mesh key={x} position={[x, 0.29 + i * 0.015, 0]} material={flat('#e2c58a')}><boxGeometry args={[0.02, 0.12, 0.01]} /></mesh>)}
          </group>
          {/* dây đeo ống tre chéo ngực */}
          <mesh position={[0, 0.27, 0.16]} rotation={[0.15, 0, 0.75]} material={flat('#6b4a2a')}><boxGeometry args={[0.035, 0.5, 0.02]} /></mesh>
          {arm(-1)}
          {arm(1)}
          {/* cổ + đầu */}
          <mesh position={[0, 0.53, 0]} material={mats.skin}><cylinderGeometry args={[0.05, 0.06, 0.1, 8]} /></mesh>
          <group ref={head} position={[0, 0.71, 0]} scale={1.1}>
            <mesh scale={[0.95, 1.05, 0.98]} material={mats.skin} castShadow><sphereGeometry args={[0.15, 18, 14]} /></mesh>
            {/* cằm thon */}
            <mesh position={[0, -0.075, 0.035]} scale={[0.85, 0.7, 0.85]} material={mats.skin}><sphereGeometry args={[0.1, 12, 8]} /></mesh>
            {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.142, -0.005, 0]} scale={[0.45, 1, 0.75]} material={mats.skin}><sphereGeometry args={[0.035, 8, 6]} /></mesh>)}
            {/* mắt, lông mày, má */}
            {[-1, 1].map((sx) => (
              <group key={`e${sx}`} position={[sx * 0.055, 0.012, 0.128]}>
                <group ref={(g) => { eyes.current[sx < 0 ? 0 : 1] = g; }}>
                  <mesh scale={[1, 1.2, 0.55]}><sphereGeometry args={[0.024, 10, 8]} /><meshStandardMaterial color="#fbfaf6" /></mesh>
                  <mesh position={[0, -0.002, 0.011]}><sphereGeometry args={[0.016, 10, 8]} /><meshStandardMaterial color="#2a1d16" /></mesh>
                  <mesh position={[0.006, 0.007, 0.024]}><sphereGeometry args={[0.0045, 6, 4]} /><meshBasicMaterial color="#ffffff" /></mesh>
                </group>
                <mesh position={[0, 0.042, 0.008]} rotation={[0, 0, sx * -0.14]}><boxGeometry args={[0.052, 0.011, 0.01]} /><meshStandardMaterial color={C.hair} /></mesh>
                <mesh position={[sx * 0.025, -0.045, 0.0]} scale={[1, 0.6, 0.3]}><sphereGeometry args={[0.022, 8, 6]} /><meshStandardMaterial color="#e89a8a" transparent opacity={0.5} /></mesh>
              </group>
            ))}
            <mesh position={[0, -0.02, 0.148]} scale={[0.75, 1, 0.9]} material={mats.skin}><sphereGeometry args={[0.018, 8, 6]} /></mesh>
            <mesh position={[0, -0.072, 0.128]} rotation={[0.3, 0, 0]}><boxGeometry args={[0.045, 0.011, 0.01]} /><meshStandardMaterial color="#9a4a3c" /></mesh>
            {/* tóc: mái + búi tóc + dải buộc */}
            <mesh position={[0, 0.03, -0.012]} scale={[1.04, 0.98, 1.06]} material={mats.hair}><sphereGeometry args={[0.152, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.85]} /></mesh>
            <mesh position={[0, 0.07, 0.1]} rotation={[0.9, 0, 0]} scale={[1.6, 0.6, 0.5]} material={mats.hair}><sphereGeometry args={[0.06, 10, 6]} /></mesh>
            <mesh position={[0, 0.1, -0.13]} material={mats.hair}><sphereGeometry args={[0.055, 10, 8]} /></mesh>
            <mesh position={[0, 0.1, -0.13]} rotation={[0.3, 0, 0]} material={mats.ribbon}><torusGeometry args={[0.045, 0.01, 4, 12]} /></mesh>
            {/* nón lá 斗笠: vành, viền, núm, dải lụa và quai dưới cằm */}
            <group position={[0, 0.16, 0]} rotation={[-0.08, 0, 0]}>
              <mesh material={mats.straw} castShadow><coneGeometry args={[0.38, 0.17, 16, 1, true]} /></mesh>
              <mesh position={[0, -0.084, 0]} rotation={[Math.PI / 2, 0, 0]} material={flat(C.strawDark)}><torusGeometry args={[0.375, 0.012, 4, 24]} /></mesh>
              <mesh position={[0, 0.09, 0]} material={flat('#9c7638')}><sphereGeometry args={[0.025, 6, 4]} /></mesh>
              <mesh position={[0, -0.045, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ribbon}><torusGeometry args={[0.285, 0.014, 4, 20]} /></mesh>
              <mesh position={[0.16, -0.12, -0.18]} rotation={[0.6, 0, 0.3]} material={mats.ribbon}><planeGeometry args={[0.04, 0.2]} /></mesh>
            </group>
            {[-1, 1].map((sx) => <mesh key={`q${sx}`} position={[sx * 0.13, -0.04, 0.03]} rotation={[0, 0, sx * 0.25]}><boxGeometry args={[0.006, 0.2, 0.006]} /><meshStandardMaterial color="#6b4a2a" /></mesh>)}
          </group>
        </group>
      </group>
    </group>
  );
}
