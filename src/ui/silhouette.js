// League of Justice UI: black-outline silhouettes for the select screen, built from each
// fighter's real height and a few shape hints (catalog.js). Until the finished portraits exist,
// these are what the players see; the brief wants every fighter recognisable from an outline.
// viewBox is in centimetres: 0 0 200 250, floor at y = 246, centre x = 100.
// Owner: ui.

const FLOOR = 246, CX = 100;

const BUILDS = {
  average:   { sw: 0.120, ww: 0.082, hw: 0.094, arm: 0.030, st: 0.030, head: 0.064 },
  broad:     { sw: 0.142, ww: 0.092, hw: 0.100, arm: 0.036, st: 0.036, head: 0.062 },
  slab:      { sw: 0.165, ww: 0.120, hw: 0.112, arm: 0.050, st: 0.040, head: 0.055 },
  lean:      { sw: 0.112, ww: 0.070, hw: 0.084, arm: 0.034, st: 0.040, head: 0.064 },
  slim:      { sw: 0.106, ww: 0.068, hw: 0.086, arm: 0.026, st: 0.026, head: 0.064 },
  slight:    { sw: 0.100, ww: 0.064, hw: 0.084, arm: 0.026, st: 0.028, head: 0.066 },
  tall:      { sw: 0.114, ww: 0.076, hw: 0.088, arm: 0.026, st: 0.026, head: 0.060 },
  compact:   { sw: 0.126, ww: 0.094, hw: 0.104, arm: 0.030, st: 0.036, head: 0.066 },
  heavy:     { sw: 0.150, ww: 0.124, hw: 0.120, arm: 0.044, st: 0.040, head: 0.058 },
  giant:     { sw: 0.162, ww: 0.110, hw: 0.110, arm: 0.052, st: 0.042, head: 0.056 },
  automaton: { sw: 0.170, ww: 0.086, hw: 0.100, arm: 0.050, st: 0.040, head: 0.050 },
  child:     { sw: 0.100, ww: 0.086, hw: 0.094, arm: 0.024, st: 0.030, head: 0.078 },
};

function n(v) { return Math.round(v * 10) / 10; }
function poly(pts) { return 'M' + pts.map(([x, y]) => n(x) + ' ' + n(y)).join(' L') + ' Z'; }
function dot(x, y, r) { return ` M${n(x - r)} ${n(y)} a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0 a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0 Z`; }

/** A thin filled band of width w along a polyline (a line, a vine, a chain, a streak). */
function ribbon(pts, w) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)];
    const dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * w * 0.5, ny = (dx / len) * w * 0.5;
    L.push([pts[i][0] + nx, pts[i][1] + ny]); R.push([pts[i][0] - nx, pts[i][1] - ny]);
  }
  return ' ' + poly(L.concat(R.reverse()));
}
/** A ring (circle with a hole): outer arcs one way, inner arcs the other. */
function ring(x, y, r, t) {
  const q = r - t;
  return ` M${n(x - r)} ${n(y)} a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0 a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0 Z`
    + ` M${n(x - q)} ${n(y)} a${n(q)} ${n(q)} 0 1 1 ${n(2 * q)} 0 a${n(q)} ${n(q)} 0 1 1 ${n(-2 * q)} 0 Z`;
}
/** Points along a quadratic curve from p0 to p2 bending towards p1. */
function curve(p0, p1, p2, k = 10) {
  const out = [];
  for (let i = 0; i <= k; i++) {
    const t = i / k, u = 1 - t;
    out.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
  }
  return out;
}

