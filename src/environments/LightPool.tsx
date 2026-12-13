import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Vector3, type PointLight } from 'three';
import { ANCIENT_TREES, ANVIL, CAVE, FOREST_POND, ISLANDS } from './layout';
import { sky } from './shared';

/**
 * Bể đèn điểm (Stage 6): số đèn cố định theo mức đồ họa (cao 4 / vừa 3 / thấp 2), mỗi khung gán cho các
 * điểm sáng gần camera nhất. Số đèn không đổi nên shader không phải biên dịch lại, và cảnh không phải
 * tính 9 đèn cùng lúc như trước.
 */
export interface LightAnchor { id: string; pos: [number, number, number]; color: string; intensity: number; distance: number; night?: number }

const yAt = (x: number, z: number) => ISLANDS.filter((i) => Math.hypot(x - i.x, z - i.z) < i.r).reduce((m, i) => Math.max(m, i.y), 0);

export function lightAnchors(): LightAnchor[] {
  const e = ISLANDS.find((i) => i.id === 'E')!;
  const yf = ISLANDS.find((i) => i.id === 'F')!.y;
  const [te, tf] = ANCIENT_TREES;
  return [
    { id: 'market', pos: [-1, 2.6, 2.5], color: '#ff9a4a', intensity: 6, distance: 9, night: 14 },
    { id: 'giant', pos: [-3.6, 3, -7], color: '#6fa8ff', intensity: 5, distance: 10 },
    { id: 'forge', pos: [ANVIL.x - 0.9, 1.1, ANVIL.z + 0.3], color: '#ff7a30', intensity: 3, distance: 4, night: 3 },
    { id: 'pond', pos: [FOREST_POND.x, e.y + 0.9, FOREST_POND.z], color: '#4fe3ff', intensity: 4, distance: 7 },
    { id: 'treeE', pos: [te.x + 1, e.y + 2.2, te.z], color: '#5cc8ff', intensity: 5, distance: 9 },
    { id: 'treeF', pos: [tf.x + 1.2, yf + 2.4, tf.z - 0.6], color: '#a070ff', intensity: 6, distance: 10 },
    { id: 'cave', pos: [CAVE.x, yAt(CAVE.x, CAVE.z) + 1.0, CAVE.z + 0.6], color: '#7fe8ff', intensity: 4, distance: 5 },
  ];
}

/** Chọn `n` điểm gần nhất; trả về chỉ số theo thứ tự xa dần. */
export function pickNearest(anchors: LightAnchor[], x: number, z: number, n: number): number[] {
  return anchors.map((a, i) => [Math.hypot(a.pos[0] - x, a.pos[2] - z), i] as const).sort((p, q) => p[0] - q[0]).slice(0, n).map((p) => p[1]);
}

/** Đèn mờ dần từ 22 m tới 40 m để đổi đèn không bị nháy. */
export const fadeAt = (d: number) => Math.max(0, Math.min(1, 1 - (d - 22) / 18));

export function LightPool({ count }: { count: number }) {
  const anchors = useMemo(lightAnchors, []);
  const colors = useMemo(() => anchors.map((a) => new Color(a.color)), [anchors]);
  const refs = useRef<(PointLight | null)[]>([]);
  const v = useMemo(() => new Vector3(), []);
  useFrame(({ camera }) => {
    camera.getWorldPosition(v);
    const pick = pickNearest(anchors, v.x, v.z, count);
    for (let i = 0; i < count; i++) {
      const L = refs.current[i];
      if (!L) continue;
      const a = anchors[pick[i]];
      if (!a) { L.intensity = 0; continue; }
      const night = 1 - sky.day;
      const d = Math.hypot(a.pos[0] - v.x, a.pos[2] - v.z);
      L.position.set(a.pos[0], a.pos[1], a.pos[2]);
      L.color.copy(colors[pick[i]]);
      L.intensity = (a.intensity + (a.night ?? 0) * night) * fadeAt(d);
      L.distance = a.distance + (a.night ? 7 * night : 0);
    }
  });
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <pointLight key={i} ref={(el) => { refs.current[i] = el; }} intensity={0} distance={5} decay={2} />
      ))}
    </>
  );
}
