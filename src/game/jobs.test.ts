import { describe, it, expect } from 'vitest';
import { jobStep, initialJobs, addToBag, type JobDef, type JobState, type Bag } from './jobs';
import { eat, tickHunger, speedFactor, HUNGER_MAX } from './hunger';
import { matchIntent, type ItemDef } from '../nlu/matcher';
import { matchGather, type GatherDef } from '../nlu/gather';
import { groundHeight, pushOut } from '../physics/world';
import { buildPhysics, ISLANDS, RIVER } from '../environments/layout';
import jobsJson from '../data/jobs.json';
import gathersJson from '../data/gatherables.json';
import itemsJson from '../data/items.json';

const jobs = jobsJson as JobDef[];
const gathers = gathersJson as GatherDef[];
const items = itemsJson as (ItemDef & { food?: number })[];

function talk(js: JobState, bag: Bag, text: string) {
  return jobStep(js, bag, matchIntent(text, items).intent, jobs, gathers);
}

describe('ý định mới', () => {
  it('đồng ý / ăn / bán / giao', () => {
    expect(matchIntent('好的', items).intent.type).toBe('accept');
    expect(matchIntent('可以', items).intent.type).toBe('accept');
    expect(matchIntent('没问题', items).intent.type).toBe('accept');
    expect(matchIntent('我要吃包子', items).intent).toEqual({ type: 'eat', itemId: 'baozi' });
    expect(matchIntent('我饿了', items).intent).toEqual({ type: 'eat', itemId: null });
    expect(matchIntent('我想卖草', items).intent.type).toBe('sell');
    expect(matchIntent('给你', items).intent.type).toBe('done');
    // vẫn gọi món bình thường
    expect(matchIntent('我要一个包子', items).intent.type).toBe('order');
  });
});

describe('nói tên cây để hái', () => {
  it('cụm dài nhất thắng', () => {
    expect(matchGather('草', gathers)).toEqual({ id: 'cao', partial: false });
    expect(matchGather('黄色的草药', gathers)).toEqual({ id: 'huangcaoyao', partial: false });
    expect(matchGather('我要采黄色草药', gathers)).toEqual({ id: 'huangcaoyao', partial: false });
    expect(matchGather('蓝色的花', gathers)).toEqual({ id: 'lanhua', partial: false });
  });
  it('nói thiếu thì partial', () => {
    expect(matchGather('草药', gathers)).toEqual({ id: 'huangcaoyao', partial: true });
    expect(matchGather('花', gathers)).toEqual({ id: 'lanhua', partial: true });
  });
  it('nghe gần đúng (sai thanh) vẫn nhận', () => {
    expect(matchGather('曹', gathers)?.id).toBe('cao');
  });
  it('không liên quan thì null', () => {
    expect(matchGather('你好', gathers)).toBeNull();
  });
});

describe('việc của 王奶奶', () => {
  it('chào → đề nghị việc; 好的 → nhận; thiếu → nhắc; đủ → trả xu', () => {
    let r = talk(initialJobs, {}, '你好');
    expect(r.js.offer).toBe('job_cao');
    expect(r.reply.zh).toContain('草');
    r = talk(r.js, {}, '好的');
    expect(r.js.active).toBe('job_cao');
    let bag = addToBag(addToBag({}, 'cao', 2), 'lanhua');
    r = talk(r.js, bag, '给你');
    expect(r.coins).toBe(0);
    expect(r.reply.zh).toBe('你有两棵草，我要五棵草。');
    bag = addToBag(bag, 'cao', 4);
    r = talk(r.js, bag, '给你');
    expect(r.coins).toBe(12);
    expect(r.reply.zh).toContain('给你十二个金币');
    expect(r.xp).toBe(10);
    expect(r.bag).toEqual({ cao: 1, lanhua: 1 });
    expect(r.js.active).toBeNull();
    expect(r.js.done).toBe(1);
    // việc kế tiếp là thảo dược vàng
    r = talk(r.js, r.bag, '你好');
    expect(r.js.offer).toBe('job_huang');
    expect(r.reply.zh).toContain('黄色的草药');
  });
  it('không có việc vẫn bán được đồ hái', () => {
    const r = talk(initialJobs, { cao: 3, huangcaoyao: 1 }, '我想卖草');
    expect(r.coins).toBe(3 * 1 + 3);
    expect(r.bag).toEqual({});
  });
  it('hỏi giá', () => {
    const r = talk(initialJobs, {}, '多少钱');
    expect(r.reply.zh).toContain('草1块一棵');
  });
});

describe('thanh đói', () => {
  it('giảm dần, không âm', () => {
    expect(tickHunger(100, 10)).toBeCloseTo(98);
    expect(tickHunger(1, 100)).toBe(0);
    expect(speedFactor(0)).toBeLessThan(1);
    expect(speedFactor(80)).toBe(1);
  });
  it('ăn món trong túi để hồi', () => {
    const r = eat(50, { baozi: 2 }, items, 'baozi');
    expect(r.ok).toBe(true);
    expect(r.hunger).toBe(75);
    expect(r.inventory).toEqual({ baozi: 1 });
    expect(eat(95, { jiaozi: 1 }, items, 'jiaozi').hunger).toBe(HUNGER_MAX);
    expect(eat(50, {}, items, 'baozi')).toMatchObject({ ok: false, reason: 'none' });
    expect(eat(50, { doujiang: 1 }, items, null)).toMatchObject({ ok: true, itemId: 'doujiang', hunger: 65 });
  });
});

