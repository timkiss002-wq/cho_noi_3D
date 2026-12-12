import { rng } from '../environments/shared';
import type { VocabEntry } from './review';

/** Bảng tin làng 公告栏: mỗi ngày 3 việc nhỏ dựng từ sổ từ của người chơi. */
export type BoardTask =
  | { id: string; kind: 'say'; word: VocabEntry; npc: string; npcName: string; done: boolean }
  | { id: string; kind: 'pick'; item: string; itemZh: string; need: number; have: number; done: boolean }
  | { id: string; kind: 'ask'; need: number; have: number; done: boolean };

export interface Board { date: string; tasks: BoardTask[]; claimed: boolean }

export const TASK_COINS = 3;
export const ALL_BONUS = 5;

function hashStr(s: string) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function makeBoard(date: string, words: VocabEntry[], npcs: { id: string; name: string }[], gathers: { id: string; hanzi: string }[]): Board {
  const rand = rng(hashStr(date));
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
  const w = words.length ? pick(words) : { zh: '你好', pinyin: 'nǐ hǎo', vi: 'xin chào' };
  const n = pick(npcs);
  const g = pick(gathers);
  return {
    date, claimed: false,
    tasks: [
      { id: 'say', kind: 'say', word: w, npc: n.id, npcName: n.name, done: false },
      { id: 'pick', kind: 'pick', item: g.id, itemZh: g.hanzi, need: 2, have: 0, done: false },
      { id: 'ask', kind: 'ask', need: 1, have: 0, done: false },
    ],
  };
}

export function onSay(b: Board, npcId: string, said: (w: VocabEntry) => boolean): Board {
  return { ...b, tasks: b.tasks.map((t) => (t.kind === 'say' && !t.done && t.npc === npcId && said(t.word) ? { ...t, done: true } : t)) };
}

export function onPick(b: Board, item: string): Board {
  return { ...b, tasks: b.tasks.map((t) => {
    if (t.kind !== 'pick' || t.done || t.item !== item) return t;
    const have = t.have + 1;
    return { ...t, have, done: have >= t.need };
  }) };
}

export function onAsk(b: Board): Board {
  return { ...b, tasks: b.tasks.map((t) => {
    if (t.kind !== 'ask' || t.done) return t;
    const have = t.have + 1;
    return { ...t, have, done: have >= t.need };
  }) };
}

/** Xu thưởng cho các việc vừa xong (so với bảng cũ), cộng thưởng khi xong cả ba. */
export function boardReward(before: Board, after: Board): { coins: number; board: Board } {
  const newly = after.tasks.filter((t, i) => t.done && !before.tasks[i].done).length;
  let coins = newly * TASK_COINS;
  let board = after;
  if (!after.claimed && after.tasks.every((t) => t.done)) { coins += ALL_BONUS; board = { ...after, claimed: true }; }
  return { coins, board };
}

export const today = (now = new Date()) => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
