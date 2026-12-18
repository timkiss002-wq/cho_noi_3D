import type { Reply } from '../game/stall';
import { numZh } from '../game/stall';
import { saysAny } from '../nlu/phrase';
import type { Bag } from '../game/jobs';

/**
 * Nông trại 农场: ruộng trồng bằng giọng nói (种 → 浇水 → chờ → 收), chuồng gà (喂鸡 → 鸡蛋), bò (牛奶).
 * Luật thuần, thời gian là mili giây thật (Date.now) để cây vẫn lớn khi tải lại trang.
 */
export interface CropDef { id: string; zh: string; pinyin: string; vi: string; seed: string; growMs: number; yield: number }

export const CROPS: CropDef[] = [
  { id: 'cai', zh: '菜', pinyin: 'cài', vi: 'rau', seed: 'cai_zhongzi', growMs: 60_000, yield: 2 },
  { id: 'xigua', zh: '西瓜', pinyin: 'xīguā', vi: 'dưa hấu', seed: 'xigua_zhongzi', growMs: 120_000, yield: 1 },
];

export interface Plot { crop: string | null; plantedAt: number; wateredAt: number }
export interface FarmState { plots: Plot[]; coopAt: number; cowAt: number }

export const PLOT_COUNT = 6;
/** Nghỉ giữa hai lần lấy trứng / sữa */
export const ANIMAL_COOLDOWN = 90_000;

export const freshFarm = (): FarmState => ({ plots: Array.from({ length: PLOT_COUNT }, () => ({ crop: null, plantedAt: 0, wateredAt: 0 })), coopAt: 0, cowAt: 0 });

export type PlotStage = 'empty' | 'seed' | 'growing' | 'ripe';

export function plotStage(p: Plot, now: number): PlotStage {
  if (!p.crop) return 'empty';
  if (!p.wateredAt) return 'seed';
  const c = CROPS.find((x) => x.id === p.crop)!;
  return now - p.wateredAt >= c.growMs ? 'ripe' : 'growing';
}

/** 0..1 */
export function plotGrowth(p: Plot, now: number): number {
  if (!p.crop || !p.wateredAt) return 0;
  const c = CROPS.find((x) => x.id === p.crop)!;
  return Math.min(1, (now - p.wateredAt) / c.growMs);
}

export type FarmSpot = { kind: 'plot'; index: number } | { kind: 'coop' } | { kind: 'cow' };

export interface FarmOut { farm: FarmState; bag: Bag; reply: Reply; ok: boolean; got?: { id: string; n: number } }

function add(bag: Bag, id: string, n: number): Bag { return { ...bag, [id]: (bag[id] ?? 0) + n }; }
function take(bag: Bag, id: string, n = 1): Bag { const b = { ...bag, [id]: (bag[id] ?? 0) - n }; if (b[id] <= 0) delete b[id]; return b; }

const cropIn = (text: string) => CROPS.slice().sort((a, b) => b.zh.length - a.zh.length).find((c) => saysAny(text, [c.zh]));
const says = (text: string, ws: string[]) => ws.some((w) => text.includes(w)) || saysAny(text, ws);

