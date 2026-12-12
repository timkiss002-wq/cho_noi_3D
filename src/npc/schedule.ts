/**
 * Lịch sinh hoạt NPC theo giờ trong game (1 phút thật = 1 giờ game, bắt đầu 8 giờ sáng).
 * Mỗi mục lịch có lộ trình: đi lần lượt các điểm; `patrol` thì đi qua đi lại mãi.
 */
/** `loopFrom`: khi tuần tra chỉ đi qua lại từ điểm này tới cuối (các điểm trước là đường vào). */
export interface ScheduleEntry { from: number; to: number; route: [number, number][]; patrol?: boolean; loopFrom?: number }

export const START_HOUR = 8;
/** Giờ game (0–24, có phần lẻ) sau `sec` giây chơi */
export function worldHour(sec: number): number {
  return (START_HOUR + sec / 60) % 24;
}

export function inRange(h: number, from: number, to: number): boolean {
  return from <= to ? h >= from && h < to : h >= from || h < to;
}

export function activeEntry(schedule: ScheduleEntry[], hour: number): number {
  const i = schedule.findIndex((e) => inRange(hour, e.from, e.to));
  return i < 0 ? 0 : i;
}

export interface Walker { x: number; z: number; entry: number; idx: number; dir: 1 | -1; wait: number; moving: boolean; heading: number }

export function startWalker(schedule: ScheduleEntry[], hour: number): Walker {
  const entry = activeEntry(schedule, hour);
  const r = schedule[entry].route;
  const [x, z] = r[r.length - 1];
  return { x, z, entry, idx: r.length - 1, dir: 1, wait: 1, moving: false, heading: 0 };
}

/** Một bước đi. `paused` = đang nói chuyện / người chơi đứng gần: đứng lại. */
export function stepWalker(w: Walker, schedule: ScheduleEntry[], hour: number, dt: number, speed: number, paused: boolean): Walker {
  const entry = activeEntry(schedule, hour);
  let s = w;
  if (entry !== s.entry) s = { ...s, entry, idx: 0, dir: 1, wait: 0 };
  if (paused) return { ...s, moving: false };
  if (s.wait > 0) return { ...s, wait: s.wait - dt, moving: false };
  const e = schedule[s.entry];
  const [tx, tz] = e.route[s.idx];
  const dx = tx - s.x; const dz = tz - s.z;
  const d = Math.hypot(dx, dz);
  const step = speed * dt;
  if (d <= step) {
    // Tới điểm: điểm kế tiếp, hoặc quay đầu nếu tuần tra, hoặc đứng yên ở điểm cuối
    let idx = s.idx + s.dir;
    let dir = s.dir;
    if (idx >= e.route.length || idx < (e.loopFrom ?? 0)) {
      if (!e.patrol || e.route.length < 2) return { ...s, x: tx, z: tz, moving: false, wait: 1 };
      dir = (dir === 1 ? -1 : 1) as 1 | -1;
      idx = s.idx + dir;
    }
    return { ...s, x: tx, z: tz, idx, dir, wait: e.patrol ? 1.5 : 0.2, moving: false };
  }
  return { ...s, x: s.x + (dx / d) * step, z: s.z + (dz / d) * step, moving: true, heading: Math.atan2(dx, dz) };
}

/** Giờ dạng chữ Hán ngắn: 早上八点, 晚上七点 */
export function hourZh(h: number): string {
  const n = Math.floor(h);
  const part = n < 5 ? '凌晨' : n < 12 ? '早上' : n < 13 ? '中午' : n < 18 ? '下午' : '晚上';
  const h12 = n % 12 === 0 ? 12 : n % 12;
  const NUM = ['零', '一', '两', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  return `${part}${NUM[h12]}点`;
}
