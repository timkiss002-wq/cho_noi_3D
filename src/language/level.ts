import { hskLevel } from './hsk';

/**
 * Cấp tiếng Trung của người chơi (tách khỏi cấp nhân vật):
 * cấp L đạt khi đã biết ít nhất 60% số từ HSK 1…L có trong game.
 * "Biết" = từ đã có trong sổ từ (đã được giới thiệu, đã nói/nghe trong game).
 */
export const PASS = 0.6;

export interface LangLevel {
  /** 0 = đang học HSK 1 */
  level: number;
  /** Số từ đã biết / tổng số từ trong game theo từng cấp HSK 1–6 */
  per: { level: number; known: number; total: number }[];
}

export function curriculum(words: string[]): Map<number, string[]> {
  const m = new Map<number, string[]>();
  for (const w of new Set(words)) {
    const l = hskLevel(w);
    if (!l) continue;
    m.set(l, [...(m.get(l) ?? []), w]);
  }
  return m;
}

export function languageLevel(known: Record<string, unknown>, words: string[]): LangLevel {
  const cur = curriculum(words);
  const per = [1, 2, 3, 4, 5, 6].map((level) => {
    const list = cur.get(level) ?? [];
    return { level, known: list.filter((w) => w in known).length, total: list.length };
  });
  let level = 0;
  for (const p of per) {
    if (p.total === 0) break;
    if (p.known / p.total >= PASS) level = p.level; else break;
  }
  return { level, per };
}
