import { describe, it, expect } from 'vitest';
import { candidates, pickDue, grade, answers, INTERVALS, type VocabEntry } from './review';
import { makeBoard, onSay, onPick, onAsk, boardReward, TASK_COINS, ALL_BONUS } from './board';

const vocab: VocabEntry[] = [
  { zh: '草', pinyin: 'cǎo', vi: 'cỏ' },
  { zh: '黄色的草药', pinyin: 'huángsè de cǎoyào', vi: 'thảo dược màu vàng' },
  { zh: '药店', pinyin: 'yàodiàn', vi: 'hiệu thuốc' },
  { zh: '无意', pinyin: 'wúyì', vi: '' },
];

describe('ôn tập ngắt quãng', () => {
  it('chỉ hỏi từ đã gặp, có nghĩa', () => {
    const c = candidates({ 草: {}, 无意: {}, 药店: {} }, vocab);
    expect(c.map((v) => v.zh)).toEqual(['草', '药店']);
  });
  it('trả lời đúng lên cấp, hỏi lại muộn hơn; sai về cấp 0', () => {
    let st = grade({}, '草', true, 0);
    expect(st['草']).toEqual({ level: 1, due: INTERVALS[1] });
    st = grade(st, '草', true, 0);
    expect(st['草'].level).toBe(2);
    st = grade(st, '草', false, 100);
    expect(st['草']).toEqual({ level: 0, due: 100 + INTERVALS[0] });
  });
  it('lấy từ đến hạn, quá hạn lâu nhất trước, bỏ qua từ vừa hỏi', () => {
    const c = vocab.slice(0, 3);
    const st = { 草: { level: 1, due: 500 }, 黄色的草药: { level: 1, due: 100 }, 药店: { level: 3, due: 10_000 } };
    expect(pickDue(c, st, 1000)?.zh).toBe('黄色的草药');
    expect(pickDue(c, st, 1000, ['黄色的草药'])?.zh).toBe('草');
    expect(pickDue(c, st, 50)).toBeNull();
  });
  it('chấm câu trả lời', () => {
    expect(answers('黄色的草药', vocab[1])).toBe(true);
    expect(answers('是黄色草药', vocab[1])).toBe(false);
    expect(answers('药店', vocab[2])).toBe(true);
  });
});

describe('bảng tin làng', () => {
  const npcs = [{ id: 'sunyeye', name: '孙爷爷' }, { id: 'zhangayi', name: '张阿姨' }];
  const gathers = [{ id: 'cao', hanzi: '草' }, { id: 'lanhua', hanzi: '蓝色的花' }];
  it('cùng ngày ra cùng bảng', () => {
    expect(makeBoard('2026-12-12', vocab, npcs, gathers)).toEqual(makeBoard('2026-12-12', vocab, npcs, gathers));
  });
  it('xong từng việc được xu, xong cả ba thêm thưởng một lần', () => {
    const b0 = makeBoard('2026-12-12', vocab.slice(0, 1), npcs, gathers);
    const say = b0.tasks[0];
    const pick = b0.tasks[1];
    if (say.kind !== 'say' || pick.kind !== 'pick') throw new Error();
    let b = onSay(b0, 'nobody', () => true);
    expect(b.tasks[0].done).toBe(false);
    b = onSay(b, say.npc, (w) => w.zh === '草');
    let r = boardReward(b0, b);
    expect(r.coins).toBe(TASK_COINS);
    const b1 = onPick(onPick(r.board, pick.item), pick.item);
    const b2 = onAsk(b1);
    r = boardReward(r.board, b2);
    expect(r.coins).toBe(2 * TASK_COINS + ALL_BONUS);
    expect(boardReward(r.board, onAsk(r.board)).coins).toBe(0);
  });
});
