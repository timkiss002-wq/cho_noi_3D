import { SpeechError, type Recognizer } from './recognizer';

/**
 * Bộ nhận giọng dùng khả năng "dictation" của trang Artifact trên claude.ai
 * (khung sandbox không cho Web Speech API dùng micro). Cùng giao diện Recognizer,
 * nên game không phải sửa gì. Chỉ trả về một phương án (không có danh sách thay thế).
 */
interface DictationNS {
  start(): Promise<void>;
  stop(): Promise<void>;
  onPartial(cb: (e: { text: string }) => void): void;
  onFinal(cb: (e: { text: string }) => void): void;
  onState(cb: (e: { state: string; reason?: string }) => void): void;
}

export function hasClaudeRuntime(): boolean {
  return typeof window !== 'undefined' && typeof (window as unknown as { claude?: { use?: unknown } }).claude?.use === 'function';
}

export async function createDictationRecognizer(): Promise<Recognizer | null> {
  const claude = (window as unknown as { claude: { use(n: string): Promise<unknown> } }).claude;
  const d = (await claude.use('dictation')) as DictationNS | null;
  if (!d) return null;
  let finals: string[] = [];
  let partial = '';
  let error: string | null = null;
  let interimCb: ((t: string) => void) | undefined;
  d.onPartial(({ text }) => { partial = text; interimCb?.(finals.join('') + text); });
  d.onFinal(({ text }) => { finals.push(text); partial = ''; interimCb?.(finals.join('')); });

  const collect = () => {
    if (error) throw new SpeechError(error);
    const t = (finals.join('') || partial).trim();
    return t ? [t] : [];
  };

  const r: Recognizer = {
    name: 'Claude dictation',
    supported: true,
    start(onInterim) {
      finals = []; partial = ''; error = null; interimCb = onInterim;
      d.start().catch((e: { code?: string; message?: string }) => {
        error = e?.code === 'not_granted' ? 'not-allowed' : (e?.code ?? e?.message ?? 'dictation');
      });
    },
    async stop() {
      try { await d.stop(); } catch { /* đã dừng */ }
      interimCb = undefined;
      return collect();
    },
    async recognize() {
      r.start();
      await new Promise((res) => setTimeout(res, 4000));
      return r.stop();
    },
    cancel() { void d.stop().catch(() => {}); },
  };
  return r;
}
