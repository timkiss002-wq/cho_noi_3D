import { useEffect } from 'react';
import { audioCtx, noiseBuffer, playSfx, sfxEnabled } from './sfx';
import { dayU, sky } from '../environments/shared';
import { bird } from '../mount/birdRuntime';
import { player } from '../characters/playerState';

/**
 * Âm thanh nền tổng hợp (không dùng tệp có bản quyền):
 * - gió: tiếng ồn qua lọc thấp, to dần khi bay nhanh/bay cao;
 * - ban ngày: chim hót lác đác; ban đêm: dế kêu; trời mưa: tiếng mưa rì rào.
 */
export function useAmbience(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const c = audioCtx();
    if (!c) return;
    const master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    // gió
    const wind = c.createBufferSource();
    wind.buffer = noiseBuffer(c);
    wind.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 380;
    const wg = c.createGain();
    wg.gain.value = 0.02;
    wind.connect(wf).connect(wg).connect(master);
    wind.start();
    // mưa: ồn trắng lọc cao
    const rain = c.createBufferSource();
    rain.buffer = noiseBuffer(c);
    rain.loop = true;
    const rf = c.createBiquadFilter();
    rf.type = 'highpass';
    rf.frequency.value = 2200;
    const rg = c.createGain();
    rg.gain.value = 0;
    rain.connect(rf).connect(rg).connect(master);
    rain.start(0, 0.7);
    // dế: sóng vuông cao, bật tắt nhanh
    const cr = c.createOscillator();
    cr.type = 'square';
    cr.frequency.value = 4300;
    const crAm = c.createGain();
    crAm.gain.value = 0;
    const cg = c.createGain();
    cg.gain.value = 0;
    cr.connect(crAm).connect(cg).connect(master);
    cr.start();
    let nextChirp = c.currentTime + 3;
    const id = window.setInterval(() => {
      const t = c.currentTime;
      const enabled = sfxEnabled() && !document.hidden;
      master.gain.setTargetAtTime(enabled ? 1 : 0, t, 0.3);
      const riding = bird.mode === 'riding';
      const sp = riding ? bird.flight?.speed ?? 0 : 0;
      const alt = Math.max(0, player.pos.y);
      wf.frequency.setTargetAtTime(320 + sp * 45 + alt * 6, t, 0.4);
      wg.gain.setTargetAtTime(0.012 + sp * 0.0035 + Math.min(alt, 40) * 0.0006, t, 0.5);
      rg.gain.setTargetAtTime(sky.rain * 0.05, t, 0.8);
      const night = 1 - dayU.value;
      cg.gain.setTargetAtTime(night > 0.55 && sky.rain < 0.3 ? 0.006 : 0, t, 1);
      // dế kêu theo cụm 3 tiếng
      for (let k = 0; k < 3; k++) {
        crAm.gain.setValueAtTime(1, t + k * 0.06);
        crAm.gain.setValueAtTime(0, t + k * 0.06 + 0.03);
      }
      if (t > nextChirp) {
        nextChirp = t + 2.5 + Math.random() * 6;
        if (dayU.value > 0.55 && sky.rain < 0.3 && enabled) playSfx('chirp');
      }
    }, 500);
    return () => {
      window.clearInterval(id);
      try { wind.stop(); rain.stop(); cr.stop(); master.disconnect(); } catch { /* đã dừng */ }
    };
  }, [on]);
}
