import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, ShaderMaterial, type LineSegments } from 'three';
import { envTime, rng, sky } from './shared';

/**
 * Mưa (Stage 4): các vệt nước rơi trong một hộp 40 m bám theo camera; chuyển động hoàn toàn trong shader,
 * độ đậm theo sky.rain (0 khi không mưa thì không vẽ).
 */
export function Rain({ count }: { count: number }) {
  const ref = useRef<LineSegments>(null);
  const { geo, mat } = useMemo(() => {
    const rand = rng(404);
    const pos = new Float32Array(count * 6);
    const seed = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * 40;
      const z = (rand() - 0.5) * 40;
      const s = rand();
      pos.set([x, 0, z, x, 1, z], i * 6);
      seed[i * 2] = s;
      seed[i * 2 + 1] = s;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new BufferAttribute(seed, 1));
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: envTime, uRain: { value: 0 }, uDay: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime; varying float vT;
        void main(){
          float fall = fract(aSeed * 7.31 - uTime * (0.9 + aSeed * 0.3));
          vec3 p = vec3(position.x - position.y * 0.18, fall * 26.0 - 10.0 + position.y * 0.7, position.z);
          vT = position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uRain; uniform float uDay; varying float vT;
        void main(){ gl_FragColor = vec4(mix(vec3(0.35,0.42,0.55), vec3(0.78,0.84,0.9), uDay), uRain * 0.42 * (0.3 + vT)); }`,
    });
    return { geo, mat };
  }, [count]);
  useFrame(({ camera }) => {
    const r = ref.current;
    if (!r) return;
    r.visible = sky.rain > 0.02;
    if (!r.visible) return;
    r.position.set(camera.position.x, camera.position.y, camera.position.z);
    mat.uniforms.uRain.value = sky.rain;
    mat.uniforms.uDay.value = sky.day;
  });
  return <lineSegments ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}
