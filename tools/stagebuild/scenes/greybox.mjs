// Training room (greybox): a clean measuring room with metre tiles, height lines, breakable end panels
// (either end) and a lower basement reached through the broken wall. Owner: stages.
import { Mesh, hex, mix, scale, vary, hash3 } from '../geom.mjs';

const TILE_A = hex('#b9bdc3'), TILE_B = hex('#aeb2b9'), BASE = hex('#3a3d42');
const ORANGE = hex('#e8742a'), BLUE = hex('#3f7fd8'), PANEL = hex('#9ea3ab'), PANEL_D = hex('#8a8f97');
const STEEL = hex('#5c6168'), CRATE = hex('#b07a3c'), CRATE_D = hex('#7c5228'), LAMP = hex('#fff4dc');
const CONC = hex('#7d7f80'), CONC_D = hex('#666869');

function tiles(m, x0, x1, z0, z1, y, size, colorAt) {
  m.box([(x0 + x1) / 2, y - 0.03, (z0 + z1) / 2], [(x1 - x0) / 2, 0.025, (z1 - z0) / 2], { color: BASE, sub: 2, skip: ['ny'] });
  for (let x = x0; x < x1 - 1e-6; x += size) for (let z = z0; z < z1 - 1e-6; z += size) {
    const g = 0.012;
    const c = colorAt(x + size / 2, z + size / 2);
    m.quad([x + g, y, z + size - g], [size - 2 * g, 0, 0], [0, 0, -(size - 2 * g)], { color: c, sub: 0.5 });
  }
}

function ceil(m, x0, x1, z0, z1, y, color, sub) { m.quad([x0, y, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], { color, sub }); }

function crate(m, x, z, s) {
  m.box([x, s / 2, z], [s / 2, s / 2, s / 2], { color: vary(CRATE, 0.1, 3), sub: 0.4, skip: ['ny'] });
  // edge slats
  for (const dx of [-1, 1]) m.box([x + dx * (s / 2 - 0.04), s / 2, z + s / 2 + 0.01], [0.04, s / 2, 0.012], { color: CRATE_D, sub: 0.5 });
  for (const dy of [0.06, s - 0.06]) m.box([x, dy, z + s / 2 + 0.01], [s / 2, 0.04, 0.012], { color: CRATE_D, sub: 0.5 });
}

function endWall(m, side) {
  // Panel wall at x = side*6.0 (6.0..6.2 thick), facing into the room. Breakable middle: z -1.5..1.5, y 0..3.
  const X = side * 6.0, T = 0.2, xc = X + side * T / 2, tag = side < 0 ? 'l' : 'r';
  m.range('static');
  m.box([xc, 2.0, -2.75], [T / 2, 2.0, 1.25], { color: PANEL, sub: 0.5 });
  m.box([xc, 2.0, 2.25], [T / 2, 2.0, 0.75], { color: PANEL, sub: 0.5 });
  m.box([xc, 3.5, 0], [T / 2, 0.5, 1.5], { color: PANEL, sub: 0.5 });
  // hazard stripes on the floor along the wall
  for (let z = -4; z < 3; z += 0.5) m.quad([side > 0 ? X - 0.25 : X + 0.05, 0.002, z + 0.5], [0.2, 0, 0], [0, 0, -0.5], { color: (Math.round(z * 2) & 1) ? ORANGE : hex('#2a2a2a'), sub: 0.5 });
  // beyond the wall: floor around the shaft, the shaft walls and its dark bottom (seen only once broken)
  const a = side < 0 ? -12 : 6.2, b = side < 0 ? -6.2 : 12, s0 = side < 0 ? -8.6 : 6.2, s1 = side < 0 ? -6.2 : 8.6;
  const flo = (x0, x1, z0, z1) => m.quad([x0, 0, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], { color: hex('#55585d'), sub: 1 });
  flo(s0, s1, -4, -1.7); flo(s0, s1, 1.7, 4);
  flo(side < 0 ? a : s1, side < 0 ? s0 : b, -4, 4);
  m.box([side * 7.4, -2.0, -1.8], [1.2, 2.0, 0.1], { color: CONC_D, sub: 0.5 });
  m.box([side * 7.4, -2.0, 1.8], [1.2, 2.0, 0.1], { color: CONC_D, sub: 0.5 });
  m.box([side * 8.7, -2.0, 0], [0.1, 2.0, 1.7], { color: CONC_D, sub: 0.5 });
  m.quad([s0, -4, 1.7], [s1 - s0, 0, 0], [0, 0, -3.4], { color: hex('#141518'), sub: 1 });
  // intact: 3 x 3 panels of 1 m, each a break piece
  m.range(`wall_intact_${tag}`, { show: 'intact', side });
  for (let iz = 0; iz < 3; iz++) for (let iy = 0; iy < 3; iy++) {
    const zc = -1.0 + iz, yc = 0.5 + iy;
    const c = (iz + iy) & 1 ? PANEL : PANEL_D;
    m.box([xc, yc, zc], [T / 2, 0.49, 0.49], { color: c, sub: 0.5 });
    m.piece([xc, yc, zc], [T / 2, 0.49, 0.49], c, 1 + ((iz * 3 + iy) % 3), side, (iz * 3 + iy) * 17 + (side > 0 ? 5 : 0));
  }
  // broken: jagged stubs top and bottom of the hole, the cut base
  m.range(`wall_broken_${tag}`, { show: 'broken', side });
  for (let k = 0; k < 7; k++) {
    const zc = -1.3 + k * 0.433, h = 0.12 + hash3(k, side, 3) * 0.4, h2 = 0.1 + hash3(k, side, 9) * 0.35;
    m.box([xc, h / 2, zc], [T / 2, h / 2, 0.2], { color: PANEL_D, sub: 0.5 });
    m.box([xc, 3.0 - h2 / 2, zc], [T / 2, h2 / 2, 0.2], { color: PANEL_D, sub: 0.5 });
  }
}

