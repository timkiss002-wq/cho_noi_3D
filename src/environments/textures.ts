import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { rng } from './shared';

/**
 * Kết cấu vẽ bằng canvas (không cần tệp ảnh, không vướng bản quyền): ngói, tường vôi, gỗ, đá lát, đường đất.
 * Mỗi loại tạo một lần rồi dùng chung.
 */
export type TexKind = 'tiles' | 'plaster' | 'wood' | 'flagstone' | 'dirt' | 'stone';

const SIZE = 256;
const cache = new Map<TexKind, CanvasTexture>();

function draw(kind: TexKind, g: CanvasRenderingContext2D) {
  const rand = rng(kind.length * 977);
  const noise = (base: string, amount: number, n = 2600, size = 2) => {
    g.fillStyle = base; g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < n; i++) {
      const v = (rand() - 0.5) * amount;
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      g.fillRect(rand() * SIZE, rand() * SIZE, size + rand() * size, size + rand() * size);
    }
  };
  if (kind === 'tiles') {
    // Ngói âm dương: hàng ống ngói tròn chạy dọc mái, vạch ngang theo lớp
    noise('#3a4f55', 0.12);
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * (SIZE / cols);
      const grd = g.createLinearGradient(x - 14, 0, x + 14, 0);
      grd.addColorStop(0, 'rgba(0,0,0,0.45)'); grd.addColorStop(0.45, 'rgba(255,255,255,0.18)'); grd.addColorStop(1, 'rgba(0,0,0,0.45)');
      g.fillStyle = grd; g.fillRect(x - 14, 0, 28, SIZE);
    }
    for (let r = 0; r < 8; r++) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, r * 32 + 28, SIZE, 4); }
  } else if (kind === 'plaster') {
    noise('#e8dfcc', 0.07, 4000, 3);
    for (let i = 0; i < 6; i++) { // vệt ố mưa
      const x = rand() * SIZE;
      const grd = g.createLinearGradient(0, 0, 0, SIZE);
      grd.addColorStop(0, 'rgba(90,80,60,0.12)'); grd.addColorStop(1, 'rgba(90,80,60,0)');
      g.fillStyle = grd; g.fillRect(x, 0, 6 + rand() * 14, SIZE * (0.3 + rand() * 0.5));
    }
  } else if (kind === 'wood') {
    noise('#6b4026', 0.08, 1500);
    for (let y = 0; y < SIZE; y += 32) {
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, SIZE, 2);
      for (let k = 0; k < 10; k++) { g.fillStyle = `rgba(30,15,5,${0.1 + rand() * 0.15})`; g.fillRect(0, y + 4 + rand() * 26, SIZE, 1); }
    }
  } else if (kind === 'flagstone' || kind === 'stone') {
    noise(kind === 'stone' ? '#8a8578' : '#9d9584', 0.1);
    // các phiến đá lệch hàng, mạch vữa tối
    const rows = kind === 'stone' ? 6 : 5;
    const h = SIZE / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -h * 0.5 : 0;
      while (x < SIZE) {
        const w = h * (0.9 + rand() * 0.9);
        const shade = (rand() - 0.5) * 0.16;
        g.fillStyle = shade > 0 ? `rgba(255,250,235,${shade})` : `rgba(20,15,10,${-shade})`;
        g.fillRect(x + 2, r * h + 2, w - 4, h - 4);
        g.strokeStyle = 'rgba(40,35,28,0.55)'; g.lineWidth = 3;
        g.strokeRect(x + 1, r * h + 1, w - 2, h - 2);
        x += w;
      }
    }
    // rêu ở mạch đá
    for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(70,100,50,${0.15 + rand() * 0.2})`; g.fillRect(rand() * SIZE, Math.floor(rand() * rows) * h, 3 + rand() * 6, 3); }
  } else if (kind === 'dirt') {
    noise('#8a7459', 0.14, 5000, 2);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(120,110,95,${0.4 + rand() * 0.4})`; g.beginPath(); g.arc(rand() * SIZE, rand() * SIZE, 1.5 + rand() * 3, 0, Math.PI * 2); g.fill(); }
  }
}

export function texture(kind: TexKind): CanvasTexture {
  let t = cache.get(kind);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    draw(kind, c.getContext('2d')!);
    t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 4;
    cache.set(kind, t);
  }
  return t;
}

const mats = new Map<string, MeshStandardMaterial>();
/** Vật liệu có kết cấu, lặp `rx`×`ry` lần; dùng chung theo (loại, số lặp, màu nhân). */
export function texMat(kind: TexKind, rx = 1, ry = 1, tint = '#ffffff', roughness = 0.9): MeshStandardMaterial {
  const key = `${kind}|${rx}|${ry}|${tint}|${roughness}`;
  let m = mats.get(key);
  if (!m) {
    const map = texture(kind).clone();
    map.repeat.set(rx, ry);
    map.needsUpdate = true;
    m = new MeshStandardMaterial({ map, color: new Color(tint), roughness });
    mats.set(key, m);
  }
  return m;
}
