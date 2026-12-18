import { describe, expect, it } from 'vitest';
import { ANIMAL_COOLDOWN, CROPS, farmCommand, freshFarm, plotStage } from './farm';
import { qtyIn, tradeTalk, type Goods } from '../economy/trader';
import produce from '../data/produce.json';
import { cast, idleFish, pickFish, pull, tickFish, BITE_WINDOW } from '../fishing/fishing';
import { freshFriendship, friendLevel, giftIn, giveGift, greetDaily, pendingRequest, type FriendDef } from '../npc/friendship';
import friendJson from '../data/friendship.json';
import { countPhrase } from '../language/classifiers';

const goods = produce as Goods[];
const plot0 = { kind: 'plot', index: 0 } as const;

describe('nông trại 农场', () => {
  it('种 → 浇水 → chờ → 收', () => {
    let st = freshFarm();
    let bag: Record<string, number> = { xigua_zhongzi: 1 };
    let r = farmCommand('种西瓜', plot0, st, bag, 1000);
    expect(r.ok).toBe(true);
    expect(r.bag).toEqual({});
    st = r.farm; bag = r.bag;
    expect(plotStage(st.plots[0], 1000)).toBe('seed');
    r = farmCommand('收', plot0, st, bag, 2000);
    expect(r.ok).toBe(false);
    expect(r.reply.zh).toBe('先浇水吧。');
    r = farmCommand('浇水', plot0, st, bag, 2000);
    expect(r.ok).toBe(true);
    st = r.farm;
    const grow = CROPS.find((c) => c.id === 'xigua')!.growMs;
    expect(plotStage(st.plots[0], 2000 + grow - 1)).toBe('growing');
    expect(farmCommand('收西瓜', plot0, st, bag, 2000 + grow - 1).ok).toBe(false);
    r = farmCommand('收西瓜', plot0, st, bag, 2000 + grow);
    expect(r.ok).toBe(true);
    expect(r.bag.xigua).toBe(1);
    expect(r.farm.plots[0].crop).toBeNull();
  });
  it('không có hạt giống thì không trồng được; ô đã trồng thì báo', () => {
    const st = freshFarm();
    expect(farmCommand('种菜', plot0, st, {}, 0).reply.zh).toBe('你没有菜种子。');
    const r = farmCommand('种菜', plot0, st, { cai_zhongzi: 2 }, 0);
    expect(farmCommand('种西瓜', plot0, r.farm, { xigua_zhongzi: 1 }, 0).reply.zh).toBe('这里已经有菜了。');
    expect(farmCommand('种', plot0, st, {}, 0).reply.zh).toContain('种菜还是种西瓜');
  });
  it('gà và bò có thời gian nghỉ', () => {
    let st = freshFarm();
    let r = farmCommand('喂鸡', { kind: 'coop' }, st, {}, ANIMAL_COOLDOWN);
    expect(r.bag.jidan).toBe(2);
    st = r.farm;
    expect(farmCommand('喂鸡', { kind: 'coop' }, st, r.bag, ANIMAL_COOLDOWN + 10).ok).toBe(false);
    r = farmCommand('牛奶', { kind: 'cow' }, st, {}, ANIMAL_COOLDOWN);
    expect(r.got).toEqual({ id: 'niunai', n: 1 });
  });
});

describe('mua bán 刘大叔 / 李师傅', () => {
  const farmer = { sells: ['cai_zhongzi', 'xigua_zhongzi'], buys: ['cai', 'xigua', 'jidan', 'niunai'] };
  it('đọc số lượng', () => {
    expect(qtyIn('我要买三包菜种子')).toBe(3);
    expect(qtyIn('我要买两包西瓜种子')).toBe(2);
    expect(qtyIn('我要买菜种子')).toBe(1);
  });
  it('mua hạt giống, thiếu tiền, bán nông sản, hỏi giá', () => {
    let r = tradeTalk('我要买两包西瓜种子', farmer, goods, 10, {})!;
    expect(r.coins).toBe(2);
    expect(r.bag.xigua_zhongzi).toBe(2);
    expect(tradeTalk('我要买三包西瓜种子', farmer, goods, 10, {})!.reply.zh).toContain('你的钱不够');
    r = tradeTalk('我想卖鸡蛋', farmer, goods, 0, { jidan: 4, cai: 1 })!;
    expect(r.coins).toBe(12);
    expect(r.bag).toEqual({ cai: 1 });
    expect(tradeTalk('西瓜种子多少钱', farmer, goods, 0, {})!.reply.zh).toBe('西瓜种子四块一包。');
    expect(tradeTalk('你好', farmer, goods, 0, {})).toBeNull();
  });
});

