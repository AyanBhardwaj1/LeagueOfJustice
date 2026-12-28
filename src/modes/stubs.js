// Tiny stand-ins so the game boots while a real part is still being built: only the sim (+ view)
// and the renderer are left. Each follows the CONTRACT API of the part it replaces. A stub is NOT a
// feature: main.js lists stubbed parts in window.__loj.stubs and in the speed report.
// This file goes away when src/sim/sim.js and src/render/renderer.js land.

import { UP, DOWN, LEFT, RIGHT, L, M, H, G } from '../core/input-bits.js';

// ---------------------------------------------------------------- data
export const stubRules = { round: { frames: 5400, winsNeeded: 2, introFrames: 60, roundEndFrames: 120 }, health: { default: 10000 } };
export const stubRoster = { fighters: [
  { id: 'meridian', name: 'Meridian', height: 182, status: 'greybox', stage: 'tidal_lock' },
  { id: 'gravel_saint', name: 'Gravel Saint', height: 201, status: 'greybox', stage: 'slate_quarry' },
] };
export function stubFighter(id) {
  const r = stubRoster.fighters.find((f) => f.id === id) || stubRoster.fighters[0];
  return { id: r.id, name: r.name, health: 10000, body: { height: r.height, colors: ['#b9a88f', '#7a3b22', '#2d6f7a'] }, moves: [], lines: { win: ['That settles it.'] } };
}
export function stubStage(id) { return { id: id || 'tidal_lock', name: 'Tidal Lock', halfWidth: 600 }; }

// ---------------------------------------------------------------- events (stub numbering)
// Same numbers and field meanings as src/sim/events.js (contract section 6).
export const stubEvents = { HIT: 1, BLOCK: 2, MOVE_START: 5, KO: 9, ROUND_START: 10, ROUND_END: 11, MATCH_END: 12, TIMEOUT: 13 };
const EV = stubEvents;

// ---------------------------------------------------------------- sim
// Integer-only toy: walk, jump, guard (hold back), one jab on L/M/H. Enough to drive the loop.
const G_FRAME = 0, G_TIMER = 1, G_PHASE = 2, G_PHASEF = 3, G_ROUND = 4, G_WIN0 = 5, G_WIN1 = 6, G_RNG = 7, G_MODE = 8, G_INFHP = 9, G_DUMMY = 10, G_HITSTOP = 11;
const PB = 16, PS = 16;
const P_X = 0, P_Y = 1, P_VX = 2, P_VY = 3, P_FACE = 4, P_HP = 5, P_ATK = 6, P_STUN = 7, P_PREV = 8, P_DID = 9, P_COMBO = 10, P_BLOCK = 11, P_GUARD = 12;
const PH_INTRO = 0, PH_FIGHT = 1, PH_KO = 2, PH_END = 3;
const WALK = 400, JUMP_V = 1430, GRAV = 68, REACH = 9000, HP = 10000;

