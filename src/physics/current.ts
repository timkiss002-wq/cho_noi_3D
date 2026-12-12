import { buildPhysics } from '../environments/layout';
import type { PhysicsWorld } from './world';

/** Thế giới va chạm đang dùng; được dựng lại khi mở khóa khu mới. */
export const physics: { world: PhysicsWorld } = { world: buildPhysics(['AB', 'AC', 'AD']) };

export function rebuildPhysics(locked: string[]) {
  physics.world = buildPhysics(locked);
}