describe('câu cá 钓鱼', () => {
  it('thả câu → cá cắn → 拉 → được cá', () => {
    const c = cast(0, 0, true);
    expect(c.st.phase).toBe('wait');
    expect(tickFish(c.st, 2000).event).toBeNull();
    const t = tickFish(c.st, 3000);
    expect(t.event).toBe('bite');
    const p = pull(t.st, '拉', 3500, 0.95);
    expect(p.fish).toBe('jinyu');
    expect(p.st).toEqual(idleFish);
  });
  it('kéo sớm, muộn, nói sai', () => {
    const c = cast(0, 0, true);
    expect(pull(c.st, '拉', 100, 0).fish).toBeNull();
    const b = tickFish(c.st, 3000).st;
    expect(tickFish(b, 3000 + BITE_WINDOW + 1).event).toBe('escaped');
    expect(pull(b, '你好', 3100, 0).st.phase).toBe('bite');
    expect(pull(b, '啦', 3100, 0).fish).toBe('xiaoyu');
  });
  it('không có cần câu', () => {
    expect(cast(0, 0, false).st.phase).toBe('idle');
  });
  it('bảng xác suất và lượng từ 条', () => {
    expect(pickFish(0.1)).toBe('xiaoyu');
    expect(pickFish(0.7)).toBe('dayu');
    expect(countPhrase(3, '鱼')).toBe('三条鱼');
  });
});

describe('độ thân thiết 好感度', () => {
  const defs = friendJson as FriendDef[];
  const wang = defs.find((d) => d.npc === 'wangnainai')!;
  it('chào mỗi ngày chỉ cộng một lần', () => {
    let f = freshFriendship();
    let r = greetDaily(f, 'wangnainai', '2026-12-18');
    expect(r.gained).toBe(1);
    f = r.f;
    r = greetDaily(f, 'wangnainai', '2026-12-18');
    expect(r.gained).toBe(0);
  });
  it('tặng quà theo sở thích; mỗi ngày một lần', () => {
    const f = freshFriendship();
    const g = giftIn('送你一个鸡蛋', { jidan: 2 }, goods);
    expect(g).not.toBe('none');
    const r = giveGift(f, wang, 'wangnainai', g as Goods, { jidan: 2 }, 'd1');
    expect(r.gained).toBe(5);
    expect(r.bag.jidan).toBe(1);
    expect(giveGift(r.f, wang, 'wangnainai', g as Goods, r.bag, 'd1').gained).toBe(0);
    expect(giftIn('你好', {}, goods)).toBeNull();
    expect(giftIn('送你西瓜', {}, goods)).toBe('none');
  });
  it('tới bậc 朋友 thì có việc nhờ; tặng đúng món là xong', () => {
    let f = { ...freshFriendship(), points: { wangnainai: 15 } };
    expect(friendLevel(15)).toBe(2);
    const req = pendingRequest(f, wang)!;
    expect(req.item).toBe('xigua');
    f = { ...f, asked: ['wangnainai'] };
    const xigua = goods.find((x) => x.id === 'xigua')!;
    const r = giveGift(f, wang, 'wangnainai', xigua, { xigua: 1 }, 'd1');
    expect(r.reward).toEqual({ coins: 30, xp: 30 });
    expect(r.f.done).toContain('wangnainai');
    expect(pendingRequest(r.f, wang)).toBeNull();
  });
});

describe('chỗ câu cá và ô ruộng trên đảo', async () => {
  const { waterNear } = await import('../fishing/spots');
  const L = await import('../environments/layout');
  const { groundHeight } = await import('../physics/world');
  it('bờ sông làng câu được, giữa phố thì không', () => {
    expect(waterNear(6, 7.6)).not.toBeNull();
    expect(waterNear(6, 3)).toBeNull();
    expect(waterNear(L.FOOTBRIDGE.x, 7.6)).toBeNull();
  });
  it('hồ rừng câu được', () => {
    expect(waterNear(L.FOREST_POND.x + L.FOREST_POND.r + 0.8, L.FOREST_POND.z)).not.toBeNull();
  });
  it('ô ruộng, chuồng gà, bò nằm trên đảo nông trại K', () => {
    const w = L.buildPhysics([]);
    for (const p of [...L.FARM_PLOTS, L.COOP, L.COW, L.SCARECROW, L.WELL]) {
      expect(groundHeight(p.x, p.z, w), `${p.x},${p.z}`).toBeCloseTo(L.FARM_Y, 1);
    }
    expect(L.BRIDGES.some((b) => b.id === 'VK')).toBe(true);
  });
});
