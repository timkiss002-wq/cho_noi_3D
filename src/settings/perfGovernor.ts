import type { Quality } from './quality';

/**
 * Bộ tự chỉnh hiệu năng (thuần logic, dễ kiểm thử). Mỗi cửa sổ ~2 giây nhận FPS trung bình rồi quyết định:
 *  1. FPS thấp → hạ độ phân giải render (dpr) từng nấc, rồi thu tầm vẽ cây cỏ (cullScale).
 *  2. Đã hạ hết mà vẫn dưới ngưỡng tệ hai lần liền → đề nghị hạ mức đồ họa (Cao → Trung bình → Thấp).
 *  3. FPS dư dả hai lần liền → nâng dần trở lại (không tự nâng mức đồ họa).
 */
export interface GovState {
  dpr: number;
  cull: number;
  bad: number;
  good: number;
}

export interface GovLimits { maxDpr: number; minDpr: number; minCull: number }

export const TARGET_FPS = 50;
export const GOOD_FPS = 57;
export const AWFUL_FPS = 32;

export function limitsFor(maxDpr: number): GovLimits {
  return { maxDpr, minDpr: Math.min(maxDpr, 0.7), minCull: 0.6 };
}

export function initialGov(maxDpr: number, devicePixelRatio: number): GovState {
  return { dpr: Math.min(maxDpr, Math.max(0.7, devicePixelRatio)), cull: 1, bad: 0, good: 0 };
}

export type GovAction = { kind: 'none' } | { kind: 'apply' } | { kind: 'downgrade' };

export function stepGov(s: GovState, fps: number, lim: GovLimits): GovAction {
  if (fps < TARGET_FPS) {
    s.good = 0;
    // càng tụt sâu càng hạ mạnh tay
    const k = fps < AWFUL_FPS ? 2 : 1;
    if (s.dpr > lim.minDpr + 1e-3) {
      s.dpr = Math.max(lim.minDpr, +(s.dpr - 0.15 * k).toFixed(2));
      return { kind: 'apply' };
    }
    if (s.cull > lim.minCull + 1e-3) {
      s.cull = Math.max(lim.minCull, +(s.cull - 0.15 * k).toFixed(2));
      return { kind: 'apply' };
    }
    if (fps < AWFUL_FPS) {
      s.bad++;
      if (s.bad >= 2) { s.bad = 0; return { kind: 'downgrade' }; }
    }
    return { kind: 'none' };
  }
  s.bad = 0;
  if (fps >= GOOD_FPS) {
    s.good++;
    if (s.good >= 2) {
      s.good = 0;
      if (s.cull < 1 - 1e-3) { s.cull = Math.min(1, +(s.cull + 0.1).toFixed(2)); return { kind: 'apply' }; }
      if (s.dpr < lim.maxDpr - 1e-3) { s.dpr = Math.min(lim.maxDpr, +(s.dpr + 0.1).toFixed(2)); return { kind: 'apply' }; }
    }
  } else s.good = 0;
  return { kind: 'none' };
}

export const lowerQuality = (q: Quality): Quality | null => (q === 'high' ? 'medium' : q === 'medium' ? 'low' : null);

/** Số liệu cho bảng FPS. */
export const perfStats = { fps: 0, ms: 0, calls: 0, tris: 0, dpr: 1, cull: 1, gpu: '' };
