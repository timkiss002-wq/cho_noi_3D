import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Group, Material, Matrix4, Mesh, type Object3D } from 'three';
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
