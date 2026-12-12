import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { makeInteriorTexture, dirFromAngles, anglesFromPoint } from '../lib/panorama.js';
import { CATEGORY_META } from '../lib/format.js';

const R = 10;

function PanoSphere({ texture, onPlace, placing, view }) {
  return (
    <mesh
      scale={[-1, 1, 1]}
      rotation={[0, -Math.PI / 2, 0]}
      onClick={(e) => {
        if (!placing || e.delta > 4) return;
        e.stopPropagation();
        const a = anglesFromPoint(e.point);
        onPlace?.({ view: 'interior', yaw: +a.yaw.toFixed(1), pitch: +a.pitch.toFixed(1) });
      }}
    >
      <sphereGeometry args={[R, 64, 40]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}

function ProceduralPano(props) {
  const tex = useMemo(() => makeInteriorTexture({ accent: props.accent, width: props.lowData ? 1024 : 2048 }), [props.accent, props.lowData]);
  useEffect(() => () => tex.dispose(), [tex]);
  return <PanoSphere texture={tex} {...props} />;
}

function UrlPano({ url, ...props }) {
  const tex = useTexture(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  return <PanoSphere texture={tex} {...props} />;
}

function Pin({ h, active, onSelect }) {
  const pos = useMemo(() => dirFromAngles(h.yaw, h.pitch).multiplyScalar(R * 0.9), [h.yaw, h.pitch]);
  const meta = CATEGORY_META[h.category] || CATEGORY_META.feature;
  return (
    <Html position={pos} center zIndexRange={[30, 0]}>
      <div className="hs-wrap">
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

/** Applies yaw/pitch/fov (kept in refs so dragging never re-renders React) to the camera. */
function Rig({ state }) {
  const { camera } = useThree();
  useFrame((_, dt) => {
    const s = state.current;
    if (s.goal) {
      const k = 1 - Math.pow(0.0015, dt);
      let dy = ((s.goal.yaw - s.yaw + 540) % 360) - 180;
      s.yaw += dy * k;
      s.pitch += (s.goal.pitch - s.pitch) * k;
      s.fov += (s.goal.fov - s.fov) * k;
      if (Math.abs(dy) < 0.3 && Math.abs(s.goal.pitch - s.pitch) < 0.3) s.goal = null;
    } else if (s.auto) {
      s.yaw += dt * 4;
    }
    camera.rotation.order = 'YXZ';
    camera.rotation.y = -THREE.MathUtils.degToRad(s.yaw);
    camera.rotation.x = THREE.MathUtils.degToRad(s.pitch);
    if (Math.abs(camera.fov - s.fov) > 0.01) {
      camera.fov = s.fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

export default function InteriorViewer({ car, hotspots = [], activeId, onSelect, focus, placing, onPlace, draft, lowData, accent = '#d9a15f' }) {
  const state = useRef({ yaw: 0, pitch: -6, fov: 75, auto: false, goal: null });
  const drag = useRef(null);
  const wrapRef = useRef(null);

  // fly to a hotspot requested by the avatar / list
  useEffect(() => {
    if (!focus?.id) return;
    const h = hotspots.find((x) => x.id === focus.id && x.view === 'interior');
    if (h) state.current.goal = { yaw: h.yaw, pitch: Math.max(-35, Math.min(35, h.pitch + 4)), fov: 55 };
  }, [focus, hotspots]);

  const onDown = (e) => {
    drag.current = { x: e.clientX, y: e.clientY };
    state.current.goal = null;
  };
  const onMove = (e) => {
    if (!drag.current) return;
    const s = state.current;
    const k = s.fov / 700;
    s.yaw -= (e.clientX - drag.current.x) * k;
    s.pitch = Math.max(-80, Math.min(80, s.pitch + (e.clientY - drag.current.y) * k));
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = () => (drag.current = null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const wheel = (e) => {
      e.preventDefault();
      const s = state.current;
      s.fov = Math.max(35, Math.min(95, s.fov + e.deltaY * 0.04));
      s.goal = null;
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const shared = { accent, lowData, onPlace, placing };
  return (
    <div
      ref={wrapRef}
      className="pano-wrap"
      style={{ touchAction: 'none', cursor: placing ? 'crosshair' : 'grab' }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerLeave={onUp}
    >
      <Canvas dpr={lowData ? 1 : [1, 1.75]} camera={{ fov: 75, near: 0.1, far: 50, position: [0, 0, 0] }} gl={{ antialias: true }}>
        <Suspense fallback={null}>
          {car?.panoramaUrl ? <UrlPano url={car.panoramaUrl} {...shared} /> : <ProceduralPano {...shared} />}
        </Suspense>
        {hotspots
          .filter((h) => h.view === 'interior' && h.yaw != null)
          .map((h) => (
            <Pin key={h.id} h={h} active={h.id === activeId} onSelect={onSelect} />
          ))}
        {draft?.view === 'interior' && draft.yaw != null && (
          <Pin h={{ id: 'draft', title: 'New hotspot', category: 'feature', severity: 'info', yaw: draft.yaw, pitch: draft.pitch }} active />
        )}
        <Rig state={state} />
      </Canvas>
      <div className="pano-hint">Drag to look around · scroll to zoom</div>
    </div>
  );
}