function room() {
  const m = new Mesh();
  m.range('static');
  // floor: 1 m tiles, orange centre line and wall lines, blue metre marks every 2 m on the front edge
  tiles(m, -6, 6, -4, 4, 0, 1, (x, z) => {
    if (Math.abs(x - 0.5) < 0.01 || Math.abs(x + 0.5) < 0.01) return mix(TILE_A, ORANGE, 0.12);
    return ((Math.floor(x) + Math.floor(z)) & 1) ? TILE_A : TILE_B;
  });
  for (let x = -6; x <= 6; x += 1) m.quad([x - 0.03, 0.003, 1.6], [0.06, 0, 0], [0, 0, -0.5], { color: x === 0 ? ORANGE : (x % 2 ? hex('#5a6068') : BLUE), sub: 0.5 });
  // back wall at z = -4: 2 x 1.5 m panels over a dark base, height lines at 1 m (orange) and 2 m (blue)
  m.quad([-12, 0, -4.05], [24, 0, 0], [0, 6, 0], { color: BASE, sub: 2 });
  for (let x = -12; x < 12; x += 2) for (let y = 0; y < 6; y += 1.5) {
    const c = vary(((x / 2 + y / 1.5) & 1) ? PANEL : mix(PANEL, PANEL_D, 0.5), 0.05, 0.7, x);
    m.quad([x + 0.015, y + 0.015, -4], [2 - 0.03, 0, 0], [0, 1.5 - 0.03, 0], { color: c, sub: 0.5 });
  }
  m.quad([-12, 0.98, -3.99], [24, 0, 0], [0, 0.04, 0], { color: ORANGE, sub: 1 });
  m.quad([-12, 1.98, -3.99], [24, 0, 0], [0, 0.04, 0], { color: BLUE, sub: 1 });
  // lamp strips high on the back wall and the ceiling
  for (let x = -10; x <= 10; x += 4) m.box([x, 4.6, -3.95], [1.2, 0.06, 0.05], { color: LAMP, mat: 5, sub: 0.6, seed: x + 20 });
  m.range('ceiling', { casts: false }); // never in the key light's shadow pass (it would shade the whole room)
  ceil(m, -12, 12, -4, 4, 6, hex('#6f747c'), 1.5);
  for (let x = -9; x <= 9; x += 3) for (const z of [-2, 1]) m.box([x, 5.95, z], [0.8, 0.04, 0.25], { color: LAMP, mat: 5, sub: 0.5 });
  m.range('static');
  // side walls beyond the end panels (so wide shots never see out)
  for (const s of [-1, 1]) m.quad([s * 12, 0, s < 0 ? 4 : -4], [0, 0, s < 0 ? -8 : 8], [0, 6, 0], { color: PANEL_D, sub: 1.5 });
  endWall(m, -1);
  endWall(m, 1);
  // objects
  for (const [id, x] of [['crate_l', -5.0], ['crate_r', 5.0]]) {
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, -0.7] });
    crate(m, x, -0.7, 0.8);
  }
  m.range('obj:floor_vent', { object: 'floor_vent', pivot: [0, 0, -0.3] });
  m.box([0, 0.01, -0.3], [0.6, 0.012, 0.4], { color: STEEL, mat: 4, sub: 0.3 });
  for (let k = -5; k <= 5; k++) m.box([k * 0.1, 0.026, -0.3], [0.02, 0.006, 0.36], { color: hex('#2a2d31'), mat: 4, sub: 0.5 });
  m.box([0, 0.06, -1.1], [0.22, 0.06, 0.14], { color: ORANGE, sub: 0.3 });
  return {
    area: 'room', mesh: m,
    env: {
      sky: scale(hex('#d8dce2'), 0.55), ground: scale(hex('#8a8e94'), 0.4), samples: 20, maxDist: 14, bounce: 0.5,
      lights: [-9, -3, 3, 9].flatMap((x) => [-2, 1].map((z) => ({ kind: 'point', pos: [x, 5.6, z], color: scale(hex('#fff4e6'), 1.0), range: 9, power: 3.2 }))),
    },
    moon: null,
    lights: [-9, -3, 3, 9].map((x) => ({ kind: 'point', pos: [x, 5.6, -0.5], hex: '#fff4e6', use: 'bake' })),
    life: [
      { id: 'grid_pulse', emitter: 'lights', pos: [0, 0.01, 0], params: { tiles: 1 } },
      { id: 'panel_crack', emitter: 'cracks', pos: [6, 1.5, 0], params: { mirror: true } },
      { id: 'timer_lamp', emitter: 'beacon', pos: [0, 4.6, -3.9], params: { color: '#ffb040' } },
    ],
  };
}

