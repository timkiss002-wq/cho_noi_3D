import { describe, expect, it } from 'vitest';
import { HSK_ENTRIES, HSK_META, coverage, cumulativeWords, entryOf, newWords, validateDatabase } from './vocabularyDatabase';
import { MASTERY, introduce, recordAttempt, reviewQueue, stateOf, type AssessKind, type LearningBook } from './mastery';
import { canIntroduce, examGate, freshHsk, levelProgress, nextNewWord, passedLevel, studyLevel, submitExam } from './curriculum';
import { tokenize, unknownWords } from './textValidation';
import levels from '../data/hsk/hsk-levels.json';

const T0 = 1_700_000_000_000;

describe('dữ liệu HSK 2.0', () => {
  it('hợp lệ (không trùng, có pinyin có dấu, cấp 1–6, nguồn nghĩa rõ)', () => {
    expect(validateDatabase()).toEqual([]);
  });
  it('số dòng mỗi cấp khớp danh sách đối chiếu, khoảng thiếu so với chuẩn được ghi rõ', () => {
    for (const p of HSK_META.per) expect(p.rows).toBe(p.checkRows);
    const cov = coverage();
    expect(cov.map((c) => c.official)).toEqual([150, 150, 300, 600, 1300, 2500]);
    // HSK 3 thiếu 1 dòng, HSK 4 dư 1 dòng so với chuẩn → KHÔNG được báo là đủ
    expect(cov.find((c) => c.level === 3)!.gap).toBe(1);
    expect(cov.reduce((s, c) => s + c.rows, 0)).toBe(5000);
  });
  it('cấp mỗi từ khớp danh sách HSK 2.0 đã có trong repo (hsk-levels.json)', () => {
    const old = (levels as { hsk2: Record<string, string> }).hsk2;
    for (const [lv, s] of Object.entries(old)) for (const w of s.split(' ')) expect(entryOf(w)?.lv, w).toBe(Number(lv));
  });
  it('từ mới không lặp từ cấp dưới; cộng dồn = tổng từ mới', () => {
    const seen = new Set<string>();
    for (let l = 1; l <= 6; l++) {
      for (const w of newWords(l)) { expect(seen.has(w.zh)).toBe(false); seen.add(w.zh); }
      expect(cumulativeWords(l).length).toBe(seen.size);
    }
    expect(seen.size).toBe(HSK_ENTRIES.length);
  });
  it('không có nghĩa thô tục / tiếng lóng trong nghĩa Việt và Anh', () => {
    const crude = /dương vật|âm hộ|âm đạo|mại dâm|tình dục|tiếng lóng|\(lóng\)|chết tiệt|cần sa|penis|vagina|prostitut|fuck|slang/i;
    expect(HSK_ENTRIES.filter((e) => crude.test(e.vi ?? '') || crude.test(e.en)).map((e) => e.zh)).toEqual([]);
    expect(entryOf('鸟')).toMatchObject({ py: ['niǎo'], vi: 'con chim' });
  });
  it('phân loại vài từ quen', () => {
    expect(entryOf('谢谢')?.lv).toBe(1);
    expect(entryOf('老虎')?.lv).toBe(4);
    expect(entryOf('长')?.py).toEqual(['cháng', 'zhǎng']);
    expect(entryOf('长')?.rows).toBe(2);
    expect(entryOf('打')).toBeUndefined(); // 打 đứng riêng không có trong HSK 2.0 (chỉ 打电话, 打篮球)
  });
});

describe('trạng thái thuộc từ', () => {
  const kinds: AssessKind[] = ['zh2vi', 'speak', 'vi2zh'];
  it('mở bài chỉ là INTRODUCED, chưa thuộc', () => {
    const b = introduce({}, '茶', T0);
    expect(stateOf(b, '茶', T0)).toBe('INTRODUCED');
    expect(stateOf(b, '水', T0)).toBe('LOCKED');
  });
  it('đúng nhiều lần cùng một kiểu bài chưa đủ thuộc; cần nhiều kiểu bài', () => {
    let b: LearningBook = {};
    for (let i = 0; i < 5; i++) b = recordAttempt(b, '茶', 'zh2vi', true, T0 + i);
    expect(stateOf(b, '茶', T0 + 10)).toBe('PRACTICING');
    for (const k of kinds) b = recordAttempt(b, '茶', k, true, T0 + 20);
    expect(stateOf(b, '茶', T0 + 30)).toBe('MASTERED');
  });
  it('sai khi đã thuộc → cần ôn lại, và được ưu tiên trong hàng ôn', () => {
    let b: LearningBook = {};
    for (const k of kinds) for (let i = 0; i < 2; i++) b = recordAttempt(b, '茶', k, true, T0);
    b = recordAttempt(b, '水', 'zh2vi', true, T0);
    b = recordAttempt(b, '茶', 'speak', false, T0 + 1);
    expect(stateOf(b, '茶', T0 + 2)).toBe('NEEDS_REVIEW');
    expect(reviewQueue(b, T0 + 1e9)[0]).toBe('茶');
  });
  it('lâu không ôn từ đã thuộc → cần ôn lại', () => {
    let b: LearningBook = {};
    for (const k of kinds) b = recordAttempt(b, '茶', k, true, T0);
    expect(stateOf(b, '茶', T0 + 1000)).toBe('MASTERED');
    expect(stateOf(b, '茶', T0 + 30 * 86_400_000)).toBe('NEEDS_REVIEW');
  });
  it('ngưỡng chỉnh được', () => {
    let b: LearningBook = {};
    b = recordAttempt(b, '茶', 'zh2vi', true, T0, { ...MASTERY, kinds: 1, streak: 1 });
    expect(stateOf(b, '茶', T0)).toBe('MASTERED');
  });
});

