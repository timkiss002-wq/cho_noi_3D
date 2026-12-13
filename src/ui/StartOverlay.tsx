import { IconFeather } from './icons';

export function StartOverlay({ onStart, loading }: { onStart: () => void; loading: boolean }) {
  return (
    <div className="start" onMouseDown={(e) => e.stopPropagation()}>
      <div className="start-card">
        <h1>Chợ Nói <span lang="zh-CN">云上村</span></h1>
        <p>Làng nổi trên mây đang họp chợ sáng. Đi đến quầy <b lang="zh-CN">王记早点</b>, nói tiếng Trung với <b lang="zh-CN">老板</b> để mua đồ, kiếm xu và mở cầu sang các đảo khác.</p>
        <div className="keys">
          <span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> di chuyển</span>
          <span><kbd>Shift</kbd> chạy</span>
          <span><kbd>Space</kbd> nhảy</span>
          <span>Chuột: xoay camera</span>
          <span><kbd>E</kbd> nói chuyện</span>
          <span><kbd>C</kbd> camera điện ảnh</span>
          <span><kbd>Esc</kbd> menu</span>
        </div>
        <div className="feature"><IconFeather size={18} /><span>Mới: qua cầu phía đông nam tới đảo <b lang="zh-CN">云巢</b>, gọi chim <b lang="zh-CN">小云，过来！</b> rồi cưỡi chim bay khắp quần đảo, tới cả <b lang="zh-CN">天湖</b> trên trời.</span></div>
        <button className="primary big" onClick={onStart} disabled={loading}>{loading ? 'Đang tải làng…' : 'Vào làng'}</button>
        <p className="muted small">Khi nói chuyện: giữ nút micro (hoặc giữ Space) để nói, hoặc gõ chữ Hán. Âm thanh được gửi tới dịch vụ nhận giọng của trình duyệt; game chỉ lưu chữ.</p>
      </div>
    </div>
  );
}
