import { useCallback, useEffect, useRef, useState } from 'react';
import { ERROR_VI, SpeechError, type Recognizer } from '../speech/recognizer';

/** Bấm giữ để nói (chuột, cảm ứng hoặc phím Space). */
export function useHoldToTalk(rec: Recognizer, onResult: (alts: string[]) => void, enableSpace = true, keyCode = 'Space') {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const active = useRef(false);
  const cb = useRef(onResult);
  cb.current = onResult;

  const down = useCallback(() => {
    if (!rec.supported || active.current) return;
    active.current = true;
    setError(null);
    setInterim('');
    try {
      rec.start(setInterim);
      setListening(true);
    } catch (e) {
      active.current = false;
      setError((e as Error).message);
    }
  }, [rec]);

  const up = useCallback(async () => {
    if (!active.current) return;
    active.current = false;
    setListening(false);
    try {
      const alts = await rec.stop();
      cb.current(alts);
    } catch (e) {
      const code = e instanceof SpeechError ? e.message : String(e);
      setError(ERROR_VI[code] ?? `Lỗi nhận giọng: ${code}`);
    }
  }, [rec]);

  useEffect(() => {
    if (!enableSpace) return;
    const isTyping = (t: EventTarget | null) => t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement;
    const kd = (e: KeyboardEvent) => {
      if (e.code === keyCode && !e.repeat && !isTyping(e.target)) { e.preventDefault(); down(); }
    };
    const ku = (e: KeyboardEvent) => {
      if (e.code === keyCode && !isTyping(e.target)) { e.preventDefault(); void up(); }
    };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);
    return () => { window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, [down, up, enableSpace, keyCode]);

  return { listening, interim, error, down, up };
}
