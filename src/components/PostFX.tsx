import { Bloom, EffectComposer, Vignette, SMAA, HueSaturation, BrightnessContrast } from '@react-three/postprocessing';

/**
 * Hậu kỳ: bloom mềm cho mọi thứ phát quang (ngưỡng vừa để cây/bào tử sáng lan), tăng nhẹ độ bão hòa cho
 * rừng tươi, viền tối mềm. Tắt ở chế độ đồ họa thấp.
 */
export function PostFX({ light = false }: { light?: boolean }) {
  if (light) return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.88} luminanceSmoothing={0.25} radius={0.6} />
      <HueSaturation saturation={0.1} />
    </EffectComposer>
  );
  return (
    <EffectComposer multisampling={0}>
      <SMAA />
      <Bloom mipmapBlur intensity={1.0} luminanceThreshold={0.86} luminanceSmoothing={0.28} radius={0.78} />
      <HueSaturation saturation={0.14} />
      <BrightnessContrast contrast={0.06} />
      <Vignette eskil={false} offset={0.22} darkness={0.6} />
    </EffectComposer>
  );
}
