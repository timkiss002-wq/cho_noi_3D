import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { cam } from './cameraState';
import { player } from '../characters/playerState';
import { physics } from '../physics/current';
import { groundHeight, segmentHit } from '../physics/world';
import { npcPositions } from '../npc/registry';
import { CAMERA_OCCLUDERS } from '../environments/layout';
import { useGame } from '../store/gameStore';
import { bird } from '../mount/birdRuntime';

const target = new Vector3();
const desired = new Vector3();
const look = new Vector3();

/**
 * Camera góc nhìn thứ ba: xoay 360° bằng chuột (khóa con trỏ hoặc kéo chuột), lăn chuột để đổi khoảng cách,
 * không xuyên qua nhà/quầy (cắt tia với hộp va chạm) và không chui xuống đất.
 * Khi hội thoại: lia qua vai nhân vật về phía NPC.
 */
/** Chế độ camera tự do cho kịch bản chụp ảnh kiểm tra (?debug): bật thì camera đứng yên chỗ được đặt. */
export const freeCam = { on: false };

/** [lệch ngang, lùi sau, độ cao] của các góc máy khi nói chuyện. */
const DIALOGUE_SHOTS: [number, number, number][] = [[1.4, 2.2, 2.0], [-1.4, 2.2, 2.0]];

export function ThirdPersonCamera() {
  const { camera, gl } = useThree();
  const smoothLook = useRef(new Vector3().copy(player.pos));
  const dragging = useRef(false);

  useEffect(() => {
    const el = gl.domElement;
    const rotate = (mx: number, my: number) => {
      const s = useGame.getState().settings;
      cam.yaw -= mx * 0.0026 * s.sensitivity;
      cam.pitch += my * 0.0022 * s.sensitivity * (s.invertY ? -1 : 1);
      cam.pitch = Math.max(bird.mode === 'riding' ? -0.75 : -0.2, Math.min(1.25, cam.pitch));
    };
    const onMove = (e: MouseEvent) => {
      const g = useGame.getState();
      if (g.dialogueNpc || g.cinematic || g.paused || g.minigame) return;
      if (document.pointerLockElement === el || dragging.current) rotate(e.movementX, e.movementY);
    };
    const onDown = (e: MouseEvent) => { if (e.button === 0 || e.button === 2) dragging.current = document.pointerLockElement !== el; };
    const onUp = () => { dragging.current = false; };
    const onWheel = (e: WheelEvent) => {
      cam.distance = Math.max(cam.minDistance, Math.min(cam.maxDistance, cam.distance + e.deltaY * 0.004));
    };
    el.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('mousemove', onMove);
    el.addEventListener('wheel', onWheel, { passive: true });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    return () => {
      el.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('mousemove', onMove);
      el.removeEventListener('wheel', onWheel);
    };
  }, [gl]);

  useFrame((_, rawDt) => {
    const g = useGame.getState();
    if (g.cinematic || freeCam.on) return;
    const dt = Math.min(rawDt, 0.05);
    const npc = g.dialogueNpc ? npcPositions.get(g.dialogueNpc) : undefined;

    if (npc) {
      // Qua vai: đứng sau nhân vật, nhìn về NPC.
      const dx = npc.x - player.pos.x;
      const dz = npc.z - player.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      target.set(player.pos.x + dx * 0.7, player.pos.y + 1.4, player.pos.z + dz * 0.7);
      // Thử vai phải, vai trái, rồi góc cao; chọn góc ít bị quầy/nhà che nhất để nón người chơi không chắn khung hình.
      let best = -1;
      for (const [side, back, up] of DIALOGUE_SHOTS) {
        const cx = player.pos.x - (dx / d) * back + (-dz / d) * side;
        const cy = player.pos.y + up;
        const cz = player.pos.z - (dz / d) * back + (dx / d) * side;
        const t = segmentHit([target.x, target.y, target.z], [cx, cy, cz], physics.world.boxes);
        if (t > best + 0.05) {
          best = t;
          desired.set(cx, cy, cz);
          if (t < 1) desired.lerpVectors(target, desired, Math.max(0.15, t - 0.08));
        }
        if (t >= 1) break;
      }
    } else if (bird.mode === 'riding') {
      // Bay: camera lùi xa hơn, không cắt tia nhà cửa; nhìn hơi phía trước chim
      target.set(player.pos.x, player.pos.y + 1.0, player.pos.z);
      const dist = Math.max(cam.distance, 8.5) + (bird.flight?.speed ?? 0) * 0.08;
      const cp = Math.cos(cam.pitch);
      desired.set(target.x + Math.sin(cam.yaw) * cp * dist, target.y + Math.sin(cam.pitch) * dist + 1.2, target.z + Math.cos(cam.yaw) * cp * dist);
    } else {
      target.set(player.pos.x, player.pos.y + 1.35, player.pos.z);
      const cp = Math.cos(cam.pitch);
      const dir = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), Math.cos(cam.yaw) * cp];
      // Cắt tia với vật cản để camera không xuyên tường.
      const far: [number, number, number] = [
        target.x + dir[0] * cam.distance, target.y + dir[1] * cam.distance, target.z + dir[2] * cam.distance,
      ];
      const t = Math.min(segmentHit([target.x, target.y, target.z], far, physics.world.boxes), segmentHit([target.x, target.y, target.z], far, CAMERA_OCCLUDERS));
      const dist = Math.max(0.8, t * cam.distance - (t < 1 ? 0.3 : 0));
      desired.set(target.x + dir[0] * dist, target.y + dir[1] * dist, target.z + dir[2] * dist);
    }
    // Không chui xuống đất.
    const gh = groundHeight(desired.x, desired.z, physics.world);
    if (gh !== null && desired.y < gh + 0.4) desired.y = gh + 0.4;

    const k = 1 - Math.exp(-dt * (npc ? 4 : bird.mode === 'riding' ? 8 : 14));
    camera.position.lerp(desired, k);
    smoothLook.current.lerp(target, 1 - Math.exp(-dt * 16));
    look.copy(smoothLook.current);
    camera.lookAt(look);
  });

  return null;
}
