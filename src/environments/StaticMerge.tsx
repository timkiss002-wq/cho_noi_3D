import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, Color, Group, Material, Matrix4, Mesh, type Object3D } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Gộp lưới tĩnh (Stage 6): các mesh con không chuyển động, cùng kiểu vật liệu và cùng ô lưới 24 m
 * được ghép thành một mesh → ít draw call hơn nhiều mà vẫn giữ culling theo ô.
 * Bỏ qua: InstancedMesh, Points/Line/Sprite, ShaderMaterial, chữ biển hiệu, mesh nhiều vật liệu,
 * và mọi nhánh có `userData.anim` (đèn lồng đung đưa, nắp rương, đảo trôi…).
 * Khi React thêm/bớt con (cầu mở khóa, rương mở, khay đồ ăn), tự gộp lại.
 */
const CELL = 24;

export const ANIM = { anim: true } as const;

function eligible(m: Object3D): m is Mesh {
  if (!(m as Mesh).isMesh || (m as { isInstancedMesh?: boolean }).isInstancedMesh || (m as { isSkinnedMesh?: boolean }).isSkinnedMesh) return false;
  const mesh = m as Mesh;
  const mat = mesh.material as Material & { map?: unknown; isShaderMaterial?: boolean };
  if (Array.isArray(mesh.material) || !mat || mat.isShaderMaterial) return false;
  // chữ trên biển hiệu đổi texture khi giữ Tab → không gộp
  if ((mat.map as { userData?: { text?: boolean } } | undefined)?.userData?.text) return false;
  if (mesh.geometry.morphAttributes.position) return false;
  return true;
}

function collect(root: Object3D, out: Mesh[]) {
  for (const c of root.children) {
    if (c.userData.merged || c.userData.anim) continue;
    if (!c.visible && !c.userData.mergedHidden) continue;
    if (eligible(c)) out.push(c);
    collect(c, out);
  }
}

const hex = (c: unknown) => (c && typeof (c as { getHexString?: () => string }).getHexString === 'function' ? (c as { getHexString: () => string }).getHexString() : '');

function matKey(m: Material): string {
  const a = m as Material & Record<string, unknown>;
  const map = a.map as { uuid: string } | null | undefined;
  return [m.type, hex(a.color), hex(a.emissive), a.emissiveIntensity, a.roughness, a.metalness, map?.uuid ?? '', m.transparent, m.opacity, m.side,
    a.flatShading, m.vertexColors, m.toneMapped, m.depthWrite, m.alphaTest, a.fog].join('|');
}

function geoKey(g: BufferGeometry) {
  return (g.index ? 'i:' : 'n:') + Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize).join(',');
}

interface Built { meshes: Mesh[]; originals: Mesh[]; count: number }

