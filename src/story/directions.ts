import { longestMatch, sylOf, containsSyl } from '../nlu/phrase';
import type { Reply } from '../game/stall';

export interface Place { id: string; names: string[]; zh: string; vi: string; x: number; z: number }

/** Câu hỏi đường: …在哪儿？ / …在哪里？ / …怎么走？ */
export function isAskWhere(text: string): boolean {
  if (/哪儿|哪里|在哪|怎么走/.test(text)) return true;
  const hay = sylOf(text);
  return [['zai', 'na'], ['zai', 'nar'], ['zen', 'me', 'zou'], ['na', 'li']].some((n) => containsSyl(hay, n));
}

export function findPlace(text: string, places: Place[]): Place | null {
  return longestMatch(text, places);
}

export type Side = '前面' | '后面' | '左边' | '右边';
const SIDE_VI: Record<Side, string> = { 前面: 'phía trước', 后面: 'phía sau', 左边: 'bên trái', 右边: 'bên phải' };

/**
 * Hướng của điểm đích so với người chơi đang nhìn theo yaw camera.
 * Tiến = (-sin yaw, -cos yaw), phải = (cos yaw, -sin yaw) (khớp với điều khiển WASD).
 */
export function sideOf(px: number, pz: number, yaw: number, tx: number, tz: number): Side {
  const vx = tx - px;
  const vz = tz - pz;
  const f = vx * -Math.sin(yaw) + vz * -Math.cos(yaw);
  const r = vx * Math.cos(yaw) + vz * -Math.sin(yaw);
  const a = Math.atan2(r, f);
  if (Math.abs(a) <= Math.PI / 4) return '前面';
  if (Math.abs(a) >= (3 * Math.PI) / 4) return '后面';
  return r > 0 ? '右边' : '左边';
}

export function directionReply(place: Place, px: number, pz: number, yaw: number): Reply {
  const d = Math.hypot(place.x - px, place.z - pz);
  if (d < 3) return { zh: `${place.zh}就在这儿！`, vi: `${place.vi} ở ngay đây!`, mood: 'happy' };
  const side = sideOf(px, pz, yaw, place.x, place.z);
  const far = d < 8 ? '很近' : d < 15 ? '不远' : '有点儿远';
  const farVi = d < 8 ? 'rất gần' : d < 15 ? 'không xa' : 'hơi xa';
  return {
    zh: `${place.zh}在你${side}，${far}。`,
    vi: `${place.vi[0].toUpperCase() + place.vi.slice(1)} ở ${SIDE_VI[side]} bạn, ${farVi}. (Cột sáng đang chỉ đường.)`,
    mood: 'happy',
  };
}
