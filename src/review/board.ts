import { rng } from '../environments/shared';
import type { VocabEntry } from './review';
import { countPhrase } from '../language/classifiers';

/** Bảng tin làng 公告栏: mỗi ngày 3 việc nhỏ dựng từ sổ từ của người chơi. */
export type BoardTask =
  | { id: string; kind: 'say'; word: VocabEntry; npc: string; npcName: string; done: boolean }
  | { id: string; kind: 'pick'; item: string; itemZh: string; need: number; have: number; done: boolean }
  | { id: string; kind: 'ask'; need: number; have: number; done: boolean }
  /** Hạ quái (thường là 兔子 ở rừng) */
  | { id: string; kind: 'hunt'; monster: string; monsterZh: string; need: number; have: number; done: boolean }
  /** Nói một cụm số lượng có lượng từ đúng (两杯茶, 三朵花…) với bất kỳ ai */
  | { id: string; kind: 'count'; phrase: string; vi: string; done: boolean };

/** Cụm số lượng HSK 1–2 cho việc 'count' (danh từ, nghĩa) */
export const COUNT_NOUNS: [string, string][] = [['茶', 'cốc trà'], ['水', 'cốc nước'], ['花', 'bông hoa'], ['草', 'cây cỏ'], ['书', 'quyển sách'], ['包子', 'cái bánh bao'], ['苹果', 'quả táo']];

export interface Board { date: string; tasks: BoardTask[]; claimed: boolean }

export const TASK_COINS = 3;
export const ALL_BONUS = 5;

function hashStr(s: string) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function makeBoard(date: string, words: VocabEntry[], npcs: { id: string; name: string }[], gathers: { id: string; hanzi: string }[], prey: { id: string; zh: string }[] = []): Board {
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
      ...countTask(rand),
      ...(prey.length ? [huntTask(pick(prey))] : []),
    ],
  };
}

const DIGITS = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九'];
/** Bỏ dấu câu, đổi chữ số máy nghe (3朵花) thành chữ Hán (三朵花; 2 → 两). */
export function normCount(text: string): string {
  return text.replace(/[\s，。！？,.!?、]/g, '').replace(/\d/g, (d) => DIGITS[Number(d)]);
}

function countTask(rand: () => number): BoardTask[] {
  const [noun, vi] = COUNT_NOUNS[Math.floor(rand() * COUNT_NOUNS.length)];
  const n = 2 + Math.floor(rand() * 4);
  return [{ id: 'count', kind: 'count', phrase: countPhrase(n, noun), vi: `${n} ${vi}`, done: false }];
}
function huntTask(p: { id: string; zh: string }): BoardTask {
  return { id: 'hunt', kind: 'hunt', monster: p.id, monsterZh: p.zh, need: 2, have: 0, done: false };
}

export function onSay(b: Board, npcId: string, said: (w: VocabEntry) => boolean, text = ''): Board {
  return { ...b, tasks: b.tasks.map((t) => {
    if (t.kind === 'say' && !t.done && t.npc === npcId && said(t.word)) return { ...t, done: true };
    // Cụm số lượng phải đủ cả lượng từ: 三朵花 đúng, 三个花 sai
    if (t.kind === 'count' && !t.done && normCount(text).includes(t.phrase)) return { ...t, done: true };
    return t;
  }) };
}

export function onKill(b: Board, monster: string): Board {
  return { ...b, tasks: b.tasks.map((t) => {
    if (t.kind !== 'hunt' || t.done || t.monster !== monster) return t;
    const have = t.have + 1;
    return { ...t, have, done: have >= t.need };
  }) };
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
