import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, Color, FogExp2, ShaderMaterial, Vector3, type DirectionalLight, type Group, type HemisphereLight, type Mesh } from 'three';
import { envTime, NOISE_GLSL, flat, rng } from './shared';
import { player } from '../characters/playerState';

export const SUN_DIR = new Vector3(0.75, 0.16, 0.45).normalize();
const FOG_COLOR = new Color('#8e86b4');

/** Bầu trời hoàng hôn: tím xanh ở đỉnh, cam ấm ở chân trời phía mặt trời, có quầng mặt trời. */
export function Sky() {
  const mat = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: SUN_DIR }, uTime: envTime },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform vec3 uSun; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        float h = vDir.y;
        vec3 zenith = vec3(0.10,0.12,0.30);
        vec3 mid = vec3(0.42,0.36,0.62);
        vec3 horizon = vec3(0.98,0.66,0.45);
        float s = max(dot(vDir, uSun), 0.0);
        vec3 col = mix(mid, zenith, smoothstep(0.05, 0.65, h));
        col = mix(mix(vec3(0.55,0.52,0.72), horizon, pow(s, 3.0)), col, smoothstep(-0.05, 0.28, h));
        col += vec3(1.0,0.8,0.55) * pow(s, 60.0) * 1.6 + vec3(1.0,0.6,0.35) * pow(s, 8.0) * 0.35;
        // dải mây mỏng trôi chậm
        float c = fbm(vec2(atan(vDir.z, vDir.x)*3.0 + uTime*0.01, h*8.0));
        col = mix(col, col*1.15 + vec3(0.06,0.04,0.05), smoothstep(0.55,0.8,c) * smoothstep(0.0,0.15,h) * smoothstep(0.4,0.1,h));
        // sao lấp lánh ở đỉnh trời
        float st = step(0.996, hash(floor(vDir.xz*400.0))) * smoothstep(0.35, 0.7, h);
        col += st * (0.5 + 0.5*sin(uTime*2.0 + vDir.x*100.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }), []);
  const ref = useRef<Mesh>(null);
  useFrame(({ camera }) => ref.current?.position.copy(camera.position));
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  );
}

/** Ánh sáng: nắng ấm thấp từ chân trời, môi trường xanh tím, cường độ dao động nhẹ (mây trôi qua mặt trời). */
export function EnvironmentLighting({ shadows, low }: { shadows: boolean; low: boolean }) {
  const sun = useRef<DirectionalLight>(null);
  const hemi = useRef<HemisphereLight>(null);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    envTime.value = t;
    if (sun.current) {
      sun.current.intensity = 2.3 + Math.sin(t * 0.13) * 0.25 + Math.sin(t * 0.41) * 0.1;
      // bóng đổ đi theo người chơi để bản đồ bóng nhỏ mà vẫn nét
      sun.current.position.set(player.pos.x + SUN_DIR.x * 30, player.pos.y + SUN_DIR.y * 30 + 8, player.pos.z + SUN_DIR.z * 30);
      sun.current.target.position.copy(player.pos);
      sun.current.target.updateMatrixWorld();
    }
    if (hemi.current) hemi.current.intensity = 1.05 + Math.sin(t * 0.09) * 0.08;
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#9fa7ff', '#4a3a52', 1.05]} />
      <ambientLight color="#6a5fa8" intensity={0.25} />
      <directionalLight
        ref={sun}
        color="#ffc58a"
        intensity={2.3}
        castShadow={shadows}
        shadow-mapSize={low ? [512, 512] : [1024, 1024]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0005}
        shadow-normalBias={0.04}
      />
      {/* ánh đèn lồng ấm trên phố chợ */}
      <pointLight position={[-1, 2.6, 2.5]} color="#ff9a4a" intensity={6} distance={9} decay={2} />
      {!low && <pointLight position={[GIANT_TREE_LIGHT[0], 3, GIANT_TREE_LIGHT[1]]} color="#6fa8ff" intensity={5} distance={10} decay={2} />}
    </>
  );
}
const GIANT_TREE_LIGHT = [-3.6, -7];

