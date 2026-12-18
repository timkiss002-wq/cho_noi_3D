import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, CanvasTexture, Color, FogExp2, SRGBColorSpace, ShaderMaterial, SpriteMaterial, Vector3, type AmbientLight, type DirectionalLight, type Group, type HemisphereLight, type Mesh, type PointLight } from 'three';
import { dayU, envTime, forestMood, glowU, NOISE_GLSL, playerU, rng, sky, wind } from './shared';
import { clock } from '../combat/runtime';
import { worldHour } from '../npc/schedule';
import { dayLight, weatherAt } from '../world/dayCycle';
import { ISLANDS } from './layout';
import { player } from '../characters/playerState';

export const SUN_DIR = new Vector3(0.7, 0.42, 0.45).normalize();
const FOG_COLOR = new Color('#9fc8cf');
const FOG_FOREST = new Color('#3d6f8c');
const MIST_DAY = new Color('#eef4f3');
const CLOUD_DUSK = new Color('#ffb48a');
const CLOUD_NIGHT = new Color('#2a2c5c');
const FOG_DUSK = new Color('#c99aa6');
const FOG_NIGHT = new Color('#101838');
const FOG_RAIN = new Color('#8d9ba3');
const HEMI_NIGHT = new Color('#4b4fb4');
const SUN_DAY = new Color('#fff0d6');
const SUN_DUSK = new Color('#ff9a55');
const MOON = new Color('#a7b0ff');
const RIM_DAY = new Color('#bfe0ff');
const HEMI_SKY = new Color('#cfe4ff');
const HEMI_FOREST = new Color('#86b4ff');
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
    uniforms: { uSun: { value: sky.sunDir }, uTime: envTime, uDay: { value: 1 }, uDusk: { value: 0 }, uCloud: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform vec3 uSun; uniform float uTime; uniform float uDay; uniform float uDusk; uniform float uCloud;
      ${NOISE_GLSL}
      void main(){
        float h = vDir.y;
        vec3 zenith = vec3(0.16,0.40,0.74);
        vec3 mid = vec3(0.47,0.76,0.87);
        vec3 horizon = vec3(0.96,0.90,0.76);
        float s = max(dot(vDir, uSun), 0.0);
        vec3 col = mix(mid, zenith, smoothstep(0.08, 0.7, h));
        // chân trời mờ sương xanh ngọc, ấm dần về phía mặt trời
        col = mix(mix(vec3(0.66,0.79,0.82), horizon, pow(s, 4.0)), col, smoothstep(-0.05, 0.3, h));
        // hoàng hôn: chân trời cam hồng, đỉnh tím
        // ba tầng: vàng mật sát chân trời → san hô hồng → tím oải hương → chàm ở đỉnh; phía mặt trời rực hơn
        vec3 duskCol = mix(vec3(1.0,0.70,0.40), vec3(0.98,0.46,0.50), smoothstep(-0.02, 0.12, h));
        duskCol = mix(duskCol, vec3(0.56,0.36,0.74), smoothstep(0.08, 0.34, h));
        duskCol = mix(duskCol, vec3(0.20,0.20,0.48), smoothstep(0.3, 0.85, h));
        duskCol = mix(duskCol * (0.8 + 0.2 * s), vec3(1.0,0.80,0.52), pow(s, 6.0) * smoothstep(0.45, 0.0, h));
        // tia sáng chiều toả từ mặt trời (mờ)
        vec3 sunFlat = normalize(vec3(uSun.x, 0.0, uSun.z) + 1e-4);
        float sAz = atan(dot(cross(sunFlat, vec3(0.0,1.0,0.0)), vDir), dot(sunFlat, vDir));
        float rays = pow(0.5 + 0.5 * sin(sAz * 26.0 + fbm(vec2(sAz * 4.0, 1.0)) * 4.0), 6.0) * pow(s, 2.0) * smoothstep(0.5, 0.05, h);
        duskCol += vec3(1.0,0.75,0.55) * rays * 0.18;
        col = mix(col, duskCol, uDusk * 0.82);
        // đêm: xanh thẫm, có sao và trăng (đối diện mặt trời)
        vec3 nightCol = mix(vec3(0.07,0.07,0.21), vec3(0.012,0.018,0.07), smoothstep(0.0, 0.6, h));
        vec2 sg = floor(vDir.xz / max(h, 0.05) * 90.0);
        float star = step(0.9955, hash(sg)) * smoothstep(0.05, 0.3, h);
        vec3 starCol = mix(vec3(0.75,0.85,1.0), mix(vec3(0.6,1.0,0.95), vec3(1.0,0.7,0.95), hash(sg + 3.1)), hash(sg + 7.7) * 0.8);
        float m = max(dot(vDir, -uSun), 0.0);
        // dải tinh vân chéo trời (tím + lam ngọc)
        float nd = dot(vDir, normalize(vec3(0.35, 0.55, -0.75)));
        float neb = exp(-nd * nd * 28.0) * smoothstep(0.0, 0.25, h);
        float nn = fbm(vDir.xz * 5.0 / max(h + 0.4, 0.2) + 3.0);
        nightCol += neb * (mix(vec3(0.22,0.10,0.42), vec3(0.05,0.32,0.40), nn) * (0.55 + nn) + vec3(0.6,0.7,1.0) * step(0.985, hash(sg * 1.7)) * 0.6);
        // cực quang: những dải rèm lam ngọc - tím lượn chậm ở phía bắc trời
        float az = atan(vDir.z, vDir.x);
        float warp = fbm(vec2(az * 1.6 + uTime * 0.015, uTime * 0.02));
        float rib = pow(0.5 + 0.5 * sin(az * 7.0 + warp * 6.0 + uTime * 0.04), 3.0);
        float curtain = smoothstep(0.12, 0.3, h) * smoothstep(0.75, 0.35, h + warp * 0.2) * smoothstep(0.1, -0.6, vDir.z);
        float streak = 0.55 + 0.45 * fbm(vec2(az * 22.0, h * 2.0 - uTime * 0.05));
        vec3 aur = mix(vec3(0.1,0.95,0.75), vec3(0.6,0.3,1.0), smoothstep(0.2, 0.6, h + warp * 0.15));
        nightCol += aur * rib * curtain * streak * 0.55;
        nightCol += starCol * star * (0.6 + 0.4 * sin(uTime * 2.0 + vDir.x * 50.0)) + vec3(0.85,0.88,1.0) * (pow(m, 900.0) * 2.0 + pow(m, 30.0) * 0.14);
        col = mix(nightCol, col, uDay);
        col += vec3(1.0,0.9,0.7) * (pow(s, 80.0) * 1.4 + pow(s, 10.0) * 0.25) * uDay;
        // mây cao trôi chậm; trời âm u thì mây phủ xám
        float c = fbm(vec2(atan(vDir.z, vDir.x)*3.0 + uTime*0.01, h*6.0));
        vec3 cloudCol = mix(vec3(0.12,0.14,0.2), vec3(0.97,0.97,0.96), uDay) * mix(1.0, 0.72, uCloud);
        // hoàng hôn/bình minh: mây phía mặt trời viền vàng hồng, phía đối diện tím nhạt
        cloudCol = mix(cloudCol, mix(vec3(0.62,0.48,0.78), vec3(1.0,0.62,0.48), pow(s, 1.5)), uDusk * 0.8 * (1.0 - uCloud * 0.6));
        col = mix(col, cloudCol, clamp(smoothstep(0.55 - uCloud * 0.4, 0.85, c) * smoothstep(0.02,0.18,h) * smoothstep(0.55 + uCloud * 0.4, 0.15,h) * 0.75 + uCloud * 0.45, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  }), []);
  const ref = useRef<Mesh>(null);
  useFrame(({ camera }) => {
    ref.current?.position.copy(camera.position);
    mat.uniforms.uDay.value = sky.day;
    mat.uniforms.uDusk.value = sky.dusk;
    mat.uniforms.uCloud.value = sky.cloud;
  });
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
  const amb = useRef<AmbientLight>(null);
  const rim = useRef<DirectionalLight>(null);
  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    envTime.value = t;
    forestMood.value += (forestTarget() - forestMood.value) * Math.min(1, Math.min(0.1, dt) * 2.5);
    const fm = forestMood.value;
    // Ngày đêm + thời tiết theo giờ game
    const h = worldHour(clock.now);
    const dl = dayLight(h);
    const w = weatherAt(clock.now);
    const k = Math.min(1, Math.min(0.1, dt) * 1.5);
    sky.day += (dl.day - sky.day) * Math.min(1, k * 4);
    sky.dusk += (dl.dusk * dl.day - sky.dusk) * Math.min(1, k * 4);
    sky.rain += (w.rain - sky.rain) * k;
    sky.cloud += (w.cloud - sky.cloud) * k;
    dayU.value = 0.22 + 0.78 * sky.day;
    glowU.value = Math.min(1.35, 0.32 + 0.78 * (1 - sky.day) + 0.3 * fm + 0.15 * sky.cloud + 0.12 * sky.dusk);
    playerU.value.copy(player.pos);
    // gió: giật nhẹ theo thời gian, mạnh lên khi mưa
    wind.value = 0.8 + 0.35 * Math.sin(t * 0.21) * Math.sin(t * 0.53 + 1) + 1.1 * sky.rain;
    const az = ((h - 6) / 12) * Math.PI;
    const e = Math.max(Math.abs(dl.elev), 0.12);
    sky.sunDir.set(Math.cos(az) * 0.8 + 0.2, dl.elev, 0.45 + Math.sin(az) * 0.2).normalize();
    const lightDir = dl.elev > 0 ? sky.sunDir : sky.sunDir.clone().negate();
    const overcast = 1 - 0.55 * sky.cloud;
    if (sun.current) {
      const dayI = (2.3 + Math.sin(t * 0.13) * 0.25 + Math.sin(t * 0.41) * 0.1) * overcast;
      sun.current.intensity = (dayI * sky.day + 0.45 * (1 - sky.day)) * (1 - 0.4 * fm);
      sun.current.color.copy(SUN_DAY).lerp(SUN_DUSK, sky.dusk).lerp(MOON, 1 - sky.day);
      // bóng đổ đi theo người chơi để bản đồ bóng nhỏ mà vẫn nét
      sun.current.position.set(player.pos.x + lightDir.x * 30, player.pos.y + Math.max(lightDir.y, e) * 30 + 8, player.pos.z + lightDir.z * 30);
      sun.current.target.position.copy(player.pos);
      sun.current.target.updateMatrixWorld();
    }
    if (hemi.current) {
      hemi.current.intensity = (1.05 + Math.sin(t * 0.09) * 0.08) * (1 - 0.25 * fm) * (0.3 + 0.7 * sky.day) * (1 - 0.2 * sky.cloud);
      hemi.current.color.copy(HEMI_SKY).lerp(HEMI_FOREST, fm).lerp(HEMI_NIGHT, 1 - sky.day);
    }
    if (amb.current) amb.current.intensity = 0.22 * (0.5 + 0.5 * sky.day);
    // Đèn viền (ngược hướng mặt trời, màu trời): tách nhân vật/chim khỏi nền, nhất là lúc hoàng hôn
    if (rim.current) {
      rim.current.position.set(player.pos.x - lightDir.x * 20, player.pos.y + 12, player.pos.z - lightDir.z * 20);
      rim.current.target.position.copy(player.pos);
      rim.current.target.updateMatrixWorld();
      rim.current.intensity = (0.55 + 0.5 * sky.dusk) * (0.35 + 0.65 * sky.day) * (1 - 0.4 * sky.cloud);
      rim.current.color.copy(RIM_DAY).lerp(SUN_DUSK, sky.dusk * 0.7).lerp(MOON, 1 - sky.day);
    }
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#cfe4ff', '#3e4f33', 1.05]} />
      <ambientLight ref={amb} color="#9db8c8" intensity={0.22} />
      <directionalLight ref={rim} color="#bfe0ff" intensity={0.55} />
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
    </>
  );
}

