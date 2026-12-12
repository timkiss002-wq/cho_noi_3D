import { tokenize, syllables, syllableSimilarity } from './pinyin';

export interface GatherDef {
  id: string; hanzi: string; pinyin: string; vi: string; measure: string;
  accept: string[]; partial?: string[]; model: string; price: number; spots: [number, number][];
}

export interface GatherMatch { id: string; partial: boolean }

function contains(hay: string[], needle: string[]): boolean {
  for (let i = 0; i + needle.length <= hay.length; i++) {
    if (needle.every((s, k) => syllableSimilarity(hay[i + k], s) >= 0.8)) return true;
  }
  return false;
}

/**
 * Người chơi nói tên cây để hái. Chọn cụm dài nhất khớp (黄色的草药 thắng 草).
 * Nói thiếu (chỉ 草药) thì trả partial = true để game nhắc nói đủ.
 */
export function matchGather(text: string, defs: GatherDef[]): GatherMatch | null {
  const hay = tokenize(text).map((t) => t.py).filter(Boolean);
  let best: { id: string; len: number; partial: boolean } | null = null;
  for (const d of defs) {
    for (const [list, partial] of [[d.accept, false], [d.partial ?? [], true]] as const) {
      for (const phrase of list) {
        const syl = syllables(phrase);
        if (!contains(hay, syl)) continue;
        const better = !best || syl.length > best.len || (syl.length === best.len && best.partial && !partial);
        if (better) best = { id: d.id, len: syl.length, partial };
      }
    }
  }
  return best ? { id: best.id, partial: best.partial } : null;
}
