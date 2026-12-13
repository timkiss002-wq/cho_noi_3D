import { describe, expect, it } from 'vitest';
import npcs from '../data/npcs.json';
import { activeEntry, hourZh, inRange, startWalker, stepWalker, worldHour, type ScheduleEntry } from './schedule';
import { buildPhysics } from '../environments/layout';
import { groundHeight, pushOut } from '../physics/world';
import { merchantTalk, qtyBefore } from '../economy/merchant';

const world = buildPhysics([]);
const scheduled = (npcs as { id: string; schedule?: ScheduleEntry[] }[]).filter((n) => n.schedule);

describe('giờ trong game', () => {
  it('bắt đầu 8 giờ, 1 phút = 1 giờ', () => {
    expect(worldHour(0)).toBe(8);
    expect(worldHour(60 * 12)).toBe(20);
    expect(worldHour(60 * 20)).toBe(4);
    expect(hourZh(8)).toBe('早上八点');
    expect(hourZh(19.5)).toBe('晚上七点');
    expect(inRange(23, 19, 7)).toBe(true);
    expect(inRange(12, 19, 7)).toBe(false);
  });
});

describe('lịch NPC', () => {
  it('có商人, 猎人, 守卫 với lịch', () => {
    expect(scheduled.map((n) => n.id).sort()).toEqual(['lieren', 'shangren', 'shouwei']);
  });
  it.each(scheduled.map((n) => [n.id, n] as const))('%s: mọi đoạn đường đi trên mặt đất, không xuyên vật cản', (_, n) => {
    const sch = n.schedule!;
    const segs: [number, number][][] = [];
    sch.forEach((e, i) => {
      for (let k = 0; k + 1 < e.route.length; k++) segs.push([e.route[k], e.route[k + 1]]);
      const next = sch[(i + 1) % sch.length];
      segs.push([e.route[e.route.length - 1], next.route[0]]);
    });
    for (const [[ax, az], [bx, bz]] of segs) {
      const L = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t <= L; t += 0.2) {
        const x = ax + (bx - ax) * (t / (L || 1)); const z = az + (bz - az) * (t / (L || 1));
        const y = groundHeight(x, z, world);
        expect(y, `${n.id} ${x.toFixed(1)},${z.toFixed(1)}`).not.toBeNull();
        const p = pushOut(x, z, 0.3, y!, world);
        expect(Math.hypot(p.x - x, p.z - z), `${n.id} kẹt ở ${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(0.02);
      }
    }
  });
  it('đổi giờ thì NPC đi sang lộ trình mới và tới nơi', () => {
    const sch = scheduled.find((n) => n.id === 'lieren')!.schedule!;
    let w = startWalker(sch, 10);
    expect([w.x, w.z]).toEqual([3.6, 24.0]);
    for (let i = 0; i < 2000; i++) w = stepWalker(w, sch, 20, 0.05, 1.4, false);
    expect(activeEntry(sch, 20)).toBe(1);
    expect([w.x, w.z]).toEqual([0.2, 5.9]);
  });
  it('tuần tra qua lại, đứng lại khi nói chuyện', () => {
    const sch = scheduled.find((n) => n.id === 'shouwei')!.schedule!;
    let w = startWalker(sch, 10);
    const xs = new Set<number>();
    for (let i = 0; i < 1500; i++) { w = stepWalker(w, sch, 10, 0.05, 1.2, false); xs.add(Math.round(w.x)); }
    expect(xs.has(-4) && xs.has(1)).toBe(true);
    const before = { ...w };
    w = stepWalker(w, sch, 10, 0.5, 1.2, true);
    expect([w.x, w.z]).toEqual([before.x, before.z]);
  });
});

describe('商人 bán 药水', () => {
  it('đọc số lượng', () => {
    expect(qtyBefore('我要两瓶药水', '瓶')).toBe(2);
    expect(qtyBefore('我要药水', '瓶')).toBe(1);
    expect(qtyBefore('给我3瓶药水', '瓶')).toBe(3);
  });
  it('mua, thiếu tiền, sửa lượng từ', () => {
    expect(merchantTalk('我要两瓶药水', 20)).toMatchObject({ coins: -10, potions: 2 });
    expect(merchantTalk('我要五瓶药水', 20)!.potions).toBe(0);
    expect(merchantTalk('我要一个药水', 20)!.reply.zh).toContain('一瓶');
    expect(merchantTalk('你好', 20)).toBeNull();
  });
});

describe('đứng yên ở điểm cuối', () => {
  it('lộ trình không tuần tra: bắt đầu ở cuối thì đứng yên', () => {
    const sch = scheduled.find((n) => n.id === 'lieren')!.schedule!;
    let w = startWalker(sch, 10);
    for (let i = 0; i < 200; i++) w = stepWalker(w, sch, 10, 0.05, 1.4, false);
    expect([w.x, w.z]).toEqual([3.6, 24.0]);
  });
});