export function stubCreateMatch(opts) {
  const S = new Int32Array(PB + 2 * PS);
  const events = { count: 0, data: new Int32Array(8 * 64) };
  const m = { S, events, rules: opts.rules, mode: opts.mode || 'versus', halfWidth: ((opts.stage && opts.stage.halfWidth) || 600) * 100, ids: [opts.fighters[0].id, opts.fighters[1].id] };
  S[G_RNG] = opts.seed | 0 || 1;
  S[G_MODE] = m.mode === 'training' ? 1 : 0;
  S[G_ROUND] = 1;
  startRound(m);
  return m;
}
function startRound(m) {
  const S = m.S;
  S[G_TIMER] = 5400; S[G_PHASE] = S[G_MODE] ? PH_FIGHT : PH_INTRO; S[G_PHASEF] = 0;
  for (let i = 0; i < 2; i++) {
    const b = PB + i * PS;
    S[b + P_X] = i === 0 ? -12000 : 12000; S[b + P_Y] = 0; S[b + P_VX] = 0; S[b + P_VY] = 0;
    S[b + P_FACE] = i === 0 ? 1 : -1; S[b + P_HP] = HP; S[b + P_ATK] = 0; S[b + P_STUN] = 0; S[b + P_COMBO] = 0;
  }
  ev(m, EV.ROUND_START, -1, S[G_ROUND], 0, 0, 0, 0);
}
function ev(m, type, p, a, b, c, d, e) {
  const E = m.events; if (E.count >= 64) return;
  const o = E.count * 8, D = E.data;
  D[o] = type; D[o + 1] = m.S[G_FRAME]; D[o + 2] = p; D[o + 3] = a; D[o + 4] = b; D[o + 5] = c; D[o + 6] = d; D[o + 7] = e;
  E.count++;
}
export function stubStep(m, b1, b2) {
  const S = m.S;
  m.events.count = 0;
  S[G_FRAME]++;
  S[G_PHASEF]++;
  if (S[G_HITSTOP] > 0) { S[G_HITSTOP]--; return; }
  const ph = S[G_PHASE];
  if (ph === PH_INTRO) { if (S[G_PHASEF] >= 60) { S[G_PHASE] = PH_FIGHT; S[G_PHASEF] = 0; } }
  else if (ph === PH_KO) {
    if (S[G_PHASEF] >= 120) {
      if (S[G_WIN0] >= 2 || S[G_WIN1] >= 2) { S[G_PHASE] = PH_END; S[G_PHASEF] = 0; ev(m, EV.MATCH_END, -1, S[G_WIN0] >= 2 ? 0 : 1, S[G_WIN0], S[G_WIN1], 0, 0); }
      else { S[G_ROUND]++; startRound(m); }
    }
  } else if (ph === PH_FIGHT && !S[G_MODE]) {
    if (--S[G_TIMER] <= 0) { endRound(m, S[PB + P_HP] >= S[PB + PS + P_HP] ? 0 : 1); ev(m, EV.TIMEOUT, -1, S[PB + P_HP] >= S[PB + PS + P_HP] ? 0 : 1, 0, 0, 0, 0); }
  }
  const live = S[G_PHASE] === PH_FIGHT;
  fighterStep(m, 0, live ? b1 : 0);
  fighterStep(m, 1, live ? (S[G_DUMMY] ? 0 : b2) : 0);
  // facing and push apart
  const x0 = S[PB + P_X], x1 = S[PB + PS + P_X];
  if (S[PB + P_Y] === 0 && S[PB + P_ATK] === 0) S[PB + P_FACE] = x1 >= x0 ? 1 : -1;
  if (S[PB + PS + P_Y] === 0 && S[PB + PS + P_ATK] === 0) S[PB + PS + P_FACE] = x0 >= x1 ? 1 : -1;
  const dx = x1 - x0, minD = 5000;
  if (dx < minD && dx > -minD && S[PB + P_Y] < 8000 && S[PB + PS + P_Y] < 8000) {
    const push = ((minD - (dx < 0 ? -dx : dx)) >> 1) + 1, dir = dx >= 0 ? 1 : -1;
    S[PB + P_X] -= push * dir; S[PB + PS + P_X] += push * dir;
  }
  const hw = m.halfWidth - 3000;
  for (let i = 0; i < 2; i++) { const b = PB + i * PS; if (S[b + P_X] < -hw) S[b + P_X] = -hw; if (S[b + P_X] > hw) S[b + P_X] = hw; }
  for (let i = 0; i < 2; i++) attackStep(m, i);
  if (S[G_INFHP]) for (let i = 0; i < 2; i++) { const b = PB + i * PS; if (S[b + P_STUN] === 0 && S[b + P_HP] < HP) S[b + P_HP] = HP; }
}
function fighterStep(m, i, bits) {
  const S = m.S, b = PB + i * PS, face = S[b + P_FACE];
  const prev = S[b + P_PREV]; S[b + P_PREV] = bits;
  const press = bits & ~prev;
  if (S[b + P_STUN] > 0) { S[b + P_STUN]--; if (S[b + P_STUN] === 0) S[b + P_COMBO] = 0; }
  const air = S[b + P_Y] > 0 || S[b + P_VY] > 0;
  const back = face > 0 ? (bits & LEFT) && !(bits & RIGHT) : (bits & RIGHT) && !(bits & LEFT);
  S[b + P_GUARD] = !air && S[b + P_ATK] === 0 && (back || (bits & G)) ? 1 : 0;
  if (!air && S[b + P_STUN] === 0 && S[b + P_ATK] === 0) {
    let vx = 0;
    if ((bits & RIGHT) && !(bits & LEFT)) vx = WALK; else if ((bits & LEFT) && !(bits & RIGHT)) vx = -WALK;
    if (bits & DOWN) vx = 0;
    S[b + P_VX] = vx;
    if (bits & UP) S[b + P_VY] = JUMP_V;
    if (press & (L | M | H)) { S[b + P_ATK] = 1; S[b + P_DID] = 0; S[b + P_VX] = 0; ev(m, EV.MOVE_START, i, 0, (press & H) ? 2 : (press & M) ? 1 : 0, 0, 0, 0); }
  } else if (!air && S[b + P_STUN] > 0) S[b + P_VX] = 0;
  S[b + P_X] += S[b + P_VX];
  if (air || S[b + P_VY] > 0) {
    S[b + P_Y] += S[b + P_VY]; S[b + P_VY] -= GRAV;
    if (S[b + P_Y] <= 0) { S[b + P_Y] = 0; S[b + P_VY] = 0; S[b + P_VX] = 0; }
  }
}
function attackStep(m, i) {
  const S = m.S, b = PB + i * PS, o = PB + (1 - i) * PS;
  if (S[b + P_ATK] === 0) return;
  const f = ++S[b + P_ATK];
  if (f >= 5 && f <= 7 && !S[b + P_DID] && S[G_PHASE] === PH_FIGHT) {
    const dx = (S[o + P_X] - S[b + P_X]) * S[b + P_FACE];
    if (dx > 0 && dx < REACH && S[o + P_Y] < 12000) {
      S[b + P_DID] = 1;
      S[G_HITSTOP] = 6;
      const hx = ((S[b + P_X] + S[b + P_FACE] * 6000) / 100) | 0;
      if (S[o + P_GUARD]) {
        S[o + P_STUN] = 10; S[o + P_X] += S[b + P_FACE] * 1200;
        ev(m, EV.BLOCK, i, 0, 1, 0, hx, 140);
      } else {
        S[o + P_STUN] = 15; S[o + P_COMBO]++;
        S[o + P_HP] -= 400; S[o + P_X] += S[b + P_FACE] * 1400;
        ev(m, EV.HIT, i, 400, 1, 0, hx, 140);
        if (S[o + P_HP] <= 0) { S[o + P_HP] = 0; if (!S[G_MODE]) endRound(m, i); }
      }
    }
  }
  if (f >= 16) S[b + P_ATK] = 0;
}
function endRound(m, winner) {
  const S = m.S;
  if (S[G_PHASE] !== PH_FIGHT) return;
  S[G_PHASE] = PH_KO; S[G_PHASEF] = 0;
  S[winner === 0 ? G_WIN0 : G_WIN1]++;
  ev(m, EV.KO, 1 - winner, winner, 0, 0, 0, 0);          // player = the one knocked out, a = winner
  ev(m, EV.ROUND_END, -1, winner, 0, 0, 0, 0);
}
export function stubSnapshotSize(m) { return m.S.length; }
export function stubSave(m, buf) { buf.set(m.S); }
export function stubRestore(m, buf) { m.S.set(buf); }
export function stubHash(m) { let h = 0x811c9dc5 | 0; const S = m.S; for (let i = 0; i < S.length; i++) h = Math.imul(h ^ S[i], 0x01000193); return h >>> 0; }
export function stubSetOption(m, key, value) {
  if (key === 'infiniteHealth') m.S[G_INFHP] = value ? 1 : 0;
}
export function stubResetPositions(m, layout) {
  const S = m.S, off = layout === 'left' ? -40000 : layout === 'right' ? 40000 : 0;
  for (let i = 0; i < 2; i++) { const b = PB + i * PS; S[b + P_X] = off + (i === 0 ? -12000 : 12000); S[b + P_Y] = 0; S[b + P_VX] = 0; S[b + P_VY] = 0; S[b + P_ATK] = 0; S[b + P_STUN] = 0; S[b + P_HP] = HP; }
}

