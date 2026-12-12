import type { Word } from '../language/vocab';

/** 词语PK: mỗi lượt đưa nghĩa tiếng Việt, người chơi nói từ tiếng Trung. */
export const PK_HP = 100;
export const PK_HIT = 25;

/** Chọn từ cho trận: ưu tiên từ đã biết (trong sổ), cấp ≤ maxHsk; thiếu thì bù từ chưa biết cùng cấp. */
export function pkWords(words: Word[], known: Record<string, unknown>, maxHsk: number, n: number, rand: () => number): Word[] {
  const pool = words.filter((w) => w.hsk && w.hsk <= maxHsk && w.vi);
  const shuffle = <T,>(a: T[]) => a.map((x) => [rand(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  // Bậc cao: ưu tiên từ cấp cao nhất trước
  const byLevel = (a: Word[]) => shuffle(a).sort((p, q) => (q.hsk! >= maxHsk - 1 ? 1 : 0) - (p.hsk! >= maxHsk - 1 ? 1 : 0));
  const knownW = byLevel(pool.filter((w) => w.zh in known));
  const rest = byLevel(pool.filter((w) => !(w.zh in known)));
  return [...knownW, ...rest].slice(0, n);
}

export interface PkState { me: number; foe: number; combo: number }
/** Kết quả một lượt: đúng thì đối thủ mất máu (chuỗi đúng đánh mạnh hơn), sai thì mình mất máu. */
export function pkTurn(s: PkState, ok: boolean): PkState {
  if (ok) return { me: s.me, foe: Math.max(0, s.foe - PK_HIT - (s.combo >= 2 ? 10 : 0)), combo: s.combo + 1 };
  return { me: Math.max(0, s.me - PK_HIT), foe: s.foe, combo: 0 };
}
export const pkOver = (s: PkState): 'win' | 'lose' | null => (s.foe <= 0 ? 'win' : s.me <= 0 ? 'lose' : null);
