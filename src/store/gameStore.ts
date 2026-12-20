import { create } from 'zustand';
import { step, initialState as stallInitial, type Mood, type Quest, type Reply, type StallState } from '../game/stall';
import type { Intent, ItemDef } from '../nlu/matcher';
import { levelFromXp } from '../economy/level';
import type { Loot } from '../combat/combat';
import missionsJson from '../data/missions.json';
import vocabJson from '../data/vocab.json';
import { playSfx, setSfxEnabled } from '../audio/sfx';
import { hskLevel } from '../language/hsk';
import monstersJson from '../data/monsters.json';
import gearJson from '../data/gear.json';
import { merchantTalk as merchantStep, POTION } from '../economy/merchant';
import { pharmacyTalk as pharmacyStep } from '../economy/pharmacy';
import { addFloat, beginDuel, clock, fighter, MONSTER_DEFS } from '../combat/runtime';
import { arenaTalk as arenaStep, DUEL_BONUS, freshArena, PK_TIERS, type ArenaProgress } from '../arena/arena';
import { npcPositions } from '../npc/registry';
import skillsJson from '../data/skills.json';
import { teachTalk as teachStep, type SkillDef } from '../combat/skills';
import { emptyGear, smithTalk as smithStep, BUYBACK, type GearDef, type GearState } from '../economy/smith';
import { missionTalk as missionStep, type MissionDef, type Missions } from '../quest/missions';
import { addToInventory, type Inventory } from '../inventory/inventory';
import { addWord, type Wordbook } from '../reading/wordbook';
import { introduce, recordAttempt, type AssessKind, type LearningBook } from '../curriculum/mastery';
import { freshHsk, studyLevel, submitExam, type HskRecord } from '../curriculum/curriculum';
import { entryOf } from '../curriculum/vocabularyDatabase';
import itemsJson from '../data/items.json';
import questsJson from '../data/quests.json';
import areasJson from '../data/areas.json';
import jobsJson from '../data/jobs.json';
import gathersJson from '../data/gatherables.json';
import { eat as eatFood, tickHunger, HUNGER_MAX, HUNGER_LOW } from '../game/hunger';
import { addToBag, initialJobs, jobNeeds, jobReady, jobStep, type Bag, type JobDef, type JobState } from '../game/jobs';
import type { GatherDef } from '../nlu/gather';
import storyJson from '../data/story.json';
import npcsJson from '../data/npcs.json';
import placesJson from '../data/places.json';
import treasuresJson from '../data/treasures.json';
import { openChest as openChestStep, type TreasureDef } from '../world/treasure';
import { currentStep, storyMinigame, storyStep, type Holding, type StoryStep } from '../story/story';
import { directionReply, findPlace, isAskWhere, type Place } from '../story/directions';
import { player } from '../characters/playerState';
import signsJson from '../data/signs.json';
import { answers, candidates, grade, type ReviewState, type VocabEntry } from '../review/review';
import { COUNT_NOUNS, boardReward, makeBoard, onAsk, onKill, onPick, onSay, today, type Board } from '../review/board';
import { cam } from '../camera/cameraState';
import produceJson from '../data/produce.json';
import friendshipJson from '../data/friendship.json';
import { farmCommand, freshFarm, type FarmSpot, type FarmState } from '../farm/farm';
import { tradeTalk, type Goods, type TraderDef } from '../economy/trader';
import { cast as castLine, idleFish, pull as pullLine, saysCast, tickFish, type FishState } from '../fishing/fishing';
import { FRIEND_LEVELS, addPoints, freshFriendship, giftIn, giveGift, greetDaily, pendingRequest, type FriendDef, type Friendship } from '../npc/friendship';

/** Nông sản, cá, hạt giống, đồ nghề (để trong giỏ `bag`) */
export const PRODUCE = produceJson as (Goods & { kind: string; grows?: string })[];
export const FRIENDS = friendshipJson as FriendDef[];
/** Mọi thứ để trong giỏ: cây hái + nông sản/cá */
export const BAG_DEFS: Goods[] = [...(gathersJson as Goods[]), ...PRODUCE];
export const isBagItem = (id: string) => BAG_DEFS.some((g) => g.id === id);
export const TRADERS: Record<string, TraderDef> = {
  liudashu: { sells: ['cai_zhongzi', 'xigua_zhongzi'], buys: ['cai', 'xigua', 'jidan', 'niunai'] },
  lishifu: { sells: ['yugan'], buys: ['xiaoyu', 'dayu', 'jinyu'] },
};
export const ITEMS = itemsJson as (ItemDef & { food?: number })[];
export const JOBS = jobsJson as JobDef[];
export const GATHERS = gathersJson as GatherDef[];
/** Cây hái rồi mọc lại sau chừng này mili giây */
export const STORY = storyJson as StoryStep[];
export const PLACES = placesJson as Place[];
export const TREASURES = treasuresJson as TreasureDef[];
/** Tên đồ nhiệm vụ (không phải đồ hái) */
export const KEY_ITEMS: Record<string, { hanzi: string; pinyin: string; vi: string }> = {
  yao: { hanzi: '药', pinyin: 'yào', vi: 'thuốc' },
  laohu_yachi: { hanzi: '老虎的牙齿', pinyin: 'lǎohǔ de yáchǐ', vi: 'răng hổ' },
  yaoshui: { hanzi: '药水', pinyin: 'yàoshuǐ', vi: 'thuốc hồi máu' },
  langwang_maopi: { hanzi: '狼王的毛皮', pinyin: 'lángwáng de máopí', vi: 'da sói chúa' },
};
/** Từ vựng ôn được: món ăn, cây hái, biển hiệu/tên (có nghĩa). */
export const VOCAB: VocabEntry[] = (() => {
  const m = new Map<string, VocabEntry>();
  for (const s of signsJson as { zh: string; pinyin: string; vi: string }[]) if (s.vi) m.set(s.zh, { zh: s.zh, pinyin: s.pinyin, vi: s.vi });
  for (const it of itemsJson as { hanzi: string; pinyin: string; vi: string }[]) m.set(it.hanzi, { zh: it.hanzi, pinyin: it.pinyin, vi: it.vi });
  for (const g of gathersJson as { hanzi: string; pinyin: string; vi: string }[]) m.set(g.hanzi, { zh: g.hanzi, pinyin: g.pinyin, vi: g.vi });
  // Từ điển HSK của game (bài đọc ở 藏书阁, nhiệm vụ) cũng được ôn
  for (const w of vocabJson as { zh: string; pinyin: string; vi: string }[]) if (!m.has(w.zh)) m.set(w.zh, { zh: w.zh, pinyin: w.pinyin, vi: w.vi });
  return [...m.values()];
})();
export const RESPAWN_MS = 45_000;
export const MISSIONS = missionsJson as MissionDef[];
export const GEAR = gearJson as GearDef[];
export const SKILL_DEFS = skillsJson as SkillDef[];
/** Mọi từ người chơi có thể gặp trong game (để tính cấp HSK của người chơi) */
export const CURRICULUM: string[] = [...new Set([...VOCAB.map((v) => v.zh), ...(vocabJson as { zh: string }[]).map((w) => w.zh), ...COUNT_NOUNS.map(([n]) => n)])];
/** Tên hiển thị của quái / đồ theo id (cho nhiệm vụ) */
export function thingName(id: string): { zh: string; vi: string } {
  const m = (monstersJson as { id: string; zh: string; vi: string }[]).find((x) => x.id === id);
  if (m) return { zh: m.zh, vi: m.vi };
  const g = (gathersJson as { id: string; hanzi: string; vi: string }[]).find((x) => x.id === id);
  if (g) return { zh: g.hanzi, vi: g.vi };
  const p = PRODUCE.find((x) => x.id === id);
  if (p) return { zh: p.hanzi, vi: p.vi };
  const k = KEY_ITEMS[id];
  return k ? { zh: k.hanzi, vi: k.vi } : { zh: id, vi: id };
}
export const spotKey = (id: string, i: number) => `${id}:${i}`;
export const QUESTS = questsJson as Quest[];
export interface Area { id: string; name: string; zh: string; island: string; requiredLevel: number; bridge?: string }
export const AREAS = areasJson as Area[];

