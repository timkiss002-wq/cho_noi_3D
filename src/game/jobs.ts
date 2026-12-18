import type { Intent } from '../nlu/matcher';
import type { GatherDef } from '../nlu/gather';
import { numZh, type Reply } from './stall';

export interface JobDef {
  id: string; giver: string; item: string; count: number; reward: number; xp: number;
  /** Việc nhiều món: thêm các món khác ngoài item/count (黄色的草药 + 蓝色的花) */
  also?: { item: string; count: number }[];
  offer: { zh: string; vi: string }; where: { zh: string; vi: string };
}

/** Mọi món một việc cần. */
export function jobNeeds(j: JobDef): { item: string; count: number }[] {
  return [{ item: j.item, count: j.count }, ...(j.also ?? [])];
}

/** Đủ đồ để giao chưa. */
export function jobReady(j: JobDef, bag: Bag): boolean {
  return jobNeeds(j).every((n) => (bag[n.item] ?? 0) >= n.count);
}

/** Câu mở đầu khi người chơi quay lại gặp bà (theo kịch bản: 你找到草了吗？ → 找到了). */
export function jobOpening(js: JobState, bag: Bag, jobs: JobDef[], gathers: GatherDef[]): Reply | null {
  const j = jobs.find((x) => x.id === js.active);
  if (!j) return null;
  const names = jobNeeds(j).map((n) => gathers.find((g) => g.id === n.item)!);
  const zh = names.map((g) => g.hanzi).join('和');
  const vi = names.map((g) => g.vi).join(' và ');
  if (jobReady(j, bag)) return { zh: `你找到${zh}了吗？`, vi: `Cháu tìm được ${vi} chưa?`, mood: 'asking', tip: 'Trả lời: 找到了 (zhǎodào le) hoặc 给你 (gěi nǐ).' };
  return { zh: `${zh}找到了吗？${j.where.zh}`, vi: `Tìm được ${vi} chưa? ${j.where.vi}`, mood: 'asking' };
}

/** Túi đồ hái được: id cây → số lượng. */
export type Bag = Record<string, number>;

export interface JobState {
  /** Việc đang làm (đã nhận) */
  active: string | null;
  /** Việc vừa được bà đề nghị, chờ người chơi đồng ý */
  offer: string | null;
  /** Lượt giao việc kế tiếp (xoay vòng qua danh sách việc) */
  next: number;
  /** Số việc đã xong */
  done: number;
}

export const initialJobs: JobState = { active: null, offer: null, next: 0, done: 0 };

export interface JobOut { js: JobState; bag: Bag; reply: Reply; coins: number; xp: number }

export function addToBag(bag: Bag, id: string, n = 1): Bag {
  return { ...bag, [id]: (bag[id] ?? 0) + n };
}

function take(bag: Bag, id: string, n: number): Bag {
  const b = { ...bag, [id]: (bag[id] ?? 0) - n };
  if (b[id] <= 0) delete b[id];
  return b;
}

function cnt(n: number, g: GatherDef) {
  return `${numZh(n)}${g.measure}${g.hanzi}`;
}

/**
 * Luật nói chuyện với người giao việc (王奶奶). Thuần, không phụ thuộc React.
 * - Chưa có việc: chào/hỏi → bà đề nghị việc; 好的 → nhận việc và chỉ chỗ hái.
 * - Đang có việc: 给你 / 就这些 / 我想卖 → đủ thì trả xu, thiếu thì nói còn thiếu bao nhiêu.
 * - Không có việc mà túi có đồ: 我想卖 → bà mua theo giá từng cây.
 */
