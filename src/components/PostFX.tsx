import { Bloom, EffectComposer, Vignette, SMAA, HueSaturation, BrightnessContrast, N8AO } from '@react-three/postprocessing';

/**
 * Hậu kỳ: bloom mềm cho mọi thứ phát quang (ngưỡng vừa để cây/bào tử sáng lan), tăng nhẹ độ bão hòa cho
 * rừng tươi, viền tối mềm. Tắt ở chế độ đồ họa thấp.
 */
export function PostFX({ light = false, ao = false }: { light?: boolean; ao?: boolean }) {
  if (light) return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={0.7} luminanceThreshold={0.88} luminanceSmoothing={0.25} radius={0.6} />
      <HueSaturation saturation={0.1} />
    </EffectComposer>
  );
  // bóng chiếm chỗ (AO): góc khuất, chân tường, gốc cây tối lại cho khối có chiều sâu (chỉ mức Cao)
  if (ao) return (
    <EffectComposer multisampling={0}>
      <N8AO halfRes aoRadius={1.6} distanceFalloff={1.2} intensity={2.2} color="#0b1030" quality="medium" />
      <SMAA />
      <Bloom mipmapBlur intensity={1.0} luminanceThreshold={0.86} luminanceSmoothing={0.28} radius={0.78} />
      <HueSaturation saturation={0.14} />
      <BrightnessContrast contrast={0.06} />
      <Vignette eskil={false} offset={0.22} darkness={0.6} />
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
