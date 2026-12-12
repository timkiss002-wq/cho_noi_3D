import { describe, it, expect } from 'vitest';
import { judge } from './voiceTest';

describe('chấm thử giọng (chặng 0)', () => {
  it('đúng y chữ', () => expect(judge('包子', ['包子。'])).toEqual({ exact: true, pinyinTop: true, pinyinAny: true }));
  it('đồng âm: chữ sai nhưng pinyin đúng', () => expect(judge('包子', ['宝子'])).toEqual({ exact: false, pinyinTop: true, pinyinAny: true }));
  it('chỉ phương án sau mới đúng', () => expect(judge('鸡', ['几', '鸡'])).toEqual({ exact: false, pinyinTop: true, pinyinAny: true }));
  it('sai hẳn', () => expect(judge('鱼', ['蓝色', '绿'])).toEqual({ exact: false, pinyinTop: false, pinyinAny: false }));
  it('rỗng', () => expect(judge('茶', [])).toEqual({ exact: false, pinyinTop: false, pinyinAny: false }));
});