export function jobStep(js: JobState, bag: Bag, intent: Intent, jobs: JobDef[], gathers: GatherDef[]): JobOut {
  const G = (id: string) => gathers.find((g) => g.id === id)!;
  const none = { coins: 0, xp: 0 };
  const active = jobs.find((j) => j.id === js.active);

  if (intent.type === 'ask_price') {
    const lines = gathers.map((g) => `${g.hanzi}${g.price}块一${g.measure}`).join('，');
    return { js, bag, ...none, reply: { zh: `我买${lines}。`, vi: `Bà mua: ${gathers.map((g) => `${g.vi} ${g.price} xu/${g.measure}`).join(', ')}.`, mood: 'happy' } };
  }

  if (active) {
    const needs = jobNeeds(active);
    const ready = jobReady(active, bag);
    if (intent.type === 'done' || intent.type === 'sell' || intent.type === 'thanks' && ready) {
      if (ready) {
        let nb = bag;
        for (const n of needs) nb = take(nb, n.item, n.count);
        const nj: JobState = { ...js, active: null, offer: null, done: js.done + 1 };
        return {
          js: nj, bag: nb, coins: active.reward, xp: active.xp,
          reply: { zh: `太好了！给你${numZh(active.reward)}个金币。`, vi: `Tốt quá! Bà cho cháu ${active.reward} đồng vàng (金币).`, mood: 'happy' },
        };
      }
      const miss = needs.filter((n) => (bag[n.item] ?? 0) < n.count);
      return {
        js, bag, ...none,
        reply: {
          zh: miss.map((n) => { const g = G(n.item); const have = bag[n.item] ?? 0; return `你有${have === 0 ? '零' : numZh(have)}${g.measure}${g.hanzi}，我要${cnt(n.count, g)}`; }).join('；') + '。',
          vi: miss.map((n) => `mới có ${bag[n.item] ?? 0}/${n.count} ${G(n.item).vi}`).join('; ') + '.', mood: 'asking',
          tip: `Đi hái thêm: đến gần cây, giữ T và nói "${G(miss[0].item).hanzi}".`,
        },
      };
    }
    if (intent.type === 'cancel') {
      return { js: { ...js, active: null, offer: null }, bag, ...none, reply: { zh: '没关系，下次吧。', vi: 'Không sao, lần sau nhé.', mood: 'neutral' } };
    }
    return {
      js, bag, ...none,
      reply: { zh: `我要${needs.map((n) => cnt(n.count, G(n.item))).join('和')}。${active.where.zh}`, vi: `Bà cần ${needs.map((n) => `${n.count} ${G(n.item).vi}`).join(' và ')}. ${active.where.vi}`, mood: 'asking',
        tip: ready ? 'Cháu đủ rồi! Nói 找到了 hoặc 给你 (gěi nǐ) để giao.' : undefined },
    };
  }

  // Chưa có việc
  if (intent.type === 'sell' || intent.type === 'done') {
    const sellable = gathers.filter((g) => (bag[g.id] ?? 0) > 0);
    if (sellable.length) {
      const coins = sellable.reduce((s, g) => s + bag[g.id] * g.price, 0);
      const nb = { ...bag };
      for (const g of sellable) delete nb[g.id];
      return { js, bag: nb, coins, xp: 0, reply: { zh: `好，我都买了。一共${numZh(coins)}块。`, vi: `Được, bà mua hết. Tổng ${coins} xu.`, mood: 'happy' } };
    }
  }

  const offered = jobs.find((j) => j.id === js.offer);
  if (offered && intent.type === 'accept') {
    return {
      js: { ...js, active: offered.id, offer: null, next: (jobs.indexOf(offered) + 1) % jobs.length }, bag, ...none,
      reply: { zh: `太好了！${offered.where.zh}`, vi: `Tốt quá! ${offered.where.vi}`, mood: 'happy',
        tip: `Đến gần cây, giữ T và nói tên: "${G(offered.item).hanzi}".` },
    };
  }
  if (offered && intent.type === 'cancel') {
    return { js: { ...js, offer: null }, bag, ...none, reply: { zh: '好吧，没关系。', vi: 'Thôi được, không sao.', mood: 'neutral' } };
  }
  const job = offered ?? jobs[js.next % jobs.length];
  return {
    js: { ...js, offer: job.id }, bag, ...none,
    reply: { zh: job.offer.zh, vi: job.offer.vi, mood: 'asking', tip: 'Đồng ý thì nói 好的 (hǎo de) hoặc 可以 (kěyǐ).' },
  };
}
