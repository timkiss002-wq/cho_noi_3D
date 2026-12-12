import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
// Mô hình được nhúng vào gói JS (base64) rồi giải mã tại chỗ: không cần tải tệp .glb riêng,
// nên chạy được cả trong khung Artifact chỉ cho phép các loại tệp nhất định.
import robotDataUrl from '../assets/models/RobotExpressive.glb?inline';

let promise: Promise<GLTF> | null = null;

/** RobotExpressive (Quaternius, CC0): phân tích một lần, dùng chung cho người chơi và NPC. */
export function loadRobot(): Promise<GLTF> {
  if (!promise) {
    const b64 = robotDataUrl.slice(robotDataUrl.indexOf(',') + 1);
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    promise = new GLTFLoader().parseAsync(bin.buffer, '');
  }
  return promise;
}