export function StaticMerge({ children, cell = CELL }: { children: ReactNode; cell?: number }) {
  const root = useRef<Group>(null);
  const built = useRef<Built>({ meshes: [], originals: [], count: -1 });
  const timer = useRef(0);

  const clear = () => {
    const b = built.current;
    for (const m of b.meshes) { m.removeFromParent(); m.geometry.dispose(); }
    for (const o of b.originals) { o.visible = true; delete o.userData.mergedHidden; }
    built.current = { meshes: [], originals: [], count: -1 };
  };

  const build = () => {
    const r = root.current;
    if (!r) return;
    clear();
    r.updateWorldMatrix(true, true);
    const list: Mesh[] = [];
    collect(r, list);
    const inv = new Matrix4().copy(r.matrixWorld).invert();
    const groups = new Map<string, { mat: Material; meshes: Mesh[]; cast: boolean; recv: boolean }>();
    const tmp = new Matrix4();
    for (const m of list) {
      const p = m.getWorldPosition(m.position.clone());
      const key = `${matKey(m.material as Material)}#${geoKey(m.geometry)}#${m.castShadow}${m.receiveShadow}#${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
      let g = groups.get(key);
      if (!g) { g = { mat: m.material as Material, meshes: [], cast: m.castShadow, recv: m.receiveShadow }; groups.set(key, g); }
      g.meshes.push(m);
    }
    const out: Built = { meshes: [], originals: [], count: list.length };
    for (const g of groups.values()) {
      if (g.meshes.length < 2) continue;
      const geos = g.meshes.map((m) => {
        tmp.multiplyMatrices(inv, m.matrixWorld);
        const geo = m.geometry.clone();
        geo.clearGroups();
        geo.applyMatrix4(tmp);
        // det < 0 (scale âm) đảo chiều tam giác → bỏ qua để khỏi lộn mặt
        return tmp.determinant() < 0 ? null : geo;
      });
      if (geos.some((x) => !x)) { geos.forEach((x) => x?.dispose()); continue; }
      const merged = mergeGeometries(geos as BufferGeometry[], false);
      geos.forEach((x) => x!.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new Mesh(merged, g.mat);
      mesh.castShadow = g.cast;
      mesh.receiveShadow = g.recv;
      mesh.userData.merged = true;
      mesh.matrixAutoUpdate = false;
      r.add(mesh);
      out.meshes.push(mesh);
      for (const m of g.meshes) { m.visible = false; m.userData.mergedHidden = true; out.originals.push(m); }
    }
    built.current = out;
  };

  useEffect(() => {
    const id = requestAnimationFrame(build);
    return () => { cancelAnimationFrame(id); clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Kiểm tra mỗi 0,5 s: con bị gỡ hoặc số mesh đổi → gộp lại.
  useFrame((_, dt) => {
    timer.current += dt;
    if (timer.current < 0.5 || !root.current) return;
    timer.current = 0;
    const b = built.current;
    if (b.count < 0) return;
    let dirty = b.originals.some((o) => !o.parent || !isUnder(o, root.current!));
    if (!dirty) {
      const list: Mesh[] = [];
      collect(root.current, list);
      dirty = list.length !== b.count;
    }
    if (dirty) build();
  });

  return <group ref={root}>{children}</group>;
}

function isUnder(o: Object3D, r: Object3D) {
  let p: Object3D | null = o;
  while (p) { if (p === r) return true; p = p.parent; }
  return false;
}

/** Số mesh đã gộp trong cảnh (để đo). */
export function countMerged(scene: Object3D) {
  let n = 0;
  scene.traverse((o) => { if (o.userData.merged) n++; });
  return n;
}

/**
 * Gộp cục bộ cho nhân vật/vật chuyển động: chỉ ghép các mesh là anh em ruột (cùng nhóm cha, nên luôn chuyển
 * động cùng nhau) có cùng vật liệu. Khớp tay/chân/đầu vẫn là nhóm riêng nên vẫn cử động như cũ; một NPC
 * vài chục khối chỉ còn chừng chục lệnh vẽ. Nếu một mesh tự đổi vị trí/tỉ lệ (hoạt ảnh riêng) thì bị loại ra
 * và gộp lại; thêm/bớt mesh (đổi mũ, áo) cũng tự gộp lại.
 */
export function LocalMerge({ children }: { children: ReactNode }) {
  const root = useRef<Group>(null);
  const st = useRef<{ meshes: Mesh[]; originals: { m: Mesh; snap: number[] }[]; count: number }>({ meshes: [], originals: [], count: -1 });
  const timer = useRef(0);

  const clear = () => {
    const b = st.current;
    for (const m of b.meshes) { m.removeFromParent(); m.geometry.dispose(); }
    for (const o of b.originals) { o.m.visible = true; delete o.m.userData.mergedHidden; }
    st.current = { meshes: [], originals: [], count: -1 };
  };

  const eligibleAll = (r: Object3D) => {
    const list: Mesh[] = [];
    r.traverse((c) => {
      if (c === r || c.userData.merged || c.userData.anim) return;
      if (!c.visible && !c.userData.mergedHidden) return;
      let p = c.parent; let ok = true;
      while (p && p !== r) { if (p.userData.anim || (!p.visible)) { ok = false; break; } p = p.parent; }
      if (ok && eligible(c)) list.push(c);
    });
    return list;
  };

  const build = () => {
    const r = root.current;
    if (!r) return;
    clear();
    const list = eligibleAll(r);
    const groups = new Map<Object3D, Map<string, Mesh[]>>();
    for (const m of list) {
      const p = m.parent!;
      let g = groups.get(p); if (!g) { g = new Map(); groups.set(p, g); }
      const key = `${bakeKey(m)}#${m.castShadow}${m.receiveShadow}#${m.renderOrder}`;
      const arr = g.get(key); if (arr) arr.push(m); else g.set(key, [m]);
    }
    const out = { meshes: [] as Mesh[], originals: [] as { m: Mesh; snap: number[] }[], count: list.length };
    for (const [parent, byKey] of groups) {
      for (const arr of byKey.values()) {
        if (arr.length < 2) continue;
        const geos: BufferGeometry[] = [];
        const bake = canBake(arr[0]);
        // tỉ lệ âm (đối xứng trái/phải) đảo chiều tam giác: để riêng mesh đó, phần còn lại vẫn gộp
        const ok = arr.filter((m) => { m.updateMatrix(); return m.matrix.determinant() > 0; });
        if (ok.length < 2) continue;
        arr.length = 0; arr.push(...ok);
        for (const m of arr) {
          let g = m.geometry.clone(); g.clearGroups(); g.applyMatrix4(m.matrix);
          if (bake) g = withColor(g, (m.material as Material & { color: Color }).color);
          geos.push(g);
        }
        const merged = mergeGeometries(geos, false);
        geos.forEach((g) => g.dispose());
        if (!merged) continue;
        merged.computeBoundingSphere();
        const mesh = new Mesh(merged, bake ? bakedMaterial(arr[0].material as Material) : arr[0].material);
        mesh.castShadow = arr[0].castShadow; mesh.receiveShadow = arr[0].receiveShadow; mesh.renderOrder = arr[0].renderOrder;
        mesh.userData.merged = true;
        parent.add(mesh);
        out.meshes.push(mesh);
        for (const m of arr) { m.visible = false; m.userData.mergedHidden = true; out.originals.push({ m, snap: m.matrix.elements.slice() }); }
      }
    }
    st.current = out;
  };

  useEffect(() => {
    const id = requestAnimationFrame(build);
    return () => { cancelAnimationFrame(id); clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, dt) => {
    timer.current += dt;
    if (timer.current < 0.4 || !root.current) return;
    timer.current = 0;
    const b = st.current;
    if (b.count < 0) return;
    let dirty = false;
    for (const o of b.originals) {
      if (!o.m.parent || !isUnder(o.m, root.current)) { dirty = true; continue; }
      o.m.updateMatrix();
      const e = o.m.matrix.elements;
      for (let i = 0; i < 16; i++) if (Math.abs(e[i] - o.snap[i]) > 1e-4) { o.m.userData.anim = true; dirty = true; break; }
    }
    if (!dirty) dirty = eligibleAll(root.current).length !== b.count;
    if (dirty) build();
  });

  return <group ref={root}>{children}</group>;
}

/** Vật liệu trơn (không ảnh, không màu đỉnh): khác màu vẫn gộp được bằng cách ghi màu vào từng đỉnh. */
function canBake(m: Mesh) {
  const mat = m.material as Material & { map?: unknown; color?: Color; isMeshStandardMaterial?: boolean; isMeshLambertMaterial?: boolean; isMeshBasicMaterial?: boolean };
  if (mat.userData?.live) return false;
  return !!mat.color && !mat.map && !mat.vertexColors && !mat.transparent && !!(mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshBasicMaterial);
}

function bakeKey(m: Mesh) {
  const mm = m.material as Material;
  if (mm.userData?.live) return 'L:' + mm.uuid + '#' + geoKey(m.geometry);
  if (!canBake(m)) return 'k:' + matKey(mm) + '#' + geoKey(m.geometry);
  const mat = m.material as Material;
  const c = (mat as Material & { color: Color }).color;
  const a = mat as Material & { roughness?: number };
  const saved = c.clone(); const r0 = a.roughness;
  c.setRGB(1, 1, 1);
  // độ nhám gần nhau (0,6 / 0,75 / 0,85 / 1) gộp chung một nấc: khác biệt không thấy được trên nhân vật nhỏ
  if (r0 !== undefined) a.roughness = Math.round(r0 * 3) / 3;
  const k = 'b:' + matKey(mat);
  c.copy(saved); if (r0 !== undefined) a.roughness = r0;
  const g = m.geometry;
  // màu đỉnh sẽ được thêm: bỏ qua chênh lệch có/không uv để gộp được nhiều hơn
  return k + '#' + (g.index ? 'i' : 'n') + (g.attributes.normal ? 'N' : '');
}

function withColor(g: BufferGeometry, c: Color) {
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  g.setAttribute('color', new BufferAttribute(col, 3));
  return g;
}

const bakedCache = new Map<string, Material>();
function bakedMaterial(src: Material) {
  const c = (src as Material & { color: Color }).color;
  const a = src as Material & { roughness?: number };
  const saved = c.clone(); const r0 = a.roughness;
  c.setRGB(1, 1, 1);
  if (r0 !== undefined) a.roughness = Math.round(r0 * 3) / 3;
  const k = matKey(src);
  let m = bakedCache.get(k);
  if (!m) { m = src.clone(); (m as Material & { color: Color }).color.setRGB(1, 1, 1); m.vertexColors = true; bakedCache.set(k, m); }
  c.copy(saved); if (r0 !== undefined) a.roughness = r0;
  return m;
}

/** Đánh dấu vật liệu được code đổi màu/phát sáng lúc chạy (nháy đỏ khi trúng đòn…): chỉ gộp các khối dùng
 *  đúng vật liệu đó, không nướng màu, để hiệu ứng vẫn hiện trên khối đã gộp. */
export function markLive<T extends Record<string, Material>>(mats: T): T {
  for (const m of Object.values(mats)) m.userData.live = true;
  return mats;
}
