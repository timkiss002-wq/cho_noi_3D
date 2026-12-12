import { describe, it, expect } from 'vitest';
import { villagerReply } from './villager';
import { NPCS_DATA } from './testData';

describe('lời thoại dân làng', () => {
  const lines = NPCS_DATA.find((n) => n.id === 'xiaoming')!.lines;
  it('chào', () => expect(villagerReply(lines, { type: 'greet' })).toMatchObject({ zh: '你好！欢迎来到云上村！', mood: 'happy' }));
  it('gọi món thì chỉ sang 老板', () => expect(villagerReply(lines, { type: 'order', lines: [] }).zh).toContain('老板'));
  it('không hiểu', () => expect(villagerReply(lines, { type: 'unknown' })).toMatchObject({ zh: '你说什么？', mood: 'confused' }));
  it('không có dữ liệu thì vẫn có câu mặc định', () => expect(villagerReply(undefined, { type: 'greet' }).zh).toBe('你说什么？'));
});
