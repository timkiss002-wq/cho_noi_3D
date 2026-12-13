import { tokenize } from '../nlu/pinyin';

/**
 * Chim cưỡi 小云 (Xiǎo Yún): loài 云羽鸟 tự thiết kế (lông trắng ngọc, cánh lót xanh ngọc, mào vàng, hai dải đuôi dài phát sáng).
 * Phần logic thuần ở đây (hiểu lệnh nói, bay, bay về/đến) để kiểm thử không cần trình duyệt.
 */
export const BIRD_NAME = '小云';

export type BirdCmd = 'call' | 'fly' | 'fast' | 'slow' | 'up' | 'down' | 'land' | 'home';

/** Lệnh dạy cho người chơi: chữ Hán, pinyin, nghĩa (thứ tự dùng trong bảng hướng dẫn). */
export const BIRD_WORDS: { cmd: BirdCmd; zh: string; py: string; vi: string }[] = [
  { cmd: 'call', zh: '小云，过来！', py: 'Xiǎo Yún, guòlái!', vi: 'Tiểu Vân, lại đây!' },
  { cmd: 'fly', zh: '飞吧！', py: 'fēi ba!', vi: 'Bay nào! (đang ngồi trên lưng)' },
  { cmd: 'fast', zh: '快一点！', py: 'kuài yìdiǎn!', vi: 'Nhanh lên một chút!' },
  { cmd: 'slow', zh: '慢一点！', py: 'màn yìdiǎn!', vi: 'Chậm lại một chút!' },
  { cmd: 'up', zh: '上去！', py: 'shàngqu!', vi: 'Bay lên!' },
  { cmd: 'down', zh: '下去！', py: 'xiàqu!', vi: 'Hạ thấp xuống!' },
  { cmd: 'land', zh: '下来！', py: 'xiàlai!', vi: 'Đáp xuống (khi gần mặt đất)!' },
  { cmd: 'home', zh: '回家！', py: 'huí jiā!', vi: 'Về tổ!' },
];

/** pinyin không dấu, nối liền: "小云过来" → "xiaoyunguolai" */
const py = (s: string) => tokenize(s).map((t) => t.py || t.ch).join('');

/**
 * Hiểu câu nói thành lệnh cho chim. Thử theo chữ Hán trước, rồi theo pinyin không dấu
 * (máy nghe có thể ra 晓云/小芸 thay cho 小云, 果来 thay cho 过来).
 */
export function parseBirdCommand(alts: string[], riding: boolean): BirdCmd | null {
  for (const a of alts) {
    const t = a.replace(/\s/g, '');
    const p = py(t);
    if (/回家/.test(t) || p.includes('huijia')) return 'home';
    if (/下来|降落|停下/.test(t) || p.includes('xialai')) return 'land';
    if (riding && /快/.test(t)) return 'fast';
    if (riding && /慢/.test(t)) return 'slow';
    if (riding && /下去|往下|低一点/.test(t)) return 'down';
    if (riding && /上去|往上|高一点|上/.test(t)) return 'up';
    if (riding && /下/.test(t)) return 'down';
    if (/起飞|飞/.test(t) || /(^|[^a-z])fei/.test(p) || p.startsWith('fei')) return riding ? 'fly' : 'call';
    if (/过来|过來/.test(t) || p.includes('guolai') || p.includes('xiaoyun')) return 'call';
  }
  return null;
}

// ---------------------------------------------------------------- bay
export interface Vec { x: number; y: number; z: number }
export interface Flight {
  pos: Vec;
  /** hướng bay ngang (rad), cùng quy ước với player.heading (0 = +Z) */
  heading: number;
  speed: number;
  vy: number;
  bank: number;
  /** tốc độ tối đa nhân thêm (lệnh 快/慢) */
  gear: number;
}
export interface FlightInput {
  forward: boolean; back: boolean; up: boolean; boost: boolean;
  /** góc camera: yaw (0 = camera ở +Z nhìn về -Z), pitch (>0 nhìn xuống) */
  camYaw: number; camPitch: number;
  /** nâng/hạ do lệnh nói (−1..1), giảm dần ở ngoài */
  lift: number;
}

