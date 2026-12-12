/**
 * Giao diện chung cho mọi bộ nhận giọng. Game chỉ biết tới giao diện này,
 * nên sau này đổi sang Azure / Gemini (gọi qua máy chủ) mà không sửa game.
 */
export interface Recognizer {
  readonly name: string;
  readonly supported: boolean;
  /** Nghe một câu (tự dừng khi người nói ngừng), trả về các phương án, tốt nhất trước. */
  recognize(): Promise<string[]>;
  /** Bấm giữ để nói: bắt đầu nghe. */
  start(onInterim?: (text: string) => void): void;
  /** Thả nút: dừng và trả về các phương án. */
  stop(): Promise<string[]>;
  cancel(): void;
}

// Web Speech API chưa có trong lib.dom của TypeScript ở mọi bản, nên khai báo tối thiểu.
interface SRAlternative { transcript: string; confidence: number }
interface SRResult { isFinal: boolean; length: number; [i: number]: SRAlternative }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SRInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: SREvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SRCtor = new () => SRInstance;

function getCtor(): SRCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: SRCtor; webkitSpeechRecognition?: SRCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export class SpeechError extends Error {}

export function createWebSpeechRecognizer(lang = 'zh-CN'): Recognizer {
  const Ctor = getCtor();
  let rec: SRInstance | null = null;
  let finals: string[][] = [];
  let lastInterim: string[] = [];
  let ended: Promise<void> | null = null;
  let error: string | null = null;

  function begin(continuous: boolean, onInterim?: (t: string) => void) {
    if (!Ctor) throw new SpeechError('Trình duyệt không hỗ trợ nhận giọng nói');
    rec?.abort();
    finals = [];
    lastInterim = [];
    error = null;
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = true;
    r.continuous = continuous;
    r.maxAlternatives = 5;
    r.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const alts: string[] = [];
        for (let k = 0; k < res.length; k++) alts.push(res[k].transcript);
        if (res.isFinal) finals.push(alts);
        else {
          interim += res[0].transcript;
          lastInterim = alts;
        }
      }
      const shown = finals.map((a) => a[0]).join('') + interim;
      onInterim?.(shown);
    };
    r.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') error = e.error;
    };
    ended = new Promise<void>((resolve) => {
      r.onend = () => resolve();
    });
    rec = r;
    r.start();
  }

  function collect(): string[] {
    if (error) throw new SpeechError(error);
    // Ghép các đoạn đã chốt; phương án khác chỉ lấy từ đoạn đầu (đủ cho câu ngắn).
    const all = finals.length ? finals : lastInterim.length ? [lastInterim] : [];
    if (all.length === 0) return [];
    if (all.length === 1) return all[0];
    return [all.map((a) => a[0]).join('')];
  }

  return {
    name: 'Web Speech API',
    supported: Ctor !== null,
    async recognize() {
      begin(false);
      await ended;
      return collect();
    },
    start(onInterim) {
      begin(true, onInterim);
    },
    async stop() {
      if (!rec) return [];
      rec.stop();
      // Một số trình duyệt không bắn onend khi lỗi; đặt hạn chờ.
      await Promise.race([ended, new Promise((r) => setTimeout(r, 2500))]);
      rec = null;
      return collect();
    },
    cancel() {
      rec?.abort();
      rec = null;
    },
  };
}

export const ERROR_VI: Record<string, string> = {
  'not-allowed': 'Bạn chưa cho phép dùng micro (hoặc trang đang chạy trong khung không được cấp quyền micro).',
  'service-not-allowed': 'Trình duyệt không cho dùng dịch vụ nhận giọng ở trang này.',
  'audio-capture': 'Không tìm thấy micro.',
  network: 'Lỗi mạng: Web Speech API cần gửi âm thanh lên máy chủ của trình duyệt.',
  'language-not-supported': 'Trình duyệt không hỗ trợ tiếng Trung (zh-CN).',
};