/** Body outline for height H (cm), build b, centre offset ox, arm length scale per side. */
function body(H, b, ox = 0, armR = 1, armL = 1) {
  const y0 = FLOOR - H;
  const r = H * b.head;
  const Y = (f) => y0 + f * H;
  const side = (s, armK) => {
    const a = b.arm * H * armK, sw = b.sw * H, ww = b.ww * H, hw = b.hw * H, st = b.st * H;
    const pts = [
      [r * 0.55, Y(0.150)], [sw * 0.78, Y(0.172)], [sw, Y(0.200)],
      [sw + a * 0.55, Y(0.350)], [sw + a, Y(0.495)], [sw + a + H * 0.004, Y(0.552)],
      [sw + a - H * 0.040, Y(0.552)], [sw + a - H * 0.044, Y(0.495)],
      [sw - H * 0.040 + a * 0.35, Y(0.360)], [sw - H * 0.046, Y(0.250)],
      [ww, Y(0.400)], [hw, Y(0.500)],
      [hw * 0.82 + st, Y(0.740)], [hw * 0.62 + st * 1.6, Y(0.965)],
      [hw * 0.62 + st * 1.6 + H * 0.022, FLOOR], [hw * 0.20 + st * 1.6 - H * 0.012, FLOOR],
      [hw * 0.24 + st * 1.5, Y(0.965)], [hw * 0.18 + st * 0.8, Y(0.740)], [0, Y(0.530)],
    ];
    return pts.map(([x, y]) => [CX + ox + s * x, y]);
  };
  const all = side(1, armR).concat(side(-1, armL).reverse());
  let d = 'M' + all.map(([x, y]) => n(x) + ' ' + n(y)).join(' L') + ' Z';
  const hy = y0 + r;
  d += ` M${n(CX + ox - r)} ${n(hy)} a${n(r)} ${n(r * 1.08)} 0 1 0 ${n(2 * r)} 0 a${n(r)} ${n(r * 1.08)} 0 1 0 ${n(-2 * r)} 0 Z`;
  return { d, y0, r, hy, sw: b.sw * H, hw: b.hw * H, a: b.arm * H };
}