describe('lên cấp HSK', () => {
  const masterAll = (lv: number, now: number) => {
    let b: LearningBook = {};
    for (const w of newWords(lv)) for (const k of ['zh2vi', 'speak', 'vi2zh'] as AssessKind[]) b = recordAttempt(b, w.zh, k, true, now);
    return b;
  };
  it('người mới đang học HSK 1, HSK 2 bị khóa', () => {
    const r = freshHsk();
    expect(passedLevel(r)).toBe(0);
    expect(studyLevel(r)).toBe(1);
    expect(levelProgress({}, r, 2, T0).locked).toBe(true);
    expect(canIntroduce(r, '老虎')).toBe(false);
    expect(canIntroduce(r, '谢谢')).toBe(true);
    expect(canIntroduce(r, '牙齿')).toBe(true); // ngoài HSK: từ riêng của game
  });
  it('chưa giới thiệu đủ từ thì không được thi; XP nhân vật không liên quan', () => {
    const b = introduce({}, '茶', T0);
    const g = examGate(b, freshHsk(), 1, T0);
    expect(g.ok).toBe(false);
    expect(g.why).toBe('not_introduced');
    expect(submitExam(b, freshHsk(), 1, 1, T0).passed).toBe(false);
  });
  it('giới thiệu đủ nhưng chưa thuộc → không được thi', () => {
    let b: LearningBook = {};
    for (const w of newWords(1)) b = introduce(b, w.zh, T0);
    expect(examGate(b, freshHsk(), 1, T0).why).toBe('not_mastered');
    expect(levelProgress(b, freshHsk(), 1, T0)).toMatchObject({ total: 150, introduced: 150, mastered: 0, remaining: 150 });
  });
  it('thuộc hết + đậu bài thi → lên HSK 2; thi trượt thì vẫn HSK 1', () => {
    const b = masterAll(1, T0);
    expect(examGate(b, freshHsk(), 1, T0 + 1).ok).toBe(true);
    const fail = submitExam(b, freshHsk(), 1, 0.5, T0 + 1);
    expect(fail.passed).toBe(false);
    expect(studyLevel(fail.record)).toBe(1);
    const ok = submitExam(b, fail.record, 1, 0.9, T0 + 2);
    expect(ok.passed).toBe(true);
    expect(studyLevel(ok.record)).toBe(2);
    expect(canIntroduce(ok.record, '长')).toBe(true);
  });
  it('không thi vượt cấp', () => {
    const b = masterAll(2, T0);
    expect(examGate(b, freshHsk(), 2, T0).why).toBe('locked');
  });
  it('từ mới kế tiếp thuộc cấp đang học, ưu tiên từ của game', () => {
    expect(nextNewWord({}, freshHsk())?.lv).toBe(1);
    expect(nextNewWord({}, freshHsk(), ['茶'])?.zh).toBe('茶');
  });
});

describe('kiểm tra câu theo vốn từ', () => {
  it('tách từ khớp dài nhất', () => {
    expect(tokenize('我喜欢喝茶。')).toEqual(['我', '喜欢', '喝', '茶']);
  });
  it('báo từ chưa học, cho phép từ đang dạy', () => {
    const known = new Set(['我', '喝', '茶']);
    expect(unknownWords('我喜欢喝茶。', (w) => known.has(w))).toEqual(['喜欢']);
    expect(unknownWords('我喜欢喝茶。', (w) => known.has(w), { allow: ['喜欢'] })).toEqual([]);
  });
  it('từ riêng của game được nhận ra', () => {
    expect(tokenize('一只老虎', (s) => s === '老虎')).toEqual(['一', '只', '老虎']);
  });
});
