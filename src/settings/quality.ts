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
  /** Hệ phát quang: khóm dương xỉ cuộn, hoa chén, thảm rêu sáng, bào tử bay, dây leo (sợi/m mép đảo), dấu chân sáng */
  fronds: number;
  bells: number;
  moss: number;
  spores: number;
  vines: number;
  steps: boolean;
  /** Rèm sợi sáng mỗi cây cổ thụ, cá đuối trời, bướm đêm, cột sáng xuyên rừng, bóng chiếm chỗ (AO) */
  veils: number;
  rays: number;
  moths: number;
  shafts: number;
  ao: boolean;
  /** Đảo đá bay quanh quần đảo, đá vụn trôi, biển mây */
  islets: number;
  driftRocks: number;
  /** Khóm lá quạt, đuốc xoắn (rụt khi lại gần) */
  fans: number;
  coils: number;
  /** Số sợi sáng của cây cổ thụ Hồn Sương (0 = không vẽ) */
  motherStrands: number;
  jellies: number;
  wake: number;
}

export const QUALITY: Record<Quality, QualityPreset> = {
  high: { shadows: true, shadowMap: 1024, dpr: [1, 1.5], postfx: 'full', antialias: false, lite: false, grass: 4160, glowPlants: 224, lanterns: 36, fireflies: 220, sparkles: 120, clouds: 40, bushes: 240, rocks: 135, ferns: 196, mushrooms: 117, rain: 1400, lights: 4, birds: 36, fronds: 420, bells: 260, moss: 220, spores: 200, vines: 0.55, steps: true, veils: 170, rays: 7, moths: 160, shafts: 14, ao: true, islets: 18, driftRocks: 40, fans: 320, coils: 110, motherStrands: 260, jellies: 34, wake: 90 },
  medium: { shadows: true, shadowMap: 512, dpr: 1, postfx: 'light', antialias: false, lite: false, grass: 2400, glowPlants: 140, lanterns: 24, fireflies: 130, sparkles: 0, clouds: 28, bushes: 165, rocks: 90, ferns: 140, mushrooms: 78, rain: 900, lights: 3, birds: 24, fronds: 260, bells: 160, moss: 140, spores: 120, vines: 0.35, steps: true, veils: 100, rays: 5, moths: 90, shafts: 8, ao: false, islets: 12, driftRocks: 24, fans: 200, coils: 70, motherStrands: 170, jellies: 20, wake: 60 },
  low: { shadows: false, shadowMap: 512, dpr: 1, postfx: 'none', antialias: true, lite: true, grass: 1120, glowPlants: 84, lanterns: 14, fireflies: 70, sparkles: 0, clouds: 16, bushes: 90, rocks: 52, ferns: 70, mushrooms: 39, rain: 400, lights: 2, birds: 12, fronds: 120, bells: 70, moss: 60, spores: 50, vines: 0.15, steps: false, veils: 40, rays: 3, moths: 30, shafts: 0, ao: false, islets: 7, driftRocks: 10, fans: 80, coils: 30, motherStrands: 90, jellies: 8, wake: 30 },
};

export const QUALITY_LABEL: Record<Quality, string> = {
  high: 'Cao (bloom, bóng đổ, nhiều hạt)',
  medium: 'Trung bình (bóng nhẹ, bloom nhẹ)',
  low: 'Thấp (cho máy yếu)',
};

export const presetOf = (q: string | undefined): QualityPreset => QUALITY[(q as Quality) in QUALITY ? (q as Quality) : 'high'];