export const FLIGHT = {
  cruise: 14, boost: 26, glide: 4, accel: 2.2, turnRate: 2.4, climb: 7,
  /** tâm và bán kính vùng bay (vòng đá karst ở ngoài) */
  cx: 0, cz: 12, radius: 118, minY: -10, maxY: 60,
  /** khoảng sát đất khi bay ngang qua đảo */
  clearance: 0.9,
  /** pitch "trung tính" của camera (nhìn ngang) */
  neutralPitch: 0.32,
};

/** Một bước bay: hướng bay xoay dần về hướng camera nhìn, nhìn xuống thì bổ nhào, Space bay lên. */
export function stepFlight(f: Flight, inp: FlightInput, dt: number, groundAt: (x: number, z: number) => number | null): Flight {
  const want = inp.camYaw + Math.PI; // camera ở sau lưng: hướng bay = ngược hướng camera đặt
  let diff = Math.atan2(Math.sin(want - f.heading), Math.cos(want - f.heading));
  const maxTurn = FLIGHT.turnRate * dt;
  const turn = Math.max(-maxTurn, Math.min(maxTurn, diff));
  diff = turn;
  const heading = f.heading + turn;
  const target = inp.forward ? (inp.boost ? FLIGHT.boost : FLIGHT.cruise) * f.gear : inp.back ? 0 : FLIGHT.glide;
  const speed = f.speed + (target - f.speed) * Math.min(1, dt * FLIGHT.accel);
  const look = -(inp.camPitch - FLIGHT.neutralPitch); // >0: nhìn lên
  const wantVy = (inp.forward ? Math.max(-1, Math.min(1, look * 1.6)) * speed * 0.7 : 0) + (inp.up ? FLIGHT.climb : 0) + inp.lift * FLIGHT.climb;
  const vy = f.vy + (wantVy - f.vy) * Math.min(1, dt * 3);
  let x = f.pos.x + Math.sin(heading) * speed * dt;
  let z = f.pos.z + Math.cos(heading) * speed * dt;
  let y = f.pos.y + vy * dt;
  // giữ trong vùng bay
  const dx = x - FLIGHT.cx;
  const dz = z - FLIGHT.cz;
  const d = Math.hypot(dx, dz);
  if (d > FLIGHT.radius) { x = FLIGHT.cx + (dx / d) * FLIGHT.radius; z = FLIGHT.cz + (dz / d) * FLIGHT.radius; }
  y = Math.max(FLIGHT.minY, Math.min(FLIGHT.maxY, y));
  const g = groundAt(x, z);
  if (g !== null && y < g + FLIGHT.clearance) y = g + FLIGHT.clearance;
  const bank = f.bank + ((-turn / Math.max(1e-4, maxTurn)) * 0.55 - f.bank) * Math.min(1, dt * 4);
  return { ...f, pos: { x, y, z }, heading, speed, vy, bank };
}

/** Bay tự động tới đích (đến chỗ người chơi / về tổ). Trả về vị trí mới và đã tới chưa. */
export function flyTo(pos: Vec, target: Vec, speed: number, dt: number): { pos: Vec; heading: number; arrived: boolean } {
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  const dz = target.z - pos.z;
  const d = Math.hypot(dx, dy, dz);
  const heading = Math.atan2(dx, dz);
  const step = speed * dt;
  if (d <= step || d < 0.05) return { pos: { ...target }, heading, arrived: true };
  // bay vòng lên cao ở quãng giữa để không cắm vào đảo
  const arc = Math.min(1, d / 12) * 2.2 * dt;
  return { pos: { x: pos.x + (dx / d) * step, y: pos.y + (dy / d) * step + arc, z: pos.z + (dz / d) * step }, heading, arrived: false };
}

/** Có đáp xuống được không: phải có đất bên dưới, cách không quá `max` mét. */
export function canLand(pos: Vec, groundAt: (x: number, z: number) => number | null, max = 3.5): number | null {
  const g = groundAt(pos.x, pos.z);
  if (g === null) return null;
  return pos.y - g <= max ? g : null;
}
