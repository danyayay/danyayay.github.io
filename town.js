/* The little town that stays beside the text while you scroll: a WebGL 2 scene with no libraries, models or textures.
   Everything is generated here. Each thing you can try is a toy version of one of the papers.
   Every element with data-chapter is a stop on the way: it sets the time of day, where the camera looks and which demo runs. */
(function () {
  'use strict';
  const root = document.querySelector('.play'), cv = root && root.querySelector('canvas');
  if (!cv) return;
  const about = root.querySelector('.about-demo'), explain = id => { const t = root.querySelector('template[data-about="' + id + '"]'); if (t) about.innerHTML = t.innerHTML; };
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false, stencil: true });
  if (!gl) {                                                                       // no 3D: a still picture, and the buttons only explain
    root.classList.add('nogl');
    document.querySelectorAll('.asks [data-ask]').forEach(b => b.addEventListener('click', () => explain(b.dataset.ask)));
    return;
  }
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { sin, cos, abs, min, max, hypot, atan2, PI, exp, floor, random, sign, pow, sqrt } = Math;
  const clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, wrap = a => atan2(sin(a), cos(a)), pick = a => a[floor(random() * a.length)];
  const ease = (v, to, k, dt) => v + (to - v) * (1 - exp(-k * dt));

  /* ---------- matrices (column major) ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const S = (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
  const RX = a => [1, 0, 0, 0, 0, cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1];
  const RY = a => [cos(a), 0, -sin(a), 0, 0, 1, 0, 0, sin(a), 0, cos(a), 0, 0, 0, 0, 1];
  const RZ = a => [cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const chain = (...m) => m.reduce(mul);

  /* ---------- shapes ---------- */
  const verts = [], idx = []; let X = null;
  const rgb = {}, hex = h => rgb[h] || (rgb[h] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255));
  const next = () => verts.length / 10;
  function vert(x, y, z, a, b, c, col, k) {
    if (X) { const m = X; verts.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[0] * a + m[4] * b + m[8] * c, m[1] * a + m[5] * b + m[9] * c, m[2] * a + m[6] * b + m[10] * c); }
    else verts.push(x, y, z, a, b, c);
    verts.push(col[0], col[1], col[2], k || 0);
  }
  const at = (m, f) => { const old = X; X = old ? mul(old, m) : m; f(); X = old; };
  const part = f => { const s = idx.length; f(); return { s: s, n: idx.length - s }; };
  // Box with bevelled edges. (x, z) is the centre and y the bottom.
  function box(x, y, z, w, h, d, color, b = 0.025, k = 0) {
    const c = hex(color), e = next(); b = min(b, w / 2, h / 2, d / 2);
    for (let a = 0; a < 3; a++) for (let i = 0; i < 8; i++) {
      const p = i & 1 ? 1 : -1, q = i & 2 ? 1 : -1, r = i & 4 ? 1 : -1;
      vert(x + p * (w / 2 - (a === 0 ? 0 : b)), y + h / 2 + q * (h / 2 - (a === 1 ? 0 : b)), z + r * (d / 2 - (a === 2 ? 0 : b)), a === 0 ? p : 0, a === 1 ? q : 0, a === 2 ? r : 0, c, k);
    }
    const id = (a, i) => e + a * 8 + i, quad = (p, q, r, s) => idx.push(p, q, r, p, r, s);
    for (let a = 0; a < 3; a++) {
      const A = 1 << a, B = (a + 1) % 3, u = 1 << B, v = 1 << (a + 2) % 3;
      for (const s of [0, A]) { quad(id(a, s), id(a, s + u), id(a, s + u + v), id(a, s + v)); for (const t of [0, u]) quad(id(a, s + t), id(a, s + t + v), id(B, s + t + v), id(B, s + t)); }
    }
    for (let i = 0; i < 8; i++) idx.push(id(0, i), id(1, i), id(2, i));
  }
  // Rounded blob: e = 1 is an ellipsoid, smaller e is boxier.
  const sp = (v, e) => sign(v) * pow(abs(v), e);
  function blob(x, y, z, rx, ry, rz, color, e = 1, k = 0, U = 18, V = 12) {
    const c = hex(color), s = next();
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const p = -PI / 2 + PI * j / V, q = 2 * PI * i / U, cp = max(0, cos(p)), sq = sin(p);
      const nx = sp(cp, 2 - e) * sp(cos(q), 2 - e) / rx, ny = sp(sq, 2 - e) / ry, nz = sp(cp, 2 - e) * sp(sin(q), 2 - e) / rz, l = hypot(nx, ny, nz) || 1;
      vert(x + rx * sp(cp, e) * sp(cos(q), e), y + ry * sp(sq, e), z + rz * sp(cp, e) * sp(sin(q), e), nx / l, ny / l, nz / l, c, k);
      if (j < V && i < U) { const a = s + j * (U + 1) + i; idx.push(a, a + 1, a + U + 2, a, a + U + 2, a + U + 1); }
    }
  }
  // A sheet wrapped around a blob, for hair, hats and coats, so that their edges are clean lines. f(u, v) gives the angle from the front, the angle up and how far out.
  function sheet(x, y, z, rx, ry, rz, color, e, U, V, f) {
    const c = hex(color), s = next();
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const [a, p, k] = f(i / U, j / V), cp = max(0, cos(p)), sq = sin(p), cq = -sin(a), dq = cos(a), nx = sp(cp, 2 - e) * sp(cq, 2 - e) / rx, ny = sp(sq, 2 - e) / ry, nz = sp(cp, 2 - e) * sp(dq, 2 - e) / rz, l = hypot(nx, ny, nz) || 1;
      vert(x + k * rx * sp(cp, e) * sp(cq, e), y + k * ry * sp(sq, e), z + k * rz * sp(cp, e) * sp(dq, e), nx / l, ny / l, nz / l, c, 1); if (j < V && i < U) { const b = s + j * (U + 1) + i; idx.push(b, b + 1, b + U + 2, b, b + U + 2, b + U + 1); }
    }
  }
  // Any surface given as f(u, v) → [x, y, z]; the normals are measured from it. col is a colour or a function of (u, v), and out = -1 turns the surface inside out.
  function surf(U, V, f, col, k = 1, out = 1) {
    const s = next(), h = 1e-3;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const u = i / U, v = j / V, a = f(u + h, v), b = f(u - h, v), c = f(u, v + h), d = f(u, v - h), p = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], q = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], l = (hypot(...n) || 1) * out;
      vert(...f(u, v), n[0] / l, n[1] / l, n[2] / l, typeof col === 'string' ? hex(col) : col(u, v), k); if (j < V && i < U) { const e = s + j * (U + 1) + i; idx.push(e, e + 1, e + U + 2, e, e + U + 2, e + U + 1); }
    }
  }
  // Four corners in a plane, facing away from the point `from`.
  function wall(p, color, from, k = 0) {
    const a = [0, 1, 2].map(i => p[1][i] - p[0][i]), b = [0, 1, 2].map(i => p[3][i] - p[0][i]), n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = hypot(...n) * (n[0] * (p[0][0] - from[0]) + n[1] * (p[0][1] - from[1]) + n[2] * (p[0][2] - from[2]) < 0 ? -1 : 1), s = next();
    for (const q of p) vert(...q, n[0] / l, n[1] / l, n[2] / l, hex(color), k); idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  const front = (y0, rx, ry, rz, e) => (x, y) => rz * pow(max(0, 1 - pow(abs(x / rx), 2 / e) - pow(abs((y - y0) / ry), 2 / e)), e / 2);      // how far forward the surface of a blob is
  // Upright cylinder or cone.
  function rod(x, y, z, r0, r1, h, color, k = 0, n = 16, open = false) {
    const c = hex(color), s = next(), l = hypot(h, r0 - r1) || 1;
    for (let i = 0; i <= n; i++) { const a = 2 * PI * i / n, p = cos(a), q = sin(a); vert(x + p * r0, y, z + q * r0, p * h / l, (r0 - r1) / l, q * h / l, c, k); vert(x + p * r1, y + h, z + q * r1, p * h / l, (r0 - r1) / l, q * h / l, c, k); if (i < n) { const b = s + i * 2; idx.push(b, b + 1, b + 3, b, b + 3, b + 2); } }
    if (open) return;
    for (const [yy, r, ny] of [[y, r0, -1], [y + h, r1, 1]]) { const o = next(); vert(x, yy, z, 0, ny, 0, c, k); for (let i = 0; i <= n; i++) { const a = 2 * PI * i / n; vert(x + cos(a) * r, yy, z + sin(a) * r, 0, ny, 0, c, k); if (i < n) idx.push(o, o + i + 1, o + i + 2); } }
  }
  function tile(x0, z0, x1, z1, color, y = 0) { const c = hex(color), s = next(); vert(x0, y, z0, 0, 1, 0, c); vert(x1, y, z0, 0, 1, 0, c); vert(x1, y, z1, 0, 1, 0, c); vert(x0, y, z1, 0, 1, 0, c); idx.push(s, s + 1, s + 2, s, s + 2, s + 3); }

  // Round bar from p to q, and a wheel standing in the x-y plane.
  function tube(p, q, r, color, k = 0, n = 8) {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...d), y = d.map(v => v / l), a = abs(y[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let x = [a[1] * y[2] - a[2] * y[1], a[2] * y[0] - a[0] * y[2], a[0] * y[1] - a[1] * y[0]]; const m = hypot(...x); x = x.map(v => v / m);
    const z = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    at([...x, 0, ...y, 0, ...z, 0, ...p, 1], () => rod(0, 0, 0, r, r, l, color, k, n));
  }
  function wheel(x, y, z, R, r, color, k = 0) {
    const c = hex(color), U = 22, V = 8, s = next();
    for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const a = i / U * 2 * PI, b = j / V * 2 * PI, q = R + r * cos(b); vert(x + cos(a) * q, y + sin(a) * q, z + r * sin(b), cos(a) * cos(b), sin(a) * cos(b), sin(b), c, k); if (i < U && j < V) { const e = s + i * (V + 1) + j; idx.push(e, e + 1, e + V + 2, e, e + V + 2, e + V + 1); } }
  }
  // Pitched roof with the gable facing the square.
  function gable(x, y, z, w, h, d, roof, wallColor) {
    const c = hex(roof), g = hex(wallColor), l = hypot(h, w / 2), o = 0.06;
    for (const s of [-1, 1]) { const a = next(), nx = s * h / l, ny = w / 2 / l; for (const [px, py, pz] of [[x + s * (w / 2 + o), y - o * h / (w / 2), z + d / 2 + o], [x, y + h, z + d / 2 + o], [x, y + h, z - d / 2], [x + s * (w / 2 + o), y - o * h / (w / 2), z - d / 2]]) vert(px, py + 0.02, pz, nx, ny, 0, c); idx.push(a, a + 1, a + 2, a, a + 2, a + 3); }
    const b = next(); vert(x - w / 2, y, z + d / 2, 0, 0, 1, g); vert(x + w / 2, y, z + d / 2, 0, 0, 1, g); vert(x, y + h, z + d / 2, 0, 0, 1, g); idx.push(b, b + 1, b + 2);
  }

  /* ---------- the town ---------- */
  const LAMPS = [[6.0, 6.95], [9.4, 6.95], [6.08, 1.96], [9.06, 1.96]], LILIES = [[10.6, 1.02], [13.55, 1.93], [12.95, 0.73]], TW = 15, TD = 10.4, LANE = 4.9, HALF = 0.62, Q = 0.1, GW = 150, GH = 104, N = GW * GH;
  const solid = new Uint8Array(N), blocks = [];                                    // blocks: round obstacles people walk around
  const stamp = (x, z, r) => { for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) if (hypot((i + 0.5) * Q - x, (j + 0.5) * Q - z) < r) solid[j * GW + i] = 1; };
  const stampBox = (x0, z0, x1, z1) => { for (let j = floor(z0 / Q); j < min(GH, z1 / Q); j++) for (let i = max(0, floor(x0 / Q)); i < min(GW, x1 / Q); i++) solid[j * GW + i] = 1; };
  const block = (x, z, r, head = r, shade = r) => { blocks.push([x, z, r, head]); stamp(x, z, shade * 0.7); };       // head: how far a cyclist stays away, whose head is higher up

  function cherry(x, z, s = 1, tones = ['#ffb7d2', '#ffa3c4', '#ffcadd']) {
    block(x, z, 0.36 * s, 0.56 * s, 0.2 * s); rod(x, 0, z, 0.075 * s, 0.045 * s, 0.95 * s, '#7a5240', 0, 10);
    [[0, 1.25, 0, 0.42], [0.3, 1.1, 0.08, 0.28], [-0.28, 1.12, 0.1, 0.3], [0.05, 1.1, 0.3, 0.27], [-0.02, 1.15, -0.28, 0.28], [0.12, 1.52, 0.02, 0.27]].forEach(([a, b, c, r], i) => blob(x + a * s, b * s, z + c * s, r * s, r * 0.86 * s, r * s, tones[i % 3], 1, 0, 16, 12));
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = (0.25 + (i % 4) * 0.16) * s; rod(x + cos(a) * r, 0.004, z + sin(a) * r, 0.028, 0.028, 0.004, tones[i % 3], 0, 6); }
  }
  function house(x, w, h, wallColor, roof, door) {
    const z = 0.95, f = z + 0.72; box(x, 0, z, w - 0.03, h, 1.44, wallColor, 0.01); gable(x, h, z, w - 0.03, w * 0.52, 1.44, roof, wallColor); stampBox(x - w / 2, 0, x + w / 2, f);
    const cols = w > 1.45 ? 3 : 2, rows = h > 1.9 ? 3 : 2, step = (w - 0.2) / cols;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const wx = x - (cols - 1) * step / 2 + c * step, wy = 0.3 + r * 0.6; if (r === 0 && c === cols - 1) { box(wx, 0, f, 0.28, 0.5, 0.04, door, 0.015); rod(wx + 0.09, 0.24, f + 0.02, 0.014, 0.014, 0.03, '#f7d774', 0, 6); continue; } box(wx, wy, f, 0.27, 0.36, 0.035, '#ffffff', 0.01); box(wx, wy + 0.03, f + 0.012, 0.21, 0.3, 0.03, '#6fa9c9', 0.004, 0.32 + random() * 0.4); box(wx, wy + 0.17, f + 0.02, 0.21, 0.018, 0.03, '#ffffff', 0.002); }
    box(x, h + w * 0.13, f, 0.2, 0.2, 0.03, '#ffffff', 0.01); box(x, h + w * 0.13 + 0.025, f + 0.01, 0.15, 0.15, 0.03, '#6fa9c9', 0.004, 0.32 + random() * 0.4);
    box(x + w * 0.27, h + w * 0.16, z - 0.3, 0.14, 0.42, 0.14, '#b5654a', 0.01);
  }
  const spokes = (s, k) => { wheel(s, 0.19, 0, 0.17, 0.016, '#2a2f36', k); for (let i = 0; i < 3; i++) { const a = i * PI / 3; tube([s - cos(a) * 0.16, 0.19 - sin(a) * 0.16, 0], [s + cos(a) * 0.16, 0.19 + sin(a) * 0.16, 0], 0.004, '#aab2b8', k, 4); } };
  const crank = k => { at(RY(PI / 2), () => wheel(0, 0, 0, 0.032, 0.006, '#474f59', k)); for (const s of [-1, 1]) { tube([s * 0.022, 0, 0], [s * 0.026, s * 0.038, 0], 0.007, '#aab2b8', k, 5); box(s * 0.05, s * 0.038 - 0.006, 0, 0.045, 0.012, 0.05, '#2a2f36', 0.004, k); } };      // points along +z, like its rider
  function bike(x, z, yaw, color, k = 0) {                                         // points along +z when yaw is 0
    at(chain(T(x, 0, z), RY(yaw - PI / 2)), () => {
      if (!k) for (const s of [-0.27, 0.27]) spokes(s, k);
      tube([-0.27, 0.19, 0], [-0.03, 0.21, 0], 0.012, color, k); tube([-0.03, 0.21, 0], [-0.1, 0.42, 0], 0.013, color, k); tube([-0.03, 0.21, 0], [0.2, 0.41, 0], 0.013, color, k); tube([-0.09, 0.385, 0], [0.2, 0.43, 0], 0.013, color, k); tube([-0.27, 0.19, 0], [-0.09, 0.37, 0], 0.01, color, k); tube([0.27, 0.19, 0], [0.18, 0.5, 0], 0.013, color, k); tube([0.18, 0.5, 0], [0.155, 0.545, 0], 0.01, '#aab2b8', k, 6);
      blob(-0.12, 0.435, 0, 0.085, 0.022, 0.045, '#5a3b2c', 0.8, k, 12, 8); tube([0.155, 0.545, -0.06], [0.155, 0.545, 0.06], 0.009, '#aab2b8', k, 6); for (const s of [-1, 1]) { tube([0.155, 0.545, s * 0.055], [0.125, 0.55, s * 0.1], 0.009, '#aab2b8', k, 6); tube([0.13, 0.55, s * 0.095], [0.1, 0.55, s * 0.15], 0.014, '#2a2f36', k, 8); }
      box(0.3, 0.385, 0, 0.13, 0.11, 0.17, '#d8a05e', 0.015, k); if (!k) at(chain(T(-0.03, 0.21, 0), RY(PI / 2), RX(0.9)), () => crank(0));
    });
  }
  // The library: a toy version of the Black Diamond, the Royal Danish Library on Copenhagen's waterfront. Two blocks of black granite that lean forward and to the left,
  // with a tall glass atrium between them. LIB gives the edges at every height. The atrium is open below, so that she can walk in and read.
  const LIB = { h: 2.42, back: 0.24, left: y => 6.3 - 0.07 * y, a: y => 7.12 - 0.12 * y, b: y => 8.12 + 0.05 * y, right: y => 9.04 - 0.015 * y, z: y => 1.66 + 0.11 * y, seat: [7.6, 1.0], door: 1.3 };
  const COVERS = ['#dc2626', '#f3c14b', '#1d4ed8', '#19a19a', '#f4a3a0', '#fffaf0', '#58a868', '#e07b39'];
  function library() {
    const { h, back, z } = LIB, y0 = 0.2;
    for (const [l, r, inner] of [[LIB.left, LIB.a, 1], [LIB.b, LIB.right, -1]]) {
      const mid = [(l(1) + r(1)) / 2, 1.2, 0.95], P = (x, y, f) => [x(y), y, f ? z(y) : back], side = x => [P(x, y0, 1), P(x, h, 1), P(x, h, 0), P(x, y0, 0)];
      wall([P(l, y0, 1), P(r, y0, 1), P(r, h, 1), P(l, h, 1)], '#3b404b', mid); wall(side(l), '#16181e', mid); wall(side(r), '#16181e', mid); wall([P(l, h, 1), P(r, h, 1), P(r, h, 0), P(l, h, 0)], '#2b2e37', mid); wall([P(l, y0, 1), P(r, y0, 1), P(r, y0, 0), P(l, y0, 0)], '#16181e', mid);
      wall(side(inner > 0 ? r : l).map(([x, y, q]) => [x + inner * 0.006, y, q - 0.01]), '#f6efe2', mid);                               // the walls of the atrium are white
      for (let j = 0; j < 9; j++) for (let i = 0; i < 4; i++) {                                                                          // polished stones, and narrow windows that light up in the evening
        const ya = mix(y0, h, j / 9) + 0.006, yb = mix(y0, h, (j + 1) / 9) - 0.006, at1 = (y, q) => mix(l(y), r(y), q / 4), n = (i * 7 + j * 5 + (inner > 0 ? 0 : 3)) % 9, c = ['#14161c', '#1a1d25', '#101218', '#171a21', '#1d212a'][(i * 3 + j * 7) % 5];
        wall([[at1(ya, i) + 0.006, ya, z(ya) + 0.004], [at1(ya, i + 1) - 0.006, ya, z(ya) + 0.004], [at1(yb, i + 1) - 0.006, yb, z(yb) + 0.004], [at1(yb, i) + 0.006, yb, z(yb) + 0.004]], c, mid);
        if (n === 4 || n === 8) { const m = (ya + yb) / 2; wall([[at1(m, i) + 0.03, m - 0.02, z(m) + 0.007], [at1(m, i + 1) - 0.03, m - 0.02, z(m) + 0.007], [at1(m, i + 1) - 0.03, m + 0.02, z(m) + 0.011], [at1(m, i) + 0.03, m + 0.02, z(m) + 0.011]], '#7f9fb4', mid, 0.32 + (i + j) % 4 * 0.08); }
      }
      box((l(0) + r(0)) / 2, 0, (back + 1.6) / 2, r(0) - l(0) - 0.08, y0, 1.6 - back, '#8fbdd2', 0.004, 0.34); for (let i = 1; i < 6; i++) box(mix(l(0), r(0), i / 6), 0, 1.6, 0.012, y0, 0.012, '#dfe6ea', 0.002);
      stampBox(l(0), 0, r(0), 1.66);
      for (const [y, d] of [[1.02, 0.1], [1.66, 0.13]]) {                                                                                // balconies with a wavy white edge and a wooden floor
        const x0 = (inner > 0 ? r : l)(y), edge1 = u => x0 + inner * (d + 0.05 * sin(u * 5.5 + (inner > 0 ? 0.4 : 2.2))), zz = u => mix(0.52, 1.6, u); surf(18, 1, (u, v) => [edge1(u), y - 0.05 + v * 0.17, zz(u)], '#fffdf6', 0, inner > 0 ? 1 : -1); surf(18, 1, (u, v) => [mix(x0, edge1(u), v), y, zz(u)], '#e3b878', 0, inner > 0 ? -1 : 1); surf(18, 1, (u, v) => [mix(x0, edge1(u), v), y + 0.12, zz(u)], (u, v) => hex(v > 0.9 ? '#ffffff' : '#e3b878'), 0, inner > 0 ? -1 : 1);
      }
    }
    // the atrium: a wall of books, a red armchair, a small table with a lamp
    const a = LIB.a(0), b = LIB.b(0), c = [7.6, 1, 3]; stampBox(a, 0, b, 0.44); tile(a - 0.02, 0.2, b + 0.02, 1.72, '#e8c48c', 0.006); tile(a + 0.04, 0.72, b - 0.04, 1.42, '#c9402f', 0.01); tile(a + 0.08, 0.76, b - 0.08, 1.38, '#e6694f', 0.012); wall([[LIB.a(0), 0, 0.42], [LIB.b(0), 0, 0.42], [LIB.b(h), h, 0.42], [LIB.a(h), h, 0.42]], '#f6efe2', c.map((v, i) => i === 2 ? -3 : v));
    for (let r = 0; r < 7; r++) {
      const y = 0.03 + r * 0.31, x0 = LIB.a(y) + 0.05, x1 = LIB.b(y) - 0.05; box((x0 + x1) / 2, y, 0.49, x1 - x0, 0.025, 0.14, '#b98352', 0.004); let x = x0 + 0.03, i = r * 5; while (x < x1 - 0.06) { const w = 0.036 + (i * 7 % 5) * 0.006, t = 0.17 + (i * 11 % 6) * 0.014; if ((i * 13 + r) % 11 !== 3) box(x + w / 2, y + 0.025, 0.495, w, t, 0.11, COVERS[(i * 5 + r * 3) % 8], 0.004); x += w + 0.004; i++; }
    }
    for (const s of [LIB.a, LIB.b]) tube([s(0) + (s === LIB.a ? 0.035 : -0.035), 0, 0.53], [s(2.2) + (s === LIB.a ? 0.035 : -0.035), 2.2, 0.53], 0.018, '#b98352', 0, 6);
    const [sx, sz] = LIB.seat; rod(sx, 0.01, sz, 0.15, 0.13, 0.02, '#aab2b8', 0, 18); rod(sx, 0.02, sz, 0.02, 0.02, 0.1, '#aab2b8', 0, 8); blob(sx, 0.135, sz + 0.02, 0.19, 0.055, 0.18, '#d8303a', 0.9, 0, 20, 10);
    surf(30, 12, (u, v) => { const q = (u - 0.5) * 4.3, w = 0.21 + 0.035 * sin(v * PI), up = 0.5 - 0.2 * pow(abs(u - 0.5) * 2, 2.4); return [sx + sin(q) * w, 0.09 + v * up, sz - cos(q) * w * 0.95 + 0.01 - v * 0.03]; }, '#c1202b', 0, 1); surf(30, 12, (u, v) => { const q = (u - 0.5) * 4.3, w = 0.185 + 0.035 * sin(v * PI), up = 0.5 - 0.2 * pow(abs(u - 0.5) * 2, 2.4); return [sx + sin(q) * w, 0.09 + v * up, sz - cos(q) * w * 0.95 + 0.01 - v * 0.03]; }, '#e0434c', 0, -1); for (let i = 0; i < 24; i++) { const g = u => { const q = (u - 0.5) * 4.3; return [sx + sin(q) * 0.1975, 0.09 + 0.5 - 0.2 * pow(abs(u - 0.5) * 2, 2.4), sz - cos(q) * 0.1876 - 0.02]; }; tube(g(i / 24), g((i + 1) / 24), 0.0145, '#c1202b', 0, 6); }
    const tx = 7.96, tz = 0.98; rod(tx, 0.01, tz, 0.07, 0.05, 0.015, '#3a434c', 0, 12); rod(tx, 0.02, tz, 0.012, 0.012, 0.25, '#3a434c', 0, 6); rod(tx, 0.27, tz, 0.105, 0.105, 0.018, '#fffaf0', 0, 20); rod(tx, 0.285, tz, 0.035, 0.035, 0.012, '#d8a05e', 0, 12); rod(tx, 0.29, tz, 0.008, 0.008, 0.2, '#d8a05e', 0, 6); rod(tx, 0.44, tz, 0.085, 0.03, 0.07, '#fff3c4', 0.33, 16); rod(tx, 0.5, tz, 0.05, 0.015, 0.035, '#ffe9a8', 0.33, 14);
    [[0.15, 0.2], [-0.2, 0.18], [0.35, 0.16], [0, 0.14]].forEach(([q, w], i) => at(chain(T(7.27, 0.012 + i * 0.036, 1.02), RY(q)), () => box(0, 0, 0, w, 0.034, w * 0.75, COVERS[[2, 1, 0, 3][i]], 0.005)));
    // the glass front: a grid of thin bars from above the entrance to the roof
    const G = (q, y) => [mix(LIB.a(y), LIB.b(y), q), y, z(y)]; for (let i = 0; i <= 5; i++) tube(G(i / 5, i % 5 ? LIB.door : 0), G(i / 5, h), 0.009, '#d5dde2', 0, 5); for (let j = 0; j <= 4; j++) { const y = mix(LIB.door, h, j / 4); tube(G(0, y), G(1, y), j ? 0.008 : 0.016, '#d5dde2', 0, 5); }
    for (let i = 0; i < 5; i++) { const q = mix(back + 0.25, z(h), i / 5); tube([LIB.a(h), h, q], [LIB.b(h), h, q], 0.011, '#aab2b8', 0, 5); }
  }
  const town = part(() => {
    box(TW / 2, -0.42, TD / 2, TW, 0.41, TD, '#c9a27e', 0.02); tile(0, 0, TW, TD, '#a8d08d', -0.006);
    // the shared square: people, cyclists and shuttles all use the same paving
    for (let j = 0; j < 11; j++) for (let i = 0; i < 30; i++) { const z = 1.8 + j * 0.5; tile(i * 0.5, z, i * 0.5 + 0.5, z + 0.5, abs(z + 0.25 - LANE) < 0.6 ? ((i + j) % 2 ? '#fbeedd' : '#f7e6d1') : ((i + j) % 2 ? '#f0cdb0' : '#ebc3a4'), 0); }
    for (const z of [LANE - 0.66, LANE + 0.66]) tile(0, z - 0.03, TW, z + 0.03, '#e0ab86', 0.004);
    for (const [x, d] of [[2.1, 1], [7.4, 1], [12.4, 1], [2.7, -1], [8.0, -1], [13.0, -1]]) at(chain(T(x, 0.004, LANE + d * 0.3), RY(d > 0 ? 0 : PI), RX(-PI / 2), S(0.8, 0.8, 0.01)), () => { const c = '#d79f78', L = (p, q) => tube([...p, 0], [...q, 0], 0.013, c, 0, 5); for (const s of [-0.14, 0.14]) wheel(s, -0.05, 0, 0.085, 0.013, c); L([-0.14, -0.05], [-0.05, 0.08]); L([-0.05, 0.08], [0.09, 0.08]); L([0.09, 0.08], [0, -0.05]); L([0, -0.05], [-0.14, -0.05]); L([0, -0.05], [-0.07, 0.11]); L([0.14, -0.05], [0.07, 0.13]); });      // a bicycle painted on the lane, for each direction
    // motorway
    tile(0, 7.7, TW, TD, '#7c8590', 0.002); for (const z of [7.82, 10.24]) tile(0, z - 0.02, TW, z + 0.02, '#ffffff', 0.006); box(TW / 2, 0, 9.05, TW, 0.13, 0.09, '#dfe3e6', 0.02);
    for (let i = 0; i < 25; i++) for (const z of [8.46, 9.64]) tile(i * 0.6 + 0.15, z - 0.018, i * 0.6 + 0.45, z + 0.018, '#ffffff', 0.006);
    for (let i = 0; i < 24; i++) blob(0.32 + i * 0.625, 0.15, 7.5, 0.33, 0.17, 0.13, i % 2 ? '#6fb26a' : '#64a660', 0.7, 0, 10, 8);
    // harbour houses
    house(0.85, 1.5, 1.75, '#f3c14b', '#c2573f', '#3a6ea5'); house(2.32, 1.42, 2.15, '#e0604c', '#7c5a4b', '#fff3da'); house(3.85, 1.62, 1.6, '#8cc4de', '#c2573f', '#ffffff'); house(5.35, 1.36, 2.2, '#fbe9cf', '#8a6552', '#dc2626'); library();
    // duck pond
    tile(9.2, 0, TW, 3.05, '#a8d08d', 0.004); at(chain(T(12.1, 0, 1.5), S(1.95, 1, 1.05)), () => { rod(0, 0, 0, 1.08, 1.08, 0.03, '#f7e6d1', 0, 40); rod(0, 0.01, 0, 1, 1, 0.032, '#7ccbe8', 0, 40); });
    for (const [x, z] of LILIES) { rod(x, 0.042, z, 0.14, 0.14, 0.008, '#64a660', 0, 18); blob(x + 0.03, 0.065, z, 0.04, 0.03, 0.04, '#ff8fb5', 1, 0, 8, 6); }
    cherry(9.75, 0.75, 1.15); cherry(14.4, 0.8, 1.2); cherry(14.45, 2.75, 1);
    // the edges of the square
    cherry(1.0, 6.75, 1.05); cherry(4.1, 6.95, 0.9); cherry(12.2, 6.85, 1.05); cherry(14.4, 6.6, 0.9); cherry(0.7, 3.1, 0.85);
    for (const [x, z, c] of [[2.3, 2.6, '#dc2626'], [3.8, 2.68, '#f3c14b']]) { block(x, z, 0.46, 0.6, 0.42); rod(x, 0, z, 0.02, 0.02, 1.1, '#ffffff', 0, 8); rod(x, 0.97, z, 0.52, 0.03, 0.2, c, 0, 8); rod(x, 0.3, z, 0.2, 0.2, 0.025, '#ffffff', 0, 16); for (const a of [0.6, 2.6, 4.7]) { rod(x + cos(a) * 0.36, 0, z + sin(a) * 0.36, 0.09, 0.09, 0.2, '#d8a05e', 0, 10); } }
    for (const [x, z] of LAMPS) { block(x, z, 0.09); rod(x, 0, z, 0.05, 0.03, 0.06, '#3a434c', 0, 8); rod(x, 0, z, 0.018, 0.018, 1.25, '#3a434c', 0, 8); blob(x, 1.3, z, 0.085, 0.1, 0.085, '#fff3c4', 1, 0.3, 12, 8); }
    for (const x of [2.55, 10.75]) { block(x - 0.26, 6.95, 0.24, 0.24, 0.2); block(x + 0.26, 6.95, 0.24, 0.24, 0.2); box(x, 0.17, 6.95, 0.85, 0.04, 0.26, '#c98a57', 0.01); box(x, 0.3, 7.08, 0.85, 0.14, 0.03, '#c98a57', 0.01); for (const s of [-0.34, 0.34]) box(x + s, 0, 6.97, 0.04, 0.32, 0.22, '#3a434c', 0.01); }
    bike(8.32, 2.28, 0.1, '#dc2626'); bike(8.62, 2.28, 0.1, '#3a6ea5'); bike(8.92, 2.28, 0.1, '#58a868'); block(8.42, 2.32, 0.42, 0.42, 0.4); block(8.84, 2.32, 0.42, 0.42, 0.4);
  });
  const beyond = part(() => tile(-60, -60, 75, 75, '#c3dfae', -0.05));              // only for the first-person view

  /* ---------- everybody who moves ---------- */
  const INK = '#23262d';
  // a small curved line on the face: a smile when bend is positive, a closed happy eye when it is negative
  const face = front(0.17, 0.165, 0.16, 0.155, 0.9), shirt = front(0.385, 0.148, 0.185, 0.1, 0.72);
  const arc = (x, y, w, bend, r, c) => { const p = i => { const a = x + w * i / 4, b = y + bend * i * i / 16; return [a, b, face(a, b)]; }; for (let i = -4; i < 4; i++) tube(p(i), p(i + 1), r, c, 1, 6); };
  const seam = (x0, y0, x1, y1, r, c) => { const p = i => { const a = mix(x0, x1, i / 6), b = mix(y0, y1, i / 6); return [a, b, shirt(a, b) + r * 0.4]; }; for (let i = 0; i < 6; i++) tube(p(i), p(i + 1), r, c, 1, 6); };
  // Hair or a hat: from the top of the head down to a line that runs from the forehead (first angle) to the neck (second).
  const line = (brow, neck, from = 0.8, to = 1.7) => a => { const t = clamp((a - from) / (to - from), 0, 1); return mix(brow, neck, t * t * (3 - 2 * t)); };
  const hood = (y, z, rx, ry, rz, color, low, lip = 0.84) => sheet(0, y, z, rx, ry, rz, color, 0.9, 40, 12, (u, v) => { const a = (u - 0.5) * 2 * PI, l = low(abs(a)); return v > 0.99 ? [a, l, lip] : [a, mix(PI / 2, l, v * 12 / 11), 1]; });
  // Danya's hair: parted in the middle, off the forehead, and in soft waves down past the shoulders, a little browner towards the ends. u goes around the head from one side of the face to the other, v from the parting to the ends.
  const smooth = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function mane(u, v) {
    const w = clamp((v - 0.5) / 0.5, 0, 1.01), curl = w * 11.5 + 0.8, open = v < 0.27 ? 0 : v < 0.5 ? 0.8 * pow((v - 0.27) / 0.23, 0.62) : mix(0.8, 0.5, smooth(0.2, 0.95, w)), rim = min(u, 1 - u), a0 = mix(open, 2 * PI - open, u), a = a0 + 0.06 * (1 - w) * smooth(0.6, 0, rim * 4) + (a0 < PI ? -1 : 1) * 0.17 * smooth(0, 0.45, w) * sin(curl) * (1 - 0.6 * smooth(0, 0.3, rim));
    const edge1 = v < 0.27 ? 1 - 0.05 * (1 - smooth(0, 0.03, rim)) : 1 - 0.2 * (1 - smooth(0, 0.035, rim)), t = min(v / 0.5, 1) * PI / 2, r = pow(max(0, sin(t)), 0.92) * edge1 * (1 - 0.3 * smooth(0.93, 1, v)) * (1 + 0.012 * sin(a0 * 15 + 2 * sin(w * 5)) * smooth(0.12, 0.5, v)) + (v > 0.5 ? 0.12 * smooth(0, 0.5, w) * sin(curl + 0.8 + 0.7 * sin(a0 * 3)) : 0);
    return [sin(a) * r * (0.189 + 0.036 * smooth(0, 0.7, w)), 0.17 + 0.19 * pow(max(0, cos(t)), 0.92) - 0.365 * w - 0.016 * w * sin(a0 * 5 + 1), cos(a) * r * (cos(a) > 0 ? 0.178 : 0.184 - 0.014 * w)];
  }
  const DARK = [0.125, 0.092, 0.092], BROWN = [0.36, 0.225, 0.165], maneColor = (u, v) => { const w = clamp((v - 0.5) / 0.5, 0, 1), t = clamp(smooth(0.3, 1.1, w) * 0.85 + 0.09 * sin(u * 70 + 5 * w) * smooth(0.1, 0.5, v), 0, 1); return DARK.map((c, i) => mix(c, BROWN[i], t)); };
  function person(o) {
    const skin = o.skin || '#f7cfae', hair = o.hair || '#2b211e', top = o.top, legs = o.legs || '#3b4a63';
    return {
      body: part(() => {
        if (o.coat) { blob(0, 0.385, 0, 0.148, 0.185, 0.1, top, 0.72, 1, 24, 14); sheet(0, 0.372, -0.004, 0.162, 0.2, 0.114, o.coat, 0.7, 34, 14, (u, v) => { const n = clamp((u * 34 - 1) / 32, 0, 1), up = mix(1.15, -1.35, min(1, v * 14 / 13)), gap = mix(0.5, 0.13, min(1, v * 1.5)); return [gap + n * (2 * PI - 2 * gap), up, u < 0.01 || u > 0.99 || v > 0.99 ? 0.86 : 1]; }); } else blob(0, 0.42, 0, 0.135, 0.17, 0.1, top, 0.75, 1, 20, 14);
        if (o.collar) for (const s of [-1, 1]) { seam(s * 0.06, 0.535, 0, 0.435, 0.0105, '#27324f'); seam(s * 0.043, 0.54, 0, 0.462, 0.0065, '#f3c14b'); }
        if (o.pack) blob(0, 0.44, -0.12, 0.1, 0.13, 0.06, o.pack, 0.7, 1, 12, 8); if (o.skirt) rod(0, 0.2, 0, 0.17, 0.12, 0.14, o.skirt, 1, 16);
      }),
      head: part(() => {
        blob(0, 0.17, 0, 0.165, 0.16, 0.155, skin, 0.9, 1, 28, 20); for (const s of [-1, 1]) at(chain(T(s * 0.098, 0.12, face(0.098, 0.12) - 0.003), RY(s * 0.62)), () => blob(0, 0, 0, 0.025, 0.015, 0.008, o.blush || '#f29c94', 1, 1, 12, 8));
        arc(0, 0.086, 0.036, 0.018, 0.0062, '#a8473c'); if (o.style !== 'long' && o.style !== 'waves') for (const s of [-1, 1]) blob(s * 0.166, 0.15, -0.005, 0.018, 0.032, 0.024, skin, 1, 1, 10, 8);
        if (o.glasses) { for (const s of [-1, 1]) { at(chain(T(s * 0.06, 0.171, 0.155), RY(s * 0.3)), () => wheel(0, 0, 0, 0.04, 0.0038, '#8a5a3a', 1)); tube([s * 0.099, 0.176, 0.143], [s * 0.172, 0.172, 0.0], 0.004, '#8a5a3a', 1, 5); } tube([-0.021, 0.176, 0.165], [0.021, 0.176, 0.165], 0.0038, '#8a5a3a', 1, 5); }
        if (o.style === 'waves') {
          surf(96, 40, mane, maneColor, 1, -1); for (const s of [-1, 1]) { const p = i => { const x = 0.034 + i * 0.0125, y = 0.226 + 0.006 * sin(i * 0.7) - i * 0.0022; return [s * x, y, face(x, y) + 0.001]; }; for (let i = 0; i < 4; i++) tube(p(i), p(i + 1), 0.0042, '#5a423b', 1, 6); }
          for (const [u, v, r] of [[0.035, 0.275, 0.019], [0.052, 0.35, 0.016], [0.066, 0.425, 0.013]]) { const [x, y, z] = mane(u, v), l = hypot(x, y - 0.17, z); at(T(x + x / l * 0.004, y + (y - 0.17) / l * 0.004, z + z / l * 0.004), () => { for (let i = 0; i < 5; i++) { const q = i * 1.257; blob(cos(q) * r * 0.5, sin(q) * r, -cos(q) * r * 0.75, r * 0.62, r * 0.62, r * 0.62, '#ffffff', 1, 1, 8, 6); } blob(x / l * r * 0.6, (y - 0.17) / l * r * 0.6, z / l * r * 0.6, r * 0.45, r * 0.45, r * 0.45, '#f3c14b', 1, 1, 8, 6); }); }      // the flowers in her hair
          return;
        }
        const cover = o.style === 'cap' || o.style === 'helmet'; hood(0.185, -0.01, 0.181, cover ? 0.165 : 0.18, 0.176, hair, o.style === 'long' ? line(0.17, -0.7, 0.75, 1.3) : line(cover ? 0.5 : 0.24, -0.62, 1.25, 2.1));
        if (o.style === 'long') { blob(0, 0.07, -0.095, 0.165, 0.21, 0.075, hair, 0.8, 1, 16, 12); for (const s of [-1, 1]) blob(s * 0.158, 0.075, 0.015, 0.04, 0.19, 0.075, hair, 0.8, 1, 12, 10); }
        if (o.style === 'bun') blob(0, 0.385, -0.07, 0.075, 0.07, 0.075, hair, 1, 1, 12, 9);
        if (o.style === 'cap') { hood(0.2, -0.008, 0.19, 0.172, 0.186, o.cap, line(0.3, 0.12)); at(chain(T(0, 0.262, 0.16), RX(-0.12)), () => blob(0, 0, 0, 0.105, 0.011, 0.066, o.cap, 0.8, 1, 18, 8)); blob(0, 0.374, -0.008, 0.018, 0.01, 0.018, '#ffffff', 1, 1, 8, 6); }
        if (o.style === 'helmet') { hood(0.205, -0.012, 0.198, 0.178, 0.204, o.cap, line(0.26, -0.1)); for (const s of [-0.085, 0, 0.085]) { const k = pow(1 - pow(abs(s) / 0.198, 2 / 0.9), 0.45), q = i => { const t = 0.7 + i * 0.2; return [s, 0.205 + sp(sin(t), 0.9) * 0.178 * k, -0.012 + sp(cos(t), 0.9) * 0.204 * k]; }; for (let i = 0; i < 9; i++) tube(q(i), q(i + 1), 0.0075, '#2a2f36', 1, 6); } }
      }),
      arm: part(() => { blob(0, -0.1, 0, 0.042, 0.125, 0.045, o.coat || top, 0.8, 1, 10, 10); blob(0, -0.215, 0, 0.04, 0.04, 0.04, skin, 1, 1, 14, 10); }),
      leg: part(() => { blob(0, -0.1, 0, 0.05, 0.13, 0.052, legs, 0.75, 1, 10, 10); blob(0, -0.222, 0.022, 0.05, 0.035, 0.08, o.shoes || INK, 0.8, 1, 16, 10); }),
      style: o.style, size: o.size || 1
    };
  }
  const WHO = {
    danya: person({ style: 'waves', top: '#fffaf0', coat: '#8f939b', collar: true, legs: '#2f3642' }),
    you: person({ style: 'short', top: '#19a19a', legs: '#2f3642', shoes: '#ffffff' }),
    bun: person({ style: 'bun', hair: '#6b3f2a', top: '#f3c14b', skirt: '#dc2626', legs: '#f7cfae' }),
    tall: person({ style: 'cap', cap: '#3a6ea5', top: '#ffffff', coat: '#dc5a46', skin: '#c98d66', hair: '#1f1a1c', blush: '#d9796c', size: 1.07 }),
    grey: person({ style: 'short', hair: '#e7e5e2', top: '#7ba7d0', legs: '#8b7762', glasses: true }),
    kid: person({ style: 'short', hair: '#e0a04a', top: '#8bc672', legs: '#3a6ea5', pack: '#dc2626', size: 0.8 }),
    dark: person({ style: 'long', hair: '#3a2320', top: '#ff9fbe', legs: '#5a4b7a', skin: '#8d5a3c', blush: '#b8604f' }),
    rider: person({ style: 'helmet', cap: '#ffffff', top: '#2f9e8f', legs: '#2f3642' }), rider2: person({ style: 'helmet', cap: '#dc2626', top: '#f3c14b', legs: '#3a6ea5', skin: '#c98d66', blush: '#d9796c' }), rider3: person({ style: 'helmet', cap: '#3a6ea5', top: '#ffffff', legs: '#8b7762' })
  };
  const P = {
    eyes: part(() => { for (const s of [-1, 1]) { const z = face(0.058, 0.165); at(chain(T(s * 0.058, 0.165, z - 0.002), RY(s * 0.3)), () => blob(0, 0, 0, 0.021, 0.029, 0.008, INK, 1, 1, 14, 10)); blob(s * 0.058 + 0.006, 0.176, z + 0.006, 0.007, 0.008, 0.003, '#ffffff', 1, 2, 8, 6); } }),
    shut: part(() => { for (const s of [-1, 1]) arc(s * 0.058, 0.158, 0.024, 0.008, 0.0065, INK); }),
    joy: part(() => { for (const s of [-1, 1]) arc(s * 0.058, 0.178, 0.026, -0.022, 0.0072, INK); }),
    headset: part(() => { box(0, 0.1, 0.15, 0.27, 0.14, 0.11, '#2a2f36', 0.035, 1); blob(0, 0.17, -0.01, 0.204, 0.028, 0.196, '#474f59', 0.9, 1, 18, 8); box(0, 0.135, 0.205, 0.16, 0.06, 0.006, '#19a19a', 0.002, 2); }),
    flower: part(() => { tube([0, -0.05, 0], [0, 0.1, 0], 0.008, '#58a868', 1, 5); for (let i = 0; i < 5; i++) { const a = i * 1.257; blob(cos(a) * 0.03, 0.12, sin(a) * 0.03, 0.026, 0.026, 0.026, '#ff8fb5', 1, 1, 8, 6); } blob(0, 0.13, 0, 0.018, 0.02, 0.018, '#f3c14b', 1, 1, 8, 6); }),
    bikes: ['#dc2626', '#3a6ea5', '#58a868'].map(c => part(() => bike(0, 0, 0, c, 1))),
    tyre: part(() => at(T(0, -0.19, 0), () => spokes(0, 1))),
    duck: part(() => { blob(0, 0.09, 0, 0.075, 0.062, 0.11, '#fffdf6', 0.95, 1, 18, 12); blob(0, 0.1, 0.052, 0.058, 0.058, 0.06, '#fffdf6', 1, 1, 14, 10); at(chain(T(0, 0.105, -0.07), RX(-1.0)), () => blob(0, 0.035, 0, 0.036, 0.055, 0.02, '#fffdf6', 1, 1, 12, 9)); blob(0, 0.152, 0.066, 0.037, 0.05, 0.037, '#fffdf6', 1, 1, 12, 9); blob(0, 0.202, 0.075, 0.05, 0.05, 0.052, '#fffdf6', 1, 1, 16, 12); blob(0, 0.19, 0.132, 0.027, 0.011, 0.034, '#f58a1f', 1, 1, 12, 8); for (const s of [-1, 1]) { blob(s * 0.035, 0.216, 0.104, 0.008, 0.011, 0.008, INK, 1, 1, 8, 6); at(chain(T(s * 0.068, 0.104, -0.012), RX(0.16)), () => blob(0, 0, 0, 0.018, 0.036, 0.075, '#ece8dc', 1, 1, 12, 9)); } }),
    duckling: part(() => { blob(0, 0.055, 0, 0.048, 0.042, 0.062, '#ffd84d', 0.95, 1, 14, 10); at(chain(T(0, 0.062, -0.042), RX(-1.0)), () => blob(0, 0.016, 0, 0.02, 0.028, 0.013, '#ffd84d', 1, 1, 10, 8)); blob(0, 0.115, 0.036, 0.038, 0.037, 0.038, '#ffd84d', 1, 1, 14, 10); blob(0, 0.107, 0.077, 0.016, 0.007, 0.018, '#f58a1f', 1, 1, 10, 6); for (const s of [-1, 1]) { blob(s * 0.024, 0.124, 0.061, 0.006, 0.008, 0.006, INK, 1, 1, 8, 6); at(chain(T(s * 0.043, 0.06, -0.006), RX(0.2)), () => blob(0, 0, 0, 0.012, 0.022, 0.036, '#f7c738', 1, 1, 10, 8)); } }),
    feet: part(() => { tube([0, 0.004, 0], [0, 0.05, -0.006], 0.006, '#f58a1f', 1, 6); blob(0, 0.005, 0.014, 0.017, 0.005, 0.024, '#f58a1f', 0.8, 1, 12, 6); }), crank: part(() => crank(1)),
    // an open book, spine along z, one per paper
    books: [...COVERS, '#7a4fb0'].map(c => part(() => { for (const s of [-1, 1]) at(RZ(s * 0.2), () => { box(s * 0.074, 0, 0, 0.152, 0.012, 0.205, c, 0.004, 1); box(s * 0.071, 0.012, 0, 0.138, 0.018, 0.188, '#fffdf6', 0.005, 1); for (let i = 0; i < 6; i++) box(s * 0.072, 0.03, -0.065 + i * 0.026, 0.1, 0.002, 0.007, '#b9b2a4', 0.001, 1); }); box(0, -0.014, 0.0, 0.07, 0.008, 0.12, '#ffffff', 0.002, 1); })),
    page: part(() => box(0.07, 0, 0, 0.138, 0.004, 0.186, '#ffffff', 0.001, 1)),
    shuttles: ['#dc2626', '#19a19a', '#1d4ed8', '#f0a51e'].map(stripe => part(() => {
      blob(0, 0.52, 0, 0.7, 0.42, 0.37, '#ffffff', 0.32, 1, 28, 16); blob(0, 0.6, 0, 0.706, 0.2, 0.377, '#2c3b48', 0.3, 1, 28, 12);
      for (const x of [-0.24, 0.24]) for (const s of [-1, 1]) box(x, 0.36, s * 0.366, 0.05, 0.5, 0.03, '#ffffff', 0.012, 1); for (const s of [-1, 1]) { box(0, 0.24, s * 0.358, 1.12, 0.055, 0.02, stripe, 0.006, 1); for (const x of [-0.4, 0.4]) at(chain(T(x, 0.12, s * 0.33), RX(PI / 2)), () => { rod(0, -0.045, 0, 0.12, 0.12, 0.09, '#2a2f36', 1, 16); rod(0, -0.05, 0, 0.055, 0.055, 0.1, '#c9d0d5', 1, 10); }); }
      rod(0, 0.92, 0, 0.09, 0.08, 0.07, '#2a2f36', 1, 14); rod(0, 0.985, 0, 0.085, 0.085, 0.02, '#19a19a', 1, 14); box(0.69, 0.42, 0, 0.03, 0.32, 0.34, '#12161b', 0.02, 1); for (const s of [-1, 1]) blob(0.68, 0.28, s * 0.24, 0.02, 0.03, 0.05, '#fff3c4', 1, 2, 8, 6);
    })),
    go: part(() => figure(true)), stay: part(() => figure(false)), barGo: part(() => strip(true)), barStay: part(() => strip(false)), strip: part(() => box(0.7, 0.755, 0, 0.022, 0.05, 0.42, '#474f59', 0.01, 1)),
    cars: ['#dc5a46', '#ffffff', '#3a6ea5', '#f3c14b', '#58a868', '#c8ccd2'].map(c => part(() => { blob(0, 0.14, 0, 0.39, 0.1, 0.185, c, 0.45, 1, 28, 14); blob(-0.03, 0.25, 0, 0.23, 0.09, 0.155, '#2c3b48', 0.5, 1, 28, 14); blob(-0.03, 0.325, 0, 0.175, 0.038, 0.13, c, 0.5, 1, 28, 12); for (const x of [-0.24, 0.24]) for (const s of [-1, 1]) at(chain(T(x, 0.07, s * 0.16), RX(PI / 2)), () => rod(0, -0.03, 0, 0.072, 0.072, 0.06, '#2a2f36', 1, 12)); for (const s of [-1, 1]) blob(0.38, 0.15, s * 0.11, 0.012, 0.02, 0.035, '#fff3c4', 1, 2, 6, 5); })),
    brake: part(() => { for (const s of [-1, 1]) blob(-0.385, 0.16, s * 0.11, 0.02, 0.028, 0.045, '#ff3b30', 1, 2, 8, 6); })
  };
  // The crossing symbol on the windscreen: a walking figure in green, a standing one in red.
  function figure(go) {
    const c = go ? '#3ddc68' : '#ff4a3d', X = 0.708, b = (a, q, r = 0.017) => tube([X, a[1], a[0]], [X, q[1], q[0]], r, c, 2, 6); blob(X, 0.69, 0, 0.01, 0.028, 0.028, c, 1, 2, 10, 8);
    if (go) { b([0, 0.645], [0.005, 0.565], 0.024); b([0, 0.57], [0.055, 0.455]); b([0.005, 0.57], [-0.055, 0.46]); b([0, 0.64], [0.06, 0.58], 0.013); b([0, 0.64], [-0.055, 0.575], 0.013); }
    else { b([0, 0.645], [0, 0.565], 0.026); b([0.014, 0.57], [0.016, 0.45]); b([-0.014, 0.57], [-0.016, 0.45]); b([0.03, 0.645], [0.045, 0.56], 0.012); b([-0.03, 0.645], [-0.045, 0.56], 0.012); }
  }
  // Another kind of sign: a strip of light above the windscreen.
  function strip(go) { for (let i = 0; i < 7; i++) if (go || i % 2 === 0) box(0.712, 0.762, (i - 3) * 0.056, 0.012, 0.036, 0.046, go ? '#3ddc68' : '#ff4a3d', 0.004, 2); }
  // Small figures for the experiments in the review: simple shapes, so that a whole crowd of them is cheap to draw.
  function mini(top, legs, hair, skin = '#f7cfae', helmet = '', bun = false) {
    const b = (x, y, z, rx, ry, rz, c, e = 0.8) => blob(x, y, z, rx, ry, rz, c, e, 1, 10, 7);
    return part(() => { for (const s of [-1, 1]) { b(s * 0.062, 0.12, 0.004, 0.05, 0.12, 0.055, legs); b(s * 0.155, 0.4, 0.01, 0.04, 0.13, 0.045, top); b(s * 0.058, 0.735, 0.147, 0.02, 0.028, 0.01, INK, 1); } b(0, 0.4, 0, 0.135, 0.18, 0.1, top, 0.75); b(0, 0.725, 0, 0.16, 0.155, 0.15, skin, 0.9); sheet(0, 0.74, -0.01, 0.18, 0.18, 0.172, helmet || hair, 0.9, 16, 6, (u, v) => { const a = (u - 0.5) * 2 * PI, l = line(helmet ? 0.3 : 0.32, helmet ? -0.05 : -0.6, 1.1, 1.9)(abs(a)); return [a, mix(PI / 2, l, v), 1]; }); if (bun) b(0, 0.94, -0.06, 0.07, 0.065, 0.07, hair, 1); });
  }
  P.minis = [mini('#dc5a46', '#3b4a63', '#2b211e'), mini('#f3c14b', '#3a6ea5', '#6b3f2a', '#f7cfae', '', true), mini('#7ba7d0', '#8b7762', '#e7e5e2'), mini('#19a19a', '#2f3642', '#1f1a1c', '#c98d66'), mini('#ff9fbe', '#5a4b7a', '#3a2320', '#8d5a3c', '', true), mini('#8bc672', '#3a6ea5', '#e0a04a')];
  P.riders = [mini('#2f9e8f', '#2f3642', '#2b211e', '#f7cfae', '#ffffff'), mini('#f3c14b', '#3a6ea5', '#2b211e', '#c98d66', '#dc2626')]; P.wheels = part(() => { bike(0, 0, 0, '#dc2626', 1); at(RY(-PI / 2), () => { for (const s of [-0.27, 0.27]) spokes(s, 1); }); });
  P.goggles = part(() => { box(0, 0.66, 0.14, 0.27, 0.14, 0.1, '#2a2f36', 0.035, 1); blob(0, 0.73, -0.01, 0.186, 0.026, 0.178, '#474f59', 0.9, 1, 14, 6); box(0, 0.695, 0.19, 0.16, 0.06, 0.006, '#19a19a', 0.002, 2); });
  // Things that stand behind a group: three walls of a VR room, and a laptop for the surveys.
  P.cave = part(() => { for (const [x, z, a] of [[0, 0, 0], [-0.78, 0.36, 1.1], [0.78, 0.36, -1.1]]) at(chain(T(x, 0, z), RY(a)), () => { box(0, 0, 0, 0.92, 0.98, 0.04, '#dfe6ea', 0.01, 1); box(0, 0.05, 0.022, 0.84, 0.88, 0.01, '#8fd0ea', 0.004, 2); box(0, 0.05, 0.03, 0.84, 0.3, 0.006, '#b7c3cb', 0.002, 2); box(0.12, 0.2, 0.036, 0.3, 0.13, 0.006, '#dc5a46', 0.03, 2); }); });
  P.laptop = part(() => { box(0, 0, 0.2, 0.9, 0.04, 0.5, '#aab2b8', 0.015, 1); box(0, 0.04, 0.17, 0.78, 0.006, 0.26, '#474f59', 0.002, 1); at(chain(T(0, 0.03, -0.06), RX(-0.2)), () => { box(0, 0, 0, 0.9, 0.6, 0.035, '#2a2f36', 0.015, 1); box(0, 0.04, 0.019, 0.82, 0.51, 0.006, '#fffdf6', 0.002, 2); box(-0.1, 0.18, 0.026, 0.4, 0.26, 0.006, '#7ccbe8', 0.002, 2); box(0.24, 0.32, 0.026, 0.16, 0.05, 0.006, '#dc2626', 0.002, 2); box(0.24, 0.22, 0.026, 0.16, 0.05, 0.006, '#58a868', 0.002, 2); }); });
  // The way up and down the street for the cycling demo, on the right-hand side: lane 1 is the lane in the middle, lane 0 the paving next to it. u goes around once from 0 to 1.
  const STREET = { x: 7.3, half: 3.8, foot: 1.3, bike: 0.3 }, wayAt = (u, lane) => {
    u = ((u % 1) + 1) % 1; const { x, half } = STREET, w = mix(STREET.foot, STREET.bike, lane), out = max(w, 0.45), q = u < 0.5 ? u * 2 : u * 2 - 1, d = u < 0.5 ? 1 : -1; if (q < 0.88) return [x + d * half * (q / 0.44 - 1), LANE + d * w]; const a = (q - 0.88) / 0.12 * PI; return [x + d * (half + out * sin(a)), LANE + d * w * cos(a)];
  }, wayPace = (u, lane) => { const [a, b] = wayAt(u - 0.002, lane), [c, d] = wayAt(u + 0.002, lane); return max(4, hypot(c - a, d - b) / 0.004); };
  P.courier = part(() => {
    box(0, 0.07, 0, 0.3, 0.2, 0.42, '#ffffff', 0.05, 1); box(0, 0.262, 0, 0.27, 0.04, 0.38, '#3a6ea5', 0.018, 1); box(0, 0.13, 0.205, 0.2, 0.07, 0.02, '#12161b', 0.008, 1); for (const s of [-1, 1]) blob(s * 0.05, 0.165, 0.217, 0.016, 0.022, 0.006, '#7ccbe8', 1, 2, 8, 6);
    for (const s of [-1, 1]) for (const z of [-0.13, 0, 0.13]) at(chain(T(s * 0.15, 0.055, z), RZ(PI / 2)), () => rod(0, -0.02, 0, 0.055, 0.055, 0.04, '#2a2f36', 1, 12));
    tube([-0.1, 0.28, -0.16], [-0.1, 0.66, -0.16], 0.008, '#2a2f36', 1, 5); box(-0.1, 0.56, -0.1, 0.012, 0.1, 0.13, '#f58a1f', 0.004, 1);
  });

  // How close each piece of floor is to something solid, used for soft shading in the corners.
  const clear = new Float32Array(N).fill(9);
  for (let i = 0; i < N; i++) if (solid[i]) clear[i] = 0;
  for (const back of [false, true]) for (let n = 0; n < N; n++) { const k = back ? N - 1 - n : n, i = k % GW, j = floor(k / GW), e = back ? 1 : -1; for (const [a, b, c] of [[e, 0, Q], [0, e, Q], [e, e, 1.41 * Q], [-e, e, 1.41 * Q]]) if (i + a >= 0 && i + a < GW && j + b >= 0 && j + b < GH) clear[k] = min(clear[k], clear[k + a + b * GW] + c); }

  /* ---------- people ---------- */
  const people = [], CRUISE = 1.7;
  function add(kind, who, x, z) {
    const p = { kind: kind, who: WHO[who], x: x, z: z, vx: 0, vz: 0, v: 0, yaw: random() * 6, head: 0, eye: 0, step: random() * 6, sp: kind === 'bike' ? 1.35 : kind === 'bot' ? 0.5 : 0.55 + random() * 0.25, goal: null, go: false, held: false, think: 0, rest: random() * 3, late: 0, s: calm ? 1 : 0, to: 1, hop: 0, hopT: 0, blink: random() * 4, ride: kind === 'bike' ? floor(random() * 3) : -1, up: kind === 'bike' ? 1 : 0, arm: 0, wag: 0, vr: 0, rel: 0, reach: 0, lift: 0, roll: 0, sit: 0, sitTo: 0, book: 0, nod: 0, name: who };
    people.push(p); return p;
  }
  const me = add('me', 'danya', 6.9, 3.0); me.s = 1; me.yaw = 0.7; me.sp = 0.8;
  const half = p => HALF + (p.kind === 'bike' ? 0.26 : 0), side = p => p.z < LANE ? -1 : 1, edge = p => abs(p.z - LANE) - half(p), across = p => !!p.goal && (p.goal[1] < LANE ? -1 : 1) !== side(p);
  const zMin = x => x < 7.75 ? 1.97 : mix(2.92, 3.15, clamp((x - 8.6) / 0.8, 0, 1));                 // the houses (with room to pass behind the café tables), then the parked bikes and the grass around the pond

  // Would the shuttles leave enough time to get to the other side?
  function safe(p) {
    const dx = p.goal[0] - p.x, dz = p.goal[1] - p.z, l = hypot(dx, dz) || 1, vz = max(0.15, abs(dz) / l * p.sp), vx = dx / l * p.sp, t0 = max(0, edge(p) / vz), t1 = t0 + (2 * half(p) + 0.25) / vz, wide = p.kind === 'bike' ? 1.24 : 1.02, lo = min(p.x + vx * t0, p.x + vx * t1) - 0.3;
    return shuttles.every(s => { if (s.give && s.v < 0.75 && s.x + 0.72 < lo) return true; for (let t = t0; t < t1 + 0.2; t += 0.1) if (abs(p.x + vx * min(t, t1) - s.x - s.v * t) < wide) return false; return true; });
  }
  const coming = p => shuttles.filter(s => s.x - 0.5 < p.x && s.x > -0.6).sort((a, b) => b.x - a.x)[0];

  // Everybody takes up room: a row of circles along the body, each with [how far ahead of the middle, radius].
  const ROOM = { walk: [[0, 0.18]], bot: [[0.08, 0.19], [-0.08, 0.19]], bike: [[0.32, 0.12], [0.12, 0.17], [-0.08, 0.17], [-0.32, 0.12]], duck: [[0.16, 0.11], [0, 0.13], [-0.14, 0.1]], duckling: [[0.05, 0.08], [-0.03, 0.08]] };
  const roomOf = p => p.ride >= 0 ? ROOM.bike : ROOM[p.kind] || ROOM.walk; let all = [];                                                                       // all: people, and the ducks when they are out for a walk
  // The gap between two of them, and the direction from q to p.
  function near(p, q) {
    if (abs(p.x - q.x) + abs(p.z - q.z) > 3) return [9, 1, 0]; const a = sin(p.yaw), b = cos(p.yaw), c = sin(q.yaw), d = cos(q.yaw); let g = 9, nx = 1, nz = 0;
    for (const [i, r] of roomOf(p)) for (const [j, s] of roomOf(q)) { const x = p.x + a * i - q.x - c * j, z = p.z + b * i - q.z - d * j, l = hypot(x, z) || 0.01; if (l - r - s < g) { g = l - r - s; nx = x / l; nz = z / l; } }
    return [g, nx, nz];
  }
  // How fast p can go and still stop behind whoever is in front.
  function ahead(p) { const a = sin(p.yaw), b = cos(p.yaw); let v = 9; for (const q of all) if (q !== p && q.s > 0.3) { const [g, nx, nz] = near(p, q); if (g < 1.2 && nx * a + nz * b < -0.5) v = min(v, sqrt(4 * max(0, g - 0.06)) + max(0, (q.vx || 0) * a + (q.vz || 0) * b)); } return v; }
  // How deep p would be inside a tree, a table, a lamp, a bench or a parked bike at (x, z).
  const inside1 = (p, x, z) => { const a = sin(p.yaw), c = cos(p.yaw), ride = p.ride >= 0; let m = 0; for (const [o, r] of roomOf(p)) for (const [bx, bz, br, hr] of blocks) m = max(m, (ride && abs(o) < 0.2 ? hr : br) + r - 0.02 - hypot(x + a * o - bx, z + c * o - bz)); return m; };
  // Move p to (x, z), but never into a tree, a table, a wall, a shuttle or, without looking first, the shuttle lane.
  function keep(p, x, z, back = 0, grass = false, lane = false) {
    const a = sin(p.yaw), c = cos(p.yaw), ride = p.ride >= 0;
    for (let n = ride ? 3 : 1; n--;) for (const [o, r] of roomOf(p)) {
      for (const [bx, bz, br, hr] of blocks) { const dx = x + a * o - bx, dz = z + c * o - bz, d = hypot(dx, dz) || 0.01, m = (ride && abs(o) < 0.2 ? hr : br) + r - 0.02; if (d < m) { x += dx / d * (m - d); z += dz / d * (m - d); } }
      for (const s of shuttles) { const dx = x + a * o - s.x, dz = z + c * o - LANE, u = 0.71 + r - abs(dx), v = 0.38 + r - abs(dz); if (u > 0 && v > 0) { if (u < v) x += (sign(dx) || 1) * u; else z += (sign(dz) || 1) * v; } }
      if (ride) { const wall = max(1.8, zMin(x + a * o) - 0.35); z += max(0, wall + r - z - c * o) - max(0, z + c * o + r - 7.35); x += max(0, r - x - a * o) - max(0, x + a * o + r - TW); }
    }
    x = clamp(x, 0.4, TW - 0.4); z = clamp(z, min(p.z, grass && x > 9.6 ? 2.7 : zMin(x)), p.kind === 'bike' ? 6.7 : p.kind === 'bot' ? 7.1 : 7.2); if (!p.go && !lane && edge(p) >= 0 && abs(z - LANE) < half(p) + 0.1) { const s = side(p), out = LANE + s * (half(p) + 0.1); if ((z - p.z) * s < 0) z = p.z; z = s < 0 ? max(out, z - back) : min(out, z + back); }
    // The limits above can push somebody back into a tree or a table. Then take only the part of the step that doesn't, or none of it.
    const was = inside1(p, p.x, p.z) + 0.004; if (inside1(p, x, z) > was) { if (inside1(p, x, p.z) <= was) z = p.z; else { if (inside1(p, p.x, z) > was) z = p.z; x = p.x; } }
    p.x = x; p.z = z;
  }
  // Nobody ever stands inside anybody else. Ducks have right of way.
  function apart() {
    for (let n = 0; n < 5; n++) { let hit = false; for (let i = 0; i < people.length; i++) { const p = people[i]; if (p.s > 0.3) for (let j = i + 1; j < all.length; j++) { const q = all[j]; if (q.s <= 0.3) continue; const [g, nx, nz] = near(p, q); if (g >= 0) continue; hit = true;
      const k = p.path ? 0 : q.path || q.must ? 1 : p.ride >= 0 === q.ride >= 0 ? 0.5 : p.ride >= 0 ? 0.3 : 0.7, c = min(-g, 0.06); if (k) keep(p, p.x + nx * c * k, p.z + nz * c * k, 0, q.must, q.path); if (k < 1 && !q.must) keep(q, q.x - nx * c * (1 - k), q.z - nz * c * (1 - k), 0, false, p.path); } } if (!hit) break; }
  }
  function steer(p, dt) {
    let wx = 0, wz = 0;
    if (p.goal) { const dx = p.goal[0] - p.x, dz = p.goal[1] - p.z, d = hypot(dx, dz); p.late += dt; if (d < 0.1 || (p.kind !== 'me' && p.late > 22)) { p.goal = null; p.go = p.go && edge(p) < 0.1; } else { const k = p.sp * min(1, d / 0.3 + 0.15); wx = dx / d * k; wz = dz / d * k; } } else p.late = 0;
    const cross = across(p); p.lo = p.x; if (cross) p.lo = min(p.x, p.x + (p.goal[0] - p.x) / (abs(p.goal[1] - p.z) || 1) * (edge(p) + 2 * half(p)));      // how far towards the shuttles the crossing goes
    if (cross && edge(p) < 0.9) {
      const ok = p.plan ? p.plan === 'cross' : p.go && edge(p) < 0.04 || safe(p);      // in the quiz the clip decides, not the traffic
      if (!ok) { p.go = false; p.think = 0; p.held = true; } else if (!p.go) { p.think += dt; if (!p.held || p.think > 0.5) { p.go = true; p.held = false; p.think = 0; } }
    } else if (!cross && edge(p) > 0.1) { p.go = false; p.held = false; p.think = 0; }
    if (cross && !p.go) { const k = clamp((edge(p) - 0.14) / 0.35, 0, 1); wx *= k; wz *= k; }
    // Step aside for what is close: with a goal from `m` away, standing still only from `still` away.
    const push = (nx, nz, gap, m, g, still) => { if (gap > (p.goal ? m : still)) return; const f = min(1.5, 1 - gap / m) * g, t = sign(nz * wx - nx * wz) || 1; wx += (nx + t * nz * 0.8) * f; wz += (nz - t * nx * 0.8) * f; }, big = p.ride >= 0;
    for (const [x, z, r, h] of blocks) { const dx = p.x - x, dz = p.z - z, d = hypot(dx, dz) || 0.01; push(dx / d, dz / d, d - (big ? h : r) - 0.17, 0.3, 0.8 * p.sp, 0); }
    for (const q of all) if (q !== p && q.s > 0.3) { const [g, nx, nz] = near(p, q); if (q.must) push(nx, nz, g, 0.45, p.sp, 0.2); else push(nx, nz, g, q.path ? 0.6 : 0.3, 0.7 * p.sp, q.path ? 0.35 : 0.02); }
    const l = hypot(wx, wz), cap = min(p.sp * 1.15, big || p.kind === 'bot' ? max(0.12, ahead(p)) : 9); if (l > cap) { wx *= cap / l; wz *= cap / l; }
    if (p.ride >= 0 && l > 0.05) { const a = p.yaw + clamp(wrap(atan2(wx, wz) - p.yaw), -2.6 * dt, 2.6 * dt), k = min(l, cap) * max(0.35, cos(wrap(atan2(wx, wz) - a))), y = p.yaw, room = () => all.reduce((g, q) => q !== p && q.s > 0.3 ? min(g, near(p, q)[0]) : g, 0.01), before = room(), deep = inside1(p, p.x, p.z); p.yaw = a; if (room() < before || inside1(p, p.x, p.z) > deep + 0.002) p.yaw = y; p.vx = sin(p.yaw) * k; p.vz = cos(p.yaw) * k; } else { p.vx = ease(p.vx, wx, 9, dt); p.vz = ease(p.vz, wz, 9, dt); }
    const x0 = p.x, z0 = p.z; keep(p, p.x + p.vx * dt, p.z + p.vz * dt, 0.6 * dt); p.v = hypot(p.x - x0, p.z - z0) / (dt || 1); p.jam = p.goal && p.v < 0.05 && !p.held ? (p.jam || 0) + dt : 0; if (p.jam > 2.5 && p !== me) { p.goal = null; p.jam = p.rest = 0; }      // no way through: go somewhere else
    if (p.v > 0.12 && p.ride < 0) p.yaw += clamp(wrap(atan2(p.vx, p.vz) - p.yaw), -7 * dt, 7 * dt); else if (p.turn != null) { const d = wrap(p.turn - p.yaw); p.yaw += clamp(d, -5 * dt, 5 * dt); if (abs(d) < 0.02) p.turn = null; }
  }
  // Eyes move first, the head follows, and the body last.
  function gaze(p, dt) {
    let t = p.look; const s = !t && across(p) && !p.go && !p.think && edge(p) < 1.7 && coming(p); if (s) t = [s.x + 0.4, LANE]; p.eyeing = s || null;
    const want = t ? wrap(atan2(t[0] - p.x, t[1] - p.z) - p.yaw) : p.goal && p.v < 0.12 ? wrap(atan2(p.goal[0] - p.x, p.goal[1] - p.z) - p.yaw) : 0;
    p.head = ease(p.head, clamp(want, -1.4, 1.4), 5, dt); p.eye = ease(p.eye, clamp(want - p.head, -0.65, 0.65), 18, dt); p.gaze = p.yaw + p.head + p.eye;
  }
  const spot = (p, over) => { const low = (over ? -side(p) : side(p)) < 0, x = 0.8 + random() * 13.4, h = half(p) + 0.2; return low ? [x, mix(zMin(x) + 0.1, LANE - h, random())] : [x, mix(LANE + h, p.kind === 'bike' ? 6.3 : 6.7, random())]; };
  const free = (x, z) => blocks.every(([a, b, r]) => hypot(a - x, b - z) > r + 0.25);
  // The free spot closest to (x, z).
  function place(p, x, z) {
    for (let n = 0; n < 90; n++) { const r = 0.05 * n, a = n * 2.4, u = clamp(x + cos(a) * r, 0.6, TW - 0.6), v = clamp(z + sin(a) * r, zMin(u) + 0.05, p.kind === 'bike' ? 6.3 : 6.9), gap = p.kind === 'bike' ? 0.7 : 0.5; if (abs(v - LANE) > half(p) + 0.1 && free(u, v) && people.every(q => q === p || hypot(q.x - u, q.z - v) > (q.ride >= 0 ? 0.7 : gap)) && family.all.every(d => hypot(d.x - u, d.z - v) > gap)) { p.x = u; p.z = v; return; } }
    p.x = clamp(x, 0.6, TW - 0.6); p.z = z;
  }
  function wander(p, dt) {
    if (p.goal || p === me || p.to === 0) return; if (style && p.kind === 'walk') { p.goal = [p.x < STREET.x ? 12.6 + random() : 1.8 + random(), LANE + side(p) * (1.2 + random() * 0.3)]; p.sp = 0.7; return; } if ((p.rest -= dt) > 0) return;
    const shy = job && ['cross', 'wheels', 'guess', 'hello'].includes(now), ok = g => free(...g) && !(shy && g[0] > 4.3 && g[0] < 11.4) && !(now === 'guess' && job && g[0] < 7.8 !== p.x < 7.8); let g = spot(p, !shy && random() < 0.45); for (let i = 0; i < 20 && !ok(g); i++) g = spot(p, false); p.goal = g; p.rest = p.kind === 'walk' ? random() * 3 : 0.2;
  }

  /* ---------- shuttles, cars and ducks ---------- */
  const shuttles = []; let traffic = true, due = 1;
  // sign: '' (no eHMI), 'figure' (a walking or standing figure on the windscreen, as in the VR study) or 'bar' (a strip of light)
  const SIGNS = ['figure', '', 'bar', '']; let made = floor(random() * 4);      // every other shuttle has one
  const spawn = (give, x = -1, sign = SIGNS[made % 4]) => { let v = CRUISE; for (const q of shuttles) if (abs(q.x - x) < 2.2) { x = min(x, q.x - 2.2); v = q.v; } const s = { x: x, v: v, give: !!give, sign: sign, lit: 0, look: made++ % P.shuttles.length, wait: 0, slow: false, cruise: CRUISE, flash: 0 }; shuttles.push(s); return s; };
  function drive(dt) {
    if (traffic && (due -= dt) < 0) { due = 7 + random() * 5; if (shuttles.length < 3) spawn(random() < 0.6); }
    const walkers = family.on ? people.concat(family.all) : people;
    for (const s of shuttles) {
      const nose = s.x + 0.72, range = 2.5 * CRUISE * (s.give ? 0.76 : 1); let lim = s.cruise, lit = false; s.slow = false; s.flash -= dt;      // in town a sign is always on; in the study demo it comes on 2.5 s before they would meet, and green a little later than red
      for (const q of shuttles) if (q.x > s.x) lim = min(lim, sqrt(3 * max(0, q.x - 0.72 - nose - 0.4)) + q.v * 0.7);
      for (const p of walkers) {
        const g = (p.lo ?? p.x) - (p.kind === 'bike' ? 0.56 : 0.32) - nose; if (p.x - nose < -0.18 || g > 5) continue; const e = edge(p); if (g < range && (e < 0.08 || (across(p) && e < 1.35))) lit = true;
        if (e < 0.08) { lim = min(lim, sqrt(5 * max(0, g - 0.3))); if (g < 3.6) s.slow = true; }
        else if (p.must && across(family.all[0]) && edge(family.all[0]) > 0 && side(family.all[0]) === side(p) && min(family.all[0].x, family.all[0].goal[0]) < nose + 0.32) continue;       // their mother is waiting for this shuttle to move on
        else if ((p.must || (s.give && s.wait < 5)) && across(p) && e < 0.8) { lim = min(lim, sqrt(2.1 * max(0, g - 0.6))); if (g < 3.6) s.slow = true; }
      }
      s.lit = lit || !s.study ? 0.5 : max(0, s.lit - dt); s.v += clamp(lim - s.v, -4 * dt, 1.2 * dt); s.v = max(0, s.v); s.x += s.v * dt; if (s.v < 0.06 && s.slow) s.wait += dt; else if (s.v > 1) s.wait = 0;
    }
    for (let i = shuttles.length; i--;) if (shuttles[i].x > TW + 0.7) shuttles.splice(i, 1);
  }

  // Motorway: every car follows the one in front (intelligent driver model) on a loop of road.
  const LOOP = 17, V0 = 2.5, lanes = [[8.14, -1, 6], [8.76, -1, 6], [9.34, 1, 10], [9.94, 1, 10]].map(([z, dir, n], l) => ({ z: z, dir: dir, cars: Array.from({ length: n }, (_, i) => ({ s: (i + 0.3 * random() + l * 0.37) * LOOP / n % LOOP, v: 2, v0: V0 * (0.8 + random() * 0.3), c: (i * 5 + l * 2) % P.cars.length, stop: 0, a: 0 })).sort((a, b) => a.s - b.s) }));
  function follow(cars, dt) {
    const n = cars.length; for (let i = 0; i < n; i++) { const c = cars[i], q = cars[(i + 1) % n], g = max(0.05, (q.s - c.s + LOOP) % LOOP - 0.8), dv = c.v - q.v, want = 0.28 + max(0, c.v * 0.5 + c.v * dv / 2.4); c.a = 0.85 * (1 - pow(c.v / (c.v0 || V0), 4) - pow(want / g, 2)); if (c.stop > 0) { c.stop -= dt; c.a = min(c.a, -3.2); } }
    for (const c of cars) { c.v = max(0, c.v + max(-6, c.a) * dt); c.s = (c.s + c.v * dt) % LOOP; }
  }
  const FULL = [[3, 3, 4, 4], [6, 6, 10, 10], [8, 8, 12, 12]]; let fillT = 0;
  function fill(dt) {
    const turn = (fillT -= dt) < 0; if (turn) fillT = 0.12;
    lanes.forEach((l, i) => {
      const want = FULL[opt.cars][i], cars = l.cars, live = cars.filter(c => !c.out); if (turn && live.length > want) live[floor(random() * live.length)].out = true;
      if (turn && live.length < want) { let a = 0, g = 0; cars.forEach((c, k) => { const d = (cars[(k + 1) % cars.length].s - c.s + LOOP) % LOOP; if (d > g) { g = d; a = k; } }); if (g > 1.9) cars.splice(a + 1, 0, { s: (cars[a].s + g / 2) % LOOP, v: cars[a].v * 0.8, v0: V0 * (0.8 + random() * 0.3), c: floor(random() * P.cars.length), stop: 0, a: 0, k: 0 }); }
      for (let k = cars.length; k--;) { const c = cars[k]; c.k = ease(c.k ?? 1, c.out ? 0 : 1, 6, dt); if (c.out && c.k < 0.04 && cars.length > 2) cars.splice(k, 1); }
    });
  }
  const carX = (l, c) => l.dir > 0 ? c.s - 1 : TW + 1 - c.s;
  // Speed forecasting as TwoResNet frames it. Sensors along the road measure how fast the traffic goes, and the forecast gives the speed at every sensor for the next hour in steps of five minutes:
  // first the average of whole regions, then sensor by sensor. One second here is one minute on the road. The toy looks ahead by running its own small traffic model; the real network learned from sensor data.
  const SENSORS = 12, STEPS = 12, REGIONS = 3, KMH = 40, near2 = lanes.slice(2), rows = (n, m, v) => Array.from({ length: n }, () => new Float32Array(m).fill(v)), sensorX = i => (i + 0.5) * TW / SENSORS;
  const jam = { now: new Float32Array(SENSORS).fill(70), past: [], ahead: rows(STEPS, SENSORS, 70), fine: rows(STEPS, SENSORS, 70), wide: rows(4, REGIONS, 70), t: 0, tick: 0, sec: 0, age: 0, pick: 6 };
  const region = i => floor(i / (SENSORS / REGIONS)), mean = (row, g) => { let v = 0; const n = SENSORS / REGIONS; for (let i = 0; i < n; i++) v += row[g * n + i] / n; return v; };
  // The speed in km/h at every sensor, from the cars around it.
  function sense(ls) { const o = new Float32Array(SENSORS); for (let i = 0; i < SENSORS; i++) { let w = 0.06, v = 0.06 * 2.4; for (const cars of ls) for (const c of cars) { const k = exp(-pow((c.s - 1 - sensorX(i)) / 0.9, 2)); w += k; v += k * c.v; } o[i] = v / w * KMH; } return o; }
  function record(dt) {
    if ((jam.tick += dt) > 0.25) { jam.tick = 0; const v = sense(near2.map(l => l.cars)); for (let i = 0; i < SENSORS; i++) jam.now[i] += (v[i] - jam.now[i]) * 0.15; }
    if ((jam.sec += dt) >= 1) { jam.sec -= 1; jam.past.push(jam.now.slice()); if (jam.past.length > 61) jam.past.shift(); }
  }
  function forecast(dt) {
    jam.age += dt; if ((jam.t -= dt) < 0) { jam.t = 1; const copy = near2.map(l => l.cars.filter(c => !c.out).map(c => ({ s: c.s, v: c.v, v0: c.v0, a: 0, stop: c.stop }))); for (let r = 0; r < STEPS; r++) { const o = new Float32Array(SENSORS); for (let k = 0; k < 50; k++) { copy.forEach(c => follow(c, 0.1)); if (k % 10 === 9) sense(copy).forEach((v, i) => { o[i] += v / 5; }); } jam.ahead[r] = o; } }
    for (let r = 0; r < STEPS; r++) for (let i = 0; i < SENSORS; i++) jam.fine[r][i] = ease(jam.fine[r][i], jam.ahead[r][i], 6, dt); for (let r = 0; r < 4; r++) for (let g = 0; g < REGIONS; g++) jam.wide[r][g] = (mean(jam.fine[r * 3], g) + mean(jam.fine[r * 3 + 1], g) + mean(jam.fine[r * 3 + 2], g)) / 3;
  }

  const ducks = [], rings = [], inPond = (x, z, k = 1) => hypot((x - 12.1) / 1.95, (z - 1.5) / 1.05) < k;
  const wide = d => d.big ? 0.17 : 0.11, SHORE = 0.83;
  // Move a swimming duck away from everything it would touch, and back from the shore.
  function float(d, most) {
    let tight = 0; for (const [q, r] of ducks.map(q => [q, wide(q)]).concat(family.all.map(q => [q, q.i ? 0.12 : 0.24]), LILIES.map(l => [{ x: l[0], z: l[1] }, 0.13]))) { if (q === d) continue; const dx = d.x - q.x, dz = d.z - q.z, l = hypot(dx, dz) || 0.01, m = wide(d) + r - l; if (m > 0) { tight = max(tight, m); const k = min(m, most); d.x += dx / l * k; d.z += dz / l * k; } }
    const k = hypot((d.x - 12.1) / 1.95, (d.z - 1.5) / 1.05) / SHORE; if (k > 1) { d.x = 12.1 + (d.x - 12.1) / k; d.z = 1.5 + (d.z - 1.5) / k; } return tight;
  }
  function addDuck(x, z) { if (ducks.length > 11) ducks.shift(); const d = { x: x, z: z, yaw: random() * 6, s: calm ? 1 : 0, big: random() < 0.6, t: random() * 9 }; for (let i = 0; i < 80 && float(d, 0.1) > 0.02; i++) if (i % 8 === 7) { const a = i * 2.4, r = i * 0.015; d.x = x + cos(a) * r; d.z = z + sin(a) * r; } ducks.push(d);      // the free water closest to the finger
    rings.push({ x: d.x, z: d.z, t: 0 }); }
  function swim(dt) {
    for (const d of ducks) { d.t += dt; d.s = ease(d.s, 1, 6, dt); d.yaw += sin(d.t * 0.7 + d.x) * 0.5 * dt; const a = atan2(12.1 - d.x, 1.5 - d.z); if (!inPond(d.x, d.z, 0.7)) d.yaw += wrap(a - d.yaw) * 2.5 * dt; d.x += sin(d.yaw) * 0.14 * dt; d.z += cos(d.yaw) * 0.14 * dt; } for (let i = 0; i < 5; i++) for (const d of ducks) float(d, 0.5 * dt);
    for (let i = rings.length; i--;) if ((rings[i].t += dt) > 1.4) rings.splice(i, 1);
  }
  // A mother duck and five ducklings. They live in the pond, go for a walk across the square and come back; the ducklings walk in her footsteps.
  const TOUR = [[10.95, 2.55], [10.8, 3.5], [10.55, 5.0], [10.3, 6.2], [9.3, 6.3], [8.8, 5.9], [9.1, 4.2], [9.9, 3.5], [11.2, 3.15], [12.0, 2.45], [12.7, 1.8], [12.45, 1.32], [11.9, 1.2], [11.3, 1.45]];
  const family = { on: false, way: [], trail: [], wait: 0, all: Array.from({ length: 6 }, (_, i) => ({ i: i, kind: i ? 'duckling' : 'duck', x: 0, z: 0, yaw: 0, s: 1, goal: null, must: true })) };
  // The point her feet were at, so many steps back.
  function behind(far) { const t = family.trail; let [x, z] = [family.all[0].x, family.all[0].z]; for (const [a, b] of t) { const l = hypot(a - x, b - z); if (l >= far) return [mix(x, a, far / l), mix(z, b, far / l)]; far -= l; x = a; z = b; } return [x, z]; }
  const inLine = i => 0.44 + (i - 1) * 0.25;
  function lineUp(n, p = TOUR[n]) {                                                // the whole family in line, the mother at p, on her way to stop n
    family.trail = []; const m = family.all[0]; [m.x, m.z] = p; m.goal = null; let q = p; for (let i = n - 1; i > n - 5; i--) { const [ax, az] = q, [bx, bz] = q = TOUR[(i + TOUR.length) % TOUR.length], l = hypot(bx - ax, bz - az); for (let s = 0.03; s <= l; s += 0.03) family.trail.push([mix(ax, bx, s / l), mix(az, bz, s / l)]); }
    family.all.forEach((d, i) => { if (i) [d.x, d.z] = behind(inLine(i)); const b = behind(i ? inLine(i) - 0.05 : 0), c = behind(i ? inLine(i) + 0.05 : 0.1); d.yaw = atan2(b[0] - c[0], b[1] - c[1]); d.px = d.x; d.pz = d.z; });
  }
  function home() { family.on = false; family.way = []; lineUp(TOUR.length - 1); }  // everybody back in the pond
  function parade(dt) {
    if (!family.on) return; const m = family.all[0], w = family.way[0];
    if (w) { const next1 = family.way.find(q => abs(q[1] - LANE) > HALF && abs(q[1] - m.z) > 0.4) || w; m.goal = next1; const dx = w[0] - m.x, dz = w[1] - m.z, d = hypot(dx, dz); m.yaw += clamp(wrap(atan2(dx, dz) - m.yaw), -3.5 * dt, 3.5 * dt);
      const far = max(...family.all.map(d2 => d2.x)) + 0.3, blocked = across(m) && edge(m) < 0.35 && edge(m) > 0 && shuttles.some(s => s.x - 0.72 < far && (s.x + 0.72 > min(m.x, next1[0]) - 0.32 || (s.x + 0.72 > m.x - 3.4 && s.v > 0.35)));
      const shy = people.some(p => { if (p.s < 0.3) return false; const [g, nx, nz] = near(p, m); return g < 0.09 && nx * sin(m.yaw) + nz * cos(m.yaw) > 0.45; }); family.wait = shy ? family.wait + dt : 0;      // somebody's feet in front of her beak
      const v = blocked || (shy && family.wait < 4) ? 0 : inPond(m.x, m.z) ? 0.42 : 0.6; m.x += sin(m.yaw) * v * dt; m.z += cos(m.yaw) * v * dt; if (d < 0.16) family.way.shift(); const f = family.trail[0]; if (!f || hypot(f[0] - m.x, f[1] - m.z) > 0.03) family.trail.unshift([m.x, m.z]); family.trail.length = min(family.trail.length, 80); }
    let slow = 0; family.all.forEach((d, i) => { if (!i) return; const t = behind(inLine(i)), dx = t[0] - d.x, dz = t[1] - d.z, l = hypot(dx, dz); slow = max(slow, l); if (l > 0.001) { const v = min(l * 9, 0.95) * dt / l; d.x += dx * v; d.z += dz * v; if (l > 0.01) d.yaw += wrap(atan2(dx, dz) - d.yaw) * min(1, 9 * dt); } d.goal = m.goal; });
    if (!family.way.length && slow < 0.02) { family.on = false; m.goal = null; }
  }
  // The literature review: every small figure is one experiment. They walk into groups by whom they studied, how, and with which vehicle. The records are in studies.js.
  const crew = (window.STUDIES || []).map((s, i) => ({ i: i, label: s[0], title: s[1], who: s[2], how: s[3], car: s[4], x: 0, z: 0, tx: 0, tz: 0, yaw: 0, step: random() * 6, s: 0, to: 0 }));
  const GROUPS = { who: ['people on foot', 'cyclists', 'both'], how: ['VR headset', 'VR room or screen', 'real vehicle', 'video, photo or web', 'other or several'], car: ['self-driving car', 'shuttle', 'delivery vehicle'] }, heap = { by: '', groups: [], t: 1, old: [] };
  // They stand on a grid and move from spot to spot. A spot can only be entered when it is free or its owner is leaving it, and two figures never swap places, so nobody walks through anybody else.
  // (Priority inheritance with backtracking: whoever has waited longest goes first and may ask others to make way.) CELL is wide enough for two of them to pass around a corner.
  const CELL = 0.42, NI = 26, NJ = 8, ROWS = 7, STEP = 0.2, spotX = i => 1.2 + (i % NI) * CELL, spotZ = i => 6.42 - floor(i / NI) * CELL;
  // What stands behind a group: [part, x from the middle of the group, z, size, turn]. The grid ends in front of that strip (z < 3.3), so nobody ever walks into these.
  const STANDS = { who: [[], [['wheels', 0, 2.95, 1, PI / 2]], [['wheels', 0, 2.95, 1, PI / 2]]], how: [[], [['cave', 0, 2.5, 0.85, 0]], [['car', 0, 3.0, 1.1, 0]], [['laptop', 0, 2.82, 0.8, 0]], []], car: [[['car', -0.2, 3.0, 1.1, 0], ['car', 0.8, 3.0, 1.1, 0], ['car', 1.8, 3.0, 1.1, 0]], [['shuttle', 0.25, 3.05, 0.75, 0]], [['courier', 0, 2.98, 1.15, 0.5]]] };
  let stands = []; const ground = new Uint8Array(NI * NJ); for (let i = 0; i < NI * NJ; i++) ground[i] = blocks.every(([a, b, r]) => hypot(a - spotX(i), b - spotZ(i)) > r + 0.14) ? 1 : 0;      // 1 where a figure can stand
  const beside = i => { const o = [], x = i % NI, y = floor(i / NI); if (x) o.push(i - 1); if (x < NI - 1) o.push(i + 1); if (y) o.push(i - NI); if (y < NJ - 1) o.push(i + NI); return o; };
  function scatter() { stands = []; heap.old = []; const free1 = []; for (let i = 0; i < NI * NJ; i++) if (ground[i]) free1.push(i); crew.forEach(c => { c.at = c.next = c.goal = free1.splice(floor(random() * free1.length), 1)[0]; c.x = spotX(c.at); c.z = spotZ(c.at); c.yaw = random() * 6; c.wait = random(); c.far = null; }); heap.t = 1; }
  function gather(by) {
    const lists = GROUPS[by].map((_, g) => crew.filter(c => c[by] === g)), cols = lists.map(l => Math.ceil(l.length / ROWS)), gap = i => by === 'how' && i < 3 ? 2 : 3; let col = by === 'how' ? 2 : 4; heap.by = by; heap.groups = []; if (focus) focus.x = cam.W < 620 ? 6.9 : by === 'how' ? 7.4 : 8.1;
    lists.forEach((l, g) => { l.sort((a, b) => a.x - b.x); for (let c = 0; c < cols[g]; c++) l.slice(floor(c * l.length / cols[g]), floor((c + 1) * l.length / cols[g])).sort((a, b) => b.z - a.z).forEach((q, r) => { q.goal = (r + 1) * NI + col + c; q.far = null; }); heap.groups.push({ x: spotX(col) + (cols[g] - 1) * CELL / 2, n: l.length, name: GROUPS[by][g] }); col += cols[g] + gap(g); });
    heap.old = stands; stands = heap.groups.flatMap((g, i) => STANDS[by][i].map(([part1, dx, z, s, yaw], j) => ({ part: part1, look: (i * 2 + j * 2) % 6, x: g.x + dx, z: z, s: s, yaw: yaw, k: 0 })));
  }
  // How many steps every spot is away from this figure's place.
  function paces(goal) { const d = new Int16Array(NI * NJ).fill(999), q = [goal]; d[goal] = 0; for (let k = 0; k < q.length; k++) for (const n of beside(q[k])) if (ground[n] && d[n] === 999) { d[n] = d[q[k]] + 1; q.push(n); } return d; }
  function plan() {
    const owner = new Map(), taken = new Map(); crew.forEach(c => { owner.set(c.at, c); c.next = -1; if (!c.far) c.far = paces(c.goal); c.wait = c.at === c.goal ? c.i / 1000 : c.wait + 1; });
    // Within a group it doesn't matter who stands where: if somebody of your own group is in the way and already in place, you take over that place and they walk on to yours.
    for (const c of crew) for (let k = 0; k < ROWS && c.at !== c.goal; k++) { const n = beside(c.at).filter(q => ground[q]).sort((a, b) => c.far[a] - c.far[b])[0], q = owner.get(n); if (!q || q.at !== q.goal || q[heap.by] !== c[heap.by]) break; [c.goal, q.goal, c.far, q.far, q.wait] = [q.goal, c.goal, q.far, c.far, c.wait]; if (c.at !== c.goal) break; }
    const move = (c, from) => {
      const o = beside(c.at).filter(n => ground[n]); o.push(c.at); const score = n => c.far[n] + (owner.has(n) && n !== c.at ? 0.4 : 0) + random() * 0.1; for (const [n] of o.map(n => [n, score(n)]).sort((a, b) => a[1] - b[1])) {
        if (taken.has(n) || n === from) continue; const q = owner.get(n); if (q && q !== c && q.next === c.at) continue; c.next = n; taken.set(n, c); if (q && q !== c && q.next < 0 && !move(q, c.at)) { if (taken.get(n) === c) taken.delete(n); c.next = -1; if (taken.has(n)) continue; continue; } return true;
      }
      c.next = c.at; taken.set(c.at, c); return false;
    };
    for (const c of crew.slice().sort((a, b) => b.wait - a.wait)) if (c.next < 0) move(c, -1);
  }
  function shuffle(dt) {
    for (const c of crew) c.s = ease(c.s, c.to, c.to ? 5 : 14, dt); for (const s of heap.old) s.k = ease(s.k, 0, 14, dt); const clear1 = heap.old.every(s => s.k < 0.04); for (const s of stands) s.k = crew[0].to ? clear1 ? ease(s.k, 1, 7, dt) : 0 : ease(s.k, 0, 14, dt); if (crew[0].at === undefined) return;
    if ((heap.t += dt / STEP) >= 1) { for (const c of crew) c.at = c.next; heap.t = crew.some(c => c.at !== c.goal) ? heap.t % 1 : 1; if (heap.t < 1) plan(); }
    for (const c of crew) { const k = min(1, heap.t), x = mix(spotX(c.at), spotX(c.next), k), z = mix(spotZ(c.at), spotZ(c.next), k), dx = spotX(c.next) - spotX(c.at), dz = spotZ(c.next) - spotZ(c.at), go = c.at !== c.next && heap.t < 1; c.step += hypot(x - c.x, z - c.z) * 11; c.x = x; c.z = z; const to = go ? atan2(dx, dz) : cam.yaw; c.yaw += clamp(wrap(to - c.yaw), -11 * dt, 11 * dt); c.sway = ease(c.sway || 0, go ? 1 : 0, 8, dt); }
  }
  const dismiss = () => { crew.forEach(c => { c.to = c.s = 0; }); stands = []; heap.old = []; heap.by = ''; heap.groups = []; };      // at once, because the next demo may send a shuttle through
  const sorted = () => crew.length && crew.every(c => c.at === c.goal);
  home(); [[11.7, 1.95], [13.35, 1.45], [12.1, 0.85]].forEach(a => addDuck(...a)); rings.length = 0;

  /* ---------- what she can be asked to do ---------- */
  let clock = 0, job = null, now = '', touched = false, paused = false, hold = false, fp = false, rest = 0, talk = 0, viz = null, style = null, focus = null, day = 0;
  let talker = null, clip = null, round = 0, paper = null, glance = 0, flip = 0;      // talker: who the speech bubble belongs to, clip: the quiz clip on screen, paper: the one she is reading
  const opt = { angle: 45, gap: 0, give: 0, sign: 1, learn: 0, cars: 1, sort: 'who' }, tally = { right: 0, all: 0 };
  const stage = root.querySelector('.stage'), bubble = root.querySelector('.bubble'), tags = [...root.querySelectorAll('.tag')], status = root.querySelector('.status'), quiz = root.querySelector('.quiz'), quizText = quiz.querySelector('p'), dot = root.querySelector('.gaze'); let answer = null;
  const hush = () => { bubble.hidden = true; talk = 0; }, say = (s, t = 2.6, by = me) => { talker = by; bubble.textContent = s; bubble.hidden = false; talk = t; bubble.style.width = ''; const line2 = document.createRange(); line2.selectNodeContents(bubble); if (line2.getClientRects().length > 1) bubble.style.width = Math.ceil(line2.getBoundingClientRect().width) + 29 + 'px';      // two lines: no wider than the text
    if (touched) status.textContent = s; };
  function* pause(t) { while ((t -= yield) > 0); }
  function* walk(p, x, z, sp = 0.8, lim = 14) { p.goal = [x, z]; p.sp = sp; p.late = 0; let t = 0; while (p.goal && (t += yield) < lim); p.goal = null; }
  const flash = () => { stage.classList.remove('flash'); void stage.offsetWidth; stage.classList.add('flash'); };
  function* cut(f) { stage.classList.add('cut'); yield* pause(0.28); f(); yield* pause(0.05); stage.classList.remove('cut'); }
  const makeRoom = () => people.forEach(p => { if (p !== me && p.x > 4.3 && p.x < 11.4) { p.goal = [p.x < 7.6 ? 2.9 + random() : 11.8 + random(), side(p) < 0 ? 3.75 : 6.05]; p.late = 0; } });
  // Wait until the shuttles have driven off, but never longer than a few seconds: somebody may be standing in their way.
  function* clearLane(x = 99) { let t = 0; while (shuttles.some(s => s.x < x) && (t += yield) < 6); for (let i = shuttles.length; i--;) if (shuttles[i].x < x) shuttles.splice(i, 1); }
  const heading = (x, z) => { me.turn = atan2(x - me.x, z - me.z); };

  // The quiz clips, all different: the place, the direction, the time of day (a row of HOURS), the traffic and who else is there. side -1 starts at the houses, 1 at the motorway. play(x) gets where a shuttle
  // has to start to be right in front of her after two seconds. Two rounds of three, each with both answers.
  const CLIPS = {
    noon: { yes: true, hour: 2, x: 8, side: -1, angle: 90, pace: 0.75, with: [[8.7, 5.9], [7.1, 6.1]], why: 'The shuttle showed a green sign and slowed down.', play: x => spawn(true, x - 1, 'figure') },
    night: { yes: false, hour: 6, x: 6.7, side: 1, angle: 90, pace: 0.5, with: [[7.6, 3.6], [5.7, 3.8]], why: 'The sign was red, and the shuttle kept its speed.', play: x => spawn(false, x - 1.5, 'figure') },
    ducks: { yes: true, hour: 1, x: 11.6, side: 1, angle: 90, pace: 0.45, with: [[8.6, 6.1]], why: 'The shuttle was waiting for the ducks.', play: () => { spawn(true, 6.6, ''); family.on = true; lineUp(3, [10.66, 4.36]); family.way = TOUR.slice(3); } },
    behind: { yes: false, hour: 4, x: 9.4, side: -1, angle: 45, pace: 0.75, with: [[11.4, 5.9]], why: 'A shuttle came from behind, and she looked over her shoulder.', play: x => spawn(false, x - 2.1, '') },
    gap: { yes: true, hour: 3, x: 5.6, side: -1, angle: 135, pace: 0.75, with: [[3.2, 6.2], [4.6, 5.9]], why: 'One shuttle had just passed, and the next was still far away.', play: x => { spawn(false, x + 2.6, ''); spawn(false, x - 4.4, 'bar'); } },
    convoy: { yes: false, hour: 5, x: 7.4, side: -1, angle: 90, pace: 0.75, with: [[6.5, 3.85], [8.4, 3.85], [7.9, 6]], why: 'Three shuttles in a row, and nobody else went either.', play: x => { spawn(false, x - 1.3, 'bar'); spawn(false, x - 3.6, ''); spawn(false, x - 5.9, 'bar'); } }
  }, ROUNDS = [['noon', 'night', 'ducks'], ['behind', 'gap', 'convoy']];

  const JOBS = {
    // she turns to you and waves
    *hello() {
      focus = { x: me.x, z: me.z, zoom: 3.5, me: true }; makeRoom(); if (edge(me) < 0.5 || me.x < 4 || me.x > 11) yield* walk(me, 7.2, 3.3, 1.2, 9); me.look = null; me.turn = cam.yaw; yield* pause(0.35);
      const lines = ['Hi, I’m Danya!', 'I like taking photos.', 'And travelling, and cooking.', 'Scroll down, I’ll show you my work.']; for (let n = 0; n < lines.length; n++) { say(lines[n], 2.7); let t = 0; while (t < (n ? 3.4 : 2.6)) { const dt = yield; t += dt; me.turn = cam.yaw; const up = n % 3 === 0 && t < 1.9; if (up) me.joy = 0.25; me.arm = ease(me.arm, up ? 1 : 0, 9, dt); me.wag = ease(me.wag, up ? -2.15 + sin(t * 10) * 0.34 : 0, up ? 14 : 9, dt); } } me.arm = me.wag = 0;
    },
    // GazeX: crossing in front of shuttles that come from different angles
    *cross() {
      traffic = false; makeRoom(); shuttles.forEach(s => { s.cruise = 4; }); const k = 1 / Math.tan(opt.angle * PI / 180), cx = 7.2, d = side(me), a = [cx - 1.75 * k, LANE + d * 1.75], b = [cx + 1.75 * k, LANE - d * 1.75];
      focus = { x: cx, z: LANE, zoom: 1.75 }; if (hypot(a[0] - me.x, a[1] - me.z) > 0.15) yield* walk(me, a[0], a[1], 1.5, 8); heading(...b); yield* pause(0.35);
      let t = 0; while (shuttles.some(s => s.x < cx + 1) && (t += yield) < 5); shuttles.length = 0;
      viz = { on: 1 }; me.sp = 0.72; const slant = sin(opt.angle * PI / 180), need = 1.13 / (0.72 * slant) + (opt.give ? 0.5 : 0.1), sign1 = opt.sign ? 'figure' : ''; spawn(opt.give, -1, sign1).study = true; say(opt.angle === 45 ? 'It’s coming from behind me.' : opt.angle === 90 ? 'It’s coming from the side.' : 'I can see it coming.'); let more = opt.gap ? 2 : 0, wait = opt.gap; me.look = [-1, LANE];
      const extra = dt => { if (more && (wait -= dt) < 0) { spawn(opt.give, -1, sign1).study = true; more--; wait = opt.gap; } };
      while (shuttles[0] && shuttles[0].x + 0.72 < cx - 0.4 - need * CRUISE) extra(yield);
      me.look = null; me.goal = b; me.late = 0; let told = 0; t = 0;
      while (me.goal && t < 22) { const dt = yield; t += dt; extra(dt); if (told < 1 && me.held && me.v < 0.3) { told = 1; me.sp = 0.85; say(opt.give ? opt.sign ? 'What does the sign say?' : 'No sign. Is it slowing down?' : opt.sign ? 'Red sign. I’ll let it pass.' : 'No sign. I’ll let it pass.'); } if (told < 2 && me.go && edge(me) < 0) { told = 2; say(opt.give ? opt.sign ? 'Green sign. Thanks!' : 'It stopped. Thanks!' : opt.gap ? 'That gap is big enough.' : 'Now I can go.'); } }
      me.goal = null; me.hopT = 1; me.joy = 0.9; yield* pause(0.8);
    },
    // EgoCross-VLM: two seconds through her eyes, then guess. Three clips a round, each from CLIPS. `yes` is the truth of a clip: her feet (me.plan), the verdict and the score all follow it.
    *guess() {
      traffic = false; focus = { x: me.x, z: me.z, zoom: 2.6, me: true }; me.vrOn = 1; me.turn = 0.5; say('Headset on. You see what I see.', 2); yield* pause(1.9); tally.right = tally.all = 0; const set3 = ROUNDS[round++ % ROUNDS.length];
      for (let n = 0; n < set3.length; n++) {
        const c = CLIPS[set3[n]], yes = c.yes;
        yield* cut(() => {
          hush(); shuttles.length = 0; home(); clip = c; const k = 1 / Math.tan(c.angle * PI / 180), s = sin(c.angle * PI / 180), far = HALF + 0.3 + 2 * c.pace * s, d = c.side;
          people.forEach((p, i) => { if (p === me) return; const to = c.with && c.with[i - 1]; place(p, to ? to[0] : c.x < 7.5 ? 11 + random() * 3 : 1.5 + random() * 3, to ? to[1] : 5.9); p.goal = null; p.go = false; p.rest = 9; p.yaw = side(p) < 0 ? 0 : PI; });
          Object.assign(me, { x: c.x - far * k, z: LANE + d * far, vx: 0, vz: 0, head: 0, eye: 0, go: false, held: false, think: 0, look: null, sp: c.pace, late: 0, turn: null, plan: yes ? '' : 'yield' }); me.goal = [c.x + 1.75 * k, LANE - d * 1.75]; me.yaw = atan2(me.goal[0] - me.x, me.goal[1] - me.z); me.vx = sin(me.yaw) * c.pace; me.vz = cos(me.yaw) * c.pace;
          c.play(c.x - 0.72 - CRUISE * 2); fp = true; stage.classList.add('fp'); quiz.hidden = false; quiz.classList.remove('ask'); quizText.textContent = 'Clip ' + (n + 1) + ' of ' + set3.length; viewYaw = me.yaw;
        });
        yield* pause(2); hold = true; answer = null; quizText.textContent = 'What does she do next?'; quiz.classList.add('ask'); status.textContent = quizText.textContent; while (answer === null) yield;
        hold = false; quiz.classList.remove('ask'); if (yes) { me.plan = 'cross'; me.go = true; me.held = false; } let t = 0; while (t < 1 || (yes && edge(me) > -0.15 && t < 3)) t += yield;      // the verdict comes once you can see it
        const right = yes === (answer === 'cross'); tally.all++; if (right) tally.right++; quizText.textContent = (right ? 'Right, she ' : 'No, she ') + (yes ? 'crossed. ' : 'yielded. ') + c.why; status.textContent = quizText.textContent; t = 0; while (t < 2.8 || (yes && edge(me) < 0 && t < 4)) t += yield;      // and she gets all the way over
      }
      quizText.textContent = 'You got ' + tally.right + ' of ' + tally.all + '.'; yield* pause(1.2); yield* cut(() => { leave(); home(); shuttles.length = 0; }); me.vrOn = 0; me.hopT = 1; say('You got ' + tally.right + ' of ' + tally.all + '! There are more clips.', 3.5); yield* pause(2);
    },
    // Motion Style Transfer, on the street as it is. The forecast learned from the people on the paving (grey trails), so it sends a cyclist onto the paving too, and too slowly.
    // After a few cyclists as examples (blue trails) it stays in the lane, as in Fig. 4 of the paper.
    *wheels(manual) {
      if (!manual) set('learn', 0); traffic = false; shuttles.forEach(s => { s.cruise = 4; }); focus = { x: STREET.x, z: LANE + 0.1, zoom: 1.5, pitch: 0.8 }; yield* clearLane(13);
      const d = side(me) > 0 ? 1 : -1, u = clamp(((clamp(me.x, 4, 11) - STREET.x) * d / STREET.half + 1) * 0.22, 0, 0.44) + (d > 0 ? 0 : 0.5), s = wayAt(u, 0); style = { u: u, lane: 0, know: 0, sp: 0.8, seen: [], manual: !!manual, trails: new Map() }; people.forEach(p => { if (p !== me) p.goal = null; }); yield* walk(me, s[0], s[1], 1.4, 6); me.path = true;
      const move = (p, o, sp, dt) => { o.u += sp * (o.u * 2 % 1 > 0.86 ? 0.7 : 1) * dt / wayPace(o.u, o.lane); const [x, z] = wayAt(o.u, o.lane), [a, b] = wayAt(o.u + 0.008, o.lane); p.v = sp; p.vx = sin(p.yaw) * sp; p.vz = cos(p.yaw) * sp; p.x = x; p.z = z; p.yaw += clamp(wrap(atan2(a - x, b - z) - p.yaw), -8 * dt, 8 * dt); };
      const ride = function* (sp, lane, stop) { for (let t = 0; !stop(t);) { const dt = yield; t += dt; const free = ahead(me); style.sp = ease(style.sp, min(sp, free), free < style.sp ? 14 : 2.5, dt); style.lane = ease(style.lane, lane, 2.2, dt); move(me, style, style.sp, dt); for (const q of style.seen) { q.k = min(1, q.k + dt); q.sp = ease(q.sp ?? 1.9, min(1.9, ahead(q.p)), 9, dt); move(q.p, q, q.sp, dt); } style.know = ease(style.know, opt.learn ? style.seen.filter(q => q.k > 0.9).length / 3 : 0, 1.6, dt); } };
      const drop = () => { style.seen.forEach(q => { q.p.to = 0; q.p.path = false; }); style.seen = []; };
      if (!opt.learn) { say('It learned from people on foot. They keep to the pavement, and so do I.', 4); yield* ride(0.8, 0, t => t > 4.6); } me.ride = 1;
      for (;;) {
        if (!opt.learn) { drop(); say('By bike I take the lane. It still sends me onto the pavement!', 4); yield* ride(1.9, 1, t => opt.learn || (t > 7 && !style.manual)); set('learn', 1); }
        yield* ride(1.9, 1, () => !opt.learn || !people.some(p => p !== me && p.ride >= 0 && p.s > 0.03)); say('Here are a few cyclists to learn from.', 3);      // once any earlier cyclists are gone
        for (let i = 0; i < 3 && opt.learn; i++) { const p = add('bike', ['rider', 'rider2', 'rider3'][i], 0, 0), last = style.seen[style.seen.length - 1], o = { p: p, u: max(style.u + 0.13, last ? last.u + 0.1 : 0), lane: 1, k: 0 }, q = wayAt(o.u + 0.008, 1); [p.x, p.z] = wayAt(o.u, 1); p.yaw = atan2(q[0] - p.x, q[1] - p.z); p.path = true; p.ride = i; style.seen.push(o); yield* ride(1.9, 1, t => t > 1.5 || !opt.learn); }
        if (opt.learn) { say('Now it knows: cyclists stay in the lane.', 3.8); yield* ride(1.9, 1, t => !opt.learn || (t > 10 && !style.manual)); } if (opt.learn) break;
      }
      drop(); me.path = false; me.ride = -1; me.v = 0; style = null; me.hopT = 1; const z = side(me) < 0 ? 3.5 : 6.2; me.go = true; yield* walk(me, me.x, z, 0.9, 3);
    },
    // TwoResNet: the speed at every sensor for the next hour, and what happens to the forecast when somebody brakes
    *jam(car) {
      focus = cam.W < 620 ? { x: sideBySide.matches ? 7.6 : 6.9, z: 13.2, zoom: 1, flat: true, pitch: 0.95 } : { x: 7.3, z: 10.6, zoom: 0.86, flat: true, pitch: 0.95 }; viz = { road: 1 }; jam.age = car ? 9 : 0; jam.t = 0; if (!car) { say('Sensors in the road measure the speed.', 2.8); yield* pause(3.2); say('First the regions, then every sensor: one hour ahead.', 3.4); yield* pause(3.8); }
      const c = car || near2[0].cars.slice().sort((p, q) => abs(p.s - 12) - abs(q.s - 12))[0], d = near2[1].cars.slice().sort((p, q) => abs(p.s - c.s) - abs(q.s - c.s))[0]; c.stop = 6; if (!car) d.stop = 5.6; jam.t = 0.1;
      say('Somebody brakes, and the forecast changes.', 3.4); yield* pause(4); say('The slow speeds move back from sensor to sensor.', 3.6); let t = 0; while ((t += yield) < 14 || !atHome()) if (lanes.some(l => l.cars.some(q => q.stop > 0))) t = min(t, 6);
    },
    // the literature review: every small figure is one experiment, and they sort themselves
    *crowd(manual) {
      if (!manual) set('sort', 'who'); people.forEach(p => { if (p !== me) p.to = 0; }); focus = { x: cam.W < 620 ? 7.3 : 8.4, z: 4.7, zoom: 1.4 };
      if (opt.sort !== 'gap') {
        traffic = false; shuttles.forEach(s => { s.cruise = 4; }); const late = crew.every(c => c.s < 0.1); if (late) { say('I read 99 experiments for this review.', 3.4); yield* clearLane(); let w = 0; while (family.on && (w += yield) < 6); if (family.on) home(); me.go = true; yield* walk(me, 12.6, 3.75, 1.7, 9); while (people.some(p => p !== me && p.s > 0.05)) yield; scatter(); } crew.forEach(c => { c.to = 1; }); me.turn = cam.yaw; if (late) yield* pause(0.7);
        for (;;) { gather(opt.sort); let w = 0; while (!sorted() && (w += yield) < 9); say({ who: 'Nine in ten only studied people on foot.', how: 'About two in three used virtual reality. So do I!', car: 'Nearly all of them tested a car.' }[opt.sort], 8); let t = 0; while ((t += yield) < 9 || manual); if (opt.sort === 'car') break; set('sort', { who: 'how', how: 'car' }[opt.sort]); }
        set('sort', 'gap');
      }
      heap.by = ''; heap.groups = []; crew.forEach(c => { c.to = 0; }); while (crew.some(c => c.s > 0.05)) yield; dismiss(); traffic = true; due = 0.5; focus = { x: 7.5, z: LANE, zoom: 1.15 }; say('So what is missing? A real street!', 3.2); yield* pause(1); for (const w of ['kid', 'rider', 'bot', 'bun', 'rider2', 'tall', 'dark', 'bot', 'grey', 'rider3']) { if (people.length < 15) join(w); yield* pause(0.35); } yield* pause(2.4); say('Many people and vehicles, all at once.', 3.6); let t = 0; while ((t += yield) < 14 || !atHome());
    },
    // the papers: she walks into the library, sits down and reads along with you
    *library() {
      const [sx, sz] = LIB.seat; focus = { x: 7.62, z: 1.3, zoom: 2.75, pitch: 0.56, shift: 0.07 }; me.path = true; me.ride = -1;
      const go = function* (x, z) { for (;;) { const dt = yield, dx = x - me.x, dz = z - me.z, d = hypot(dx, dz), v = min(1, d * 6); if (d < 0.03) { me.v = 0; return; } me.v = v; me.vx = dx / d * v; me.vz = dz / d * v; me.x += me.vx * dt; me.z += me.vz * dt; me.yaw += clamp(wrap(atan2(dx, dz) - me.yaw), -9 * dt, 9 * dt); } };
      if (me.sit < 0.5) { yield* go(7.58, 2.35); yield* go(sx, sz + 0.4); me.vx = me.vz = 0; while (abs(wrap(cam.yaw * 0.7 - me.yaw)) > 0.04) { const dt = yield; me.yaw += clamp(wrap(cam.yaw * 0.7 - me.yaw), -6 * dt, 6 * dt); } me.sitTo = 1; while (me.z > sz + 0.07) { const dt = yield; me.z = max(sz + 0.06, me.z - 0.9 * dt); } }
      focus.zoom = 3.7; focus.z = cam.W < 620 ? 0.3 : 1.12; yield* pause(0.35); if (paper) tell(); else say('Shh. This is the library.', 4); for (;;) { const dt = yield; me.nod = ease(me.nod, glance > 0 ? 0 : 1, 7, dt); if (glance > 0) { glance -= dt; me.joy = max(me.joy, 0.1); } flip = max(0, flip - 1.8 * dt); }
    },
    *ducks() {
      focus = { x: 10.4, z: LANE - 0.3, zoom: 1.7 }; if (!family.on) { family.on = true; family.way = TOUR.slice(); } if (!shuttles.some(s => s.x < 8)) spawn(true, 1.5);
      heading(10.5, 3.5); me.look = null; say('Ducks have right of way.', 3); let t = 0; while (family.on && family.way.length > 9 && (t += yield) < 18) me.look = [family.all[0].x, family.all[0].z]; say('Thank you for waiting.'); yield* pause(2.2); me.look = null;
    },
    *stroll(x, z) { let g = [clamp(x, 0.5, TW - 0.5), clamp(z, zMin(x), 6.95)]; if (abs(g[1] - LANE) < HALF + 0.2) g[1] = LANE + (g[1] < LANE ? -1 : 1) * (HALF + 0.25); for (const [a, b, r] of blocks) { const d = hypot(g[0] - a, g[1] - b) || 0.01; if (d < r + 0.3) { g = [a + (g[0] - a) / d * (r + 0.3), b + (g[1] - b) / d * (r + 0.3)]; if (g[1] > 6.95) g = [a, b - r - 0.3]; if (g[1] < zMin(g[0])) g = [a, b + r + 0.3]; } } viz = { on: 1, quiet: true }; yield* walk(me, g[0], g[1], 1.05, 16); }
  };
  function join(w, x, z) { const p = add(w === 'bot' ? 'bot' : w.startsWith('rider') ? 'bike' : 'walk', w === 'bot' ? 'bun' : w, 0, 0); place(p, x ?? (random() < 0.5 ? 0.6 : 14.2), z ?? pick([3.6, 5.9, 6.4])); if (w === 'rider2') p.ride = 1; return p; }
  const LOCALS = [['bun', 3.1, 3.9], ['tall', 9.6, 6.2], ['grey', 12.6, 3.8], ['dark', 5.2, 6.3]]; LOCALS.forEach(a => { join(...a).s = 1; });

  function leave() { fp = false; clip = null; hold = false; me.plan = ''; stage.classList.remove('fp', 'cut'); quiz.hidden = true; dot.hidden = true; if (edge(me) < 0.1) { me.go = true; } }
  // Tell the line about the paper you are reading: she looks up from the book and turns a page.
  function tell() { if (now !== 'library' || me.sitTo < 1 || !paper) return; say(paper.dataset.say, 1e9); glance = 3.4; flip = 1; }
  function ask(name, ...a) {
    leave(); hush(); viz = style = focus = null; traffic = true; due = min(due, 3); Object.assign(me, { path: false, ride: -1, vrOn: 0, look: null, goal: null, turn: null, sp: 0.8, arm: 0, wag: 0 });
    if (name !== 'library') { me.sit = me.sitTo = me.nod = 0; if (me.z < 2.1) { me.x = LIB.seat[0]; me.z = 2.4; } } if (name !== 'crowd') { dismiss(); LOCALS.forEach(a => { if (!people.some(p => p.name === a[0] && p.to)) join(...a); }); } if (!atHome() || name !== 'ducks') people.forEach(p => { if (p !== me && p.path) { p.path = false; p.to = 0; } }); shuttles.forEach(s => { s.cruise = CRUISE; });
    if (name !== 'crowd' && name !== 'stroll') { const kept = new Set(); people.forEach(p => { if (p === me || !p.to) return; if (LOCALS.some(a => a[0] === p.name) && !kept.has(p.name)) kept.add(p.name); else p.to = 0; }); }      // only the four locals stay
    now = name; job = JOBS[name](...a); rest = 0; settle = 0;      // a click right after arriving wins over the chapter's own demo
    if (name !== 'stroll' && atHome()) { explain(name); document.querySelectorAll('.asks [data-ask]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ask === name)); root.querySelectorAll('[data-for]').forEach(e => { e.hidden = e.dataset.for !== name; }); }
  }
  document.querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => { touched = true; loops = 9; ask(b.dataset.ask); }));
  const set = (k, v) => { opt[k] = isNaN(v) ? v : +v; root.querySelectorAll('[data-opt="' + k + '"]').forEach(o => o.setAttribute('aria-pressed', o.value === String(v))); };
  root.querySelectorAll('[data-opt]').forEach(b => b.addEventListener('click', () => { touched = true; loops = 9; const k = b.dataset.opt; set(k, b.value); if (k === 'cars') { if (now !== 'jam' || !job) { ask('jam', lanes[2].cars[0]); lanes[2].cars[0].stop = 0; } say(['Hardly anyone.', 'Busy.', 'Rush hour!'][opt.cars], 2); } else if (k === 'learn') { if (now === 'wheels' && job && style) style.manual = true; else ask('wheels', true); } else if (k === 'sort') ask('crowd', true); else ask('cross'); }));
  const brake = () => { const l = lanes[2 + floor(random() * 2)], c = l.cars.slice().sort((p, q) => abs(p.s - 13) - abs(q.s - 13))[0]; if (now === 'jam' && job) { c.stop = 6; jam.t = 0.1; jam.age = max(jam.age, 9); const d = lanes[l === lanes[2] ? 3 : 2].cars.slice().sort((p, q) => abs(p.s - c.s) - abs(q.s - c.s))[0]; d.stop = 5.4; say(pick(['Oops. The forecast just changed.', 'Everyone behind has to brake too.', 'Watch the red move back.']), 2.6); } else ask('jam', c); };
  // A photo of whatever is on the stage right now, dropped on top like a print.
  function snap() {
    const isle = fly > 0.5 && window.isles, from = isle ? stage.querySelector('.isles') : cv; if (isle) isle.draw(); else paint();
    const a = min(from.width, from.height), c = document.createElement('canvas'); c.width = c.height = 640; c.getContext('2d').drawImage(from, (from.width - a) / 2, (from.height - a) / 2, a, a, 0, 0, 640, 640); flash();
    const f = document.createElement('a'), i = new Image(), s = document.createElement('span'); i.src = f.href = c.toDataURL('image/jpeg', 0.9); i.alt = 'Your photo of the ' + (isle ? 'islands' : 'town'); f.download = isle ? 'faroe-islands.jpg' : 'town-square.jpg'; f.className = 'print'; s.textContent = isle ? 'Faroe Islands' : 'The square, ' + clockAt(posNow); f.title = 'Save this photo'; f.append(i, s); f.style.rotate = (random() * 10 - 5).toFixed(1) + 'deg';
    const old = stage.querySelectorAll('.print'); if (old.length > 2) old[0].remove(); stage.append(f); setTimeout(() => f.classList.add('gone'), 9000); setTimeout(() => f.remove(), 9700);
  }
  const DO = { photo: snap, brake: brake, wave: () => ask('hello') };
  root.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', () => { touched = true; DO[b.dataset.do](); }));
  quiz.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { answer = b.value; }));
  root.querySelector('[data-pause]').addEventListener('click', e => { paused = !paused; e.target.textContent = paused ? 'Play' : 'Pause'; });

  /* ---------- drawing ---------- */
  const VS = '#version 300 es\nin vec3 aP;in vec3 aN;in vec4 aC;uniform mat4 uVP,uM,uL;out vec3 vW,vN,vS;out vec4 vC;void main(){vec4 w=uM*vec4(aP,1.);vW=w.xyz;vN=mat3(uM)*aN;vC=aC;vS=(uL*w).xyz*.5+.5;gl_Position=uVP*w;}';
  const FS = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;in vec3 vW,vN,vS;in vec4 vC;uniform sampler2D uMap;uniform sampler2DShadow uSh;uniform vec3 uSun,uEye,uS,uA,uB;uniform vec4 uFog;uniform float uN;out vec4 o;const vec3 L[5]=vec3[5](' + [...LAMPS.map(l => [l[0], 1.25, l[1]]), [7.62, 1.35, 1.2]].map(l => 'vec3(' + l.map(v => v.toFixed(2)) + ')').join() + ');'      // the four street lamps and the light in the library
    + 'void main(){if(vC.a>1.5){o=vec4(vC.rgb,1.);return;}vec3 n=normalize(vN);float m=texture(uMap,vW.xz/vec2(15.,10.4)).r,d=max(dot(n,uSun),0.),s=0.;vec2 e=vec2(.0005,.0011);s+=texture(uSh,vec3(vS.xy+e.xy,vS.z-.0042));s+=texture(uSh,vec3(vS.xy+vec2(-e.y,e.x),vS.z-.0042));s+=texture(uSh,vec3(vS.xy-e.xy,vS.z-.0042));s+=texture(uSh,vec3(vS.xy+vec2(e.y,-e.x),vS.z-.0042));s*=.25;'
    + 'float ao=mix(1.-.34*m,1.,clamp(vW.y*2.2,0.,1.));vec3 a=mix(uA,uB,n.y*.5+.5)*ao+d*s*uS;if(uN>.02)for(int i=0;i<5;i++){vec3 v=L[i]-vW;float q=dot(v,v);a+=vec3(1.,.70,.36)*uN*(i>3?.62:1.)*max(dot(n,v/sqrt(q))*.85+.15,0.)*1.5/(1.+q*.75)*step(.02,q);}vec3 c=vC.rgb*a;if(vC.a>.25&&vC.a<.8){float t=(vC.a-.3)/.4*.8;c=mix(c,vec3(1.,.80,.42),smoothstep(t+.05,t+.16,uN));}o=vec4(mix(c,uFog.rgb,uFog.a*smoothstep(9.,34.,distance(vW,uEye))),1.);}';
  const VS2 = '#version 300 es\nin vec3 aP;in vec4 aC;uniform mat4 uVP;out vec4 vC;void main(){vC=aC;gl_Position=uVP*vec4(aP,1.);}', FS2 = '#version 300 es\nprecision mediump float;in vec4 vC;out vec4 o;void main(){o=vC;}';
  const VS3 = '#version 300 es\nin vec3 aP;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1.);}', FS3 = '#version 300 es\nprecision mediump float;void main(){}';
  function program(v, f) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } ['aP', 'aN', 'aC'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p: p, u: u }; }
  const main = program(VS, FS), flat = program(VS2, FS2), depth = program(VS3, FS3);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
  [[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); });
  const vao2 = gl.createVertexArray(), buf2 = gl.createBuffer(); gl.bindVertexArray(vao2); gl.bindBuffer(gl.ARRAY_BUFFER, buf2); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12);
  verts.length = 0; idx.length = 0;
  const small = matchMedia('(pointer: coarse)').matches, SH = small ? 1024 : 2048;
  const map = gl.createTexture(), mapData = new Uint8Array(N); for (let i = 0; i < N; i++) mapData[i] = 255 * clamp(1 - clear[i] / 0.35, 0, 1);
  gl.bindTexture(gl.TEXTURE_2D, map); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GW, GH, 0, gl.RED, gl.UNSIGNED_BYTE, mapData);
  const [[shTex, fbo], [, still]] = [0, 1].map(() => {
    const tex = gl.createTexture(), fb = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SH, SH);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return [tex, fb];
  });
  const SKY = [0.77, 0.91, 0.96];

  /* ---------- the day goes by as you scroll ---------- */
  // One row per chapter: sky, sunlight, light from the sides and from above, how dark it is, camera turn, clock.
  const HOURS = [
    ['#ffd970', [0.50, 0.45, 0.36], [0.60, 0.57, 0.60], [0.68, 0.68, 0.72], 0, -0.28, 540],
    ['#ffe6a3', [0.50, 0.46, 0.38], [0.60, 0.58, 0.60], [0.68, 0.68, 0.72], 0, 0, 615],
    ['#b4e0f0', [0.52, 0.49, 0.44], [0.58, 0.60, 0.65], [0.66, 0.69, 0.75], 0, 0.34, 750],
    ['#ffcd94', [0.58, 0.44, 0.28], [0.60, 0.55, 0.57], [0.68, 0.63, 0.66], 0, 0.1, 990],
    ['#f69a78', [0.62, 0.36, 0.18], [0.54, 0.45, 0.54], [0.62, 0.52, 0.60], 0.16, -0.1, 1065],
    ['#64548f', [0.24, 0.20, 0.30], [0.42, 0.37, 0.56], [0.47, 0.43, 0.64], 0.62, -0.22, 1170],
    ['#1e2850', [0.12, 0.14, 0.24], [0.26, 0.27, 0.45], [0.31, 0.33, 0.54], 1, -0.22, 1320],
    ['#24557a', [0.12, 0.14, 0.24], [0.26, 0.27, 0.45], [0.31, 0.33, 0.54], 1, 0.2, 1320],
    ['#1a2246', [0.12, 0.14, 0.24], [0.29, 0.30, 0.47], [0.34, 0.36, 0.56], 1, -0.24, 1365]
  ].map(r => [hex(r[0]), ...r.slice(1)]);
  const chapters = [...root.querySelectorAll('[data-chapter]')], FAR = chapters.findIndex(c => c.dataset.chapter === 'faroe'), HOME = chapters.findIndex(c => c.dataset.chapter === 'town'), papers = [...root.querySelectorAll('[data-say]')], signs = [...stage.querySelectorAll('.line a')], shuttleSign = stage.querySelector('.line .rider'), time = stage.querySelector('.line time'); let edges = [], ends = [0, 1], here = 0, pos = 0, posNow = 0, fly = 0, settle = 0, loops = 0, shown = '';
  const mixRow = p => { const i = min(HOURS.length - 2, floor(p)), t = p - i, a = HOURS[i], b = HOURS[i + 1]; return a.map((v, k) => Array.isArray(v) ? v.map((w, j) => mix(w, b[k][j], t)) : mix(v, b[k], t)); }, clockAt = p => { const m = Math.round(mixRow(p)[6] / 5) * 5; return String(floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  let light = mixRow(0), bg = light[0];      // light: how the town is lit, bg: the colour of the page
  const sideBySide = matchMedia('(min-width: 60.01rem), (min-aspect-ratio: 11/10)');      // the same rule as in style.css
  const atHome = () => here === HOME; let hover = null;      // on the chapter where you choose the demo yourself
  function measure() { const y = scrollY; edges = chapters.slice(1).map(e => e.getBoundingClientRect().top + y); const l = chapters[chapters.length - 1].getBoundingClientRect(); ends = [0, l.bottom + y]; scrolled(); }
  function scrolled() {
    if (!edges.length) return; const vh = innerHeight, wide = sideBySide.matches, y = scrollY + (wide ? vh * 0.5 : vh * 0.74), w = vh * (wide ? 0.62 : 0.4); let i = 0; while (i < edges.length && y > edges[i]) i++;
    const lo = i ? edges[i - 1] : -1e9, hi = i < edges.length ? edges[i] : 1e9, t = y - lo < w / 2 ? (y - lo) / w - 0.5 : hi - y < w / 2 ? 0.5 - (hi - y) / w : 0; pos = clamp(i + (t < 0 ? -0.5 + smoothT(t + 1) - 0.5 + 0 : t > 0 ? smoothT(t) : 0), 0, chapters.length - 1);
    const now1 = chapters[i].dataset.chapter; if (i !== here && now1 === 'library') { me.path = false; me.sit = me.sitTo = 0; me.x = 7.2; me.z = 3.5; me.goal = null; me.yaw = PI; }
    if (i !== here) { here = i; settle = 0.32; loops = 0; if (fp || quiz.hidden === false) { job = null; leave(); me.vrOn = 0; } hush(); focus = null; viz = null; root.dataset.at = chapters[i].dataset.chapter; signs.forEach((a, k) => k === i ? a.setAttribute('aria-current', 'step') : a.removeAttribute('aria-current')); }
    let p = null; if (now1 === 'library') { const b = wide ? vh * 0.55 : stage.getBoundingClientRect().bottom + 90; if (!hover) for (const e of papers) if (e.getBoundingClientRect().top <= b) p = e; } open(hover || p, now1 === 'library'); if (calm) pose(now1);
  }
  // The paper next to the reading line, or the one you point at, is the one in her hands.
  function open(p, on) { papers.forEach(e => e.classList.toggle('on', on && e === p)); if (on && p && p !== paper) { paper = p; tell(); } }
  papers.forEach(e => { e.addEventListener('pointerenter', v => { if (v.pointerType === 'mouse') { hover = e; open(e, here === chapters.length - 1); } }); e.addEventListener('pointerleave', () => { hover = null; }); e.addEventListener('focusin', () => { hover = e; open(e, here === chapters.length - 1); }); e.addEventListener('focusout', () => { hover = null; }); });
  for (const k of ['wheel', 'touchmove']) addEventListener(k, () => { hover = null; }, { passive: true });
  function pose(name) {                                                            // reduced motion: no walking, just the right picture
    const on = name === 'library'; if (on === (now === 'library')) return; job = null; now = on ? 'library' : ''; focus = on ? { x: 7.62, z: 1.3, zoom: 2.75, pitch: 0.56, shift: 0.07 } : null; me.path = on; me.sit = me.sitTo = me.nod = on ? 1 : 0; me.x = on ? LIB.seat[0] : 7.2; me.z = on ? LIB.seat[1] + 0.06 : 3.4; me.yaw = 0.15; hush(); if (on) tell();
  }
  // 0 to 0.5 on this side of a border and 0.5 to 1 on the other, slow at both ends
  const smoothT = t => t * t * (3 - 2 * t);
  addEventListener('scroll', scrolled, { passive: true });
  function travel(dt) {
    posNow = calm ? pos : abs(pos - posNow) > 1.2 ? mix(pos, posNow, 0.8) : ease(posNow, pos, 7, dt); if (abs(pos - posNow) < 0.0005) posNow = pos; light = mixRow(posNow); bg = light[0]; if (clip) light = mixRow(clip.hour); const last = chapters.length - 1; fly = clamp(1 - abs(posNow - FAR), 0, 1);
    if (fly > 0 && window.isles) { const k = clamp(fly * 2 - 0.9, 0, 1); bg = bg.map((v, i) => mix(v, window.isles.sea[i], k)); }
    const css = bg.map(v => Math.round(v * 255)).join() + '|' + posNow.toFixed(3); if (css !== shown) { shown = css; root.style.setProperty('--sky', 'rgb(' + css.split('|')[0] + ')'); root.style.setProperty('--fly', fly.toFixed(3)); root.style.setProperty('--stars', clamp(light[4] * 1.6 - 0.6 - fly * 2, 0, 1).toFixed(2)); root.classList.toggle('dark', bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11 < 0.5); if (shuttleSign) shuttleSign.style.setProperty('--at', (posNow / last).toFixed(4)); root.dispatchEvent(new CustomEvent('travel', { detail: fly })); }
    if (time) { const s = fly > 0.5 ? '' : clockAt(clip ? clip.hour : posNow); if (time.textContent !== s) time.textContent = s; }
    if (settle > 0 && (settle -= dt) <= 0 && !calm) arrive();
  }
  function arrive() { const name = chapters[here].dataset.chapter; if (name === 'faroe') { job = null; focus = style = viz = null; traffic = true; dismiss(); return; } if (name === 'town') lineup = 0; ask(name === 'town' ? 'cross' : name); }

  // Orthographic camera from a target point, right/up/forward axes and scales.
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const ortho = (C, r, u, f, kx, ky, kz, ox, oy) => new Float32Array([r[0] * kx, u[0] * ky, f[0] * kz, 0, r[1] * kx, u[1] * ky, f[1] * kz, 0, r[2] * kx, u[2] * ky, f[2] * kz, 0, ox - dot3(r, C) * kx, oy - dot3(u, C) * ky, -dot3(f, C) * kz, 1]);
  const sunDir = (() => { const v = [0.4, 1, 0.8], l = hypot(...v); return v.map(a => a / l); })();
  const LVP = (() => { const f = sunDir.map(a => -a), l = hypot(f[2], f[0]), r = [-f[2] / l, 0, f[0] / l], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; return ortho([7.5, 0.4, 5.2], r, u, f, 1 / 9.3, 1 / 7.6, 1 / 11, 0, 0); })();
  const cam = { yaw: 0.42, yawT: 0.42, pitch: 0.72, zoom: 1, ppu: 50, W: 1, H: 1, r: null, u: null }, eye = [0, 0, 0];
  let VP, scale = 1, patience = 300, viewYaw = 0;
  function camera(dt) {
    if (fp) {
      viewYaw += wrap(me.yaw + me.head * 0.92 + me.eye * 0.25 - viewYaw) * (1 - exp(-10 * dt)); const q = cam.H < 420 ? 0.2 : 0.1, r = [-cos(viewYaw), 0, sin(viewYaw)], u = [sin(viewYaw) * sin(q), cos(q), cos(viewYaw) * sin(q)], f = [sin(viewYaw) * cos(q), -sin(q), cos(viewYaw) * cos(q)], k = cam.W > cam.H ? 1.05 / 1 : 1.0, kx = cam.W > cam.H ? k : k * 1.15, ky = kx * cam.W / cam.H, n = 0.05, z = 90, A = (z + n) / (z - n), B = -2 * z * n / (z - n);
      eye[0] = me.x; eye[1] = 0.72 + abs(sin(me.step)) * 0.012 * min(1, me.v); eye[2] = me.z; cam.r1 = r; cam.u1 = u; const a = dot3(r, eye), b = dot3(u, eye), c = dot3(f, eye); VP = new Float32Array([r[0] * kx, u[0] * ky, f[0] * A, f[0], r[1] * kx, u[1] * ky, f[1] * A, f[1], r[2] * kx, u[2] * ky, f[2] * A, f[2], -a * kx, -b * ky, -c * A + B, -c]); return;
    }
    cam.pitch = ease(cam.pitch, focus && focus.pitch && !fly ? focus.pitch : 0.72, 3, dt); const y = cam.yaw = ease(cam.yaw, (focus && focus.flat ? cam.yawT * 0.35 : cam.yawT) + light[5], 6, dt), p = cam.pitch, r = [cos(y), 0, -sin(y)], u = [-sin(y) * sin(p), cos(p), -cos(y) * sin(p)], f = [-sin(y) * cos(p), -sin(p), -cos(y) * cos(p)];
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const x of [0, TW]) for (const z of [0.4, TD]) for (const h of [-0.35, z < 1 && x < 1 ? 2.6 : z < 1 ? 1.4 : 0.1]) { const s = x * r[0] + z * r[2], t = x * u[0] + h * u[1] + z * u[2]; a0 = min(a0, s); a1 = max(a1, s); b0 = min(b0, t); b1 = max(b1, t); }
    const narrow = cam.W < 620, fit = min(cam.W * (narrow ? 1.35 : 0.985) / (a1 - a0), cam.H * 0.97 / (b1 - b0)), bump = sin(PI * (posNow % 1)), zoom = calm && !(focus && focus.pitch) ? 1.1 : fly > 0 ? mix(1, 0.45, fly) : focus ? focus.zoom * (narrow ? focus.flat ? sideBySide.matches ? 0.62 : 0.72 : now === 'crowd' ? heap.by ? 0.8 : 1 : now === 'wheels' ? 0.86 : 1.25 : 1) : now === 'stroll' && job ? (narrow ? 1.5 : 1.15) : 1;
    cam.zoom = ease(cam.zoom, max(fly > 0 ? 0.4 : focus && focus.flat ? 0.6 : 0.86, zoom * (1 - 0.45 * bump)), bump > 0.05 ? 5 : 2, dt); cam.ppu = fit * cam.zoom; const g = focus && !focus.me ? focus : me, k = focus && focus.flat ? 1 : clamp((cam.zoom - 1) * 2.4, narrow ? 0.7 : 0, 1) * 0.92, aside = focus && focus.shift && !narrow && cam.W > 900 ? focus.shift * cam.W / cam.ppu : 0, ms = (a0 + a1) / 2, mt = (b0 + b1) / 2, rs = g.x * r[0] + g.z * r[2], rt = g.x * u[0] + 0.45 * u[1] + g.z * u[2];
    cam.s = ease(cam.s ?? mix(ms, rs, k), mix(ms, rs, k) - aside, 3, dt); cam.t = ease(cam.t ?? mix(mt, rt, k * 0.8), mix(mt, rt, k * 0.8) + fly * 11, 3, dt); cam.r = r; cam.u = u; cam.f = f;
    const kx = 2 * cam.ppu / cam.W, ky = 2 * cam.ppu / cam.H; VP = ortho([0, 0, 0], r, u, f, kx, ky, 1 / 30, -cam.s * kx, -cam.t * ky); VP[14] = 0.3;
  }
  const toScreen = (x, y, z) => { const w = VP[3] * x + VP[7] * y + VP[11] * z + VP[15]; return [(0.5 + 0.5 * (VP[0] * x + VP[4] * y + VP[8] * z + VP[12]) / w) * cam.W, (0.5 - 0.5 * (VP[1] * x + VP[5] * y + VP[9] * z + VP[13]) / w) * cam.H, w]; };
  function toFloor(px, py) { const s = (px - cam.W / 2) / cam.ppu + cam.s, t = (cam.H / 2 - py) / cam.ppu + cam.t, [a, , b] = cam.r, [c, , d] = cam.u, D = a * d - b * c; return [(s * d - b * t) / D, (a * t - c * s) / D]; }

  let list, ov, baked = false, notes; const small2 = new Set([P.eyes, P.shut, P.joy, P.go, P.stay, P.barGo, P.barStay, P.strip, P.brake, P.feet, beyond]);             // too small or flat to cast a shadow
  const put = (p, m) => list.push([p, m instanceof Float32Array ? m : new Float32Array(m)]), tri = (a, b, c, col, al) => { for (const p of [a, b, c]) ov.push(p[0], p[1], p[2], col[0], col[1], col[2], al); };
  const BLUE = [0.13, 0.36, 0.9], GREY = [0.25, 0.24, 0.28], RED = [0.86, 0.15, 0.15], WHITE = [1, 1, 1];
  function ribbon(a, b, w, col, al) { const dx = b[0] - a[0], dz = b[2] - a[2], l = hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2, p = [a[0] + nx, a[1], a[2] + nz], q = [a[0] - nx, a[1], a[2] - nz], r = [b[0] + nx, b[1], b[2] + nz], s = [b[0] - nx, b[1], b[2] - nz]; tri(p, q, r, col, al); tri(q, s, r, col, al); }
  function disc(x, y, z, r, col, al, hole = 0) { for (let i = 0; i < 16; i++) { const a = i / 8 * PI, b = (i + 1) / 8 * PI, p = [x + cos(a) * r, y, z + sin(a) * r], q = [x + cos(b) * r, y, z + sin(b) * r]; if (hole) { const c = [x + cos(a) * hole, y, z + sin(a) * hole], d = [x + cos(b) * hole, y, z + sin(b) * hole]; tri(p, q, c, col, al); tri(q, d, c, col, al); } else tri([x, y, z], p, q, col, al); } }
  const quad = (x0, z0, x1, z1, y, col, al) => { tri([x0, y, z0], [x1, y, z0], [x1, y, z1], col, al); tri([x0, y, z0], [x1, y, z1], [x0, y, z1], col, al); };

  const fade3 = (a, b, c, col, p, q, r) => { [[a, p], [b, q], [c, r]].forEach(([v, al]) => ov.push(v[0], v[1], v[2], col[0], col[1], col[2], al)); }, WARM = [1, 0.82, 0.48];
  function halo(x, y, z, r, col, al) { const R = fp ? cam.r1 : cam.r, U = fp ? cam.u1 : cam.u; if (!R) return; for (let i = 0; i < 14; i++) { const p = i / 7 * PI, q = (i + 1) / 7 * PI, at = a => [0, 1, 2].map(k => [x, y, z][k] + (R[k] * cos(a) + U[k] * sin(a)) * r); fade3([x, y, z], at(p), at(q), col, al, 0, 0); } }
  // Two headlights at (x, y, z ± gap) shining towards d: a glow at each lamp, a shaft of light down to the road, and a pool that starts where the shaft lands.
  function beam(x, y, z, gap, d, len, al) {
    if (al < 0.01) return; const n = gap > 0.2 ? 7 : 4, near = y * 1.15, X = v => clamp(x + d * v, 0, TW);
    for (const s of [-1, 1]) {
      const row = i => { const t = i / n, v = near + (len - near) * t, c = z + s * (gap + 0.03 * v), h = 0.035 + 0.15 * v; return [[X(v), 0.03, c - h], [X(v), 0.03, c], [X(v), 0.03, c + h], al * min(1, i / 1.5) * pow(1 - t, 1.2)]; };
      for (let i = 0; i < n; i++) { const a = row(i), b = row(i + 1); for (const e of [0, 2]) { fade3(a[1], b[1], b[e], WARM, a[3], b[3], 0); fade3(a[1], b[e], a[e], WARM, a[3], 0, 0); } }
      const lamp = [x, y, z + s * gap]; for (const i of [1, 3]) { const f = row(i); for (const e of [0, 2]) fade3(lamp, f[1], f[e], WARM, al * 0.55, al * 0.12, 0); } halo(x + d * 0.01, y, z + s * gap, y * 0.45, WARM, al * 1.5);
    }
  }
  function nightlife() {
    const n = light[4]; if (n < 0.05) return;
    if (n > 0.5 && cam.f && !fp) for (let i = 0; i < 70; i++) { const a = (i * 0.618034 % 1 - 0.5) * cam.W / cam.ppu + cam.s, b = (0.5 - i * 0.7548777 % 1) * cam.H / cam.ppu + cam.t, k = (i % 5 ? 1.4 : 2.4) / cam.ppu, al = (n - 0.5) * 2 * (0.55 + 0.45 * sin(clock * 1.3 + i * 2)), p = (u, v) => [0, 1, 2].map(j => cam.r[j] * (a + u * k) + cam.u[j] * (b + v * k) + cam.f[j] * 24); tri(p(-1, 0), p(0, -1), p(1, 0), WHITE, al); tri(p(-1, 0), p(1, 0), p(0, 1), WHITE, al); }
    for (const [x, z] of LAMPS) { halo(x, 1.3, z, 0.62, WARM, 0.55 * n); } if (!fp) halo(7.96, 0.47, 0.98, 0.34, WARM, 0.6 * n);
    for (const s of shuttles) beam(s.x + 0.7, 0.28, LANE, 0.24, 1, 2.5, 0.62 * n * edgeFade(s.x, 0.55)); for (const l of lanes) for (const c of l.cars) { const x = carX(l, c), k = edgeFade(x, 0.4) * (c.k ?? 1); beam(x + l.dir * 0.392, 0.15, l.z, 0.11, l.dir, 1.2, 0.55 * n * k); }
  }
  function drawPerson(p) {
    if (p.s < 0.02 || (fp && p === me)) return;
    if (p.kind === 'bot') { put(P.courier, chain(T(p.x, 0, p.z), RY(p.yaw), S(p.s))); return; }
    const w = p.who, K = 0.88 * p.s * w.size, on = p.up, amp = clamp(p.v / 0.8, 0, 1.3) * (1 - on * 0.4), run = clamp(p.v - 1, 0, 1) * (1 - on), sw = sin(p.step), LEG = 0.257, reach = p.reach * (1 - on) / max(0.3, K), feet = [0, PI].map(q => footfall(p.step + q, reach)), low = feet.find(f => f[1] === 0) || feet[0];
    const B = chain(T(p.x, p.hop - (1 - on) * (LEG - sqrt(LEG * LEG - low[0] * low[0]) + 0.005) * K, p.z), RY(p.yaw), S(K));
    if (p.ride >= 0) { const m = chain(T(p.x, 0, p.z), RY(p.yaw - PI / 2), S(K * 1.08 * max(0.02, on))); put(P.bikes[p.ride], chain(m, RY(PI / 2))); for (const s of [-0.27, 0.27]) put(P.tyre, chain(m, T(s, 0.19, 0), RZ(-(p.roll || 0)))); put(P.crank, chain(m, T(-0.03, 0.21, 0), RY(PI / 2), RX(p.step))); }
    const body = chain(B, T(0, on * 0.235, -on * 0.09), T(0, 0.27, 0), RX(on * 0.2 + run * 0.16), T(0, -0.27, 0));
    [-1, 1].forEach((s, i) => { const [ahead, high] = feet[i], py = 1.08 * (0.21 + s * 0.038 * cos(p.step)) - 0.477, pz = 1.08 * (-0.03 + s * 0.038 * sw) + 0.09;      // on a bike: from the hip to the pedal
      put(w.leg, chain(B, T(s * 0.062, 0.262 + on * 0.215 + high * p.lift * (1 - on), -on * 0.09), RY(p.rel * (1 - on) + s * 0.12 * p.sit), RX(on * atan2(-pz, -py) - (1 - on) * (1 - p.sit) * Math.asin(clamp(ahead / LEG, -0.95, 0.95)) - 1.42 * p.sit), RY(-p.rel * (1 - on)), S(1, mix(1, hypot(py, pz) / 0.25, on), 1))); });
    put(w.body, body); const hold1 = p.sit; [-1, 1].forEach(s => put(w.arm, chain(body, T(s * 0.148, 0.535, 0), RZ(s * mix(0.2 * (1 - on), -0.12, hold1) + (s < 0 ? p.wag : 0)), RX(-on * 0.94 - 0.98 * hold1 - (1 - on) * (run * 0.6 + s * cos(p.step) * 0.5 * min(1, amp)) * (s < 0 ? 1 - p.arm : 1)), S(1, 1 + on * 0.075, 1))));
    if (p === me && hold1 > 0.3) { const lift = (1 - p.nod) * 0.03, b = chain(body, T(0, 0.375 + lift, 0.235), RX(-0.95 - (1 - p.nod) * 0.2), S(hold1)); put(P.books[max(0, papers.indexOf(paper)) % P.books.length], b); if (flip > 0) put(P.page, chain(b, T(0, 0.036, 0), RZ(0.2 + (PI - 0.4) * (1 - flip)))); }
    if (p === me && !on && p.vr < 0.5 && hold1 < 0.3) put(P.flower, chain(body, T(0.148, 0.535, 0), RZ(0.2), RX(-(run * 0.6 + cos(p.step) * 0.5 * min(1, amp))), T(0.01, -0.2, 0.05)));
    const head = chain(body, T(0, 0.555, 0), RY(p.head), RX(-0.13 - on * 0.18 - run * 0.14 + 0.36 * p.nod * p.sit)); put(w.head, head); if (p.vr > 0.05) put(P.headset, chain(head, T(0, (1 - p.vr) * 0.6, 0))); if (p.vr < 0.6) put(p.joy > 0 ? P.joy : p.blink < 0.1 ? P.shut : P.eyes, chain(head, RY(clamp(p.eye, -0.6, 0.6) * 0.34), T(0, 0.012, 0)));
  }
  // Where a foot is, for one half of the cycle on the ground and one in the air: [how far ahead of the hip, how high].
  const footfall = (phase, a) => { const t = ((phase / PI) % 2 + 2) % 2; return t < 1 ? [a * (1 - 2 * t), 0] : [-a * cos((t - 1) * PI), sin((t - 1) * PI)]; };
  const edgeFade = (x, a) => clamp((x + a) / (2 * a), 0, 1) * clamp((TW + a - x) / (2 * a), 0, 1);
  function scene() {
    list = []; ov = []; notes = []; marks = []; put(town, S(1)); if (fp) put(beyond, S(1)); people.forEach(drawPerson); experiments();
    for (const s of shuttles) { const k = edgeFade(s.x, 0.55); if (k > 0.02) { const m = chain(T(s.x, 0, LANE), RZ(clamp((s.v - (s.pv ?? s.v)) * 0.6, -0.03, 0.03)), S(k)); s.pv = ease(s.pv ?? s.v, s.v, 0.15, 1); put(P.shuttles[s.look], m); const go = s.give && s.wait < 5; if (s.sign === 'bar') put(P.strip, m); if (s.lit > 0 && s.sign) put(s.sign === 'bar' ? go ? P.barGo : P.barStay : go ? P.go : P.stay, m); if (s.study && s.sign && s.lit > 0 && !fp) mark(s.x + 0.3, 1.32, LANE, go ? 'eHMI: I will stop' : 'eHMI: I won’t stop', go ? 'go' : 'stay'); if (s.flash > 0) notes[2] = [s.x, 1.15, LANE, s.give ? 'gives way' : 'won’t stop']; } }
    for (const l of lanes) for (const c of l.cars) { const x = carX(l, c), k = edgeFade(x, 0.4); if (k > 0.02) { const m = chain(T(x, 0, l.z), RY(l.dir > 0 ? 0 : PI), S(k * (c.k ?? 1))); put(P.cars[c.c], m); if (c.a < -0.5 || c.v < 0.1) put(P.brake, m); } }
    for (const d of ducks) put(d.big ? P.duck : P.duckling, chain(T(d.x, (d.big ? -0.006 : 0.016) + sin(clock * 2 + d.t) * 0.004, d.z), RY(d.yaw), S(d.s * 1.35)));
    for (const r of rings) disc(r.x, 0.05, r.z, 0.08 + r.t * 0.32, WHITE, 0.7 * (1 - r.t / 1.4), 0.05 + r.t * 0.3);
    family.all.forEach((d, i) => {                                                 // swimming in the pond, waddling on land
      const k = i ? 1.3 : 1.7, wet = clamp((1.02 - hypot((d.x - 12.1) / 1.95, (d.z - 1.5) / 1.05)) / 0.08, 0, 1), far = hypot(d.x - (d.px ?? d.x), d.z - (d.pz ?? d.z)), b = chain(T(d.x, wet * 0.004 * sin(clock * 2 + i * 1.3), d.z), RY(d.yaw)); d.px = d.x; d.pz = d.z; const a = i ? 0.03 : 0.045; if (far < 0.3) d.gait = (d.gait || 0) + far * PI / (2 * a);
      put(i ? P.duckling : P.duck, chain(b, T(0, mix(0.024 * k, i ? 0.014 : -0.02, wet), 0), RZ(cos(d.gait || 0) * 0.1 * (1 - wet)), S(k))); if (wet < 0.5) [-1, 1].forEach((s, j) => { const [f, h] = footfall((d.gait || 0) + j * PI, a); put(P.feet, chain(b, T(s * 0.027 * k, h * 0.025, f), S(k))); });
    });
    if (viz && viz.on && !fp) crossing(); if (style) styles(); if (viz && viz.road) road(); nightlife();
    { const G = (q, y) => [mix(LIB.a(y), LIB.b(y), q), y, LIB.z(y)], c = mix(0.75, 1, light[4]), col = [c, mix(0.9, 0.86, light[4]), mix(1, 0.6, light[4])], a = G(0, LIB.door), b = G(1, LIB.door), d = G(0, LIB.h), e = G(1, LIB.h); tri(a, b, e, col, 0.13); tri(a, e, d, col, 0.13); }      // the glass front of the library
  }
  // The small figures of the review, with what their experiments used: a headset, a VR room, a real car, a laptop.
  function experiments() {
    for (const c of crew) {
      if (c.s < 0.03) continue; const sw = sin(c.step) * c.sway, m = chain(T(c.x, abs(sw) * 0.035, c.z), RY(c.yaw), RZ(sw * 0.07), S(c.s * 0.66));
      put(c.who ? P.riders[c.who - 1] : P.minis[c.i % 6], m); if (c.how === 0 && heap.by === 'how') put(P.goggles, m);      // a helmet for the studies with cyclists
    }
    for (const s of [...heap.old, ...stands]) if (s.k > 0.03) { const p = s.part === 'car' ? P.cars[s.look] : s.part === 'shuttle' ? P.shuttles[1] : P[s.part]; put(p, chain(T(s.x, 0, s.z), RY(s.yaw), S(s.s * s.k))); }
    if (heap.by && crew[0].s > 0.4) heap.groups.forEach((g, i) => mark(g.x, 0, 6.5 + (heap.groups.length > 3 && i % 2 === 0 ? 0.5 : 0), g.n + ' ' + g.name, 'group'));
  }
  // Where will she be? Grey dots only know her steps so far, blue dots also know where she is looking.
  function crossing() {
    const g = me.gaze, d = me.eyeing ? min(6, hypot(me.eyeing.x + 0.4 - me.x, LANE - me.z)) : 2, w = me.eyeing ? 0.09 : 0.2; tri([me.x, 0.021, me.z], [me.x + sin(g - w) * d, 0.021, me.z + cos(g - w) * d], [me.x + sin(g + w) * d, 0.021, me.z + cos(g + w) * d], BLUE, 0.26);
    if (me.goal) disc(me.goal[0], 0.02, me.goal[1], 0.12, RED, 0.8, 0.085); if (viz.quiet || !me.goal) return;
    const dx = me.goal[0] - me.x, dz = me.goal[1] - me.z, l = hypot(dx, dz) || 1, H = 1.6, n = 7, wait = across(me) && !me.go && !me.think && !!me.eyeing, room = max(0, edge(me) - 0.14) / max(0.3, abs(dz) / l), A = [], B = [];
    for (let i = 1; i <= n; i++) { const t = H * i / n, s = min(l, wait ? min(room, 0.72 * t) : 0.72 * max(0, t - (me.think ? 0.5 - me.think : 0))); A.push([me.x + (viz.vx || 0) * t, me.z + (viz.vz || 0) * t]); B.push([me.x + dx / l * s, me.z + dz / l * s]); }
    A.forEach((p, i) => disc(p[0], 0.026, p[1], i === n - 1 ? 0.085 : 0.045, GREY, 0.75)); B.forEach((p, i) => disc(p[0], 0.03, p[1], i === n - 1 ? 0.085 : 0.05, BLUE, 0.95));
    const a = A[n - 1], b = B[n - 1]; if (hypot(a[0] - b[0], a[1] - b[1]) > 0.42) { notes[0] = [a[0], 0.05, a[1], 'steps only']; notes[1] = [b[0], 0.05, b[1], 'steps and gaze']; }
  }
  // Two forecasts for the next 1.5 seconds, each drawn towards the trails it learned from. Grey learned from people on foot, blue has also seen a few cyclists. The red ring is where she will really be.
  function styles() {
    const s = style, H = 1.5, m = 8, trail = (p, col, al) => { let t = s.trails.get(p); if (!t) s.trails.set(p, t = []); if (p.s > 0.5 && (!t[0] || hypot(t[0][0] - p.x, t[0][1] - p.z) > 0.12)) { if (t[0] && hypot(t[0][0] - p.x, t[0][1] - p.z) > 1) t.length = 0; t.unshift([p.x, p.z]); t.length = min(t.length, 26); } t.forEach(([x, z], i) => { if (i > 1) disc(x, 0.016, z, 0.036, col, al * (1 - i / 26)); }); };
    const path = (know, col, r) => { let u = s.u, last; const sp = mix(0.8, max(0.8, s.sp), know); for (let i = 1; i <= m; i++) { const lane = mix(s.lane, know * s.lane, smooth(0, 0.75, i / m)); u += sp * H / m / wayPace(u, lane); last = wayAt(u, lane); const R = i === m ? r * 1.7 : r, y = col === GREY ? 0.028 : 0.034; disc(last[0], y, last[1], R + 0.018, WHITE, 0.95); disc(last[0], y + 0.003, last[1], R, col, 1); } return last; };
    for (const p of people) if (p !== me && p.kind === 'walk') trail(p, GREY, 0.6); for (const q of s.seen) trail(q.p, BLUE, 0.75);
    let u = s.u; for (let i = 0; i < 20; i++) u += s.sp * H / 20 / wayPace(u, s.lane); const real = wayAt(u, s.lane); disc(real[0], 0.022, real[1], 0.25, WHITE, 0.95, 0.15); disc(real[0], 0.025, real[1], 0.235, RED, 1, 0.165);
    const g = path(0, GREY, 0.055), b = s.seen.length ? path(s.know, BLUE, 0.06) : null, o = sign(g[1] - LANE); if (hypot(g[0] - real[0], g[1] - real[1]) > 0.4) mark(g[0], 0, g[1] + o * 0.42, 'learned from walkers', 'grey'); if (b && s.know > 0.3) mark(b[0], 0, b[1] - o * 0.75, 'plus a few cyclists', 'blue');
    if (!(cam.W < 620)) { mark(3.0, 0, LANE - 0.02, 'lane', 'cap'); mark(3.0, 0, LANE - 1.0, 'pavement', 'cap'); mark(3.0, 0, LANE + 1.0, 'pavement', 'cap'); }
  }
  // Speed as a colour: red is slow, yellow in between, green fast.
  const SLOW = hex('#c3262e'), HALFWAY = hex('#f2b63c'), FAST = hex('#2f9e6b'), heat = v => { const t = clamp(v / 88, 0, 1) * 2; return t < 1 ? SLOW.map((c, i) => mix(c, HALFWAY[i], t)) : HALFWAY.map((c, i) => mix(c, FAST[i], t - 1)); };
  function road() {
    const w = TW / SENSORS, W = TW / REGIONS, tight = cam.W < 620, A = tight ? 12.6 : 11.85, a = tight ? 0.42 : 0.23, B = tight ? 15.6 : 13.5, b = tight ? 0.3 : 0.18, cap = tight ? 0.5 : 0.24, on = (from, r) => clamp((jam.age - from - r * 0.09) * 5, 0, 1), frame1 = (x0, z0, x1, z1, y, t, col, al) => { quad(x0, z0, x1, z0 + t, y, col, al); quad(x0, z1 - t, x1, z1, y, col, al); quad(x0, z0, x0 + t, z1, y, col, al); quad(x1 - t, z0, x1, z1, y, col, al); };
    for (let i = 0; i < SENSORS; i++) for (const z of [9.34, 9.94]) { const x = sensorX(i); quad(x - 0.17, z - 0.2, x + 0.17, z + 0.2, 0.012, heat(jam.now[i]), 0.55); frame1(x - 0.17, z - 0.2, x + 0.17, z + 0.2, 0.014, 0.03, WHITE, 0.95); }      // sensors in the road
    for (let i = 0; i < SENSORS; i++) if (!tight || i % 2 === jam.pick % 2) mark(sensorX(i), 0, tight ? 11.1 : 10.86, Math.round(jam.now[i]), 'kmh' + (i === jam.pick ? ' on' : ''), heat(jam.now[i]));
    if (jam.age > 3) { quad(-0.07, A - 0.07, TW + 0.07, A + 4 * a + 0.07, -0.02, WHITE, 0.95); mark(0, 0, A - cap, 'Average speed per region', 'cap'); for (let r = 0; r < 4; r++) for (let g = 0; g < REGIONS; g++) quad(g * W + 0.025, A + r * a + 0.012, (g + 1) * W - 0.025, A + (r + 1) * a - 0.012, 0, heat(jam.wide[r][g]), on(3, r)); }
    if (jam.age > 4.2) {
      quad(-0.07, B - 0.07, TW + 0.07, B + STEPS * b + 0.07, -0.02, WHITE, 0.95); mark(0, 0, B - cap, 'Speed at every sensor', 'cap'); for (let r = 0; r < STEPS; r++) for (let i = 0; i < SENSORS; i++) quad(i * w + 0.02, B + r * b + 0.004, (i + 1) * w - 0.02, B + (r + 1) * b - 0.004, 0, heat(jam.fine[r][i]), on(4.2, r));
      frame1(jam.pick * w, B - 0.03, (jam.pick + 1) * w, B + STEPS * b + 0.03, 0.01, 0.05, hex('#1c1612'), 1);
    }
    const when = (z, n) => mark(0, 0, z, '+' + n + ' min', 'when'); if (jam.age > 3.4) { if (!tight) when(A + a / 2, 15); when(A + 3.5 * a, 60); } if (jam.age > 5.6) { if (!tight) when(B + 2.5 * b, 15); when(B + 5.5 * b, 30); when(B + 11.5 * b, 60); }
  }
  // The line chart next to the text: the speed at one sensor, measured for the past hour and forecast for the next one.
  const plot = root.querySelector('.speeds'), svg = plot && plot.querySelector('svg'), said = plot && plot.querySelector('output'), chooser = plot && plot.querySelector('input'); let plotT = 0, probe = null;
  const PX = m => 26 + (m + 60) / 120 * 306, PY = v => 112 - clamp(v, 0, 110) * 0.98, line1 = p => p.map(([m, v], i) => (i ? 'L' : 'M') + PX(m).toFixed(1) + ' ' + PY(v).toFixed(1)).join('');
  function chart(dt) {
    if (!plot || (plotT -= dt) > 0) return; plotT = 0.12; const p = jam.pick, g = region(p), n = jam.past.length, past = jam.past.map((r, i) => [i - n + 1 - jam.sec, r[p]]).filter(q => q[0] >= -60).concat([[0, jam.now[p]]]), next1 = [[0, jam.now[p]]].concat(jam.fine.map((r, i) => [i * 5 + 5, r[p]])), wide = [0, 1, 2, 3].flatMap(r => [[r * 15 + 1, jam.wide[r][g]], [r * 15 + 14, jam.wide[r][g]]]);
    svg.querySelector('.past').setAttribute('d', line1(past)); svg.querySelector('.next').setAttribute('d', line1(next1)); svg.querySelector('.area').setAttribute('d', wide.map(([m, v], i) => (i % 2 ? 'L' : 'M') + PX(m).toFixed(1) + ' ' + PY(v).toFixed(1)).join('')); svg.querySelector('.dots').setAttribute('d', next1.slice(1).map(([m, v]) => 'M' + PX(m).toFixed(1) + ' ' + PY(v).toFixed(1) + 'h.01').join(''));
    const now1 = jam.now[p], big = next1.slice(1).reduce((a, q) => abs(q[1] - now1) > abs(a[1] - now1) ? q : a), r5 = v => Math.round(v / 5) * 5, text = 'Sensor ' + (p + 1) + ': ' + Math.round(now1) + ' km/h now, ' + (abs(big[1] - now1) < 9 ? 'and about the same for the next hour' : 'about ' + r5(big[1]) + ' in ' + big[0] + ' minutes'); if (said.textContent !== text) said.textContent = text;
    const tip = svg.querySelector('.tip'); tip.style.display = probe === null ? 'none' : ''; if (probe !== null) { const q = (probe <= 0 ? past : next1).reduce((a, c) => abs(c[0] - probe) < abs(a[0] - probe) ? c : a), x = PX(q[0]); tip.querySelector('path').setAttribute('d', 'M' + x + ' 6V112'); const l = tip.querySelector('text'); l.setAttribute('x', clamp(x, 66, 292)); l.textContent = (q[0] > 0 ? 'in ' + q[0] + ' min: ' : q[0] < -0.5 ? Math.round(-q[0]) + ' min ago: ' : 'now: ') + Math.round(q[1]) + ' km/h'; }
  }
  const redraw = () => { plotT = 0; chart(0); }, choose = i => { jam.pick = clamp(i, 0, SENSORS - 1); if (chooser) chooser.value = jam.pick + 1; redraw(); };
  if (plot) { chooser.addEventListener('input', () => choose(chooser.value - 1)); svg.addEventListener('pointermove', e => { const b = svg.getBoundingClientRect(); probe = clamp(((e.clientX - b.left) / b.width * 340 - 26) / 306 * 120 - 60, -60, 60); redraw(); }); svg.addEventListener('pointerleave', () => { probe = null; redraw(); }); }
  // Small labels on the ground: ordinary page elements, reused from frame to frame.
  const board = stage.querySelector('.marks'), pins = []; let marks = [];
  const mark = (x, y, z, text, cls = '', col) => marks.push([x, y, z, String(text), cls, col]);
  function pinUp() {
    while (pins.length < marks.length) { const e = document.createElement('span'); board.append(e); pins.push({ e: e, text: '', cls: '', w: 0, h: 0 }); }
    pins.forEach((p, i) => { const m = marks[i]; if (!m) { if (p.cls !== null) { p.e.hidden = true; p.cls = null; } return; } if (p.cls !== m[4]) { p.e.hidden = false; p.e.className = p.cls = m[4]; p.w = 0; } if (p.text !== m[3]) { p.e.textContent = p.text = m[3]; p.w = 0; } if (!p.w) { p.w = p.e.offsetWidth; p.h = p.e.offsetHeight; } if (m[5]) p.e.style.setProperty('--c', 'rgb(' + m[5].map(v => Math.round(v * 255)) + ')'); const [x, y] = toScreen(m[0], m[1], m[2]), left = m[4] === 'cap' ? max(4, x) : m[4] === 'when' ? max(2, x - p.w - 9) : /go|stay|grey|blue/.test(m[4]) ? clamp(x - p.w / 2, 5, cam.W - p.w - 5) : x - p.w / 2; p.e.style.transform = 'translate(' + left.toFixed(1) + 'px,' + (y - p.h / 2).toFixed(1) + 'px)'; });
  }

  function paint() {
    scene(); gl.enable(gl.DEPTH_TEST);
    gl.bindVertexArray(vao); gl.viewport(0, 0, SH, SH); gl.useProgram(depth.p); gl.uniformMatrix4fv(depth.u.uVP, false, LVP);
    if (!baked) { baked = true; gl.bindFramebuffer(gl.FRAMEBUFFER, still); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(depth.u.uM, false, new Float32Array(S(1))); gl.drawElements(gl.TRIANGLES, town.n, gl.UNSIGNED_INT, 0); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, still); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo); gl.blitFramebuffer(0, 0, SH, SH, 0, 0, SH, SH, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (const [p, m] of list) if (p !== town && !small2.has(p)) { gl.uniformMatrix4fv(depth.u.uM, false, m); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, p.s * 4); }
    const haze = light[0].map((v, i) => mix(i === 2 ? max(v, 0.3) : v, 1, 0.3 * (1 - light[4]))), back = fp ? haze : bg; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(back[0], back[1], back[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const u = main.u; gl.useProgram(main.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniformMatrix4fv(u.uL, false, LVP); gl.uniform3fv(u.uSun, sunDir); gl.uniform3fv(u.uEye, eye); gl.uniform4f(u.uFog, haze[0], haze[1], haze[2], fp ? 0.9 : 0); gl.uniform3fv(u.uS, light[1]); gl.uniform3fv(u.uA, light[2]); gl.uniform3fv(u.uB, light[3]); gl.uniform1f(u.uN, light[4]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(u.uSh, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map); gl.uniform1i(u.uMap, 0);
    for (const [p, m] of list) { gl.uniformMatrix4fv(u.uM, false, m); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_INT, p.s * 4); }
    if (ov.length) { gl.useProgram(flat.p); gl.uniformMatrix4fv(flat.u.uVP, false, VP); gl.bindVertexArray(vao2); gl.bindBuffer(gl.ARRAY_BUFFER, buf2); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ov), gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, 0, ov.length / 7); gl.depthMask(true); gl.disable(gl.BLEND); }
    // the speech bubble, the labels and the gaze dot are ordinary page elements
    if (!bubble.hidden) { const who = talker || me, [x, y] = who === me ? toScreen(me.x, 1.0 + me.hop, me.z) : toScreen(who.x, 0.66, who.z), w = bubble.offsetWidth / 2; bubble.style.transform = 'translate(' + clamp(x - w, 6, cam.W - 2 * w - (cam.W > 900 ? 90 : y - bubble.offsetHeight < 72 ? 58 : 6)).toFixed(1) + 'px,' + max(4, y - bubble.offsetHeight - 10).toFixed(1) + 'px)'; }
    pinUp(); const swap = notes[0] && notes[1] && toScreen(...notes[0])[0] > toScreen(...notes[1])[0];      // keep the two labels apart
    tags.forEach((t, i) => { const l = notes[i]; t.hidden = !l; if (l) { if (t.textContent !== l[3]) t.textContent = l[3]; const [x, y] = toScreen(l[0], l[1], l[2]), w = t.offsetWidth; t.style.transform = 'translate(' + clamp((i === 1) !== swap ? x + 12 : x - w - 12, 4, cam.W - w - 4).toFixed(1) + 'px,' + clamp(i ? y + 4 : y - 26, 4, cam.H - 30).toFixed(1) + 'px)'; } });
    dot.hidden = !fp; if (fp) { const s = me.eyeing, p = s ? [s.x + 0.5, 0.6, LANE] : [me.x + sin(me.gaze) * 4, 0.55, me.z + cos(me.gaze) * 4], [x, y, w] = toScreen(...p); dot.style.transform = 'translate(' + clamp(w > 0 ? x : x < cam.W / 2 ? cam.W : 0, 14, cam.W - 14).toFixed(1) + 'px,' + clamp(w > 0 ? y : cam.H / 2, 14, cam.H - 14).toFixed(1) + 'px)'; }
  }

  /* ---------- time ---------- */
  const ORDER = ['cross', 'ducks', 'wheels', 'jam', 'crowd']; let lineup = 0;
  function update(dt) {
    if (job) { if (job.next(dt).done) { job = null; rest = 3; me.look = null; if (viz && now !== 'jam') viz = null; if (now !== 'guess' && now !== 'jam' && now !== 'hello') focus = null; traffic = true; if (now === 'guess') focus = null; } } else if (!atHome()) { if (!calm && settle <= 0 && loops < 5 && now !== 'guess' && now !== 'hello' && chapters[here].dataset.chapter === now && (rest -= dt) < 0) { loops++; if (now === 'cross') { set('angle', { 45: 90, 90: 135, 135: 45 }[opt.angle]); set('give', loops % 2); set('sign', loops % 4 < 2 ? 1 : 0); } ask(now); } } else if (!touched && !calm && lineup < ORDER.length - 1) { if ((rest -= dt) < 0) ask(ORDER[++lineup]); } else if (rest > 0 && (rest -= dt) <= 0) { focus = viz = null; if (now !== 'stroll') say('What should we try next?'); }
    if (talk > 0 && (talk -= dt) <= 0) hush();
    if (hold) return; clock += dt; drive(dt); fill(dt); for (const l of lanes) follow(l.cars, dt); record(dt); if (viz && viz.road) { forecast(dt); chart(dt); } if (crew.some(c => c.to || c.s > 0.02)) shuffle(dt); swim(dt); parade(dt); all = family.on ? people.concat(family.all) : people;
    const full = crew.length && crew[0].s > 0.05; for (const p of people) { if (!full || p === me || !p.to || p.s > 0.5) p.s = ease(p.s, p.to, 6, dt); if (!p.path) { wander(p, dt); steer(p, dt); } } apart();
    for (const p of people) {
      gaze(p, dt); stride(p, dt); if ((p.blink -= dt) < 0) p.blink = 1.5 + random() * 3.5; if (p.joy > 0) p.joy -= dt; p.up = ease(p.up, p.ride >= 0 ? 1 : 0, 8, dt); p.sit = ease(p.sit, p.sitTo, 7, dt); if (now !== 'library') p.nod = 0; if (p.hopT > 0) { p.hopT -= dt * 2.6; p.hop = abs(sin(max(0, p.hopT) * PI)) * 0.2; } else p.hop = 0;
    }
    me.vr = ease(me.vr, me.vrOn || 0, 6, dt); if (viz) { viz.vx = ease(viz.vx || 0, me.vx, 6, dt); viz.vz = ease(viz.vz || 0, me.vz, 6, dt); } for (let i = people.length; i--;) if (people[i].to === 0 && people[i].s < 0.03) people.splice(i, 1);
  }
  function stride(p, dt) {
    const dx = p.x - (p.px ?? p.x), dz = p.z - (p.pz ?? p.z), far = hypot(dx, dz), v = far / (dt || 1), dy = abs(wrap(p.yaw - (p.py ?? p.yaw))), jump = far > 0.4; p.px = p.x; p.pz = p.z; p.py = p.yaw; if (jump) return;
    if (p.ride >= 0) { p.step += far * 4.2; p.roll = (p.roll || 0) + far / 0.177; return; }
    p.rel = far > 1e-4 ? ease(p.rel, clamp(wrap(atan2(dx, dz) - p.yaw), -1.2, 1.2), 14, dt) : p.rel; const go = v > 0.05, turn = !go && dy > 0.4 * dt;
    p.reach = ease(p.reach, go ? clamp(0.055 + 0.075 * v, 0.06, 0.165) * p.who.size : 0, go ? 7 : 12, dt); p.lift = ease(p.lift, go ? 0.05 : turn ? 0.035 : 0, 12, dt); p.step += go ? far * PI / (2 * max(0.05, p.reach)) : turn ? dy * 4 : 0;
  }
  function size() { const b = stage.getBoundingClientRect(); if (!b.width) return; cam.W = b.width; cam.H = b.height; let d = min(2, devicePixelRatio || 1) * scale; d = min(d, sqrt((small ? 1.3e6 : 3.2e6) / (b.width * b.height))); const w = Math.round(b.width * d), h = Math.round(b.height * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
  let last = 0, visible = true, slow = 0, frames = 0, skip = false, drag = null;
  const scrolledWhileAway = () => { if (pos !== posNow) fly = 0.999; bg = window.isles.sea; const c = bg.map(v => Math.round(v * 255)).join(); if (c !== shown) { shown = c; root.style.setProperty('--sky', 'rgb(' + c + ')'); root.classList.toggle('dark', bg[0] * 0.3 + bg[1] * 0.59 + bg[2] * 0.11 < 0.5); } };
  function frame(t) {
    requestAnimationFrame(frame); const gapMs = t - last;
    if (!visible || document.hidden || (fly === 1 && pos === posNow && window.isles)) { last = t; if (visible) scrolledWhileAway(); return; }
    if (!job && !drag && pos === posNow && abs(cam.yaw - cam.yawT - light[5]) < 0.002 && (skip = !skip)) return;   // half the frame rate when nobody is asking for anything
    last = t; const dt = min(0.05, gapMs / 1000 || 0); travel(dt); if (!paused && !(calm && !job && rest <= 0)) update(dt);
    if (job && gapMs < 200) { slow = slow * 0.95 + gapMs * 0.05; if (++frames > 60 && slow > 25 && scale > 0.7) { scale *= 0.85; frames = 0; size(); } else if (scale < 1 && slow < 19 && frames > patience) { scale = min(1, scale / 0.85); patience *= 3; frames = 0; size(); } }   // a slow device draws fewer pixels, and tries more again later, each time less often
    camera(dt); paint();      // after size(), which empties the canvas
  }

  /* ---------- touching the town ---------- */
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, yaw: cam.yawT, moved: false }; });
  addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (abs(dx) > 7) { drag.moved = true; cam.yawT = clamp(drag.yaw - dx * 0.005, -0.85, 0.95); } }, { passive: true });
  addEventListener('pointercancel', () => { drag = null; });
  addEventListener('pointerup', e => {
    const d = drag; drag = null; if (!d || d.moved || abs(e.clientY - d.y) > 9 || fp) return; touched = true;
    const b = cv.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, [x, z] = toFloor(px, py), near = (a, y, c, r) => { const q = toScreen(a, y, c); return hypot(px - q[0], py - q[1]) < max(20, cam.ppu * r); };
    if (near(me.x, 0.45, me.z, 0.42)) { me.hopT = 1; say(pick(['Hi!', 'Look both ways.', 'Hello there!', 'Want to cross?'])); return; }
    if (heap.by) { let best = null, bd = max(16, cam.ppu * 0.3); for (const c of crew) { const q = toScreen(c.x, 0.4, c.z), d1 = hypot(px - q[0], py - q[1]); if (d1 < bd) { bd = d1; best = c; } } if (best) { say('“' + best.title + '”, ' + best.label, 8, best); return; } }
    if (viz && viz.road && z > 10.45) { choose(floor(x / TW * SENSORS)); return; }
    const s = shuttles.find(q => near(q.x, 0.5, LANE, 0.6)); if (s) { s.give = !s.give; s.wait = 0; s.flash = 1.8; return; }
    if (inPond(x, z)) { addDuck(x, z); return; }
    if (z > 7.6) { const [cx, cz] = toFloor(px, py + 0.15 * cam.ppu * cam.u[1]); let best = null, bd = 0.75; for (const l of lanes) for (const c of l.cars) { const q = hypot(carX(l, c) - cx, (l.z - cz) * 1.3); if (q < bd) { bd = q; best = c; } } if (best) { if (now === 'jam' && (job || rest > 0)) { best.stop = 5; jam.t = 0.1; rest = max(rest, 6); } else ask('jam', best); } return; }
    if (x < -0.2 || x > TW + 0.2 || z < 0) return;
    if (now === 'crowd' && (job || rest > 0) && !heap.by && z > 1.8) { if (people.length < 22) join(pick(['kid', 'rider', 'bot', 'bun', 'rider2', 'tall', 'dark', 'grey', 'rider3']), clamp(x, 0.5, 14.5), clamp(abs(z - LANE) < 0.8 ? LANE + (z < LANE ? -0.85 : 0.85) : z, zMin(x), 6.9)); return; }
    if (now !== 'library' && !heap.by) ask('stroll', x, z);
  });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); root.classList.add('nogl'); });
  if ('IntersectionObserver' in window) new IntersectionObserver(e => { visible = e[0].isIntersecting; }).observe(cv);
  if ('ResizeObserver' in window) { new ResizeObserver(() => { size(); if (VP) { camera(0); paint(); } }).observe(stage); new ResizeObserver(measure).observe(root); }
  for (let i = 0; i < 1240; i++) { if (i === 260 || i === 700) near2.forEach((l, k) => { l.cars[i % 5 + k].stop = 5 - k; }); for (const l of lanes) follow(l.cars, 0.05); record(0.05); }      // an hour of traffic has gone by before you arrive
  forecast(9); chart(1); jam.age = 0;
  size(); measure(); posNow = pos; travel(0); settle = 0; if (!calm) arrive(); camera(0);
  root.classList.add('ready'); requestAnimationFrame(t => { last = t; frame(t); });
})();
