import type { Intent } from '../nlu/matcher';
import type { Reply } from '../game/stall';

export interface Line { zh: string; vi: string }

/** Lời thoại dân làng lấy từ dữ liệu (npcs.json), chọn theo ý định; không đổi tiền hay đồ. */
export function villagerReply(lines: Record<string, Line> | undefined, intent: Intent): Reply {
  const key = intent.type === 'correct' || intent.type === 'set_qty' || intent.type === 'cancel' ? 'order' : intent.type;
  const l = lines?.[key] ?? lines?.unknown ?? { zh: '你说什么？', vi: 'Bạn nói gì cơ?' };
  const mood = intent.type === 'unknown' ? 'confused' : intent.type === 'greet' || intent.type === 'thanks' ? 'happy' : 'neutral';
  return { zh: l.zh, vi: l.vi, mood };
}
