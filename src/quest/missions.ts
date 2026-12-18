import type { Intent } from '../nlu/matcher';
import type { Reply } from '../game/stall';
import { saysAny } from '../nlu/phrase';
import { hskLevel } from '../language/hsk';
import { countPhrase } from '../language/classifiers';

/**
 * Nhiệm vụ dữ liệu hóa (`src/data/missions.json`): săn, thu thập, nói chuyện.
 * Luật thuần để kiểm thử; store chỉ áp kết quả.
 */
export type Objective =
  | { kind: 'kill'; monster: string; count: number }
  | { kind: 'collect'; item: string; count: number }
  | { kind: 'say'; keys: string[] };

export interface MissionDef {
  id: string;
  giver: string;
  category: 'hunt' | 'collect' | 'talk' | 'daily' | 'delivery';
  title: string;
  titleZh: string;
  requires?: string[];
  /** Từ phải học trước khi NPC giao việc */
  teach: string[];
  offer: { zh: string; vi: string };
  objectives: Objective[];
  /** Nộp đồ thu thập khi trả nhiệm vụ */
  consume?: boolean;
  /** Đồ NPC tặng lúc nhận việc (hạt giống, cần câu) */
  gift?: Record<string, number>;
  remind: { zh: string; vi: string };
  done: { zh: string; vi: string };
  reward: { coins: number; xp: number };
  acceptHint: string;
  turnInHint: string;
}

export interface MissionState { status: 'active' | 'done'; killBase: Record<string, number>; said?: boolean }
export type Missions = Record<string, MissionState>;
export type Counts = Record<string, number>;

/** Cấp HSK của nhiệm vụ = cấp cao nhất trong các từ phải dạy (null nếu có từ ngoài HSK 1–6 thì bỏ qua từ đó). */
export function missionHsk(def: MissionDef): number {
  return Math.max(1, ...def.teach.map((w) => hskLevel(w) ?? 0));
}

/** Nhiệm vụ đang làm của NPC này, hoặc nhiệm vụ kế tiếp NPC có thể giao. */
export function missionFor(defs: MissionDef[], st: Missions, npcId: string): { def: MissionDef; active: boolean } | null {
  for (const d of defs) {
    if (d.giver !== npcId) continue;
    const s = st[d.id];
    if (s?.status === 'done') continue;
    if (s?.status === 'active') return { def: d, active: true };
    if ((d.requires ?? []).every((r) => st[r]?.status === 'done')) return { def: d, active: false };
    return null;
  }
  return null;
}

export interface ObjProgress { label: string; have: number; need: number; ok: boolean }

export function progressOf(def: MissionDef, s: MissionState | undefined, kills: Counts, hold: Counts, names: (id: string) => { zh: string; vi: string }): ObjProgress[] {
  return def.objectives.map((o) => {
    if (o.kind === 'kill') {
      const have = Math.min(o.count, (kills[o.monster] ?? 0) - (s?.killBase[o.monster] ?? 0));
      const n = names(o.monster);
      return { label: `Hạ ${countPhrase(o.count, n.zh)} (${n.vi})`, have: Math.max(0, have), need: o.count, ok: have >= o.count };
    }
    if (o.kind === 'collect') {
      const n = names(o.item);
      const have = Math.min(o.count, hold[o.item] ?? 0);
      return { label: `Có ${countPhrase(o.count, n.zh)} (${n.vi})`, have, need: o.count, ok: have >= o.count };
    }
    return { label: `Nói ${o.keys[0]}`, have: s?.said ? 1 : 0, need: 1, ok: !!s?.said };
  });
}

export interface MissionOut {
  missions: Missions;
  reply: Reply;
  /** Đồ bị lấy (số âm) */
  delta: Counts;
  coins: number;
  xp: number;
  event: 'accepted' | 'progress' | 'completed';
}

const TURN_IN = ['给你', '打败', '消灭', '完成', '打了', '我回来了'];

/** Người chơi nói với NPC giao việc. null = câu không liên quan tới nhiệm vụ. */
export function missionTalk(
  defs: MissionDef[], st: Missions, npcId: string, text: string, intent: Intent,
  kills: Counts, hold: Counts, names: (id: string) => { zh: string; vi: string },
): MissionOut | null {
  const m = missionFor(defs, st, npcId);
  if (!m) return null;
  const { def } = m;
  if (!m.active) {
    if (intent.type !== 'accept') return null;
    return {
      missions: { ...st, [def.id]: { status: 'active', killBase: { ...kills } } },
      reply: { zh: `太好了！${def.remind.zh}`, vi: `Tốt quá! ${def.remind.vi}`, mood: 'happy' },
      delta: { ...(def.gift ?? {}) }, coins: 0, xp: 0, event: 'accepted',
    };
  }
  const s = st[def.id];
  const sayObj = def.objectives.find((o) => o.kind === 'say');
  let state = s;
  if (sayObj && sayObj.kind === 'say' && saysAny(text, sayObj.keys)) state = { ...s, said: true };
  const turnIn = intent.type === 'done' || intent.type === 'sell' || saysAny(text, TURN_IN);
  if (!turnIn && state === s) return null;
  const prog = progressOf(def, state, kills, hold, names);
  if (!prog.every((p) => p.ok)) {
    const missing = prog.filter((p) => !p.ok).map((p) => `${p.label}: ${p.have}/${p.need}`).join(' · ');
    return {
      missions: { ...st, [def.id]: state }, delta: {}, coins: 0, xp: 0, event: 'progress',
      reply: { zh: `还没完成。${def.remind.zh}`, vi: `Chưa xong. ${missing}`, mood: 'asking', tip: def.turnInHint },
    };
  }
  const delta: Counts = {};
  if (def.consume) for (const o of def.objectives) if (o.kind === 'collect') delta[o.item] = -o.count;
  return {
    missions: { ...st, [def.id]: { ...state, status: 'done' } },
    reply: { ...def.done, mood: 'happy' },
    delta, coins: def.reward.coins, xp: def.reward.xp, event: 'completed',
  };
}
