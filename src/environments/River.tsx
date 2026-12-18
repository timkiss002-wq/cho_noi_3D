import { useMemo } from 'react';
import { ShaderMaterial, Color } from 'three';
import { RIVER, FOOTBRIDGE } from './layout';
import { dayU, envTime, NOISE_GLSL, flat, glowU, playerU } from './shared';

/** Nước sông động: gợn sóng, vệt bọt trôi theo dòng, sáng lên ở rìa (giả phản chiếu trời). */
export function makeWaterMaterial(flow: [number, number], deep = '#1f5a6e', shallow = '#5fb7c4') {
  return new ShaderMaterial({
    transparent: true,
    fog: false,
    uniforms: { uTime: envTime, uDay: dayU, uDeep: { value: new Color(deep) }, uShallow: { value: new Color(shallow) }, uFlow: { value: flow }, uGlow: glowU, uPlayer: playerU },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld;
      uniform float uTime;
      void main(){
        vUv = uv;
        vec3 p = position;
        vec4 w = modelMatrix * vec4(p,1.0);
        w.y += sin(w.x*1.7 + uTime*1.6)*0.015 + cos(w.z*2.1 + uTime*1.3)*0.012;
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWorld;
      uniform float uTime; uniform float uDay; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec2 uFlow; uniform float uGlow; uniform vec3 uPlayer;
      ${NOISE_GLSL}
      void main(){
        vec2 p = vWorld.xz * 0.9 - uFlow * uTime * 0.6;
        float n = fbm(p);
        float n2 = fbm(p*2.3 + 7.0 - uFlow*uTime*0.4);
        float edge = smoothstep(0.38, 0.5, abs(vUv.y-0.5));
        vec3 col = mix(uDeep, uShallow, n*0.7 + edge*0.5);
        float foam = smoothstep(0.62, 0.78, n2) * 0.55 + edge*0.25;
        col = mix(col, vec3(0.92,0.97,1.0), foam);
        // phản chiếu ánh hoàng hôn
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fres = pow(1.0 - max(viewDir.y, 0.0), 3.0);
        col = mix(col, vec3(1.0,0.72,0.55), fres*0.45);
        col *= uDay;
        // đêm: sinh vật phù du phát sáng trong dòng nước
        float night = clamp((1.0 - uDay) / 0.78, 0.0, 1.0);
        float plank = smoothstep(0.7, 0.92, fbm(vWorld.xz * 3.1 + uFlow * uTime * 0.9)) ;
        col += (vec3(0.1, 0.95, 1.0) * plank * 1.6 + vec3(0.05, 0.25, 0.4) * (1.0 - edge)) * (0.15 + night);
        // gợn sáng lan vòng quanh người chơi khi đứng sát/lội nước
        float pd = distance(vWorld.xz, uPlayer.xz);
        float rip = pow(0.5 + 0.5 * sin(pd * 9.0 - uTime * 4.5), 6.0) * exp(-pd * 0.9) * step(abs(vWorld.y - uPlayer.y), 1.6);
        col += vec3(0.25, 1.4, 1.8) * rip * (0.25 + uGlow * 0.8);
        gl_FragColor = vec4(col, 0.88);
        #include <colorspace_fragment>
      }`,
  });
}

export function River() {
  const mat = useMemo(() => makeWaterMaterial([1, 0]), []);
  const w = RIVER.maxX - RIVER.minX;
  const d = RIVER.maxZ - RIVER.minZ;
  return (
    <group>
      <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[(RIVER.minX + RIVER.maxX) / 2, RIVER.y, (RIVER.minZ + RIVER.maxZ) / 2]}>
        <planeGeometry args={[w, d, 40, 4]} />
      </mesh>
      {/* suối nguồn: hồ đá nhỏ */}
      <mesh position={[RIVER.minX - 0.4, 0.1, (RIVER.minZ + RIVER.maxZ) / 2]} material={flat('#7d7468')} castShadow>
        <cylinderGeometry args={[1.3, 1.4, 0.25, 9]} />
      </mesh>
      <mesh position={[RIVER.minX - 0.4, 0.24, (RIVER.minZ + RIVER.maxZ) / 2]} material={mat} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 16]} />
      </mesh>
      {/* cầu đá nhỏ qua sông */}
      <group position={[FOOTBRIDGE.x, 0, (FOOTBRIDGE.minZ + FOOTBRIDGE.maxZ) / 2]}>
        <mesh position={[0, 0.16, 0]} castShadow receiveShadow material={flat('#9d958a')}>
          <boxGeometry args={[FOOTBRIDGE.w, 0.12, FOOTBRIDGE.maxZ - FOOTBRIDGE.minZ]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            {[-1.2, 0, 1.2].map((z) => (
              <mesh key={z} position={[s * (FOOTBRIDGE.w / 2 - 0.08), 0.45, z]} castShadow material={flat('#8a8278')}>
                <boxGeometry args={[0.12, 0.5, 0.12]} />
              </mesh>
            ))}
            <mesh position={[s * (FOOTBRIDGE.w / 2 - 0.08), 0.68, 0]} material={flat('#8a8278')}>
              <boxGeometry args={[0.1, 0.08, FOOTBRIDGE.maxZ - FOOTBRIDGE.minZ]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}
