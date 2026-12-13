import { describe, expect, it } from 'vitest';
import missionsJson from '../data/missions.json';
import npcs from '../data/npcs.json';
import monsters from '../data/monsters.json';
import gathers from '../data/gatherables.json';
import { matchBest } from '../nlu/matcher';
import items from '../data/items.json';
import { WORDS } from '../language/vocab';
import { missionFor, missionHsk, missionTalk, progressOf, type MissionDef, type Missions } from './missions';
import type { ItemDef } from '../nlu/matcher';

const DEFS = missionsJson as MissionDef[];
const names = (id: string) => {
  const m = monsters.find((x) => x.id === id);
  if (m) return { zh: m.zh, vi: m.vi };
  const g = gathers.find((x) => x.id === id);
  if (g) return { zh: g.hanzi, vi: g.vi };
  return { zh: id === 'laohu_yachi' ? '老虎的牙齿' : id, vi: id };
};
const talk = (st: Missions, text: string, kills = {}, hold = {}) =>
  missionTalk(DEFS, st, 'cunzhang', text, matchBest([text], items as ItemDef[]).intent, kills, hold, names);

describe('dữ liệu nhiệm vụ', () => {
  it('NPC giao việc tồn tại, từ cần dạy có trong từ điển, quái và đồ tồn tại', () => {
    for (const d of DEFS) {
      expect(npcs.some((n) => n.id === d.giver), d.giver).toBe(true);
      for (const w of d.teach) expect(WORDS.some((x) => x.zh === w), w).toBe(true);
      for (const o of d.objectives) {
        if (o.kind === 'kill') expect(monsters.some((m) => m.id === o.monster)).toBe(true);
      }
    }
  });
  it('cấp HSK của nhiệm vụ tính từ từ vựng', () => {
    expect(missionHsk(DEFS.find((d) => d.id === 'cun_tiger')!)).toBe(5); // 消灭 là HSK 5 (HSK 2.0)
    expect(missionHsk(DEFS.find((d) => d.id === 'cun_flowers')!)).toBe(4); // 朵 là HSK 4 (HSK 2.0)
  });
});

describe('nhiệm vụ săn hổ', () => {
  it('村长 giao việc, nhận bằng 好的', () => {
    expect(missionFor(DEFS, {}, 'cunzhang')?.def.id).toBe('cun_tiger');
    expect(talk({}, '老虎在哪儿')).toBeNull();
    const out = talk({}, '好的', { tiger: 2 })!;
    expect(out.event).toBe('accepted');
    expect(out.missions.cun_tiger).toMatchObject({ status: 'active', killBase: { tiger: 2 } });
  });
  it('chưa hạ hổ thì nhắc tiến độ; hổ hạ trước khi nhận không tính', () => {
    const st: Missions = { cun_tiger: { status: 'active', killBase: { tiger: 2 } } };
    const out = talk(st, '给你', { tiger: 2 }, { laohu_yachi: 1 })!;
    expect(out.event).toBe('progress');
    expect(out.reply.vi).toContain('0/1');
  });
  it('hạ hổ, có răng, nói 我打败了老虎 thì xong, nộp răng, nhận thưởng', () => {
    const st: Missions = { cun_tiger: { status: 'active', killBase: { tiger: 0 } } };
    const out = talk(st, '我打败了老虎', { tiger: 1 }, { laohu_yachi: 1 })!;
    expect(out.event).toBe('completed');
    expect(out.delta).toEqual({ laohu_yachi: -1 });
    expect(out.coins).toBe(30);
    expect(missionFor(DEFS, out.missions, 'cunzhang')?.def.id).toBe('cun_flowers');
  });
  it('tiến độ dùng lượng từ đúng', () => {
    const p = progressOf(DEFS[0], { status: 'active', killBase: {} }, { tiger: 1 }, {}, names);
    expect(p[0].label).toContain('一只老虎');
    expect(p[0].ok).toBe(true);
    expect(p[1].ok).toBe(false);
  });
});

describe('nhiệm vụ thu thập', () => {
  const done: Missions = { cun_tiger: { status: 'done', killBase: {} } };
  it('cần 三朵蓝色的花', () => {
    const acc = talk(done, '可以')!;
    expect(acc.event).toBe('accepted');
    const p = progressOf(DEFS[1], acc.missions.cun_flowers, {}, { lanhua: 1 }, names);
    expect(p[0].label).toContain('三朵蓝色的花');
    expect(talk(acc.missions, '给你', {}, { lanhua: 2 })!.event).toBe('progress');
    const fin = talk(acc.missions, '给你', {}, { lanhua: 3 })!;
    expect(fin.event).toBe('completed');
    expect(fin.delta).toEqual({ lanhua: -3 });
  });
});
