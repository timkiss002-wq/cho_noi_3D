import type { Vector3 } from 'three';

/** Những thứ đọc được trong cảnh (biển hiệu, bảng tên NPC): chữ + cách lấy vị trí hiện tại. */
export interface Readable { zh: string; getPos(out: Vector3): Vector3 }
export const readables = new Map<string, Readable>();
let seq = 0;
export function registerReadable(r: Readable): () => void {
  const id = `r${seq++}`;
  readables.set(id, r);
  return () => { readables.delete(id); };
}