function basement() {
  const m = new Mesh();
  m.range('static');
  tiles(m, -8, 8, -3, 4, 0, 2, (x, z) => vary(((Math.floor(x / 2) + Math.floor(z / 2)) & 1) ? CONC : mix(CONC, CONC_D, 0.6), 0.12, 0.8, 5)([x, 0, z]));
  // back wall of blocks
  for (let y = 0; y < 4.2; y += 0.4) for (let x = -8 + ((y / 0.4) & 1) * 0.4; x < 8; x += 0.8) {
    m.quad([x + 0.01, y + 0.01, -3], [0.78, 0, 0], [0, 0.38, 0], { color: vary(CONC, 0.15, 2.1, 9), sub: 0.8 });
  }
  m.quad([-8, 0, -3.02], [16, 0, 0], [0, 4.2, 0], { color: BASE, sub: 2 });
  for (const s of [-1, 1]) m.box([s * 5.1, 2.1, 0.5], [0.1, 2.1, 3.5], { color: vary(CONC_D, 0.12, 1.3, s + 3), sub: 0.5 });
  // ceiling with the two shaft openings at the ends (x 3.6..4.9) where the fall came down
  m.range('ceiling', { casts: false });
  ceil(m, -3.6, 3.6, -3, 4, 4.2, CONC_D, 1);
  for (const s of [-1, 1]) {
    const a = s < 0 ? -4.9 : 3.6;
    ceil(m, a, a + 1.3, 1.7, 4, 4.2, CONC_D, 1);
    ceil(m, a, a + 1.3, -3, -0.7, 4.2, CONC_D, 1);
    m.box([s * 4.25, 6.5, -1.0], [0.65, 2.3, 0.05], { color: CONC_D, sub: 0.6 }); // shaft back
  }
  m.range('static');
  for (const [id, x] of [['crate_bl', -4.0], ['crate_br', 4.0]]) {
    m.range(`obj:${id}`, { object: id, pivot: [x, 0, -0.7] });
    crate(m, x, -0.7, 0.8);
  }
  m.range('obj:spring_plate', { object: 'spring_plate', pivot: [0, 0, -0.2] });
  m.box([0, 0.03, -0.2], [0.5, 0.03, 0.4], { color: hex('#2b2b2b'), mat: 4, sub: 0.3 });
  for (let k = 0; k < 5; k++) m.box([-0.4 + k * 0.2, 0.065, -0.2], [0.05, 0.006, 0.38], { color: hex('#f2c230'), sub: 0.5 });
  return {
    area: 'basement', mesh: m,
    env: {
      sky: scale(hex('#9aa0a8'), 0.3), ground: scale(hex('#5c5f63'), 0.25), samples: 20, maxDist: 12, bounce: 0.5,
      lights: [
        ...[-1, 1].map((s) => ({ kind: 'spot', pos: [s * 4.25, 7.5, 0.4], axis: [0, -1, 0], color: scale(hex('#e8ecf4'), 1.0), range: 14, power: 30, cosIn: 0.9, cosOut: 0.55 })),
        { kind: 'point', pos: [0, 3.9, 0.5], color: scale(hex('#ffd6a0'), 1.0), range: 8, power: 2.5 },
      ],
    },
    moon: null,
    lights: [{ kind: 'point', pos: [0, 3.9, 0.5], hex: '#ffd6a0', use: 'halo' }],
    life: [
      { id: 'dust_fall', emitter: 'motes', pos: [0, 4.0, 0], params: { from: 'shafts' } },
      { id: 'shaft_light', emitter: 'shaft', pos: [4.25, 4.2, 0.4], params: { mirror: true, color: '#e8ecf4' } },
    ],
  };
}

export function build() { return [room(), basement()]; }