// ---------------------------------------------------------------- view
const PHASE_NAMES = ['intro', 'fight', 'ko', 'matchEnd'];
function makePlayerView() {
  return {
    id: '', x: 0, y: 0, vx: 0, vy: 0, facing: 1, health: 0, healthMax: HP, recover: 0, meter: 0, state: 'idle', move: '',
    moveFrame: 0, movePhase: '', moveLength: 0, hitstun: 0, blockstun: 0, hitstopSelf: 0, crouching: false, airborne: false,
    guarding: false, knockdown: false, combo: 0, comboDamage: 0, juggle: 0, counter: false, punish: false, invuln: false, armor: 0,
    lastStartup: 0, lastAdvantage: 0, inputs: 0,
    hurt: new Float32Array(4 * 16), nHurt: 0, hit: new Float32Array(4 * 8), nHit: 0, push: new Float32Array(4), trait: new Int32Array(16),
  };
}
export function stubCreateView() {
  const ents = new Array(16);
  for (let i = 0; i < 16; i++) ents[i] = { active: false, kind: 0, owner: 0, x: 0, y: 0, vx: 0, facing: 1, frame: 0 };
  return {
    frame: 0, phase: 'intro', round: 1, timer: 90, wins: new Int32Array(2), hitstop: 0, superBy: -1,
    vow: { active: false, stakes: new Int32Array(2), winner: -1 },
    stage: { id: '', area: 0, halfWidth: 6, wallBroken: false, floorBroken: false },
    p: [makePlayerView(), makePlayerView()], ents,
  };
}
export function stubFillView(m, v) {
  const S = m.S;
  v.frame = S[G_FRAME]; v.phase = PHASE_NAMES[S[G_PHASE]]; v.round = S[G_ROUND];
  v.timer = ((S[G_TIMER] + 59) / 60) | 0; v.wins[0] = S[G_WIN0]; v.wins[1] = S[G_WIN1]; v.hitstop = S[G_HITSTOP];
  v.stage.halfWidth = m.halfWidth / 10000;
  for (let i = 0; i < 2; i++) {
    const b = PB + i * PS, p = v.p[i];
    p.id = m.ids[i];
    p.x = S[b + P_X] / 10000; p.y = S[b + P_Y] / 10000; p.vx = S[b + P_VX] / 10000; p.vy = S[b + P_VY] / 10000;
    p.facing = S[b + P_FACE]; p.health = S[b + P_HP]; p.healthMax = HP; p.hitstun = S[b + P_STUN];
    p.airborne = S[b + P_Y] > 0; p.guarding = S[b + P_GUARD] === 1; p.combo = S[b + P_COMBO]; p.inputs = S[b + P_PREV];
    const atk = S[b + P_ATK];
    p.move = atk ? '5L' : ''; p.moveFrame = atk; p.movePhase = atk === 0 ? '' : atk < 5 ? 'startup' : atk <= 7 ? 'active' : 'recovery';
    p.moveLength = atk ? 16 : 0; p.state = atk ? 'attack' : p.hitstun ? 'hitstun' : p.airborne ? 'jump' : 'idle';
    p.lastStartup = 5;
    p.nHurt = 1; p.hurt[0] = p.x - 0.3; p.hurt[1] = p.y; p.hurt[2] = p.x + 0.3; p.hurt[3] = p.y + 1.8;
    p.nHit = 0;
    if (atk >= 5 && atk <= 7) { p.nHit = 1; const f = p.facing; const a = p.x + f * 0.3, c = p.x + f * 0.9; p.hit[0] = a < c ? a : c; p.hit[2] = a < c ? c : a; p.hit[1] = p.y + 1.2; p.hit[3] = p.y + 1.5; }
    p.push[0] = p.x - 0.25; p.push[1] = p.y; p.push[2] = p.x + 0.25; p.push[3] = p.y + 1.7;
  }
}

