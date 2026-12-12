import { useEffect } from 'react';
import { lookupSign } from '../reading/signs';
import { speak } from '../speech/tts';
import { selectReveal, useGame } from '../store/gameStore';

/**
 * Thẻ đọc: hiện khi nhìn vào biển hiệu/bảng tên ở gần.
 * R: nghe đọc mẫu. Giữ T (micro chung VoiceCommand): hỏi 这个汉字是什么意思？
 */
export function ReadCard({ zh }: { zh: string }) {
  const entry = lookupSign(zh);
  const seen = useGame((s) => s.wordbook[zh]?.seen ?? 1);
  const reveal = useGame(selectReveal);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyR' && !e.repeat && !(e.target instanceof HTMLInputElement)) void speak(zh);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zh]);

  if (!reveal) return null;
  return (
    <div className="readcard">
      <div className="rc-zh" lang="zh-CN">{entry.zh}</div>
      <div className="rc-py">{entry.pinyin}</div>
      {entry.vi && <div className="rc-vi">{entry.vi}</div>}
      {entry.words.length > 0 && (
        <div className="rc-words">
          {entry.words.map(([w, p, v]) => <span key={w}><b lang="zh-CN">{w}</b> {p}: {v}</span>)}
        </div>
      )}
      <div className="rc-keys">
        <span><kbd>R</kbd> nghe đọc</span>
        <span><kbd>T</kbd> giữ để hỏi: <b lang="zh-CN">这个汉字是什么意思？</b></span>
      </div>
      <div className="rc-foot">Đã thêm vào sổ từ · gặp {seen} lần</div>
    </div>
  );
}
