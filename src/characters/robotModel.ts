import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
// Mô hình được nhúng vào gói JS (base64) rồi giải mã tại chỗ: không cần tải tệp .glb riêng,
// nên chạy được cả trong khung Artifact chỉ cho phép các loại tệp nhất định.
// Nhập động (2026-12-18): chuỗi base64 ~600 KB nằm ở tệp JS riêng, tải song song lúc màn hình bắt đầu.

let promise: Promise<GLTF> | null = null;

/** RobotExpressive (Quaternius, CC0): phân tích một lần, dùng chung cho người chơi và NPC. */
export function loadRobot(): Promise<GLTF> {
  if (!promise) {
    promise = import('../assets/models/RobotExpressive.glb?inline').then(({ default: robotDataUrl }) => {
      const b64 = robotDataUrl.slice(robotDataUrl.indexOf(',') + 1);
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return new GLTFLoader().parseAsync(bin.buffer, '');
    });
  }
  return promise;
}
