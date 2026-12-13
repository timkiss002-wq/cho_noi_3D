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
      new Vector3(0, 4, 32), new Vector3(28.8, 7, 22.4), new Vector3(48, 5, -9.6), new Vector3(25.6, 12, -48),
      new Vector3(-12.8, 14, -64), new Vector3(-54.4, 9, -28.8), new Vector3(-48, 5, 9.6), new Vector3(-19.2, 3, 25.6),
    ], true, 'catmullrom', 0.5),
    focus: new CatmullRomCurve3([
      new Vector3(0, 1, 0), new Vector3(3.2, 1, -6.4), new Vector3(19.2, 0, -12.8), new Vector3(3.2, 6, -41.6),
      new Vector3(-6.4, 4, -19.2), new Vector3(-35.2, 4, -12.8), new Vector3(-16, 1, -3.2), new Vector3(-3.2, 1, 3.2),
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
