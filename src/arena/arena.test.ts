import { describe, expect, it } from 'vitest';
import { ARENA, arenaFoes, arenaTalk, freshArena } from './arena';
import { pkOver, pkTurn, pkWords, PK_HP } from './pk';
import { MONSTER_DEFS } from '../combat/runtime';
import { spawnMonster, startDuel, stepMonster } from '../combat/ai';
import { WORDS } from '../language/vocab';
import { ISLANDS } from '../environments/layout';

describe('đấu trường', () => {
  const foes = arenaFoes(MONSTER_DEFS);
  it('có 3 đối thủ theo bậc, đứng trong sàn trên đảo D', () => {
    expect(foes.map((f) => f.zh)).toEqual(['木头人', '士兵', '冠军']);
    const d = ISLANDS.find((i) => i.id === 'D')!;
    for (const f of foes) {
      expect(Math.hypot(f.spawn[0].x - ARENA.x, f.spawn[0].z - ARENA.z)).toBeLessThan(ARENA.r);
      expect(Math.hypot(f.spawn[0].x - d.x, f.spawn[0].z - d.z)).toBeLessThan(d.r - 1);
    }
  });
  it('thách đấu lần lượt; chưa thắng 木头人 thì không đấu 士兵', () => {
    expect(arenaTalk('我要挑战', freshArena(), MONSTER_DEFS)?.action).toEqual({ kind: 'duel', id: 'mutouren' });
    expect(arenaTalk('我要挑战士兵', freshArena(), MONSTER_DEFS)?.action).toBeNull();
    expect(arenaTalk('我要挑战士兵', { duels: ['mutouren'], pk: [] }, MONSTER_DEFS)?.action).toEqual({ kind: 'duel', id: 'shibing' });
    expect(arenaTalk('你好', freshArena(), MONSTER_DEFS)).toBeNull();
  });
  it('词语比赛 là đấu từ vựng, không phải đấu võ', () => {
    expect(arenaTalk('我要参加词语比赛', freshArena(), MONSTER_DEFS)?.action).toEqual({ kind: 'pk', tier: 1 });
    expect(arenaTalk('高级词语PK', freshArena(), MONSTER_DEFS)?.action).toBeNull();
    expect(arenaTalk('词语PK', { duels: [], pk: [1] }, MONSTER_DEFS)?.action).toEqual({ kind: 'pk', tier: 2 });
  });
  it('đối thủ ẩn cho tới khi được thách đấu, không tự hồi sinh', () => {
    const m = spawnMonster(foes[0], 0);
    expect(m.state).toBe('dead');
    const ctx = { dt: 0.1, now: 100, px: 0, pz: -30, playerAlive: true, rng: () => 0.5, move: (_x: number, _z: number, nx: number, nz: number) => ({ x: nx, z: nz }) };
    stepMonster(m, ctx);
    expect(m.state).toBe('dead');
    startDuel(m, 100);
    for (let i = 0; i < 20; i++) stepMonster(m, { ...ctx, now: 100 + i * 0.1 });
    expect(m.state).not.toBe('dead');
    expect(Math.hypot(m.x - 0, m.z + 30)).toBeLessThan(Math.hypot(foes[0].spawn[0].x, foes[0].spawn[0].z + 30));
  });
});

describe('词语PK', () => {
  it('4 câu đúng là thắng, chuỗi đúng đánh mạnh hơn', () => {
    let s = { me: PK_HP, foe: PK_HP, combo: 0 };
    s = pkTurn(s, true); s = pkTurn(s, true); s = pkTurn(s, true);
    expect(s.foe).toBe(100 - 25 - 25 - 35);
    s = pkTurn(s, true);
    expect(pkOver(s)).toBe('win');
  });
  it('sai 4 lần là thua', () => {
    let s = { me: PK_HP, foe: PK_HP, combo: 0 };
    for (let i = 0; i < 4; i++) s = pkTurn(s, false);
    expect(pkOver(s)).toBe('lose');
  });
  it('chọn từ đã biết trước, đúng cấp', () => {
    const known = { 老师: 1, 吃: 1 };
    const ws = pkWords(WORDS, known, 2, 8, () => 0.3);
    expect(ws.length).toBe(8);
    expect(ws.every((w) => (w.hsk ?? 9) <= 2)).toBe(true);
    const inBook = ws.filter((w) => w.zh in known).length;
    expect(inBook).toBe(Object.keys(known).filter((k) => WORDS.some((w) => w.zh === k && (w.hsk ?? 9) <= 2)).length);
  });
});
