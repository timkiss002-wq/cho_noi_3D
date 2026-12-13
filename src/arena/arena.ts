import { ARENA_CENTER } from '../environments/layout';
import type { MonsterDef } from '../combat/combat';
import { saysAny } from '../nlu/phrase';

/** Sàn đấu trên 天空之城 (đảo D) */
export const ARENA = { x: ARENA_CENTER.x, z: ARENA_CENTER.z, r: 4.2, y: 6 };
/** Rời xa tâm sàn quá mức này là bỏ cuộc */
export const ARENA_LEAVE = 7.5;

export interface ArenaProgress { duels: string[]; pk: number[] }
export const freshArena = (): ArenaProgress => ({ duels: [], pk: [] });

export interface PkTier { tier: number; zh: string; vi: string; maxHsk: number; seconds: number; coins: number }
export const PK_TIERS: PkTier[] = [
  { tier: 1, zh: '初级', vi: 'sơ cấp (HSK 1–2)', maxHsk: 2, seconds: 10, coins: 8 },
  { tier: 2, zh: '中级', vi: 'trung cấp (tới HSK 3)', maxHsk: 3, seconds: 9, coins: 15 },
  { tier: 3, zh: '高级', vi: 'cao cấp (tới HSK 6)', maxHsk: 6, seconds: 8, coins: 30 },
];
export const DUEL_BONUS: Record<number, number> = { 1: 10, 2: 25, 3: 60 };

type Mood = 'happy' | 'neutral' | 'asking' | 'confused';
export interface ArenaReply { zh: string; vi: string; mood: Mood; tip?: string }
export type ArenaAction = { kind: 'duel'; id: string } | { kind: 'pk'; tier: number } | null;

const PK_ASK = /PK|pk|词语|比词|单词|词汇|生词/;
const DUEL_ASK = /挑战|比赛|比武|打擂|对打|打架|决斗/;

/** Đối thủ đấu trường theo bậc */
export function arenaFoes(defs: MonsterDef[]): MonsterDef[] {
  return defs.filter((d) => d.arena).sort((a, b) => a.arena! - b.arena!);
}

/** Nói với 擂主: thách đấu (我要挑战士兵) hoặc đấu từ vựng (我要比词语 / 词语PK). */
export function arenaTalk(text: string, st: ArenaProgress, defs: MonsterDef[]): { reply: ArenaReply; action: ArenaAction } | null {
  const foes = arenaFoes(defs);
  const t = text.replace(/\s/g, '');
  const wantsPk = PK_ASK.test(t) || saysAny(t, ['词语', '比词']);
  const named = foes.find((f) => t.includes(f.zh) || saysAny(t, [f.zh]));
  const wantsDuel = !wantsPk && (DUEL_ASK.test(t) || saysAny(t, ['挑战', '比赛']) || !!named);
  if (wantsPk) {
    const next = PK_TIERS.find((p) => !st.pk.includes(p.tier)) ?? PK_TIERS[PK_TIERS.length - 1];
    const asked = /高级|高/.test(t) ? 3 : /中级|中/.test(t) ? 2 : /初级|初/.test(t) ? 1 : next.tier;
    const tier = PK_TIERS.find((p) => p.tier === asked)!;
    if (tier.tier > 1 && !st.pk.includes(tier.tier - 1)) {
      return { reply: { zh: `先赢${PK_TIERS[tier.tier - 2].zh}的比赛。`, vi: `Thắng bậc ${PK_TIERS[tier.tier - 2].vi} trước đã.`, mood: 'neutral' }, action: null };
    }
    return {
      reply: { zh: `好！${tier.zh}词语PK。我说意思，你说汉语。准备好了吗？`, vi: `Được! Đấu từ vựng ${tier.vi}: tôi đưa nghĩa tiếng Việt, bạn nói từ tiếng Trung trước khi hết giờ. Bấm “Vào trận”.`, mood: 'asking' },
      action: { kind: 'pk', tier: tier.tier },
    };
  }
  if (wantsDuel) {
    const next = foes.find((f) => !st.duels.includes(f.id)) ?? foes[foes.length - 1];
    const foe = named ?? next;
    const prev = foes.find((f) => f.arena === foe.arena! - 1);
    if (prev && !st.duels.includes(prev.id)) {
      return { reply: { zh: `你还不能挑战${foe.zh}。先打败${prev.zh}。`, vi: `Chưa thách đấu ${foe.zh} được. Hãy thắng ${prev.zh} (${prev.vi}) trước.`, mood: 'neutral' }, action: null };
    }
    return {
      reply: { zh: `好！${foe.zh}，上台！比赛开始！`, vi: `Được! ${foe.zh} (${foe.vi}, Lv ${foe.level}) lên sàn. Đóng hội thoại (Esc) rồi đánh trong vòng tròn; chạy ra khỏi sàn là thua.`, mood: 'happy' },
      action: { kind: 'duel', id: foe.id },
    };
  }
  return null;
}
