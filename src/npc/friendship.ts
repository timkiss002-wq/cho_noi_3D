import type { Reply } from '../game/stall';
import type { Bag } from '../game/jobs';
import { saysAny } from '../nlu/phrase';

/**
 * Độ thân thiết với NPC 好感度: chào mỗi ngày (+1), làm xong việc (+3), tặng quà 送你… (+1/+3/+5 theo sở thích, mỗi ngày một lần).
 * Tới bậc 朋友 thì NPC nhờ một việc riêng (nhiệm vụ quan hệ); tặng đúng món là xong.
 */
export const FRIEND_LEVELS = [
  { min: 0, zh: '陌生人', vi: 'người lạ' },
  { min: 5, zh: '认识', vi: 'quen biết' },
  { min: 15, zh: '朋友', vi: 'bạn bè' },
  { min: 30, zh: '好朋友', vi: 'bạn thân' },
];

export interface FriendRequest {
  level: number; item: string; count: number;
  ask: { zh: string; vi: string }; thanks: { zh: string; vi: string };
  reward: { coins: number; xp: number };
}
export interface FriendDef { npc: string; loves: string[]; likes: string[]; request?: FriendRequest }

export interface Friendship {
  points: Record<string, number>;
  /** Ngày chào gần nhất theo NPC */
  greeted: Record<string, string>;
  /** Ngày tặng quà gần nhất theo NPC */
  gifted: Record<string, string>;
  /** NPC đã nói lời nhờ vả */
  asked: string[];
  /** NPC đã xong nhiệm vụ quan hệ */
  done: string[];
}

export const freshFriendship = (): Friendship => ({ points: {}, greeted: {}, gifted: {}, asked: [], done: [] });

export function friendLevel(points: number): number {
  let l = 0;
  FRIEND_LEVELS.forEach((x, i) => { if (points >= x.min) l = i; });
  return l;
}

export function addPoints(f: Friendship, npc: string, n: number): { f: Friendship; levelUp: number | null } {
  const before = friendLevel(f.points[npc] ?? 0);
  const pts = Math.max(0, (f.points[npc] ?? 0) + n);
  const after = friendLevel(pts);
  return { f: { ...f, points: { ...f.points, [npc]: pts } }, levelUp: after > before ? after : null };
}

/** Chào lần đầu trong ngày: +1. */
export function greetDaily(f: Friendship, npc: string, date: string): { f: Friendship; gained: number; levelUp: number | null } {
  if (f.greeted[npc] === date) return { f, gained: 0, levelUp: null };
  const r = addPoints({ ...f, greeted: { ...f.greeted, [npc]: date } }, npc, 1);
  return { ...r, gained: 1 };
}

export interface GiftGoods { id: string; hanzi: string; vi: string }

/** Câu tặng quà: 送你一个鸡蛋 / 我送你西瓜 / 这个送给你. Trả về món trong túi được nhắc tới. */
export function giftIn(text: string, bag: Bag, goods: GiftGoods[]): GiftGoods | 'none' | null {
  if (!/送/.test(text) && !saysAny(text, ['送你', '送给你'])) return null;
  const owned = goods.filter((g) => (bag[g.id] ?? 0) > 0).sort((a, b) => b.hanzi.length - a.hanzi.length);
  return owned.find((g) => text.includes(g.hanzi)) ?? owned.find((g) => saysAny(text, [g.hanzi])) ?? 'none';
}

export interface GiftOut { f: Friendship; bag: Bag; reply: Reply; gained: number; levelUp: number | null; reward: { coins: number; xp: number } | null }

export function giveGift(f: Friendship, def: FriendDef | undefined, npc: string, g: GiftGoods, bag: Bag, date: string): GiftOut {
  const req = def?.request;
  const take = (n: number): Bag => { const b = { ...bag, [g.id]: (bag[g.id] ?? 0) - n }; if (b[g.id] <= 0) delete b[g.id]; return b; };
  // Nhiệm vụ quan hệ: đã được nhờ, tặng đúng món đủ số lượng
  if (req && f.asked.includes(npc) && !f.done.includes(npc) && g.id === req.item) {
    if ((bag[g.id] ?? 0) < req.count) {
      return { f, bag, gained: 0, levelUp: null, reward: null, reply: { zh: `我要${req.count === 1 ? '一' : '两'}…你的不够。`, vi: `Cần ${req.count} ${g.vi}, bạn mới có ${bag[g.id] ?? 0}.`, mood: 'asking' } };
    }
    const r = addPoints({ ...f, done: [...f.done, npc], gifted: { ...f.gifted, [npc]: date } }, npc, 8);
    return { f: r.f, bag: take(req.count), gained: 8, levelUp: r.levelUp, reward: req.reward, reply: { ...req.thanks, mood: 'happy' } };
  }
  if (f.gifted[npc] === date) return { f, bag, gained: 0, levelUp: null, reward: null, reply: { zh: '谢谢，今天你已经送我东西了。', vi: 'Cảm ơn, hôm nay bạn đã tặng rồi. Mai tặng tiếp nhé.', mood: 'neutral' } };
  const loved = def?.loves.includes(g.id);
  const liked = def?.likes.includes(g.id);
  const n = loved ? 5 : liked ? 3 : 1;
  const r = addPoints({ ...f, gifted: { ...f.gifted, [npc]: date } }, npc, n);
  const reply: Reply = loved ? { zh: `${g.hanzi}！我最喜欢${g.hanzi}了！太谢谢你了！`, vi: `${g.vi}! Thứ tôi thích nhất! Cảm ơn nhiều! (+${n} thân thiết)`, mood: 'happy' }
    : liked ? { zh: `${g.hanzi}？我喜欢！谢谢你。`, vi: `${g.vi}? Tôi thích! Cảm ơn. (+${n} thân thiết)`, mood: 'happy' }
    : { zh: '谢谢你。', vi: `Cảm ơn. (+${n} thân thiết)`, mood: 'neutral' };
  return { f: r.f, bag: take(1), gained: n, levelUp: r.levelUp, reward: null, reply };
}

/** Lời nhờ vả nên nói lúc mở hội thoại (đủ bậc, chưa nhờ hoặc chưa xong). */
export function pendingRequest(f: Friendship, def: FriendDef | undefined): FriendRequest | null {
  const req = def?.request;
  if (!req || f.done.includes(def!.npc)) return null;
  return friendLevel(f.points[def!.npc] ?? 0) >= req.level ? req : null;
}
