import { matchBest, type ItemDef } from '../nlu/matcher';
import { matchGather, type GatherDef } from '../nlu/gather';

/** Lệnh giọng nói ngoài hội thoại (giữ T): hái cây, ăn, hỏi nghĩa biển hiệu. */
export type VoiceAction =
  | { kind: 'pick'; id: string }
  /** Nói thiếu tên (草药 thay vì 黄色的草药) */
  | { kind: 'partial'; id: string }
  /** Nói tên cây khác với cây trước mặt */
  | { kind: 'wrong'; said: string; here: string }
  | { kind: 'eat'; itemId: string | null }
  | { kind: 'meaning'; itemId: string | null }
  | { kind: 'help' };

export interface VoiceCtx { spotId: string | null; sign: string | null }

export function decideVoice(alts: string[], ctx: VoiceCtx, items: ItemDef[], gathers: GatherDef[]): { heard: string; action: VoiceAction } {
  const r = matchBest(alts, items);
  const heard = r.heard;
  const intent = r.intent;
  if (intent.type === 'eat') return { heard, action: { kind: 'eat', itemId: intent.itemId } };
  if (intent.type === 'ask_meaning') return { heard, action: { kind: 'meaning', itemId: intent.itemId } };
  if (ctx.spotId) {
    // Thử mọi phương án máy nghe được: ưu tiên phương án nói đúng cây trước mặt.
    let fallback: { heard: string; action: VoiceAction } | null = null;
    for (const a of alts) {
      const m = matchGather(a, gathers);
      if (!m) continue;
      if (m.id === ctx.spotId && !m.partial) return { heard: a, action: { kind: 'pick', id: m.id } };
      if (m.id === ctx.spotId) fallback ??= { heard: a, action: { kind: 'partial', id: m.id } };
      else fallback ??= { heard: a, action: { kind: 'wrong', said: m.id, here: ctx.spotId } };
    }
    if (fallback) return fallback;
  }
  return { heard, action: { kind: 'help' } };
}
