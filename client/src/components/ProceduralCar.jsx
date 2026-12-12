import { useMemo } from 'react';
import * as THREE from 'three';

/**
 * A fully procedural 3D car (no .glb download -> loads instantly even on slow 4G).
 * Body = extruded side profile. To use a real model instead, replace this component with
 *   const { scene } = useGLTF('/models/mycar.glb'); return <primitive object={scene} />
 */
const PROFILES = {
  sedan: {
    W: 1.8,
    hull: [[-2.3, 0.28], [2.3, 0.28], [2.38, 0.55], [2.3, 0.82], [1.5, 0.97], [0.8, 1.0], [-1.5, 1.02], [-2.2, 0.98], [-2.36, 0.72]],
    cabin: [[0.85, 1.0], [0.35, 1.46], [-0.85, 1.48], [-1.5, 1.02]],
    wheelZ: 1.4, wheelR: 0.36, lightY: 0.76, rearY: 0.84,
  },
  hatchback: {
    W: 1.66,
    hull: [[-1.92, 0.28], [1.92, 0.28], [2.0, 0.55], [1.92, 0.8], [1.2, 0.95], [0.6, 0.98], [-1.7, 1.0], [-1.97, 0.82], [-1.99, 0.55]],
    cabin: [[0.65, 0.98], [0.25, 1.5], [-1.5, 1.52], [-1.85, 1.0]],
    wheelZ: 1.15, wheelR: 0.33, lightY: 0.72, rearY: 0.8,
  },
  suv: {
    W: 1.96,
    hull: [[-2.25, 0.36], [2.25, 0.36], [2.38, 0.7], [2.3, 1.0], [1.6, 1.12], [0.95, 1.15], [-2.1, 1.15], [-2.32, 1.0], [-2.38, 0.7]],
    cabin: [[1.0, 1.15], [0.55, 1.76], [-2.0, 1.8], [-2.2, 1.15]],
    wheelZ: 1.45, wheelR: 0.43, lightY: 0.92, rearY: 0.96,
  },
};

function extrude(points, depth, bevel) {
  const s = new THREE.Shape();
  points.forEach(([u, v], i) => (i ? s.lineTo(u, v) : s.moveTo(u, v)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 8 });
  g.rotateY(-Math.PI / 2); // shape-x -> world +Z (front), extrusion -> X
  g.translate(depth / 2, 0, 0);
  g.computeVertexNormals();
  return g;
}

function Wheel({ x, z, r, side }) {
  const spokes = [0, 1, 2, 3, 4];
  return (
    <group position={[x, r, z]}>
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[r, r, 0.26, 40]} />
        <meshStandardMaterial color="#0c0c0e" roughness={0.9} />
      </mesh>
      <group position={[side * 0.135, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <mesh>
          <cylinderGeometry args={[r * 0.72, r * 0.72, 0.03, 40]} />
          <meshStandardMaterial color="#aeb4be" metalness={1} roughness={0.22} />
        </mesh>
        {spokes.map((i) => (
          <mesh key={i} rotation={[Math.PI / 2, 0, (i * Math.PI * 2) / 5]} position={[0, 0.02, 0]}>
            <boxGeometry args={[r * 0.14, 0.02, r * 1.28]} />
            <meshStandardMaterial color="#d7dbe2" metalness={1} roughness={0.18} />
          </mesh>
        ))}
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[r * 0.2, r * 0.2, 0.03, 20]} />
          <meshStandardMaterial color="#1b1d22" metalness={0.6} roughness={0.4} />
        </mesh>
      </group>
    </group>
  );
}

