import { describe, expect, it } from 'vitest';
import { nextLessonWord, wantsLesson } from './lesson';
import { WORDS } from './vocab';

describe('bài đọc HSK', () => {
  it('nhận ra câu xin học', () => {
    expect(wantsLesson('我想学习新词')).toBe(true);
    expect(wantsLesson('我要读书')).toBe(true);
    expect(wantsLesson('你好')).toBe(false);
  });
  it('dạy từ cấp thấp trước, khóa cấp quá cao', () => {
    const p = nextLessonWord({}, 0);
    expect(p.word?.hsk).toBe(1);
    expect(p.open).toBe(1);
    expect(p.locked).toBe(2);
  });
  it('đã biết hết cấp 1–2 và đang ở cấp 2 thì dạy từ HSK 3', () => {
    const known = Object.fromEntries(WORDS.filter((w) => (w.hsk ?? 9) <= 2).map((w) => [w.zh, 1]));
    const p = nextLessonWord(known, 2);
    expect(p.word?.hsk).toBe(3);
  });
  it('game có từ cho mọi cấp HSK 3–6', () => {
    for (const l of [3, 4, 5, 6]) expect(WORDS.filter((w) => w.hsk === l).length).toBeGreaterThanOrEqual(10);
  });
});

import { teachTalk } from '../combat/skills';
import skills from '../data/skills.json';
describe('bài đọc không bị lẫn với học kỹ năng', () => {
  it('我想学习新词 không hỏi kỹ năng', () => {
    expect(teachTalk('我想学习新词', 50, [], null, skills as never)).toBeNull();
    expect(teachTalk('我要学火球', 50, [], null, skills as never)).not.toBeNull();
  });
});
