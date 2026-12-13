/**
 * Hiệu ứng âm thanh tổng hợp bằng Web Audio (không dùng tệp âm thanh có bản quyền).
 * Mỗi âm là vài nốt dao động ngắn có bao biên độ.
 */
export type Sfx = 'hit' | 'hurt' | 'coin' | 'correct' | 'wrong' | 'win' | 'skill' | 'levelup' | 'flap' | 'chirp' | 'open';

/** type 'noise': tiếng ồn trắng qua bộ lọc băng thông ở tần số f (vỗ cánh, gió). */
interface Note { f: number; t: number; d: number; type?: OscillatorType | 'noise'; g?: number; slide?: number; q?: number }
export const SFX: Record<Sfx, Note[]> = {
  hit: [{ f: 180, t: 0, d: 0.09, type: 'square', g: 0.18, slide: 70 }],
  hurt: [{ f: 140, t: 0, d: 0.18, type: 'sawtooth', g: 0.16, slide: 60 }],
  coin: [{ f: 988, t: 0, d: 0.07, type: 'square', g: 0.08 }, { f: 1319, t: 0.07, d: 0.16, type: 'square', g: 0.08 }],
  correct: [{ f: 660, t: 0, d: 0.1, g: 0.14 }, { f: 880, t: 0.09, d: 0.18, g: 0.14 }],
  wrong: [{ f: 300, t: 0, d: 0.14, type: 'triangle', g: 0.16 }, { f: 220, t: 0.13, d: 0.22, type: 'triangle', g: 0.16 }],
  win: [523, 659, 784, 1047].map((f, i) => ({ f, t: i * 0.11, d: i === 3 ? 0.4 : 0.12, type: 'triangle' as OscillatorType, g: 0.16 })),
  skill: [{ f: 400, t: 0, d: 0.25, type: 'sine', g: 0.14, slide: 1200 }],
  levelup: [392, 523, 659, 784, 1047].map((f, i) => ({ f, t: i * 0.08, d: 0.14, type: 'square' as OscillatorType, g: 0.07 })),
  flap: [0, 0.16, 0.32].map((t) => ({ f: 520, t, d: 0.14, type: 'noise' as const, g: 0.22, slide: 180, q: 0.8 })),
  // tiếng hót: hai nốt trượt nhanh lên cao
  chirp: [{ f: 2300, t: 0, d: 0.09, g: 0.07, slide: 3400 }, { f: 2600, t: 0.12, d: 0.08, g: 0.06, slide: 3900 }, { f: 3100, t: 0.24, d: 0.16, g: 0.06, slide: 2200 }],
  open: [{ f: 300, t: 0, d: 0.25, type: 'noise' as const, g: 0.12, slide: 900, q: 1.5 }, { f: 784, t: 0.12, d: 0.3, type: 'triangle', g: 0.1 }],
};

let ctx: AudioContext | null = null;
let enabled = true;
let noiseBuf: AudioBuffer | null = null;
export function setSfxEnabled(on: boolean) { enabled = on; }
export const sfxEnabled = () => enabled;

/** Ngữ cảnh âm thanh dùng chung (tạo khi cần; trình duyệt chỉ cho chạy sau thao tác người dùng). */
export function audioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  try {
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

/** 2 giây tiếng ồn trắng dùng lại cho mọi âm 'noise' và tiếng gió. */
export function noiseBuffer(c: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noiseBuf = b;
  return b;
}

export function playSfx(name: Sfx) {
  if (!enabled || typeof window === 'undefined') return;
  const c = audioCtx();
  if (!c) return;
  try {
    const now = c.currentTime;
    for (const n of SFX[name]) {
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.exponentialRampToValueAtTime(n.g ?? 0.12, now + n.t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      if (n.type === 'noise') {
        const src = c.createBufferSource();
        src.buffer = noiseBuffer(c);
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = n.q ?? 1;
        f.frequency.setValueAtTime(n.f, now + n.t);
        if (n.slide) f.frequency.exponentialRampToValueAtTime(n.slide, now + n.t + n.d);
        src.connect(f).connect(g).connect(c.destination);
        src.start(now + n.t, Math.random());
        src.stop(now + n.t + n.d + 0.02);
        continue;
      }
      const o = c.createOscillator();
      o.type = n.type ?? 'sine';
      o.frequency.setValueAtTime(n.f, now + n.t);
      if (n.slide) o.frequency.exponentialRampToValueAtTime(n.slide, now + n.t + n.d);
      o.connect(g).connect(c.destination);
      o.start(now + n.t);
      o.stop(now + n.t + n.d + 0.02);
    }
  } catch { /* trình duyệt chặn âm thanh: bỏ qua */ }
}
