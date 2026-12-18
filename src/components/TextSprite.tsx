import { useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, SRGBColorSpace, type Object3D } from 'three';
import { selectReveal, useGame } from '../store/gameStore';
import { hasChinese, lookupSign } from '../reading/signs';
import { registerReadable } from '../reading/registry';

/** Đăng ký vật thể chứa chữ Hán để hệ thống đọc tìm được. */
function useReadable(zh: string) {
  const ref = useRef<Object3D>(null);
  useEffect(() => {
    if (!hasChinese(zh)) return;
    return registerReadable({ zh, getPos: (v) => (ref.current ? ref.current.getWorldPosition(v) : v.set(1e6, 0, 1e6)) });
  }, [zh]);
  return ref;
}

const FONT = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

export function makeTextTexture(lines: { text: string; size: number; color: string; weight?: string }[], opts: { bg?: string; border?: string; pad?: number; width?: number; outline?: string; glow?: string } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const pad = opts.pad ?? 18;
  let w = opts.width ?? 0;
  if (!w) {
    for (const l of lines) { g.font = `${l.weight ?? 'bold'} ${l.size}px ${FONT}`; w = Math.max(w, g.measureText(l.text).width); }
    w += pad * 2;
  }
  const h = lines.reduce((s, l) => s + l.size * 1.25, 0) + pad * 2;
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  if (opts.bg) {
    g.fillStyle = opts.bg;
    g.beginPath();
    g.roundRect(0, 0, c.width, c.height, 18);
    g.fill();
  }
  if (opts.outline) {
    // viền mảnh phát sáng (bảng tên kiểu huỳnh quang)
    const grd = g.createLinearGradient(0, 0, c.width, c.height);
    grd.addColorStop(0, opts.outline); grd.addColorStop(0.5, 'rgba(169,139,255,0.35)'); grd.addColorStop(1, 'rgba(255,111,216,0.6)');
    g.strokeStyle = grd;
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(3, 3, c.width - 6, c.height - 6, 16);
    g.stroke();
  }
  if (opts.border) {
    g.strokeStyle = opts.border;
    g.lineWidth = 6;
    g.strokeRect(8, 8, c.width - 16, c.height - 16);
  }
  let y = pad;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  for (const l of lines) {
    g.font = `${l.weight ?? 'bold'} ${l.size}px ${FONT}`;
    g.fillStyle = l.color;
    if (opts.glow) { g.shadowColor = opts.glow; g.shadowBlur = l.size * 0.35; }
    g.fillText(l.text, c.width / 2, y);
    g.shadowBlur = 0;
    y += l.size * 1.25;
  }
  const t = new CanvasTexture(c);
  t.userData.text = true;
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return { texture: t, aspect: c.width / c.height };
}

/** Bảng tên luôn quay về camera. */
export function NameTag({ title, subtitle, position, height = 0.42, highlight = false }: {
  title: string; subtitle?: string; position: [number, number, number]; height?: number; highlight?: boolean;
}) {
  const reveal = useGame(selectReveal);
  const ref = useReadable(title);
  const py = reveal && hasChinese(title) ? lookupSign(title).pinyin : '';
  if (!reveal) subtitle = undefined;
  const { texture, aspect } = useMemo(() => makeTextTexture(
    [
      { text: title, size: 56, color: '#f2fcff' },
      ...(py ? [{ text: py, size: 32, color: '#8fefff', weight: '600' }] : []),
      ...(subtitle ? [{ text: subtitle, size: 30, color: '#dbe9f5', weight: '500' }] : []),
    ],
    { bg: 'rgba(5,12,30,0.62)', outline: 'rgba(95,240,255,0.75)', glow: 'rgba(95,240,255,0.9)', pad: 20 },
  ), [title, subtitle, py]);
  useEffect(() => () => texture.dispose(), [texture]);
  const h = height * (py ? 1.3 : 1);
  return (
    <sprite ref={ref} position={position} scale={[h * aspect, h, 1]} renderOrder={10}>
      <spriteMaterial map={texture} transparent depthWrite={false} opacity={highlight ? 1 : 0.75} toneMapped={false} />
    </sprite>
  );
}

/** Biển hiệu phẳng (chữ Hán) gắn lên công trình. */
export function SignBoard({ text, sub, width, position, rotation, bg = '#9e1f1a', color = '#ffd979' }: {
  text: string; sub?: string; width: number; position: [number, number, number]; rotation?: [number, number, number]; bg?: string; color?: string;
}) {
  const reveal = useGame(selectReveal);
  const ref = useReadable(text);
  const py = reveal && hasChinese(text) ? lookupSign(text).pinyin : '';
  if (!reveal) sub = undefined;
  const { texture, aspect } = useMemo(() => makeTextTexture(
    [
      { text, size: 72, color },
      ...(py ? [{ text: py, size: 34, color: '#ffffff', weight: '600' }] : []),
      ...(sub ? [{ text: sub, size: 30, color: '#f6ead0', weight: '500' }] : []),
    ],
    { bg, border: '#d9a441', pad: 22 },
  ), [text, sub, bg, color, py]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh ref={ref} position={position} rotation={rotation}>
      <planeGeometry args={[width, width / aspect]} />
      <meshStandardMaterial map={texture} emissive="#ffffff" emissiveMap={texture} emissiveIntensity={0.35} />
    </mesh>
  );
}
