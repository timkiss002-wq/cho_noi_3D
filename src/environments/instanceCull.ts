import { BufferGeometry, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, Sphere, Vector3, type Camera } from 'three';

/**
 * Cắt bớt và hạ chi tiết (LOD) cho các bụi cây/cỏ/rèm sáng dựng bằng InstancedMesh tĩnh.
 *
 * Trước đây mọi khóm cây trên cả quần đảo đều được vẽ mỗi khung hình (frustumCulled=false), kể cả khi ở sau
 * lưng camera hay cách 200 m. Giờ mỗi lưới đăng ký một lần sau khi đặt xong vị trí; mỗi khung hình hệ này:
 *  - bỏ các khóm ngoài tầm nhìn camera (có lề để quay nhanh không lộ chỗ trống),
 *  - bỏ các khóm xa hơn `far` (nhân với cullScale theo mức đồ họa / tự hạ khi máy yếu),
 *  - khóm ở rìa tầm xa được thu nhỏ dần về 0 thay vì "bật" ra đột ngột,
 *  - khóm xa hơn `lod.dist` dùng hình học ít tam giác hơn (một lưới anh em dùng chung vật liệu).
 * Dữ liệu gốc (ma trận + thuộc tính theo từng khóm) được giữ lại; lưới chỉ nhận phần đang thấy, dồn lên đầu.
 * Chỉ dùng cho lưới mà vị trí từng khóm không đổi theo thời gian (hiệu ứng động nằm trong shader).
 */

export interface CullOpts {
  /** Tầm xa tối đa (m) ở mức đồ họa Cao */
  far: number;
  /** Hình học ít chi tiết cho khóm ở xa, và khoảng cách bắt đầu dùng nó */
  lod?: { geometry: BufferGeometry; dist: number };
  /** Lề thêm khi kiểm tra khung nhìn (m) */
  pad?: number;
}

interface Entry {
  mesh: InstancedMesh;
  opts: CullOpts;
  n: number;
  mat: Float32Array;
  col: Float32Array | null;
  attrs: { name: string; size: number; src: Float32Array }[];
  centers: Float32Array | null;
  radii: Float32Array | null;
  lod: InstancedMesh | null;
  sig: number;
}

/** Hệ số tầm xa chung: mức đồ họa đặt giá trị gốc, bộ tự chỉnh hiệu năng có thể hạ thêm. */
export const cullState = { scale: 1, base: 1, enabled: true, visible: 0, total: 0 };

const entries = new Map<InstancedMesh, Entry>();

function instancedAttrs(geo: BufferGeometry) {
  return Object.entries(geo.attributes).filter(([, a]) => (a as InstancedBufferAttribute).isInstancedBufferAttribute) as [string, InstancedBufferAttribute][];
}

/** Đăng ký lưới sau khi đã setMatrixAt xong (gọi lại sẽ chụp lại dữ liệu gốc). */
export function cullInstances(mesh: InstancedMesh, opts: CullOpts) {
  const old = entries.get(mesh);
  if (old?.lod) old.lod.removeFromParent();
  const n = mesh.count;
  const e: Entry = {
    mesh, opts, n,
    mat: (mesh.instanceMatrix.array as Float32Array).slice(0, n * 16),
    col: mesh.instanceColor ? (mesh.instanceColor.array as Float32Array).slice(0, n * 3) : null,
    attrs: instancedAttrs(mesh.geometry).map(([name, a]) => ({ name, size: a.itemSize, src: (a.array as Float32Array).slice(0, n * a.itemSize) })),
    centers: null, radii: null, lod: null, sig: -1,
  };
  mesh.instanceMatrix.setUsage(35048); // DynamicDrawUsage
  if (opts.lod) {
    const g = opts.lod.geometry;
    for (const a of e.attrs) g.setAttribute(a.name, new InstancedBufferAttribute(new Float32Array(n * a.size), a.size));
    const lod = new InstancedMesh(g, mesh.material, n);
    lod.frustumCulled = false;
    lod.castShadow = mesh.castShadow; lod.receiveShadow = mesh.receiveShadow; lod.renderOrder = mesh.renderOrder;
    if (e.col) lod.instanceColor = new InstancedBufferAttribute(new Float32Array(n * 3), 3);
    lod.count = 0;
    e.lod = lod;
  }
  entries.set(mesh, e);
}

const m4 = new Matrix4();
const v = new Vector3();
const sph = new Sphere();
const frustum = new Frustum();
const pv = new Matrix4();

