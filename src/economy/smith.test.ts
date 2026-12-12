import { describe, expect, it } from 'vitest';
import gearJson from '../data/gear.json';
import { emptyGear, gearBonus, smithTalk, usedMeasure, type GearDef } from './smith';
import { WORDS } from '../language/vocab';
import { measureFor } from '../language/classifiers';

const G = gearJson as GearDef[];

describe('lò rèn 铁匠', () => {
  it('mua 木剑 đủ tiền thì trừ xu và tự trang bị', () => {
    const out = smithTalk('我要买一把木剑', 20, emptyGear, G, {});
    expect(out.coins).toBe(-15);
    expect(out.gear.equip.weapon).toBe('mujian');
    expect(gearBonus(out.gear, G).atk).toBe(4);
  });
  it('sai lượng từ thì được sửa nhưng vẫn bán', () => {
    const out = smithTalk('我要一个木剑', 20, emptyGear, G, {});
    expect(out.reply.zh).toContain('一把木剑');
    expect(out.coins).toBe(-15);
    expect(usedMeasure('一件衣服', '衣服')).toBe('件');
  });
  it('không đủ tiền, đã có, hỏi giá, nói 剑 mơ hồ', () => {
    expect(smithTalk('我要铁剑', 10, emptyGear, G, {}).coins).toBe(0);
    expect(smithTalk('铁剑多少钱', 99, emptyGear, G, {}).reply.zh).toContain('五十');
    const have = { owned: ['mujian'], equip: { weapon: 'mujian' } };
    expect(smithTalk('我要木剑', 99, have, G, {}).reply.zh).toContain('已经有');
    expect(smithTalk('我要买剑', 99, emptyGear, G, {}).reply.zh).toBe('木剑还是铁剑？');
  });
  it('mua 铁剑 thay 木剑; mua 帽子 vào ô đầu', () => {
    const a = smithTalk('我要铁剑', 99, { owned: ['mujian'], equip: { weapon: 'mujian' } }, G, {});
    expect(a.gear.equip.weapon).toBe('tiejian');
    const b = smithTalk('我买一顶帽子', 99, a.gear, G, {});
    expect(b.gear.equip).toEqual({ weapon: 'tiejian', head: 'maozi' });
    expect(gearBonus(b.gear, G)).toEqual({ atk: 10, def: 2 });
  });
  it('bán 老虎的牙齿 được 25 xu; 买 không bị hiểu thành 卖', () => {
    const s = smithTalk('我要卖老虎的牙齿', 0, emptyGear, G, { laohu_yachi: 1 });
    expect(s).toMatchObject({ coins: 25, sold: 'laohu_yachi' });
    expect(smithTalk('我要卖牙齿', 0, emptyGear, G, {}).coins).toBe(0);
    expect(smithTalk('我要买木剑', 99, emptyGear, G, { laohu_yachi: 1 }).sold).toBeUndefined();
  });
  it('lượng từ trang bị khớp từ điển lượng từ khi có', () => {
    for (const g of G) {
      const w = WORDS.find((x) => x.zh === g.zh);
      if (w?.measure) expect(w.measure).toBe(g.measure);
    }
    expect(measureFor('书')).toBe('本');
  });
});
