import { describe, expect, it } from 'vitest';
import { pinyin } from 'pinyin-pro';
import { WORDS, unintroduced } from './vocab';
import { hskLevel, hsk30Level, hskCount } from './hsk';
import { countPhrase, measureFor } from './classifiers';
import monsters from '../data/monsters.json';

const toneless = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ü/g, 'v').replace(/\s+/g, '').toLowerCase();

describe('danh sách HSK 2.0 (chuẩn chính)', () => {
  it('số từ mới mỗi cấp (đếm theo từ, từ đa âm tính một lần)', () => {
    expect([1, 2, 3, 4, 5, 6].map(hskCount)).toEqual([150, 147, 298, 598, 1300, 2500]);
  });
  it('tra cấp đúng vài từ quen; HSK 3.0 chỉ để tham khảo', () => {
    expect(hskLevel('谢谢')).toBe(1);
    expect(hskLevel('草')).toBe(3);
    expect(hskLevel('老虎')).toBe(4);
    expect(hskLevel('牙齿')).toBeNull();
    expect(hsk30Level('草')).toBe(2);
    expect(hsk30Level('老虎')).toBeNull();
  });
});

describe('từ điển game', () => {
  it('không trùng từ', () => {
    expect(new Set(WORDS.map((w) => w.zh)).size).toBe(WORDS.length);
  });
  it.each(WORDS.map((w) => [w.zh, w] as const))('%s: cấp HSK khớp danh sách, có pinyin và câu ví dụ', (_, w) => {
    expect(w.hsk).toBe(hskLevel(w.zh));
    expect(w.hsk30).toBe(hsk30Level(w.zh));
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
