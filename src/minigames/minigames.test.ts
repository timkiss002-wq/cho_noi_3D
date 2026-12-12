import { describe, it, expect } from 'vitest';
import { makeOrder, checkOrder, parseAmount } from './shop';
import { riddleCorrect, pickRiddles, type Riddle } from './riddle';
import { rng } from '../environments/shared';
import { matchIntent, type ItemDef } from '../nlu/matcher';
import itemsJson from '../data/items.json';
import riddlesJson from '../data/riddles.json';

const items = itemsJson as ItemDef[];
const riddles = riddlesJson as Riddle[];

describe('你当老板', () => {
  it('đơn hàng sinh ra đọc lại được bằng bộ khớp ý định của game', () => {
    const rand = rng(7);
    for (let i = 0; i < 40; i++) {
      const o = makeOrder(rand, items);
      const r = matchIntent(o.zh, items).intent;
      expect(r.type).toBe('order');
      if (r.type !== 'order') continue;
      const got: Record<string, number> = {};
      for (const l of r.lines) got[l.itemId] = l.qty ?? 1;
      expect(checkOrder(o, got)).toBe(true);
    }
  });
  it('chấm chọn món', () => {
    const o = { lines: [{ itemId: 'baozi', qty: 2 }], zh: '', vi: '', total: 4 };
    expect(checkOrder(o, { baozi: 2 })).toBe(true);
    expect(checkOrder(o, { baozi: 2, doujiang: 0 })).toBe(true);
    expect(checkOrder(o, { baozi: 1 })).toBe(false);
    expect(checkOrder(o, { baozi: 2, doujiang: 1 })).toBe(false);
  });
  it('đọc số tiền', () => {
    expect(parseAmount('一共十一块')).toBe(11);
    expect(parseAmount('11块')).toBe(11);
    expect(parseAmount('两块')).toBe(2);
    expect(parseAmount('二十块钱')).toBe(20);
    expect(parseAmount('不知道')).toBeNull();
  });
});

describe('猜灯谜', () => {
  const ming = riddles.find((r) => r.id === 'ming')!;
  it('nói chữ, nói trong từ, hay chữ đồng âm đều đúng', () => {
    expect(riddleCorrect('明', ming)).toBe(true);
    expect(riddleCorrect('明天', ming)).toBe(true);
    expect(riddleCorrect('名', ming)).toBe(true);
    expect(riddleCorrect('月', ming)).toBe(false);
    expect(riddleCorrect('林', ming)).toBe(false);
  });
  it('chọn câu đố không lặp', () => {
    const p = pickRiddles(riddles, 5, rng(1));
    expect(new Set(p.map((r) => r.id)).size).toBe(5);
  });
});
