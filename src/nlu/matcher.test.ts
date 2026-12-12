import { describe, it, expect } from 'vitest';
import { matchIntent, matchBest, type ItemDef } from './matcher';
import { parseNumber } from './numbers';
import { syllableSimilarity } from './pinyin';
import itemsJson from '../data/items.json';

const items = itemsJson as ItemDef[];
const m = (t: string) => matchIntent(t, items).intent;

describe('parseNumber', () => {
  it.each([
    ['一', 1], ['二', 2], ['两', 2], ['俩', 2], ['三', 3], ['四', 4], ['五', 5],
    ['六', 6], ['七', 7], ['八', 8], ['九', 9], ['十', 10], ['十二', 12], ['二十', 20], ['3', 3], ['10', 10],
  ])('%s = %i', (s, n) => expect(parseNumber(s)).toBe(n));
  it('không đọc được thì trả null', () => expect(parseNumber('个')).toBeNull());
});

describe('syllableSimilarity', () => {
  it('giống hệt', () => expect(syllableSimilarity('bao', 'bao')).toBe(1));
  it('z/zh gần nhau', () => expect(syllableSimilarity('zi', 'zhi')).toBe(0.8));
  it('an/ang gần nhau', () => expect(syllableSimilarity('jian', 'jiang')).toBe(0.8));
  it('jiao và bao khác nhau', () => expect(syllableSimilarity('jiao', 'bao')).toBe(0));
});

describe('gọi món', () => {
  it('chỉ nói tên món: số lượng để trống', () => {
    expect(m('包子')).toEqual({
      type: 'order',
      lines: [{ itemId: 'baozi', qty: null, measure: null, measureOk: true, score: 1 }],
    });
  });

  it('我要两个包子', () => {
    const i = m('我要两个包子');
    expect(i.type).toBe('order');
    if (i.type === 'order') expect(i.lines[0]).toMatchObject({ itemId: 'baozi', qty: 2, measure: '个', measureOk: true });
  });

  it.each([
    ['我要一个包子', 1], ['我要三个包子', 3], ['来四个包子', 4], ['五个包子', 5],
    ['六个包子', 6], ['七个包子', 7], ['八个包子', 8], ['九个包子', 9], ['十个包子', 10], ['2个包子', 2],
  ])('%s → %i', (t, n) => {
    const i = m(t);
    expect(i.type).toBe('order');
    if (i.type === 'order') expect(i.lines[0].qty).toBe(n);
  });

  it('chữ đồng âm sai: 报子 vẫn hiểu là 包子', () => {
    const i = m('我要两个报子');
    expect(i.type).toBe('order');
    if (i.type === 'order') expect(i.lines[0]).toMatchObject({ itemId: 'baozi', qty: 2 });
  });

  it('chữ đồng âm: 角子 → 饺子, 豆将 → 豆浆', () => {
    expect(m('角子')).toMatchObject({ type: 'order', lines: [{ itemId: 'jiaozi' }] });
    expect(m('一杯豆将')).toMatchObject({ type: 'order', lines: [{ itemId: 'doujiang', qty: 1 }] });
  });

  it('âm gần (bật hơi p/b): 泡子 vẫn ra 包子 nhưng điểm < 1', () => {
    const i = m('泡子');
    expect(i.type).toBe('order');
    if (i.type === 'order') {
      expect(i.lines[0].itemId).toBe('baozi');
      expect(i.lines[0].score).toBeLessThan(1);
    }
  });

  it('lượng từ đồng âm: 一背豆浆 → 杯', () => {
    const i = m('一背豆浆');
    if (i.type !== 'order') throw new Error(i.type);
    expect(i.lines[0]).toMatchObject({ qty: 1, measure: '杯', measureOk: true });
  });

  it('sai lượng từ: 一个豆浆 vẫn hiểu nhưng measureOk = false', () => {
    const i = m('一个豆浆');
    if (i.type !== 'order') throw new Error(i.type);
    expect(i.lines[0]).toMatchObject({ itemId: 'doujiang', qty: 1, measure: '个', measureOk: false });
  });

  it('nhiều món trong một câu', () => {
    const i = m('我要两个包子和一杯豆浆');
    if (i.type !== 'order') throw new Error(i.type);
    expect(i.lines.map((l) => [l.itemId, l.qty, l.measure])).toEqual([
      ['baozi', 2, '个'],
      ['doujiang', 1, '杯'],
    ]);
  });

  it('số của món sau không bị món trước lấy mất', () => {
    const i = m('包子，一杯豆浆');
    if (i.type !== 'order') throw new Error(i.type);
    expect(i.lines.map((l) => l.qty)).toEqual([null, 1]);
  });

  it('số lượng đứng sau món: 包子两个', () => {
    const i = m('包子两个');
    if (i.type !== 'order') throw new Error(i.type);
    expect(i.lines[0]).toMatchObject({ qty: 2, measure: '个' });
  });

  it('có dấu câu và khoảng trắng', () => {
    expect(m(' 老板，我要 三份 饺子！')).toMatchObject({ type: 'order', lines: [{ itemId: 'jiaozi', qty: 3, measure: '份' }] });
  });
});