// ---------------------------------------------------------------- renderer (scissor rectangles)
export function stubCreateRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  const stats = { fps: 0, cpuMs: 0, gpuMs: -1, drawCalls: 0, triangles: 0, pixels: 0, scale: 1, dpr: 1, gpuName: '', timerQuery: false, internalW: 0, internalH: 0 };
  if (gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    stats.gpuName = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  }
  const COL = [[0.80, 0.70, 0.56], [0.36, 0.50, 0.56]];
  function resize() {
    const dpr = Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, 2);
    const cw = canvas.clientWidth || 960, ch = canvas.clientHeight || 540;
    let s = Math.sqrt(900000 / (cw * ch * dpr * dpr)); if (s > 1) s = 1;
    canvas.width = Math.max(1, Math.round(cw * dpr * s)); canvas.height = Math.max(1, Math.round(ch * dpr * s));
    stats.dpr = dpr; stats.scale = s; stats.internalW = canvas.width; stats.internalH = canvas.height; stats.pixels = canvas.width * canvas.height;
  }
  function rect(x0, y0, x1, y1, r, g, b, W, H, cx, ppm, gy) {
    const px = Math.round((x0 - cx) * ppm + W / 2), py = Math.round(gy + y0 * ppm);
    const pw = Math.round((x1 - x0) * ppm), ph = Math.round((y1 - y0) * ppm);
    if (pw <= 0 || ph <= 0) return;
    gl.scissor(px, py, pw, ph); gl.clearColor(r, g, b, 1); gl.clear(gl.COLOR_BUFFER_BIT); stats.drawCalls++;
  }
  return {
    stub: true, stats, gl,
    async load() {},
    resize,
    setOptions() {},
    frame(a, b, alpha) {
      if (!gl) return;
      const W = canvas.width, H = canvas.height;
      stats.drawCalls = 0;
      gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, W, H);
      gl.clearColor(0.10, 0.12, 0.15, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      const ppm = W / 7.5, gy = H * 0.2;
      gl.scissor(0, 0, W, Math.round(gy)); gl.clearColor(0.22, 0.24, 0.26, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (!a || !b) { gl.disable(gl.SCISSOR_TEST); return; }
      const cx = ((a.p[0].x + a.p[1].x) * (1 - alpha) + (b.p[0].x + b.p[1].x) * alpha) / 2;
      for (let i = 0; i < 2; i++) {
        const pa = a.p[i], pb = b.p[i];
        const x = pa.x + (pb.x - pa.x) * alpha, y = pa.y + (pb.y - pa.y) * alpha;
        const c = COL[i], flash = pb.hitstun > 0 ? 0.35 : 0;
        rect(x - 0.3, y, x + 0.3, y + 1.8, c[0] + flash, c[1] + flash, c[2] + flash, W, H, cx, ppm, gy);
        rect(x + pb.facing * 0.18 - 0.07, y + 1.5, x + pb.facing * 0.18 + 0.07, y + 1.62, 0.1, 0.1, 0.1, W, H, cx, ppm, gy);
        if (pb.nHit > 0) rect(pb.hit[0] + (x - pb.x), pb.hit[1], pb.hit[2] + (x - pb.x), pb.hit[3], 0.9, 0.25, 0.2, W, H, cx, ppm, gy);
      }
      gl.disable(gl.SCISSOR_TEST);
    },
  };
}
