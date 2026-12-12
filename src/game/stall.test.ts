import { describe, it, expect } from 'vitest';
import { step, initialState, numZh, type Quest, type StallState } from './stall';
import { matchIntent, type ItemDef } from '../nlu/matcher';
import itemsJson from '../data/items.json';
import questsJson from '../data/quests.json';

const items = itemsJson as ItemDef[];
const quests = questsJson as Quest[];

function say(state: StallState, text: string) {
  return step(state, matchIntent(text, items).intent, items, quests);
}

describe('numZh', () => {
  it('đọc số', () => {
    expect(numZh(2)).toBe('两');
    expect(numZh(2, false)).toBe('二');
    expect(numZh(10)).toBe('十');
    expect(numZh(13)).toBe('十三');
    expect(numZh(25)).toBe('二十五');
  });
});

describe('quầy ăn sáng', () => {
  it('nói 包子 → lấy 1 cái và hỏi 要几个？, rồi 两个 → đổi thành 2', () => {
    let r = say(initialState, '包子');
    expect(r.state.tray).toEqual([{ itemId: 'baozi', qty: 1 }]);
    expect(r.reply.zh).toContain('要几个');
    expect(r.reply.mood).toBe('asking');
    r = say(r.state, '两个');
    expect(r.state.tray).toEqual([{ itemId: 'baozi', qty: 2 }]);
    expect(r.state.pending).toBeNull();
  });

  it('nói nhầm món thì nhận nhầm, phải sửa bằng 不是，我要包子', () => {
    let r = say(initialState, '我要饺子');
    expect(r.state.tray).toEqual([{ itemId: 'jiaozi', qty: 1 }]);
    r = say(r.state, '不是，我要包子');
    expect(r.state.tray).toEqual([{ itemId: 'baozi', qty: 1 }]);
  });

  it('nghe không ra → 你说什么？ và không đổi trạng thái', () => {
    const r = say(initialState, '今天天气很好呢');
    expect(r.reply.zh).toBe('你说什么？');
    expect(r.reply.mood).toBe('confused');
    expect(r.state).toBe(initialState);
  });

  it('hoàn thành nhiệm vụ 1 rồi 2: trả tiền món, nhận thưởng', () => {
    let r = say(initialState, '老板好');
    r = say(r.state, '我要一个包子');
    r = say(r.state, '就这些');
    expect(r.state.coins).toBe(10 - 2 + 20);
    expect(r.bought).toEqual([{ itemId: 'baozi', qty: 1 }]);
    expect(r.state.questIndex).toBe(1);
    expect(r.state.tray).toEqual([]);

    r = say(r.state, '我要两个包子和一杯豆浆');
    expect(r.state.tray).toEqual([{ itemId: 'baozi', qty: 2 }, { itemId: 'doujiang', qty: 1 }]);
    r = say(r.state, '多少钱');
    expect(r.reply.zh).toBe('一共七块。');
    r = say(r.state, '好了');
    expect(r.state.coins).toBe(28 - 7 + 50);
    expect(r.state.completed).toEqual(['q1', 'q2']);
  });

  it('chưa khớp nhiệm vụ: vẫn mua (trả xu) nhưng không thưởng', () => {
    let r = say(initialState, '三个包子');
    r = say(r.state, '就这些');
    expect(r.state.coins).toBe(4);
    expect(r.bought).toEqual([{ itemId: 'baozi', qty: 3 }]);
    expect(r.state.questIndex).toBe(0);
    expect(r.reply.tip).toContain('chưa khớp');
  });

  it('không đủ tiền thì không bán', () => {
    let r = say(initialState, '两份饺子');
    r = say(r.state, '就这些');
    expect(r.reply.zh).toContain('钱不够');
    expect(r.state.coins).toBe(10);
    expect(r.state.tray).toEqual([{ itemId: 'jiaozi', qty: 2 }]);
    expect(r.bought).toBeUndefined();
    r = say(r.state, '一份');
    r = say(r.state, '就这些');
    expect(r.state.coins).toBe(2);
  });

  it('bỏ món bằng 不要', () => {
    let r = say(initialState, '一份饺子，一杯豆浆');
    r = say(r.state, '不要饺子了');
    expect(r.state.tray).toEqual([{ itemId: 'doujiang', qty: 1 }]);
  });

  it('sai lượng từ thì vẫn bán nhưng nhắc', () => {
    const r = say(initialState, '一个豆浆');
    expect(r.state.tray).toEqual([{ itemId: 'doujiang', qty: 1 }]);
    expect(r.reply.tip).toContain('杯');
  });
});
