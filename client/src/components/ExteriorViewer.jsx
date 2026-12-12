import { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer, ContactShadows, Html } from '@react-three/drei';
import * as THREE from 'three';
import ProceduralCar from './ProceduralCar.jsx';
import { CATEGORY_META } from '../lib/format.js';

/** Floating pin glued to a 3D position; fades when it faces away from the camera. */
function Marker3D({ h, active, onSelect }) {
  const ref = useRef();
  const p = useRef(new THREE.Vector3(h.position.x, h.position.y, h.position.z));
  const n = useRef(new THREE.Vector3(h.position.x, h.position.y - 0.7, h.position.z).normalize());
  const tmp = useRef(new THREE.Vector3());
  useFrame(({ camera }) => {
    if (!ref.current) return;
    tmp.current.copy(camera.position).sub(p.current).normalize();
    const facing = n.current.dot(tmp.current);
    const o = THREE.MathUtils.clamp((facing + 0.05) * 4, 0, 1);
    ref.current.style.opacity = String(o);
    ref.current.style.pointerEvents = o > 0.3 ? 'auto' : 'none';
  });
  const meta = CATEGORY_META[h.category] || CATEGORY_META.feature;
  return (
    <Html position={p.current} center zIndexRange={[30, 0]}>
      <div ref={ref} className="hs-wrap">
        <button
          className={`hs ${active ? 'is-active' : ''} sev-${h.severity}`}
          style={{ '--hs': meta.color }}
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.(h);
          }}
          aria-label={h.title}
        >
          <span className="hs-dot" />
        </button>
        <span className="hs-tip">{h.title}</span>
      </div>
    </Html>
  );
}

/** Smoothly flies the camera to a hotspot when `focus` changes (used by the AI avatar and by clicks). */
function CameraRig({ focus, hotspots }) {
  const controls = useThree((s) => s.controls);
  const camera = useThree((s) => s.camera);
  const goal = useRef(null);
  useEffect(() => {
    if (!focus?.id) return;
    const h = hotspots.find((x) => x.id === focus.id && x.view === 'exterior');
    if (!h) return;
    const p = new THREE.Vector3(h.position.x, h.position.y, h.position.z);
    const flat = new THREE.Vector3(p.x, 0, p.z);
    const dir = flat.length() < 0.35 ? new THREE.Vector3(0, 0, 1) : flat.normalize();
    goal.current = { pos: p.clone().addScaledVector(dir, 3.3).add(new THREE.Vector3(0, 1.0, 0)), target: p, t: 0 };
  }, [focus, hotspots]);
  useFrame((_, dt) => {
    const g = goal.current;
    if (!g || !controls) return;
    g.t += dt;
    const k = 1 - Math.pow(0.0015, dt);
    camera.position.lerp(g.pos, k);
    controls.target.lerp(g.target, k);
    controls.update();
    if (g.t > 1.6) goal.current = null;
  });
  return null;
}

function Floor({ accent }) {
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.002}>
        <circleGeometry args={[16, 80]} />
        <meshBasicMaterial color="#e6dff7" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
        <ringGeometry args={[3.5, 3.54, 128]} />
        <meshBasicMaterial color={accent} transparent opacity={0.35} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
        <ringGeometry args={[5.2, 5.215, 128]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

export default function ExteriorViewer({
  car, paint, hotspots = [], activeId, onSelect, focus, autoRotate = true, placing = false, onPlace, draft, lowData = false, hero = false,
}) {
  const controlsRef = useRef();
  const accent = '#6d4ce0';
  return (
    <Canvas
      dpr={lowData ? 1 : [1, 1.75]}
      camera={{ position: hero ? [5.6, 1.7, 6.4] : [5.4, 2.0, 6.6], fov: hero ? 34 : 38, near: 0.1, far: 80 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => {}}
    >
      <color attach="background" args={['#efeafb']} />
      <fog attach="fog" args={['#efeafb', 14, 34]} />
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 8, 4]} intensity={1.0} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3.2} position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[14, 14, 1]} />
        <Lightformer form="rect" intensity={3} position={[-7, 2.5, 2]} rotation-y={Math.PI / 2} scale={[12, 3.5, 1]} />
        <Lightformer form="rect" intensity={3} position={[7, 2.5, -2]} rotation-y={-Math.PI / 2} scale={[12, 3.5, 1]} />
        <Lightformer form="ring" color="#ffffff" intensity={3} position={[0, 2.5, -9]} scale={7} />
        <Lightformer form="rect" intensity={1.5} position={[0, 1.5, 9]} rotation-y={Math.PI} scale={[10, 2, 1]} />
      </Environment>

      <Suspense fallback={null}>
        <group
          onClick={(e) => {
            if (!placing || e.delta > 4) return;
            e.stopPropagation();
            const pt = e.point;
            onPlace?.({ view: 'exterior', position: { x: +pt.x.toFixed(2), y: +pt.y.toFixed(2), z: +pt.z.toFixed(2) } });
          }}
          onPointerOver={() => placing && (document.body.style.cursor = 'crosshair')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <ProceduralCar type={car?.bodyType} color={paint || car?.colorHex} />
        </group>
        <Floor accent={accent} />
        <ContactShadows position={[0, 0.003, 0]} opacity={0.45} scale={14} blur={2.8} far={3.2} resolution={512} />
      </Suspense>

      {!hero &&
        hotspots
          .filter((h) => h.view === 'exterior' && h.position)
          .map((h) => <Marker3D key={h.id} h={h} active={h.id === activeId} onSelect={onSelect} />)}
      {draft?.view === 'exterior' && draft.position && (
        <Marker3D h={{ id: 'draft', title: 'New hotspot', category: 'feature', severity: 'info', position: draft.position }} active />
      )}

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minDistance={3.4}
        maxDistance={11}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2.04}
        autoRotate={autoRotate && !placing}
        autoRotateSpeed={hero ? 1.1 : 0.9}
        target={[0, 0.65, 0]}
      />
      <CameraRig focus={focus} hotspots={hotspots} />
    </Canvas>
  );
}
