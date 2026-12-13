import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, MeshStandardMaterial, Vector3, type Bone, type Group, type Mesh, type Object3D } from 'three';
import { player } from './playerState';
import { flat } from '../environments/shared';

/**
 * Trang phục người chơi "lữ khách học chữ": phối màu đỏ son + ngà cho thân robot, nón lá 斗笠 có dải lụa,
 * khăn quàng bay theo tốc độ, ống tre đựng thẻ chữ đeo sau lưng. Gắn theo vị trí xương (đầu, cổ, ngực)
 * bằng toạ độ thế giới mỗi khung hình, nên không phụ thuộc đơn vị của mô hình.
 */
const RECOLOR: Record<string, string> = { Main: '#b2372c', Grey: '#e9dfc9' };

const v = new Vector3();
const n = new Vector3();
/** đỉnh đầu robot so với xương Head (m) và tỉ lệ nón */
const HEAD_TOP = { dy: 0.6, r: 0.4, scale: 1.4 };

export function PlayerGear({ model }: { model: Object3D }) {
  const hat = useRef<Group>(null);
  const scarf = useRef<Group>(null);
  const tails = useRef<(Group | null)[]>([]);
  const quiver = useRef<Group>(null);
  /** khoảng từ xương đầu tới đỉnh đầu (đo một lần theo hộp bao của lưới đầu) */
  const headTop = useRef<{ dy: number; r: number; scale: number } | null>(null);
  const bones = useMemo(() => {
    let head: Bone | undefined; let neck: Bone | undefined; let torso: Bone | undefined;
    model.traverse((o) => {
      if ((o as Bone).isBone) {
        if (o.name === 'Head') head = o as Bone;
        if (o.name === 'Neck') neck = o as Bone;
        if (o.name === 'Torso' || o.name === 'Abdomen') torso ??= o as Bone;
      }
    });
    return { head, neck, torso };
  }, [model]);

  // Phối màu riêng cho người chơi (vật liệu nhân bản, không đổi màu NPC dùng chung mô hình)
  useEffect(() => {
    model.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const next = mats.map((mat) => {
        const c = RECOLOR[mat.name];
        if (!c || mat.userData.playerTint) return mat;
        const k = (mat as MeshStandardMaterial).clone();
        k.color = new Color(c);
        k.userData.playerTint = true;
        if (mat.name === 'Main') { k.roughness = 0.55; k.metalness = 0.15; }
        return k;
      });
      m.material = Array.isArray(m.material) ? next : next[0];
    });
  }, [model]);

  const ribbon = useMemo(() => new MeshStandardMaterial({ color: '#c8372d', side: DoubleSide, roughness: 0.7 }), []);
  const scarfMat = useMemo(() => new MeshStandardMaterial({ color: '#2f8f83', side: DoubleSide, roughness: 0.75 }), []);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const h = player.heading;
    if (hat.current && bones.head) {
      bones.head.getWorldPosition(v);
      // Hộp bao của lưới skinned đo ở tư thế gốc nên sai tỉ lệ: dùng số đo tay trên mô hình robot
      if (!headTop.current) { headTop.current = HEAD_TOP; hat.current.scale.setScalar(HEAD_TOP.scale); }
      hat.current.position.set(v.x, v.y + headTop.current.dy - 0.02, v.z);
      hat.current.rotation.set(0, h, 0);
    }
    if (scarf.current && (bones.neck || bones.head)) {
      (bones.neck ?? bones.head)!.getWorldPosition(n);
      scarf.current.position.set(n.x, n.y - 0.02, n.z);
      scarf.current.rotation.set(0, h, 0);
      const speed = Math.min(1, Math.abs(player.speed) / 6);
      tails.current.forEach((g, i) => {
        if (!g) return;
        g.rotation.x = 0.25 + speed * 1.0 + Math.sin(t * (4 + speed * 8) + i * 0.8) * (0.08 + speed * 0.18);
        g.rotation.z = Math.sin(t * 3 + i) * 0.06;
      });
    }
    if (quiver.current && (bones.torso ?? bones.neck)) {
      (bones.torso ?? bones.neck)!.getWorldPosition(v);
      quiver.current.position.set(v.x - Math.sin(h) * 0.24, v.y + 0.05, v.z - Math.cos(h) * 0.24);
      quiver.current.rotation.set(0, h, 0);
    }
  });

  return (
    <>
      {/* nón lá 斗笠 */}
      <group ref={hat} name="playerHat">
        <mesh castShadow material={flat('#d9b46a')}><coneGeometry args={[0.56, 0.24, 14, 1, true]} /></mesh>
        <mesh position={[0, -0.115, 0]} rotation={[Math.PI / 2, 0, 0]} material={flat('#b8914c')}><torusGeometry args={[0.55, 0.018, 4, 20]} /></mesh>
        <mesh position={[0, 0.13, 0]} material={flat('#9c7638')}><sphereGeometry args={[0.04, 6, 4]} /></mesh>
        {/* dải lụa đỏ quanh chóp */}
        <mesh position={[0, -0.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={ribbon}><torusGeometry args={[0.3, 0.02, 4, 16]} /></mesh>
      </group>
      {/* khăn quàng: vòng cổ + 2 đuôi khăn bay */}
      <group ref={scarf}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={scarfMat} castShadow><torusGeometry args={[0.2, 0.06, 6, 14]} /></mesh>
        {[-0.07, 0.07].map((x, i) => (
          <group key={i} ref={(g) => { tails.current[i] = g; }} position={[x, -0.02, -0.18]}>
            <mesh position={[0, -0.02, -0.2]} rotation={[Math.PI / 2 - 0.15, 0, 0]} material={scarfMat}><planeGeometry args={[0.11, 0.42]} /></mesh>
          </group>
        ))}
      </group>
      {/* ống tre đựng thẻ chữ sau lưng */}
      <group ref={quiver}>
        <group rotation={[0, 0, 0.5]}>
          <mesh castShadow material={flat('#8fa94e')}><cylinderGeometry args={[0.07, 0.07, 0.62, 8]} /></mesh>
          {[-0.2, 0, 0.2].map((y) => <mesh key={y} position={[0, y, 0]} material={flat('#6c8236')}><cylinderGeometry args={[0.075, 0.075, 0.03, 8]} /></mesh>)}
          {[-0.03, 0, 0.03].map((x, i) => <mesh key={x} position={[x, 0.36 + i * 0.02, 0]} material={flat('#e2c58a')}><boxGeometry args={[0.025, 0.16, 0.012]} /></mesh>)}
        </group>
      </group>
    </>
  );
}
