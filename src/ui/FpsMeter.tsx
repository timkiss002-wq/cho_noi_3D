import { useEffect, useState } from 'react';
import { perfStats } from '../settings/perfGovernor';
import { cullState } from '../environments/instanceCull';
import { useGame } from '../store/gameStore';

/** Bảng số liệu hiệu năng góc trên trái (F3 bật/tắt). */
export function FpsMeter() {
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(id); }, []);
  const fps = perfStats.fps;
  const cls = fps >= 50 ? 'ok' : fps >= 30 ? 'warn' : 'bad';
  return (
    <div className="fps-meter" aria-live="off">
      <b className={cls}>{fps ? Math.round(fps) : '…'} FPS</b> <span>{perfStats.ms ? perfStats.ms.toFixed(1) : '–'} ms</span>
      <div>{perfStats.calls} lệnh vẽ · {(perfStats.tris / 1000).toFixed(0)}k tam giác</div>
      <div>Độ phân giải ×{perfStats.dpr.toFixed(2)} · tầm cây ×{cullState.scale.toFixed(2)} · cây {cullState.visible}/{cullState.total}</div>
      {perfStats.gpu && <div className="gpu">{perfStats.gpu}</div>}
      <div className="hint">F3 ẩn · {useGame.getState().settings.autoQuality === false ? 'tự chỉnh: tắt' : 'tự chỉnh: bật'}</div>
    </div>
  );
}