/** Sương: fog mũ toàn cảnh (phối cảnh khí quyển) + các tấm sương trôi giữa các đảo. */
export function AtmosphericFog({ low }: { low: boolean }) {
  const { scene } = useThree();
  const base = low ? 0.011 : 0.0075;
  useMemo(() => { scene.fog = new FogExp2(FOG_COLOR.clone(), base); }, [scene, base]);
  useFrame(() => {
    const f = scene.fog as FogExp2 | null;
    if (!f) return;
    f.color.copy(FOG_COLOR).lerp(FOG_DUSK, sky.dusk * 0.6).lerp(FOG_RAIN, sky.cloud * 0.6).lerp(FOG_FOREST, forestMood.value * 0.8 * sky.day).lerp(FOG_NIGHT, 1 - sky.day);
    // bay cao thì sương loãng đi để nhìn thấy cả quần đảo
    const high = Math.max(0, Math.min(1, (player.pos.y - 4) / 18));
    f.density = base * (1 + 1.2 * forestMood.value + 0.9 * sky.cloud + 0.4 * (1 - sky.day)) * (1 - 0.45 * high);
    mat.uniforms.uColor.value.copy(MIST_DAY).lerp(FOG_NIGHT, (1 - sky.day) * 0.85).lerp(FOG_DUSK, sky.dusk * 0.4);
  });
  const mat = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: envTime, uColor: { value: MIST_DAY.clone() } },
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
          <planeGeometry args={[280, 280]} />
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
    mat.color.setRGB(0.96, 0.97, 0.97).lerp(CLOUD_DUSK, sky.dusk * 0.5).lerp(CLOUD_NIGHT, 1 - sky.day).multiplyScalar(1 - 0.3 * sky.cloud);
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
