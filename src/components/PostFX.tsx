import { Bloom, EffectComposer, Vignette, SMAA } from '@react-three/postprocessing';

/** Hậu kỳ nhẹ: bloom cho vật phát sáng (ngưỡng cao để không chói), viền tối nhẹ. Tắt ở chế độ đồ họa thấp. */
export function PostFX({ light = false }: { light?: boolean }) {
  if (light) return (
    <EffectComposer multisampling={0}>
      <Bloom intensity={0.5} luminanceThreshold={0.9} luminanceSmoothing={0.2} />
    </EffectComposer>
  );
  return (
    <EffectComposer multisampling={0}>
      <SMAA />
      <Bloom mipmapBlur intensity={0.75} luminanceThreshold={0.85} luminanceSmoothing={0.2} radius={0.7} />
      <Vignette eskil={false} offset={0.25} darkness={0.55} />
    </EffectComposer>
  );
}
