import { describe, expect, it } from 'vitest';
import { assessPronunciation } from './pronounce';

describe('assessPronunciation', () => {
  it('đúng y chữ thì 100 điểm', () => {
    const r = assessPronunciation('你好', ['你好']);
    expect(r.score).toBe(100);
    expect(r.verdict).toBe('good');
  });
  it('chữ đồng âm khác thanh bị đánh dấu sai thanh', () => {
    const r = assessPronunciation('我要买', ['我要卖']);
    const s = r.syllables[2];
    expect(s.issue).toBe('tone');
    expect(s.expected).toBe('mǎi');
    expect(s.heard).toBe('mài');
    expect(r.score).toBeLessThan(100);
    expect(r.score).toBeGreaterThan(60);
  });
  it('âm gần (s/sh) là gần đúng', () => {
    const r = assessPronunciation('是', ['四']);
    expect(r.syllables[0].issue).toBe('close');
  });
  it('thiếu âm tiết', () => {
    const r = assessPronunciation('找到了', ['找']);
    expect(r.syllables.map((s) => s.issue)).toEqual(['ok', 'missing', 'missing']);
    expect(r.verdict).toBe('retry');
  });
  it('thanh nhẹ trong câu mẫu không bị bắt lỗi', () => {
    const r = assessPronunciation('好的', ['好得']);
    expect(r.syllables[1].issue).toBe('ok');
  });
  it('lấy phương án tốt nhất trong các phương án máy nghe', () => {
    const r = assessPronunciation('西瓜', ['洗刮', '西瓜']);
    expect(r.score).toBe(100);
    expect(r.heard).toBe('西瓜');
  });
  it('người nói thêm chữ ở đầu vẫn gióng đúng', () => {
    const r = assessPronunciation('浇水', ['我要浇水']);
    expect(r.score).toBe(100);
  });
  it('dùng pinyin từ điển cho chữ đa âm (种 zhòng)', () => {
    const r = assessPronunciation('种', ['中'], 'zhòng');
    expect(r.syllables[0].expected).toBe('zhòng');
    expect(r.syllables[0].issue).toBe('tone');
    expect(assessPronunciation('种', ['重'], 'zhòng').score).toBe(100);
  });
  it('không nghe gì thì 0', () => {
    expect(assessPronunciation('你好', []).score).toBe(0);
  });
});
