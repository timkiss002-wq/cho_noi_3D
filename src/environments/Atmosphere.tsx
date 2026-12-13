import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, CanvasTexture, Color, FogExp2, SRGBColorSpace, ShaderMaterial, SpriteMaterial, Vector3, type DirectionalLight, type Group, type HemisphereLight, type Mesh } from 'three';
import { envTime, forestMood, NOISE_GLSL, rng } from './shared';
import { ISLANDS } from './layout';
import { player } from '../characters/playerState';

export const SUN_DIR = new Vector3(0.7, 0.42, 0.45).normalize();
const FOG_COLOR = new Color('#a9c6cc');
const FOG_FOREST = new Color('#557a92');
const HEMI_SKY = new Color('#cfe4ff');
const HEMI_FOREST = new Color('#8fa6ff');
const FOREST_ISLANDS = ISLANDS.filter((i) => i.id === 'E' || i.id === 'F');

/** Người chơi đang ở sâu trong rừng tới đâu (0..1), mờ dần ở mép đảo. */
function forestTarget() {
  let k = 0;
  for (const i of FOREST_ISLANDS) {
    const d = Math.hypot(player.pos.x - i.x, player.pos.z - i.z);
    k = Math.max(k, Math.min(1, Math.max(0, (i.r + 1.5 - d) / 4)));
  }
  return k;
}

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
        vec3 zenith = vec3(0.22,0.45,0.72);
        vec3 mid = vec3(0.55,0.74,0.86);
        vec3 horizon = vec3(0.96,0.90,0.76);
        float s = max(dot(vDir, uSun), 0.0);
        vec3 col = mix(mid, zenith, smoothstep(0.08, 0.7, h));
        // chân trời mờ sương xanh ngọc, ấm dần về phía mặt trời
        col = mix(mix(vec3(0.66,0.79,0.82), horizon, pow(s, 4.0)), col, smoothstep(-0.05, 0.3, h));
        col += vec3(1.0,0.9,0.7) * pow(s, 80.0) * 1.4 + vec3(1.0,0.82,0.55) * pow(s, 10.0) * 0.25;
        // mây cao trôi chậm
        float c = fbm(vec2(atan(vDir.z, vDir.x)*3.0 + uTime*0.01, h*6.0));
        col = mix(col, vec3(0.97,0.97,0.96), smoothstep(0.55,0.85,c) * smoothstep(0.02,0.18,h) * smoothstep(0.55,0.15,h) * 0.75);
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
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    envTime.value = t;
    forestMood.value += (forestTarget() - forestMood.value) * Math.min(1, Math.min(0.1, dt) * 2.5);
    const fm = forestMood.value;
    if (sun.current) {
      sun.current.intensity = (2.3 + Math.sin(t * 0.13) * 0.25 + Math.sin(t * 0.41) * 0.1) * (1 - 0.4 * fm);
      // bóng đổ đi theo người chơi để bản đồ bóng nhỏ mà vẫn nét
      sun.current.position.set(player.pos.x + SUN_DIR.x * 30, player.pos.y + SUN_DIR.y * 30 + 8, player.pos.z + SUN_DIR.z * 30);
      sun.current.target.position.copy(player.pos);
      sun.current.target.updateMatrixWorld();
    }
    if (hemi.current) {
      hemi.current.intensity = (1.05 + Math.sin(t * 0.09) * 0.08) * (1 - 0.25 * fm);
      hemi.current.color.copy(HEMI_SKY).lerp(HEMI_FOREST, fm);
    }
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#cfe4ff', '#3e4f33', 1.05]} />
      <ambientLight color="#9db8c8" intensity={0.22} />
      <directionalLight
        ref={sun}
        color="#ffe3b8"
        intensity={2.4}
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
  const base = low ? 0.011 : 0.0075;
  useMemo(() => { scene.fog = new FogExp2(FOG_COLOR.clone(), base); }, [scene, base]);
  useFrame(() => {
    const f = scene.fog as FogExp2 | null;
    if (!f) return;
    f.color.copy(FOG_COLOR).lerp(FOG_FOREST, forestMood.value * 0.8);
    f.density = base * (1 + 1.2 * forestMood.value);
  });
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: envTime, uColor: { value: new Color('#eef4f3') } },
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

/** Kết cấu một đám mây mềm (vẽ bằng canvas, dùng chung). */
let cloudTex: CanvasTexture | null = null;
function cloudTexture() {
  if (cloudTex) return cloudTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const rand = rng(77);
  for (let i = 0; i < 14; i++) {
    const x = 30 + rand() * 68, y = 44 + rand() * 40, r = 16 + rand() * 26;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.55)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  cloudTex = new CanvasTexture(c);
  cloudTex.colorSpace = SRGBColorSpace;
  return cloudTex;
}

/** Mây mềm dạng tấm luôn quay về camera: biển mây dưới các đảo và vài dải mây giữa các cột đá. */
export function Clouds({ count }: { count: number }) {
  const group = useRef<Group>(null);
  const clouds = useMemo(() => {
    const rand = rng(31);
    return Array.from({ length: count }, () => {
      const high = rand() < 0.3;
      return { x: (rand() - 0.5) * 150, y: high ? 14 + rand() * 18 : -16 + rand() * 9, z: -20 + (rand() - 0.5) * 130, s: high ? 10 + rand() * 10 : 16 + rand() * 18, speed: 0.2 + rand() * 0.3 };
    });
  }, [count]);
  const mat = useMemo(() => new SpriteMaterial({ map: cloudTexture(), color: '#f4f7f6', transparent: true, depthWrite: false, opacity: 0.85, fog: false }), []);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.children.forEach((c, i) => {
      c.position.x += clouds[i].speed * Math.min(dt, 0.05);
      if (c.position.x > 80) c.position.x = -80;
    });
  });
  return (
    <group ref={group}>
      {clouds.map((c, i) => (
        <sprite key={i} position={[c.x, c.y, c.z]} scale={[c.s * 1.8, c.s * 0.7, 1]} material={mat} renderOrder={1} />
      ))}
    </group>
  );
}