export type { Quality } from '../settings/quality';
import type { Quality } from '../settings/quality';

export interface Settings {
  quality: Quality;
  sensitivity: number;
  invertY: boolean;
  /** Luôn hiện pinyin, nghĩa dưới chữ Hán (mặc định tắt: chỉ hiện khi giữ Tab) */
  alwaysReveal: boolean;
  /** Bảng nhiệm vụ đang mở */
  hudQuestOpen: boolean;
  /** Dòng hướng dẫn phím đang mở */
  hudHelpOpen: boolean;
  /** Hiệu ứng âm thanh */
  sound: boolean;
  /** Tự hạ độ phân giải / tầm nhìn cây cỏ, rồi mức đồ họa khi khung hình tụt (mặc định bật) */
  autoQuality?: boolean;
  /** Hiện bảng FPS góc màn hình (F3) */
  showFps?: boolean;
}

const SETTINGS_KEY = 'cho-noi.settings';
const SAVE_KEY = 'cho-noi.save';
const WORDS_KEY = 'cho-noi.wordbook';
const LEARN_KEY = 'cho-noi.learning';

interface Learning { book: LearningBook; hsk: HskRecord }
/** Tải tiến độ học; lần đầu chuyển các từ đã gặp trong sổ từ cũ thành "đã giới thiệu" (không tính là đã thuộc). */
function loadLearning(): Learning {
  try {
    const v = localStorage.getItem(LEARN_KEY);
    if (v) { const j = JSON.parse(v) as Partial<Learning>; return { book: j.book ?? {}, hsk: { ...freshHsk(), ...j.hsk } }; }
    const wb = JSON.parse(localStorage.getItem(WORDS_KEY) ?? '{}') as Wordbook;
    const game = new Set((vocabJson as { zh: string }[]).map((w) => w.zh));
    let book: LearningBook = {};
    for (const [zh, e] of Object.entries(wb)) if (entryOf(zh) || game.has(zh)) book = introduce(book, zh, e.first || Date.now());
    return { book, hsk: freshHsk() };
  } catch { return { book: {}, hsk: freshHsk() }; }
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* bộ nhớ bị chặn */ }
}

interface Progress { stall: StallState; xp: number; inventory: Inventory; hunger: number; bag: Bag; jobs: JobState; story: number; keyItems: Holding; review: ReviewState; board: Board | null; parrot: string[]; kills: Record<string, number>; missions: Missions; gear: GearState; skills: string[]; arena: ArenaProgress; chests: string[]; farm: FarmState; friendship: Friendship }
const freshProgress: Progress = { stall: stallInitial, xp: 0, inventory: {}, hunger: 80, bag: {}, jobs: initialJobs, story: 0, keyItems: {}, review: {}, board: null, parrot: [], kills: {}, missions: {}, gear: emptyGear, skills: [], arena: freshArena(), chests: [], farm: freshFarm(), friendship: freshFriendship() };
const progressOf = (s: Progress): Progress => ({ stall: s.stall, xp: s.xp, inventory: s.inventory, hunger: s.hunger, bag: s.bag, jobs: s.jobs, story: s.story, keyItems: s.keyItems, review: s.review, board: s.board, parrot: s.parrot, kills: s.kills, missions: s.missions, gear: s.gear, skills: s.skills, arena: s.arena, chests: s.chests ?? [], farm: s.farm ?? freshFarm(), friendship: { ...freshFriendship(), ...s.friendship } });

export interface GameState extends Progress {
  settings: Settings;
  started: boolean;
  paused: boolean;
  cinematic: boolean;
  /** NPC đang nói chuyện (mở khung hội thoại) */
  dialogueNpc: string | null;
  /** NPC ở gần, có thể nhấn E */
  nearNpc: string | null;
  /** Cổng khu chưa mở ở gần */
  nearGate: string | null;
  toast: { text: string; id: number } | null;
  /** Lần cuối người chơi tương tác: để nhân vật vẫy tay */
  interactAt: number;
  npcMood: Record<string, Mood>;
  talkingNpc: string | null;
  setNpcMood(id: string, mood: Mood): void;
  /** Biển hiệu/tên đang được đọc (thẻ đọc hiện trên màn hình) */
  nearSign: string | null;
  /** Biển đọc gần nhất (giữ lại khi mở hội thoại để hỏi 老板 这个是什么意思) */
  lastSign: string | null;
  wordbook: Wordbook;
  /** Trạng thái học từng từ (HSK 2.0 + từ riêng của game) */
  learning: LearningBook;
  /** Cấp HSK đã đậu (tách khỏi cấp nhân vật) */
  hsk: HskRecord;
  /** Ghi một lần làm bài với một từ */
  practice(zh: string, kind: AssessKind, ok: boolean): void;
  /** Nộp bài thi lên cấp; chỉ ghi khi đủ điều kiện */
  takeHskExam(level: number, score: number): { passed: boolean; why?: string };
  /** Bảng tiến độ HSK đang mở */
  hskOpen: boolean;
  setHskOpen(v: boolean): void;
  setNearSign(zh: string | null): void;
  setTalking(id: string | null): void;

