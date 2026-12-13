/**
 * Tư thế thủ tục cho nhân vật người của người chơi (không dùng mô hình/hoạt ảnh tải ngoài).
 * Quy ước: nhân vật nhìn về +z; xoay x âm = đưa chi ra trước; xoay x dương ở thân = cúi về trước;
 * xoay z dương ở tay phải (phía +x) = giơ tay sang ngang.
 */
export type PoseName = 'idle' | 'walk' | 'run' | 'jump' | 'wave' | 'punch' | 'death' | 'sit';

export interface Joints {
  hipY: number; // độ cao hông so với chân (m)
  torsoX: number; torsoY: number; headX: number; headY: number;
  armLX: number; armLZ: number; foreL: number;
  armRX: number; armRZ: number; foreR: number;
  legLX: number; legLZ: number; shinL: number;
  legRX: number; legRZ: number; shinR: number;
  fall: number; // ngã ngửa (rad, âm = ngửa ra sau)
}

export const HIP = 0.92;

export const REST: Joints = {
  hipY: HIP, torsoX: 0, torsoY: 0, headX: 0, headY: 0,
  armLX: 0, armLZ: -0.1, foreL: -0.15,
  armRX: 0, armRZ: 0.1, foreR: -0.15,
  legLX: 0, legLZ: 0, shinL: 0,
  legRX: 0, legRZ: 0, shinR: 0,
  fall: 0,
};

/**
 * @param phase pha bước chân (rad), tăng theo quãng đường đi
 * @param t thời gian (s) cho thở / vẫy tay
 * @param act thời gian từ lúc bắt đầu động tác một lần (đấm), giây
 */
export function poseAt(name: PoseName, phase: number, t: number, act = 0): Joints {
  const j: Joints = { ...REST };
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  switch (name) {
    case 'idle': {
      const b = Math.sin(t * 1.8);
      j.hipY = HIP - 0.004 + b * 0.004;
      j.torsoX = 0.02 + b * 0.012;
      j.headX = -0.03 - b * 0.02;
      j.headY = Math.sin(t * 0.37) * 0.25 * Math.max(0, Math.sin(t * 0.21));
      j.armLZ = -0.1 - b * 0.02; j.armRZ = 0.1 + b * 0.02;
      break;
    }
    case 'walk': {
      j.hipY = HIP - 0.035 * Math.abs(s) + 0.01;
      j.legLX = -0.55 * s; j.legRX = 0.55 * s;
      j.shinL = 0.15 + 0.55 * Math.max(0, Math.sin(phase - 1.2));
      j.shinR = 0.15 + 0.55 * Math.max(0, -Math.sin(phase - 1.2));
      j.armLX = 0.45 * s; j.armRX = -0.45 * s;
      j.foreL = -0.25 - 0.2 * Math.max(0, -s); j.foreR = -0.25 - 0.2 * Math.max(0, s);
      j.torsoX = 0.05; j.torsoY = 0.08 * s; j.headY = -0.06 * s;
      break;
    }
    case 'run': {
      j.hipY = HIP - 0.08 + 0.06 * Math.abs(c);
      j.legLX = -0.95 * s; j.legRX = 0.95 * s;
      j.shinL = 0.3 + 1.2 * Math.max(0, Math.sin(phase - 1.0));
      j.shinR = 0.3 + 1.2 * Math.max(0, -Math.sin(phase - 1.0));
      j.armLX = 0.85 * s; j.armRX = -0.85 * s;
      j.armLZ = -0.18; j.armRZ = 0.18;
      j.foreL = -1.35; j.foreR = -1.35;
      j.torsoX = 0.24; j.torsoY = 0.14 * s; j.headX = -0.18;
      break;
    }
    case 'jump': {
      j.hipY = HIP;
      j.legLX = -0.85; j.shinL = 1.3; j.legRX = 0.15; j.shinR = 0.7;
      j.armLX = -0.4; j.armLZ = -0.7; j.armRX = 0.3; j.armRZ = 0.8;
      j.foreL = -0.5; j.foreR = -0.4;
      j.torsoX = 0.12;
      break;
    }
    case 'wave': {
      j.armRZ = 2.55; j.armRX = -0.2;
      j.foreR = -0.2; j.armLZ = -0.12;
      // vẫy cẳng tay sang hai bên
      j.armRZ += Math.sin(t * 9) * 0.22;
      j.headY = 0.15; j.headX = -0.05;
      break;
    }
    case 'punch': {
      // 0–0.12 s lấy đà, 0.12–0.25 s tung đòn, sau đó thu về
      const wind = Math.min(1, act / 0.12);
      const hit = Math.min(1, Math.max(0, (act - 0.12) / 0.1));
      const back = Math.min(1, Math.max(0, (act - 0.3) / 0.2));
      const k = hit * (1 - back);
      j.torsoY = -0.35 * wind * (1 - hit) + 0.45 * k;
      j.armRX = 0.4 * wind * (1 - hit) - 1.55 * k;
      j.armRZ = 0.25;
      j.foreR = -1.6 * (1 - k) * wind - 0.05;
      j.armLX = -0.6; j.foreL = -1.6; j.armLZ = -0.25;
      j.legLX = -0.35; j.legRX = 0.3; j.shinL = 0.25; j.shinR = 0.15;
      j.hipY = HIP - 0.06;
      j.torsoX = 0.12;
      break;
    }
    case 'death': {
      j.fall = -1.45;
      j.hipY = HIP * 0.25;
      j.armLZ = -1.1; j.armRZ = 1.1;
      j.legLX = -0.2; j.legRX = 0.1; j.shinL = 0.3;
      j.headX = 0.3;
      break;
    }
    case 'sit': {
      // cưỡi chim: đùi ngang, cẳng chân buông, hai chân dạng hai bên lưng chim
      j.hipY = 0.5;
      j.legLX = -1.35; j.legRX = -1.35; j.legLZ = -0.38; j.legRZ = 0.38;
      j.shinL = 1.45; j.shinR = 1.45;
      j.armLX = -0.55; j.armRX = -0.55; j.armLZ = -0.15; j.armRZ = 0.15;
      j.foreL = -0.7; j.foreR = -0.7;
      j.torsoX = 0.18 + Math.sin(t * 1.6) * 0.02; j.headX = -0.2;
      break;
    }
  }
  return j;
}

/** Chiều dài sải bước (m) cho một vòng pha 2π theo tốc độ. */
export function strideLength(speed: number): number {
  return speed > 4 ? 2.4 : 1.5;
}

/** Trộn mượt tư thế hiện tại về tư thế đích (đổi tại chỗ). */
export function blendJoints(cur: Joints, target: Joints, k: number): Joints {
  for (const key of Object.keys(cur) as (keyof Joints)[]) cur[key] += (target[key] - cur[key]) * k;
  return cur;
}
