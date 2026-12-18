import { IconFeather } from './icons';

/** Bào tử sáng bay lên ở nền màn bắt đầu (vị trí cố định theo chỉ số để không nhảy khi render lại). */
const SPORES = Array.from({ length: 26 }, (_, i) => {
  const r = (k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const c = ['#5ff0ff', '#3de8b8', '#a98bff', '#ff6fd8'][i % 4];
  return { left: `${r(1) * 100}%`, '--s': `${4 + r(2) * 9}px`, '--d': `${11 + r(3) * 14}s`, '--delay': `${-r(4) * 20}s`, '--dx': `${(r(5) - 0.5) * 120}px`, '--c': c } as React.CSSProperties;
});

/** Biểu tượng: hạt giống phát sáng nảy hai lá, vòng quầng (thiết kế riêng của Chợ Nói). */
function SeedMark() {
  return (
    <svg width="58" height="58" viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="sm-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5ff0ff" /><stop offset=".55" stopColor="#3de8b8" /><stop offset="1" stopColor="#a98bff" /></linearGradient>
        <radialGradient id="sm-r"><stop offset="0" stopColor="#fff" /><stop offset=".35" stopColor="#bff8ff" /><stop offset="1" stopColor="#5ff0ff" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="none" stroke="url(#sm-g)" strokeWidth="1.5" opacity=".7" />
      <circle cx="32" cy="32" r="22" fill="none" stroke="url(#sm-g)" strokeWidth=".8" strokeDasharray="2 5" opacity=".6" />
      <path d="M32 46 C32 36 32 30 32 24" stroke="url(#sm-g)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      <path d="M32 30 C24 30 18 24 17 16 C26 16 31 21 32 30Z" fill="url(#sm-g)" opacity=".9" />
      <path d="M32 26 C40 26 46 20 47 12 C38 12 33 17 32 26Z" fill="url(#sm-g)" opacity=".75" />
      <circle cx="32" cy="48" r="7" fill="url(#sm-r)" />
    </svg>
  );
}

export function StartOverlay({ onStart, loading }: { onStart: () => void; loading: boolean }) {
  return (
    <div className="start" onMouseDown={(e) => e.stopPropagation()}>
      <div className="lumen-bg" aria-hidden>{SPORES.map((st, i) => <i key={i} style={st} />)}</div>
      <div className="start-card">
        <div className="brand"><SeedMark /><h1>Chợ Nói <span lang="zh-CN">云上村</span></h1></div>
        <p className="tagline">Làng nổi trên mây đang họp chợ sáng. Đi đến quầy <b lang="zh-CN">王记早点</b>, nói tiếng Trung với <b lang="zh-CN">老板</b> để mua đồ, kiếm xu và mở cầu sang các đảo khác.</p>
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