function prepare(e: Entry) {
  const { mesh, n } = e;
  mesh.updateWorldMatrix(true, false);
  const geo = mesh.geometry;
  if (!geo.boundingSphere) geo.computeBoundingSphere();
  const bs = geo.boundingSphere!;
  e.centers = new Float32Array(n * 3);
  e.radii = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    m4.fromArray(e.mat, i * 16).premultiply(mesh.matrixWorld);
    v.copy(bs.center).applyMatrix4(m4);
    e.centers[i * 3] = v.x; e.centers[i * 3 + 1] = v.y; e.centers[i * 3 + 2] = v.z;
    e.radii[i] = bs.radius * m4.getMaxScaleOnAxis();
  }
  if (e.lod && mesh.parent) { mesh.parent.add(e.lod); e.lod.matrixAutoUpdate = false; e.lod.matrix.copy(mesh.matrix); e.lod.matrixWorld.copy(mesh.matrixWorld); }
}

/** Chép khóm i (bản gốc) vào vị trí k của lưới đích, thu nhỏ theo hệ số s. */
function put(e: Entry, target: InstancedMesh, k: number, i: number, s: number) {
  const dst = target.instanceMatrix.array as Float32Array;
  const src = e.mat;
  const o = i * 16, d = k * 16;
  for (let j = 0; j < 16; j++) dst[d + j] = src[o + j];
  if (s < 0.999) {
    for (const j of [0, 1, 2, 4, 5, 6, 8, 9, 10]) dst[d + j] *= s;
  }
  if (e.col && target.instanceColor) {
    const c = target.instanceColor.array as Float32Array;
    c[k * 3] = e.col[i * 3]; c[k * 3 + 1] = e.col[i * 3 + 1]; c[k * 3 + 2] = e.col[i * 3 + 2];
  }
  for (const a of e.attrs) {
    const dstA = target.geometry.attributes[a.name] as InstancedBufferAttribute;
    const arr = dstA.array as Float32Array;
    for (let j = 0; j < a.size; j++) arr[k * a.size + j] = a.src[i * a.size + j];
  }
}

function flush(target: InstancedMesh, count: number, e: Entry) {
  target.count = count;
  target.instanceMatrix.clearUpdateRanges();
  target.instanceMatrix.addUpdateRange(0, Math.max(1, count) * 16);
  target.instanceMatrix.needsUpdate = true;
  if (target.instanceColor) target.instanceColor.needsUpdate = true;
  for (const a of e.attrs) (target.geometry.attributes[a.name] as InstancedBufferAttribute).needsUpdate = true;
}

/** Chạy mỗi khung hình (gọi từ <InstanceCuller/>). */
export function runCull(camera: Camera) {
  pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(pv);
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  let vis = 0, tot = 0;
  for (const [mesh, e] of entries) {
    if (!mesh.parent && e.centers) { entries.delete(mesh); e.lod?.removeFromParent(); continue; }
    if (!e.centers) { if (!mesh.parent) continue; prepare(e); }
    const far = e.opts.far * cullState.scale;
    const fadeFrom = far * 0.82;
    const lodD = e.opts.lod ? e.opts.lod.dist * Math.min(1, cullState.scale * 1.1) : Infinity;
    const pad = e.opts.pad ?? 2.5;
    const C = e.centers!, R = e.radii!;
    let kn = 0, kf = 0, sig = 0;
    tot += e.n;
    for (let i = 0; i < e.n; i++) {
      const x = C[i * 3], y = C[i * 3 + 1], z = C[i * 3 + 2];
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - R[i];
      if (cullState.enabled && d > far) continue;
      if (cullState.enabled) {
        sph.center.set(x, y, z); sph.radius = R[i] + pad;
        if (!frustum.intersectsSphere(sph)) continue;
      }
      let s = 1;
      if (cullState.enabled && d > fadeFrom) { const t = (far - d) / (far - fadeFrom); s = t * t * (3 - 2 * t); }
      // chữ ký thay đổi khi tập khóm hoặc độ thu nhỏ đổi: chỉ đẩy dữ liệu lên GPU khi cần
      const useLod = e.lod && cullState.enabled && d > lodD;
      sig = (sig * 31 + i * (useLod ? 7 : 3) + Math.round(s * 64)) | 0;
      if (useLod) put(e, e.lod!, kf++, i, s);
      else put(e, mesh, kn++, i, s);
    }
    vis += kn + kf;
    if (sig === e.sig && kn === mesh.count && (!e.lod || kf === e.lod.count)) continue;
    e.sig = sig;
    flush(mesh, kn, e);
    if (e.lod) flush(e.lod, kf, e);
  }
  cullState.visible = vis; cullState.total = tot;
}

/** Cho kiểm thử: số lưới đang được quản lý. */
export const cullEntryCount = () => entries.size;
