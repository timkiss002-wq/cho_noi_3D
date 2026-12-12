/** Chọn biển đáng đọc nhất: trong tầm, nằm trước camera; ưu tiên gần và ngay giữa tầm nhìn. */
export interface Candidate { zh: string; x: number; y: number; z: number }

export function pickSign(
  cands: Candidate[],
  player: { x: number; y: number; z: number },
  camPos: { x: number; y: number; z: number },
  camDir: { x: number; y: number; z: number },
  maxDist = 6,
): string | null {
  let best: string | null = null;
  let bestScore = -Infinity;
  for (const c of cands) {
    const dp = Math.hypot(c.x - player.x, c.z - player.z);
    if (dp > maxDist) continue;
    const vx = c.x - camPos.x, vy = c.y - camPos.y, vz = c.z - camPos.z;
    const len = Math.hypot(vx, vy, vz) || 1;
    const facing = (vx * camDir.x + vy * camDir.y + vz * camDir.z) / len;
    if (facing < 0.75) continue; // ngoài tầm nhìn (~41°)
    const score = facing * 2 - dp / maxDist;
    if (score > bestScore) { bestScore = score; best = c.zh; }
  }
  return best;
}
