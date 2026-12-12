import type { ThreeElements } from '@react-three/fiber';
type GroupProps = ThreeElements['group'];

/** Mô hình món ăn low-poly. */
export function Bun(props: GroupProps) {
  return (
    <group {...props}>
      <mesh castShadow scale={[1, 0.7, 1]}>
        <icosahedronGeometry args={[0.09, 1]} />
        <meshStandardMaterial color="#f7f0de" flatShading />
      </mesh>
      <mesh position={[0, 0.065, 0]}>
        <coneGeometry args={[0.025, 0.03, 5]} />
        <meshStandardMaterial color="#ece2c6" flatShading />
      </mesh>
    </group>
  );
}

export function Dumpling(props: GroupProps) {
  return (
    <group {...props}>
      <mesh castShadow scale={[1.5, 0.6, 0.8]} position={[0, 0.03, 0]}>
        <sphereGeometry args={[0.06, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#f1e6c8" flatShading />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.012, 0.012, 0.15, 5]} />
        <meshStandardMaterial color="#e6d8b0" flatShading />
      </mesh>
    </group>
  );
}

export function Plate({ children, ...props }: GroupProps) {
  return (
    <group {...props}>
      <mesh receiveShadow>
        <cylinderGeometry args={[0.16, 0.13, 0.02, 10]} />
        <meshStandardMaterial color="#ffffff" flatShading />
      </mesh>
      {children}
    </group>
  );
}

export function Cup(props: GroupProps) {
  return (
    <group {...props}>
      <mesh castShadow position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.06, 0.05, 0.16, 8, 1, true]} />
        <meshStandardMaterial color="#ffffff" flatShading side={2} />
      </mesh>
      <mesh position={[0, 0.145, 0]}>
        <cylinderGeometry args={[0.058, 0.058, 0.01, 8]} />
        <meshStandardMaterial color="#efe2bf" flatShading />
      </mesh>
      <mesh position={[0, 0.005, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.01, 8]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

/** Một phần sủi cảo = đĩa 4 cái. */
export function DumplingPlate(props: GroupProps) {
  return (
    <Plate {...props}>
      <Dumpling position={[-0.05, 0.01, -0.04]} rotation={[0, 0.3, 0]} />
      <Dumpling position={[0.05, 0.01, -0.04]} rotation={[0, -0.3, 0]} />
      <Dumpling position={[-0.05, 0.01, 0.05]} rotation={[0, -0.2, 0]} />
      <Dumpling position={[0.05, 0.01, 0.05]} rotation={[0, 0.2, 0]} />
    </Plate>
  );
}

export function FoodModel({ model, ...props }: { model: string } & GroupProps) {
  if (model === 'bun') return <Bun {...props} />;
  if (model === 'dumpling') return <DumplingPlate {...props} />;
  return <Cup {...props} />;
}
