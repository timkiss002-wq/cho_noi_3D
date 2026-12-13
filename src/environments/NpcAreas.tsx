import { useMemo } from 'react';
import { BufferAttribute, BufferGeometry, Color, ShaderMaterial } from 'three';
import { SignBoard } from '../components/TextSprite';
import { ANVIL, CHIEF_LIONS, FORGE, INN_FLAG, PHARMACY } from './layout';
import { envTime, flat, rng } from './shared';
import { texMat } from './textures';

/**
 * Khu của NPC (Stage 3): mỗi nghề có đồ nghề riêng nhìn là biết, và đều gắn với việc làm được:
 * 药店 (陈医生 mua cây thuốc, bào chế 药水), 铁匠铺 (mua đồ), 客栈 (孙爷爷), 村长家 (nhiệm vụ).
 */

/** Khói bốc lên: điểm mềm trôi lên, nở ra, mờ dần (một lưới điểm, chạy trong shader). */
export function Smoke({ x, y, z, count = 18, spread = 0.25, height = 3, color = '#cfcac2' }: { x: number; y: number; z: number; count?: number; spread?: number; height?: number; color?: string }) {
  const { geo, mat } = useMemo(() => {
    const rand = rng(Math.round(x * 31 + z * 17));
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) seed[i] = rand();
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: envTime, uColor: { value: new Color(color) }, uSpread: { value: spread }, uH: { value: height } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime; uniform float uSpread; uniform float uH; varying float vA;
        void main(){
          float t = fract(uTime * 0.12 + aSeed);
          vec3 p = position + vec3(sin(aSeed * 40.0 + uTime * 0.6) * uSpread * (0.3 + t * 2.0) + t * 0.6, t * uH, cos(aSeed * 23.0 + uTime * 0.5) * uSpread * (0.3 + t * 2.0));
          vA = smoothstep(0.0, 0.12, t) * (1.0 - t) * 0.42;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (60.0 + t * 260.0) / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, vA * smoothstep(0.5, 0.05, d)); }`,
    });
    return { geo, mat };
  }, [x, z, count, spread, height, color]);
  return <points geometry={geo} material={mat} position={[x, y, z]} frustumCulled={false} />;
}

/** 药店: tủ thuốc trăm ngăn 百子柜, giàn phơi nong thuốc, chum thuốc, quả hồ lô treo ở hiên. */
function Pharmacy() {
  const { cabinet, rack, jars } = PHARMACY;
  return (
    <group>
      {/* tủ trăm ngăn dựa tường đông */}
      <group position={[cabinet.x, 0, cabinet.z]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.85, 0]} castShadow material={texMat('wood', 1, 1, '#8a4f2c')}>
          <boxGeometry args={[1.25, 1.7, 0.42]} />
        </mesh>
        {Array.from({ length: 20 }, (_, i) => {
          const cx = (i % 4) - 1.5;
          const cy = Math.floor(i / 4);
          return (
            <group key={i} position={[cx * 0.28, 0.25 + cy * 0.3, 0.215]}>
              <mesh material={flat('#b06a3a')}><boxGeometry args={[0.24, 0.24, 0.02]} /></mesh>
              <mesh position={[0, 0, 0.02]} material={flat('#e0b24a', { metalness: 0.5, roughness: 0.4 })}><sphereGeometry args={[0.02, 5, 4]} /></mesh>
            </group>
          );
        })}
        <SignBoard text="中药" width={0.7} position={[0, 1.88, 0.05]} />
      </group>
      {/* giàn phơi: 3 tầng nong tre có lá thuốc */}
      <group position={[rack.x, 0, rack.z]}>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} position={[Math.cos(k * 1.571 + 0.78) * 0.45, 0.8, Math.sin(k * 1.571 + 0.78) * 0.45]} material={flat('#8a6a42')}>
            <cylinderGeometry args={[0.025, 0.03, 1.6, 5]} />
          </mesh>
        ))}
        {[0.45, 0.9, 1.35].map((yy, i) => (
          <group key={yy} position={[0, yy, 0]}>
            <mesh material={flat('#c9a46a')}><cylinderGeometry args={[0.5, 0.48, 0.05, 14]} /></mesh>
            {Array.from({ length: 9 }, (_, j) => (
              <mesh key={j} position={[Math.cos(j * 2.4 + i) * 0.3 * ((j % 3) / 2 + 0.2), 0.04, Math.sin(j * 2.4 + i) * 0.3 * ((j % 3) / 2 + 0.2)]} rotation={[0, j, 0]} material={flat(['#6f8a3a', '#a07a3a', '#8a3a2a'][(i + j) % 3])}>
                <boxGeometry args={[0.12, 0.02, 0.05]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      {/* chum thuốc */}
      <group position={[jars.x, 0, jars.z]}>
        {[[0, 0, 1], [0.34, 0.12, 0.75], [-0.25, 0.25, 0.65]].map(([x, z, s], i) => (
          <group key={i} position={[x, 0, z]} scale={s}>
            <mesh position={[0, 0.32, 0]} castShadow material={flat(i === 1 ? '#3f5a6e' : '#6b4a2e', { roughness: 0.35 })}>
              <sphereGeometry args={[0.3, 10, 8]} />
            </mesh>
            <mesh position={[0, 0.62, 0]} material={flat('#e7d6b0')}><cylinderGeometry args={[0.12, 0.14, 0.08, 8]} /></mesh>
            <mesh position={[0, 0.34, 0.27]} material={flat('#c8302a')}><boxGeometry args={[0.16, 0.2, 0.01]} /></mesh>
          </group>
        ))}
      </group>
      {/* quả hồ lô 葫芦: biểu tượng tiệm thuốc, treo dưới hiên */}
      <group position={[7.2, 2.35, -4.4]}>
        <mesh position={[0, 0.25, 0]} material={flat('#7a1f1a')}><cylinderGeometry args={[0.01, 0.01, 0.5, 3]} /></mesh>
        <mesh position={[0, -0.05, 0]} material={flat('#d9a441', { roughness: 0.4 })}><sphereGeometry args={[0.1, 10, 8]} /></mesh>
        <mesh position={[0, -0.25, 0]} material={flat('#d9a441', { roughness: 0.4 })}><sphereGeometry args={[0.15, 10, 8]} /></mesh>
        <mesh position={[0, -0.14, 0]} material={flat('#c8302a')}><torusGeometry args={[0.07, 0.015, 4, 10]} /></mesh>
      </group>
    </group>
  );
}

/** Lò rèn: lò gạch có ống khói bốc khói, ống bễ, thùng nước tôi có kẹp và kiếm, đống quặng. */
function Forge({ low }: { low: boolean }) {
  const fx = ANVIL.x - 0.9;
  const fz = ANVIL.z + 0.3;
  return (
    <group>
      {/* ống khói gạch trên lò */}
      <mesh position={[fx - 0.15, 1.7, fz - 0.15]} castShadow material={texMat('stone', 1, 2, '#8a5a48')}>
        <boxGeometry args={[0.36, 2.0, 0.36]} />
      </mesh>
      <mesh position={[fx - 0.15, 2.75, fz - 0.15]} material={flat('#4a3a34')}><boxGeometry args={[0.46, 0.1, 0.46]} /></mesh>
      {!low && <Smoke x={fx - 0.15} y={2.85} z={fz - 0.15} count={22} />}
      {/* ống bễ */}
      <group position={[FORGE.bellows.x, 0, FORGE.bellows.z]} rotation={[0, 0.4, 0]}>
        <mesh position={[0, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.55]} material={flat('#6b4a33')}>
          <cylinderGeometry args={[0.28, 0.12, 0.6, 8]} />
        </mesh>
        <mesh position={[0.4, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} material={flat('#3d3f45', { metalness: 0.6 })}>
          <cylinderGeometry args={[0.04, 0.04, 0.4, 6]} />
        </mesh>
        <mesh position={[-0.42, 0.45, 0]} rotation={[0, 0, 0.5]} material={flat('#5a3b22')}><boxGeometry args={[0.04, 0.4, 0.04]} /></mesh>
      </group>
      {/* thùng nước tôi + kiếm, kẹp */}
      <group position={[FORGE.barrel.x, 0, FORGE.barrel.z]}>
        <mesh position={[0, 0.35, 0]} castShadow material={texMat('wood', 1, 1, '#7a5432')}>
          <cylinderGeometry args={[0.3, 0.27, 0.7, 10]} />
        </mesh>
        {[0.12, 0.58].map((yy) => (
          <mesh key={yy} position={[0, yy, 0]} material={flat('#3d3f45', { metalness: 0.6 })}><torusGeometry args={[0.29, 0.015, 4, 14]} /></mesh>
        ))}
        <mesh position={[0, 0.68, 0]} rotation={[-Math.PI / 2, 0, 0]} material={flat('#2b4f5a', { roughness: 0.1 })}><circleGeometry args={[0.26, 12]} /></mesh>
        {[[-0.1, 0.25], [0.08, -0.35]].map(([x, r], i) => (
          <group key={i} position={[x, 0.9, 0.02 * i]} rotation={[0, 0, r]}>
            <mesh material={flat('#c9ccd2', { metalness: 0.8, roughness: 0.25 })}><boxGeometry args={[0.05, 0.75, 0.012]} /></mesh>
            <mesh position={[0, -0.32, 0]} material={flat('#b08a3a')}><boxGeometry args={[0.18, 0.03, 0.04]} /></mesh>
          </group>
        ))}
      </group>
      {/* đống than/quặng cạnh lò */}
      {[[0.2, 0.8, 0.14], [0.35, 0.95, 0.1], [0.05, 1.0, 0.11], [0.28, 0.65, 0.09]].map(([x, z, s], i) => (
        <mesh key={i} position={[fx + x, s * 0.6, fz + z]} material={flat(i % 2 ? '#2a2a2e' : '#5a4a42')}>
          <dodecahedronGeometry args={[s, 0]} />
        </mesh>
      ))}
    </group>
  );
}

/** Cờ rượu 酒 trước 客栈 và khói bếp trên mái. */
function InnFlag({ low }: { low: boolean }) {
  return (
    <group>
      <group position={[INN_FLAG.x, 0, INN_FLAG.z]}>
        <mesh position={[0, 1.9, 0]} castShadow material={flat('#5a3b22')}><cylinderGeometry args={[0.05, 0.07, 3.8, 6]} /></mesh>
        <mesh position={[-0.35, 3.6, 0]} rotation={[0, 0, Math.PI / 2]} material={flat('#5a3b22')}><cylinderGeometry args={[0.025, 0.025, 0.8, 5]} /></mesh>
        <SignBoard text="酒" width={0.55} position={[-0.42, 3.15, 0.02]} bg="#f2e6c8" color="#b3261e" />
        <SignBoard text="酒" width={0.55} position={[-0.42, 3.15, -0.02]} bg="#f2e6c8" color="#b3261e" />
      </group>
      <mesh position={[-9.8, 4.5, -7.2]} castShadow material={texMat('stone', 1, 1, '#8a5a48')}><boxGeometry args={[0.32, 1.2, 0.32]} /></mesh>
      {!low && <Smoke x={-9.8} y={5.1} z={-7.2} count={14} height={2.6} />}
    </group>
  );
}

/** Sư tử đá trước 村长家: bệ đá, thân ngồi, bờm xoăn, một chân trên quả cầu. */
function StoneLion({ x, z, flip }: { x: number; z: number; flip: boolean }) {
  const m = flat('#9c968a', { roughness: 0.9 });
  return (
    <group position={[x, -0.02, z]} rotation={[0, Math.PI / 2, 0]} scale={[flip ? -1 : 1, 1, 1]}>
      <mesh position={[0, 0.2, 0]} castShadow material={texMat('stone', 1, 0.5)}><boxGeometry args={[0.6, 0.4, 0.7]} /></mesh>
      <mesh position={[0, 0.62, -0.05]} castShadow material={m}><boxGeometry args={[0.42, 0.45, 0.5]} /></mesh>
      <mesh position={[0, 0.98, 0.08]} castShadow material={m}><dodecahedronGeometry args={[0.26, 0]} /></mesh>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[Math.cos(i * 0.9) * 0.22, 1.0 + Math.sin(i * 0.9) * 0.18, -0.06]} material={m}>
          <sphereGeometry args={[0.08, 6, 5]} />
        </mesh>
      ))}
      <mesh position={[0, 0.92, 0.32]} material={m}><boxGeometry args={[0.2, 0.12, 0.1]} /></mesh>
      <mesh position={[0.16, 0.5, 0.26]} material={m}><sphereGeometry args={[0.11, 8, 6]} /></mesh>
      <mesh position={[0.16, 0.62, 0.22]} material={m}><boxGeometry args={[0.09, 0.2, 0.1]} /></mesh>
      <mesh position={[-0.13, 0.55, 0.22]} material={m}><boxGeometry args={[0.09, 0.3, 0.1]} /></mesh>
    </group>
  );
}

export function NpcAreas({ low }: { low: boolean }) {
  return (
    <group>
      <Pharmacy />
      <Forge low={low} />
      <InnFlag low={low} />
      {CHIEF_LIONS.map(([x, z], i) => <StoneLion key={i} x={x} z={z} flip={i === 1} />)}
    </group>
  );
}