/** SVG markup for a fighter (a catalog roster entry with .look and .height). */
export function silhouette(f, o = {}) {
  const H = Math.max(120, Math.min(240, f.height || 180));
  const look = f.look || {};
  const b = BUILDS[look.build] || BUILDS.average;
  const extra = look.extra || '';
  const ox = extra === 'hound' ? -22 : extra === 'puppet' ? -18 : 0;
  const B = body(H, b, ox, extra === 'arms' ? 1.9 : 1, 1);
  let main = B.d, fx = '', back = '', lift = 0;
  const y0 = B.y0, Y = (k) => y0 + k * H, sw = B.sw, hw = B.hw, a = B.a, cx = CX + ox;

  switch (extra) {
    case 'water':
      fx += ` M${n(cx - sw - 24)} ${n(Y(0.30))} q 10 -16 24 -4 q -12 -2 -24 4 Z`;
      fx += ` M${n(cx + sw + 12)} ${n(Y(0.16))} q 12 -10 22 2 q -10 -4 -22 -2 Z`;
      fx += dot(cx + sw + 22, Y(0.46), 4) + dot(cx - sw - 14, Y(0.56), 3.2) + dot(cx + 8, Y(-0.05), 2.6) + dot(cx - sw - 6, Y(0.08), 2.2);
      break;
    case 'slate':
      // layered slate plates on the shoulders and one forearm
      for (const s of [1, -1]) {
        main += ' ' + poly([[cx + s * sw * 0.45, Y(0.155)], [cx + s * sw * 1.12, Y(0.135)], [cx + s * sw * 1.2, Y(0.215)], [cx + s * sw * 0.7, Y(0.2)]]);
        main += ' ' + poly([[cx + s * sw * 0.75, Y(0.205)], [cx + s * sw * 1.24, Y(0.2)], [cx + s * sw * 1.26, Y(0.27)], [cx + s * sw * 0.95, Y(0.27)]]);
      }
      main += ' ' + poly([[cx + sw + a * 0.6 - 7, Y(0.38)], [cx + sw + a + 7, Y(0.37)], [cx + sw + a + 6, Y(0.46)], [cx + sw + a * 0.7 - 6, Y(0.47)]]);
      break;
    case 'coat':
      main += ' ' + poly([[cx - hw * 0.95, Y(0.42)], [cx + hw * 0.95, Y(0.42)], [cx + hw * 1.75, Y(0.84)], [cx + hw * 0.4, Y(0.86)], [cx, Y(0.6)], [cx - hw * 0.4, Y(0.86)], [cx - hw * 1.75, Y(0.84)]]);
      main += ' ' + poly([[cx + sw + a * 0.4, Y(0.30)], [cx + sw + a + 9, Y(0.33)], [cx + sw + a + 8, Y(0.50)], [cx + sw + a * 0.6, Y(0.47)]]);
      main += ' ' + poly([[cx - sw - a * 0.4, Y(0.30)], [cx - sw - a - 9, Y(0.33)], [cx - sw - a - 8, Y(0.50)], [cx - sw - a * 0.6, Y(0.47)]]);
      break;
    case 'sticks':
      main += ' ' + poly([[cx + sw + a - 2, Y(0.53)], [cx + sw + a + 1, Y(0.52)], [cx + sw + a + 26, Y(0.30)], [cx + sw + a + 24, Y(0.29)]]);
      main += ' ' + poly([[cx - sw - a + 2, Y(0.53)], [cx - sw - a - 1, Y(0.52)], [cx - sw - a - 22, Y(0.33)], [cx - sw - a - 20, Y(0.32)]]);
      break;
    case 'apron':
      main += ' ' + poly([[cx - hw * 1.05, Y(0.46)], [cx + hw * 1.05, Y(0.46)], [cx + hw * 1.3, Y(0.76)], [cx - hw * 1.3, Y(0.76)]]);
      break;
    case 'discs':
      for (const s of [1, -1]) for (let k = 0; k < 3; k++) fx += ` M${n(cx + s * sw * 0.85 - 6)} ${n(Y(0.15) - k * 6)} h12 a6 2.4 0 0 1 -12 0 Z`;
      main += ' ' + poly([[cx + sw * 0.7, Y(0.16)], [cx + sw * 1.0, Y(0.16)], [cx + sw * 1.0, Y(0.22)], [cx + sw * 0.7, Y(0.22)]]);
      main += ' ' + poly([[cx - sw * 0.7, Y(0.16)], [cx - sw * 1.0, Y(0.16)], [cx - sw * 1.0, Y(0.22)], [cx - sw * 0.7, Y(0.22)]]);
      break;
    case 'cloak':
      main += ' ' + poly([[cx, Y(-0.02)], [cx + B.r * 1.5, Y(0.06)], [cx + sw * 1.15, Y(0.2)], [cx + hw * 2.0, Y(0.99)], [cx - hw * 2.0, Y(0.99)], [cx - sw * 1.15, Y(0.2)], [cx - B.r * 1.5, Y(0.06)]]);
      break;
    case 'folds':
      main += ' ' + poly([[cx - hw * 1.0, Y(0.44)], [cx + hw * 1.0, Y(0.44)], [cx + hw * 1.3, Y(0.62)], [cx + hw * 0.8, Y(0.58)], [cx + hw * 0.5, Y(0.66)], [cx, Y(0.58)], [cx - hw * 0.5, Y(0.66)], [cx - hw * 0.8, Y(0.58)], [cx - hw * 1.3, Y(0.62)]]);
      main += ' ' + poly([[cx + sw * 0.5, Y(0.16)], [cx + sw * 1.25, Y(0.13)], [cx + sw * 0.95, Y(0.21)]]);
      main += ' ' + poly([[cx - sw * 0.5, Y(0.16)], [cx - sw * 1.25, Y(0.13)], [cx - sw * 0.95, Y(0.21)]]);
      break;
    case 'watches':
      for (let k = 0; k < 9; k++) { const t = k / 8; fx += dot(cx + sw + a * (0.15 + t * 0.85) + 4, Y(0.21 + t * 0.29), 2.7); }
      break;
    case 'frame':
      back += ` M${n(cx - sw - 16)} ${n(Y(0.05))} h${n(2 * sw + 32)} v${n(H * 0.5)} h-5 v${n(-H * 0.5 + 5)} h${n(-(2 * sw + 22))} v${n(H * 0.5 - 5)} h-5 Z`;
      main += ` M${n(cx + sw + a - 1.5)} ${n(Y(0.55))} h3 v26 h-3 Z M${n(cx + sw + a - 7)} ${n(Y(0.55) + 26)} a7 7 0 0 0 14 0 h-4 a3 3 0 0 1 -6 0 Z`;
      break;
    case 'gown':
      main += ' ' + poly([[cx - hw * 0.9, Y(0.40)], [cx + hw * 0.9, Y(0.40)], [cx + hw * 2.1, Y(1.0)], [cx - hw * 2.1, Y(1.0)]]);
      main += ' ' + poly([[cx - sw * 0.9, Y(0.18)], [cx - sw * 1.25, Y(0.09)], [cx - sw * 0.6, Y(0.16)]]);
      main += ' ' + poly([[cx + sw * 0.9, Y(0.18)], [cx + sw * 1.25, Y(0.09)], [cx + sw * 0.6, Y(0.16)]]);
      break;
    case 'suit':
      main += ` M${n(cx + sw + a - 1.5)} ${n(Y(0.53))} h3 v${n(H * 0.47 - 4)} h-3 Z M${n(cx + sw + a - 6)} ${n(Y(0.52))} h12 v3 h-12 Z`;
      main += ' ' + poly([[cx - hw * 0.95, Y(0.45)], [cx + hw * 0.95, Y(0.45)], [cx + hw * 1.1, Y(0.6)], [cx - hw * 1.1, Y(0.6)]]);
      break;
    case 'square':
      fx += ` M${n(cx + sw + 14)} ${n(Y(0.02))} l 30 0 l -30 30 Z M${n(cx + sw + 19)} ${n(Y(0.02) + 5)} l 13 0 l -13 13 Z`;
      main += ' ' + poly([[cx - hw * 1.0, Y(0.42)], [cx + hw * 1.0, Y(0.42)], [cx + hw * 1.45, Y(0.80)], [cx - hw * 0.2, Y(0.80)]]);
      break;
    case 'sash':
      main += ' ' + poly([[cx - hw * 1.05, Y(0.46)], [cx + hw * 1.05, Y(0.46)], [cx + hw * 1.3, Y(0.69)], [cx - hw * 1.3, Y(0.69)]]);
      break;
    case 'wings':
      for (const s of [1, -1]) {
        back += ` M${n(cx + s * 6)} ${n(Y(0.22))} C ${n(cx + s * 70)} ${n(Y(-0.05))}, ${n(cx + s * 96)} ${n(Y(0.12))}, ${n(cx + s * 90)} ${n(Y(0.30))} C ${n(cx + s * 70)} ${n(Y(0.36))}, ${n(cx + s * 40)} ${n(Y(0.52))}, ${n(cx + s * 8)} ${n(Y(0.36))} Z`;
      }
      break;
    case 'gloves':
      for (const s of [1, -1]) main += dot(cx + s * (sw + a - H * 0.018), Y(0.53), 8.5);
      main += ' ' + poly([[cx - hw * 1.0, Y(0.42)], [cx + hw * 1.0, Y(0.42)], [cx + hw * 1.5, Y(0.78)], [cx - hw * 1.5, Y(0.78)]]);
      break;
    case 'staff':
      main += ` M${n(cx + sw + a - 1.5)} ${n(Y(0.03))} h3 v${n(H * 0.97 - 2)} h-3 Z`;
      main += ` M${n(cx + sw + a - 9)} ${n(Y(0.03))} h3 v-26 h-3 Z M${n(cx + sw + a + 6)} ${n(Y(0.03))} h3 v-26 h-3 Z M${n(cx + sw + a - 9)} ${n(Y(0.03))} h18 v4 h-18 Z`;
      break;
    case 'parka':
      main += ` M${n(cx - B.r * 1.45)} ${n(B.hy + 2)} a${n(B.r * 1.45)} ${n(B.r * 1.4)} 0 1 1 ${n(B.r * 2.9)} 0 Z`;
      main += ' ' + poly([[cx - sw * 1.08, Y(0.19)], [cx + sw * 1.08, Y(0.19)], [cx + hw * 1.25, Y(0.56)], [cx - hw * 1.25, Y(0.56)]]);
      main += ' ' + poly([[cx + B.r * 0.6, Y(0.12)], [cx + B.r * 1.2, Y(0.13)], [cx + B.r * 1.4, Y(0.38)], [cx + B.r * 1.0, Y(0.38)]]);
      break;
    case 'scales':
      for (let k = 0; k < 6; k++) {
        const y = Y(0.20 + k * 0.045);
        main += ' ' + poly([[cx + sw - 2 - k * 1.2, y], [cx + sw + 6 - k * 1.2, y + 4], [cx + sw - 2 - k * 1.2, y + 8]]);
        main += ' ' + poly([[cx - sw + 2 + k * 1.2, y], [cx - sw - 6 + k * 1.2, y + 4], [cx - sw + 2 + k * 1.2, y + 8]]);
      }
      break;
    case 'arms':
      main += ' ' + poly([[cx - B.r * 1.6, Y(0.035)], [cx, Y(-0.05)], [cx + B.r * 1.6, Y(0.035)], [cx, Y(0.0)]]);
      main += ` M${n(cx + sw + a * 1.9 - 14)} ${n(Y(0.52))} h24 v14 h-24 Z`;
      break;
    case 'puppet': {
      fx += body(H * 0.8, BUILDS.slight, ox + 58).d;
      main += ' ' + poly([[cx, Y(-0.03)], [cx + B.r * 1.5, Y(0.08)], [cx + sw * 1.2, Y(0.32)], [cx - sw * 1.2, Y(0.32)], [cx - B.r * 1.5, Y(0.08)]]);
      main += ' ' + poly([[cx - hw * 0.9, Y(0.42)], [cx + hw * 0.9, Y(0.42)], [cx + hw * 1.8, Y(1.0)], [cx - hw * 1.8, Y(1.0)]]);
      break;
    }
    case 'exhaust':
      back += ' ' + poly([[cx + sw * 0.4, Y(0.25)], [cx + sw * 0.6, Y(0.25)], [cx + sw * 1.1, Y(0.02)], [cx + sw * 0.9, Y(0.01)]]);
      back += ' ' + poly([[cx - sw * 0.4, Y(0.25)], [cx - sw * 0.6, Y(0.25)], [cx - sw * 1.1, Y(0.02)], [cx - sw * 0.9, Y(0.01)]]);
      break;
    case 'hound': {
      main += ' ' + poly([[cx - hw * 0.95, Y(0.40)], [cx + hw * 0.95, Y(0.40)], [cx + hw * 1.45, Y(0.70)], [cx - hw * 1.45, Y(0.70)]]);
      const dx = CX + 46, dy = FLOOR;
      fx += ` M${dx - 26} ${dy - 12} a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 Z M${dx + 14} ${dy - 12} a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 Z`;
      main += ' ' + poly([[dx - 20, dy - 30], [dx + 26, dy - 32], [dx + 34, dy - 50], [dx + 46, dy - 54], [dx + 52, dy - 42], [dx + 40, dy - 38], [dx + 32, dy - 22], [dx - 16, dy - 20], [dx - 32, dy - 42]]);
      break;
    }
    case 'crown':
      for (let k = 0; k < 7; k++) {
        const t = (k / 7) * Math.PI * 2;
        fx += dot(cx + Math.cos(t) * B.r * 2.2, Y(-0.035) + Math.sin(t) * B.r * 0.55, 2.7);
      }
      main += ' ' + poly([[cx - sw * 1.05, Y(0.17)], [cx + sw * 1.05, Y(0.17)], [cx + hw * 2.2, Y(1.0)], [cx - hw * 2.2, Y(1.0)]]);
      break;
    // ---- re-cast types (docs/RECAST.md). Shapes are generic to the type, never a known design.
    case 'halo': {
      // golden hero with a dark half: light rays on the front side, dark wisps on the back
      for (let k = 0; k < 6; k++) {
        const t = -1.25 + k * 0.42, r0 = B.r * 1.5, r1 = B.r * (k % 2 ? 2.4 : 3.1);
        const x0 = cx + Math.cos(t) * r0, y0r = B.hy + Math.sin(t) * r0, x1 = cx + Math.cos(t) * r1, y1 = B.hy + Math.sin(t) * r1;
        const px = -Math.sin(t) * 2.2, py = Math.cos(t) * 2.2;
        fx += ' ' + poly([[x0 + px, y0r + py], [x1, y1], [x0 - px, y0r - py]]);
      }
      for (let k = 0; k < 3; k++) {
        const y = Y(0.16 + k * 0.1);
        back += ribbon(curve([cx - sw * 0.6, y + 8], [cx - sw * 1.6 - k * 6, y - 4], [cx - sw * 1.9 - k * 8, y - 22 - k * 4], 8), 5 - k);
      }
      break;
    }
    case 'vines': {
      // plant controller: vines curling from both hands to the floor, leaves and spores
      for (const s of [1, -1]) {
        const hx = cx + s * (sw + a), hy = Y(0.53);
        const pts = [];
        for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([hx + s * (Math.sin(t * 7) * 7 + t * 18), hy + t * (FLOOR - hy)]); }
        main += ribbon(pts, 3.2);
        for (const t of [0.3, 0.6, 0.85]) { const q = pts[Math.round(t * 14)]; main += ' ' + poly([[q[0], q[1]], [q[0] + s * 9, q[1] - 5], [q[0] + s * 12, q[1] + 1], [q[0] + s * 4, q[1] + 3]]); }
      }
      main += ' ' + poly([[cx - B.r * 0.4, Y(0.0)], [cx - B.r * 1.4, Y(-0.04)], [cx - B.r * 1.0, Y(0.04)]]);
      main += ' ' + poly([[cx + B.r * 0.3, Y(0.0)], [cx + B.r * 1.5, Y(-0.05)], [cx + B.r * 1.1, Y(0.05)]]);
      for (let k = 0; k < 7; k++) fx += dot(cx + Math.cos(k * 2.1) * (sw + 26), Y(0.12 + (k % 4) * 0.08), 1.8 + (k % 3) * 0.6);
      break;
    }
    case 'orbit':
      // psychic: rocks and scrap held in the air around the upper body
      for (let k = 0; k < 7; k++) {
        const t = k * 0.9 + 0.3, x = cx + Math.cos(t) * (sw + 30), y = Y(0.24) + Math.sin(t) * H * 0.12, r = 3 + (k % 3) * 1.6;
        main += ' ' + poly([[x - r, y - r * 0.4], [x - r * 0.2, y - r], [x + r, y - r * 0.5], [x + r * 0.7, y + r * 0.8], [x - r * 0.6, y + r * 0.7]]);
      }
      fx += ring(cx, Y(0.24), sw + 30, 1.1);
      break;
    case 'chain': {
      // hellfire rider: a heavy chain hanging from the fist in a long loop, fire at the feet
      const p0 = [cx + sw + a, Y(0.54)], pts = curve(p0, [cx + sw + a + 46, Y(0.98)], [cx + sw + a + 30, Y(0.62)], 16);
      for (const q of pts) main += dot(q[0], q[1], 2.6);
      for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
        const fxX = cx + s * (hw * 0.62 + H * 0.04 + k * 7);
        fx += ' ' + poly([[fxX - 4, FLOOR], [fxX + s * 3, FLOOR - 16 - k * 6], [fxX + 4, FLOOR]]);
      }
      main += ' ' + poly([[cx - sw * 1.1, Y(0.19)], [cx + sw * 1.1, Y(0.19)], [cx + hw * 1.2, Y(0.47)], [cx - hw * 1.2, Y(0.47)]]);
      break;
    }
    case 'spear': {
      // warrior princess: a long spear with a leaf blade, bracers on both forearms
      const sx = cx + sw + a - 1;
      main += ` M${n(sx - 1.6)} ${n(Y(-0.08))} h3.2 v${n(H * 1.06)} h-3.2 Z`;
      main += ' ' + poly([[sx, Y(-0.2)], [sx + 5, Y(-0.12)], [sx, Y(-0.07)], [sx - 5, Y(-0.12)]]);
      for (const s of [1, -1]) main += ' ' + poly([[cx + s * (sw + a * 0.7 - 9), Y(0.40)], [cx + s * (sw + a + 3), Y(0.40)], [cx + s * (sw + a + 3), Y(0.48)], [cx + s * (sw + a * 0.75 - 8), Y(0.48)]]);
      main += ' ' + poly([[cx - hw * 1.0, Y(0.47)], [cx + hw * 1.0, Y(0.47)], [cx + hw * 1.25, Y(0.62)], [cx + hw * 0.4, Y(0.6)], [cx, Y(0.63)], [cx - hw * 0.4, Y(0.6)], [cx - hw * 1.25, Y(0.62)]]);
      break;
    }
    case 'shield': {
      // super-soldier: a tall six-sided shield on the forearm (not round), broad shoulders
      const x = cx + sw + a + 4, y = Y(0.42), w = H * 0.085, hh = H * 0.13;
      main += ' ' + poly([[x - w, y - hh * 0.6], [x, y - hh], [x + w, y - hh * 0.6], [x + w, y + hh * 0.5], [x, y + hh], [x - w, y + hh * 0.5]]);
      for (const s of [1, -1]) main += ' ' + poly([[cx + s * sw * 0.5, Y(0.155)], [cx + s * sw * 1.15, Y(0.165)], [cx + s * sw * 1.12, Y(0.23)], [cx + s * sw * 0.8, Y(0.22)]]);
      break;
    }
    case 'portal':
      // sorcerer: an open portal beside the hand, shards of light, a long tabard
      fx += ring(cx + sw + a + 30, Y(0.36), 22, 2.4);
      for (let k = 0; k < 5; k++) { const t = k * 1.26, x = cx + sw + a + 30 + Math.cos(t) * 30, y = Y(0.36) + Math.sin(t) * 30; fx += ' ' + poly([[x, y - 4], [x + 2, y], [x, y + 4], [x - 2, y]]); }
      main += ' ' + poly([[cx - hw * 0.55, Y(0.42)], [cx + hw * 0.55, Y(0.42)], [cx + hw * 0.7, Y(0.86)], [cx - hw * 0.7, Y(0.86)]]);
      break;
    case 'rage':
      // rage giant: a hunched neck of muscle, huge fists, torn hems
      main += ' ' + poly([[cx - B.r * 0.6, Y(0.11)], [cx - sw * 0.95, Y(0.19)], [cx + sw * 0.95, Y(0.19)], [cx + B.r * 0.6, Y(0.11)]]);
      for (const s of [1, -1]) main += dot(cx + s * (sw + a - H * 0.02), Y(0.54), H * 0.04);
      for (const s of [1, -1]) {
        const x = cx + s * (hw * 0.7 + H * 0.04);
        main += ' ' + poly([[x - 12, Y(0.80)], [x + 12, Y(0.80)], [x + 10, Y(0.86)], [x + 4, Y(0.83)], [x, Y(0.88)], [x - 5, Y(0.83)], [x - 11, Y(0.86)]]);
      }
      break;
    case 'line':
      // wall-crawler: a line from the wrist up out of frame, a second anchored behind
      main += ribbon([[cx + sw + a - 4, Y(0.52)], [cx + sw + a + 6, Y(0.2)], [cx + sw + a + 22, 0]], 1.8);
      main += ribbon([[cx - sw - a + 4, Y(0.52)], [cx - sw - a - 14, Y(0.3)], [cx - sw - a - 40, Y(0.12)]], 1.4);
      fx += dot(cx - sw - a - 40, Y(0.12), 3.4);
      main += ' ' + poly([[cx + sw + a - 6, Y(0.50)], [cx + sw + a + 4, Y(0.48)], [cx + sw + a + 3, Y(0.555)], [cx + sw + a - 6, Y(0.56)]]);
      break;
    case 'hammer': {
      // thunder god: a long two-hand war hammer, a wedge head and a spike; lightning around it
      const hx = cx + sw + a;
      main += ` M${n(hx - 1.8)} ${n(Y(0.10))} h3.6 v${n(H * 0.5)} h-3.6 Z`;
      main += ' ' + poly([[hx - 16, Y(0.04)], [hx + 4, Y(0.03)], [hx + 4, Y(0.14)], [hx - 16, Y(0.13)], [hx - 20, Y(0.085)]]);
      main += ' ' + poly([[hx + 4, Y(0.06)], [hx + 18, Y(0.085)], [hx + 4, Y(0.11)]]);
      fx += ' ' + poly([[hx + 20, Y(-0.02)], [hx + 12, Y(0.05)], [hx + 18, Y(0.05)], [hx + 9, Y(0.13)], [hx + 22, Y(0.04)], [hx + 16, Y(0.04)]]);
      fx += ' ' + poly([[hx - 26, Y(0.0)], [hx - 30, Y(0.06)], [hx - 26, Y(0.06)], [hx - 33, Y(0.12)], [hx - 22, Y(0.05)], [hx - 26, Y(0.05)]]);
      break;
    }
    case 'flight':
      // flying powerhouse: off the ground, trails of air under the feet
      lift = H * 0.08;
      for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
        const x = cx + s * (hw * 0.5 + H * 0.03 + k * 5);
        fx += ` M${n(x - 1.2)} ${n(FLOOR + 2)} h2.4 v${n(lift * (0.9 - k * 0.2))} h-2.4 Z`;
      }
      break;
    case 'ice':
      // frost elemental: ice shards growing out of the shoulders and one forearm
      for (const s of [1, -1]) {
        main += ' ' + poly([[cx + s * sw * 0.6, Y(0.17)], [cx + s * sw * 1.3, Y(0.05)], [cx + s * sw * 1.05, Y(0.19)]]);
        main += ' ' + poly([[cx + s * sw * 0.85, Y(0.19)], [cx + s * sw * 1.55, Y(0.12)], [cx + s * sw * 1.15, Y(0.23)]]);
      }
      main += ' ' + poly([[cx + sw + a - 6, Y(0.42)], [cx + sw + a + 18, Y(0.36)], [cx + sw + a + 2, Y(0.47)]]);
      for (let k = 0; k < 5; k++) fx += ' ' + poly([[cx - sw - 20 + k * 9, Y(0.08 + (k % 2) * 0.06) - 3], [cx - sw - 18 + k * 9, Y(0.08 + (k % 2) * 0.06)], [cx - sw - 20 + k * 9, Y(0.08 + (k % 2) * 0.06) + 3], [cx - sw - 22 + k * 9, Y(0.08 + (k % 2) * 0.06)]]);
      break;
    case 'pods':
      // armoured genius: a square-topped helm, a weapon pod on one shoulder, a glowing palm
      main += ' ' + poly([[cx - B.r * 1.05, B.hy - B.r * 0.2], [cx - B.r * 0.9, B.hy - B.r * 1.25], [cx + B.r * 0.9, B.hy - B.r * 1.25], [cx + B.r * 1.05, B.hy - B.r * 0.2]]);
      main += ' ' + poly([[cx - sw * 1.15, Y(0.12)], [cx - sw * 0.55, Y(0.12)], [cx - sw * 0.55, Y(0.19)], [cx - sw * 1.15, Y(0.19)]]);
      main += ` M${n(cx - sw * 1.1)} ${n(Y(0.13))} h-14 v4 h14 Z M${n(cx - sw * 1.1)} ${n(Y(0.165))} h-14 v4 h14 Z`;
      fx += dot(cx + sw + a - 1, Y(0.56), 4.5);
      break;
    case 'claws':
      // clawed berserker: curved bone hooks from the fingertips, a shaggy mane
      for (const s of [1, -1]) for (let k = 0; k < 4; k++) {
        const x = cx + s * (sw + a - 9 + k * 3.4), y = Y(0.552);
        main += ' ' + poly([[x - 1.3, y - 1], [x + 1.3, y - 1], [x + s * 4, y + 10], [x + s * 7 + s * k, y + 14]]);
      }
      main += ' ' + poly([[cx - B.r * 1.1, B.hy - B.r * 0.4], [cx - B.r * 1.5, B.hy + B.r * 0.9], [cx - B.r * 0.9, B.hy + B.r * 0.8], [cx - B.r * 1.1, B.hy + B.r * 1.6], [cx - B.r * 0.2, B.hy + B.r * 1.1], [cx + B.r * 0.4, B.hy + B.r * 1.4], [cx + B.r * 0.8, B.hy + B.r * 0.4]]);
      break;
    case 'streak':
      // speedster: long trails behind at several heights
      for (let k = 0; k < 6; k++) {
        const y = Y(0.12 + k * 0.15), len = 40 + ((k * 37) % 30);
        back += ` M${n(cx - sw - 6)} ${n(y)} h${n(-len)} v2.4 h${n(len)} Z`;
      }
      break;
    case 'bow': {
      // trick archer and a hunting bird: a long bow in the front hand, arrows over the shoulder,
      // the bird hovering above
      const bx = cx + sw + a + 2;
      main += ribbon(curve([bx - 2, Y(0.22)], [bx + 22, Y(0.53)], [bx - 2, Y(0.84)], 14), 3);
      main += ribbon([[bx - 2, Y(0.22)], [bx - 4, Y(0.84)]], 0.8);
      for (let k = 0; k < 3; k++) main += ribbon([[cx - sw * 0.6 + k * 3, Y(0.34)], [cx - sw * 1.1 + k * 4, Y(0.04)]], 1.6);
      const ox2 = cx - sw - 30, oy = Y(-0.02);
      main += ' ' + poly([[ox2 - 18, oy - 4], [ox2 - 6, oy - 2], [ox2, oy - 6], [ox2 + 6, oy - 2], [ox2 + 18, oy - 6], [ox2 + 8, oy + 4], [ox2 + 2, oy + 4], [ox2 + 5, oy + 10], [ox2 - 4, oy + 4], [ox2 - 8, oy + 4]]);
      break;
    }
    default: break;
  }
  // portrait: head and shoulders, whatever the height
  const vb = o.portrait ? `${n(CX + ox - 48)} ${n(FLOOR - H - 12)} 96 96` : o.crop ? '35 30 130 220' : '0 0 200 250';
  const g = lift ? `<g transform="translate(0 ${n(-lift)})">` : '', ge = lift ? '</g>' : '';
  return `<svg class="sil ${o.cls || ''}" viewBox="${vb}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${g}${back ? `<path class="sil-back" d="${back}"/>` : ''}<path class="sil-body" d="${main}"/>${fx ? `<path class="sil-fx" d="${fx}"/>` : ''}${ge}</svg>`;
}
