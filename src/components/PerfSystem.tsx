import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { cullState, runCull } from '../environments/instanceCull';
import { initialGov, limitsFor, lowerQuality, perfStats, stepGov, type GovState } from '../settings/perfGovernor';
import { QUALITY_LABEL, presetOf } from '../settings/quality';
import { useGame } from '../store/gameStore';

const WINDOW = 2; // giây
const WARMUP = 5; // bỏ qua mấy giây đầu (biên dịch shader, nạp ảnh)

/** Đọc tên card đồ họa trình duyệt đang dùng (để biết có đang chạy bằng card onboard không). */
function gpuName(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const s = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const m = s.match(/ANGLE \([^,]*,\s*([^,(]+)/);
    return (m ? m[1] : s).trim();
  } catch { return ''; }
}

/**
 * Hệ hiệu năng trong khung 3D:
 *  - cắt bớt/LOD cây cỏ theo camera mỗi khung hình (instanceCull),
 *  - đo FPS, tự hạ độ phân giải và tầm vẽ khi máy không theo kịp, nâng lại khi dư sức,
 *  - nếu vẫn quá chậm thì hạ mức đồ họa một nấc (có thông báo, tắt được trong Cài đặt).
 */
export function PerfSystem() {
  const gl = useThree((s) => s.gl);
  const setDpr = useThree((s) => s.setDpr);
  const quality = useGame((s) => s.settings.quality);
  const q = presetOf(quality);
  const maxDpr = Array.isArray(q.dpr) ? q.dpr[1] : q.dpr;
  const gov = useRef<GovState | null>(null);
  const win = useRef({ t: 0, frames: 0, since: 0 });

  useEffect(() => {
    cullState.base = quality === 'high' ? 1 : quality === 'medium' ? 0.8 : 0.62;
    cullState.scale = cullState.base;
    const dev = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    gov.current = initialGov(maxDpr, dev);
    setDpr(gov.current.dpr);
    win.current = { t: 0, frames: 0, since: 0 };
    perfStats.gpu = gpuName(gl.getContext());
    gl.info.autoReset = false; // cộng dồn mọi lượt vẽ trong khung (cả bóng đổ, hậu kỳ), tự reset bên dưới
    return () => { gl.info.autoReset = true; };
  }, [quality, maxDpr, setDpr, gl]);

  useFrame(({ camera }, dt) => {
    perfStats.calls = gl.info.render.calls; perfStats.tris = gl.info.render.triangles;
    gl.info.reset();
    camera.updateMatrixWorld();
    runCull(camera);
    const w = win.current;
    // chỉ tính thời gian khởi động sau khi bấm Bắt đầu (lúc đó mới biên dịch phần lớn shader)
    if (useGame.getState().started) w.since += dt;
    // bỏ qua khi tab ẩn / một lần khựng rất lâu (chuyển cửa sổ): không phải do cảnh nặng
    if (dt > 2.5 || (typeof document !== 'undefined' && document.hidden)) return;
    w.t += dt; w.frames++;
    if (w.t < WINDOW) return;
    const fps = w.frames / w.t;
    perfStats.fps = fps; perfStats.ms = (w.t / w.frames) * 1000;
    w.t = 0; w.frames = 0;
    const g = gov.current;
    const st = useGame.getState();
    if (!g || w.since < WARMUP || !st.started || st.settings.autoQuality === false) return;
    const act = stepGov(g, fps, limitsFor(maxDpr));
    if (act.kind === 'apply') {
      setDpr(g.dpr);
      cullState.scale = cullState.base * g.cull;
    } else if (act.kind === 'downgrade') {
      const next = lowerQuality(st.settings.quality);
      if (next) {
        st.setSettings({ quality: next });
        st.showToast(`Máy đang chậm (${Math.round(fps)} FPS): đã tự chuyển đồ họa sang ${QUALITY_LABEL[next].split(' (')[0]}. Đổi lại trong Esc › Cài đặt.`);
      }
    }
    perfStats.dpr = g.dpr; perfStats.cull = cullState.scale;
  });
  return null;
}
