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
  let main = B.d, fx = '', back = '';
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
    default: break;
  }
  const vb = o.crop ? '35 30 130 220' : '0 0 200 250';
  return `<svg class="sil ${o.cls || ''}" viewBox="${vb}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">${back ? `<path class="sil-back" d="${back}"/>` : ''}<path class="sil-body" d="${main}"/>${fx ? `<path class="sil-fx" d="${fx}"/>` : ''}</svg>`;
}
