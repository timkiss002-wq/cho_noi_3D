import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial, type Points } from 'three';
import { WATERFALLS } from './layout';
import { dayU, envTime, NOISE_GLSL, rng } from './shared';

const fallMaterial = () => new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: 2,
  uniforms: { uTime: envTime, uDay: dayU },
  vertexShader: /* glsl */ `
    varying vec2 vUv; uniform float uTime;
    void main(){
      vUv = uv;
      vec3 p = position;
      // mép thác cong ra ở trên, rung nhẹ
      p.z += pow(1.0-uv.y, 0.0) * 0.0 + sin(uv.y*12.0 + uTime*3.0)*0.04;
      p.z += smoothstep(0.85, 1.0, uv.y) * 0.6;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vUv; uniform float uTime; uniform float uDay;
    ${NOISE_GLSL}
    void main(){
      vec2 p = vec2(vUv.x*6.0, vUv.y*3.0 + uTime*1.8);
      float streak = fbm(vec2(p.x*1.6, p.y*0.6));
      float fine = noise(vec2(vUv.x*40.0, vUv.y*8.0 + uTime*4.0));
      float a = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
      a *= smoothstep(0.0, 0.25, vUv.y); // tan vào mây/sương ở đáy
      vec3 col = mix(vec3(0.40,0.62,0.68), vec3(0.90,0.95,0.97), streak*0.75 + fine*0.3);
      float night = clamp((1.0 - uDay) / 0.78, 0.0, 1.0);
      vec3 glow = mix(vec3(0.1,0.9,1.0), vec3(0.55,0.35,1.0), vUv.x) * smoothstep(0.55, 0.85, fine * 0.6 + streak * 0.6) * (0.25 + night * 1.4);
      gl_FragColor = vec4(col * uDay + glow, a * (0.42 + streak*0.4));
      #include <colorspace_fragment>
    }`,
});

/** Bụi nước bốc lên ở chân và đỉnh thác. */
function Mist({ x, y, z, w, n = 60, size = 1 }: { x: number; y: number; z: number; w: number; n?: number; size?: number }) {
  const ref = useRef<Points>(null);
  const { geo, mat } = useMemo(() => {
    const rand = rng(Math.round(x * 13 + z));
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rand() - 0.5) * w * 1.6;
      pos[i * 3 + 1] = 0;
      pos[i * 3 + 2] = (rand() - 0.5) * 1.2;
      seed[i] = rand();
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      uniforms: { uTime: envTime, uSize: { value: size } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uSize; uniform float uTime; varying float vA;
        void main(){
          float t = fract(uTime*0.25 + aSeed);
          vec3 p = position + vec3(sin(aSeed*20.0+uTime)*0.3, t*2.2*uSize, t*0.8*uSize);
          vA = sin(t*3.14159) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p,1.0);
          gl_PointSize = uSize * (90.0 + aSeed*80.0) / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main(){ float d = length(gl_PointCoord-0.5); gl_FragColor = vec4(vec3(0.85,0.92,1.0), vA*smoothstep(0.5,0.0,d)); }`,
    });
    return { geo, mat };
  }, [x, z, w, n, size]);
  return <points ref={ref} geometry={geo} material={mat} position={[x, y, z]} frustumCulled={false} />;
}

export function Waterfall({ x, y, z, w, h, rot, small = false }: { x: number; y: number; z: number; w: number; h: number; rot: number; small?: boolean }) {
  const mat = useMemo(fallMaterial, []);
  return (
    <group position={[x, y, z]} rotation={[0, rot, 0]}>
      <mesh material={mat} position={[0, -h / 2, 0.05]}>
        <planeGeometry args={[w, h, 6, 24]} />
      </mesh>
      {!small && <Mist x={0} y={-0.4} z={0.5} w={w} />}
      <Mist x={0} y={small ? -h + 0.05 : -h * 0.85} z={0.4} w={w * 1.6} n={small ? 14 : 60} size={small ? 0.35 : 1} />
    </group>
  );
}

export function Waterfalls({ low }: { low: boolean }) {
  const list = low ? WATERFALLS.slice(0, 2) : WATERFALLS;
  useFrame(() => undefined);
  return <>{list.map((w, i) => <Waterfall key={i} {...w} />)}</>;
}
