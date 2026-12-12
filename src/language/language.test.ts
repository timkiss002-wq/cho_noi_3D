import { describe, expect, it } from 'vitest';
import { pinyin } from 'pinyin-pro';
import { WORDS, unintroduced } from './vocab';
import { hskLevel, hsk2Level, hskCount } from './hsk';
import { countPhrase, measureFor } from './classifiers';
import monsters from '../data/monsters.json';

const toneless = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ü/g, 'v').replace(/\s+/g, '').toLowerCase();

describe('danh sách HSK 3.0', () => {
  it('đủ số từ mỗi cấp theo chuẩn 2021', () => {
    // GF0025-2021: 500 / 772 / 973 / 1000 / 1071 / 1140 (danh sách nguồn có chênh nhẹ do từ đa cấp)
    expect(hskCount(1)).toBeGreaterThan(480);
    expect(hskCount(6)).toBeGreaterThan(1000);
  });
  it('tra cấp đúng vài từ quen', () => {
    expect(hskLevel('谢谢')).toBe(1);
    expect(hskLevel('草')).toBe(2);
    expect(hskLevel('消灭')).toBe(6);
    expect(hskLevel('老虎')).toBeNull(); // không có trong HSK 3.0 cấp 1–6
    expect(hsk2Level('老虎')).toBe(4);
  });
});

describe('từ điển game', () => {
  it('không trùng từ', () => {
    expect(new Set(WORDS.map((w) => w.zh)).size).toBe(WORDS.length);
  });
  it.each(WORDS.map((w) => [w.zh, w] as const))('%s: cấp HSK khớp danh sách, có pinyin và câu ví dụ', (_, w) => {
    expect(w.hsk).toBe(hskLevel(w.zh));
    expect(w.hsk2).toBe(hsk2Level(w.zh));
    expect(toneless(w.pinyin)).toBe(toneless(pinyin(w.zh, { toneType: 'none', type: 'string' })));
    expect(w.example.zh).toContain(w.zh);
    expect(w.example.vi.length).toBeGreaterThan(2);
    expect(w.vi.length).toBeGreaterThan(1);
  });
  it('quái vật có tên trong từ điển', () => {
    for (const m of monsters as { zh: string }[]) expect(WORDS.some((w) => w.zh === m.zh)).toBe(true);
  });
  it('biết từ nào chưa giới thiệu', () => {
    expect(unintroduced(['老虎', '草'], { 草: {} })).toEqual(['老虎']);
  });
});

describe('lượng từ', () => {
  it('chọn đúng lượng từ', () => {
    expect(measureFor('老虎')).toBe('只');
    expect(measureFor('草')).toBe('棵');
    expect(measureFor('黄色的草药')).toBe('棵');
    expect(measureFor('花')).toBe('朵');
    expect(measureFor('茶')).toBe('杯');
    expect(measureFor('苹果')).toBe('个');
  });
  it('ghép cụm số lượng', () => {
    expect(countPhrase(1, '老虎')).toBe('一只老虎');
    expect(countPhrase(2, '草')).toBe('两棵草');
    expect(countPhrase(3, '花')).toBe('三朵花');
  });
});

describe('cấp tiếng Trung', async () => {
  const { languageLevel } = await import('./level');
  const words = ['你好', '茶', '水', '书', '钱', '草', '药', '帮助', '消灭'];
  it('chưa biết gì là đang học HSK 1', () => {
    expect(languageLevel({}, words).level).toBe(0);
  });
  it('biết ≥60% từ HSK 1 thì đạt HSK 1, chưa đủ HSK 2 thì dừng', () => {
    const l = languageLevel({ 茶: 1, 水: 1, 书: 1 }, words);
    expect(l.level).toBe(1);
    expect(l.per[0]).toEqual({ level: 1, known: 3, total: 4 });
    expect(languageLevel({ 茶: 1, 水: 1, 书: 1, 草: 1, 药: 1 }, words).level).toBe(2);
  });
});