describe('các ý định khác', () => {
  it('sửa món: 不是，我要包子', () => {
    expect(m('不是，我要包子')).toMatchObject({ type: 'correct', lines: [{ itemId: 'baozi' }] });
  });
  it('不要饺子，要包子 → sửa', () => {
    expect(m('不要饺子，要包子')).toMatchObject({ type: 'correct', lines: [{ itemId: 'baozi' }] });
  });
  it('不要饺子 → bỏ món', () => {
    expect(m('不要饺子了')).toEqual({ type: 'cancel', itemIds: ['jiaozi'] });
  });
  it('chỉ nói số lượng: 两个', () => {
    expect(m('两个')).toEqual({ type: 'set_qty', qty: 2, measure: '个' });
  });
  it('hỏi giá', () => {
    expect(m('多少钱？')).toEqual({ type: 'ask_price', itemId: null });
    expect(m('包子多少钱')).toEqual({ type: 'ask_price', itemId: 'baozi' });
  });
  it('xong', () => {
    expect(m('就这些')).toEqual({ type: 'done' });
    expect(m('好了')).toEqual({ type: 'done' });
  });
  it('chào và cảm ơn', () => {
    expect(m('老板好')).toEqual({ type: 'greet' });
    expect(m('你好')).toEqual({ type: 'greet' });
    expect(m('谢谢')).toEqual({ type: 'thanks' });
  });
  it('không hiểu', () => {
    expect(m('今天天气很好呢')).toEqual({ type: 'unknown' });
    expect(m('')).toEqual({ type: 'unknown' });
    expect(m('hello')).toEqual({ type: 'unknown' });
  });
  it('không bày nhầm: 杯子 không thành 包子', () => {
    expect(m('杯子')).toEqual({ type: 'unknown' });
  });
});

describe('matchBest', () => {
  it('chọn phương án đầu tiên hiểu được', () => {
    const r = matchBest(['天气', '我要包子'], items);
    expect(r.heard).toBe('我要包子');
    expect(r.intent.type).toBe('order');
  });
  it('không phương án nào hiểu được thì giữ phương án đầu', () => {
    const r = matchBest(['天气', '你们'], items);
    expect(r.heard).toBe('天气');
    expect(r.intent.type).toBe('unknown');
  });
  it('rỗng', () => expect(matchBest([], items).intent.type).toBe('unknown'));
});

describe('hỏi nghĩa', () => {
  it.each(['这个汉字是什么意思？', '这个是什么意思', '这是什么意思啊', '这个字怎么读？', '这个怎么念', '啥意思'])('%s', (t) => {
    expect(m(t)).toEqual({ type: 'ask_meaning', itemId: null });
  });
  it('hỏi nghĩa một món', () => expect(m('包子是什么意思？')).toEqual({ type: 'ask_meaning', itemId: 'baozi' }));
  it('nghe nhầm chữ đồng âm vẫn hiểu: 这个是神么意思', () => expect(m('这个是神么意思').type).toBe('ask_meaning'));
  it('không lẫn với hỏi giá', () => expect(m('包子多少钱')).toEqual({ type: 'ask_price', itemId: 'baozi' }));
});