/** Lệnh giọng nói khi đứng cạnh một ô ruộng / chuồng gà / con bò. */
export function farmCommand(text: string, spot: FarmSpot, st: FarmState, bag: Bag, now: number): FarmOut {
  const no = (reply: Reply): FarmOut => ({ farm: st, bag, reply, ok: false });
  if (spot.kind === 'coop') {
    if (!says(text, ['喂鸡', '鸡', '鸡蛋'])) return no({ zh: '这是鸡。你想喂鸡吗？', vi: 'Đây là gà. Muốn cho gà ăn thì nói: 喂鸡 (wèi jī).', mood: 'asking' });
    const wait = st.coopAt + ANIMAL_COOLDOWN - now;
    if (wait > 0) return no({ zh: '鸡吃饱了。等一下吧。', vi: `Gà no rồi. Chờ khoảng ${Math.ceil(wait / 1000)} giây nữa.`, mood: 'neutral' });
    return { farm: { ...st, coopAt: now }, bag: add(bag, 'jidan', 2), ok: true, got: { id: 'jidan', n: 2 },
      reply: { zh: '咯咯哒！你得到了两个鸡蛋。', vi: 'Cục tác! Bạn nhận được hai quả trứng gà (两个鸡蛋).', mood: 'happy' } };
  }
  if (spot.kind === 'cow') {
    if (!says(text, ['牛奶', '牛'])) return no({ zh: '这是牛。你要牛奶吗？', vi: 'Đây là bò. Muốn lấy sữa thì nói: 牛奶 (niúnǎi).', mood: 'asking' });
    const wait = st.cowAt + ANIMAL_COOLDOWN - now;
    if (wait > 0) return no({ zh: '现在没有牛奶。等一下吧。', vi: `Bây giờ chưa có sữa. Chờ khoảng ${Math.ceil(wait / 1000)} giây nữa.`, mood: 'neutral' });
    return { farm: { ...st, cowAt: now }, bag: add(bag, 'niunai', 1), ok: true, got: { id: 'niunai', n: 1 },
      reply: { zh: '哞——你得到了一杯牛奶。', vi: 'Ụm bò! Bạn nhận được một cốc sữa bò (一杯牛奶).', mood: 'happy' } };
  }
  const i = spot.index;
  const p = st.plots[i];
  const stage = plotStage(p, now);
  const setPlot = (np: Plot) => ({ ...st, plots: st.plots.map((q, k) => (k === i ? np : q)) });
  const crop = p.crop ? CROPS.find((c) => c.id === p.crop)! : null;

  if (says(text, ['浇水', '浇'])) {
    if (stage === 'empty') return no({ zh: '这里还没有种东西。', vi: 'Ô này chưa trồng gì. Trồng trước: 种菜 hoặc 种西瓜.', mood: 'confused' });
    if (stage !== 'seed') return no({ zh: '已经浇水了。', vi: 'Đã tưới rồi, chờ cây lớn nhé.', mood: 'neutral' });
    return { farm: setPlot({ ...p, wateredAt: now }), bag, ok: true,
      reply: { zh: `浇水了！${crop!.zh}会长大。`, vi: `Đã tưới nước! ${crop!.vi} sẽ lớn (khoảng ${Math.round(crop!.growMs / 1000)} giây).`, mood: 'happy' } };
  }
  if (says(text, ['收', '摘'])) {
    if (stage !== 'ripe') {
      return no(stage === 'empty' ? { zh: '这里没有菜。', vi: 'Ô này trống.', mood: 'confused' }
        : stage === 'seed' ? { zh: '先浇水吧。', vi: 'Tưới nước trước đã: 浇水 (jiāo shuǐ).', mood: 'asking' }
        : { zh: `${crop!.zh}还没长大。`, vi: `${crop!.vi} chưa lớn. Chờ thêm chút.`, mood: 'neutral' });
    }
    return { farm: setPlot({ crop: null, plantedAt: 0, wateredAt: 0 }), bag: add(bag, crop!.id, crop!.yield), ok: true, got: { id: crop!.id, n: crop!.yield },
      reply: { zh: `收${crop!.zh}了！${numZh(crop!.yield)}${crop!.id === 'cai' ? '棵' : '个'}${crop!.zh}。`, vi: `Thu hoạch ${crop!.yield} ${crop!.vi}!`, mood: 'happy' } };
  }
  if (says(text, ['种'])) {
    const c = cropIn(text);
    if (stage !== 'empty') return no({ zh: `这里已经有${crop!.zh}了。`, vi: `Ô này đã trồng ${crop!.vi} rồi.`, mood: 'neutral' });
    if (!c) return no({ zh: '你想种什么？种菜还是种西瓜？', vi: 'Trồng gì? 种菜 (trồng rau) hay 种西瓜 (trồng dưa hấu)?', mood: 'asking' });
    if (!(bag[c.seed] > 0)) return no({ zh: `你没有${c.zh}种子。`, vi: `Bạn chưa có hạt giống ${c.vi}. Mua ở 刘大叔: 我要买${c.zh}种子.`, mood: 'confused' });
    return { farm: setPlot({ crop: c.id, plantedAt: now, wateredAt: 0 }), bag: take(bag, c.seed), ok: true,
      reply: { zh: `种${c.zh}了！现在浇水吧。`, vi: `Đã gieo ${c.vi}! Giờ tưới nước: 浇水 (jiāo shuǐ).`, mood: 'happy' } };
  }
  const hint: Record<PlotStage, Reply> = {
    empty: { zh: '这是菜地。你想种什么？', vi: 'Đây là ô ruộng. Nói 种菜 hoặc 种西瓜 (cần hạt giống).', mood: 'asking' },
    seed: { zh: '要浇水。', vi: 'Cần tưới nước: 浇水 (jiāo shuǐ).', mood: 'asking' },
    growing: { zh: `${crop?.zh ?? ''}在长。`, vi: `${crop?.vi ?? ''} đang lớn.`, mood: 'neutral' },
    ripe: { zh: `${crop?.zh ?? ''}长大了！`, vi: `${crop?.vi ?? ''} đã chín! Nói 收 (shōu) để thu hoạch.`, mood: 'happy' },
  };
  return no(hint[stage]);
}
