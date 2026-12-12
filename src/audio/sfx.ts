/**
 * Hiệu ứng âm thanh tổng hợp bằng Web Audio (không dùng tệp âm thanh có bản quyền).
 * Mỗi âm là vài nốt dao động ngắn có bao biên độ.
 */
export type Sfx = 'hit' | 'hurt' | 'coin' | 'correct' | 'wrong' | 'win' | 'skill' | 'levelup';

interface Note { f: number; t: number; d: number; type?: OscillatorType; g?: number; slide?: number }
export const SFX: Record<Sfx, Note[]> = {
  hit: [{ f: 180, t: 0, d: 0.09, type: 'square', g: 0.18, slide: 70 }],
  hurt: [{ f: 140, t: 0, d: 0.18, type: 'sawtooth', g: 0.16, slide: 60 }],
  coin: [{ f: 988, t: 0, d: 0.07, type: 'square', g: 0.08 }, { f: 1319, t: 0.07, d: 0.16, type: 'square', g: 0.08 }],
  correct: [{ f: 660, t: 0, d: 0.1, g: 0.14 }, { f: 880, t: 0.09, d: 0.18, g: 0.14 }],
  wrong: [{ f: 300, t: 0, d: 0.14, type: 'triangle', g: 0.16 }, { f: 220, t: 0.13, d: 0.22, type: 'triangle', g: 0.16 }],
  win: [523, 659, 784, 1047].map((f, i) => ({ f, t: i * 0.11, d: i === 3 ? 0.4 : 0.12, type: 'triangle' as OscillatorType, g: 0.16 })),
  skill: [{ f: 400, t: 0, d: 0.25, type: 'sine', g: 0.14, slide: 1200 }],
  levelup: [392, 523, 659, 784, 1047].map((f, i) => ({ f, t: i * 0.08, d: 0.14, type: 'square' as OscillatorType, g: 0.07 })),
};

let ctx: AudioContext | null = null;
let enabled = true;
export function setSfxEnabled(on: boolean) { enabled = on; }

export function playSfx(name: Sfx) {
  if (!enabled || typeof window === 'undefined') return;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  try {
    ctx ??= new AC();
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    for (const n of SFX[name]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = n.type ?? 'sine';
      o.frequency.setValueAtTime(n.f, now + n.t);
      if (n.slide) o.frequency.exponentialRampToValueAtTime(n.slide, now + n.t + n.d);
      g.gain.setValueAtTime(0.0001, now + n.t);
      g.gain.exponentialRampToValueAtTime(n.g ?? 0.12, now + n.t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
      o.connect(g).connect(ctx.destination);
      o.start(now + n.t);
      o.stop(now + n.t + n.d + 0.02);
    }
  } catch { /* trình duyệt chặn âm thanh: bỏ qua */ }
}
