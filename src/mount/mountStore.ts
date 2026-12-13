import { create } from 'zustand';

/** Trạng thái chim cưỡi cho giao diện (vị trí và bay thật nằm trong SkyBird, không qua React). */
export type BirdMode = 'nest' | 'coming' | 'waiting' | 'riding' | 'home';
export interface MountState {
  /** Đã làm quen (gọi lần đầu ở tổ) — sau đó gọi được ở mọi nơi */
  met: boolean;
  mode: BirdMode;
  riding: boolean;
  /** Gợi ý gần chim: 'nest' = đứng cạnh tổ mà chim chưa ra, 'ready' = chim đang chờ bên cạnh */
  near: 'nest' | 'ready' | null;
  setMode(m: BirdMode): void;
  setNear(n: MountState['near']): void;
  meet(): void;
}
const KEY = 'cho-noi.bird';
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as { met?: boolean }; } catch { return {}; } })();

export const useMount = create<MountState>((set, get) => ({
  met: !!saved.met,
  mode: 'nest',
  riding: false,
  near: null,
  setMode(mode) { if (get().mode !== mode) set({ mode, riding: mode === 'riding' }); },
  setNear(near) { if (get().near !== near) set({ near }); },
  meet() {
    if (get().met) return;
    set({ met: true });
    try { localStorage.setItem(KEY, JSON.stringify({ met: true })); } catch { /* chế độ riêng tư */ }
  },
}));