  setSettings(p: Partial<Settings>): void;
  start(): void;
  setPaused(v: boolean): void;
  setCinematic(v: boolean): void;
  setNear(npc: string | null, gate: string | null): void;
  openDialogue(npc: string): void;
  closeDialogue(): void;
  /** Áp ý định vào quầy 王记早点; luật game quyết định tiền, đồ, kinh nghiệm. */
  stallIntent(intent: Intent): Reply;
  showToast(text: string): void;
  resetProgress(): void;

  /** Cây hái được ở gần (khóa `id:i`) */
  nearSpot: string | null;
  setNearSpot(k: string | null): void;
  /** Rương báu chưa mở ở gần (Stage 5) */
  nearChest: string | null;
  setNearChest(id: string | null): void;
  /** Nói với rương: 打开 → mở, nhận thưởng */
  chestTalk(text: string): Reply | null;
  /** Khóa chỗ hái → thời điểm mọc lại (ms) */
  taken: Record<string, number>;
  /** Giảm thanh đói theo thời gian chơi */
  tickHunger(dt: number): void;
  /** Ăn một món trong túi; trả câu phản hồi */
  eatItem(itemId: string | null): Reply;
  /** Hái cây ở chỗ `key` (đã khớp đúng tên) */
  pick(key: string): Reply;
  /** Nói chuyện với 王奶奶 */
  jobIntent(intent: Intent): Reply;
  /** Câu nói với NPC của bước truyện hiện tại; null nếu không liên quan */
  storyTalk(npcId: string, text: string, intent: Intent): Reply | null;
  /** Hỏi đường …在哪儿？; null nếu không phải câu hỏi đường */
  askWhere(text: string): Reply | null;
  /** Bảng tin hôm nay (tạo mới khi sang ngày) */
  ensureBoard(): Board;
  /** Nhặt chiến lợi phẩm sau khi hạ quái */
  combatReward(loot: Loot, monsterZh: string): void;
  /** Số quái đã hạ theo id (cho nhiệm vụ săn) */
  kills: Record<string, number>;
  recordKill(monsterId: string): void;
  /** 赵老师 dạy kỹ năng; trả câu đáp và kỹ năng đang chờ nói lại (null = câu không liên quan) */
  teachSkill(text: string, pending: string | null, library?: boolean): { reply: Reply; pending: string | null } | null;
  /** Mua 药水 ở 商人; null nếu câu không nói tới thuốc */
  merchantTalk(text: string): Reply | null;
  /** 药店 của 陈医生: bán cây thuốc, bào chế 药水; null nếu không liên quan */
  pharmacyTalk(text: string): Reply | null;
  /** Uống một bình 药水: hồi máu */
  drinkPotion(): boolean;
  /** Mua bán ở lò rèn 铁匠 */
  smithTalk(text: string): Reply;
  /** Mặc / cầm một món đã có */
  equipGear(id: string): void;
  /** Nói với NPC giao nhiệm vụ (村长…); null nếu không liên quan */
  missionTalk(npcId: string, text: string, intent: Intent): Reply | null;
  /** Báo sự kiện cho bảng tin */
  boardEvent(e: { kind: 'say'; npc: string; text: string } | { kind: 'pick'; item: string } | { kind: 'ask' } | { kind: 'kill'; monster: string }): void;
  /** Chấm câu trả lời ôn tập; trả về đúng/sai */
  reviewAnswer(v: VocabEntry, text: string): boolean;
  /** Từ ghi vào sổ khi gặp trong trò chơi (hái, mua…) */
  meetWord(zh: string): void;
  /** Dạy vẹt một từ; trả về từ đã dạy (mới hay cũ) */
  teachParrot(zh: string): 'new' | 'known';
  /** Đang giữ Tab: hiện pinyin, nghĩa, thẻ đọc */
  reveal: boolean;
  /** Mini-game đang mở */
  minigame: 'shop' | 'riddle' | 'pk' | null;
  /** Bậc 词语PK đã xin ở 擂主 (chờ bấm Vào trận) */
  pkTier: number | null;
  /** Nói với 擂主 ở đấu trường; null nếu câu không liên quan */
  arenaTalk(text: string): Reply | null;
  /** Thắng đối thủ đấu trường (gọi khi hạ gục) */
  arenaWin(monsterId: string): void;
  /** Kết thúc 词语PK */
  finishPk(tier: number, won: boolean, score: number): void;
  openMinigame(g: 'shop' | 'riddle' | 'pk'): void;
  /** Kết thúc mini-game với số điểm; trả lời của NPC nếu bước truyện qua/chưa qua */
  finishMinigame(g: 'shop' | 'riddle', score: number, coins: number): Reply | null;
  /** Cột sáng dẫn đường */
  guide: { x: number; z: number; until: number } | null;
  /** Đang đứng cạnh ô ruộng ('plot:0'..), chuồng gà ('coop') hay bò ('cow') */
  nearFarm: string | null;
  setNearFarm(k: string | null): void;
  /** Đứng ở bờ nước câu được cá */
  nearWater: boolean;
  setNearWater(v: boolean): void;
  fishing: FishState;
  /** Lệnh giọng nói ở nông trại */
  farmTalk(text: string): Reply | null;
  /** Câu cá: 钓鱼 thả câu, 拉 kéo; null nếu câu không liên quan */
  fishVoice(text: string): Reply | null;
  fishTick(now: number): void;
  /** Mua bán với 刘大叔 / 李师傅 */
  tradeWith(npcId: string, text: string): Reply | null;
  /** Tặng quà: 送你一个鸡蛋 */
  giftTalk(npcId: string, text: string): Reply | null;
  /** Chào NPC (mở hội thoại): +1 thân thiết mỗi ngày */
  greetNpc(npcId: string): void;
  /** Lời nhờ vả của NPC thân (nhiệm vụ quan hệ) nếu đến lúc */
  friendOpening(npcId: string): Reply | null;
  addFriend(npcId: string, n: number): void;
}

