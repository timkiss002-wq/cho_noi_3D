import type { Reply } from '../game/stall';
import { syllables } from '../nlu/pinyin';
import { sylOf } from '../nlu/phrase';

/**
 * Câu cá ở bờ sông 河边 (và hồ): giữ T nói 钓鱼 để thả câu → chờ cá cắn → khi thấy 鱼上钩了 nói 拉 thật nhanh.
 * Trạng thái thuần, thời gian mili giây.
 */
export type FishPhase = 'idle' | 'wait' | 'bite';
export interface FishState { phase: FishPhase; biteAt: number; until: number }
export const idleFish: FishState = { phase: 'idle', biteAt: 0, until: 0 };

export const BITE_WINDOW = 5000;

export const FISH_TABLE: { id: string; p: number }[] = [
  { id: 'xiaoyu', p: 0.6 }, { id: 'dayu', p: 0.3 }, { id: 'jinyu', p: 0.1 },
];

export function pickFish(r: number): string {
  let acc = 0;
  for (const f of FISH_TABLE) { acc += f.p; if (r < acc) return f.id; }
  return FISH_TABLE[0].id;
}

export const saysCast = (t: string) => /钓/.test(t) || sylOf(t).join(' ').includes('diao yu');
/** 拉 (lā), 快拉, 拉上来 — máy hay nghe thành 啦/la */
export const saysPull = (t: string) => /拉|啦/.test(t) || sylOf(t).includes(syllables('拉')[0]);

export function cast(now: number, rnd: number, hasRod: boolean): { st: FishState; reply: Reply } {
  if (!hasRod) return { st: idleFish, reply: { zh: '你没有鱼竿。', vi: 'Bạn chưa có cần câu (鱼竿). Mua ở 李师傅 bên sông: 我要买鱼竿.', mood: 'confused' } };
  return { st: { phase: 'wait', biteAt: now + 3000 + rnd * 4000, until: 0 }, reply: { zh: '钓鱼！等一等……', vi: 'Thả câu! Chờ cá cắn… Khi thấy 鱼上钩了, giữ T nói 拉 (lā)!', mood: 'neutral' } };
}

/** Cập nhật theo thời gian: tới giờ cá cắn → 'bite'; quá cửa sổ → cá chạy. */
export function tickFish(st: FishState, now: number): { st: FishState; event: 'bite' | 'escaped' | null } {
  if (st.phase === 'wait' && now >= st.biteAt) return { st: { phase: 'bite', biteAt: st.biteAt, until: now + BITE_WINDOW }, event: 'bite' };
  if (st.phase === 'bite' && now > st.until) return { st: idleFish, event: 'escaped' };
  return { st, event: null };
}

export function pull(st: FishState, text: string, now: number, rnd: number): { st: FishState; fish: string | null; reply: Reply } {
  if (st.phase === 'wait') return { st: idleFish, fish: null, reply: { zh: '太早了！鱼跑了。', vi: 'Sớm quá! Cá sợ chạy mất. Thả câu lại: 钓鱼.', mood: 'confused' } };
  if (st.phase !== 'bite' || now > st.until) return { st: idleFish, fish: null, reply: { zh: '太晚了，鱼跑了。', vi: 'Muộn quá, cá chạy mất.', mood: 'confused' } };
  if (!saysPull(text)) return { st, fish: null, reply: { zh: '快说“拉”！', vi: 'Nói nhanh: 拉 (lā)!', mood: 'asking' } };
  const fish = pickFish(rnd);
  return { st: idleFish, fish, reply: { zh: '拉！钓到了一条鱼！', vi: 'Kéo! Câu được một con cá (一条鱼)!', mood: 'happy' } };
}
