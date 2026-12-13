import { describe, it, expect } from 'vitest';
import { pharmacyTalk, DOCTOR_PRICES } from './pharmacy';
import type { GatherDef } from '../nlu/gather';
import gathersJson from '../data/gatherables.json';

const gathers = gathersJson as GatherDef[];

describe('药店 của 陈医生', () => {
  it('bán 灵芝 giá cao hơn 王奶奶', () => {
    const out = pharmacyTalk('我想卖灵芝', { lingzhi: 2, cao: 3 }, gathers)!;
    expect(out.coins).toBe(2 * DOCTOR_PRICES.lingzhi);
    expect(out.bag).toEqual({ cao: 3 });
    expect(DOCTOR_PRICES.lingzhi).toBeGreaterThan(gathers.find((g) => g.id === 'lingzhi')!.price);
  });
  it('我想卖草药 bán mọi cây thuốc bác sĩ mua, giữ lại cỏ', () => {
    const out = pharmacyTalk('我想卖草药', { lanmogu: 1, faguanghua: 2, cao: 4 }, gathers)!;
    expect(out.coins).toBe(DOCTOR_PRICES.lanmogu + 2 * DOCTOR_PRICES.faguanghua);
    expect(out.bag).toEqual({ cao: 4 });
  });
  it('không mua cỏ', () => {
    const out = pharmacyTalk('我想卖草', { cao: 4 }, gathers)!;
    expect(out.coins).toBe(0);
    expect(out.reply.zh).toContain('王奶奶');
  });
  it('bào chế 药水 từ 2 黄色的草药', () => {
    const out = pharmacyTalk('请帮我做药水', { huangcaoyao: 5 }, gathers)!;
    expect(out.potions).toBe(2);
    expect(out.bag).toEqual({ huangcaoyao: 1 });
    expect(pharmacyTalk('做药水', { huangcaoyao: 1 }, gathers)!.potions).toBe(0);
  });
  it('hỏi mua gì; câu khác trả null', () => {
    expect(pharmacyTalk('你买什么', {}, gathers)!.reply.zh).toContain('灵芝');
    expect(pharmacyTalk('你好', {}, gathers)).toBeNull();
  });
});