describe('chỗ hái hợp lệ', () => {
  const world = buildPhysics([]);
  for (const g of gathers) {
    for (const [x, z] of g.spots) {
      it(`${g.id} (${x}, ${z}) trên mặt đất, không kẹt trong vật cản hay sông`, () => {
        const gy = groundHeight(x, z, world);
        expect(gy).not.toBeNull();
        const p = pushOut(x, z, 0.3, gy!, world);
        expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(0.05);
        const inRiver = x > RIVER.minX && x < RIVER.maxX && z > RIVER.minZ - 0.3 && z < RIVER.maxZ + 0.3;
        expect(inRiver).toBe(false);
        // đồ làng trên đảo A/V; đồ rừng (蘑菇, 发光的花, 灵芝) trên đảo rừng E/F
        const isl = ISLANDS.filter((i) => Math.hypot(x - i.x, z - i.z) < i.r - 0.6).map((i) => i.id);
        const forest = ['lanmogu', 'faguanghua', 'lingzhi'].includes(g.id);
        expect(isl.some((id) => (forest ? ['E', 'F'] : ['A', 'V']).includes(id))).toBe(true);
      });
    }
  }
});

describe('việc hái đồ rừng', () => {
  it('việc của bà có đồ hái ở rừng E (mở từ đầu), 灵芝 hiếm chỉ ở rừng sâu F', () => {
    const E = ISLANDS.find((i) => i.id === 'E')!;
    const F = ISLANDS.find((i) => i.id === 'F')!;
    for (const j of jobs) {
      const g = gathers.find((x) => x.id === j.item)!;
      expect(g).toBeDefined();
    }
    const mogu = gathers.find((x) => x.id === 'lanmogu')!;
    expect(mogu.spots.every(([x, z]) => Math.hypot(x - E.x, z - E.z) < E.r)).toBe(true);
    const lz = gathers.find((x) => x.id === 'lingzhi')!;
    expect(lz.spots.every(([x, z]) => Math.hypot(x - F.x, z - F.z) < F.r)).toBe(true);
    expect(lz.price).toBeGreaterThan(Math.max(...gathers.filter((x) => x.id !== 'lingzhi').map((x) => x.price)));
  });
  it('nói tên đồ rừng', () => {
    expect(matchGather('蓝色的蘑菇', gathers)).toEqual({ id: 'lanmogu', partial: false });
    expect(matchGather('我要采发光的花', gathers)).toEqual({ id: 'faguanghua', partial: false });
    expect(matchGather('灵芝', gathers)).toEqual({ id: 'lingzhi', partial: false });
    expect(matchGather('蘑菇', gathers)).toEqual({ id: 'lanmogu', partial: true });
    // không lẫn với hoa lam
    expect(matchGather('蓝色的花', gathers)?.id).toBe('lanhua');
  });
});

describe('王奶奶 đứng chỗ đi tới được', () => {
  it('trên mặt đất, không kẹt', async () => {
    const npcs = (await import('../data/npcs.json')).default as { id: string; position?: number[] }[];
    const p = npcs.find((n) => n.id === 'wangnainai')!.position!;
    const world = buildPhysics([]);
    expect(groundHeight(p[0], p[2], world)).not.toBeNull();
    const q = pushOut(p[0], p[2], 0.3, 0, world);
    expect(Math.hypot(q.x - p[0], q.z - p[2])).toBeLessThan(0.05);
  });
});

describe('kịch bản 王奶奶 theo đặc tả', () => {
  it('你找到草了吗？ → 找到了 → 给你十二个金币', async () => {
    const { jobOpening } = await import('./jobs');
    let r = talk(initialJobs, {}, '你好');
    expect(r.reply.zh).toBe('你好！你能帮我找五棵草吗？');
    r = talk(r.js, {}, '好的');
    const bag = addToBag({}, 'cao', 5);
    expect(jobOpening(r.js, bag, jobs, gathers)?.zh).toBe('你找到草了吗？');
    r = talk(r.js, bag, '找到了');
    expect(r.coins).toBe(12);
    expect(r.reply.zh).toBe('太好了！给你十二个金币。');
  });
  it('việc 2 cần cả 黄色的草药 và 蓝色的花', () => {
    let js: JobState = { ...initialJobs, next: 1 };
    let r = talk(js, {}, '你好');
    expect(r.reply.zh).toContain('请帮我找黄色的草药和蓝色的花');
    r = talk(r.js, {}, '可以');
    js = r.js;
    r = talk(js, { huangcaoyao: 3 }, '找到了');
    expect(r.coins).toBe(0);
    expect(r.reply.zh).toContain('蓝色的花');
    r = talk(js, { huangcaoyao: 3, lanhua: 2, cao: 1 }, '找到了');
    expect(r.coins).toBe(24);
    expect(r.bag).toEqual({ cao: 1 });
  });
});
