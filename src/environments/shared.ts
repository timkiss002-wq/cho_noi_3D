import { MeshStandardMaterial, Color, Vector3 } from 'three';

/** Một đồng hồ chung cho mọi shader môi trường: cập nhật 1 lần mỗi khung hình (EnvironmentClock). */
export const envTime = { value: 0 };
/** Hướng gió (xz) và cường độ, dùng cho cỏ, cây, đèn lồng. */
export const wind = { value: 1 };
/** 0 = ngoài rừng, 1 = giữa rừng phát sáng (E/F): ánh sáng lạnh hơn, tối hơn, sương xanh. */
/** Uniform dùng chung cho shader tự vẽ (cỏ, nước, thác): 0 = đêm, 1 = ngày. */
export const dayU = { value: 1 };
export const forestMood = { value: 0 };
/**
 * Độ phát quang của sinh vật/thực vật (0.35 ban ngày → ~1.3 đêm sâu trong rừng).
 * Mọi shader phát sáng sinh học đọc chung uniform này để cả thế giới "thức dậy" khi trời tối.
 */
export const glowU = { value: 0.5 };
/** Vị trí người chơi cho shader (cây cỏ sáng lên khi đi ngang qua). */
export const playerU = { value: new Vector3() };
/** Trạng thái trời hiện tại (Stage 4), cập nhật mỗi khung hình ở EnvironmentLighting. */
export const sky = { day: 1, dusk: 0, rain: 0, cloud: 0, sunDir: new Vector3(0.7, 0.42, 0.45).normalize() };

export const NOISE_GLSL = /* glsl */ `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
`;

const cache = new Map<string, MeshStandardMaterial>();
/** Vật liệu low-poly dùng chung (giảm số vật liệu, giảm đổi trạng thái khi vẽ). */
export function flat(color: string, opts: { emissive?: string; emissiveIntensity?: number; roughness?: number; metalness?: number } = {}) {
  const key = color + JSON.stringify(opts);
  let m = cache.get(key);
  if (!m) {
    m = new MeshStandardMaterial({
      color: new Color(color), flatShading: true, roughness: opts.roughness ?? 0.9, metalness: opts.metalness ?? 0,
      emissive: new Color(opts.emissive ?? '#000000'), emissiveIntensity: opts.emissiveIntensity ?? 1,
    });
    cache.set(key, m);
  }
  return m;
}

/** Bộ sinh số giả ngẫu nhiên có hạt giống: cảnh giống nhau mỗi lần tải. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
