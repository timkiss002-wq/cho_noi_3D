/**
 * Trạng thái phím dùng chung, đọc trong useFrame (không gây render lại React).
 */
export const keys = {
  forward: false, back: false, left: false, right: false, run: false, jump: false,
};

const MAP: Record<string, keyof typeof keys> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump',
};

export function isTyping(t: EventTarget | null) {
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
}

let installed = false;
export function installKeyboard() {
  if (installed) return;
  installed = true;
  window.addEventListener('keydown', (e) => {
    if (isTyping(e.target)) return;
    const k = MAP[e.code];
    if (k) {
      keys[k] = true;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    const k = MAP[e.code];
    if (k) keys[k] = false;
  });
  window.addEventListener('blur', () => { for (const k of Object.keys(keys) as (keyof typeof keys)[]) keys[k] = false; });
}

export function clearKeys() {
  for (const k of Object.keys(keys) as (keyof typeof keys)[]) keys[k] = false;
}
