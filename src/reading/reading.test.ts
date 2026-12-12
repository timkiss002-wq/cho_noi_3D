import { describe, it, expect } from 'vitest';
import { pickSign } from './pickSign';
import { lookupSign, hasChinese } from './signs';
import { addWord } from './wordbook';

const cam = { x: 0, y: 1.5, z: 5 };
const dir = { x: 0, y: 0, z: -1 };
const me = { x: 0, y: 0, z: 3 };

describe('chọn biển để đọc', () => {
  it('biển trước mặt trong tầm', () => expect(pickSign([{ zh: '客栈', x: 0, y: 2, z: -1 }], me, cam, dir)).toBe('客栈'));
  it('quá xa thì không', () => expect(pickSign([{ zh: '客栈', x: 0, y: 2, z: -10 }], me, cam, dir)).toBeNull());
  it('sau lưng thì không', () => expect(pickSign([{ zh: '客栈', x: 0, y: 2, z: 8 }], { x: 0, y: 0, z: 6 }, cam, dir)).toBeNull());
  it('ưu tiên biển ở giữa tầm nhìn', () => {
    expect(pickSign([{ zh: 'A', x: 2.5, y: 1.5, z: 1 }, { zh: 'B', x: 0, y: 1.5, z: 0 }], me, cam, dir)).toBe('B');
  });
});

describe('tra biển', () => {
  it('có trong dữ liệu', () => expect(lookupSign('王记早点')).toMatchObject({ pinyin: 'Wáng jì zǎodiǎn', vi: 'Quán điểm tâm nhà họ Vương' }));
  it('chưa có thì tự sinh pinyin', () => expect(lookupSign('包子').pinyin).toBe('bāo zi'));
  it('nhận ra chữ Hán', () => { expect(hasChinese('🔒 Cấp 2')).toBe(false); expect(hasChinese('农场')).toBe(true); });
});

describe('sổ từ', () => {
  it('ghi lần đầu và đếm lần gặp', () => {
    const a = addWord({}, '客栈', 1000);
    expect(a['客栈']).toEqual({ first: 1000, seen: 1 });
    const b = addWord(a, '客栈', 2000);
    expect(b['客栈']).toEqual({ first: 1000, seen: 2 });
  });
});

import { meaningReply } from './meaning';
describe('trả lời hỏi nghĩa', () => {
  it('có biển', () => {
    const r = meaningReply(lookupSign('客栈'));
    expect(r.zh).toBe('这是“客栈”。');
    expect(r.vi).toContain('kèzhàn');
    expect(r.vi).toContain('Nhà trọ');
    expect(r.tip).toContain('客 (kè): khách');
  });
  it('không biết hỏi chữ nào', () => expect(meaningReply(null).zh).toBe('你问哪个字？'));
});
