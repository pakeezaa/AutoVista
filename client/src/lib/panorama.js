import * as THREE from 'three';

/**
 * Draws a stylised equirectangular (2:1) car-cabin panorama on a canvas.
 * Yaw 0° = straight ahead (windshield), +yaw = right, 180° = rear seats. Pitch +90 = roof, -90 = floor.
 * It is used when a car has no uploaded 360° photo, so the demo works with zero media files and ~0 KB of downloads.
 * (Right-hand-drive layout, like Pakistani-market cars: the steering wheel is on the right.)
 */
export function makeInteriorCanvas({ accent = '#c9a36b', width = 2048 } = {}) {
  const W = width;
  const H = width / 2;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const X = (yaw) => (0.5 + yaw / 360) * W;
  const Y = (pitch) => (0.5 - pitch / 180) * H;

  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  const rr = (x, y, w, h, r) => {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };
  // draws a shape three times so features crossing the 180° seam wrap correctly
  const wrap = (fn) => [0, -W, W].forEach((dx) => fn(dx));
  const box = (y0, y1, p0, p1, fill, r = 0) =>
    wrap((dx) => {
      g.fillStyle = typeof fill === 'function' ? fill(Y(p1), Y(p0)) : fill;
      rr(X(y0) + dx, Y(p1), X(y1) - X(y0), Y(p0) - Y(p1), r);
      g.fill();
    });
  const vgrad = (stops) => (top, bottom) => {
    const gr = g.createLinearGradient(0, top, 0, bottom);
    stops.forEach(([o, col]) => gr.addColorStop(o, col));
    return gr;
  };

  // base
  g.fillStyle = '#15171c';
  g.fillRect(0, 0, W, H);
  // roof / headliner
  box(-181, 181, 40, 90, vgrad([[0, '#e4e1da'], [1, '#b8b4ab']]));
  // sunroof
  box(-26, 26, 52, 78, vgrad([[0, '#10151d'], [1, '#243042']]), 14);
  box(-26, 26, 52, 78, 'rgba(120,170,220,0.12)', 14);
  // door / pillar trim band
  box(-181, 181, -10, 44, '#23262d');
  // sky
  const sky = vgrad([[0, '#8fb8e6'], [0.65, '#d7e8f7'], [1, '#f4efe4']]);
  const windows = [
    [-41, 41, 4, 46],
    [-98, -46, 4, 44],
    [46, 98, 4, 44],
    [-150, -104, 6, 40],
    [104, 150, 6, 40],
    [158, 202, 6, 38],
  ];
  windows.forEach(([a, b, p0, p1]) => {
    box(a, b, p0, p1, sky, 22);
    // distant buildings
    wrap((dx) => {
      let x = X(a) + dx + 8;
      const end = X(b) + dx - 8;
      while (x < end) {
        const w = 14 + rnd() * 34;
        const h = (6 + rnd() * 26) * (H / 1024);
        g.fillStyle = `rgba(${70 + rnd() * 30},${85 + rnd() * 30},${105 + rnd() * 30},0.55)`;
        g.fillRect(x, Y(p0) - h - 6, Math.min(w, end - x), h);
        x += w + 2;
      }
    });
  });
  // door panels
  box(-181, 181, -60, -8, vgrad([[0, '#2a2d34'], [1, '#14161a']]));
  // accent stitching
  g.strokeStyle = accent;
  g.lineWidth = 3;
  g.setLineDash([14, 10]);
  wrap((dx) => {
    g.beginPath();
    g.moveTo(0 + dx, Y(-20));
    g.lineTo(W + dx, Y(-20));
    g.stroke();
  });
  g.setLineDash([]);
  // floor
  box(-181, 181, -90, -58, vgrad([[0, '#0f1013'], [1, '#050506']]));

  // dashboard
  box(-56, 56, -34, 1, vgrad([[0, '#1d2026'], [1, '#0b0c0f']]), 36);
  box(-56, 56, -2, 1, 'rgba(255,255,255,0.08)', 20);
  // AC vents
  [-34, -22, 24, 36].forEach((yy) => {
    box(yy - 4.5, yy + 4.5, -10, -5, '#07080a', 6);
    for (let i = 0; i < 5; i++) box(yy - 4, yy + 4, -9.6 + i * 0.9, -9.4 + i * 0.9, 'rgba(255,255,255,0.12)');
  });
  // infotainment (centre, straight ahead)
  box(-13, 13, -18, -4, '#04070c', 14);
  box(-12, 12, -17, -5, vgrad([[0, '#0f2744'], [1, '#07121f']]), 12);
  wrap((dx) => {
    g.fillStyle = accent;
    g.globalAlpha = 0.9;
    rr(X(-10) + dx, Y(-7.8), (X(10) - X(-10)) * 0.55, 8, 4);
    g.fill();
    g.globalAlpha = 0.35;
    for (let i = 0; i < 4; i++) {
      rr(X(-10) + dx + i * (X(10) - X(-10)) * 0.24, Y(-11.5), (X(10) - X(-10)) * 0.2, 22, 6);
      g.fill();
    }
    g.globalAlpha = 1;
  });
  // instrument cluster + gauges (driver = right-hand side)
  box(12, 34, -19, -7, '#04060a', 16);
  [17.5, 28.5].forEach((yy) =>
    wrap((dx) => {
      const cx = X(yy) + dx;
      const cy = Y(-13);
      const rad = (X(5) - X(0));
      g.strokeStyle = '#8fd3ff';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, cy, rad, Math.PI * 0.8, Math.PI * 2.2);
      g.stroke();
      g.strokeStyle = accent;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + rad * 0.7 * Math.cos(-0.6), cy + rad * 0.7 * Math.sin(-0.6));
      g.stroke();
    }),
  );
  // steering wheel
  wrap((dx) => {
    const cx = X(23) + dx;
    const cy = Y(-28);
    const rx = (X(15) - X(0));
    const ry = rx * 0.78;
    g.strokeStyle = '#0a0b0d';
    g.lineWidth = 22;
    g.beginPath();
    g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(cx, cy, rx + 6, ry + 6, 0, Math.PI * 1.05, Math.PI * 1.7);
    g.stroke();
    g.fillStyle = '#16181c';
    g.fillRect(cx - rx, cy - 7, rx * 2, 14);
    g.fillRect(cx - 7, cy, 14, ry);
    g.fillStyle = accent;
    g.beginPath();
    g.arc(cx, cy, 11, 0, Math.PI * 2);
    g.fill();
  });
  // gear selector / centre console hint
  box(-9, 9, -44, -26, vgrad([[0, '#1a1c21'], [1, '#0a0a0c']]), 18);

  // front seats (left & right of the camera)
  const seatCol = vgrad([[0, '#4a3b30'], [1, '#2a211b']]);
  [[-120, -68], [68, 120]].forEach(([a, b]) => {
    box(a, b, -52, 14, seatCol, 40);
    box((a + b) / 2 - 12, (a + b) / 2 + 12, 10, 28, seatCol, 22);
    box(a + 8, b - 8, -44, 8, 'rgba(255,255,255,0.04)', 30);
  });
  // rear bench
  box(132, 228, -48, 8, seatCol, 34);
  [150, 180, 210].forEach((yy) => box(yy - 10, yy + 10, 7, 24, seatCol, 20));
  wrap((dx) => {
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 4;
    [165, 195].forEach((yy) => {
      g.beginPath();
      g.moveTo(X(yy) + dx, Y(6));
      g.lineTo(X(yy) + dx, Y(-46));
      g.stroke();
    });
    g.strokeStyle = accent;
    g.lineWidth = 2;
    g.setLineDash([8, 7]);
    g.beginPath();
    g.moveTo(X(134) + dx, Y(-8));
    g.lineTo(X(226) + dx, Y(-8));
    g.stroke();
    g.setLineDash([]);
  });

  // soft light falloff
  const vig = g.createRadialGradient(W / 2, H / 2, H * 0.2, W / 2, H / 2, W * 0.6);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = vig;
  g.fillRect(0, 0, W, H);
  return c;
}

export function makeInteriorTexture(opts) {
  const tex = new THREE.CanvasTexture(makeInteriorCanvas(opts));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** yaw/pitch (degrees) -> unit direction. yaw 0 looks along -Z (Three.js default). */
export function dirFromAngles(yawDeg, pitchDeg) {
  const y = THREE.MathUtils.degToRad(yawDeg);
  const p = THREE.MathUtils.degToRad(pitchDeg);
  return new THREE.Vector3(Math.cos(p) * Math.sin(y), Math.sin(p), -Math.cos(p) * Math.cos(y));
}

export function anglesFromPoint(v) {
  const n = v.clone().normalize();
  return {
    yaw: THREE.MathUtils.radToDeg(Math.atan2(n.x, -n.z)),
    pitch: THREE.MathUtils.radToDeg(Math.asin(n.y)),
  };
}