export default function ProceduralCar({ type = 'sedan', color = '#c0c4cc', ...rest }) {
  const p = PROFILES[type] || PROFILES.sedan;
  const { W } = p;
  const hullGeo = useMemo(() => extrude(p.hull, W - 0.08, 0.04), [p, W]);
  const cabinGeo = useMemo(() => extrude(p.cabin, W * 0.86, 0.025), [p, W]);

  const frontU = Math.max(...p.hull.map((q) => q[0]));
  const rearU = Math.min(...p.hull.map((q) => q[0]));
  const [c0, c1, c2, c3] = p.cabin;
  const roofLen = Math.abs(c1[0] - c2[0]) + 0.12;
  const roofMid = (c1[0] + c2[0]) / 2;
  const roofTop = Math.max(c1[1], c2[1]);
  const half = W / 2;
  const doorZs = [c0[0] - 0.3, (c0[0] + c3[0]) / 2 + 0.05, c3[0] + 0.28];

  return (
    <group {...rest}>
      {/* body */}
      <mesh geometry={hullGeo} castShadow>
        <meshPhysicalMaterial color={color} metalness={0.55} roughness={0.28} clearcoat={1} clearcoatRoughness={0.06} envMapIntensity={0.85} />
      </mesh>
      {/* greenhouse glass */}
      <mesh geometry={cabinGeo}>
        <meshPhysicalMaterial color="#0c1118" metalness={0.9} roughness={0.05} transparent opacity={0.88} envMapIntensity={1.8} />
      </mesh>
      {/* roof panel */}
      <mesh position={[0, roofTop + 0.012, roofMid]}>
        <boxGeometry args={[W * 0.88, 0.07, roofLen]} />
        <meshPhysicalMaterial color={color} metalness={0.55} roughness={0.28} clearcoat={1} clearcoatRoughness={0.06} envMapIntensity={0.85} />
      </mesh>
      {/* black lower trim */}
      <mesh position={[0, 0.3, (frontU + rearU) / 2]}>
        <boxGeometry args={[W + 0.01, 0.1, frontU - rearU - 0.5]} />
        <meshStandardMaterial color="#0b0b0d" roughness={0.8} />
      </mesh>
      {/* grille + plates */}
      <mesh position={[0, p.lightY - 0.12, frontU + 0.05]}>
        <boxGeometry args={[0.8, 0.16, 0.04]} />
        <meshStandardMaterial color="#0a0a0c" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[0, p.lightY - 0.34, frontU + 0.04]}>
        <boxGeometry args={[0.42, 0.11, 0.02]} />
        <meshStandardMaterial color="#e7e7e2" />
      </mesh>
      <mesh position={[0, p.rearY - 0.22, rearU - 0.04]}>
        <boxGeometry args={[0.42, 0.11, 0.02]} />
        <meshStandardMaterial color="#e7e7e2" />
      </mesh>
      {/* lights */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (half - 0.28), p.lightY, frontU + 0.02]} rotation={[0, 0, s * 0.08]}>
            <boxGeometry args={[0.44, 0.1, 0.06]} />
            <meshStandardMaterial color="#fffbea" emissive="#fff3c4" emissiveIntensity={1.6} />
          </mesh>
          <mesh position={[s * (half - 0.26), p.rearY, rearU - 0.02]}>
            <boxGeometry args={[0.46, 0.1, 0.06]} />
            <meshStandardMaterial color="#c4161c" emissive="#ff2a2a" emissiveIntensity={1.1} />
          </mesh>
          {/* mirrors */}
          <mesh position={[s * (half + 0.1), c0[1] + 0.02, c0[0] - 0.08]}>
            <boxGeometry args={[0.16, 0.1, 0.12]} />
            <meshPhysicalMaterial color={color} metalness={0.5} roughness={0.3} clearcoat={1} />
          </mesh>
          {/* door shut-lines + handles */}
          {doorZs.map((z, i) => (
            <mesh key={i} position={[s * (half + 0.046), (p.hull[0][1] + c0[1]) / 2 + 0.2, z]}>
              <boxGeometry args={[0.008, 0.46, 0.012]} />
              <meshBasicMaterial color="#05060a" />
            </mesh>
          ))}
          {[doorZs[0] - 0.42, doorZs[1] - 0.4].map((z, i) => (
            <mesh key={`h${i}`} position={[s * (half + 0.05), c0[1] - 0.12, z]}>
              <boxGeometry args={[0.02, 0.025, 0.18]} />
              <meshStandardMaterial color="#cfd3da" metalness={1} roughness={0.2} />
            </mesh>
          ))}
          {/* wheels + dark arches */}
          {[1, -1].map((zz) => (
            <group key={zz}>
              <mesh position={[s * (half + 0.045), p.wheelR, zz * p.wheelZ]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[p.wheelR + 0.07, p.wheelR + 0.07, 0.01, 40]} />
                <meshBasicMaterial color="#030304" />
              </mesh>
              <Wheel x={s * (half - 0.02)} z={zz * p.wheelZ} r={p.wheelR} side={s} />
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}

export const CAR_PROFILES = PROFILES;
