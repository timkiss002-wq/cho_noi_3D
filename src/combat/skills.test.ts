import { describe, expect, it } from 'vitest';
import skillsJson from '../data/skills.json';
import { canCast, skillFromSpeech, teachTalk, type SkillDef } from './skills';

const S = skillsJson as SkillDef[];

describe('kỹ năng', () => {
  it('đủ 6 kỹ năng, phím 1–6 không trùng', () => {
    expect(S.map((s) => s.zh)).toEqual(['火球', '治疗', '快跑', '保护', '冰冻', '雷电']);
    expect(new Set(S.map((s) => s.key)).size).toBe(6);
  });
  it('điều kiện dùng', () => {
    const f = S[0];
    expect(canCast(f, [], {}, 0, 100)).toBe('unlearned');
    expect(canCast(f, ['huoqiu'], { huoqiu: 5 }, 1, 100)).toBe('cooldown');
    expect(canCast(f, ['huoqiu'], {}, 1, 5)).toBe('stamina');
    expect(canCast(f, ['huoqiu'], { huoqiu: 5 }, 6, 100)).toBe('ok');
  });
  it('gọi tên kỹ năng bằng giọng nói', () => {
    expect(skillFromSpeech('火球！', S)?.id).toBe('huoqiu');
    expect(skillFromSpeech('雷电', S)?.id).toBe('leidian');
    expect(skillFromSpeech('你好', S)).toBeNull();
  });
  it('赵老师 dạy: trả tiền, nói lại tên mới học được', () => {
    expect(teachTalk('你好', 50, [], null, S)).toBeNull();
    const a = teachTalk('我要学火球', 50, [], null, S)!;
    expect(a).toMatchObject({ coins: -20, pending: 'huoqiu' });
    const wrong = teachTalk('雷电', 30, [], 'huoqiu', S)!;
    expect(wrong.learned).toEqual([]);
    const ok = teachTalk('火球', 30, [], 'huoqiu', S)!;
    expect(ok).toMatchObject({ learned: ['huoqiu'], pending: null });
    expect(teachTalk('我要学雷电', 10, [], null, S)!.coins).toBe(0);
    expect(teachTalk('我要学火球', 99, ['huoqiu'], null, S)!.reply.zh).toContain('已经会');
  });
  it('藏书阁: đã đọc sách trên giá thì học miễn phí, chưa đọc thì được bảo đi đọc', () => {
    const read = new Set(['冰冻']);
    const price = (s: SkillDef) => (read.has(s.zh) ? 0 : -1);
    expect(teachTalk('我要学冰冻', 0, [], null, S, price)).toMatchObject({ coins: -0, pending: 'bingdong' });
    expect(teachTalk('我要学雷电', 99, [], null, S, price)!.reply.zh).toContain('书架');
  });
});
