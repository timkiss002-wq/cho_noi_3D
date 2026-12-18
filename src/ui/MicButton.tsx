import { IconMic } from './icons';

interface Props {
  supported: boolean;
  listening: boolean;
  onDown: () => void;
  onUp: () => void;
}

export function MicButton({ supported, listening, onDown, onUp }: Props) {
  if (!supported) {
    return <div className="mic-off">Trình duyệt này không hỗ trợ nhận giọng. Hãy gõ chữ bên dưới (Chrome hoặc Edge trên máy tính hỗ trợ tốt nhất).</div>;
  }
  return (
    <button
      className={`mic ${listening ? 'on' : ''}`}
      onPointerDown={(e) => {
        e.preventDefault();
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* không sao */ }
        onDown();
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={(e) => e.preventDefault()}
      aria-pressed={listening}
    >
      <span className="mic-icon"><IconMic size={20} /></span>
      {listening ? 'Đang nghe… thả ra để gửi' : 'Giữ để nói (hoặc giữ phím Space)'}
    </button>
  );
}
