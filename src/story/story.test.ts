import { describe, it, expect } from 'vitest';
import { storyStep, currentStep, storyMinigame, type StoryStep } from './story';
import { isAskWhere, findPlace, sideOf, directionReply, type Place } from './directions';
import { matchIntent, type ItemDef } from '../nlu/matcher';
import { groundHeight, pushOut } from '../physics/world';
import { buildPhysics } from '../environments/layout';
import storyJson from '../data/story.json';
import placesJson from '../data/places.json';
import npcsJson from '../data/npcs.json';
import itemsJson from '../data/items.json';

const steps = storyJson as StoryStep[];
const places = placesJson as Place[];
const items = itemsJson as ItemDef[];
const say = (at: number, npc: string, text: string, hold: Record<string, number> = {}) =>
  storyStep(at, steps, npc, text, matchIntent(text, items).intent, hold);

describe('chuỗi nhiệm vụ hồi 1', () => {
  it('chỉ mở sau khi xong một việc của 王奶奶', () => {
    expect(currentStep(0, steps, 0)).toBeNull();
    expect(currentStep(0, steps, 1)?.id).toBe('q3');
  });
  it('đi hết Q3 → Q6b', () => {
    expect(say(0, 'sunyeye', '你好')).toBeNull(); // chào không phải nhận lời
    let r = say(0, 'sunyeye', '好的')!;
    expect(r.at).toBe(1);
    expect(say(1, 'sunyeye', '好的')).toBeNull(); // sai người
    r = say(1, 'chenyisheng', '给你', { huangcaoyao: 2 })!;
    expect(r.advanced).toBe(false);
    expect(r.reply.zh).toBe('还不够。');
    r = say(1, 'chenyisheng', '给你', { huangcaoyao: 3 })!;
    expect(r.delta).toEqual({ huangcaoyao: -3, yao: 1 });
    r = say(2, 'sunyeye', '给你', { yao: 1 })!;
    expect(r.coins).toBe(20);
    expect(r.at).toBe(3);
    r = say(3, 'sunyeye', '可以')!;
    expect(r.at).toBe(4);
    expect(say(4, 'zhangayi', '你好')).toBeNull();
    r = say(4, 'zhangayi', '灯笼节你能做茶吗？')!;
    expect(r.at).toBe(5);
    expect(r.xp).toBe(15);
  });
  it('bước mini-game: 好的 để mở trò, đủ điểm mới qua', () => {
    const q7 = steps.findIndex((s) => s.id === 'q7');
    expect(say(q7, 'zhaolaoshi', '好的')?.start).toBe('riddle');
    expect(storyMinigame(q7, steps, 'shop', 5)).toBeNull();
    expect(storyMinigame(q7, steps, 'riddle', 2)?.advanced).toBe(false);
    const r = storyMinigame(q7, steps, 'riddle', 3)!;
    expect(r.at).toBe(q7 + 1);
    expect(steps[r.at].npc).toBe('boss');
    expect(say(r.at, 'boss', '好的')?.start).toBe('shop');
  });
  it('mọi NPC trong chuỗi đều tồn tại', () => {
    const ids = new Set((npcsJson as { id: string }[]).map((n) => n.id));
    for (const s of steps) expect(ids.has(s.npc)).toBe(true);
  });
});

describe('hỏi đường', () => {
  it('nhận câu hỏi đường và tìm nơi', () => {
    expect(isAskWhere('药店在哪儿？')).toBe(true);
    expect(isAskWhere('茶馆怎么走')).toBe(true);
    expect(isAskWhere('我要两个包子')).toBe(false);
    expect(findPlace('药店在哪儿', places)?.id).toBe('yaodian');
    expect(findPlace('请问，兰州拉面在哪里？', places)?.id).toBe('mianguan');
  });
  it('trước, sau, trái, phải theo hướng camera', () => {
    // yaw 0: nhìn về -z, bên phải là +x
    expect(sideOf(0, 0, 0, 0, -10)).toBe('前面');
    expect(sideOf(0, 0, 0, 0, 10)).toBe('后面');
    expect(sideOf(0, 0, 0, 10, 0)).toBe('右边');
    expect(sideOf(0, 0, 0, -10, 0)).toBe('左边');
    // quay 90° sang trái (yaw = π/2): nhìn về -x
    expect(sideOf(0, 0, Math.PI / 2, -10, 0)).toBe('前面');
  });
  it('câu trả lời', () => {
    const p = places.find((x) => x.id === 'yaodian')!;
    expect(directionReply(p, 5.6, 5, 0).zh).toBe('药店在你前面，不远。');
    expect(directionReply(p, 5.6, -4, 0).zh).toBe('药店就在这儿！');
  });
});

describe('NPC mới đứng chỗ đi tới được', () => {
  const world = buildPhysics([]);
  for (const n of npcsJson as { id: string; position?: number[] }[]) {
    if (!n.position) continue;
    it(n.id, () => {
      const [x, , z] = n.position!;
      expect(groundHeight(x, z, world)).not.toBeNull();
      const q = pushOut(x, z, 0.3, 0, world);
      expect(Math.hypot(q.x - x, q.z - z)).toBeLessThan(0.05);
    });
  }
  for (const p of places) {
    it(`nơi ${p.id} trên đảo A`, () => expect(groundHeight(p.x, p.z, world)).not.toBeNull());
  }
});