export const useGame = create<GameState>((set, get) => ({
  ...loadJson<Progress>(SAVE_KEY, freshProgress),
  settings: loadJson<Settings>(SETTINGS_KEY, { quality: 'high', sensitivity: 1, invertY: false, alwaysReveal: false, hudQuestOpen: true, hudHelpOpen: false, sound: true }),
  started: false,
  paused: false,
  cinematic: false,
  dialogueNpc: null,
  nearNpc: null,
  nearGate: null,
  toast: null,
  interactAt: 0,
  npcMood: {},
  nearSign: null,
  lastSign: null,
  nearSpot: null,
  taken: {},
  guide: null,
  reveal: false,
  minigame: null,
  pkTier: null,
  arenaTalk(text) {
    const s = get();
    const out = arenaStep(text, s.arena ?? freshArena(), MONSTER_DEFS);
    if (!out) return null;
    if (out.action?.kind === 'duel') beginDuel(out.action.id);
    if (out.action?.kind === 'pk') set({ pkTier: out.action.tier });
    return out.reply;
  },
  arenaWin(monsterId) {
    const s = get();
    const def = MONSTER_DEFS.find((d) => d.id === monsterId);
    if (!def?.arena) return;
    const arena = s.arena ?? freshArena();
    const first = !arena.duels.includes(monsterId);
    const bonus = first ? DUEL_BONUS[def.arena] ?? 0 : 0;
    const progress = { ...progressOf(s), arena: { ...arena, duels: first ? [...arena.duels, monsterId] : arena.duels }, stall: { ...s.stall, coins: s.stall.coins + bonus } };
    saveJson(SAVE_KEY, progress);
    set(progress);
    playSfx('win');
    s.showToast(`🏆 胜利！Thắng ${def.zh} (${def.vi})` + (bonus ? ` · thưởng đấu trường +${bonus} xu` : ''));
  },
  finishPk(tier, won, score) {
    const s = get();
    const arena = s.arena ?? freshArena();
    const t = PK_TIERS.find((p) => p.tier === tier)!;
    const first = won && !arena.pk.includes(tier);
    const coins = won ? (first ? t.coins : Math.ceil(t.coins / 3)) : score;
    const progress = { ...progressOf(s), arena: { ...arena, pk: first ? [...arena.pk, tier] : arena.pk }, stall: { ...s.stall, coins: s.stall.coins + coins }, xp: s.xp + (won ? 10 * tier : 0) };
    saveJson(SAVE_KEY, progress);
    set({ ...progress, minigame: null, pkTier: null });
    s.showToast(won ? `🏆 词语PK ${t.zh}: thắng! +${coins} xu, +${10 * tier} XP` : `词语PK ${t.zh}: thua. +${coins} xu an ủi. Ôn từ rồi thử lại nhé!`);
  },
  ensureBoard() {
    const s = get();
    if (s.board && s.board.date === today()) return s.board;
    const all = candidates(s.wordbook, VOCAB);
    // Việc hằng ngày ưu tiên từ HSK 1–2, mở rộng theo cấp tiếng Trung (cấp L → tới HSK L+1)
    const top = Math.max(2, studyLevel(s.hsk));
    const easy = all.filter((w) => (hskLevel(w.zh) ?? 9) <= top);
    const words = easy.length ? easy : all;
    const npcs = (npcsJson as { id: string; name: string; role: string }[]).filter((n) => n.role !== 'parrot');
    const prey = (monstersJson as { id: string; zh: string; level: number; spawn: unknown[] }[]).filter((m) => m.level <= 1 && m.spawn.length > 0);
    const board = makeBoard(today(), words, npcs, GATHERS, prey);
    const progress = { ...progressOf(s), board };
    saveJson(SAVE_KEY, progress);
    set(progress);
    return board;
  },
  boardEvent(e) {
    const s = get();
    const before = s.ensureBoard();
    const after = e.kind === 'say' ? onSay(before, e.npc, (w) => answers(e.text, w), e.text) : e.kind === 'pick' ? onPick(before, e.item) : e.kind === 'kill' ? onKill(before, e.monster) : onAsk(before);
    const { coins, board } = boardReward(before, after);
    if (board === before) return;
    const st = get();
    const progress = { ...progressOf(st), board, stall: coins ? { ...st.stall, coins: st.stall.coins + coins } : st.stall };
    saveJson(SAVE_KEY, progress);
    set(progress);
    if (coins) st.showToast(`📜 Bảng tin: xong việc · +${coins} xu` + (board.claimed && !before.claimed ? ' (xong cả bảng hôm nay!)' : ''));
  },
  reviewAnswer(v, text) {
    const s = get();
    const ok = answers(text, v);
    playSfx(ok ? 'correct' : 'wrong');
    const review = grade(s.review, v.zh, ok, Date.now());
    // câu đố: nghe nghĩa tiếng Việt → nói chữ Hán
    s.practice(v.zh, 'vi2zh', ok);
    const progress = { ...progressOf(s), review, stall: ok ? { ...s.stall, coins: s.stall.coins + 1 } : s.stall };
    saveJson(SAVE_KEY, progress);
    set(progress);
    return ok;
  },
  meetWord(zh) {
    const s = get();
    const wordbook = addWord(s.wordbook, zh);
    saveJson(WORDS_KEY, wordbook);
    const learning = introduce(s.learning, zh, Date.now());
    if (learning !== s.learning) saveJson(LEARN_KEY, { book: learning, hsk: s.hsk });
    set({ wordbook, learning });
  },
  teachParrot(zh) {
    const s = get();
    if (s.parrot.includes(zh)) return 'known';
    const progress = { ...progressOf(s), parrot: [...s.parrot, zh], stall: { ...s.stall, coins: s.stall.coins + 1 } };
    saveJson(SAVE_KEY, progress);
    set(progress);
    return 'new';
  },
  openMinigame: (minigame) => set({ minigame, dialogueNpc: null }),
  finishMinigame(game, score, coins) {
    const s = get();
    const out = currentStep(s.story, STORY, s.jobs.done) ? storyMinigame(s.story, STORY, game, score) : null;
    const total = coins + (out?.coins ?? 0);
    const progress = { ...progressOf(s), stall: { ...s.stall, coins: s.stall.coins + total }, xp: s.xp + (out?.xp ?? 0), story: out?.at ?? s.story };
    saveJson(SAVE_KEY, progress);
    set(progress);
    s.showToast(`Mini-game: ${score}/5 · +${total} xu` + (out?.advanced ? ` · Xong: ${STORY[s.story].title}` + (out.xp ? `, +${out.xp} XP` : '') : ''));
    return out?.reply ?? null;
  },
  wordbook: (() => { try { return JSON.parse(localStorage.getItem(WORDS_KEY) ?? '{}') as Wordbook; } catch { return {}; } })(),
  ...(() => { const l = loadLearning(); return { learning: l.book, hsk: l.hsk }; })(),
  practice(zh, kind, ok) {
    const s = get();
    const learning = recordAttempt(s.learning, zh, kind, ok, Date.now());
    saveJson(LEARN_KEY, { book: learning, hsk: s.hsk });
    set({ learning });
  },
  takeHskExam(level, score) {
    const s = get();
    const out = submitExam(s.learning, s.hsk, level, score, Date.now());
    if (out.record !== s.hsk) { saveJson(LEARN_KEY, { book: s.learning, hsk: out.record }); set({ hsk: out.record }); }
    return { passed: out.passed, why: out.why };
  },
  hskOpen: false,
  setHskOpen: (hskOpen) => set({ hskOpen }),
  setNearSign(zh) {
    const s = get();
    if (s.nearSign === zh) return;
    if (zh) {
      const wordbook = addWord(s.wordbook, zh);
      saveJson(WORDS_KEY, wordbook);
      set({ nearSign: zh, lastSign: zh, wordbook });
    } else set({ nearSign: null });
  },
  talkingNpc: null,
  setNpcMood: (id, mood) => set({ npcMood: { ...get().npcMood, [id]: mood } }),
  setTalking: (talkingNpc) => set({ talkingNpc }),

  setSettings(p) {
    const settings = { ...get().settings, ...p };
    setSfxEnabled(settings.sound !== false);
    saveJson(SETTINGS_KEY, settings);
    set({ settings });
  },
  start: () => set({ started: true, paused: false }),
  setPaused: (paused) => set({ paused }),
  setCinematic: (cinematic) => set({ cinematic, paused: false }),
  setNear(nearNpc, nearGate) {
    const s = get();
    if (s.nearNpc !== nearNpc || s.nearGate !== nearGate) set({ nearNpc, nearGate });
  },
  openDialogue: (npc) => set({ dialogueNpc: npc, interactAt: performance.now() }),
  closeDialogue: () => set({ dialogueNpc: null }),

  stallIntent(intent) {
    const s = get();
    const out = step(s.stall, intent, ITEMS, QUESTS);
    let { xp, inventory } = s;
    if (out.bought) {
      inventory = addToInventory(inventory, out.bought);
      for (const l of out.bought) get().meetWord(ITEMS.find((i) => i.id === l.itemId)!.hanzi);
    }
    const finished = out.state.questIndex > s.stall.questIndex;
    if (finished) {
      const q = QUESTS[s.stall.questIndex];
      const before = levelFromXp(xp);
      xp += q.xp ?? q.reward;
      const after = levelFromXp(xp);
      const unlocked = AREAS.filter((a) => a.requiredLevel > before && a.requiredLevel <= after).map((a) => a.name);
      get().showToast(
        `Hoàn thành nhiệm vụ! +${q.reward} xu, +${q.xp ?? q.reward} XP` +
          (after > before ? ` · Lên cấp ${after}!` : '') +
          (unlocked.length ? ` · Đã mở: ${unlocked.join(', ')}` : ''),
      );
    }
    const progress = { ...progressOf(s), stall: out.state, xp, inventory };
    saveJson(SAVE_KEY, progress);
    set(progress);
    if (out.bought && !finished) get().showToast('Đã mua! Món ăn nằm trong túi đồ. Nói 我要吃包子 (giữ T) hoặc mở Esc để ăn.');
    return out.reply;
  },

  recordKill(monsterId) {
    const s = get();
    const kills = { ...s.kills, [monsterId]: (s.kills[monsterId] ?? 0) + 1 };
    const progress = { ...progressOf(s), kills };
    saveJson(SAVE_KEY, progress);
    set(progress);
    get().boardEvent({ kind: 'kill', monster: monsterId });
  },
  teachSkill(text, pending, library = false) {
    const s = get();
    // 藏书阁: học miễn phí kỹ năng đã đọc trên giá sách
    const out = teachStep(text, s.stall.coins, s.skills, pending, SKILL_DEFS, library ? (d) => (d.zh in s.wordbook ? 0 : -1) : undefined);
    if (!out) return null;
    const progress = { ...progressOf(s), stall: { ...s.stall, coins: s.stall.coins + out.coins }, skills: out.learned };
    saveJson(SAVE_KEY, progress);
    set(progress);
    const newly = out.learned.find((id) => !s.skills.includes(id));
    if (newly) { const d = SKILL_DEFS.find((x) => x.id === newly)!; get().meetWord(d.zh); s.showToast(`Học được kỹ năng ${d.zh} (${d.vi}) · phím ${d.key} hoặc giữ T nói ${d.zh}`); }
    return { reply: out.reply, pending: out.pending };
  },

  merchantTalk(text) {
    const s = get();
    const out = merchantStep(text, s.stall.coins);
    if (!out) return null;
    if (out.potions) {
      const keyItems = { ...s.keyItems, yaoshui: (s.keyItems.yaoshui ?? 0) + out.potions };
      const progress = { ...progressOf(s), stall: { ...s.stall, coins: s.stall.coins + out.coins }, keyItems };
      saveJson(SAVE_KEY, progress);
      set(progress);
      get().meetWord('药水');
    }
    return out.reply;
  },
  pharmacyTalk(text) {
    const s = get();
    const out = pharmacyStep(text, s.bag, GATHERS);
    if (!out) return null;
    if (out.coins || out.potions || out.bag !== s.bag) {
      const keyItems = out.potions ? { ...s.keyItems, yaoshui: (s.keyItems.yaoshui ?? 0) + out.potions } : s.keyItems;
      const progress = { ...progressOf(s), bag: out.bag, stall: { ...s.stall, coins: s.stall.coins + out.coins }, keyItems };
      saveJson(SAVE_KEY, progress);
      set(progress);
      if (out.potions) get().meetWord('药水');
    }
    return out.reply;
  },
  drinkPotion() {
    const s = get();
    if (!(s.keyItems.yaoshui > 0) || fighter.dead) { s.showToast('Không có 药水. Mua ở 商人 (đi dọc phố ban ngày): 我要两瓶药水'); return false; }
    const keyItems: Record<string, number> = { ...s.keyItems, yaoshui: s.keyItems.yaoshui - 1 };
    if (keyItems.yaoshui <= 0) delete keyItems.yaoshui;
    const progress = { ...progressOf(s), keyItems };
    saveJson(SAVE_KEY, progress);
    set(progress);
    const n = Math.round(fighter.maxHp * POTION.heal);
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + n);
    fighter.healAt = clock.now;
    addFloat({ x: player.pos.x, y: player.pos.y + 2.2, z: player.pos.z, text: `喝药水 +${n}`, color: '#7dff8a' });
    return true;
  },

  smithTalk(text) {
    const s = get();
    const out = smithStep(text, s.stall.coins, s.gear, GEAR, { ...s.bag, ...s.keyItems });
    const keyItems = { ...s.keyItems };
    if (out.sold) { keyItems[out.sold] = (keyItems[out.sold] ?? 0) - 1; if (keyItems[out.sold] <= 0) delete keyItems[out.sold]; }
    const progress = { ...progressOf(s), stall: { ...s.stall, coins: s.stall.coins + out.coins }, gear: out.gear, keyItems };
    saveJson(SAVE_KEY, progress);
    set(progress);
    const bought = out.gear.owned.find((id) => !s.gear.owned.includes(id));
    if (bought) { const g = GEAR.find((x) => x.id === bought)!; get().meetWord(g.zh); s.showToast(`Mua ${g.zh} (${g.vi})${g.atk ? ` · công +${g.atk}` : ''}${g.def ? ` · thủ +${g.def}` : ''}`); }
    if (out.sold) s.showToast(`Bán ${BUYBACK[out.sold].zh} · +${out.coins} xu`);
    return out.reply;
  },
  equipGear(id) {
    const s = get();
    const g = GEAR.find((x) => x.id === id);
    if (!g || !s.gear.owned.includes(id)) return;
    const equip = { ...s.gear.equip };
    if (equip[g.slot] === id) delete equip[g.slot]; else equip[g.slot] = id;
    const progress = { ...progressOf(s), gear: { ...s.gear, equip } };
    saveJson(SAVE_KEY, progress);
    set(progress);
  },

  missionTalk(npcId, text, intent) {
    const s = get();
    const out = missionStep(MISSIONS, s.missions, npcId, text, intent, s.kills, { ...s.bag, ...s.keyItems }, thingName);
    if (!out) return null;
    const bag = { ...s.bag };
    const keyItems = { ...s.keyItems };
    for (const [id, n] of Object.entries(out.delta)) {
      const target = isBagItem(id) ? bag : keyItems;
      target[id] = (target[id] ?? 0) + n;
      if (target[id] <= 0) delete target[id];
    }
    const before = levelFromXp(s.xp);
    const xp = s.xp + out.xp;
    const stall = out.coins ? { ...s.stall, coins: s.stall.coins + out.coins } : s.stall;
    const progress = { ...progressOf(s), stall, xp, bag, keyItems, missions: out.missions };
    saveJson(SAVE_KEY, progress);
    set(progress);
    const def = MISSIONS.find((d) => out.missions[d.id] !== s.missions[d.id]);
    if (out.event === 'accepted' && def) s.showToast(`Nhận nhiệm vụ: ${def.titleZh} · ${def.title}`);
    if (out.event === 'completed' && def) {
      get().addFriend(def.giver, 3);
      const after = levelFromXp(xp);
      s.showToast(`Xong nhiệm vụ: ${def.titleZh} · +${out.coins} xu · +${out.xp} XP${after > before ? ` · Lên cấp ${after}!` : ''}`);
    }
    return out.reply;
  },

  combatReward(loot, monsterZh) {
    const s = get();
    const keyItems = { ...s.keyItems };
    const bag = { ...s.bag };
    const names: string[] = [];
    for (const [id, n] of Object.entries(loot.items)) {
      const target = GATHERS.some((g) => g.id === id) ? bag : keyItems;
      target[id] = (target[id] ?? 0) + n;
      names.push(`${KEY_ITEMS[id]?.hanzi ?? GATHERS.find((g) => g.id === id)?.hanzi ?? id} ×${n}`);
    }
    const before = levelFromXp(s.xp);
    const xp = s.xp + loot.xp;
    const stall = { ...s.stall, coins: s.stall.coins + loot.gold };
    const progress = { ...progressOf(s), stall, xp, keyItems, bag };
    saveJson(SAVE_KEY, progress);
    set(progress);
    get().meetWord(monsterZh);
    for (const id of Object.keys(loot.items)) if (KEY_ITEMS[id]) get().meetWord(KEY_ITEMS[id].hanzi);
    const after = levelFromXp(xp);
    playSfx(after > before ? 'levelup' : 'coin');
    s.showToast(`Nhặt: ${[...names, `${loot.gold} xu`, `${loot.xp} XP`].join(' · ')}${after > before ? ` · Lên cấp ${after}!` : ''}`);
  },

  showToast(text) {
    const id = Date.now();
    set({ toast: { text, id } });
    setTimeout(() => { if (get().toast?.id === id) set({ toast: null }); }, 5000);
  },

  resetProgress() {
    saveJson(SAVE_KEY, freshProgress);
    set({ ...freshProgress, taken: {} });
  },

  setNearSpot(nearSpot) { if (get().nearSpot !== nearSpot) set({ nearSpot }); },
  nearChest: null,
  setNearChest(nearChest) { if (get().nearChest !== nearChest) set({ nearChest }); },
  chestTalk(text) {
    const s = get();
    if (!s.nearChest) return null;
    const out = openChestStep(TREASURES, s.chests ?? [], s.nearChest, text);
    if (!out) return null;
    if (out.opened !== (s.chests ?? [])) {
      const keyItems = out.potions ? { ...s.keyItems, yaoshui: (s.keyItems.yaoshui ?? 0) + out.potions } : s.keyItems;
      const bag = out.item ? addToBag(s.bag, out.item, out.n) : s.bag;
      const progress = { ...progressOf(s), chests: out.opened, keyItems, bag, stall: { ...s.stall, coins: s.stall.coins + out.coins }, xp: s.xp + 20 };
      saveJson(SAVE_KEY, progress);
      set({ ...progress, nearChest: null });
      get().meetWord('打开');
      if (out.word) get().meetWord(out.word);
      get().meetWord('宝箱');
      playSfx('coin');
    }
    return out.reply;
  },

  tickHunger(dt) {
    const s = get();
    const hunger = tickHunger(s.hunger, dt);
    if (Math.abs(hunger - s.hunger) < 1e-6) return;
    if (s.hunger >= HUNGER_LOW && hunger < HUNGER_LOW) s.showToast('Bạn đang đói! Mua đồ ăn ở quầy 王记早点 rồi nói 我要吃包子 để ăn.');
    if (s.hunger > 0 && hunger <= 0) s.showToast('Đói lả: đi chậm hẳn. Hãy ăn gì đó!');
    set({ hunger });
    // Lưu thưa: mỗi khi qua một mốc nguyên
    if (Math.floor(hunger) !== Math.floor(s.hunger)) saveJson(SAVE_KEY, progressOf({ ...s, hunger }));
  },

  eatItem(itemId) {
    const s = get();
    const r = eatFood(s.hunger, s.inventory, ITEMS, itemId);
    const it = ITEMS.find((i) => i.id === r.itemId);
    if (!r.ok) {
      if (r.reason === 'full') return { zh: '你已经吃饱了。', vi: 'Bạn no rồi.', mood: 'neutral' };
      if (r.reason === 'not_food') return { zh: '这个不能吃。', vi: 'Cái này không ăn được.', mood: 'confused' };
      return it
        ? { zh: `你没有${it.hanzi}。`, vi: `Bạn không có ${it.vi} trong túi. Mua ở quầy 王记早点 trước.`, mood: 'confused' }
        : { zh: '你没有吃的。', vi: 'Bạn không có gì để ăn. Mua ở quầy 王记早点 trước.', mood: 'confused' };
    }
    const progress = { ...progressOf(s), hunger: r.hunger, inventory: r.inventory };
    saveJson(SAVE_KEY, progress);
    set(progress);
    return { zh: `你吃了${it!.measure === '杯' ? '一杯' : it!.measure === '份' ? '一份' : '一个'}${it!.hanzi}。好吃！`, vi: `Bạn đã ăn ${it!.vi}. Ngon! (no +${it!.food})`, mood: 'happy' };
  },

  pick(key) {
    const s = get();
    const [id] = key.split(':');
    const g = GATHERS.find((x) => x.id === id)!;
    const bag = addToBag(s.bag, id);
    const job = JOBS.find((j) => j.id === s.jobs.active);
    const progress = { ...progressOf(s), bag };
    saveJson(SAVE_KEY, progress);
    set({ ...progress, taken: { ...s.taken, [key]: Date.now() + RESPAWN_MS }, nearSpot: null });
    get().meetWord(g.hanzi);
    get().boardEvent({ kind: 'pick', item: id });
    const n = bag[id];
    const need = job ? jobNeeds(job).find((x) => x.item === id) : undefined;
    const counter = need ? ` (${Math.min(n, need.count)}/${need.count})` : '';
    if (job && need && n === need.count && jobReady(job, bag)) s.showToast(`Đủ đồ rồi! Quay về gặp 王奶奶, nói 找到了 (zhǎodào le).`);
    return { zh: `${g.hanzi}！你采了一${g.measure}${g.hanzi}。`, vi: `${g.vi}! Bạn đã hái 1 ${g.vi} (一${g.measure}${g.hanzi}). Trong giỏ: ${n}${counter}`, mood: 'happy' };
  },

  storyTalk(npcId, text, intent) {
    const s = get();
    if (!currentStep(s.story, STORY, s.jobs.done)) return null;
    const out = storyStep(s.story, STORY, npcId, text, intent, { ...s.bag, ...s.keyItems });
    if (!out) return null;
    if (out.start) {
      const game = out.start as 'shop' | 'riddle';
      setTimeout(() => get().openMinigame(game), 1600);
      return out.reply;
    }
    const bag = { ...s.bag };
    const keyItems = { ...s.keyItems };
    for (const [id, n] of Object.entries(out.delta)) {
      const target = GATHERS.some((g) => g.id === id) ? bag : keyItems;
      target[id] = (target[id] ?? 0) + n;
      if (target[id] <= 0) delete target[id];
    }
    const before = levelFromXp(s.xp);
    const xp = s.xp + out.xp;
    const stall = out.coins ? { ...s.stall, coins: s.stall.coins + out.coins } : s.stall;
    const progress = { ...progressOf(s), stall, xp, bag, keyItems, story: out.at };
    saveJson(SAVE_KEY, progress);
    set(progress);
    if (out.advanced) {
      const after = levelFromXp(xp);
      const next = STORY[out.at];
      s.showToast(
        `Xong: ${STORY[s.story].title}` + (out.coins ? ` · +${out.coins} xu` : '') + (out.xp ? ` · +${out.xp} XP` : '') +
          (after > before ? ` · Lên cấp ${after}!` : '') + (next ? ` · Tiếp: ${next.title}` : ' · Hết hồi 1, còn tiếp!'),
      );
    }
    return out.reply;
  },

  askWhere(text) {
    if (!isAskWhere(text)) return null;
    let place = findPlace(text, PLACES);
    if (!place) {
      // Hỏi người: tìm NPC theo tên
      const npcs = npcsForWhere();
      const n = npcs.find((x) => text.includes(x.name));
      const live = n ? npcPositions.get(n.id) : undefined;
      if (n && live) place = { id: n.id, names: [n.name], zh: n.name, vi: n.nameVi, x: live.x, z: live.z };
      else if (n?.position) place = { id: n.id, names: [n.name], zh: n.name, vi: n.nameVi, x: n.position[0], z: n.position[2] };
    }
    if (!place) return { zh: '你找哪儿？', vi: 'Bạn tìm chỗ nào? Ví dụ: 药店在哪儿？ 茶馆在哪儿？ 孙爷爷在哪儿？', mood: 'asking' };
    set({ guide: { x: place.x, z: place.z, until: Date.now() + 25_000 } });
    return directionReply(place, player.pos.x, player.pos.z, cam.yaw);
  },

  nearFarm: null,
  setNearFarm(nearFarm) { if (get().nearFarm !== nearFarm) set({ nearFarm }); },
  nearWater: false,
  setNearWater(nearWater) { if (get().nearWater !== nearWater) set({ nearWater }); },
  fishing: idleFish,
  farmTalk(text) {
    const s = get();
    if (!s.nearFarm) return null;
    const spot: FarmSpot = s.nearFarm.startsWith('plot:') ? { kind: 'plot', index: Number(s.nearFarm.slice(5)) } : { kind: s.nearFarm as 'coop' | 'cow' };
    const out = farmCommand(text, spot, s.farm, s.bag, Date.now());
    if (out.ok) {
      const progress = { ...progressOf(s), farm: out.farm, bag: out.bag };
      saveJson(SAVE_KEY, progress);
      set(progress);
      playSfx(out.got ? 'coin' : 'correct');
      if (out.got) { const g = BAG_DEFS.find((x) => x.id === out.got!.id); if (g) get().meetWord(g.hanzi); }
      for (const w of ['种', '浇水', '收']) if (text.includes(w)) get().meetWord(w);
    }
    return out.reply;
  },
  fishVoice(text) {
    const s = get();
    const now = Date.now();
    if (s.fishing.phase !== 'idle') {
      const out = pullLine(s.fishing, text, now, Math.random());
      set({ fishing: out.st });
      if (out.fish) {
        const g = PRODUCE.find((x) => x.id === out.fish)!;
        const bag = addToBag(s.bag, g.id);
        const progress = { ...progressOf(s), bag };
        saveJson(SAVE_KEY, progress);
        set(progress);
        playSfx('coin');
        get().meetWord('鱼');
        get().boardEvent({ kind: 'pick', item: g.id });
        return { ...out.reply, zh: `拉！钓到了一条${g.hanzi}！`, vi: `Kéo! Câu được một con ${g.vi} (一条${g.hanzi}). Trong giỏ: ${bag[g.id]}` };
      }
      playSfx(out.st.phase === 'idle' ? 'wrong' : 'correct');
      return out.reply;
    }
    if (!s.nearWater || !saysCast(text)) return null;
    const out = castLine(now, Math.random(), (s.bag.yugan ?? 0) > 0);
    set({ fishing: out.st });
    if (out.st.phase === 'wait') get().meetWord('钓鱼');
    return out.reply;
  },
  fishTick(now) {
    const s = get();
    if (s.fishing.phase === 'idle') return;
    if (!s.nearWater && s.fishing.phase === 'wait') { set({ fishing: idleFish }); s.showToast('Rời bờ nước: thu câu.'); return; }
    const t = tickFish(s.fishing, now);
    if (t.event) set({ fishing: t.st });
    if (t.event === 'bite') { playSfx('hit'); s.showToast('鱼上钩了！Cá cắn câu! Giữ T nói 拉 (lā)!'); }
    if (t.event === 'escaped') s.showToast('鱼跑了… Cá chạy mất. Nói 钓鱼 để thả câu lại.');
  },
  tradeWith(npcId, text) {
    const def = TRADERS[npcId];
    if (!def) return null;
    const s = get();
    const out = tradeTalk(text, def, BAG_DEFS, s.stall.coins, s.bag);
    if (!out) return null;
    if (out.changed) {
      const progress = { ...progressOf(s), stall: { ...s.stall, coins: out.coins }, bag: out.bag };
      saveJson(SAVE_KEY, progress);
      set(progress);
      playSfx('coin');
      for (const g of BAG_DEFS) if ((out.bag[g.id] ?? 0) > (s.bag[g.id] ?? 0)) get().meetWord(g.hanzi);
    }
    return out.reply;
  },
  giftTalk(npcId, text) {
    const s = get();
    const g = giftIn(text, s.bag, BAG_DEFS);
    if (!g) return null;
    if (g === 'none') return { zh: '你想送我什么？', vi: 'Bạn muốn tặng gì? Nói 送你 + tên món có trong giỏ, ví dụ 送你一个鸡蛋.', mood: 'asking' };
    const out = giveGift(s.friendship, FRIENDS.find((f) => f.npc === npcId), npcId, g, s.bag, today());
    const stall = out.reward ? { ...s.stall, coins: s.stall.coins + out.reward.coins } : s.stall;
    const progress = { ...progressOf(s), friendship: out.f, bag: out.bag, stall, xp: s.xp + (out.reward?.xp ?? 0) };
    saveJson(SAVE_KEY, progress);
    set(progress);
    if (out.gained) playSfx('correct');
    get().meetWord('送');
    if (out.reward) s.showToast(`Xong việc nhờ của bạn thân · +${out.reward.coins} xu · +${out.reward.xp} XP`);
    else if (out.levelUp != null) s.showToast(`Thân thiết hơn: ${FRIEND_LEVELS[out.levelUp].zh} (${FRIEND_LEVELS[out.levelUp].vi})`);
    return out.reply;
  },
  greetNpc(npcId) {
    const s = get();
    if (!FRIENDS.some((f) => f.npc === npcId) && !TRADERS[npcId] && npcId !== 'wangnainai') return;
    const out = greetDaily(s.friendship, npcId, today());
    if (!out.gained) return;
    const progress = { ...progressOf(s), friendship: out.f };
    saveJson(SAVE_KEY, progress);
    set(progress);
    if (out.levelUp != null) s.showToast(`Thân thiết hơn: ${FRIEND_LEVELS[out.levelUp].zh} (${FRIEND_LEVELS[out.levelUp].vi})`);
  },
  friendOpening(npcId) {
    const s = get();
    const def = FRIENDS.find((f) => f.npc === npcId);
    const req = pendingRequest(s.friendship, def);
    if (!req) return null;
    if (!s.friendship.asked.includes(npcId)) {
      const progress = { ...progressOf(s), friendship: { ...s.friendship, asked: [...s.friendship.asked, npcId] } };
      saveJson(SAVE_KEY, progress);
      set(progress);
    }
    const g = BAG_DEFS.find((x) => x.id === req.item)!;
    return { ...req.ask, mood: 'asking', tip: `Có ${g.hanzi} trong giỏ thì nói: 送你${req.count === 1 ? '一' : '两'}${g.measure}${g.hanzi}` };
  },
  addFriend(npcId, n) {
    const s = get();
    const out = addPoints(s.friendship, npcId, n);
    const progress = { ...progressOf(s), friendship: out.f };
    saveJson(SAVE_KEY, progress);
    set(progress);
    if (out.levelUp != null) setTimeout(() => get().showToast(`Thân thiết hơn với NPC: ${FRIEND_LEVELS[out.levelUp!].zh} (${FRIEND_LEVELS[out.levelUp!].vi})`), 1500);
  },

  jobIntent(intent) {
    const s = get();
    const out = jobStep(s.jobs, s.bag, intent, JOBS, GATHERS);
    const before = levelFromXp(s.xp);
    const xp = s.xp + out.xp;
    const stall = out.coins ? { ...s.stall, coins: s.stall.coins + out.coins } : s.stall;
    const progress = { ...progressOf(s), stall, xp, bag: out.bag, jobs: out.js };
    saveJson(SAVE_KEY, progress);
    set(progress);
    if (out.js.done > s.jobs.done) get().addFriend('wangnainai', 3);
    if (out.coins) {
      const after = levelFromXp(xp);
      s.showToast(`+${out.coins} xu${out.xp ? `, +${out.xp} XP` : ''}` + (after > before ? ` · Lên cấp ${after}!` : ''));
    }
    return out.reply;
  },
}));

export { HUNGER_MAX };
/** Có hiện pinyin, nghĩa hay không (giữ Tab hoặc bật trong cài đặt) */
export const selectReveal = (s: GameState) => s.reveal || s.settings.alwaysReveal;

export const selectLevel = (s: GameState) => levelFromXp(s.xp);

export function lockedBridges(level: number): string[] {
  return AREAS.filter((a) => a.bridge && a.requiredLevel > level).map((a) => a.bridge!);
}


function npcsForWhere() { return npcsJson as { id: string; name: string; nameVi: string; position?: number[] }[]; }
setSfxEnabled(useGame.getState().settings.sound !== false);
