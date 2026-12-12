import { useEffect, useState } from 'react';
import { createWebSpeechRecognizer, type Recognizer } from './recognizer';
import { createDictationRecognizer, hasClaudeRuntime } from './dictation';

const unavailable: Recognizer = {
  name: 'none', supported: false,
  recognize: async () => [], start() {}, stop: async () => [], cancel() {},
};

/** Chạy thường: Web Speech API. Chạy trong Artifact claude.ai: dictation của nền tảng. */
export function useRecognizer(): Recognizer {
  const [rec, setRec] = useState<Recognizer>(() => (hasClaudeRuntime() ? unavailable : createWebSpeechRecognizer('zh-CN')));
  useEffect(() => {
    if (!hasClaudeRuntime()) return;
    let alive = true;
    createDictationRecognizer().then((r) => { if (alive && r) setRec(r); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  return rec;
}
