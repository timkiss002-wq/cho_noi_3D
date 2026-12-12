import type { Intent } from '../nlu/matcher';
import type { Reply } from '../game/stall';
import { saysAny } from '../nlu/phrase';

export interface StoryStep {
  id: string; title: string; npc: string;
  /** Cần đã xong bấy nhiêu việc của 王奶奶 thì chuỗi mới mở */
  requiresJobs?: number;
  intro: { zh: string; vi: string };
  expect: { kind: 'accept' } | { kind: 'say'; keys: string[] } | { kind: 'give'; item: string; count: number } | { kind: 'minigame'; game: string; min: number };
  success: { zh: string; vi: string };
  gives?: { item: string; count: number };
  reward?: { coins: number; xp: number };
  hint: string;
}

/** Đồ đang cầm: đồ hái (bag) và đồ nhiệm vụ (药…) gộp chung theo id. */
export type Holding = Record<string, number>;

export interface StoryOut {
  /** Bước kế tiếp (index) */
  at: number;
  reply: Reply;
  /** Thay đổi đồ: số âm = lấy đi */
  delta: Holding;
  coins: number;
  xp: number;
  advanced: boolean;
  /** Mở mini-game này (bước kiểu minigame, người chơi vừa đồng ý) */
  start?: string;
}

export function currentStep(at: number, steps: StoryStep[], jobsDone: number): StoryStep | null {
  const s = steps[at];
  if (!s) return null;
  if (s.requiresJobs && jobsDone < s.requiresJobs) return null;
  return s;
}

/**
 * Người chơi nói với NPC của bước hiện tại. Trả null nếu câu không liên quan
 * (để NPC trả lời theo vai bình thường).
 */
export function storyStep(at: number, steps: StoryStep[], npcId: string, text: string, intent: Intent, hold: Holding): StoryOut | null {
  const s = steps[at];
  if (!s || s.npc !== npcId) return null;
  const e = s.expect;
  const ok = (): StoryOut => {
    const delta: Holding = {};
    if (e.kind === 'give') delta[e.item] = -e.count;
    if (s.gives) delta[s.gives.item] = (delta[s.gives.item] ?? 0) + s.gives.count;
    return { at: at + 1, reply: { ...s.success, mood: 'happy' }, delta, coins: s.reward?.coins ?? 0, xp: s.reward?.xp ?? 0, advanced: true };
  };
  if (e.kind === 'accept') return intent.type === 'accept' ? ok() : null;
  if (e.kind === 'minigame') {
    if (intent.type !== 'accept') return null;
    return { at, delta: {}, coins: 0, xp: 0, advanced: false, start: e.game, reply: { zh: '好！开始吧！', vi: 'Được! Bắt đầu nào!', mood: 'happy' } };
  }
  if (e.kind === 'say') return saysAny(text, e.keys) ? ok() : null;
  // give: 给你 / 就这些
  if (intent.type !== 'done' && intent.type !== 'sell') return null;
  const have = hold[e.item] ?? 0;
  if (have >= e.count) return ok();
  return {
    at, delta: {}, coins: 0, xp: 0, advanced: false,
    reply: { zh: '还不够。', vi: `Chưa đủ: cần ${e.count}, bạn mới có ${have}.`, mood: 'asking', tip: s.hint },
  };
}

/** Mini-game xong: qua bước nếu bước hiện tại chờ đúng trò này và đủ điểm. */
export function storyMinigame(at: number, steps: StoryStep[], game: string, score: number): StoryOut | null {
  const s = steps[at];
  if (!s || s.expect.kind !== 'minigame' || s.expect.game !== game) return null;
  if (score < s.expect.min) {
    return { at, delta: {}, coins: 0, xp: 0, advanced: false, reply: { zh: '再试一次吧！', vi: `Thử lại nhé! Cần ít nhất ${s.expect.min} điểm.`, mood: 'asking' } };
  }
  return { at: at + 1, delta: {}, coins: s.reward?.coins ?? 0, xp: s.reward?.xp ?? 0, advanced: true, reply: { ...s.success, mood: 'happy' } };
}
