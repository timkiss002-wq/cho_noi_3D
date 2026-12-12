/** Điểm kinh nghiệm cần để đạt mỗi cấp (cấp 1 bắt đầu ở 0). */
export const LEVEL_XP = [0, 50, 130, 250, 400];

export function levelFromXp(xp: number): number {
  let lv = 1;
  for (let i = 1; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) lv = i + 1;
  return lv;
}

/** Tiến độ trong cấp hiện tại, 0..1 (cấp cao nhất luôn 1). */
export function levelProgress(xp: number): number {
  const lv = levelFromXp(xp);
  if (lv >= LEVEL_XP.length) return 1;
  const a = LEVEL_XP[lv - 1];
  const b = LEVEL_XP[lv];
  return (xp - a) / (b - a);
}
