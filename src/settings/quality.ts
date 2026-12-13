/** Ba mức đồ họa. Trung bình: có bóng đổ nhỏ và bloom nhẹ, ít hạt hơn, độ phân giải 1×. */
export type Quality = 'high' | 'medium' | 'low';

export interface QualityPreset {
  shadows: boolean;
  shadowMap: number;
  dpr: number | [number, number];
  postfx: 'full' | 'light' | 'none';
  antialias: boolean;
  /** Thác nước, cây lớn, sương mù bản nhẹ */
  lite: boolean;
  grass: number;
  glowPlants: number;
  lanterns: number;
  fireflies: number;
  sparkles: number;
  clouds: number;
  bushes: number;
  rocks: number;
  /** Rừng phát sáng: dương xỉ, nấm tím trang trí */
  ferns: number;
  mushrooms: number;
  /** Số vệt mưa */
  rain: number;
  /** Số đèn điểm trong bể đèn */
  lights: number;
  /** Chim bay quanh đảo */
  birds: number;
}

export const QUALITY: Record<Quality, QualityPreset> = {
  high: { shadows: true, shadowMap: 1024, dpr: [1, 1.5], postfx: 'full', antialias: false, lite: false, grass: 4160, glowPlants: 224, lanterns: 36, fireflies: 220, sparkles: 120, clouds: 40, bushes: 240, rocks: 135, ferns: 196, mushrooms: 117, rain: 1400, lights: 4, birds: 36 },
  medium: { shadows: true, shadowMap: 512, dpr: 1, postfx: 'light', antialias: false, lite: false, grass: 2400, glowPlants: 140, lanterns: 24, fireflies: 130, sparkles: 0, clouds: 28, bushes: 165, rocks: 90, ferns: 140, mushrooms: 78, rain: 900, lights: 3, birds: 24 },
  low: { shadows: false, shadowMap: 512, dpr: 1, postfx: 'none', antialias: true, lite: true, grass: 1120, glowPlants: 84, lanterns: 14, fireflies: 70, sparkles: 0, clouds: 16, bushes: 90, rocks: 52, ferns: 70, mushrooms: 39, rain: 400, lights: 2, birds: 12 },
};

export const QUALITY_LABEL: Record<Quality, string> = {
  high: 'Cao (bloom, bóng đổ, nhiều hạt)',
  medium: 'Trung bình (bóng nhẹ, bloom nhẹ)',
  low: 'Thấp (cho máy yếu)',
};

export const presetOf = (q: string | undefined): QualityPreset => QUALITY[(q as Quality) in QUALITY ? (q as Quality) : 'high'];
