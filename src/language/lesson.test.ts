import { describe, expect, it } from 'vitest';
import { readingReply, safeExample, wantsLesson } from './lesson';
import { freshHsk } from '../curriculum/curriculum';
import { introduce, type LearningBook } from '../curriculum/mastery';
import { newWords } from '../curriculum/vocabularyDatabase';

describe('bài đọc HSK 2.0', () => {
  it('nhận ra lời xin học', () => {
    expect(wantsLesson('我想学新词')).toBe(true);
    expect(wantsLesson('你好')).toBe(false);
  });
  it('người mới học từ HSK 1, ưu tiên từ của game', () => {
    const r = readingReply({}, freshHsk());
    expect(r.word).toBeTruthy();
    expect(newWords(1).some((w) => w.zh === r.word)).toBe(true);
  });
  it('không dạy từ HSK 2 khi chưa đậu HSK 1', () => {
    let b: LearningBook = {};
    for (const w of newWords(1)) b = introduce(b, w.zh, 0);
    const r = readingReply(b, freshHsk());
    expect(r.word).toBeNull();
    expect(r.reply.vi).toContain('150');
  });
  it('câu ví dụ chỉ hiện khi mọi từ khác đã học', () => {
    // 茶: "我想喝一杯茶。"
    expect(safeExample('茶', {})).toBeNull();
    let b: LearningBook = {};
    for (const w of ['我', '想', '喝', '一']) b = introduce(b, w, 0);
    expect(safeExample('茶', b)).toBeNull(); // còn thiếu 杯
    b = introduce(b, '杯子', 0); // 杯 nằm trong từ đã học 杯子
    expect(safeExample('茶', b)?.zh).toBe('我想喝一杯茶。');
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