/** Sương: fog mũ toàn cảnh (phối cảnh khí quyển) + các tấm sương trôi giữa các đảo. */
export function AtmosphericFog({ low }: { low: boolean }) {
  const { scene } = useThree();
  useMemo(() => { scene.fog = new FogExp2(FOG_COLOR, low ? 0.014 : 0.0105); }, [scene, low]);
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: envTime, uColor: { value: new Color('#c9b8e0') } },
    vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vW; uniform float uTime; uniform vec3 uColor;
      ${NOISE_GLSL}
      void main(){
        float n = fbm(vW.xz*0.045 + vec2(uTime*0.012, uTime*0.006));
        float edge = smoothstep(0.5, 0.2, length(vUv-0.5));
        gl_FragColor = vec4(uColor, smoothstep(0.35, 0.75, n) * edge * 0.55);
        #include <colorspace_fragment>
      }`,
  }), []);
  const layers = low ? [-7] : [-6, -12, 2.5];
  return (
    <group>
      {layers.map((y, i) => (
        <mesh key={y} material={mat} rotation={[-Math.PI / 2, 0, i]} position={[0, y, -10]} renderOrder={2}>
          <planeGeometry args={[180, 180]} />
        </mesh>
      ))}
    </group>
  );
}

/** Mây low-poly trôi chậm bên dưới và quanh các đảo. */
export function Clouds({ count }: { count: number }) {
  const group = useRef<Group>(null);
  const clouds = useMemo(() => {
    const rand = rng(31);
    return Array.from({ length: count }, () => ({
      x: (rand() - 0.5) * 140, y: -14 + rand() * 10 + (rand() < 0.3 ? 24 : 0), z: -20 + (rand() - 0.5) * 120,
      s: 2 + rand() * 4, speed: 0.15 + rand() * 0.25,
      puffs: Array.from({ length: 4 }, () => [(rand() - 0.5) * 2.4, rand() * 0.6, (rand() - 0.5) * 1.4, 0.7 + rand() * 0.6]),
    }));
  }, [count]);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.children.forEach((c, i) => {
      c.position.x += clouds[i].speed * Math.min(dt, 0.05);
      if (c.position.x > 75) c.position.x = -75;
    });
  });
  const mat = flat('#e9e1f2');
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {c.puffs.map(([x, y, z, s], k) => (
            <mesh key={k} position={[x, y, z]} scale={[s * 1.3, s * 0.7, s]} material={mat}>
              <icosahedronGeometry args={[1, 0]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}

/** Dãy núi xa nhiều lớp: lớp càng xa càng nhạt vào sương (phối cảnh khí quyển). */
export function Mountains() {
  const peaks = useMemo(() => {
    const rand = rng(1234);
    const out: { x: number; z: number; h: number; r: number; c: string }[] = [];
    const rings = [
      { d: 95, n: 14, c: '#4b4a72', h: 30 },
      { d: 140, n: 18, c: '#5b5a86', h: 45 },
      { d: 170, n: 20, c: '#6f6b98', h: 60 },
    ];
    for (const ring of rings) {
      for (let i = 0; i < ring.n; i++) {
        const a = (i / ring.n) * Math.PI * 2 + rand() * 0.3;
        const d = ring.d * (0.9 + rand() * 0.2);
        out.push({ x: Math.cos(a) * d, z: Math.sin(a) * d - 10, h: ring.h * (0.6 + rand() * 0.8), r: ring.h * (0.35 + rand() * 0.25), c: ring.c });
      }
    }
    return out;
  }, []);
  return (
    <group>
      {peaks.map((p, i) => (
        <mesh key={i} position={[p.x, p.h / 2 - 25, p.z]} material={flat(p.c)}>
          <coneGeometry args={[p.r, p.h, 5]} />
        </mesh>
      ))}
    </group>
  );
}
