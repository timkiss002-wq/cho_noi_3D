import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CatmullRomCurve3, Vector3 } from 'three';
import { useGame } from '../store/gameStore';

/**
 * Chế độ camera điện ảnh (phím C): bay chậm quanh các đảo theo đường cong khép kín.
 */
export function CinematicCamera() {
  const { camera } = useThree();
  const t = useRef(0);
  const { path, focus } = useMemo(() => ({
    path: new CatmullRomCurve3([
      new Vector3(0, 4, 20), new Vector3(18, 7, 14), new Vector3(30, 5, -6), new Vector3(16, 12, -30),
      new Vector3(-8, 14, -40), new Vector3(-34, 9, -18), new Vector3(-30, 5, 6), new Vector3(-12, 3, 16),
    ], true, 'catmullrom', 0.5),
    focus: new CatmullRomCurve3([
      new Vector3(0, 1, 0), new Vector3(2, 1, -4), new Vector3(12, 0, -8), new Vector3(2, 6, -26),
      new Vector3(-4, 4, -12), new Vector3(-22, 4, -8), new Vector3(-10, 1, -2), new Vector3(-2, 1, 2),
    ], true, 'catmullrom', 0.5),
  }), []);
  const p = useMemo(() => new Vector3(), []);
  const f = useMemo(() => new Vector3(), []);

  useFrame((_, dt) => {
    if (!useGame.getState().cinematic) return;
    t.current = (t.current + Math.min(dt, 0.05) * 0.012) % 1;
    path.getPointAt(t.current, p);
    focus.getPointAt(t.current, f);
    camera.position.lerp(p, 0.08);
    camera.lookAt(f);
  });
  return null;
}
