// League of Justice: kit effects for the hero roster (docs/RECAST.md). Owner: render.
//
// Every effect is chosen by NAME from fighter data, never by fighter id:
//   move.fx             "heatBeam" | { name, at, len, life, from, to, color, size, reach } | [ several of those ]
//   move.projectile.fx  "hammer" | { name: "shield", recall: true, color, size }
//   fighter.fx          { dash: "lightningDash", air: "hover", run: "afterimage" }   (whole-fighter effects)
// A move without fx gets a guess from its anim id (lineCast -> grappleLine, sporePuff -> spores, ...).
// Names: see EFFECTS and PROJ below. Timing in move frames: `at` = first frame shown (default: the first active
// frame minus the effect's charge), `len` = frames it stays on after firing (default: the active frames),
// `life` = seconds a free effect lingers after that (clouds, ice, vines, portals).
// from: hand | lead | rear | eyes | head | chest | feet | floor | sky.  to: forward | target | ceiling | wall | floor.
// color: "#rrggbb" (sRGB), [r, g, b] (linear, may exceed 1 for glow) or "accent" (the fighter's accent light).
//
// Output: ribbons (beams, bolts, lines, slashes, vines, field lines, trails, ghosts, portal rings, ice, floor rings)
// go to two segment pools, additive and alpha, one instanced draw call each; sparks and smoke reuse the particle
// pools of fx.js; solid things (hammer, shield, flying metal, ice crystals) go to the blob/capsule batches and cast
// shadows. Nothing allocates after createKitFx()/compileKit(): per-frame helpers take ints and read scratch arrays.

import { SQ, SQ_DEFAULT, spawnQ, DQ, debrisQ, SH_GLOW, SH_SPARK, SH_SMOKE, SH_RING, SH_DROP, SH_STAR, SH_CHIP } from './fx.js';
const SH_STAR_I = SH_STAR;

export const SEG_FLOATS = 16; // iA(xyz, half width) iB(xyz, half width) iCol(rgb, a) iS(style, seed, uA, uB)

// segment styles (shaders.js SEG_FS); 32+ lie flat on the floor (width runs in depth)
export const ST_BEAM = 0, ST_BOLT = 1, ST_ROPE = 2, ST_SLASH = 3, ST_VINE = 4, ST_FIELD = 5, ST_GHOST = 6, ST_CHAIN = 7,
  ST_TRAIL = 8, ST_PORTAL = 9, ST_DOOR = 10, ST_ICE = 32, ST_RING = 33, ST_VOID = 34, ST_MOSS = 35, ST_SQUARE = 36, ST_RESIN = 37;

// effect kinds
const K_BEAM = 1, K_ARC = 2, K_LINE = 3, K_SLASH = 4, K_GHOST = 5, K_DASH = 6, K_PORTAL = 7, K_FIELD = 8, K_VINE = 9,
  K_CLOUD = 10, K_ICE = 11, K_HOVER = 12, K_BREATH = 13, K_RECALL = 14, K_SPIN = 15, K_SPIKE = 16, K_BULB = 17, K_BED = 18,
  K_STREAMERS = 19, K_CONFETTI = 20, K_FLAG = 21;
// kinds tied to the move: they fade the moment the move ends or is interrupted (the rest play out their life)
const BOUND = [0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0];

const FROM = { hand: 0, lead: 1, rear: 2, eyes: 3, head: 4, chest: 5, feet: 6, floor: 7, sky: 8 };
const F_HAND = 0, F_LEAD = 1, F_REAR = 2, F_EYES = 3, F_HEAD = 4, F_CHEST = 5, F_FEET = 6, F_FLOOR = 7, F_SKY = 8;
const TO = { forward: 0, target: 1, ceiling: 2, wall: 3, floor: 4 };
const T_FORWARD = 0, T_TARGET = 1, T_CEIL = 2, T_WALL = 3;

// variant flags
const V_TWIN = 1, V_STICKY = 2, V_CHAIN = 4, V_FIRE = 8, V_WHIP = 16, V_PUSH = 32, V_GAS = 64, V_SPORE = 128, V_FROST = 256,
  V_ACCENT = 512, V_SHORT = 1024, V_FAN = 2048, V_TETHER = 4096, V_SQUARE = 8192;

/** Named effects. color is linear light (glows go above 1). */
export const EFFECTS = {
  heatBeam:        { kind: K_BEAM, from: 'eyes', color: [3.4, 0.9, 0.22], size: 0.55, reach: 9, charge: 6, v: V_TWIN },
  energyBeam:      { kind: K_BEAM, from: 'hand', color: [0.7, 1.7, 3.4], size: 1.25, reach: 9, charge: 10 },
  repulsor:        { kind: K_BEAM, from: 'hand', color: [1.5, 2.3, 3.4], size: 0.9, reach: 4.5, charge: 4, len: 7, v: V_SHORT },
  lightningArc:    { kind: K_ARC, from: 'hand', to: 'target', color: [1.1, 1.5, 3.6], size: 1, reach: 4.5, charge: 5 },
  lightningStrike: { kind: K_ARC, from: 'sky', to: 'target', color: [1.4, 1.7, 3.8], size: 1.5, reach: 12, charge: 3 },
  grappleLine:     { kind: K_LINE, from: 'hand', to: 'ceiling', color: [0.05, 0.05, 0.06], size: 1 },
  swingLine:       { kind: K_LINE, from: 'hand', to: 'ceiling', color: [0.82, 0.84, 0.88], size: 0.8, v: V_STICKY },
  zipLine:         { kind: K_LINE, from: 'hand', to: 'wall', color: [0.82, 0.84, 0.88], size: 0.8, v: V_STICKY },
  stickyLine:      { kind: K_LINE, from: 'hand', to: 'target', color: [0.85, 0.87, 0.9], size: 0.8, v: V_STICKY },
  chainLine:       { kind: K_LINE, from: 'hand', to: 'target', color: [0.32, 0.28, 0.26], size: 1.2, v: V_CHAIN | V_FIRE },
  clawSlash:       { kind: K_SLASH, from: 'hand', color: [2.6, 2.3, 2.1], size: 1 },
  afterimage:      { kind: K_GHOST, color: [0.8, 1.3, 3.0], size: 1, atStart: 1 },
  lightningDash:   { kind: K_DASH, color: [2.6, 2.0, 0.55], size: 1, atStart: 1 },
  portal:          { kind: K_PORTAL, from: 'hand', to: 'target', color: [2.8, 1.25, 0.35], size: 1, life: 0.7 },
  door:            { kind: K_PORTAL, from: 'hand', to: 'target', color: [0.5, 1.9, 2.6], size: 1, life: 0.7, v: V_SQUARE },
  magnetField:     { kind: K_FIELD, from: 'hand', color: [1.6, 0.5, 2.8], size: 1, charge: 6 },
  vines:           { kind: K_VINE, from: 'feet', to: 'target', color: [0.14, 0.36, 0.08], size: 1, reach: 3, life: 1.1 },
  vineWhip:        { kind: K_VINE, from: 'hand', to: 'forward', color: [0.16, 0.4, 0.09], size: 1, reach: 2.4, v: V_WHIP },
  smoke:           { kind: K_CLOUD, from: 'chest', color: [0.11, 0.11, 0.12], size: 1.2, len: 22 },
  gas:             { kind: K_CLOUD, from: 'chest', color: [0.3, 0.62, 0.2], size: 1.1, len: 22, v: V_GAS },
  spores:          { kind: K_CLOUD, from: 'hand', color: [0.55, 0.62, 0.18], size: 0.9, len: 18, v: V_SPORE },
  iceFloor:        { kind: K_ICE, from: 'feet', color: [0.62, 0.85, 1.15], size: 1, reach: 3.2, life: 3.5 },
  frostBreath:     { kind: K_BREATH, from: 'eyes', color: [0.75, 0.92, 1.25], size: 1, v: V_FROST },
  fireBreath:      { kind: K_BREATH, from: 'eyes', color: [3.0, 1.2, 0.3], size: 1, v: V_FIRE },
  hover:           { kind: K_HOVER, color: [1.1, 1.4, 2.2], size: 1, atStart: 1 },
  rayFan:          { kind: K_BEAM, from: 'hand', color: [2.6, 2.2, 1.1], size: 0.55, reach: 3.6, charge: 5, v: V_FAN },
  tether:          { kind: K_LINE, from: 'hand', to: 'target', color: [0.07, 0.02, 0.1], size: 1.4, v: V_TETHER },
  spinRing:        { kind: K_SPIN, from: 'chest', color: [1.3, 1.1, 0.8], size: 1, atStart: 1 },
  spike:           { kind: K_SPIKE, from: 'feet', color: [0.9, 1.4, 2.6], size: 1, reach: 0.8, life: 8 },
  bulb:            { kind: K_BULB, from: 'feet', color: [0.75, 1.0, 0.35], size: 1, reach: 1.2, life: 2.2 },
  sporeBed:        { kind: K_BED, from: 'feet', color: [0.12, 0.3, 0.07], size: 1, reach: 0.9, life: 9 },
  streamers:       { kind: K_STREAMERS, from: 'hand', color: [1, 1, 1], size: 1, life: 0.6 },
  confetti:        { kind: K_CONFETTI, from: 'chest', color: [1, 1, 1], size: 1 },
};
const ALIASES = {
  eyeBeam: 'heatBeam', laser: 'heatBeam', beam: 'energyBeam', blast: 'repulsor', arc: 'lightningArc', shock: 'lightningArc',
  lightning: 'lightningArc', thunder: 'lightningStrike', grapple: 'grappleLine', rope: 'grappleLine', swing: 'swingLine',
  zip: 'zipLine', sticky: 'stickyLine', chain: 'chainLine', burningChain: 'chainLine', claws: 'clawSlash', slash: 'clawSlash',
  afterimages: 'afterimage', speedDash: 'lightningDash', portals: 'portal', magnet: 'magnetField', field: 'magnetField',
  roots: 'vines', vineTrap: 'vines', smokeBomb: 'smoke', laughingGas: 'gas', pollen: 'spores', ice: 'iceFloor',
  flight: 'hover', fly: 'hover', frost: 'frostBreath', doorway: 'door', pane: 'door', squarePortal: 'door',
};
export const EFFECT_NAMES = Object.keys(EFFECTS);

// projectile looks (move.projectile.fx)
const PJ_ORB = 0, PJ_SHIELD = 1, PJ_HAMMER = 2, PJ_METAL = 3, PJ_CLOUD = 4, PJ_SHARD = 5, PJ_ARROW = 6, PJ_FIRE = 7,
  PJ_BOLT = 8, PJ_CARD = 9, PJ_VINE = 10, PJ_FLARE = 11, PJ_CALTROPS = 12, PJ_CANISTER = 13, PJ_CORDON = 14, PJ_STICK = 15,
  PJ_RAIL = 16, PJ_VOID = 17, PJ_STREAMERS = 18, PJ_BELL = 19, PJ_LOG = 20, PJ_STONE = 21, PJ_SNARE = 22;
export const PROJ = {
  orb: PJ_ORB, shield: PJ_SHIELD, shieldThrow: PJ_SHIELD, hammer: PJ_HAMMER, hammerThrow: PJ_HAMMER, metal: PJ_METAL,
  scrap: PJ_METAL, cloud: PJ_CLOUD, gas: PJ_CLOUD, spores: PJ_CLOUD, smoke: PJ_CLOUD, shard: PJ_SHARD, ice: PJ_SHARD,
  glass: PJ_SHARD, arrow: PJ_ARROW, fire: PJ_FIRE, fireball: PJ_FIRE, bolt: PJ_BOLT, lightning: PJ_BOLT, card: PJ_CARD,
  paper: PJ_CARD, note: PJ_CARD, vine: PJ_VINE, vines: PJ_VINE, flare: PJ_FLARE, caltrops: PJ_CALTROPS, canister: PJ_CANISTER,
  cordon: PJ_CORDON, stick: PJ_STICK, rail: PJ_RAIL, voidPool: PJ_VOID, streamers: PJ_STREAMERS, popper: PJ_STREAMERS,
  bell: PJ_BELL, handBell: PJ_BELL, log: PJ_LOG, caber: PJ_LOG, stone: PJ_STONE, rock: PJ_STONE, boulder: PJ_STONE,
  snare: PJ_SNARE, resin: PJ_SNARE,
};
export const PROJ_NAMES = Object.keys(PROJ);

// guesses for moves that carry no fx yet (anim id keywords); data always wins
const GUESS_MOVE = [
  [/heat|laser|eyeBeam/i, 'heatBeam'], [/beam|repuls/i, 'energyBeam'], [/arcFlash|lightning|thunder|shortCircuit|shock/i, 'lightningArc'],
  [/rope|grapple|lineCast|chainCast|zipLine|swingLine|lineUp/i, 'grappleLine'], [/claw/i, 'clawSlash'], [/portal/i, 'portal'],
  [/magnet|field/i, 'magnetField'], [/vine|frond|fungus|burrow|forest|rootWalk/i, 'vines'], [/spore|pollen/i, 'spores'],
  [/smoke/i, 'smoke'], [/gas|laugh/i, 'gas'], [/iceFloor|frostFloor/i, 'iceFloor'], [/frost|breath/i, 'frostBreath'],
  [/hover|flight|fly/i, 'hover'], [/afterimage|blur/i, 'afterimage'],
];
const GUESS_PROJ = [
  [/spore|pollen|gas|smoke/i, 'cloud'], [/shard|glass|ice/i, 'shard'], [/note|crane|card|paper/i, 'card'],
  [/arcFlash|lightning|bolt|lineCast/i, 'bolt'], [/handToGround|vine|root/i, 'vine'], [/shield/i, 'shield'],
  [/hammerThrow/i, 'hammer'], [/arrow/i, 'arrow'], [/fire|flame|pour/i, 'fire'], [/scrap|metal/i, 'metal'],
];

// ------------------------------------------------------------------------------------------- scratch + tables
const RT = new Float32Array(1024), RS = new Float32Array(1024);   // random tables: [0,1) and [-1,1)
{ let x = 0x2545f491; for (let i = 0; i < 1024; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; RT[i] = (x >>> 0) / 4294967296; RS[i] = RT[i] * 2 - 1; } }

const G = new Float64Array(16);         // one segment being built: A xyz wA, B xyz wB, rgba, style seed uA uB
const PL = new Float64Array(48 * 6);    // polyline: x y z w a u per point
const BR = new Float64Array(6);         // polyline brush: r g b a style seed
const V3 = new Float64Array(24);        // joint fetch outputs
const BQ = new Float64Array(24);        // blob being built: c xyz, bevel, X xyz, Y xyz, Z xyz, size xyz, mat, emissive, rgb, gloss
const CQ = new Float64Array(20);        // capsule being built: a xyz ra, b xyz rb, ref xyz, rgb, gloss, emissive, mat
const TMP = new Float64Array(16);

const NS = 40;                          // live effect slots
const SI = 8, SF = 28;
// int fields
const I_KIND = 0, I_OWNER = 1, I_LIVE = 2, I_FROM = 3, I_TO = 4, I_V = 5, I_SEED = 6, I_FLAG = 7;
// float fields
const F_AGE = 0, F_FIRE = 1, F_END = 2, F_LIFE = 3, F_FADE = 4, F_FADEAT = 5, F_R = 6, F_G = 7, F_B = 8, F_SIZE = 9,
  F_REACH = 10, F_OX = 11, F_OY = 12, F_OZ = 13, F_TX = 14, F_TY = 15, F_TZ = 16, F_DIR = 17, F_P0 = 18;

const MAXE = 32, EH = 10;               // tracked projectiles, trail history length (+2 trail rows for trait props)
const EB = 64;                          // echo pose history (sim frames) per fighter
const GH = 10;                          // ghost history snapshots per fighter
const JN = 22;                          // puppet joints
const GHOST_BONES = new Int32Array([1, 3, 3, 4, 4, 5, 6, 7, 7, 9, 10, 11, 11, 13, 14, 15, 15, 16, 18, 19, 19, 20, 6, 10, 14, 18]);
const GHOST_W = new Float32Array([0.085, 0.05, 0.06, 0.035, 0.03, 0.035, 0.03, 0.045, 0.035, 0.045, 0.035, 0.03, 0.04]);

function segPool(max) { return { inst: new Float32Array(max * SEG_FLOATS), n: 0, max }; }

export function createKitFx() {
  return {
    add: segPool(640), alpha: segPool(320),
    si: new Int32Array(NS * SI), sf: new Float64Array(NS * SF), smove: new Array(NS).fill(''), sspec: new Array(NS).fill(null),
    // per fighter: slots 0, 1 are the point fighters; 2, 3 their tag partners (benched, swapped in by swapKitSlots)
    moves: [new Map(), new Map(), new Map(), new Map()], proj: [new Map(), new Map(), new Map(), new Map()], fighter: [null, null, null, null],
    curMove: ['', ''], started: new Int32Array(2), lastMf: new Int32Array(2),
    hoverSlot: new Int32Array([-1, -1]), runSlot: new Int32Array([-1, -1]),
    ghost: [new Float32Array(GH * JN * 3), new Float32Array(GH * JN * 3)], ghostN: new Int32Array(2),
    ghostHead: new Int32Array(2), ghostClock: new Float64Array(2), ghostOn: new Float64Array(2), ghostCol: new Float64Array(6),
    accent: [new Float32Array([1.6, 0.9, 0.4]), new Float32Array([0.5, 0.9, 1.6]), new Float32Array([1.6, 0.9, 0.4]), new Float32Array([0.5, 0.9, 1.6])],
    // projectiles
    eh: new Float32Array((MAXE + 2) * EH * 3), ehN: new Int32Array(MAXE + 2), ehHead: new Int32Array(MAXE + 2), eWas: new Int32Array(MAXE),
    eLast: new Float64Array(MAXE * 4), eSpec: new Array(MAXE).fill(null), eOwner: new Int32Array(MAXE), eSpin: new Float64Array(MAXE), eAge: new Float64Array(MAXE), eFake: new Int32Array(MAXE),
    defaultProj: { kind: PJ_ORB, recall: false, r: 1, g: 1, b: 1, accent: true, size: 1 },
    // trait-driven marks (fighter.fx doors / echo / prop), per point side
    doorK: new Float64Array(4), doorX: new Float64Array(4), doorFlash: new Float64Array(4),
    echoBuf: [new Float32Array(EB * JN * 3), new Float32Array(EB * JN * 3)], echoRoot: new Float64Array(2 * EB * 3),
    echoFr: new Int32Array(2 * EB), echoHead: new Int32Array(2), echoN: new Int32Array(2), echoFrame: new Int32Array([-1, -1]),
    echoRest: [new Float32Array(JN * 3), new Float32Array(JN * 3)], echoRestRoot: new Float64Array(6), echoWas: new Int32Array(2),
    echoStamp: new Int32Array(2), echoWin: new Int32Array(8), echoWinRoot: new Float64Array(12), echoK: new Float64Array(2),
    propOn: new Int32Array(2), propX: new Float64Array(4), propSpin: new Float64Array(2), echoPos: new Float64Array(4),
    compPos: new Float64Array(6), compOn: new Int32Array(2), compFlap: new Float64Array(2), compRide: new Int32Array(2),
    compRide3: new Float64Array(6), compDir: new Float64Array([1, 1]), compEnt: new Int32Array(2),
    patchK: new Float64Array(4), patchX: new Float64Array(4),
    rc: 1, live: 0, anims: null, t: 0, floorY: 0,
    stats: { slots: 0, segs: 0 },
  };
}

// ------------------------------------------------------------------------------------------- data compile

function parseColor(c, out) {
  if (typeof c === 'string' && c[0] === '#' && c.length >= 7) {
    for (let k = 0; k < 3; k++) { const v = parseInt(c.substr(1 + k * 2, 2), 16) / 255; out[k] = (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)) * 2; }
    return true;
  }
  if (Array.isArray(c) && c.length >= 3) { out[0] = +c[0]; out[1] = +c[1]; out[2] = +c[2]; return true; }
  return false;
}

function compileSpec(raw, move) {
  const o = typeof raw === 'string' ? { name: raw } : (raw || {});
  const name = ALIASES[o.name] || o.name;
  const P = EFFECTS[name];
  if (!P) return null;
  const S = move.startup | 0, Ac = Math.max(move.active | 0, 1);
  const charge = o.charge != null ? o.charge | 0 : (P.charge | 0);
  const fire = o.at != null ? (o.at | 0) + charge : (P.atStart ? 1 : S + 1);
  const col = [P.color[0], P.color[1], P.color[2]];
  let v = P.v | 0;
  if (o.color === 'accent') v |= V_ACCENT; else parseColor(o.color, col);
  if (o.twin) v |= V_TWIN;
  if (o.push) v |= V_PUSH;
  if (o.square) v |= V_SQUARE;
  const total = (move.startup | 0) + (move.active | 0) + (move.recovery | 0);
  return {
    name, kind: P.kind, v,
    at: Math.max(1, fire - charge), fire,
    len: o.len != null ? o.len | 0 : (P.len || (P.atStart ? Math.max(total, 1) : Ac)),
    life: o.life != null ? +o.life : (P.life || 0),
    from: FROM[o.from || P.from || 'hand'] | 0, to: TO[o.to || P.to || 'forward'] | 0,
    r: col[0], g: col[1], b: col[2], size: (o.size || 1) * (P.size || 1), reach: +(o.reach || P.reach || 3),
  };
}

// a paid tag cancel (TAG_IN c 1) or duo super (c 2): the newcomer streaks in from behind the one leaving
const TAG_STREAK = compileSpec({ name: 'lightningDash', color: 'accent', size: 1.3 }, { startup: 0, active: 20, recovery: 0 });

function compileProj(raw, move) {
  const o = typeof raw === 'string' ? { name: raw } : (raw || {});
  const kind = PROJ[o.name];
  if (kind === undefined) return null;
  const col = [1, 1, 1];
  const has = parseColor(o.color, col);
  return { kind, recall: !!o.recall || kind === PJ_HAMMER, r: col[0], g: col[1], b: col[2], accent: !has, size: +(o.size || 1), name: o.name, move: move.id,
    fake: !!(move.projectile && move.projectile.fake), origin: (move.projectile && move.projectile.origin) || '' };
}

function guess(table, anim) {
  if (!anim) return null;
  for (let i = 0; i < table.length; i++) if (table[i][0].test(anim)) return table[i][1];
  return null;
}

/**
 * Read one fighter's effects from its json (moves[].fx, moves[].projectile.fx, fighter.fx).
 * accent: Float32Array(3) linear accent light of that slot. Returns the effect names it found (for logs and tests).
 */
/** Tag: the partner of side `side` goes on point. Swaps that side's kit with its benched slot (side + 2), no allocation. */
export function swapKitSlots(K, side) {
  const b = side + 2;
  let t = K.moves[side]; K.moves[side] = K.moves[b]; K.moves[b] = t;
  t = K.proj[side]; K.proj[side] = K.proj[b]; K.proj[b] = t;
  t = K.fighter[side]; K.fighter[side] = K.fighter[b]; K.fighter[b] = t;
  t = K.accent[side]; K.accent[side] = K.accent[b]; K.accent[b] = t;
  // the outgoing fighter's move-bound effects end; its hover and run trails stop
  K.curMove[side] = ''; K.started[side] = 0; K.ghostN[side] = 0; K.ghostOn[side] = 0;
  K.echoN[side] = 0; K.echoWas[side] = 0; K.echoK[side] = 0; K.doorK[side * 2] = 0; K.doorK[side * 2 + 1] = 0;
  K.doorFlash[side * 2] = 0; K.doorFlash[side * 2 + 1] = 0;
  K.propOn[side] = 0; K.ehN[MAXE + side] = 0; K.echoFrame[side] = -1; K.compOn[side] = 0;
  K.patchK[side * 2] = 0; K.patchK[side * 2 + 1] = 0;
  for (let w = 0; w < 4; w++) K.echoWin[side * 4 + w] = 0;
  if (K.hoverSlot[side] >= 0) { fadeSlot(K, K.hoverSlot[side]); K.hoverSlot[side] = -1; }
  if (K.runSlot[side] >= 0) { fadeSlot(K, K.runSlot[side]); K.runSlot[side] = -1; }
  for (let s = 0; s < NS; s++) if (K.si[s * SI + I_LIVE] && K.si[s * SI + I_OWNER] === side && BOUND[K.si[s * SI + I_KIND]]) fadeSlot(K, s);
}

/** Trait var name -> index in view.p[i].trait: the trait module's VARS list, then the json's trait.vars, then a number. */
function traitVar(name, vars, json, def) {
  if (typeof name === 'number') return name | 0;
  if (typeof name !== 'string') return def;
  if (vars) { const i = vars.indexOf(name); if (i >= 0) return i; }
  const tv = json && json.trait && json.trait.vars;
  if (tv && tv[name] != null) return tv[name] | 0;
  return def;
}
const UNIT = { cm: 0.01, units: 0.0001, m: 1 };
function compileMarkColor(o, def) {
  const col = [def[0], def[1], def[2]];
  const has = parseColor(o.color, col);
  return { r: col[0], g: col[1], b: col[2], accent: !has };
}
/**
 * fighter.fx.doors: standing door frames at trait x vars. Door j stands while its life var is above 0 (it fades over
 * its last `fade` frames), or, with no life vars, while the count var is above j. w / h: the frame in cm.
 * flash: TRAIT event codes that flash both doors (a shot passing through, a step through).
 */
function compileDoors(raw, vars, json) {
  const o = raw === true ? {} : raw;
  const xs = Array.isArray(o.x) ? o.x : ['doorA', 'doorB'], ls = Array.isArray(o.life) ? o.life : ['aLife', 'bLife'];
  const fl = Array.isArray(o.flash) ? o.flash : [3, 4];
  let fm = 0;
  for (const c of fl) fm |= 1 << (c & 31);
  return Object.assign(compileMarkColor(o, [0.5, 1.9, 2.6]), {
    count: traitVar(o.count || 'doors', vars, json, -1), x0: traitVar(xs[0], vars, json, -1), x1: traitVar(xs[1], vars, json, -1),
    life0: traitVar(ls[0], vars, json, -1), life1: traitVar(ls[1], vars, json, -1), fade: Math.max(1, (o.fade || 30) | 0),
    unit: UNIT[o.unit || 'cm'] || 0.01, hw: (+(o.w || 60)) * 0.005, hh: (+(o.h || 150)) * 0.005, flash: fm,
  });
}
/** fighter.fx.echo: a see-through copy at trait vars x/y/facing while `on`, repeating his moves `delay` frames later. */
function compileEcho(raw, vars, json) {
  const o = raw === true ? {} : raw;
  const kinds = Array.isArray(o.kinds) ? o.kinds : ['special', 'oath'];
  return Object.assign(compileMarkColor(o, [0.8, 1.3, 3.0]), {
    on: traitVar(o.on || 'echo', vars, json, 0), x: traitVar(o.x || 'echoX', vars, json, 2), y: traitVar(o.y || 'echoY', vars, json, 3),
    facing: traitVar(o.facing || 'echoFacing', vars, json, 4), stamp: traitVar(o.stamp || 'placeStamp', vars, json, 5),
    delay: Math.max(1, Math.min(EB - 4, (o.delay || 36) | 0)), unit: UNIT[o.unit || 'units'] || 0.0001,
    special: kinds.indexOf('special') >= 0, oath: kinds.indexOf('oath') >= 0, normal: kinds.indexOf('normal') >= 0, command: kinds.indexOf('command') >= 0,
  });
}
/** fighter.fx.prop: a thrown weapon the trait flies (no entity): drawn with a projectile look while `state` is in `show`. */
function compileProp(raw, vars, json) {
  const o = raw;
  const look = compileProj({ name: o.look || 'shield', color: o.color, size: o.size }, { id: '' });
  if (!look) return null;
  const show = Array.isArray(o.show) ? o.show : [2, 3, 4], floor = Array.isArray(o.floor) ? o.floor : [3];
  let sm = 0, fm = 0;
  for (const v of show) sm |= 1 << (v & 31);
  for (const v of floor) fm |= 1 << (v & 31);
  return { look, state: traitVar(o.state || 'door', vars, json, -1), x: traitVar(o.x || 'doorX', vars, json, -1), y: traitVar(o.y || 'doorY', vars, json, -1),
    unit: UNIT[o.unit || 'units'] || 0.0001, show: sm, floor: fm, replacesRecall: o.replacesRecall !== false };
}
/** fighter.fx.orbit: up to `max` small bodies circling the head, as many as the count var says (the Regent's moons). */
function compileOrbit(raw, vars, json) {
  const o = raw === true ? {} : raw;
  return Object.assign(compileMarkColor(o, [0.16, 0.16, 0.19]), {
    count: traitVar(o.count || 'moons', vars, json, -1), max: Math.max(1, Math.min(12, (o.max || 9) | 0)),
    radius: +(o.radius || 0.34), size: +(o.size || 1), glow: !!o.glow,
    // the next moon fades in as this var climbs to growMax (the Regent's moonTimer, 0..239)
    grow: o.grow ? traitVar(o.grow, vars, json, -1) : -1, growMax: Math.max(1, +(o.growMax || 240)),
  });
}
/** fighter.fx.flash: [{code, color, on: 'opponent' | 'self', size}]: a flash on a fighter when this one's TRAIT event a = code. */
function compileFlash(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const o of list) {
    if (!o || o.code == null) continue;
    out.push(Object.assign(compileMarkColor(o, [1.6, 1.6, 1.6]), { code: o.code | 0, other: o.on !== 'self', size: +(o.size || 1) }));
  }
  return out.length ? out : null;
}
/**
 * fighter.fx.companion: a mechanical hawk (Burr) hovering x/y cm ahead of and above her feet, following her. Her
 * projectiles whose move has projectile.origin === origin are drawn as him flying that path. hp / hpMax drive the
 * damage looks (66 %, 33 %); `up` 0 = down (he lies by her).
 */
function compileCompanion(raw, vars, json) {
  const o = raw === true ? {} : raw;
  const lamp = [2.4, 1.5, 2.2];
  parseColor(o.lamp, lamp);
  return Object.assign(compileMarkColor(o, [0.09, 0.36, 0.36]), {
    x: (+(o.x != null ? o.x : 104)) * 0.01, y: (+(o.y != null ? o.y : 138)) * 0.01, size: +(o.size || 1),
    hp: traitVar(o.hp || 'burrHp', vars, json, -1), hpMax: Math.max(1, +(o.hpMax || 600)), up: traitVar(o.up || 'burr', vars, json, -1),
    origin: o.origin || 'burr', lr: lamp[0], lg: lamp[1], lb: lamp[2], perch: traitVar(o.perch || 'perch', vars, json, -1),
  });
}

/** fighter.fx.on: [{code, fx, x: 'b' | 'c'}]: an effect started on this fighter's TRAIT event a = code; x names the
 *  event field that holds a world x in cm, where it lands (a storm bolt from the sky onto that spot). */
function compileOn(raw) {
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const o of list) {
    if (!o || o.code == null || !o.fx) continue;
    const spec = compileSpec(o.fx, { startup: 0, active: (o.len || 12) | 0, recovery: 0 });
    if (spec) out.push({ code: o.code | 0, spec, xf: o.x === 'b' ? 4 : o.x === 'c' ? 5 : o.x === 'd' ? 6 : -1 });
  }
  return out.length ? out : null;
}
/** fighter.fx.crackle: small arcs crawling at a body point, as many as the count var (up to max), while `while` > 0. */
function compileCrackle(raw, vars, json) {
  const o = raw;
  return Object.assign(compileMarkColor(o, [1.1, 1.5, 3.6]), {
    count: traitVar(o.count || 'storm', vars, json, -1), max: Math.max(1, Math.min(4, (o.max || 3) | 0)),
    gate: o.while ? traitVar(o.while, vars, json, -1) : -1, from: FROM[o.from || 'hand'] | 0,
  });
}

/**
 * fighter.fx.aura: [{var, min, max, color, on: 'self' | 'opponent', at: body point, style}] drawn while trait var > min,
 * stronger toward max. Styles: glow, haze (heat shimmer + streaks), smoke, hum (rings at the head), knit (bone-white
 * flecks), strands (resin on the legs), thrum (rings at the feet), plates (rime plates, one per step of the var).
 */
const AURA_STYLE = { glow: 0, haze: 1, smoke: 2, hum: 3, knit: 4, strands: 5, thrum: 6, plates: 7 };
function compileAura(raw, vars, json) {
  const list = Array.isArray(raw) ? raw : [raw];
  const out = [];
  for (const o of list) {
    if (!o || !o.var) continue;
    const v = traitVar(o.var, vars, json, -1);
    if (v < 0) continue;
    out.push(Object.assign(compileMarkColor(o, [1.6, 0.5, 0.3]), {
      v, min: +(o.min || 0), max: +(o.max || 1), other: o.on === 'opponent', style: AURA_STYLE[o.style || 'glow'] | 0,
      at: FROM[o.at || (o.style === 'strands' || o.style === 'thrum' ? 'feet' : o.style === 'hum' ? 'head' : 'chest')] | 0, size: +(o.size || 1),
    }));
  }
  return out.length ? out : null;
}
/** fighter.fx.disguise: {var, edge}: while the var > 0 the renderer draws the opponent's body and palette. */
function compileDisguise(raw, vars, json) {
  const o = raw === true ? {} : raw;
  const edge = [0.74, 0.77, 0.81];
  parseColor(o.edge, edge);
  const v = traitVar(o.var || 'disguise', vars, json, -1);
  return v < 0 ? null : { v, er: edge[0], eg: edge[1], eb: edge[2] };
}
/** fighter.fx.patches: flat floor patches (Svalla's ice) at trait vars x (cm) while their life vars > 0, like the doors. */
function compilePatches(raw, vars, json) {
  const o = raw;
  const xs = Array.isArray(o.x) ? o.x : ['iceA', 'iceB'], ls = Array.isArray(o.life) ? o.life : ['aLife', 'bLife'];
  return Object.assign(compileMarkColor(o, [0.75, 1.0, 1.25]), {
    x0: traitVar(xs[0], vars, json, -1), x1: traitVar(xs[1], vars, json, -1), life0: traitVar(ls[0], vars, json, -1), life1: traitVar(ls[1], vars, json, -1),
    count: traitVar(o.count || 'patches', vars, json, -1), fade: Math.max(1, (o.fade || 30) | 0), hw: (+(o.w || 170)) * 0.005,
    unit: UNIT[o.unit || 'cm'] || 0.01, look: o.look === 'resin' ? ST_RESIN : o.look === 'moss' ? ST_MOSS : ST_ICE,
  });
}

// Stopgap until the kits carry these in fighter.fx (data wins when it does): the trait-driven looks per fighter id.
const DEFAULT_FIGHTER_FX = {
  ledger: { prop: { look: 'shield', state: 'door', x: 'doorX', y: 'doorY', show: [2, 3, 4], floor: [3] } },
  ninefold: { echo: true },
  the_regent: { orbit: { count: 'moons', max: 9, grow: 'moonTimer', growMax: 240 }, flash: [{ code: 9, color: '#c8ccd8', on: 'self', size: 0.9 }] },
  // Caber: grows with his temper (view.p.size); a hot flash on himself when a tier is gained
  caber: { grow: { var: 'tier', per: 0.1 }, flash: [{ code: 1, color: '#ff6a3a', on: 'self', size: 1.3 }] },
  // Velvet Hammer (src/sim/traits/velvet_hammer.js): the maul flies home as trait state; storm crawls on her hand
  svalla: {
    patches: { x: ['iceA', 'iceB'], life: ['aLife', 'bLife'], w: 170, color: '#bfe8ff' },
    aura: [{ var: 'armour', max: 2, style: 'plates', color: '#cfefff' }],
    on: [{ code: 2, fx: { name: 'frostBreath', color: '#cfefff', size: 0.6 } }],
  },
  ossuary: {
    aura: [{ var: 'under', max: 300, style: 'glow', color: '#ff2a2a', size: 1.2 }, { var: 'healing', max: 2, style: 'knit', color: '#f2ead6' }],
  },
  redline: {
    aura: [{ var: 'heat', min: 499, max: 1000, style: 'haze', color: '#ff5a24' }, { var: 'overheat', max: 120, style: 'smoke', color: '#5a5550' }],
    on: [{ code: 2, fx: { name: 'smoke', color: '#e8eef2', size: 1.4 } }],
  },
  tremolo: {
    flash: [{ code: 1, color: '#d8ffc0', on: 'opponent' }],
    aura: [{ var: 'noteTimer', max: 36, style: 'hum', on: 'opponent', color: '#d8ffc0' }, { var: 'flightLeft', max: 300, style: 'thrum', color: '#d8ffc0', size: 0.8 }],
  },
  glasswing: {
    aura: [{ var: 'slowT', max: 120, style: 'strands', on: 'opponent', color: '#e8a83a' }],
    on: [{ code: 7, fx: { name: 'smoke', color: '#c8c4bc', size: 0.7 } }],
  },
  tin_prophet: { flash: [{ code: 4, color: '#d6dde6', on: 'self', size: 0.8 }] },
  // Mirrorjack: while `disguise` > 0 he wears the opponent's model and palette, edged in #dfe3e8 (the renderer swaps them)
  mirrorjack: { disguise: { var: 'disguise', edge: '#dfe3e8' } },
  velvet_hammer: {
    prop: { look: 'hammer', state: 'flight', x: 'maulX', y: 'maulY', show: [2, 3, 4], floor: [3] },
    crackle: { count: 'storm', max: 3, while: 'maul', color: '#c04a9a' },
    on: [{ code: 7, fx: { name: 'lightningStrike', color: '#c04a9a' }, x: 'c' }],
  },
  bramble_and_burr: { companion: { x: 104, y: 138, hp: 'burrHp', hpMax: 600, up: 'burr', origin: 'burr', color: '#2f7a7a', lamp: '#f6c8f0' } },
  // Tangent (src/sim/traits/tangent.js): 0 doors (count), 1 doorA x cm, 2 doorB x cm, 3 aLife, 4 bLife
  tangent: { doors: { count: 'doors', x: ['doorA', 'doorB'], life: ['aLife', 'bLife'], w: 60, h: 150, color: '#7fe9ff' } },
};

export function compileKit(K, slot, json, accent, vars) {
  const M = K.moves[slot], PJ = K.proj[slot];
  M.clear(); PJ.clear();
  if (accent) K.accent[slot].set(accent);
  const found = [];
  const moves = (json && json.moves) || [];
  for (const m of moves) {
    if (!m || !m.id) continue;
    let raw = m.fx;
    if (raw == null && !m.projectile) { const g = guess(GUESS_MOVE, m.anim); if (g) raw = g; }
    if (raw != null) {
      const list = [];
      for (const r of (Array.isArray(raw) ? raw : [raw])) { const s = compileSpec(r, m); if (s && list.length < 8) { list.push(s); found.push(s.name); } }
      if (list.length) M.set(m.id, list);
    }
    if (m.projectile) {
      let pr = m.projectile.fx;
      // a fake looks exactly like the move it mimics
      const like = m.projectile.looksLike || (m.projectile.fake && m.projectile.fake.looksLike);
      if (like) { const lm = moves.find((x) => x && x.id === like); if (lm && lm.projectile && lm.projectile.fx != null) pr = lm.projectile.fx; }
      if (pr == null) pr = guess(GUESS_PROJ, m.anim);
      const ps = pr != null ? compileProj(pr, m) : null;
      if (ps) { PJ.set(m.id, ps); found.push('proj:' + ps.name); }
    }
  }
  const f = (json && json.fx) || {};
  const d = (json && DEFAULT_FIGHTER_FX[json.id]) || {};
  const doors = f.doors || d.doors, echo = f.echo || d.echo, prop = f.prop || d.prop;
  const orbit = f.orbit || d.orbit, flash = f.flash || d.flash, companion = f.companion || d.companion, grow = f.grow || d.grow;
  const on = f.on || d.on, crackle = f.crackle || d.crackle, aura = f.aura || d.aura, patches = f.patches || d.patches;
  const disguise = f.disguise || d.disguise;
  if (doors && !f.doors && json.id === 'tangent' && !(vars && vars.indexOf('aLife') >= 0)) doors.life = [3, 4];
  K.fighter[slot] = {
    dash: f.dash ? compileSpec(f.dash, { startup: 0, active: 20, recovery: 0 }) : null,
    air: f.air ? compileSpec(f.air, { startup: 0, active: 600, recovery: 0 }) : null,
    run: f.run ? compileSpec(f.run, { startup: 0, active: 600, recovery: 0 }) : null,
    doors: doors ? compileDoors(doors, vars, json) : null,
    echo: echo ? compileEcho(echo, vars, json) : null,
    prop: prop ? compileProp(prop, vars, json) : null,
    orbit: orbit ? compileOrbit(orbit, vars, json) : null,
    flash: flash ? compileFlash(flash) : null,
    companion: companion ? compileCompanion(companion, vars, json) : null,
    // the body grows by `per` for each step of trait var `var` (read by the renderer: setAnimatorScale)
    grow: grow ? { v: traitVar(grow.var || 'tier', vars, json, -1), per: +(grow.per != null ? grow.per : 0.1) } : null,
    on: on ? compileOn(on) : null,
    crackle: crackle ? compileCrackle(crackle, vars, json) : null,
    aura: aura ? compileAura(aura, vars, json) : null,
    patches: patches ? compilePatches(patches, vars, json) : null,
    disguise: disguise ? compileDisguise(disguise, vars, json) : null,
  };
  const FF = K.fighter[slot];
  if (FF.dash) found.push(FF.dash.name); if (FF.air) found.push(FF.air.name); if (FF.run) found.push(FF.run.name);
  if (doors) found.push('doors'); if (echo) found.push('echo'); if (prop) found.push('prop:' + (prop.look || 'shield'));
  if (orbit) found.push('orbit'); if (flash) found.push('flash'); if (companion) found.push('companion');
  if (FF.on) for (const e of FF.on) found.push('on:' + e.spec.name); if (FF.crackle) found.push('crackle');
  if (FF.aura) for (const a of FF.aura) found.push('aura:' + a.style); if (FF.patches) found.push('patches');
  if (FF.disguise) found.push('disguise');
  return found;
}

export function clearKit(K) {
  K.si.fill(0); K.live = 0;
  K.curMove[0] = K.curMove[1] = ''; K.started.fill(0);
  K.hoverSlot.fill(-1); K.runSlot.fill(-1);
  K.ghostN.fill(0); K.ghostOn.fill(0);
  K.eWas.fill(0); K.ehN.fill(0);
  K.echoN.fill(0); K.echoWas.fill(0); K.echoK.fill(0); K.echoWin.fill(0); K.echoFrame.fill(-1); K.doorK.fill(0); K.propOn.fill(0);
  K.add.n = 0; K.alpha.n = 0;
}

// ------------------------------------------------------------------------------------------- output helpers

function seg(P) {
  if (P.n >= P.max) return;
  const d = P.inst, o = P.n * SEG_FLOATS;
  for (let k = 0; k < 16; k++) d[o + k] = G[k];
  P.n++;
}
/** Polyline PL[0..n-1] with brush BR -> n-1 segments. */
function strip(P, n) {
  for (let k = 0; k + 1 < n && P.n < P.max; k++) {
    const a = k * 6, b = a + 6;
    const d = P.inst, o = P.n * SEG_FLOATS;
    d[o] = PL[a]; d[o + 1] = PL[a + 1]; d[o + 2] = PL[a + 2]; d[o + 3] = PL[a + 3];
    d[o + 4] = PL[b]; d[o + 5] = PL[b + 1]; d[o + 6] = PL[b + 2]; d[o + 7] = PL[b + 3];
    d[o + 8] = BR[0]; d[o + 9] = BR[1]; d[o + 10] = BR[2]; d[o + 11] = BR[3] * (PL[a + 4] + PL[b + 4]) * 0.5;
    d[o + 12] = BR[4]; d[o + 13] = BR[5]; d[o + 14] = PL[a + 5]; d[o + 15] = PL[b + 5];
    P.n++;
  }
}
function blobQ(Bb) {
  if (Bb.n >= Bb.max) return;
  const d = Bb.data, o = Bb.n * 20, q = BQ;
  d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[3];
  d[o + 4] = q[4] * q[13]; d[o + 5] = q[5] * q[13]; d[o + 6] = q[6] * q[13]; d[o + 7] = q[16];
  d[o + 8] = q[7] * q[14]; d[o + 9] = q[8] * q[14]; d[o + 10] = q[9] * q[14]; d[o + 11] = -1;
  d[o + 12] = q[10] * q[15]; d[o + 13] = q[11] * q[15]; d[o + 14] = q[12] * q[15]; d[o + 15] = q[17];
  d[o + 16] = q[18]; d[o + 17] = q[19]; d[o + 18] = q[20]; d[o + 19] = q[21];
  Bb.n++;
}
function capQ(Cb) {
  if (Cb.n >= Cb.max) return;
  const d = Cb.data, o = Cb.n * 20, q = CQ;
  d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = q[3];
  d[o + 4] = q[4]; d[o + 5] = q[5]; d[o + 6] = q[6]; d[o + 7] = q[7];
  d[o + 8] = q[8]; d[o + 9] = q[9]; d[o + 10] = q[10]; d[o + 11] = -1;
  d[o + 12] = q[11]; d[o + 13] = q[12]; d[o + 14] = q[13]; d[o + 15] = q[14];
  d[o + 16] = q[15]; d[o + 17] = q[16]; d[o + 18] = 0; d[o + 19] = 0;
  Cb.n++;
}
/** Blob axes from an angle in the x-y plane (z toward the camera), right-handed. Reads TMP[15]. */
function axesZ() {
  const c = Math.cos(TMP[15]), s = Math.sin(TMP[15]);
  BQ[4] = c; BQ[5] = s; BQ[6] = 0; BQ[7] = -s; BQ[8] = c; BQ[9] = 0; BQ[10] = 0; BQ[11] = 0; BQ[12] = 1;
}

/** World position of a fighter body point -> V3[o..o+2]. */
function jp(K, i, code, o) {
  jp0(K, i, code, o);
  // a pose that went bad for a frame must not leave NaN in an effect that keeps its spawn point
  if (V3[o] !== V3[o] || V3[o + 1] !== V3[o + 1] || V3[o + 2] !== V3[o + 2]) {
    const A = K.anims[i];
    V3[o] = A.worldX || 0; V3[o + 1] = (A.worldY || 0) + (code === F_FEET || code === F_FLOOR ? 0 : 1.1); V3[o + 2] = A.worldZ || 0;
  }
}

function jp0(K, i, code, o) {
  const A = K.anims[i], W = A.P.Wj, f = A.facing;
  let j = 3;
  switch (code) {
    case F_HAND:
      // the hand furthest forward along the facing
      j = (W[27] - W[39]) * f >= 0 ? 9 : 13; break;
    case F_LEAD: j = 9; break;
    case F_REAR: j = 13; break;
    case F_EYES: V3[o] = W[15] + f * 0.05 * A.P.H; V3[o + 1] = W[16] + 0.012 * A.P.H; V3[o + 2] = W[17]; return;
    case F_HEAD: j = 5; break;
    case F_CHEST: j = 3; break;
    case F_FEET: V3[o] = (W[48] + W[60]) * 0.5; V3[o + 1] = (W[49] < W[61] ? W[49] : W[61]) - 0.06; V3[o + 2] = (W[50] + W[62]) * 0.5; return;
    case F_FLOOR: V3[o] = W[3]; V3[o + 1] = K.floorY + 0.02; V3[o + 2] = W[5]; return;
    case F_SKY: V3[o] = W[3]; V3[o + 1] = K.floorY + 8; V3[o + 2] = W[5]; return;
    default: j = 3;
  }
  V3[o] = W[j * 3]; V3[o + 1] = W[j * 3 + 1]; V3[o + 2] = W[j * 3 + 2];
}

function slotColor(K, s) {
  const sf = K.sf, b = s * SF;
  if (K.si[s * SI + I_V] & V_ACCENT) { const a = K.accent[K.si[s * SI + I_OWNER]]; TMP[0] = a[0] * 2; TMP[1] = a[1] * 2; TMP[2] = a[2] * 2; }
  else { TMP[0] = sf[b + F_R]; TMP[1] = sf[b + F_G]; TMP[2] = sf[b + F_B]; }
}
function rnd(K) { K.rc = (K.rc + 1) & 0x3fffffff; return K.rc; }

// ------------------------------------------------------------------------------------------- slots

function freeSlot(K) {
  const si = K.si;
  for (let s = 0; s < NS; s++) if (si[s * SI + I_LIVE] === 0) return s;
  // full: recycle the oldest effect
  let best = 0, age = -1;
  for (let s = 0; s < NS; s++) if (K.sf[s * SF + F_AGE] > age) { age = K.sf[s * SF + F_AGE]; best = s; }
  return best;
}

function startSlot(K, owner, spec, move) {
  const s = freeSlot(K);
  const si = K.si, sf = K.sf, a = s * SI, b = s * SF;
  for (let k = 0; k < SF; k++) sf[b + k] = 0;
  si[a + I_KIND] = spec.kind; si[a + I_OWNER] = owner; si[a + I_LIVE] = 1; si[a + I_FROM] = spec.from; si[a + I_TO] = spec.to;
  si[a + I_V] = spec.v; si[a + I_SEED] = (K.rc = (K.rc + 97) & 0x3fffffff); si[a + I_FLAG] = 0;
  sf[b + F_FIRE] = (spec.fire - spec.at) / 60; sf[b + F_END] = sf[b + F_FIRE] + spec.len / 60;
  sf[b + F_LIFE] = spec.life; sf[b + F_FADE] = spec.kind === K_ICE ? 0.6 : spec.kind === K_VINE ? 0.3 : 0.16;
  sf[b + F_FADEAT] = -1;
  sf[b + F_R] = spec.r; sf[b + F_G] = spec.g; sf[b + F_B] = spec.b; sf[b + F_SIZE] = spec.size; sf[b + F_REACH] = spec.reach;
  sf[b + F_DIR] = K.anims[owner].facing;
  K.smove[s] = move; K.sspec[s] = spec;
  return s;
}

function fadeSlot(K, s) {
  const b = s * SF;
  if (K.sf[b + F_FADEAT] < 0) K.sf[b + F_FADEAT] = K.sf[b + F_AGE];
}

/** Effect strength 1 .. 0 while fading, -1 when the slot is finished. */
function strength(K, s) {
  const sf = K.sf, b = s * SF;
  const age = sf[b + F_AGE];
  if (sf[b + F_FADEAT] < 0 && age > sf[b + F_END] + sf[b + F_LIFE]) sf[b + F_FADEAT] = age;
  if (sf[b + F_FADEAT] >= 0) {
    const k = 1 - (age - sf[b + F_FADEAT]) / sf[b + F_FADE];
    return k <= 0 ? -1 : k;
  }
  return 1;
}

// ------------------------------------------------------------------------------------------- per frame

/**
 * Advance and emit every kit effect. Call after the fighters are posed, before fx.updateFx.
 * ctx: { vn, anims, floorY, wallL, wallR, ox, oy, oz, dt, t, advanced, frozen0, frozen1, fx, Bb, Cb, events }
 */
export function updateKit(K, ctx) {
  K.anims = ctx.anims; K.floorY = ctx.floorY; K.t = ctx.t;
  K.add.n = 0; K.alpha.n = 0;
  const vn = ctx.vn;
  if (!vn) return;
  const dt = ctx.dt;
  for (let i = 0; i < 2; i++) {
    const p = vn.p[i];
    recordGhost(K, i, dt);
    const move = p.move || '';
    const mf = p.moveFrame | 0;
    const changed = move !== K.curMove[i] || mf < K.lastMf[i];
    if (changed) {
      // the move changed or restarted: effects bound to the old one fade
      for (let s = 0; s < NS; s++) {
        const a = s * SI;
        if (K.si[a + I_LIVE] && K.si[a + I_OWNER] === i && BOUND[K.si[a + I_KIND]] && K.smove[s] !== '') fadeSlot(K, s);
      }
      K.curMove[i] = move; K.started[i] = 0;
    }
    K.lastMf[i] = mf;
    if (move !== '') {
      const list = K.moves[i].get(move);
      if (list) {
        for (let k = 0; k < list.length; k++) {
          if (K.started[i] & (1 << k)) continue;
          if (mf >= list[k].at) { K.started[i] |= 1 << k; startSlot(K, i, list[k], move); }
        }
      }
    }
    const F = K.fighter[i];
    if (F) {
      if (F.air) {
        // hover while airborne
        const up = p.airborne || p.y > 0.05;
        const hs = K.hoverSlot[i];
        const has = hs >= 0 && K.si[hs * SI + I_LIVE] && K.si[hs * SI + I_KIND] === K_HOVER && K.si[hs * SI + I_OWNER] === i;
        if (up && !has) K.hoverSlot[i] = startSlot(K, i, F.air, '');
        else if (!up && hs >= 0) { if (has) fadeSlot(K, hs); K.hoverSlot[i] = -1; }
      }
      if (F.run) {
        // afterimages while moving fast
        const fast = p.state === 'dashF' || p.state === 'dashB' || p.vx > 0.07 || p.vx < -0.07;
        const rs = K.runSlot[i];
        const has = rs >= 0 && K.si[rs * SI + I_LIVE] && K.si[rs * SI + I_KIND] === K_GHOST && K.si[rs * SI + I_OWNER] === i;
        if (fast && !has) K.runSlot[i] = startSlot(K, i, F.run, '');
        else if (!fast && rs >= 0) { if (has) fadeSlot(K, rs); K.runSlot[i] = -1; }
      }
      // trait-driven marks: standing doors, the echo, a weapon the trait flies home
      if (F.doors) upDoors(K, i, F.doors, p, ctx);
      if (F.echo) upEcho(K, i, F.echo, p, ctx, changed);
      if (F.prop) upProp(K, i, F.prop, p, ctx);
      if (F.orbit) upOrbit(K, i, F.orbit, p, ctx);
      if (F.crackle) upCrackle(K, i, F.crackle, p);
      if (F.aura) for (let q = 0; q < F.aura.length; q++) upAura(K, i, F.aura[q], p, ctx);
      if (F.patches) upPatches(K, i, F.patches, p, ctx);
    }
  }
  // dash events start the fighter's dash effect
  const ev = ctx.events;
  if (ev && ev.count) {
    for (let k = 0; k < ev.count; k++) {
      const o = k * 8, type = ev.data[o], pi = ev.data[o + 2];
      if (type === 26 && (pi === 0 || pi === 1) && K.fighter[pi] && K.fighter[pi].dash) {
        const s = startSlot(K, pi, K.fighter[pi].dash, '');
        jp(K, pi, F_CHEST, 0);
        K.sf[s * SF + F_OX] = V3[0]; K.sf[s * SF + F_OY] = V3[1] - 0.25; K.sf[s * SF + F_OZ] = V3[2];
      } else if (type === 27 && (pi === 0 || pi === 1) && K.fighter[pi]) {
        const code = ev.data[o + 3], FF = K.fighter[pi];
        // a shot or a step went through the doors: both flash
        if (FF.doors && code >= 0 && code < 31 && (FF.doors.flash >> code) & 1) { K.doorFlash[pi * 2] = 1; K.doorFlash[pi * 2 + 1] = 1; }
        if (FF.flash) for (let q = 0; q < FF.flash.length; q++) if (FF.flash[q].code === code) flashOn(K, pi, FF.flash[q], ctx);
        if (FF.on) for (let q = 0; q < FF.on.length; q++) {
          const E = FF.on[q];
          if (E.code !== code) continue;
          const sl = startSlot(K, pi, E.spec, '');
          if (E.xf >= 0) {
            // lands on the spot the event names (world x in cm), on the floor
            K.si[sl * SI + I_FLAG] |= 4;
            K.sf[sl * SF + F_TX] = ctx.ox + ev.data[o + E.xf] * 0.01; K.sf[sl * SF + F_TY] = K.floorY + 0.05; K.sf[sl * SF + F_TZ] = ctx.oz;
          }
        }
      } else if (type === 34 && (pi === 0 || pi === 1) && ev.data[o + 5] > 0 && vn.team && vn.team[pi] && vn.team[pi].partner) {
        // TAG_IN on a paid cancel (c 1) or duo super (c 2): the newcomer appears in range; a streak from behind the
        // fighter leaving to it sells the jump
        const pt = vn.team[pi].partner, np = vn.p[pi];
        const away = np.x >= pt.x ? -1 : 1;
        const s = startSlot(K, pi, TAG_STREAK, '');
        K.sf[s * SF + F_OX] = ctx.ox + pt.x + away * 0.6; K.sf[s * SF + F_OY] = ctx.oy + pt.y + 0.85; K.sf[s * SF + F_OZ] = ctx.oz;
        K.sf[s * SF + F_END] = 0.42;
      }
    }
  }
  // run every live slot
  let live = 0;
  for (let s = 0; s < NS; s++) {
    const a = s * SI;
    if (!K.si[a + I_LIVE]) continue;
    const owner = K.si[a + I_OWNER];
    const frozen = owner === 0 ? ctx.frozen0 : ctx.frozen1;
    if (!frozen) K.sf[s * SF + F_AGE] += dt;
    const k = strength(K, s);
    if (k < 0) { K.si[a + I_LIVE] = 0; if (K.si[a + I_KIND] === K_FIELD) releaseMetal(K, s, ctx.fx); continue; }
    live++;
    switch (K.si[a + I_KIND]) {
      case K_BEAM: upBeam(K, s, k, ctx); break;
      case K_ARC: upArc(K, s, k, ctx); break;
      case K_LINE: upLine(K, s, k, ctx); break;
      case K_SLASH: upSlash(K, s, k); break;
      case K_GHOST: if (k > K.ghostOn[owner]) { K.ghostOn[owner] = k; slotColor(K, s); K.ghostCol[owner * 3] = TMP[0]; K.ghostCol[owner * 3 + 1] = TMP[1]; K.ghostCol[owner * 3 + 2] = TMP[2]; } break;
      case K_DASH: upDash(K, s, k, ctx); break;
      case K_PORTAL: upPortal(K, s, k, ctx); break;
      case K_FIELD: upField(K, s, k, ctx); break;
      case K_VINE: upVine(K, s, k, ctx); break;
      case K_CLOUD: upCloud(K, s, ctx); break;
      case K_ICE: upIce(K, s, k, ctx); break;
      case K_HOVER: upHover(K, s, k, ctx); break;
      case K_BREATH: upBreath(K, s, k, ctx); break;
      case K_RECALL: upRecall(K, s, ctx); break;
      case K_SPIN: upSpin(K, s, k, ctx); break;
      case K_SPIKE: upSpike(K, s, k, ctx); break;
      case K_BULB: upBulb(K, s, k, ctx); break;
      case K_BED: upBed(K, s, k, ctx); break;
      case K_STREAMERS: upStreamers(K, s, k, ctx); break;
      case K_CONFETTI: upConfetti(K, s, ctx); break;
      case K_FLAG: upFlag(K, s, k, ctx); break;
      default: K.si[a + I_LIVE] = 0;
    }
  }
  K.live = live;
  for (let i = 0; i < 2; i++) { if (K.ghostOn[i] > 0) drawGhosts(K, i, K.ghostOn[i]); K.ghostOn[i] = 0; }
  K.compRide[0] = 0; K.compRide[1] = 0; K.compEnt[0] = 0; K.compEnt[1] = 0;
  upProjectiles(K, ctx);
  for (let i = 0; i < 2; i++) { const F = K.fighter[i]; if (F && F.companion) upCompanion(K, i, F.companion, vn.p[i], ctx); else K.compOn[i] = 0; }
  K.stats.slots = live; K.stats.segs = K.add.n + K.alpha.n;
}

// ------------------------------------------------------------------------------------------- beams

function upBeam(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, i = K.si[s * SI + I_OWNER], seed = K.si[s * SI + I_SEED], v = K.si[s * SI + I_V];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  const f = K.anims[i].facing;
  jp(K, i, K.si[s * SI + I_FROM], 0);
  slotColor(K, s);
  const r = TMP[0], g = TMP[1], bl = TMP[2];
  const ox = V3[0], oy = V3[1], oz = V3[2] + 0.04;
  const A = K.add, P = ctx.fx.add;
  if (age < fire) {
    // charge: a growing hot point and sparks drawn in
    const c = age / (fire > 1e-3 ? fire : 1e-3);
    SQ.set(SQ_DEFAULT);
    SQ[0] = ox; SQ[1] = oy; SQ[2] = oz; SQ[6] = (0.06 + 0.16 * c) * size; SQ[8] = r * 1.2; SQ[9] = g * 1.2; SQ[10] = bl * 1.2; SQ[11] = 0.9;
    SQ[12] = 0.04; SQ[13] = SH_GLOW;
    spawnQ(P);
    const n = rnd(K);
    const ang = RT[n & 1023] * 6.283, rr = 0.35 * size;
    SQ.set(SQ_DEFAULT);
    SQ[0] = ox + Math.cos(ang) * rr; SQ[1] = oy + Math.sin(ang) * rr; SQ[2] = oz;
    SQ[3] = -Math.cos(ang) * rr * 6; SQ[4] = -Math.sin(ang) * rr * 6; SQ[6] = 0.012; SQ[8] = r; SQ[9] = g; SQ[10] = bl;
    SQ[12] = 0.16; SQ[13] = SH_SPARK; SQ[14] = 0.02;
    spawnQ(P);
    return;
  }
  // aim: straight up for pillars, at the opponent's chest when roughly ahead, else straight
  let ux = f, uy = 0;
  const up = K.si[s * SI + I_TO] === T_CEIL;
  if (up) { ux = 0; uy = 1; }
  else {
    jp(K, 1 - i, F_CHEST, 3);
    const dx = (V3[3] - ox) * f, dy = V3[4] - oy;
    if (dx > 0.3 && dy < dx * 0.5 && dy > -dx * 0.5) { const l = Math.sqrt(dx * dx + dy * dy); ux = f * dx / l; uy = dy / l; }
  }
  const tf = age - fire;
  const grow = tf < 0.07 ? tf / 0.07 : 1;
  let L = sf[b + F_REACH];
  let hitBody = 0;
  if (!up) {
    // stop at the stage wall or at the opponent's body
    const lw = ((ux > 0 ? ctx.wallR : ctx.wallL) - ox) / ux;
    if (lw > 0 && lw < L) L = lw;
    const A1 = K.anims[1 - i];
    const lt = (A1.worldX - f * 0.16 - ox) / ux;
    if (lt > -0.4 && lt < L && !(v & V_FAN)) {
      const yb = oy + uy * (lt > 0 ? lt : 0);
      if (yb > A1.worldY - 0.05 && yb < A1.worldY + A1.P.H * 1.02) { L = lt > 0.05 ? lt : 0.05; hitBody = 1; }
    }
  }
  L *= grow;
  const pulse = 1 + 0.18 * Math.sin(K.t * 70 + seed);
  const w = (v & V_SHORT ? 0.1 : 0.075) * size * pulse * (0.4 + 0.6 * k) * (up ? 2.2 : 1);
  const twin = (v & V_TWIN) !== 0;
  if (v & V_FAN) {
    // prism fan: five rays, each with its own tint
    for (let q = 0; q < 5; q++) {
      const a = (q - 2) * 0.2, c = Math.cos(a), sn = Math.sin(a);
      TMP[8] = ox; TMP[9] = oy; TMP[10] = oz + (q - 2) * 0.01; TMP[11] = ux * c - uy * sn * f; TMP[12] = uy * c + ux * sn * f;
      TMP[13] = L * (1 - Math.abs(q - 2) * 0.12); TMP[14] = w * 0.8;
      TMP[0] = r * (q === 1 ? 0.6 : 1); TMP[1] = g * (q === 3 ? 0.7 : 1); TMP[2] = bl * (q === 0 || q === 4 ? 2.2 : 0.8);
      beamRay(A, k, seed + q);
    }
  } else {
    for (let p = 0; p < (twin ? 2 : 1); p++) {
      TMP[8] = ox; TMP[9] = oy; TMP[10] = oz + (twin ? (p === 0 ? -0.032 : 0.032) : 0); TMP[11] = ux; TMP[12] = uy; TMP[13] = L; TMP[14] = w;
      TMP[0] = r; TMP[1] = g; TMP[2] = bl;
      beamRay(A, k, seed);
    }
  }
  const ex = ox + ux * L, ey = oy + uy * L;
  // muzzle flare and the impact splash
  SQ.set(SQ_DEFAULT);
  SQ[0] = ox; SQ[1] = oy; SQ[2] = oz + 0.02; SQ[6] = 0.2 * size * pulse * (up ? 2 : 1); SQ[8] = r; SQ[9] = g; SQ[10] = bl; SQ[11] = 0.8 * k;
  SQ[12] = 0.035; SQ[13] = SH_GLOW;
  spawnQ(P);
  if (grow >= 1 && !up && !(v & V_FAN)) {
    SQ[0] = ex; SQ[1] = ey; SQ[6] = (hitBody ? 0.42 : 0.3) * size * pulse; SQ[11] = 0.9 * k;
    spawnQ(P);
    for (let q = 0; q < 2; q++) {
      const n = rnd(K);
      SQ.set(SQ_DEFAULT);
      SQ[0] = ex; SQ[1] = ey; SQ[2] = oz; SQ[3] = -ux * (2 + RT[n & 1023] * 4) + RS[(n + 7) & 1023] * 3;
      SQ[4] = RS[(n + 13) & 1023] * 4 + 1.5; SQ[5] = RS[(n + 5) & 1023] * 2; SQ[6] = 0.014;
      SQ[8] = r * 1.4; SQ[9] = g * 1.4; SQ[10] = bl * 1.4; SQ[12] = 0.18 + RT[(n + 3) & 1023] * 0.12; SQ[13] = SH_SPARK;
      SQ[14] = 0.018; SQ[15] = 6; SQ[16] = 2;
      spawnQ(P);
    }
  }
  if (up && grow >= 1) {
    // a pillar throws motes up its length
    const n = rnd(K);
    SQ.set(SQ_DEFAULT);
    SQ[0] = ox + RS[n & 1023] * w * 1.5; SQ[1] = oy + RT[(n + 1) & 1023] * 2.5; SQ[2] = oz + 0.05; SQ[4] = 3 + RT[(n + 2) & 1023] * 3;
    SQ[6] = 0.02; SQ[8] = r; SQ[9] = g; SQ[10] = bl; SQ[12] = 0.4; SQ[13] = SH_SPARK; SQ[14] = 0.02;
    spawnQ(P);
  }
}

/** One beam: origin TMP[8..10], direction TMP[11..12], length TMP[13], width TMP[14], colour TMP[0..2]. */
function beamRay(A, k, seed) {
  const ox = TMP[8], oy = TMP[9], oz = TMP[10], L = TMP[13], w = TMP[14];
  const ex = ox + TMP[11] * L, ey = oy + TMP[12] * L;
  // outer glow, then the core
  G[0] = ox; G[1] = oy; G[2] = oz; G[3] = w * 3.2; G[4] = ex; G[5] = ey; G[6] = oz; G[7] = w * 3.6;
  G[8] = TMP[0] * 0.3; G[9] = TMP[1] * 0.3; G[10] = TMP[2] * 0.3; G[11] = 0.6 * k; G[12] = ST_BEAM; G[13] = seed; G[14] = 0; G[15] = L;
  seg(A);
  G[3] = w; G[7] = w * 1.1; G[8] = TMP[0]; G[9] = TMP[1]; G[10] = TMP[2]; G[11] = k;
  seg(A);
}

// ------------------------------------------------------------------------------------------- lightning

/** Jagged bolt between TMP[8..10] and TMP[11..13], n points, jitter TMP[14]; writes PL. */
function boltPoints(n, seed) {
  const x0 = TMP[8], y0 = TMP[9], z0 = TMP[10], x1 = TMP[11], y1 = TMP[12], z1 = TMP[13], amp = TMP[14];
  const dx = x1 - x0, dy = y1 - y0;
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / l, ny = dx / l;
  for (let j = 0; j < n; j++) {
    const u = j / (n - 1);
    const env = j === 0 || j === n - 1 ? 0 : Math.sin(u * 3.14159) * 0.6 + 0.4;
    const off = RS[(seed + j * 37) & 1023] * amp * env;
    const o = j * 6;
    PL[o] = x0 + dx * u + nx * off; PL[o + 1] = y0 + dy * u + ny * off; PL[o + 2] = z0 + (z1 - z0) * u + RS[(seed + j * 11) & 1023] * amp * 0.4 * env;
    PL[o + 3] = 0; PL[o + 4] = 1; PL[o + 5] = u * l;
  }
}

/** Glow + core strips of the bolt in PL. Colour TMP[0..2]; TMP[5] strength, TMP[6] glow width, TMP[7] core width. */
function drawBolt(P, n, seed) {
  const r = TMP[0], g = TMP[1], b = TMP[2], k = TMP[5];
  BR[0] = r * 0.35; BR[1] = g * 0.35; BR[2] = b * 0.35; BR[3] = 0.7 * k; BR[4] = ST_BOLT; BR[5] = seed;
  for (let j = 0; j < n; j++) PL[j * 6 + 3] = TMP[6];
  strip(P, n);
  BR[0] = r * 0.3 + 0.9; BR[1] = g * 0.3 + 0.9; BR[2] = b * 0.3 + 0.9; BR[3] = k;
  for (let j = 0; j < n; j++) PL[j * 6 + 3] = TMP[7];
  strip(P, n);
}

function upArc(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, i = K.si[s * SI + I_OWNER];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE], reach = sf[b + F_REACH];
  const from = K.si[s * SI + I_FROM];
  slotColor(K, s);
  const f = K.anims[i].facing;
  // re-jag every 45 ms
  const seed = (K.si[s * SI + I_SEED] + ((K.t * 22) | 0) * 131) & 0x3fffffff;
  const A = K.add, P = ctx.fx.add;
  jp(K, i, from === F_SKY ? F_HAND : from, 0);
  if (age < fire) {
    // crackle around the hand while charging
    for (let q = 0; q < 2; q++) {
      const a0 = RT[(seed + q * 17) & 1023] * 6.283, a1 = a0 + 1.2 + RT[(seed + q * 29) & 1023];
      TMP[8] = V3[0] + Math.cos(a0) * 0.12; TMP[9] = V3[1] + Math.sin(a0) * 0.12; TMP[10] = V3[2] + 0.05;
      TMP[11] = V3[0] + Math.cos(a1) * 0.16; TMP[12] = V3[1] + Math.sin(a1) * 0.16; TMP[13] = V3[2] + 0.05; TMP[14] = 0.05;
      boltPoints(4, seed + q * 101);
      TMP[5] = k; TMP[6] = 0.03; TMP[7] = 0.008;
      drawBolt(A, 4, seed);
    }
    return;
  }
  // end point: the opponent if in reach, else a point ahead
  jp(K, 1 - i, F_CHEST, 3);
  let ex = V3[3], ey = V3[4], ez = V3[5];
  const dx = (ex - V3[0]) * f;
  if (K.si[s * SI + I_FLAG] & 4) { ex = sf[b + F_TX]; ey = sf[b + F_TY]; ez = sf[b + F_TZ]; }
  else if (from !== F_SKY && (K.si[s * SI + I_TO] !== T_TARGET || dx < 0.2 || dx > reach)) {
    const rr = reach * 0.55 < 2.6 ? reach * 0.55 : 2.6;
    ex = V3[0] + f * rr; ey = V3[1] - 0.1 + RS[seed & 1023] * 0.15; ez = V3[2];
  }
  let sx = V3[0], sy = V3[1], sz = V3[2] + 0.05;
  if (from === F_SKY) { sx = ex + RS[(seed >> 3) & 1023] * 0.3; sy = K.floorY + 9; sz = ez; }
  const span = Math.sqrt((ex - sx) * (ex - sx) + (ey - sy) * (ey - sy));
  const n = from === F_SKY ? 12 : 9;
  TMP[8] = sx; TMP[9] = sy; TMP[10] = sz; TMP[11] = ex; TMP[12] = ey; TMP[13] = ez + 0.05;
  TMP[14] = 0.08 + span * 0.05 < 0.45 ? 0.08 + span * 0.05 : 0.45;
  boltPoints(n, seed);
  TMP[5] = k; TMP[6] = 0.15 * size; TMP[7] = 0.028 * size;
  // branches start from the main bolt: keep two of its points before redrawing over PL
  const b0x = PL[2 * 6], b0y = PL[2 * 6 + 1], b0z = PL[2 * 6 + 2], b1x = PL[5 * 6], b1y = PL[5 * 6 + 1], b1z = PL[5 * 6 + 2];
  drawBolt(A, n, seed);
  for (let q = 0; q < 2; q++) {
    TMP[8] = q === 0 ? b0x : b1x; TMP[9] = q === 0 ? b0y : b1y; TMP[10] = q === 0 ? b0z : b1z;
    const ang = RS[(seed + q * 71) & 1023] * 1.3 + (from === F_SKY ? -1.57 : (f > 0 ? 0 : 3.14159));
    const bl2 = span * (0.12 + RT[(seed + q * 5) & 1023] * 0.12);
    TMP[11] = TMP[8] + Math.cos(ang) * bl2; TMP[12] = TMP[9] + Math.sin(ang) * bl2; TMP[13] = TMP[10]; TMP[14] = bl2 * 0.25;
    boltPoints(4, seed + q * 300);
    TMP[5] = k * 0.7; TMP[6] = 0.06 * size; TMP[7] = 0.012 * size;
    drawBolt(A, 4, seed);
  }
  // impact sparks + flares
  SQ.set(SQ_DEFAULT);
  SQ[0] = ex; SQ[1] = ey; SQ[2] = ez + 0.06; SQ[6] = 0.32 * size; SQ[8] = TMP[0]; SQ[9] = TMP[1]; SQ[10] = TMP[2]; SQ[11] = 0.8 * k;
  SQ[12] = 0.04; SQ[13] = SH_GLOW;
  spawnQ(P);
  SQ[0] = sx; SQ[1] = sy; SQ[2] = sz; SQ[6] = 0.2 * size;
  spawnQ(P);
  if ((seed & 3) === 0) {
    const m = rnd(K);
    SQ.set(SQ_DEFAULT);
    SQ[0] = ex; SQ[1] = ey; SQ[2] = ez; SQ[3] = RS[(m + 9) & 1023] * 5; SQ[4] = RT[(m + 4) & 1023] * 5; SQ[5] = RS[(m + 2) & 1023] * 2;
    SQ[6] = 0.012; SQ[8] = TMP[0] * 1.5; SQ[9] = TMP[1] * 1.5; SQ[10] = TMP[2] * 1.5; SQ[12] = 0.25; SQ[13] = SH_SPARK; SQ[14] = 0.015; SQ[15] = 6; SQ[16] = 2;
    spawnQ(P);
  }
}

// ------------------------------------------------------------------------------------------- lines (grapple, swing, chain)

function upLine(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER], v = K.si[a + I_V], to = K.si[a + I_TO];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  const f = K.anims[i].facing;
  jp(K, i, K.si[a + I_FROM], 0);
  const hx = V3[0], hy = V3[1], hz = V3[2];
  if (age < fire) return;
  // anchor: fixed on the stage once fired (ceiling / wall), or the live target
  if (!(K.si[a + I_FLAG] & 1)) {
    K.si[a + I_FLAG] |= 1;
    if (to === T_WALL) { sf[b + F_TX] = f > 0 ? ctx.wallR : ctx.wallL; sf[b + F_TY] = K.floorY + 2.9; sf[b + F_TZ] = hz; }
    else { sf[b + F_TX] = hx + f * 1.7; sf[b + F_TY] = K.floorY + 5.4; sf[b + F_TZ] = hz; }
  }
  let ax = sf[b + F_TX], ay = sf[b + F_TY], az = sf[b + F_TZ];
  if (to === T_TARGET) { jp(K, 1 - i, F_CHEST, 3); ax = V3[3]; ay = V3[4]; az = V3[5]; }
  else if (to === T_FORWARD) { ax = hx + f * sf[b + F_REACH]; ay = hy; az = hz; }
  const tf = age - fire;
  // shoot out, hold, reel back in while fading
  let reach = tf < 0.09 ? tf / 0.09 : 1;
  if (sf[b + F_FADEAT] >= 0) reach *= k;
  const tx = hx + (ax - hx) * reach, ty = hy + (ay - hy) * reach, tz = hz + (az - hz) * reach;
  const attached = reach >= 1 && sf[b + F_FADEAT] < 0;
  const P = ctx.fx;
  if (attached && !(K.si[a + I_FLAG] & 2)) {
    K.si[a + I_FLAG] |= 2;
    sf[b + F_P0] = tf;
    // bite into the stage / target
    for (let q = 0; q < 6; q++) {
      const n = rnd(K) * 7;
      SQ.set(SQ_DEFAULT);
      SQ[0] = ax; SQ[1] = ay; SQ[2] = az; SQ[3] = RS[n & 1023] * 3; SQ[4] = RS[(n + 3) & 1023] * 3; SQ[5] = RS[(n + 5) & 1023];
      SQ[6] = 0.012; SQ[8] = 1.6; SQ[9] = 1.5; SQ[10] = 1.3; SQ[12] = 0.2; SQ[13] = SH_SPARK; SQ[14] = 0.015; SQ[15] = 5; SQ[16] = 2;
      spawnQ(P.add);
    }
    SQ.set(SQ_DEFAULT);
    SQ[0] = ax; SQ[1] = ay; SQ[2] = az; SQ[6] = 0.08; SQ[7] = 0.8; SQ[8] = 0.3; SQ[9] = 0.3; SQ[10] = 0.32; SQ[11] = 0.5;
    SQ[12] = 0.6; SQ[13] = SH_SMOKE; SQ[16] = 2;
    spawnQ(P.alpha);
  }
  // slack until it bites, then pulls taut
  const taut = attached ? ((tf - sf[b + F_P0]) / 0.12 < 1 ? (tf - sf[b + F_P0]) / 0.12 : 1) : 0;
  const dx = tx - hx, dy = ty - hy, dz = tz - hz;
  const L = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const sag = (1 - taut) * (0.06 + L * 0.06 < 0.4 ? 0.06 + L * 0.06 : 0.4);
  const n = 8;
  const chain = (v & V_CHAIN) !== 0;
  const w = (chain ? 0.026 : (v & V_STICKY ? 0.011 : 0.015)) * size;
  for (let j = 0; j < n; j++) {
    const u = j / (n - 1);
    const o = j * 6;
    const sg = Math.sin(u * 3.14159) * sag;
    const wob = attached ? 0 : Math.sin(u * 9 + K.t * 30) * 0.015 * (1 - taut);
    PL[o] = hx + dx * u; PL[o + 1] = hy + dy * u - sg + wob; PL[o + 2] = hz + dz * u;
    PL[o + 3] = w; PL[o + 4] = 1; PL[o + 5] = u * L;
  }
  slotColor(K, s);
  BR[0] = TMP[0]; BR[1] = TMP[1]; BR[2] = TMP[2]; BR[3] = k * 1.5 < 1 ? k * 1.5 : 1; BR[4] = chain ? ST_CHAIN : ST_ROPE; BR[5] = K.si[a + I_SEED];
  strip(K.alpha, n);
  if (v & V_TETHER) {
    // dark tether: a violet pulse runs along it
    for (let j = 0; j < n; j++) PL[j * 6 + 3] = w * 3;
    BR[0] = 0.55; BR[1] = 0.12; BR[2] = 0.95; BR[3] = 0.7 * k; BR[4] = ST_FIELD; BR[5] = K.si[a + I_SEED];
    strip(K.add, n);
  }
  if (v & V_TETHER) { /* no hook */ } else if (!(v & V_STICKY)) {
    // the hook at the tip
    BQ[0] = tx; BQ[1] = ty; BQ[2] = tz; BQ[3] = 0.012; TMP[15] = Math.atan2(dy, dx); axesZ();
    BQ[13] = 0.05 * size; BQ[14] = 0.022 * size; BQ[15] = 0.022 * size; BQ[16] = 2; BQ[17] = 0;
    BQ[18] = 0.35; BQ[19] = 0.36; BQ[20] = 0.38; BQ[21] = 0.8;
    blobQ(ctx.Bb);
  } else {
    // a glob where the line sticks
    G[0] = tx; G[1] = ty; G[2] = tz; G[3] = 0.035 * size; G[4] = tx + 0.001; G[5] = ty; G[6] = tz; G[7] = 0.035 * size;
    G[8] = 0.9; G[9] = 0.92; G[10] = 0.95; G[11] = 0.9 * k; G[12] = ST_ROPE; G[13] = 0; G[14] = 0; G[15] = 0;
    seg(K.alpha);
  }
  if (v & V_FIRE) {
    // burning chain
    const q = rnd(K);
    const o = ((RT[q & 1023] * (n - 1)) | 0) * 6;
    SQ.set(SQ_DEFAULT);
    SQ[0] = PL[o]; SQ[1] = PL[o + 1]; SQ[2] = PL[o + 2] + 0.03; SQ[3] = RS[(q + 1) & 1023] * 0.3; SQ[4] = 1 + RT[(q + 2) & 1023];
    SQ[6] = 0.07 + RT[(q + 3) & 1023] * 0.05; SQ[7] = -0.12; SQ[8] = 3.2; SQ[9] = 1.1; SQ[10] = 0.25; SQ[11] = 0.9 * k;
    SQ[12] = 0.28; SQ[13] = SH_GLOW; SQ[15] = -1;
    spawnQ(P.add);
  }
}

// ------------------------------------------------------------------------------------------- claw slash

function upSlash(K, s, k) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER], seed = K.si[a + I_SEED];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  if (age < fire) return;
  const tf = age - fire;
  if (!(K.si[a + I_FLAG] & 1)) {
    K.si[a + I_FLAG] |= 1;
    jp(K, i, F_CHEST, 0);
    sf[b + F_OX] = V3[0] + K.anims[i].facing * 0.42; sf[b + F_OY] = V3[1] + 0.02; sf[b + F_OZ] = V3[2] + 0.12;
    sf[b + F_DIR] = K.anims[i].facing;
  }
  if (tf > 0.32) { K.si[a + I_LIVE] = 0; return; }
  const cx = sf[b + F_OX], cy = sf[b + F_OY], cz = sf[b + F_OZ], f = sf[b + F_DIR];
  const up = (seed & 1) === 1;
  const head = tf / 0.055 < 1 ? tf / 0.055 : 1, tail = tf > 0.06 ? (tf - 0.06) / 0.2 : 0;
  if (head <= tail) return;
  const fade = tf > 0.12 ? 1 - (tf - 0.12) / 0.2 : 1;
  slotColor(K, s);
  const R0 = 0.5 * size;
  // four parallel marks across a diagonal swing
  for (let m = 0; m < 4; m++) {
    const rr = R0 + (m - 1.5) * 0.075 * size;
    const n = 8;
    for (let j = 0; j < n; j++) {
      const u = tail + (head - tail) * (j / (n - 1));
      const ang = up ? -0.9 + u * 2.1 : 1.25 - u * 2.1;
      const o = j * 6;
      PL[o] = cx + f * Math.cos(ang) * rr * 0.75 - f * 0.25; PL[o + 1] = cy + Math.sin(ang) * rr; PL[o + 2] = cz + m * 0.01;
      PL[o + 3] = 0.03 * size * Math.sin(u * 3.14159); PL[o + 4] = 1; PL[o + 5] = u;
    }
    BR[0] = TMP[0] * 0.55; BR[1] = TMP[1] * 0.55; BR[2] = TMP[2] * 0.55; BR[3] = k * fade; BR[4] = ST_SLASH; BR[5] = seed + m;
    strip(K.add, n);
  }
}

// ------------------------------------------------------------------------------------------- afterimages

function recordGhost(K, i, dt) {
  const A = K.anims[i];
  if (!A) return;
  K.ghostClock[i] += dt;
  if (K.ghostClock[i] < 1 / 40 && K.ghostN[i] > 0) return;
  K.ghostClock[i] = 0;
  const Wq = A.P.Wj;
  if (Wq[4] !== Wq[4] || Wq[9] !== Wq[9] || Wq[39] !== Wq[39]) return;   // a bad pose is not kept
  const h = (K.ghostHead[i] + 1) % GH;
  K.ghostHead[i] = h;
  const buf = K.ghost[i], W = A.P.Wj, o = h * JN * 3;
  for (let j = 0; j < JN * 3; j++) buf[o + j] = W[j];
  if (K.ghostN[i] < GH) K.ghostN[i]++;
}

function drawGhosts(K, i, k) {
  const buf = K.ghost[i], W = K.anims[i].P.Wj, H = K.anims[i].P.H;
  const gc = K.ghostCol, o3 = i * 3;
  // a dark echo (void afterimages) is drawn as smoke-like alpha; bright ones as light
  const dark = gc[o3] < 0.35 && gc[o3 + 1] < 0.35 && gc[o3 + 2] < 0.35;
  const P = dark ? K.alpha : K.add;
  const cm = dark ? 1 : 0.45, am = dark ? 1.5 : 1;
  TMP[0] = gc[o3] * cm; TMP[1] = gc[o3 + 1] * cm; TMP[2] = gc[o3 + 2] * cm;
  const n = K.ghostN[i] < 7 ? K.ghostN[i] : 7;
  let lastX = W[3], lastY = W[4];
  for (let g = 2; g < n; g++) {
    const h = (K.ghostHead[i] - g + GH * 4) % GH, o = h * JN * 3;
    // skip a ghost that sits on the fighter (or on the previous ghost)
    const gx = buf[o + 3], gy = buf[o + 4];
    const dx = gx - lastX, dy = gy - lastY;
    if (dx * dx + dy * dy < 0.012) continue;
    lastX = gx; lastY = gy;
    const al = k * (1 - g / (n + 1)) * 0.5 * am;
    for (let q = 0; q < 13; q++) {
      const ja = GHOST_BONES[q * 2] * 3 + o, jb = GHOST_BONES[q * 2 + 1] * 3 + o;
      const w = GHOST_W[q] * H;
      G[0] = buf[ja]; G[1] = buf[ja + 1]; G[2] = buf[ja + 2]; G[3] = w; G[4] = buf[jb]; G[5] = buf[jb + 1]; G[6] = buf[jb + 2]; G[7] = w;
      G[8] = TMP[0]; G[9] = TMP[1]; G[10] = TMP[2]; G[11] = al; G[12] = ST_GHOST; G[13] = g; G[14] = 0; G[15] = 1;
      seg(P);
    }
  }
}

// ------------------------------------------------------------------------------------------- lightning dash

function upDash(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER];
  const age = sf[b + F_AGE];
  if (k > K.ghostOn[i]) { K.ghostOn[i] = k; slotColor(K, s); K.ghostCol[i * 3] = TMP[0]; K.ghostCol[i * 3 + 1] = TMP[1]; K.ghostCol[i * 3 + 2] = TMP[2]; }
  jp(K, i, F_CHEST, 0);
  const ex = V3[0], ey = V3[1] - 0.25, ez = V3[2];
  if (age > 0.32 && sf[b + F_FADEAT] < 0) sf[b + F_FADEAT] = age;
  // the tail catches up while it fades
  const c = sf[b + F_FADEAT] >= 0 ? 1 - k : 0;
  const sx = sf[b + F_OX] + (ex - sf[b + F_OX]) * c, sy = sf[b + F_OY] + (ey - sf[b + F_OY]) * c;
  const dx = ex - sx;
  if (dx * dx < 0.01) return;
  slotColor(K, s);
  const seed = (K.si[a + I_SEED] + ((K.t * 25) | 0) * 57) & 0x3fffffff;
  for (let q = 0; q < 2; q++) {
    const yo = q === 0 ? 0 : 0.35;
    TMP[8] = sx; TMP[9] = sy + yo; TMP[10] = sf[b + F_OZ] - 0.05; TMP[11] = ex; TMP[12] = ey + yo; TMP[13] = ez - 0.05; TMP[14] = 0.12;
    boltPoints(10, seed + q * 211);
    TMP[5] = k * (q === 0 ? 1 : 0.6); TMP[6] = 0.1 * sf[b + F_SIZE]; TMP[7] = 0.02 * sf[b + F_SIZE];
    drawBolt(K.add, 10, seed);
  }
  const n = rnd(K);
  SQ.set(SQ_DEFAULT);
  SQ[0] = sx + dx * RT[n & 1023]; SQ[1] = sy + RS[(n + 1) & 1023] * 0.3; SQ[2] = ez; SQ[3] = RS[(n + 2) & 1023] * 3; SQ[4] = RT[(n + 3) & 1023] * 3;
  SQ[6] = 0.012; SQ[8] = TMP[0] * 1.4; SQ[9] = TMP[1] * 1.4; SQ[10] = TMP[2] * 1.4; SQ[12] = 0.2; SQ[13] = SH_SPARK; SQ[14] = 0.02; SQ[15] = 4; SQ[16] = 2;
  spawnQ(ctx.fx.add);
}

// ------------------------------------------------------------------------------------------- portals

/** One portal at TMP[8..10] with radius TMP[11] and strength TMP[12]. */
function portalAt(K, s, ctx) {
  const x = TMP[8], y = TMP[9], z = TMP[10], rad = TMP[11], k = TMP[12];
  slotColor(K, s);
  const seed = K.si[s * SI + I_SEED];
  if (K.si[s * SI + I_V] & V_SQUARE) { TMP[13] = rad * 1.3; TMP[11] = rad * 0.68; TMP[14] = 1; doorDraw(K, ctx, seed); return; }
  // ring (camera-facing tall oval)
  G[0] = x - rad * 0.72; G[1] = y; G[2] = z; G[3] = rad * 1.25; G[4] = x + rad * 0.72; G[5] = y; G[6] = z; G[7] = rad * 1.25;
  const dark = TMP[0] < 0.3 && TMP[1] < 0.3 && TMP[2] < 0.3;
  const cm = dark ? 1 : 0.45;
  G[8] = TMP[0] * cm; G[9] = TMP[1] * cm; G[10] = TMP[2] * cm; G[11] = k; G[12] = ST_PORTAL; G[13] = seed; G[14] = 0; G[15] = 1;
  seg(dark ? K.alpha : K.add);
  // glyph on the floor below
  const fy = K.floorY + 0.012;
  G[0] = x - rad * 0.9; G[1] = fy; G[2] = z; G[3] = rad * 0.9; G[4] = x + rad * 0.9; G[5] = fy; G[6] = z; G[7] = rad * 0.9;
  G[11] = k * 0.45; G[12] = ST_RING;
  seg(dark ? K.alpha : K.add);
  // sparks peeling off the rim
  const n = rnd(K);
  const ang = RT[n & 1023] * 6.283;
  SQ.set(SQ_DEFAULT);
  SQ[0] = x + Math.cos(ang) * rad * 0.6; SQ[1] = y + Math.sin(ang) * rad * 1.02; SQ[2] = z + 0.02;
  SQ[3] = -Math.sin(ang) * 2.2; SQ[4] = Math.cos(ang) * 2.2; SQ[6] = 0.012; SQ[8] = TMP[0] * 1.3; SQ[9] = TMP[1] * 1.3; SQ[10] = TMP[2] * 1.3;
  SQ[12] = 0.22; SQ[13] = SH_SPARK; SQ[14] = 0.03; SQ[16] = 3;
  spawnQ(ctx.fx.add);
}

function upPortal(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  if (age < fire) return;
  if (!(K.si[a + I_FLAG] & 1)) {
    K.si[a + I_FLAG] |= 1;
    const f = K.anims[i].facing;
    jp(K, i, F_CHEST, 0);
    sf[b + F_OX] = V3[0] + f * 0.75; sf[b + F_OY] = V3[1] - 0.05; sf[b + F_OZ] = V3[2] + 0.1;
    jp(K, 1 - i, F_CHEST, 3);
    sf[b + F_TX] = V3[3] + f * 0.85; sf[b + F_TY] = V3[4] + 0.35; sf[b + F_TZ] = V3[5] + 0.1;
  }
  const tf = age - fire;
  const open = tf < 0.14 ? tf / 0.14 : 1;
  const rad = 0.42 * size * open * (2 - open) * k;
  if (rad < 0.01) return;
  TMP[8] = sf[b + F_OX]; TMP[9] = sf[b + F_OY]; TMP[10] = sf[b + F_OZ]; TMP[11] = rad; TMP[12] = k;
  portalAt(K, s, ctx);
  if (K.si[a + I_TO] === T_TARGET) {
    TMP[8] = sf[b + F_TX]; TMP[9] = sf[b + F_TY]; TMP[10] = sf[b + F_TZ]; TMP[11] = rad * 0.85; TMP[12] = k;
    portalAt(K, s, ctx);
  }
}

/**
 * A door (square portal, right angles only): colour TMP[0..2], centre TMP[8..10], half width TMP[11], strength TMP[12],
 * half height TMP[13], TMP[14] > 0 adds the square glyph on the floor.
 */
function doorDraw(K, ctx, seed) {
  const x = TMP[8], y = TMP[9], z = TMP[10], hw = TMP[11], k = TMP[12], hh = TMP[13];
  const dark = TMP[0] < 0.3 && TMP[1] < 0.3 && TMP[2] < 0.3;
  const P = dark ? K.alpha : K.add, cm = dark ? 1 : 0.45;
  G[0] = x - hw; G[1] = y; G[2] = z; G[3] = hh; G[4] = x + hw; G[5] = y; G[6] = z; G[7] = hh;
  G[8] = TMP[0] * cm; G[9] = TMP[1] * cm; G[10] = TMP[2] * cm; G[11] = k; G[12] = ST_DOOR; G[13] = seed & 1023; G[14] = 0; G[15] = 1;
  seg(P);
  if (TMP[14] > 0) {
    const fy = K.floorY + 0.012;
    G[0] = x - hw * 1.15; G[1] = fy; G[2] = z; G[3] = hw * 0.55; G[4] = x + hw * 1.15; G[5] = fy; G[6] = z; G[7] = hw * 0.55;
    G[11] = k * 0.45; G[12] = ST_SQUARE;
    seg(P);
  }
  // sparks run straight up or down the jambs (never round)
  const n = rnd(K) * 7;
  if (n & 1) return;
  const side = n & 2 ? 1 : -1, up = n & 4 ? 1 : -1;
  SQ.set(SQ_DEFAULT);
  SQ[0] = x + side * hw * 0.86; SQ[1] = y + RS[(n + 5) & 1023] * hh * 0.8; SQ[2] = z + 0.02;
  SQ[4] = up * 2.0; SQ[6] = 0.012; SQ[8] = TMP[0] * 1.3; SQ[9] = TMP[1] * 1.3; SQ[10] = TMP[2] * 1.3; SQ[11] = k;
  SQ[12] = 0.2; SQ[13] = SH_SPARK; SQ[14] = 0.03; SQ[16] = 3;
  spawnQ(ctx.fx.add);
}

function markColor(K, M, i) {
  if (M.accent) { const a = K.accent[i]; TMP[0] = a[0] * 2; TMP[1] = a[1] * 2; TMP[2] = a[2] * 2; }
  else { TMP[0] = M.r; TMP[1] = M.g; TMP[2] = M.b; }
}

/** Standing door frames (fighter.fx.doors), at their x vars; they fade over their last frames of life. */
function upDoors(K, i, D, p, ctx) {
  const tr = p.trait;
  const has = tr !== undefined && tr !== null;
  const count = !has ? 0 : D.count >= 0 ? tr[D.count] | 0 : 2;
  const kd = 1 - Math.exp(-ctx.dt * 9), fd = Math.exp(-ctx.dt * 7);
  for (let j = 0; j < 2; j++) {
    const q = i * 2 + j, xv = j === 0 ? D.x0 : D.x1, lv = j === 0 ? D.life0 : D.life1;
    let stand = false, want = 0;
    if (has && xv >= 0) {
      if (lv >= 0) { const life = tr[lv] | 0; stand = life > 0; want = life >= D.fade ? 1 : life / D.fade; }
      else { stand = count > j; want = stand ? 1 : 0; }
    }
    if (stand) K.doorX[q] = ctx.ox + tr[xv] * D.unit;
    // opening eases in; the end of life follows the var straight down
    K.doorK[q] = want < K.doorK[q] ? want : K.doorK[q] + (want - K.doorK[q]) * kd;
    K.doorFlash[q] *= fd;
    if (K.doorK[q] < 0.02) { if (!stand) K.doorK[q] = 0; continue; }
    const k = K.doorK[q], hh = D.hh * (0.3 + 0.7 * (k > 0.5 ? 1 : k * 2));
    markColor(K, D, i);
    const fl = K.doorFlash[q];
    if (fl > 0.01) { TMP[0] += 2 * fl; TMP[1] += 2 * fl; TMP[2] += 2 * fl; }
    TMP[8] = K.doorX[q]; TMP[9] = K.floorY + hh; TMP[10] = ctx.oz - 0.3; TMP[11] = D.hw; TMP[12] = (k * 0.85 + fl * 0.5); TMP[13] = hh; TMP[14] = 1;
    doorDraw(K, ctx, q * 97 + 11);
  }
}

/** Ring index of the newest echo pose recorded at or before sim frame `target` (-1: none yet). */
function echoAt(K, i, target) {
  const n = K.echoN[i];
  if (n === 0) return -1;
  let h = K.echoHead[i];
  for (let c = 0; c < n; c++) {
    if (K.echoFr[i * EB + h] <= target) return h;
    h = (h - 1 + EB) % EB;
  }
  return (h + 1) % EB;   // the oldest kept
}

function echoKind(E, kind) {
  return (kind === 'special' && E.special) || (kind === 'oath' && E.oath) || (kind === 'normal' && E.normal) || (kind === 'command' && E.command);
}

/**
 * The echo (fighter.fx.echo): a see-through copy standing at the trait's spot. It stands as he stood just before he
 * left it; each copied move he starts while it stands is played by it `delay` frames later from its spot and facing.
 */
function upEcho(K, i, E, p, ctx, changed) {
  const A = K.anims[i], tr = p.trait, fr = ctx.vn.frame | 0;
  if (fr < K.echoFrame[i]) K.echoN[i] = 0;   // the sim went back (new match): the history is stale
  if (fr !== K.echoFrame[i]) {
    K.echoFrame[i] = fr;
    const W = A.P.Wj;
    if (W[4] === W[4] && W[39] === W[39]) {
      const h = (K.echoHead[i] + 1) % EB, buf = K.echoBuf[i], o = h * JN * 3, r = (i * EB + h) * 3;
      for (let j = 0; j < JN * 3; j++) buf[o + j] = W[j];
      K.echoRoot[r] = A.worldX; K.echoRoot[r + 1] = A.worldY; K.echoRoot[r + 2] = A.facing;
      K.echoFr[i * EB + h] = fr; K.echoHead[i] = h;
      if (K.echoN[i] < EB) K.echoN[i]++;
    }
  }
  const on = tr !== undefined && tr !== null && tr[E.on] > 0;
  const w0 = i * 4;
  if (on) {
    K.echoPos[i * 2] = ctx.ox + tr[E.x] * E.unit; K.echoPos[i * 2 + 1] = ctx.oy + tr[E.y] * E.unit;
    const stamp = tr[E.stamp] | 0;
    if (!K.echoWas[i] || stamp !== K.echoStamp[i]) {
      // placed (or moved): keep the stance from just before the move that left it
      K.echoStamp[i] = stamp;
      const h = echoAt(K, i, fr - (p.moveFrame | 0) - 1);
      const R = K.echoRest[i], ro = i * 3;
      if (h >= 0) {
        const buf = K.echoBuf[i], o = h * JN * 3, r = (i * EB + h) * 3;
        for (let j = 0; j < JN * 3; j++) R[j] = buf[o + j];
        K.echoRestRoot[ro] = K.echoRoot[r]; K.echoRestRoot[ro + 1] = K.echoRoot[r + 1]; K.echoRestRoot[ro + 2] = K.echoRoot[r + 2];
      } else {
        const W = A.P.Wj;
        for (let j = 0; j < JN * 3; j++) R[j] = W[j];
        K.echoRestRoot[ro] = A.worldX; K.echoRestRoot[ro + 1] = A.worldY; K.echoRestRoot[ro + 2] = A.facing;
      }
      for (let w = 0; w < 4; w++) K.echoWin[w0 + w] = 0;
    } else if (changed && p.move !== '' && echoKind(E, p.moveKind)) {
      // a copied move: the echo plays it `delay` frames later (two can wait at once)
      const w = K.echoWin[w0 + 1] > fr ? 1 : 0, r = (i * 2 + w) * 3;
      K.echoWin[w0 + w * 2] = fr + E.delay; K.echoWin[w0 + w * 2 + 1] = fr + E.delay + Math.max(1, p.moveLength | 0);
      K.echoWinRoot[r] = A.worldX; K.echoWinRoot[r + 1] = A.worldY; K.echoWinRoot[r + 2] = A.facing;
    }
  }
  K.echoWas[i] = on ? 1 : 0;
  K.echoK[i] += ((on ? 1 : 0) - K.echoK[i]) * (1 - Math.exp(-ctx.dt * (on ? 8 : 5)));
  if (K.echoK[i] < 0.02) { if (!on) K.echoK[i] = 0; return; }
  let act = -1;
  for (let w = 0; w < 2; w++) if (fr >= K.echoWin[w0 + w * 2] && fr < K.echoWin[w0 + w * 2 + 1]) act = w;
  let buf = K.echoRest[i], o = 0, rx = K.echoRestRoot[i * 3], ry = K.echoRestRoot[i * 3 + 1], f0 = K.echoRestRoot[i * 3 + 2], al = 0.42;
  if (act >= 0) {
    const h = echoAt(K, i, fr - E.delay);
    if (h >= 0) {
      const r = (i * 2 + act) * 3;
      buf = K.echoBuf[i]; o = h * JN * 3; rx = K.echoWinRoot[r]; ry = K.echoWinRoot[r + 1]; f0 = K.echoWinRoot[r + 2]; al = 0.62;
    }
  }
  const ex = K.echoPos[i * 2], ey = K.echoPos[i * 2 + 1];
  const ef = on ? tr[E.facing] : 0;
  const mir = ef === 0 || f0 === 0 ? 1 : (ef > 0) === (f0 > 0) ? 1 : -1;
  markColor(K, E, i);
  const dark = TMP[0] < 0.35 && TMP[1] < 0.35 && TMP[2] < 0.35;
  const P = dark ? K.alpha : K.add, cm = dark ? 1 : 0.45;
  const k = K.echoK[i] * al * (0.88 + 0.12 * Math.sin(K.t * 7 + i * 2));
  const H = A.P.H;
  for (let q = 0; q < 13; q++) {
    const ja = GHOST_BONES[q * 2] * 3 + o, jb = GHOST_BONES[q * 2 + 1] * 3 + o;
    const w = GHOST_W[q] * H;
    G[0] = ex + (buf[ja] - rx) * mir; G[1] = buf[ja + 1] - ry + ey; G[2] = buf[ja + 2]; G[3] = w;
    G[4] = ex + (buf[jb] - rx) * mir; G[5] = buf[jb + 1] - ry + ey; G[6] = buf[jb + 2]; G[7] = w;
    G[8] = TMP[0] * cm; G[9] = TMP[1] * cm; G[10] = TMP[2] * cm; G[11] = k; G[12] = ST_GHOST; G[13] = q; G[14] = 0; G[15] = 1;
    seg(P);
  }
  // its spot on the floor
  const fy = K.floorY + 0.012;
  G[0] = ex - 0.42; G[1] = fy; G[2] = ctx.oz; G[3] = 0.2; G[4] = ex + 0.42; G[5] = fy; G[6] = ctx.oz; G[7] = 0.2;
  G[11] = k * 0.5; G[12] = ST_RING; G[13] = i;
  seg(P);
}

/** A weapon the trait flies (fighter.fx.prop): drawn with its projectile look at the trait's x/y while the state shows it. */
function upProp(K, i, Pp, p, ctx) {
  const tr = p.trait, ei = MAXE + i;
  const st = tr !== undefined && tr !== null && Pp.state >= 0 ? tr[Pp.state] | 0 : 0;
  const show = st > 0 && st < 31 && ((Pp.show >> st) & 1) === 1 && Pp.x >= 0;
  if (!show) { K.propOn[i] = 0; K.ehN[ei] = 0; return; }
  const spec = Pp.look, sz = spec.size;
  const lying = ((Pp.floor >> st) & 1) === 1;
  const x = ctx.ox + tr[Pp.x] * Pp.unit;
  const y = lying ? K.floorY + 0.035 : ctx.oy + (Pp.y >= 0 ? tr[Pp.y] * Pp.unit : 1.1);
  const z = ctx.oz + 0.12, o2 = i * 2;
  if (!K.propOn[i]) { K.ehN[ei] = 0; K.propSpin[i] = 0; K.propX[o2] = x; }
  const dx = x - K.propX[o2];
  const hx = dx > 1e-4 ? 1 : dx < -1e-4 ? -1 : (K.propX[o2 + 1] || 1);
  K.propX[o2] = x; K.propX[o2 + 1] = hx; K.propOn[i] = 1;
  if (lying) {
    // dropped: it lies flat and scrapes home along the floor
    K.ehN[ei] = 0;
    if (spec.kind === PJ_SHIELD) {
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0.11 * sz;
      BQ[4] = 1; BQ[5] = 0; BQ[6] = 0; BQ[7] = 0; BQ[8] = 0; BQ[9] = -1; BQ[10] = 0; BQ[11] = 1; BQ[12] = 0;
      BQ[13] = 0.22 * sz; BQ[14] = 0.22 * sz; BQ[15] = 0.03 * sz; BQ[16] = 2; BQ[17] = 0; BQ[18] = 0.42; BQ[19] = 0.44; BQ[20] = 0.48; BQ[21] = 0.85;
      blobQ(ctx.Bb);
    } else {
      TMP[8] = x; TMP[9] = y; TMP[10] = z; TMP[11] = hx; TMP[12] = 0;
      drawProj(K, spec.kind, i, spec, ctx);
    }
    if (dx * dx > 1e-6) {
      const n = rnd(K) * 3;
      SQ.set(SQ_DEFAULT);
      SQ[0] = x - hx * 0.2; SQ[1] = K.floorY + 0.02; SQ[2] = z; SQ[3] = -hx * (1 + RT[n & 1023] * 2); SQ[4] = 0.6 + RT[(n + 1) & 1023] * 1.2;
      SQ[6] = 0.012; SQ[8] = 3; SQ[9] = 1.6; SQ[10] = 0.6; SQ[12] = 0.18; SQ[13] = SH_SPARK; SQ[14] = 0.02; SQ[15] = 6; SQ[16] = 2;
      spawnQ(ctx.fx.add);
    }
    return;
  }
  K.propSpin[i] += ctx.dt * (spec.kind === PJ_SHIELD ? 20 : spec.kind === PJ_HAMMER ? 16 : 12) * -hx;
  if (ctx.advanced || K.ehN[ei] === 0) {
    const h = (K.ehHead[ei] + 1) % EH, oo = ei * EH * 3 + h * 3;
    K.eh[oo] = x; K.eh[oo + 1] = y; K.eh[oo + 2] = z; K.ehHead[ei] = h;
    if (K.ehN[ei] < EH) K.ehN[ei]++;
  }
  TMP[8] = x; TMP[9] = y; TMP[10] = z; TMP[11] = hx; TMP[12] = K.propSpin[i];
  drawProj(K, spec.kind, i, spec, ctx);
  TMP[8] = x; TMP[9] = y; TMP[10] = z;
  drawTrail(K, ei, spec.kind, i, spec);
}

/** Z axis of the blob being built = X x Y (BQ[4..6], BQ[7..9]). */
function blobZ() {
  BQ[10] = BQ[5] * BQ[9] - BQ[6] * BQ[8]; BQ[11] = BQ[6] * BQ[7] - BQ[4] * BQ[9]; BQ[12] = BQ[4] * BQ[8] - BQ[5] * BQ[7];
}

/** The orbit (fighter.fx.orbit): iron moons circling the head on a tilted ring, as many as the count var. */
function upOrbit(K, i, O, p, ctx) {
  const tr = p.trait, Bb = ctx.Bb;
  if (!Bb) return;
  let n = tr !== undefined && tr !== null && O.count >= 0 ? tr[O.count] | 0 : O.max;
  if (n > O.max) n = O.max;
  // one more, growing in, while the timer runs toward the next moon
  let gk = 0;
  if (n < O.max && O.grow >= 0 && tr) { gk = tr[O.grow] / O.growMax; if (gk > 1) gk = 1; if (gk < 0) gk = 0; }
  if (n <= 0 && gk <= 0.02) return;
  jp(K, i, F_HEAD, 0);
  // three tilted rings of three, 36-46 cm out, so they clear the head, the shoulders and a high collar
  const hx = V3[0], hy = V3[1] + 0.03, hz = V3[2], r = 0.040 * O.size;   // centred on the head joint (between the ears)
  markColor(K, O, i);
  const nn = gk > 0.02 ? n + 1 : n;
  for (let m = 0; m < nn; m++) {
    const rm = m === n ? r * gk : r;   // the newest one, still forming
    const g = m % 3, j = (m / 3) | 0;
    const R = (0.46 - 0.05 * g) * O.radius / 0.34 * O.size;
    const a = K.t * (0.38 + 0.12 * g) * (g === 1 ? -1 : 1) + (j * 6.2832) / 3 + g * 1.1;
    const tl = ORBIT_TILT[g], yw = ORBIT_YAW[g], ct = Math.cos(tl), st = Math.sin(tl), cy = Math.cos(yw), sy = Math.sin(yw);
    const lx = Math.cos(a) * R, lz = Math.sin(a) * R;                 // on the ring's own plane
    const ty = lz * st, tz = lz * ct;                                 // tilted about the ring's x
    let ox = lx * cy + tz * sy, oy = ty, oz = -lx * sy + tz * cy;
    if (oy < -0.12) { const h = Math.hypot(ox, oz), k = h < 0.30 ? 0.30 / Math.max(h, 1e-3) : 1; ox *= k; oz *= k; }   // low on the ring: out past the shoulders
    BQ[0] = hx + ox; BQ[1] = hy + oy + Math.sin(K.t * 1.7 + m) * 0.008; BQ[2] = hz + oz; BQ[3] = rm * 0.95;
    BQ[4] = 1; BQ[5] = 0; BQ[6] = 0; BQ[7] = 0; BQ[8] = 1; BQ[9] = 0; BQ[10] = 0; BQ[11] = 0; BQ[12] = 1;
    BQ[13] = rm; BQ[14] = rm * 0.96; BQ[15] = rm * 0.98;              // a little out of round: cast iron, not a bead
    // dark pitted iron with a faint warm glow from inside, so they read against the black mantle and a dark stage
    BQ[16] = 3; BQ[17] = m === n ? 2.2 * (1 - gk) : (O.glow ? 0.9 : 0.0);   // dark and cold; only the one still forming glows
    BQ[18] = m === n ? 0.30 : 0.050; BQ[19] = m === n ? 0.16 : 0.044; BQ[20] = m === n ? 0.06 : 0.038; BQ[21] = 0.2;   // #3e3a35 pitted iron, rough
    blobQ(Bb);
  }
}
const ORBIT_TILT = [0.35, -0.61, 1.22], ORBIT_YAW = [0.0, 2.1, 4.2];   // 20, -35 and 70 degrees

/** A trait-driven aura on this fighter or the opponent (fighter.fx.aura). */
function upAura(K, i, Au, p, ctx) {
  const tr = p.trait;
  if (tr === undefined || tr === null) return;
  const v = tr[Au.v];
  if (!(v > Au.min)) return;
  let k = Au.max > Au.min ? (v - Au.min) / (Au.max - Au.min) : 1;
  if (k > 1) k = 1;
  const t = Au.other ? 1 - i : i;
  if (!K.anims[t]) return;
  markColor(K, Au, i);
  const r = TMP[0], g = TMP[1], b = TMP[2], S = Au.size, st = Au.style;
  const n = rnd(K), u0 = RT[n & 1023], u1 = RT[(n + 7) & 1023], u2 = RS[(n + 13) & 1023];
  if (st === 7) {
    // rime plates on the shoulders and chest, one per step
    const plates = v | 0;
    const A = K.anims[t], W = A.P.Wj, Bb = ctx.Bb;
    if (!Bb) return;
    for (let q = 0; q < plates && q < 3; q++) {
      const j = q === 0 ? 6 : q === 1 ? 10 : 3;   // shoulders, then chest
      BQ[0] = W[j * 3]; BQ[1] = W[j * 3 + 1] + (q === 2 ? 0.05 : 0.03); BQ[2] = W[j * 3 + 2] + 0.07; BQ[3] = 0.02;
      BQ[4] = 1; BQ[5] = 0.25; BQ[6] = 0; BQ[7] = -0.25; BQ[8] = 1; BQ[9] = 0; BQ[10] = 0; BQ[11] = 0; BQ[12] = 1;
      BQ[13] = 0.085 * S; BQ[14] = 0.06 * S; BQ[15] = 0.03 * S; BQ[16] = 3; BQ[17] = 0.25; BQ[18] = r * 0.5; BQ[19] = g * 0.5; BQ[20] = b * 0.5; BQ[21] = 0.9;
      blobQ(Bb);
    }
    return;
  }
  jp(K, t, Au.at, 0);
  const x = V3[0], y = V3[1], z = V3[2];
  const P = ctx.fx.add;
  SQ.set(SQ_DEFAULT);
  if (st === 0) {
    // glow on the body, steady
    SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.15; SQ[6] = 0.55 * S; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 0.22 * k; SQ[12] = 0.06; SQ[13] = SH_GLOW;
    spawnQ(P);
    if (u0 < 0.25 * k) { SQ[0] = x + u2 * 0.25; SQ[1] = y - 0.4 + u1 * 0.9; SQ[4] = 0.6; SQ[6] = 0.06 * S; SQ[11] = 0.7; SQ[12] = 0.5; spawnQ(P); }
  } else if (st === 1) {
    // heat: a faint shimmer rising off the body, red streaks now and then
    if (u0 < 0.6) { SQ[0] = x + u2 * 0.3; SQ[1] = K.floorY + 0.3 + u1 * 1.4; SQ[2] = z + 0.1; SQ[4] = 0.9; SQ[6] = 0.18 * S; SQ[7] = 0.3; SQ[8] = r * 0.6; SQ[9] = g * 0.6; SQ[10] = b * 0.6; SQ[11] = 0.12 * k + 0.05; SQ[12] = 0.5; SQ[13] = SH_GLOW; spawnQ(P); }
    if (u1 < 0.12 * k) { SQ.set(SQ_DEFAULT); SQ[0] = x + u2 * 0.35; SQ[1] = y - 0.5 + u0; SQ[2] = z + 0.15; SQ[4] = 2.2; SQ[6] = 0.012; SQ[8] = r * 1.5; SQ[9] = g * 1.5; SQ[10] = b * 1.5; SQ[12] = 0.3; SQ[13] = SH_SPARK; SQ[14] = 0.06; spawnQ(P); }
  } else if (st === 2) {
    // smoke from the back and shoulders
    if (u0 < 0.35 + 0.4 * k) { SQ[0] = x + u2 * 0.2; SQ[1] = y + 0.2; SQ[2] = z - 0.05; SQ[3] = u2 * 0.3; SQ[4] = 0.7 + u1 * 0.5; SQ[6] = 0.12 * S; SQ[7] = 0.35; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 0.4 * k + 0.1; SQ[12] = 1.1; SQ[13] = SH_SMOKE; SQ[16] = 0.6; spawnQ(ctx.fx.alpha); }
    if (u1 < 0.08) { SQ.set(SQ_DEFAULT); SQ[0] = x + u2 * 0.2; SQ[1] = y + 0.1; SQ[2] = z + 0.1; SQ[3] = u2 * 2; SQ[4] = 1.5 + u0 * 2; SQ[6] = 0.01; SQ[8] = 3; SQ[9] = 1.6; SQ[10] = 0.6; SQ[12] = 0.3; SQ[13] = SH_SPARK; SQ[14] = 0.02; SQ[15] = 6; spawnQ(P); }
  } else if (st === 3 || st === 6) {
    // rings: humming at the head, or a thrum under the feet while flying
    const per = st === 3 ? 10 : 18, ph = ((K.t * 60) | 0) % per;
    if (ph === 0) { SQ[0] = x; SQ[1] = y + (st === 3 ? 0.05 : -0.05); SQ[2] = z + 0.2; SQ[6] = (st === 3 ? 0.1 : 0.16) * S; SQ[7] = (st === 3 ? 1.1 : 1.6) * S; SQ[8] = r; SQ[9] = g; SQ[10] = b; SQ[11] = 0.55 * (0.4 + 0.6 * k); SQ[12] = 0.35; SQ[13] = SH_RING; spawnQ(P); }
  } else if (st === 4) {
    // bone knitting: pale flecks gathering at the chest and arms
    if (u0 < 0.5) { const j = u1 < 0.33 ? 3 : u1 < 0.66 ? 9 : 13, W = K.anims[t].P.Wj; SQ[0] = W[j * 3] + u2 * 0.12; SQ[1] = W[j * 3 + 1] + RS[(n + 3) & 1023] * 0.12; SQ[2] = W[j * 3 + 2] + 0.12; SQ[3] = -u2 * 0.4; SQ[4] = 0.15; SQ[6] = 0.018; SQ[8] = r * 1.3; SQ[9] = g * 1.3; SQ[10] = b * 1.3; SQ[11] = 0.9; SQ[12] = 0.35; SQ[13] = SH_STAR; spawnQ(P); }
  } else if (st === 5) {
    // resin strands from the shins to the floor
    const A = K.anims[t], W = A.P.Wj;
    for (let leg = 0; leg < 2; leg++) {
      const kn = leg === 0 ? 15 : 19, an = leg === 0 ? 16 : 20;   // knee, ankle
      const ax = W[an * 3], ay = W[an * 3 + 1], az = W[an * 3 + 2], kx = W[kn * 3], ky = W[kn * 3 + 1];
      const mx = (ax + kx) * 0.5, my = (ay + ky) * 0.5;
      for (let q = 0; q < 2; q++) {
        const sw = RS[((K.t * 4) | 0) * 7 + leg * 31 + q * 13 & 1023] * 0.05;
        G[0] = mx + (q ? 0.03 : -0.03); G[1] = my; G[2] = az + 0.06; G[3] = 0.008; G[4] = mx + sw + (q ? 0.08 : -0.06); G[5] = K.floorY + 0.01; G[6] = az + 0.08; G[7] = 0.004;
        G[8] = r * 0.6; G[9] = g * 0.6; G[10] = b * 0.6; G[11] = 0.75 * (0.4 + 0.6 * k); G[12] = ST_ROPE; G[13] = leg * 3 + q; G[14] = 0; G[15] = 1;
        seg(K.alpha);
      }
    }
  }
}

/** Flat floor patches from trait state (fighter.fx.patches: Svalla's ice). */
function upPatches(K, i, Pa, p, ctx) {
  const tr = p.trait;
  const has = tr !== undefined && tr !== null;
  const kd = 1 - Math.exp(-ctx.dt * 8);
  for (let j = 0; j < 2; j++) {
    const q = i * 2 + j, xv = j === 0 ? Pa.x0 : Pa.x1, lv = j === 0 ? Pa.life0 : Pa.life1;
    let stand = false, want = 0;
    if (has && xv >= 0) {
      if (lv >= 0) { const life = tr[lv] | 0; stand = life > 0; want = life >= Pa.fade ? 1 : life / Pa.fade; }
      else { stand = Pa.count >= 0 && (tr[Pa.count] | 0) > j; want = stand ? 1 : 0; }
    }
    if (stand) K.patchX[q] = ctx.ox + tr[xv] * Pa.unit;
    K.patchK[q] = want < K.patchK[q] ? want : K.patchK[q] + (want - K.patchK[q]) * kd;
    if (K.patchK[q] < 0.02) { if (!stand) K.patchK[q] = 0; continue; }
    const k = K.patchK[q], x = K.patchX[q], y = K.floorY + 0.007, z = ctx.oz + 0.2;
    markColor(K, Pa, i);
    const hw = Pa.hw * (0.5 + 0.5 * (k > 0.6 ? 1 : k / 0.6));
    G[0] = x - hw; G[1] = y; G[2] = z; G[3] = 0.9; G[4] = x + hw; G[5] = y; G[6] = z; G[7] = 0.9;
    G[8] = TMP[0]; G[9] = TMP[1]; G[10] = TMP[2]; G[11] = 0.9 * k; G[12] = Pa.look; G[13] = q * 53 + 7; G[14] = 0; G[15] = 1;
    seg(K.alpha);
  }
}

/** Small arcs crawling at a body point (fighter.fx.crackle): one per step of the count var. */
function upCrackle(K, i, Cr, p) {
  const tr = p.trait;
  if (tr === undefined || tr === null || Cr.count < 0) return;
  if (Cr.gate >= 0 && !(tr[Cr.gate] > 0)) return;
  let n = tr[Cr.count] | 0;
  if (n > Cr.max) n = Cr.max;
  if (n <= 0) return;
  jp(K, i, Cr.from, 0);
  markColor(K, Cr, i);
  const seed = (((K.t * 18) | 0) * 131 + i * 977) & 0x3fffffff;
  for (let q = 0; q < n; q++) {
    const a0 = RT[(seed + q * 17) & 1023] * 6.283, a1 = a0 + 1.0 + RT[(seed + q * 29) & 1023] * 1.4;
    const r0 = 0.08 + 0.03 * q, r1 = r0 + 0.07;
    TMP[8] = V3[0] + Math.cos(a0) * r0; TMP[9] = V3[1] + Math.sin(a0) * r0; TMP[10] = V3[2] + 0.06;
    TMP[11] = V3[0] + Math.cos(a1) * r1; TMP[12] = V3[1] + Math.sin(a1) * r1; TMP[13] = V3[2] + 0.06; TMP[14] = 0.05;
    boltPoints(4, seed + q * 101);
    TMP[5] = 0.75; TMP[6] = 0.03; TMP[7] = 0.008;
    drawBolt(K.add, 4, seed + q);
  }
}

/** A flash on a fighter's chest (fighter.fx.flash), on one of this fighter's TRAIT events. */
function flashOn(K, i, Fl, ctx) {
  const t = Fl.other ? 1 - i : i;
  if (!K.anims || !K.anims[t]) return;
  jp(K, t, F_CHEST, 0);
  markColor(K, Fl, i);
  SQ.set(SQ_DEFAULT);
  SQ[0] = V3[0]; SQ[1] = V3[1]; SQ[2] = V3[2] + 0.2; SQ[6] = 0.3 * Fl.size; SQ[7] = 2.5 * Fl.size;
  SQ[8] = TMP[0] * 1.5; SQ[9] = TMP[1] * 1.5; SQ[10] = TMP[2] * 1.5; SQ[11] = 0.9; SQ[12] = 0.22; SQ[13] = SH_GLOW;
  spawnQ(ctx.fx.add);
  SQ[6] = 0.12 * Fl.size; SQ[7] = 5 * Fl.size; SQ[11] = 1; SQ[12] = 0.3; SQ[13] = SH_RING;
  spawnQ(ctx.fx.add);
}

/** The companion hawk (fighter.fx.companion): hovers by her, flies her 'origin' shots, shows his damage. */
function upCompanion(K, i, C, p, ctx) {
  const A = K.anims[i], tr = p.trait, Bb = ctx.Bb, Cb = ctx.Cb;
  if (!A || !Bb || !Cb) return;
  const has = tr !== undefined && tr !== null;
  // the sim's companion entity (view.ents kind 4) wins: its place, hp and down; else the trait vars
  const ce = K.compEnt[i] > 0 ? ctx.vn.ents[K.compEnt[i] - 1] : null;
  const up = ce !== null ? !ce.down : !has || C.up < 0 || tr[C.up] > 0;
  const hp = ce !== null ? ce.hp / C.hpMax : has && C.hp >= 0 ? tr[C.hp] / C.hpMax : 1;
  const ride = K.compRide[i] === 1;
  const f = A.facing, o3 = i * 3, S = C.size;
  let tx = 0, ty = 0, tz = 0, dir = f;
  if (ride) { tx = K.compRide3[o3]; ty = K.compRide3[o3 + 1]; tz = K.compRide3[o3 + 2]; dir = K.compDir[i]; }
  else if (up && has && C.perch >= 0 && tr[C.perch] > 0) {
    // perched on her shoulder (render only: the entity keeps his hover spot)
    const W = A.P.Wj, j = f > 0 ? 10 : 6;
    tx = W[j * 3] - f * 0.02; ty = W[j * 3 + 1] + 0.11; tz = W[j * 3 + 2] + 0.02;
  }
  else if (ce !== null && up) { tx = ctx.ox + ce.x; ty = ctx.oy + ce.y + Math.sin(K.t * 2.6 + i) * 0.03; tz = A.worldZ + 0.15; dir = ce.facing < 0 ? -1 : 1; }
  else if (up) { tx = A.worldX + f * C.x; ty = A.worldY + C.y + Math.sin(K.t * 2.6 + i) * 0.05; tz = A.worldZ + 0.15; }
  else { tx = ce !== null ? ctx.ox + ce.x : A.worldX - f * 0.55; ty = K.floorY + 0.1; tz = A.worldZ + 0.25; }
  if (!K.compOn[i]) { K.compPos[o3] = tx; K.compPos[o3 + 1] = ty; K.compPos[o3 + 2] = tz; }
  const kf = ride ? 1 : 1 - Math.exp(-ctx.dt * (up ? 6 : 3));
  K.compPos[o3] += (tx - K.compPos[o3]) * kf; K.compPos[o3 + 1] += (ty - K.compPos[o3 + 1]) * kf; K.compPos[o3 + 2] += (tz - K.compPos[o3 + 2]) * kf;
  K.compOn[i] = 1;
  K.compFlap[i] += ctx.dt * (ride ? 15 : up ? 7.5 : 0);
  const x = K.compPos[o3], y = K.compPos[o3 + 1], z = K.compPos[o3 + 2];
  // heading along the facing, pitched down on a dive; on his side when down
  const pitch = ride ? -0.25 : 0, cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fx = dir * cp, fy = sp;
  const cr = C.accent ? 0.09 : C.r * 0.5, cg = C.accent ? 0.36 : C.g * 0.5, cb = C.accent ? 0.36 : C.b * 0.5;
  // body
  BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0.07 * S;
  BQ[4] = fx; BQ[5] = fy; BQ[6] = 0;
  if (up) { BQ[7] = -fy * dir; BQ[8] = cp; BQ[9] = 0; } else { BQ[7] = 0; BQ[8] = 0; BQ[9] = 1; }
  blobZ();
  BQ[13] = 0.2 * S; BQ[14] = 0.085 * S; BQ[15] = 0.085 * S; BQ[16] = 2; BQ[17] = 0; BQ[18] = cr; BQ[19] = cg; BQ[20] = cb; BQ[21] = 0.6;
  blobQ(Bb);
  // head
  const hx = x + fx * 0.21 * S, hy = y + fy * 0.21 * S + (up ? 0.06 * S : 0);
  BQ[0] = hx; BQ[1] = hy; BQ[3] = 0.05 * S; BQ[13] = 0.075 * S; BQ[14] = 0.065 * S; BQ[15] = 0.06 * S;
  blobQ(Bb);
  // beak
  CQ[0] = hx + fx * 0.05 * S; CQ[1] = hy - 0.01 * S; CQ[2] = z; CQ[3] = 0.024 * S; CQ[4] = hx + fx * 0.13 * S; CQ[5] = hy - 0.04 * S; CQ[6] = z; CQ[7] = 0.004;
  CQ[8] = 0; CQ[9] = 1; CQ[10] = 0; CQ[11] = 0.45; CQ[12] = 0.45; CQ[13] = 0.48; CQ[14] = 0.8; CQ[15] = 0; CQ[16] = 2;
  capQ(Cb);
  // headlamp: flickers below a third, dim when he is down
  const flick = hp < 0.33 ? (RT[rnd(K) & 1023] > 0.3 ? 1 : 0.15) : 1;
  const lamp = (up ? (ride ? 2.2 : 1.2) : 0.25) * flick;
  BQ[0] = hx + fx * 0.06 * S; BQ[1] = hy + 0.015 * S; BQ[2] = z + 0.045 * S; BQ[3] = 0.02 * S;
  BQ[4] = 1; BQ[5] = 0; BQ[6] = 0; BQ[7] = 0; BQ[8] = 1; BQ[9] = 0; BQ[10] = 0; BQ[11] = 0; BQ[12] = 1;
  BQ[13] = 0.025 * S; BQ[14] = 0.025 * S; BQ[15] = 0.02 * S; BQ[16] = 4; BQ[17] = lamp; BQ[18] = C.lr * 0.5; BQ[19] = C.lg * 0.5; BQ[20] = C.lb * 0.5; BQ[21] = 0.9;
  blobQ(Bb);
  if (ride && lamp > 0.5) {
    // the beam flares pale pink when he charges
    G[0] = hx + fx * 0.07; G[1] = hy; G[2] = z + 0.05; G[3] = 0.03; G[4] = hx + fx * 0.9; G[5] = hy - 0.2; G[6] = z + 0.05; G[7] = 0.16;
    G[8] = C.lr * 0.2; G[9] = C.lg * 0.2; G[10] = C.lb * 0.2; G[11] = 0.35; G[12] = ST_BEAM; G[13] = i; G[14] = 0; G[15] = 1;
    seg(K.add);
  }
  // wings: spoked frames flapping toward and away from the camera; a spoke snapped off one below two thirds
  const sx = x - fx * 0.02 * S, sy = y + 0.05 * S;
  for (let w = -1; w <= 1; w += 2) {
    const ang = up ? Math.sin(K.compFlap[i] + (w > 0 ? 0 : 0.2)) * 0.85 + 0.15 : -1.45;
    const uy = Math.sin(ang), uz = Math.cos(ang) * w;
    const span = (w > 0 && hp < 0.66 ? 0.17 : 0.24) * S;
    BQ[0] = sx; BQ[1] = sy + uy * span; BQ[2] = z + uz * span; BQ[3] = 0.012 * S;
    BQ[4] = fx; BQ[5] = fy; BQ[6] = 0; BQ[7] = 0; BQ[8] = uy; BQ[9] = uz;
    blobZ();
    BQ[13] = 0.13 * S; BQ[14] = span; BQ[15] = 0.012 * S; BQ[16] = 2; BQ[17] = 0;
    BQ[18] = cr * 1.6 + 0.08; BQ[19] = cg * 1.3 + 0.08; BQ[20] = cb * 1.3 + 0.08; BQ[21] = 0.7;
    blobQ(Bb);
  }
  // chain tail: three links swinging (one left below a third)
  const links = hp < 0.33 ? 1 : 3;
  let ax = x - fx * 0.19 * S, ay = y - fy * 0.19 * S;
  CQ[8] = 0; CQ[9] = 1; CQ[10] = 0; CQ[15] = 0; CQ[16] = 2;
  for (let l = 0; l < links; l++) {
    const sw = Math.sin(K.t * 3.1 + l * 0.8 + i) * 0.35;
    const bx = ax - fx * 0.07 * S, by = ay - 0.02 * S + sw * 0.03 * S;
    CQ[0] = ax; CQ[1] = ay; CQ[2] = z; CQ[3] = 0.012 * S; CQ[4] = bx; CQ[5] = by; CQ[6] = z; CQ[7] = 0.012 * S;
    CQ[11] = 0.3; CQ[12] = 0.3; CQ[13] = 0.32; CQ[14] = 0.85;
    capQ(Cb);
    ax = bx; ay = by;
  }
  // gear-wheel talons
  if (up) for (let t = -1; t <= 1; t += 2) {
    CQ[0] = x + fx * 0.03 * S; CQ[1] = y - 0.07 * S; CQ[2] = z + t * 0.04 * S; CQ[3] = 0.014 * S;
    CQ[4] = x + fx * (ride ? 0.12 : 0.05) * S; CQ[5] = y - (ride ? 0.13 : 0.16) * S; CQ[6] = z + t * 0.04 * S; CQ[7] = 0.02 * S;
    CQ[11] = 0.2; CQ[12] = 0.2; CQ[13] = 0.22; CQ[14] = 0.8;
    capQ(Cb);
  }
  // hurt: sparks from the frame, more often below a third
  if (hp < 0.66 && up) {
    const n = rnd(K) * 3;
    if ((n & 15) < (hp < 0.33 ? 5 : 1)) {
      SQ.set(SQ_DEFAULT);
      SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.05; SQ[3] = RS[n & 1023] * 1.5; SQ[4] = RT[(n + 1) & 1023] * 2; SQ[6] = 0.012;
      SQ[8] = 3; SQ[9] = 1.8; SQ[10] = 0.7; SQ[12] = 0.25; SQ[13] = SH_SPARK; SQ[14] = 0.02; SQ[15] = 6; SQ[16] = 1;
      spawnQ(ctx.fx.add);
    }
  }
}

// ------------------------------------------------------------------------------------------- magnet field

/** Flying scrap m around the field centre -> TMP[0..3] (xyz, spin): spirals in (pull) or out (push). */
function metalPos(K, s, m) {
  const sf = K.sf, b = s * SF, seed = K.si[s * SI + I_SEED];
  const age = sf[b + F_AGE], push = (K.si[s * SI + I_V] & V_PUSH) !== 0;
  const r0 = 1.1 + RT[(seed + m * 13) & 1023] * 1.4;
  const prog = age / 0.45 < 1 ? age / 0.45 : 1;
  const r = push ? 0.3 + prog * r0 : 0.28 + r0 * (1 - prog) * (1 - prog);
  const ang = RT[(seed + m * 7) & 1023] * 6.283 + age * (3 + m * 0.4) * (m & 1 ? 1 : -1);
  TMP[8] = sf[b + F_OX] + Math.cos(ang) * r;
  TMP[9] = sf[b + F_OY] + Math.sin(ang) * r * 0.7 + Math.sin(age * 5 + m) * 0.05;
  TMP[10] = sf[b + F_OZ] + RS[(seed + m * 3) & 1023] * 0.35;
  TMP[11] = ang * 2 + age * 6;
}

function upField(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER], seed = K.si[a + I_SEED];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  const f = K.anims[i].facing;
  jp(K, i, F_HAND, 0);
  const hx = V3[0], hy = V3[1], hz = V3[2];
  // centre of the field, in front of the hand (or on the target)
  if (K.si[a + I_TO] === T_TARGET) { jp(K, 1 - i, F_CHEST, 3); sf[b + F_OX] = V3[3]; sf[b + F_OY] = V3[4]; sf[b + F_OZ] = V3[5]; }
  else { sf[b + F_OX] = hx + f * 0.75 * size; sf[b + F_OY] = hy + 0.05; sf[b + F_OZ] = hz; }
  const cx = sf[b + F_OX], cy = sf[b + F_OY];
  const grow = age / (fire > 0.05 ? fire : 0.05) < 1 ? age / (fire > 0.05 ? fire : 0.05) : 1;
  slotColor(K, s);
  // field lines: loops from the hand pole out past the far pole
  const dx = cx - hx, dy = cy - hy;
  const l = Math.sqrt(dx * dx + dy * dy) || 1;
  const nx = -dy / l, ny = dx / l;
  for (let q = 0; q < 6; q++) {
    const bulge = ((q % 3) + 1) * 0.16 * size * (q < 3 ? 1 : -1) * (0.6 + 0.4 * grow);
    const zb = (q % 3 - 1) * 0.12;
    const n = 9;
    for (let j = 0; j < n; j++) {
      const u = j / (n - 1);
      const sb = Math.sin(u * 3.14159) * bulge * (1 + 0.08 * Math.sin(K.t * 9 + q));
      const o = j * 6;
      PL[o] = hx + dx * u * 1.35 + nx * sb; PL[o + 1] = hy + dy * u * 1.35 + ny * sb; PL[o + 2] = hz + zb * Math.sin(u * 3.14159);
      PL[o + 3] = 0.016 * size; PL[o + 4] = 1; PL[o + 5] = u;
    }
    BR[0] = TMP[0] * 0.4; BR[1] = TMP[1] * 0.4; BR[2] = TMP[2] * 0.4; BR[3] = 0.8 * k * grow; BR[4] = ST_FIELD; BR[5] = seed + q * 0.37;
    strip(K.add, n);
  }
  // glow at the hand pole
  G[0] = hx; G[1] = hy; G[2] = hz + 0.03; G[3] = 0.14 * size; G[4] = hx + 0.001; G[5] = hy; G[6] = hz + 0.03; G[7] = 0.14 * size;
  G[8] = TMP[0] * 0.5; G[9] = TMP[1] * 0.5; G[10] = TMP[2] * 0.5; G[11] = 0.6 * k; G[12] = ST_BEAM; G[13] = seed; G[14] = 0; G[15] = 0;
  seg(K.add);
  // flying metal
  for (let m = 0; m < 7; m++) {
    metalPos(K, s, m);
    BQ[0] = TMP[8]; BQ[1] = TMP[9]; BQ[2] = TMP[10]; BQ[3] = 0.012;
    const c = Math.cos(TMP[11]), sn = Math.sin(TMP[11]), c2 = Math.cos(TMP[11] * 0.7), s2 = Math.sin(TMP[11] * 0.7);
    // tumble: rotate about z then x
    BQ[4] = c; BQ[5] = sn * c2; BQ[6] = sn * s2; BQ[7] = -sn; BQ[8] = c * c2; BQ[9] = c * s2; BQ[10] = 0; BQ[11] = -s2; BQ[12] = c2;
    BQ[13] = (0.05 + RT[(seed + m * 19) & 1023] * 0.05) * size; BQ[14] = (0.02 + RT[(seed + m * 23) & 1023] * 0.03) * size; BQ[15] = 0.03 * size;
    BQ[16] = 2; BQ[17] = 0; BQ[18] = 0.34; BQ[19] = 0.33; BQ[20] = 0.32; BQ[21] = 0.85;
    blobQ(ctx.Bb);
  }
}

function releaseMetal(K, s, F) {
  // the field lets go: the scrap falls as debris (event-rate, not per frame)
  const sf = K.sf, b = s * SF, seed = K.si[s * SI + I_SEED];
  for (let m = 0; m < 7; m++) {
    metalPos(K, s, m);
    const dx = TMP[8] - sf[b + F_OX], dy = TMP[9] - sf[b + F_OY];
    DQ[0] = TMP[8]; DQ[1] = TMP[9]; DQ[2] = TMP[10]; DQ[3] = dx * 3; DQ[4] = dy * 3 + 1; DQ[5] = RS[(seed + m) & 1023];
    DQ[6] = 0.05; DQ[7] = 0.025; DQ[8] = 0.03; DQ[9] = 0.3; DQ[10] = 0.29; DQ[11] = 0.28; DQ[12] = 2.5;
    debrisQ(F);
  }
}

// ------------------------------------------------------------------------------------------- vines

function upVine(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER], seed = K.si[a + I_SEED], v = K.si[a + I_V];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  if (age < fire) return;
  const whip = (v & V_WHIP) !== 0;
  if (!(K.si[a + I_FLAG] & 1)) {
    K.si[a + I_FLAG] |= 1;
    const f = K.anims[i].facing;
    jp(K, i, whip ? F_HAND : F_FEET, 0);
    sf[b + F_OX] = V3[0] + (whip ? 0 : f * 0.2); sf[b + F_OY] = whip ? V3[1] : K.floorY + 0.02; sf[b + F_OZ] = V3[2];
    jp(K, 1 - i, F_FEET, 3);
    let tx = V3[3];
    const d = (tx - sf[b + F_OX]) * f;
    if (K.si[a + I_TO] !== T_TARGET || d < 0.3 || d > sf[b + F_REACH]) tx = sf[b + F_OX] + f * sf[b + F_REACH];
    sf[b + F_TX] = tx; sf[b + F_TY] = K.floorY + 0.02; sf[b + F_TZ] = V3[5];
    sf[b + F_DIR] = f;
  }
  const tf = age - fire;
  const g = (tf / 0.32 < 1 ? tf / 0.32 : 1) * k;
  if (g <= 0.01) return;
  const f = sf[b + F_DIR];
  const ox = sf[b + F_OX], oy = sf[b + F_OY], oz = sf[b + F_OZ], tx = sf[b + F_TX], tz = sf[b + F_TZ];
  slotColor(K, s);
  const nV = whip ? 2 : 3;
  for (let q = 0; q < nV; q++) {
    const n = 14;
    const ph = RT[(seed + q * 31) & 1023] * 6.283;
    const zo = (q - (nV - 1) * 0.5) * 0.14;
    const height = 0.9 + RT[(seed + q * 7) & 1023] * 0.6;
    let m = Math.ceil(n * g);
    if (m < 2) m = 2;
    for (let j = 0; j < m; j++) {
      const u = j / (n - 1);
      const o = j * 6;
      let x, y, z;
      if (whip) {
        // lash forward from the hand with a travelling wave
        x = ox + f * u * sf[b + F_REACH] * g;
        y = oy + Math.sin(u * 7 - tf * 22 + ph) * 0.16 * u + (q - 0.5) * 0.08 * u;
        z = oz + zo * u;
      } else if (u < 0.55) {
        // creep along the floor
        const w = u / 0.55;
        const bump = Math.sin(w * 18 + ph);
        x = ox + (tx - ox) * w; y = oy + (bump > 0 ? bump : 0) * 0.03; z = oz + (tz - oz) * w + zo + Math.sin(w * 7 + ph) * 0.06;
      } else {
        // coil up around the target's legs
        const w = (u - 0.55) / 0.45;
        const ang = ph + w * 9;
        const rr = 0.22 - w * 0.08;
        x = tx + Math.cos(ang) * rr; y = oy + w * height; z = tz + Math.sin(ang) * rr + zo * 0.3;
      }
      PL[o] = x; PL[o + 1] = y; PL[o + 2] = z;
      PL[o + 3] = (0.05 - u * 0.034) * size; PL[o + 4] = 1; PL[o + 5] = u * 4;
    }
    BR[0] = TMP[0]; BR[1] = TMP[1]; BR[2] = TMP[2]; BR[3] = k * 1.4 < 1 ? k * 1.4 : 1; BR[4] = ST_VINE; BR[5] = seed + q;
    strip(K.alpha, m);
  }
  // leaves shaken loose
  const n = rnd(K);
  if ((n & 3) === 0 && g > 0.3) {
    const j = (RT[n & 1023] * 10) | 0;
    SQ.set(SQ_DEFAULT);
    SQ[0] = PL[j * 6]; SQ[1] = PL[j * 6 + 1]; SQ[2] = PL[j * 6 + 2]; SQ[3] = RS[(n + 1) & 1023] * 0.5; SQ[4] = 0.4 + RT[(n + 2) & 1023] * 0.6;
    SQ[6] = 0.03; SQ[8] = TMP[0] * 1.6; SQ[9] = TMP[1] * 1.6; SQ[10] = TMP[2] * 1.4; SQ[11] = 0.9; SQ[12] = 0.9; SQ[13] = SH_DROP;
    SQ[15] = 1.2; SQ[16] = 1.5; SQ[17] = RT[(n + 3) & 1023] * 6; SQ[18] = RS[(n + 4) & 1023] * 6; SQ[19] = 0.6; SQ[20] = 2;
    spawnQ(ctx.fx.alpha);
  }
}

// ------------------------------------------------------------------------------------------- clouds (smoke, gas, spores)

function upCloud(K, s, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER], v = K.si[a + I_V];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  if (age < fire) return;
  const f = K.anims[i].facing;
  if (!(K.si[a + I_FLAG] & 1)) {
    K.si[a + I_FLAG] |= 1;
    const onTarget = K.si[a + I_TO] === T_TARGET;
    if (onTarget) jp(K, 1 - i, F_CHEST, 0); else jp(K, i, K.si[a + I_FROM], 0);
    sf[b + F_OX] = V3[0] + (onTarget ? 0 : f * 0.45); sf[b + F_OY] = V3[1] - 0.2; sf[b + F_OZ] = V3[2] + 0.1;
  }
  if (age > sf[b + F_END]) { K.si[a + I_LIVE] = 0; return; }   // the puffs live on as particles
  slotColor(K, s);
  const P = ctx.fx;
  for (let q = 0; q < 2; q++) {
    const n = rnd(K) * 5;
    SQ.set(SQ_DEFAULT);
    SQ[0] = sf[b + F_OX] + RS[n & 1023] * 0.35 * size; SQ[1] = sf[b + F_OY] + RS[(n + 1) & 1023] * 0.3 * size; SQ[2] = sf[b + F_OZ] + RS[(n + 2) & 1023] * 0.3;
    SQ[3] = RS[(n + 3) & 1023] * 1.4 * size + f * 0.5; SQ[4] = 0.2 + RT[(n + 4) & 1023] * 0.5; SQ[5] = RS[(n + 5) & 1023] * 0.5;
    SQ[6] = (0.2 + RT[(n + 6) & 1023] * 0.15) * size; SQ[7] = 0.45 * size;
    SQ[8] = TMP[0] * (0.85 + RT[(n + 7) & 1023] * 0.3); SQ[9] = TMP[1]; SQ[10] = TMP[2]; SQ[11] = v & V_GAS ? 0.32 : 0.42;
    SQ[12] = 1.3 + RT[(n + 8) & 1023] * 0.7; SQ[13] = SH_SMOKE; SQ[15] = -0.05; SQ[16] = 1.4; SQ[17] = RT[(n + 9) & 1023] * 6; SQ[18] = RS[(n + 10) & 1023] * 0.6;
    SQ[19] = 0.85; SQ[20] = 1.3;
    spawnQ(P.alpha);
  }
  if (v & (V_GAS | V_SPORE)) {
    // glowing motes drifting in the cloud
    const n = rnd(K) * 3;
    const sp = (v & V_SPORE) !== 0;
    SQ.set(SQ_DEFAULT);
    SQ[0] = sf[b + F_OX] + RS[n & 1023] * 0.5 * size; SQ[1] = sf[b + F_OY] + RS[(n + 1) & 1023] * 0.4; SQ[2] = sf[b + F_OZ] + 0.15;
    SQ[3] = RS[(n + 2) & 1023] * 0.4; SQ[4] = 0.15 + RT[(n + 3) & 1023] * 0.3; SQ[6] = 0.025;
    SQ[8] = sp ? 2.2 : 1.4; SQ[9] = 2.4; SQ[10] = sp ? 0.6 : 1.2; SQ[11] = 0.9;
    SQ[12] = 1.2 + RT[(n + 4) & 1023]; SQ[13] = SH_GLOW; SQ[16] = 0.6; SQ[20] = 0.7;
    spawnQ(P.add);
  }
}

// ------------------------------------------------------------------------------------------- ice floor

function upIce(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER], seed = K.si[a + I_SEED];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  if (age < fire) return;
  if (!(K.si[a + I_FLAG] & 1)) {
    K.si[a + I_FLAG] |= 1;
    const f = K.anims[i].facing;
    jp(K, i, F_FEET, 0);
    let x1 = V3[0] + f * sf[b + F_REACH];
    if (x1 > ctx.wallR - 0.05) x1 = ctx.wallR - 0.05;
    if (x1 < ctx.wallL + 0.05) x1 = ctx.wallL + 0.05;
    sf[b + F_OX] = V3[0] - f * 0.35; sf[b + F_TX] = x1; sf[b + F_OZ] = ctx.oz; sf[b + F_DIR] = f;
  }
  const tf = age - fire;
  const g = tf < 0.28 ? (tf / 0.28) * (2 - tf / 0.28) : 1;
  const x0 = sf[b + F_OX], x1 = x0 + (sf[b + F_TX] - x0) * g, z = sf[b + F_OZ];
  const y = K.floorY + 0.006;
  slotColor(K, s);
  G[0] = x0; G[1] = y; G[2] = z + 0.2; G[3] = 1.05 * size; G[4] = x1; G[5] = y; G[6] = z + 0.2; G[7] = 1.05 * size;
  G[8] = TMP[0]; G[9] = TMP[1]; G[10] = TMP[2]; G[11] = 0.92 * k; G[12] = ST_ICE; G[13] = seed; G[14] = 0; G[15] = 1;
  seg(K.alpha);
  // crystals along the sheet: they grow in behind the front edge and melt away with it
  const f = sf[b + F_DIR];
  const L = (sf[b + F_TX] - x0) * f;
  for (let c = 0; c < 9; c++) {
    const u = 0.1 + RT[(seed + c * 17) & 1023] * 0.9;
    const cx = x0 + f * L * u;
    if ((cx - x1) * f > 0) continue;
    const zz = z + 0.2 + RS[(seed + c * 5) & 1023] * 0.85 * size;
    const behind = ((x1 - cx) * f) / 0.3 + 0.2;
    const hgt = (0.08 + RT[(seed + c * 3) & 1023] * 0.18) * size * k * (behind < 1 ? behind : 1);
    BQ[0] = cx; BQ[1] = y + hgt * 0.7; BQ[2] = zz; BQ[3] = 0;
    TMP[15] = RS[(seed + c * 9) & 1023] * 0.5; axesZ();
    BQ[13] = hgt * 0.28; BQ[14] = hgt; BQ[15] = hgt * 0.28;
    BQ[16] = 2; BQ[17] = 0.25; BQ[18] = 0.55; BQ[19] = 0.75; BQ[20] = 0.95; BQ[21] = 0.95;
    blobQ(ctx.Bb);
  }
  // cold motes
  const n = rnd(K);
  if ((n & 1) === 0) {
    SQ.set(SQ_DEFAULT);
    SQ[0] = x0 + (x1 - x0) * RT[n & 1023]; SQ[1] = y + 0.05; SQ[2] = z + 0.2 + RS[(n + 1) & 1023] * 0.8;
    SQ[4] = 0.3 + RT[(n + 2) & 1023] * 0.3; SQ[6] = 0.02; SQ[8] = 1.5; SQ[9] = 1.8; SQ[10] = 2.2; SQ[11] = 0.8 * k;
    SQ[12] = 0.9; SQ[13] = SH_GLOW; SQ[16] = 0.5;
    spawnQ(ctx.fx.add);
  }
}

// ------------------------------------------------------------------------------------------- flight hover

function upHover(K, s, k, ctx) {
  const i = K.si[s * SI + I_OWNER];
  const A = K.anims[i];
  jp(K, i, F_FEET, 0);
  const fx0 = V3[0], fy = V3[1], fz = V3[2];
  const h = fy - K.floorY;
  const near = 1 - h / 3.5 > 0 ? 1 - h / 3.5 : 0;
  slotColor(K, s);
  const r = TMP[0], g = TMP[1], bl = TMP[2];
  // downwash ring on the floor
  const rad = (0.55 + 0.12 * Math.sin(K.t * 7)) * (1.2 - near * 0.4);
  const y = K.floorY + 0.01;
  if (near > 0.02) {
    G[0] = fx0 - rad; G[1] = y; G[2] = fz; G[3] = rad; G[4] = fx0 + rad; G[5] = y; G[6] = fz; G[7] = rad;
    G[8] = r * 0.6; G[9] = g * 0.6; G[10] = bl * 0.6; G[11] = 0.7 * k * near; G[12] = ST_RING; G[13] = K.si[s * SI + I_SEED]; G[14] = 0; G[15] = 1;
    seg(K.add);
  }
  // glow under the feet and thrust streaks
  SQ.set(SQ_DEFAULT);
  SQ[0] = fx0; SQ[1] = fy + 0.04; SQ[2] = fz + 0.05; SQ[6] = 0.12 * A.P.H; SQ[8] = r; SQ[9] = g; SQ[10] = bl; SQ[11] = 0.55 * k;
  SQ[12] = 0.035; SQ[13] = SH_GLOW;
  spawnQ(ctx.fx.add);
  const n = rnd(K);
  if (n & 1) {
    SQ.set(SQ_DEFAULT);
    SQ[0] = fx0 + RS[n & 1023] * 0.12; SQ[1] = fy; SQ[2] = fz + RS[(n + 1) & 1023] * 0.1; SQ[4] = -3 - RT[(n + 2) & 1023] * 2;
    SQ[6] = 0.012; SQ[8] = r; SQ[9] = g; SQ[10] = bl; SQ[11] = 0.8 * k; SQ[12] = 0.16; SQ[13] = SH_SPARK; SQ[14] = 0.025;
    spawnQ(ctx.fx.add);
  }
  if (near > 0.45 && (n & 3) === 0) {
    const ang = RT[(n + 3) & 1023] * 6.283;
    SQ.set(SQ_DEFAULT);
    SQ[0] = fx0 + Math.cos(ang) * 0.3; SQ[1] = y + 0.05; SQ[2] = fz + Math.sin(ang) * 0.3; SQ[3] = Math.cos(ang) * 2.2; SQ[5] = Math.sin(ang) * 1.2;
    SQ[4] = 0.2; SQ[6] = 0.12; SQ[7] = 0.6; SQ[8] = 0.16; SQ[9] = 0.155; SQ[10] = 0.15; SQ[11] = 0.3 * k * near; SQ[12] = 0.7;
    SQ[13] = SH_SMOKE; SQ[16] = 2.5; SQ[17] = RT[(n + 4) & 1023] * 6; SQ[19] = 0.8; SQ[20] = 1.4;
    spawnQ(ctx.fx.alpha);
  }
}

// ------------------------------------------------------------------------------------------- breath

function upBreath(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER], v = K.si[a + I_V];
  const age = sf[b + F_AGE], fire = sf[b + F_FIRE], size = sf[b + F_SIZE];
  if (age < fire) return;
  const f = K.anims[i].facing;
  jp(K, i, F_EYES, 0);
  slotColor(K, s);
  const P = ctx.fx;
  const hot = (v & V_FIRE) !== 0;
  for (let q = 0; q < 3; q++) {
    const n = rnd(K) * 7;
    const sp = 5 + RT[n & 1023] * 3;
    SQ.set(SQ_DEFAULT);
    SQ[0] = V3[0] + f * 0.05; SQ[1] = V3[1] - 0.06; SQ[2] = V3[2] + 0.02;
    SQ[3] = f * sp; SQ[4] = RS[(n + 1) & 1023] * 1.2 - 0.6; SQ[5] = RS[(n + 2) & 1023] * 0.8;
    SQ[6] = 0.06 * size; SQ[7] = 1.3 * size; SQ[8] = TMP[0]; SQ[9] = TMP[1]; SQ[10] = TMP[2]; SQ[11] = (hot ? 0.9 : 0.5) * k;
    SQ[12] = 0.45 + RT[(n + 3) & 1023] * 0.2; SQ[13] = hot ? SH_GLOW : SH_SMOKE; SQ[16] = 2.2; SQ[17] = RT[(n + 4) & 1023] * 6; SQ[20] = 1.2;
    spawnQ(hot ? P.add : P.alpha);
  }
  const n = rnd(K);
  SQ.set(SQ_DEFAULT);
  SQ[0] = V3[0] + f * 0.1; SQ[1] = V3[1] - 0.05; SQ[2] = V3[2] + 0.04; SQ[3] = f * (6 + RT[n & 1023] * 3); SQ[4] = RS[(n + 1) & 1023];
  SQ[6] = 0.015; SQ[8] = hot ? 3 : 1.8; SQ[9] = hot ? 1.6 : 2.1; SQ[10] = hot ? 0.5 : 2.6; SQ[12] = 0.35; SQ[13] = SH_SPARK; SQ[14] = 0.02; SQ[16] = 1;
  spawnQ(P.add);
}

// ------------------------------------------------------------------------------------------- spinning sticks

function upSpin(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, i = K.si[a + I_OWNER];
  const age = sf[b + F_AGE], size = sf[b + F_SIZE];
  jp(K, i, F_CHEST, 0);
  const cx = V3[0], cy = V3[1] - 0.25, cz = V3[2];
  slotColor(K, s);
  const R = 0.55 * size;
  for (let q = 0; q < 2; q++) {
    const ang = age * 17 + q * 3.14159;
    // the stick, end on to the centre
    const c = Math.cos(ang), sn = Math.sin(ang);
    const px = cx + c * R, pz = cz + sn * R * 0.6, py = cy + q * 0.3;
    CQ[0] = px - c * 0.33; CQ[1] = py; CQ[2] = pz - sn * 0.2; CQ[3] = 0.018; CQ[4] = px + c * 0.33; CQ[5] = py; CQ[6] = pz + sn * 0.2; CQ[7] = 0.018;
    CQ[8] = 0; CQ[9] = 1; CQ[10] = 0; CQ[11] = 0.25; CQ[12] = 0.18; CQ[13] = 0.12; CQ[14] = 0.4; CQ[15] = 0; CQ[16] = 0;
    capQ(ctx.Cb);
    // the blur behind it
    const n = 7;
    for (let j = 0; j < n; j++) {
      const aa = ang - j * 0.16, o = j * 6;
      PL[o] = cx + Math.cos(aa) * R; PL[o + 1] = py; PL[o + 2] = cz + Math.sin(aa) * R * 0.6;
      PL[o + 3] = 0.3 * (1 - j / n); PL[o + 4] = 1 - j / n; PL[o + 5] = j;
    }
    BR[0] = TMP[0] * 0.35; BR[1] = TMP[1] * 0.35; BR[2] = TMP[2] * 0.35; BR[3] = 0.5 * k; BR[4] = ST_TRAIL; BR[5] = q;
    strip(K.add, n);
  }
}

// ------------------------------------------------------------------------------------------- anchor spike

/** Capture the floor spot `reach` m in front of the owner's feet into OX/OY/OZ (once). */
function plant(K, s) {
  const sf = K.sf, b = s * SF, a = s * SI;
  if (K.si[a + I_FLAG] & 1) return;
  K.si[a + I_FLAG] |= 1;
  const i = K.si[a + I_OWNER];
  jp(K, i, F_FEET, 0);
  sf[b + F_OX] = V3[0] + K.anims[i].facing * sf[b + F_REACH]; sf[b + F_OY] = K.floorY; sf[b + F_OZ] = V3[2];
}

function upSpike(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI;
  if (sf[b + F_AGE] < sf[b + F_FIRE]) return;
  plant(K, s);
  const x = sf[b + F_OX], y = sf[b + F_OY], z = sf[b + F_OZ], size = sf[b + F_SIZE];
  const tf = sf[b + F_AGE] - sf[b + F_FIRE];
  const drive = tf < 0.08 ? tf / 0.08 : 1;
  const top = y + (1.2 * drive - 0.1) * size * k;
  CQ[0] = x; CQ[1] = y - 0.1; CQ[2] = z; CQ[3] = 0.055 * size; CQ[4] = x; CQ[5] = top; CQ[6] = z; CQ[7] = 0.012 * size;
  CQ[8] = 1; CQ[9] = 0; CQ[10] = 0; CQ[11] = 0.3; CQ[12] = 0.31; CQ[13] = 0.33; CQ[14] = 0.85; CQ[15] = 0; CQ[16] = 2;
  capQ(ctx.Cb);
  slotColor(K, s);
  const pul = 0.6 + 0.4 * Math.sin(K.t * 9 + K.si[a + I_SEED]);
  SQ.set(SQ_DEFAULT);
  SQ[0] = x; SQ[1] = top; SQ[2] = z + 0.03; SQ[6] = 0.12 * pul; SQ[8] = TMP[0]; SQ[9] = TMP[1]; SQ[10] = TMP[2]; SQ[11] = 0.7 * k; SQ[12] = 0.035; SQ[13] = SH_GLOW;
  spawnQ(ctx.fx.add);
  if (tf < 0.05 && !(K.si[a + I_FLAG] & 2)) {
    K.si[a + I_FLAG] |= 2;
    for (let q = 0; q < 8; q++) {
      const n = rnd(K) * 5;
      SQ.set(SQ_DEFAULT);
      SQ[0] = x; SQ[1] = y + 0.02; SQ[2] = z; SQ[3] = RS[n & 1023] * 2.5; SQ[4] = 1 + RT[(n + 1) & 1023] * 2; SQ[5] = RS[(n + 2) & 1023];
      SQ[6] = 0.02; SQ[8] = 0.4; SQ[9] = 0.4; SQ[10] = 0.42; SQ[12] = 0.5; SQ[13] = SH_CHIP; SQ[15] = 9.8; SQ[16] = 0.4; SQ[17] = RT[(n + 3) & 1023] * 6; SQ[18] = 8; SQ[20] = 3;
      spawnQ(ctx.fx.alpha);
    }
  }
  if ((rnd(K) & 15) === 0) {
    // a crackle off the tip
    const n = K.rc;
    TMP[8] = x; TMP[9] = top; TMP[10] = z + 0.04; TMP[11] = x + RS[n & 1023] * 0.3; TMP[12] = top - 0.1 - RT[(n + 1) & 1023] * 0.3; TMP[13] = z + 0.04; TMP[14] = 0.05;
    boltPoints(4, n);
    TMP[5] = k; TMP[6] = 0.05; TMP[7] = 0.01;
    drawBolt(K.add, 4, n);
  }
}

// ------------------------------------------------------------------------------------------- fungus bulb

function upBulb(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI;
  if (sf[b + F_AGE] < sf[b + F_FIRE]) return;
  plant(K, s);
  const x = sf[b + F_OX], y = sf[b + F_OY], z = sf[b + F_OZ], size = sf[b + F_SIZE];
  const tf = sf[b + F_AGE] - sf[b + F_FIRE];
  const g = tf < 0.4 ? tf / 0.4 : 1;
  const sw = (0.12 + 0.16 * g) * size * (1 + 0.06 * Math.sin(K.t * 8)) * (0.3 + 0.7 * k);
  slotColor(K, s);
  // cap and stalk
  BQ[0] = x; BQ[1] = y + sw * 0.75; BQ[2] = z; BQ[3] = 0; TMP[15] = 0; axesZ();
  BQ[13] = sw; BQ[14] = sw * 0.7; BQ[15] = sw; BQ[16] = 1; BQ[17] = 0.15; BQ[18] = 0.55; BQ[19] = 0.32; BQ[20] = 0.4; BQ[21] = 0.35;
  blobQ(ctx.Bb);
  BQ[1] = y + sw * 0.3; BQ[13] = sw * 0.35; BQ[14] = sw * 0.45; BQ[15] = sw * 0.35; BQ[17] = 0; BQ[18] = 0.8; BQ[19] = 0.75; BQ[20] = 0.6;
  blobQ(ctx.Bb);
  // glowing spots
  SQ.set(SQ_DEFAULT);
  SQ[0] = x; SQ[1] = y + sw * 1.1; SQ[2] = z + sw * 0.6; SQ[6] = sw * 0.9; SQ[8] = TMP[0]; SQ[9] = TMP[1]; SQ[10] = TMP[2]; SQ[11] = 0.4 * k; SQ[12] = 0.035; SQ[13] = SH_GLOW;
  spawnQ(ctx.fx.add);
  if (sf[b + F_FADEAT] >= 0 && !(K.si[a + I_FLAG] & 2)) {
    // it bursts
    K.si[a + I_FLAG] |= 2;
    for (let q = 0; q < 14; q++) {
      const n = rnd(K) * 5;
      SQ.set(SQ_DEFAULT);
      SQ[0] = x; SQ[1] = y + sw; SQ[2] = z; SQ[3] = RS[n & 1023] * 2; SQ[4] = 0.5 + RT[(n + 1) & 1023] * 2; SQ[5] = RS[(n + 2) & 1023];
      SQ[6] = 0.15; SQ[7] = 0.5; SQ[8] = 0.5; SQ[9] = 0.6; SQ[10] = 0.2; SQ[11] = 0.4; SQ[12] = 1 + RT[(n + 3) & 1023];
      SQ[13] = SH_SMOKE; SQ[16] = 2; SQ[17] = RT[(n + 4) & 1023] * 6; SQ[20] = 1.3;
      spawnQ(ctx.fx.alpha);
    }
  }
}

// ------------------------------------------------------------------------------------------- spore bed (flat moss)

function upBed(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI;
  if (sf[b + F_AGE] < sf[b + F_FIRE]) return;
  plant(K, s);
  const x = sf[b + F_OX], y = sf[b + F_OY] + 0.007, z = sf[b + F_OZ], size = sf[b + F_SIZE];
  const tf = sf[b + F_AGE] - sf[b + F_FIRE];
  const g = tf < 0.3 ? tf / 0.3 : 1;
  const r = 0.32 * size * g * (1 + 0.04 * Math.sin(K.t * 3));
  slotColor(K, s);
  G[0] = x - r; G[1] = y; G[2] = z; G[3] = r * 0.8; G[4] = x + r; G[5] = y; G[6] = z; G[7] = r * 0.8;
  G[8] = TMP[0]; G[9] = TMP[1]; G[10] = TMP[2]; G[11] = 0.95 * k; G[12] = ST_MOSS; G[13] = K.si[a + I_SEED]; G[14] = 0; G[15] = 1;
  seg(K.alpha);
  const n = rnd(K);
  if ((n & 7) === 0) {
    SQ.set(SQ_DEFAULT);
    SQ[0] = x + RS[n & 1023] * r; SQ[1] = y + 0.03; SQ[2] = z + RS[(n + 1) & 1023] * r * 0.8; SQ[4] = 0.2 + RT[(n + 2) & 1023] * 0.3;
    SQ[6] = 0.018; SQ[8] = 1.4; SQ[9] = 2.0; SQ[10] = 0.5; SQ[11] = 0.9 * k; SQ[12] = 1.2; SQ[13] = SH_GLOW; SQ[16] = 0.5;
    spawnQ(ctx.fx.add);
  }
}

// ------------------------------------------------------------------------------------------- streamers, confetti, flags

const EAGE = new Float64Array(1);
const PARTY = new Float32Array([1.0, 0.25, 0.55, 1.0, 0.85, 0.15, 0.2, 0.75, 1.0, 0.45, 1.0, 0.35, 0.95, 0.95, 0.95, 0.75, 0.35, 1.0]);

function upStreamers(K, s, k, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, seed = K.si[a + I_SEED];
  if (sf[b + F_AGE] < sf[b + F_FIRE]) return;
  if (!(K.si[a + I_FLAG] & 1)) {
    K.si[a + I_FLAG] |= 1;
    const i = K.si[a + I_OWNER];
    jp(K, i, K.si[a + I_FROM], 0);
    sf[b + F_OX] = V3[0]; sf[b + F_OY] = V3[1]; sf[b + F_OZ] = V3[2] + 0.05; sf[b + F_DIR] = K.anims[i].facing;
    SQ.set(SQ_DEFAULT);
    SQ[0] = V3[0]; SQ[1] = V3[1]; SQ[2] = V3[2] + 0.1; SQ[6] = 0.2; SQ[7] = 1.5; SQ[8] = 2; SQ[9] = 1.8; SQ[10] = 1.5; SQ[12] = 0.1; SQ[13] = SH_STAR_I;
    spawnQ(ctx.fx.add);
  }
  const tf = sf[b + F_AGE] - sf[b + F_FIRE];
  const f = sf[b + F_DIR];
  for (let q = 0; q < 6; q++) {
    const ang = 0.15 + RT[(seed + q * 13) & 1023] * 0.9, sp = 5 + RT[(seed + q * 7) & 1023] * 3;
    const vx = f * Math.cos(ang) * sp, vy = Math.sin(ang) * sp, vz = RS[(seed + q * 3) & 1023] * 1.2;
    const n = 7;
    for (let j = 0; j < n; j++) {
      // the ribbon trails its head along the same arc, drag slowing it
      let t = tf - j * 0.035;
      if (t < 0) t = 0;
      const dr = 1 - Math.exp(-t * 3);
      const o = j * 6;
      PL[o] = sf[b + F_OX] + vx * dr / 3; PL[o + 1] = sf[b + F_OY] + vy * dr / 3 - 2.2 * t * t + Math.sin(t * 30 + q) * 0.04;
      PL[o + 2] = sf[b + F_OZ] + vz * dr / 3; PL[o + 3] = 0.012; PL[o + 4] = 1; PL[o + 5] = j;
    }
    const c = (q % 6) * 3;
    BR[0] = PARTY[c]; BR[1] = PARTY[c + 1]; BR[2] = PARTY[c + 2]; BR[3] = k; BR[4] = ST_ROPE; BR[5] = q;
    strip(K.alpha, n);
  }
}

function upConfetti(K, s, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI;
  if (sf[b + F_AGE] < sf[b + F_FIRE]) return;
  const i = K.si[a + I_OWNER];
  jp(K, i, K.si[a + I_FROM], 0);
  for (let q = 0; q < 36; q++) {
    const n = rnd(K) * 7;
    const c = (q % 6) * 3;
    SQ.set(SQ_DEFAULT);
    SQ[0] = V3[0] + RS[n & 1023] * 0.2; SQ[1] = V3[1] + RS[(n + 1) & 1023] * 0.2; SQ[2] = V3[2] + 0.1;
    SQ[3] = RS[(n + 2) & 1023] * 3.5; SQ[4] = 2 + RT[(n + 3) & 1023] * 4; SQ[5] = RS[(n + 4) & 1023] * 2;
    SQ[6] = 0.022; SQ[8] = PARTY[c]; SQ[9] = PARTY[c + 1]; SQ[10] = PARTY[c + 2]; SQ[12] = 1.1 + RT[(n + 5) & 1023] * 0.8;
    SQ[13] = SH_CHIP; SQ[15] = 4; SQ[16] = 2.2; SQ[17] = RT[(n + 6) & 1023] * 6; SQ[18] = RS[(n + 7) & 1023] * 14; SQ[19] = 0.6; SQ[20] = 3;
    spawnQ(ctx.fx.alpha);
  }
  SQ.set(SQ_DEFAULT);
  SQ[0] = V3[0]; SQ[1] = V3[1]; SQ[2] = V3[2] + 0.15; SQ[6] = 0.3; SQ[7] = 2; SQ[8] = 2.2; SQ[9] = 2; SQ[10] = 1.8; SQ[12] = 0.12; SQ[13] = SH_STAR_I;
  spawnQ(ctx.fx.add);
  K.si[a + I_LIVE] = 0;
}

/** The dud's tiny flag where it popped (OX..OZ), facing DIR. */
function upFlag(K, s, k, ctx) {
  const sf = K.sf, b = s * SF;
  const x = sf[b + F_OX], y = sf[b + F_OY], z = sf[b + F_OZ], f = sf[b + F_DIR];
  const tf = sf[b + F_AGE];
  const up = tf < 0.08 ? tf / 0.08 : 1;
  CQ[0] = x; CQ[1] = y - 0.05; CQ[2] = z; CQ[3] = 0.008; CQ[4] = x; CQ[5] = y + 0.28 * up * k; CQ[6] = z; CQ[7] = 0.008;
  CQ[8] = 1; CQ[9] = 0; CQ[10] = 0; CQ[11] = 0.8; CQ[12] = 0.8; CQ[13] = 0.8; CQ[14] = 0.3; CQ[15] = 0; CQ[16] = 0;
  capQ(ctx.Cb);
  BQ[0] = x - f * 0.09 * up; BQ[1] = y + 0.22 * up * k; BQ[2] = z; BQ[3] = 0.003; TMP[15] = Math.sin(K.t * 14) * 0.08; axesZ();
  BQ[13] = 0.085 * up; BQ[14] = 0.05 * up * k; BQ[15] = 0.004; BQ[16] = 0; BQ[17] = 0.2; BQ[18] = 0.9; BQ[19] = 0.12; BQ[20] = 0.18; BQ[21] = 0.3;
  blobQ(ctx.Bb);
}

// ------------------------------------------------------------------------------------------- projectiles

function projColor(K, spec, owner) {
  if (spec.accent) { const a = K.accent[owner]; TMP[0] = a[0]; TMP[1] = a[1]; TMP[2] = a[2]; }
  else { TMP[0] = spec.r; TMP[1] = spec.g; TMP[2] = spec.b; }
}

/** Draw one projectile body at TMP[8..10], heading TMP[11] (+1/-1), spin TMP[12]. */
function drawProj(K, kind, owner, spec, ctx) {
  const Bb = ctx.Bb, Cb = ctx.Cb, sz = spec.size;
  const x = TMP[8], y = TMP[9], z = TMP[10], hx = TMP[11], spin = TMP[12];
  projColor(K, spec, owner);
  const r = TMP[0], g = TMP[1], b = TMP[2];
  switch (kind) {
    case PJ_SHIELD: {
      // a thrown slab shield spinning about its own face, tilted toward the camera
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0.11 * sz;
      const c = Math.cos(spin), s = Math.sin(spin);
      BQ[4] = c; BQ[5] = s; BQ[6] = 0.25 * s; BQ[7] = -s; BQ[8] = c; BQ[9] = 0.25 * c; BQ[10] = 0; BQ[11] = -0.24; BQ[12] = 0.97;
      BQ[13] = 0.22 * sz; BQ[14] = 0.22 * sz; BQ[15] = 0.03 * sz; BQ[16] = 2; BQ[17] = 0; BQ[18] = 0.42; BQ[19] = 0.44; BQ[20] = 0.48; BQ[21] = 0.85;
      blobQ(Bb);
      // a single bar of colour across its face
      BQ[2] = z + 0.03; BQ[3] = 0.02; BQ[13] = 0.2 * sz; BQ[14] = 0.05 * sz; BQ[15] = 0.012; BQ[16] = 4; BQ[17] = 0.6;
      BQ[18] = r * 0.5; BQ[19] = g * 0.5; BQ[20] = b * 0.5; BQ[21] = 0.5;
      blobQ(Bb);
      break;
    }
    case PJ_HAMMER: {
      // long-handled war hammer tumbling end over end: drum head with a back spike
      const c = Math.cos(spin), s = Math.sin(spin);
      const hx1 = x + c * 0.34 * sz, hy1 = y + s * 0.34 * sz;
      CQ[0] = x - c * 0.34 * sz; CQ[1] = y - s * 0.34 * sz; CQ[2] = z; CQ[3] = 0.022 * sz; CQ[4] = hx1; CQ[5] = hy1; CQ[6] = z; CQ[7] = 0.022 * sz;
      CQ[8] = 0; CQ[9] = 0; CQ[10] = 1; CQ[11] = 0.2; CQ[12] = 0.13; CQ[13] = 0.09; CQ[14] = 0.3; CQ[15] = 0; CQ[16] = 0;
      capQ(Cb);
      const px = -s, py = c;
      CQ[0] = hx1 - px * 0.12 * sz; CQ[1] = hy1 - py * 0.12 * sz; CQ[3] = 0.075 * sz; CQ[4] = hx1 + px * 0.1 * sz; CQ[5] = hy1 + py * 0.1 * sz; CQ[7] = 0.075 * sz;
      CQ[11] = 0.4; CQ[12] = 0.42; CQ[13] = 0.46; CQ[14] = 0.85; CQ[16] = 2;
      capQ(Cb);
      CQ[0] = hx1 + px * 0.1 * sz; CQ[1] = hy1 + py * 0.1 * sz; CQ[3] = 0.04 * sz; CQ[4] = hx1 + px * 0.24 * sz; CQ[5] = hy1 + py * 0.24 * sz; CQ[7] = 0.006;
      capQ(Cb);
      // charged: crackle round the head
      const seed = (((K.t * 20) | 0) * 77 + owner * 13) & 0x3fffffff;
      TMP[8] = hx1 - px * 0.15; TMP[9] = hy1 - py * 0.15; TMP[10] = z + 0.05;
      TMP[11] = hx1 + RS[seed & 1023] * 0.3; TMP[12] = hy1 + RS[(seed + 1) & 1023] * 0.3; TMP[13] = z + 0.05; TMP[14] = 0.06;
      boltPoints(4, seed);
      TMP[0] = 1.2; TMP[1] = 1.6; TMP[2] = 3.4; TMP[5] = 0.8; TMP[6] = 0.05; TMP[7] = 0.01;
      drawBolt(K.add, 4, seed);
      break;
    }
    case PJ_METAL: case PJ_CARD: {
      const card = kind === PJ_CARD;
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = card ? 0.002 : 0.012;
      const c = Math.cos(spin), s = Math.sin(spin), c2 = Math.cos(spin * 0.6), s2 = Math.sin(spin * 0.6);
      BQ[4] = c; BQ[5] = s * c2; BQ[6] = s * s2; BQ[7] = -s; BQ[8] = c * c2; BQ[9] = c * s2; BQ[10] = 0; BQ[11] = -s2; BQ[12] = c2;
      BQ[13] = (card ? 0.1 : 0.12) * sz; BQ[14] = (card ? 0.065 : 0.05) * sz; BQ[15] = (card ? 0.004 : 0.04) * sz;
      BQ[16] = card ? 0 : 2; BQ[17] = 0; BQ[18] = card ? 0.85 : 0.33; BQ[19] = card ? 0.82 : 0.32; BQ[20] = card ? 0.76 : 0.31; BQ[21] = card ? 0.2 : 0.85;
      blobQ(Bb);
      break;
    }
    case PJ_SHARD: case PJ_ARROW: {
      const arrow = kind === PJ_ARROW;
      const len = (arrow ? 0.38 : 0.22) * sz;
      CQ[0] = x - hx * len; CQ[1] = y; CQ[2] = z; CQ[3] = arrow ? 0.008 : 0.012 * sz; CQ[4] = x + hx * len; CQ[5] = y; CQ[6] = z; CQ[7] = arrow ? 0.012 : 0.05 * sz;
      CQ[8] = 0; CQ[9] = 1; CQ[10] = 0; CQ[11] = arrow ? 0.3 : 0.6; CQ[12] = arrow ? 0.22 : 0.8; CQ[13] = arrow ? 0.14 : 1.0;
      CQ[14] = 0.9; CQ[15] = arrow ? 0 : 0.3; CQ[16] = 2;
      capQ(Cb);
      break;
    }
    case PJ_VINE: break;   // drawn as its trail along the floor
    case PJ_BELL: {
      // a brass hand bell swinging on a waxed line from the thrower's hand
      const sw = Math.sin(spin * 0.7) * 0.7, ux = Math.sin(sw), uy = Math.cos(sw);
      const cr = spec.accent ? 0.62 : r * 0.42, cg = spec.accent ? 0.42 : g * 0.42, cb = spec.accent ? 0.14 : b * 0.42;
      const tx = x + ux * 0.1 * sz, ty = y + uy * 0.1 * sz;
      CQ[0] = tx; CQ[1] = ty; CQ[2] = z; CQ[3] = 0.045 * sz; CQ[4] = x - ux * 0.09 * sz; CQ[5] = y - uy * 0.09 * sz; CQ[6] = z; CQ[7] = 0.1 * sz;
      CQ[8] = 0; CQ[9] = 0; CQ[10] = 1; CQ[11] = cr; CQ[12] = cg; CQ[13] = cb; CQ[14] = 0.92; CQ[15] = 0; CQ[16] = 2;
      capQ(Cb);
      // the wooden handle
      const hx2 = tx + ux * 0.11 * sz, hy2 = ty + uy * 0.11 * sz;
      CQ[0] = tx; CQ[1] = ty; CQ[3] = 0.017 * sz; CQ[4] = hx2; CQ[5] = hy2; CQ[7] = 0.02 * sz;
      CQ[11] = 0.3; CQ[12] = 0.18; CQ[13] = 0.08; CQ[14] = 0.3; CQ[16] = 0;
      capQ(Cb);
      // the line back to the hand, sagging a little
      if (K.anims && K.anims[owner]) {
        jp(K, owner, F_HAND, 0);
        const ax = V3[0], ay = V3[1], az = V3[2];
        const dx = hx2 - ax, dy = hy2 - ay, sag = Math.sqrt(dx * dx + dy * dy) * 0.08;
        for (let j = 0; j < 7; j++) {
          const u = j / 6, o = j * 6;
          PL[o] = ax + dx * u; PL[o + 1] = ay + dy * u - Math.sin(u * 3.14159) * sag; PL[o + 2] = az + (z - az) * u;
          PL[o + 3] = 0.008; PL[o + 4] = 1; PL[o + 5] = u * 4;
        }
        BR[0] = 0.55; BR[1] = 0.36; BR[2] = 0.11; BR[3] = 1; BR[4] = ST_ROPE; BR[5] = owner;
        strip(K.alpha, 7);
      }
      // it rings: a faint ring of sound now and then
      if ((rnd(K) & 7) === 0) {
        SQ.set(SQ_DEFAULT);
        SQ[0] = x - ux * 0.06; SQ[1] = y - uy * 0.06; SQ[2] = z + 0.03; SQ[6] = 0.08 * sz; SQ[7] = 2.2;
        SQ[8] = 1.4; SQ[9] = 1.0; SQ[10] = 0.4; SQ[11] = 0.5; SQ[12] = 0.22; SQ[13] = SH_RING;
        spawnQ(ctx.fx.add);
      }
      break;
    }
    case PJ_LOG: {
      // a caber log tossed end over end
      const c = Math.cos(spin), sn = Math.sin(spin), L = 0.55 * sz, rr = 0.085 * sz;
      CQ[0] = x - c * L; CQ[1] = y - sn * L; CQ[2] = z; CQ[3] = rr; CQ[4] = x + c * L; CQ[5] = y + sn * L; CQ[6] = z; CQ[7] = rr * 0.85;
      CQ[8] = 0; CQ[9] = 0; CQ[10] = 1;
      CQ[11] = spec.accent ? 0.3 : r * 0.5; CQ[12] = spec.accent ? 0.19 : g * 0.5; CQ[13] = spec.accent ? 0.1 : b * 0.5;
      CQ[14] = 0.15; CQ[15] = 0; CQ[16] = 0;
      capQ(Cb);
      // pale end grain at each end
      for (let e = -1; e <= 1; e += 2) {
        BQ[0] = x + c * L * e * 1.02; BQ[1] = y + sn * L * e * 1.02; BQ[2] = z; BQ[3] = 0.01;
        BQ[4] = 0; BQ[5] = 0; BQ[6] = 1; BQ[7] = -sn; BQ[8] = c; BQ[9] = 0; BQ[10] = c; BQ[11] = sn; BQ[12] = 0;
        BQ[13] = rr * 0.8; BQ[14] = rr * 0.8; BQ[15] = 0.012; BQ[16] = 0; BQ[17] = 0; BQ[18] = 0.62; BQ[19] = 0.48; BQ[20] = 0.3; BQ[21] = 0.15;
        blobQ(Bb);
      }
      break;
    }
    case PJ_STONE: {
      // a field stone tumbling
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0.07 * sz;
      const c = Math.cos(spin), sn = Math.sin(spin), c2 = Math.cos(spin * 0.7), s2 = Math.sin(spin * 0.7);
      BQ[4] = c; BQ[5] = sn * c2; BQ[6] = sn * s2; BQ[7] = -sn; BQ[8] = c * c2; BQ[9] = c * s2; BQ[10] = 0; BQ[11] = -s2; BQ[12] = c2;
      BQ[13] = 0.16 * sz; BQ[14] = 0.13 * sz; BQ[15] = 0.12 * sz; BQ[16] = 3; BQ[17] = 0;
      BQ[18] = spec.accent ? 0.42 : r * 0.5; BQ[19] = spec.accent ? 0.41 : g * 0.5; BQ[20] = spec.accent ? 0.38 : b * 0.5; BQ[21] = 0.15;
      blobQ(Bb);
      break;
    }
    case PJ_SNARE: {
      // a glob of resin in the air; a sticky puddle once it lies on the floor
      const cr = spec.accent ? 0.5 : r * 0.45, cg = spec.accent ? 0.3 : g * 0.45, cb = spec.accent ? 0.05 : b * 0.45;
      if (y - K.floorY < 0.15) {
        const fy = K.floorY + 0.013;
        G[0] = x - 0.32 * sz; G[1] = fy; G[2] = z - 0.05; G[3] = 0.26 * sz; G[4] = x + 0.32 * sz; G[5] = fy; G[6] = z - 0.05; G[7] = 0.26 * sz;
        G[8] = cr * 1.6; G[9] = cg * 1.6; G[10] = cb * 1.6; G[11] = 1; G[12] = ST_RESIN; G[13] = owner * 3 + 1; G[14] = 0; G[15] = 1;
        seg(K.alpha);
      } else {
        BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0.06 * sz; TMP[15] = spin; axesZ();
        BQ[13] = 0.07 * sz; BQ[14] = 0.06 * sz; BQ[15] = 0.06 * sz; BQ[16] = 0; BQ[17] = 0.15; BQ[18] = cr; BQ[19] = cg; BQ[20] = cb; BQ[21] = 0.95;
        blobQ(Bb);
      }
      break;
    }
    case PJ_FLARE: {
      // a hand flare hanging in the air: hot red core, a halo that floods the area, sparks dripping
      const fl = 0.85 + 0.15 * Math.sin(K.t * 47 + spin * 3) + 0.08 * RS[rnd(K) & 1023];
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0; TMP[15] = 0; axesZ();
      BQ[13] = 0.05 * sz; BQ[14] = 0.05 * sz; BQ[15] = 0.05 * sz; BQ[16] = 4; BQ[17] = 1; BQ[18] = 3; BQ[19] = 0.9; BQ[20] = 0.5; BQ[21] = 0.5;
      blobQ(Bb);
      SQ.set(SQ_DEFAULT);
      SQ[0] = x; SQ[1] = y; SQ[2] = z + 0.05; SQ[6] = 0.9 * fl * sz; SQ[8] = 2.4; SQ[9] = 0.5; SQ[10] = 0.25; SQ[11] = 0.45; SQ[12] = 0.035; SQ[13] = SH_GLOW;
      spawnQ(ctx.fx.add);
      SQ[6] = 0.22 * fl * sz; SQ[8] = 3; SQ[9] = 2.2; SQ[10] = 1.6; SQ[11] = 0.9;
      spawnQ(ctx.fx.add);
      const n = rnd(K) * 3;
      SQ.set(SQ_DEFAULT);
      SQ[0] = x; SQ[1] = y; SQ[2] = z; SQ[3] = RS[n & 1023] * 0.8; SQ[4] = -0.5 - RT[(n + 1) & 1023]; SQ[5] = RS[(n + 2) & 1023] * 0.4;
      SQ[6] = 0.016; SQ[8] = 3; SQ[9] = 1.2; SQ[10] = 0.4; SQ[12] = 0.35; SQ[13] = SH_SPARK; SQ[14] = 0.02; SQ[15] = 5;
      spawnQ(ctx.fx.add);
      break;
    }
    case PJ_CALTROPS: {
      // a scatter of four-point spikes skittering along the floor
      const fy = K.floorY + 0.03;
      for (let q = 0; q < 4; q++) {
        const ox = x + (q - 1.5) * 0.13 + RS[(q * 31 + owner) & 1023] * 0.05, oz = z - 0.1 + RS[(q * 17 + 3) & 1023] * 0.12;
        const a0 = spin * 0.5 + q * 1.7;
        for (let p = 0; p < 2; p++) {
          const aa = a0 + p * 1.5708, c = Math.cos(aa) * 0.05, sn = Math.sin(aa) * 0.05;
          CQ[0] = ox - c; CQ[1] = fy + (p ? 0.035 : 0); CQ[2] = oz - sn; CQ[3] = 0.008; CQ[4] = ox + c; CQ[5] = fy + (p ? -0.005 : 0.035); CQ[6] = oz + sn; CQ[7] = 0.004;
          CQ[8] = 0; CQ[9] = 1; CQ[10] = 0; CQ[11] = 0.36; CQ[12] = 0.36; CQ[13] = 0.38; CQ[14] = 0.85; CQ[15] = 0; CQ[16] = 2;
          capQ(Cb);
        }
      }
      break;
    }
    case PJ_CANISTER: {
      // a tumbling gas canister hissing a grey trail
      const c = Math.cos(spin), s = Math.sin(spin);
      CQ[0] = x - c * 0.09 * sz; CQ[1] = y - s * 0.09 * sz; CQ[2] = z; CQ[3] = 0.045 * sz; CQ[4] = x + c * 0.09 * sz; CQ[5] = y + s * 0.09 * sz; CQ[6] = z; CQ[7] = 0.045 * sz;
      CQ[8] = 0; CQ[9] = 0; CQ[10] = 1; CQ[11] = 0.22; CQ[12] = 0.25; CQ[13] = 0.2; CQ[14] = 0.6; CQ[15] = 0; CQ[16] = 2;
      capQ(Cb);
      const n = rnd(K) * 3;
      SQ.set(SQ_DEFAULT);
      SQ[0] = x - c * 0.1; SQ[1] = y - s * 0.1; SQ[2] = z; SQ[3] = RS[n & 1023] * 0.5 - hx * 0.3; SQ[4] = 0.3 + RT[(n + 1) & 1023] * 0.4;
      SQ[6] = 0.08; SQ[7] = 0.5; SQ[8] = 0.55; SQ[9] = 0.58; SQ[10] = 0.55; SQ[11] = 0.4; SQ[12] = 1.2; SQ[13] = SH_SMOKE; SQ[16] = 1.2;
      SQ[17] = RT[(n + 2) & 1023] * 6; SQ[20] = 1.3;
      spawnQ(ctx.fx.alpha);
      break;
    }
    case PJ_CORDON: {
      // the grab's cordon: a snap of striped tape across the reach
      const n = 7;
      for (let j = 0; j < n; j++) {
        const u = j / (n - 1), o = j * 6;
        PL[o] = x - 0.6 + u * 1.2; PL[o + 1] = y + Math.sin(u * 3.14159) * 0.06 + Math.sin(K.t * 30 + u * 9) * 0.02; PL[o + 2] = z + 0.05;
        PL[o + 3] = 0.035; PL[o + 4] = 1; PL[o + 5] = u * 6;
      }
      BR[0] = 1.0; BR[1] = 0.8; BR[2] = 0.08; BR[3] = 1; BR[4] = ST_CHAIN; BR[5] = 7;
      strip(K.alpha, n);
      break;
    }
    case PJ_STICK: {
      // an escrima stick whirling end over end
      const c = Math.cos(spin), s = Math.sin(spin);
      CQ[0] = x - c * 0.3 * sz; CQ[1] = y - s * 0.3 * sz; CQ[2] = z; CQ[3] = 0.017 * sz; CQ[4] = x + c * 0.3 * sz; CQ[5] = y + s * 0.3 * sz; CQ[6] = z; CQ[7] = 0.017 * sz;
      CQ[8] = 0; CQ[9] = 0; CQ[10] = 1; CQ[11] = 0.3; CQ[12] = 0.19; CQ[13] = 0.1; CQ[14] = 0.35; CQ[15] = 0; CQ[16] = 0;
      capQ(Cb);
      // the whirl disc
      G[0] = x - 0.3 * sz; G[1] = y; G[2] = z - 0.01; G[3] = 0.3 * sz; G[4] = x + 0.3 * sz; G[5] = y; G[6] = z - 0.01; G[7] = 0.3 * sz;
      G[8] = r * 0.25; G[9] = g * 0.25; G[10] = b * 0.25; G[11] = 0.35; G[12] = ST_PORTAL; G[13] = spin; G[14] = 0; G[15] = 1;
      seg(K.add);
      break;
    }
    case PJ_RAIL: {
      // a length of steel rail flung edge-on, a magnetic sheen along it
      const len = 0.42 * sz, wob = Math.sin(spin * 0.4) * 0.12;
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0.01; TMP[15] = wob; axesZ();
      BQ[13] = len; BQ[14] = 0.035 * sz; BQ[15] = 0.05 * sz; BQ[16] = 2; BQ[17] = 0; BQ[18] = 0.36; BQ[19] = 0.37; BQ[20] = 0.4; BQ[21] = 0.9;
      blobQ(Bb);
      BQ[1] = y + 0.045 * sz; BQ[14] = 0.012 * sz; BQ[15] = 0.07 * sz;
      blobQ(Bb);
      G[0] = x - len; G[1] = y + 0.02; G[2] = z + 0.06; G[3] = 0.05; G[4] = x + len; G[5] = y + 0.02; G[6] = z + 0.06; G[7] = 0.05;
      G[8] = r * 0.35; G[9] = g * 0.35; G[10] = b * 0.35; G[11] = 0.6; G[12] = ST_FIELD; G[13] = spin; G[14] = 0; G[15] = 1;
      seg(K.add);
      break;
    }
    case PJ_VOID: {
      // a pool of dark on the floor, wisps leaking up out of it
      const grow = EAGE[0] < 0.25 ? EAGE[0] / 0.25 : 1;
      const rr = 0.55 * sz * grow, fy = K.floorY + 0.006;
      G[0] = x - rr; G[1] = fy; G[2] = z - 0.12; G[3] = rr * 0.55; G[4] = x + rr; G[5] = fy; G[6] = z - 0.12; G[7] = rr * 0.55;
      G[8] = 0.5; G[9] = 0.12; G[10] = 0.9; G[11] = 1; G[12] = ST_VOID; G[13] = owner * 3.1; G[14] = 0; G[15] = 1;
      seg(K.alpha);
      const n = rnd(K) * 3;
      if ((n & 3) === 0) {
        SQ.set(SQ_DEFAULT);
        SQ[0] = x + RS[n & 1023] * rr * 0.8; SQ[1] = fy + 0.02; SQ[2] = z - 0.12 + RS[(n + 1) & 1023] * rr * 0.4; SQ[4] = 0.5 + RT[(n + 2) & 1023] * 0.5;
        SQ[6] = 0.06; SQ[7] = 0.15; SQ[8] = 0.03; SQ[9] = 0.015; SQ[10] = 0.05; SQ[11] = 0.55; SQ[12] = 0.8; SQ[13] = SH_SMOKE; SQ[16] = 1;
        SQ[17] = RT[(n + 3) & 1023] * 6; SQ[20] = 1.3;
        spawnQ(ctx.fx.alpha);
      }
      break;
    }
    case PJ_STREAMERS: {
      // a party popper: a paper cone spitting bright ribbons behind it
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0.01; TMP[15] = spin * 0.2; axesZ();
      BQ[13] = 0.06 * sz; BQ[14] = 0.04 * sz; BQ[15] = 0.04 * sz; BQ[16] = 0; BQ[17] = 0.1; BQ[18] = 0.95; BQ[19] = 0.3; BQ[20] = 0.55; BQ[21] = 0.3;
      blobQ(Bb);
      for (let q = 0; q < 2; q++) {
        const n = rnd(K) * 3, c = ((n >> 2) % 6) * 3;
        SQ.set(SQ_DEFAULT);
        SQ[0] = x; SQ[1] = y; SQ[2] = z; SQ[3] = -hx * (1 + RT[n & 1023]); SQ[4] = RS[(n + 1) & 1023] * 1.5 + 0.5; SQ[5] = RS[(n + 2) & 1023];
        SQ[6] = 0.02; SQ[8] = PARTY[c]; SQ[9] = PARTY[c + 1]; SQ[10] = PARTY[c + 2]; SQ[12] = 0.7; SQ[13] = SH_CHIP; SQ[15] = 3; SQ[16] = 2;
        SQ[17] = RT[(n + 3) & 1023] * 6; SQ[18] = 10; SQ[19] = 0.5; SQ[20] = 3;
        spawnQ(ctx.fx.alpha);
      }
      break;
    }
    case PJ_CLOUD: {
      const n = rnd(K) * 3;
      SQ.set(SQ_DEFAULT);
      SQ[0] = x + RS[n & 1023] * 0.12; SQ[1] = y + RS[(n + 1) & 1023] * 0.12; SQ[2] = z; SQ[3] = RS[(n + 2) & 1023] * 0.4; SQ[4] = 0.2;
      SQ[6] = 0.12 * sz; SQ[7] = 0.35 * sz; SQ[8] = r * 0.35; SQ[9] = g * 0.35; SQ[10] = b * 0.35; SQ[11] = 0.45; SQ[12] = 0.9;
      SQ[13] = SH_SMOKE; SQ[16] = 1.5; SQ[17] = RT[(n + 3) & 1023] * 6; SQ[20] = 1.3;
      spawnQ(ctx.fx.alpha);
      break;
    }
    default: {
      // orb / fire / bolt: a hot core
      const pulse = (1 + 0.15 * Math.sin(K.t * 30 + spin)) * (kind === PJ_BOLT ? 0.6 : 1);
      BQ[0] = x; BQ[1] = y; BQ[2] = z; BQ[3] = 0; TMP[15] = 0; axesZ();
      BQ[13] = 0.16 * pulse * sz; BQ[14] = 0.16 * pulse * sz; BQ[15] = 0.16 * pulse * sz; BQ[16] = 4; BQ[17] = 1;
      BQ[18] = r * 0.6; BQ[19] = g * 0.6; BQ[20] = b * 0.6; BQ[21] = 0.5;
      if (kind === PJ_FIRE) { BQ[18] = 2.4; BQ[19] = 0.9; BQ[20] = 0.2; }
      if (kind === PJ_BOLT) { BQ[18] = 1.4; BQ[19] = 1.7; BQ[20] = 3; }
      blobQ(Bb);
      if (kind === PJ_BOLT) {
        const seed = (((K.t * 24) | 0) * 91 + owner * 7) & 0x3fffffff;
        for (let q = 0; q < 3; q++) {
          const a0 = RT[(seed + q * 11) & 1023] * 6.283;
          TMP[8] = x; TMP[9] = y; TMP[10] = z + 0.05; TMP[11] = x + Math.cos(a0) * 0.32; TMP[12] = y + Math.sin(a0) * 0.32; TMP[13] = z + 0.05; TMP[14] = 0.06;
          boltPoints(4, seed + q * 41);
          TMP[0] = 1.2; TMP[1] = 1.6; TMP[2] = 3.6; TMP[5] = 0.9; TMP[6] = 0.05; TMP[7] = 0.01;
          drawBolt(K.add, 4, seed);
        }
      } else if (kind === PJ_FIRE) {
        const n = rnd(K) * 2;
        SQ.set(SQ_DEFAULT);
        SQ[0] = x + RS[n & 1023] * 0.08; SQ[1] = y + RS[(n + 1) & 1023] * 0.08; SQ[2] = z; SQ[3] = -hx * 0.8; SQ[4] = 0.8 + RT[(n + 2) & 1023];
        SQ[6] = 0.1 * sz; SQ[7] = -0.15; SQ[8] = 3; SQ[9] = 1.1; SQ[10] = 0.25; SQ[11] = 0.9; SQ[12] = 0.3; SQ[13] = SH_GLOW; SQ[15] = -1.5;
        spawnQ(ctx.fx.add);
      }
    }
  }
}

/** Trail of projectile ei from its history, head at TMP[8..10]. */
function drawTrail(K, ei, kind, owner, spec) {
  const n = K.ehN[ei];
  if (n < 2) return;
  const base = ei * EH * 3;
  PL[0] = TMP[8]; PL[1] = TMP[9]; PL[2] = TMP[10]; PL[3] = 0; PL[4] = 1; PL[5] = 0;
  let m = 1;
  for (let j = 0; j < n; j++) {
    const h = (K.ehHead[ei] - j + EH) % EH, o = base + h * 3;
    const u = (j + 1) / n;
    const q = m * 6;
    PL[q] = K.eh[o]; PL[q + 1] = K.eh[o + 1]; PL[q + 2] = K.eh[o + 2]; PL[q + 4] = 1 - u; PL[q + 5] = u;
    m++;
  }
  if (kind === PJ_VINE) {
    for (let j = 0; j < m; j++) {
      const bump = Math.sin(PL[j * 6] * 9);
      PL[j * 6 + 1] = K.floorY + 0.03 + (bump > 0 ? bump : 0) * 0.05; PL[j * 6 + 3] = 0.035 * (0.4 + 0.6 * (j / m)); PL[j * 6 + 4] = 1;
    }
    BR[0] = 0.14; BR[1] = 0.36; BR[2] = 0.08; BR[3] = 1; BR[4] = ST_VINE; BR[5] = ei;
    strip(K.alpha, m);
    return;
  }
  if (kind === PJ_FLARE || kind === PJ_CALTROPS || kind === PJ_CORDON || kind === PJ_VOID || kind === PJ_BELL || kind === PJ_SNARE) return;
  if (kind === PJ_STREAMERS) {
    // three ribbons wave out behind the popper
    for (let q = 0; q < 3; q++) {
      for (let j = 0; j < m; j++) { const o = j * 6; PL[o + 1] += Math.sin(j * 1.3 + K.t * 18 + q * 2) * 0.03 * j + (q - 1) * 0.02 * j; PL[o + 3] = 0.012; PL[o + 4] = 1 - j / m; }
      const c = ((ei + q) % 6) * 3;
      BR[0] = PARTY[c]; BR[1] = PARTY[c + 1]; BR[2] = PARTY[c + 2]; BR[3] = 1; BR[4] = ST_ROPE; BR[5] = q;
      strip(K.alpha, m);
    }
    return;
  }
  projColor(K, spec, owner);
  const w = kind === PJ_SHIELD ? 0.14 : kind === PJ_HAMMER ? 0.12 : kind === PJ_ARROW || kind === PJ_CARD ? 0.025 :
    kind === PJ_STICK || kind === PJ_RAIL ? 0.1 : kind === PJ_CANISTER ? 0.04 : kind === PJ_LOG ? 0.14 : 0.09;
  for (let j = 0; j < m; j++) PL[j * 6 + 3] = w * spec.size * (1 - (j / m) * 0.7);
  const hot = kind === PJ_HAMMER;
  BR[0] = hot ? 1.0 : TMP[0] * 0.7; BR[1] = hot ? 1.4 : TMP[1] * 0.7; BR[2] = hot ? 3.0 : TMP[2] * 0.7; BR[3] = kind === PJ_CLOUD ? 0.2 : kind === PJ_LOG || kind === PJ_STONE ? 0.16 : 0.55;
  BR[4] = ST_TRAIL; BR[5] = ei;
  strip(K.add, m);
}

function upProjectiles(K, ctx) {
  const ents = ctx.vn.ents;
  if (!ents) return;
  const ne = ents.length < MAXE ? ents.length : MAXE;
  for (let ei = 0; ei < ne; ei++) {
    const e = ents[ei];
    // kind 4 = a companion (Burr): not a shot. upCompanion follows it (position, hp, down, riding).
    if (e && e.active && e.kind === 4) {
      const co = e.owner === 1 ? 1 : 0;
      K.compEnt[co] = ei + 1; K.eWas[ei] = 0;
      continue;
    }
    const on = !!(e && e.active);
    if (on) {
      const own = e.owner === 1 ? 1 : 0;
      const spec = (e.move && (K.proj[own].get(e.move) || K.proj[own + 2].get(e.move))) || K.defaultProj;
      const x = ctx.ox + e.x, y = ctx.oy + e.y, z = ctx.oz + 0.12;
      const o4 = ei * 4;
      const jump = x - K.eLast[o4];
      if (!K.eWas[ei] || K.eSpec[ei] !== spec || jump * jump > 4) { K.ehN[ei] = 0; K.eSpin[ei] = 0; K.eAge[ei] = 0; }
      K.eAge[ei] += ctx.dt; EAGE[0] = K.eAge[ei];
      if (ctx.advanced || K.ehN[ei] === 0) {
        const h = (K.ehHead[ei] + 1) % EH, o = ei * EH * 3 + h * 3;
        K.eh[o] = x; K.eh[o + 1] = y; K.eh[o + 2] = z; K.ehHead[ei] = h;
        if (K.ehN[ei] < EH) K.ehN[ei]++;
      }
      const hx = (e.vx || 0) >= 0 ? 1 : -1;
      K.eSpin[ei] += ctx.dt * (spec.kind === PJ_HAMMER ? 16 : spec.kind === PJ_SHIELD ? 20 : spec.kind === PJ_STICK ? 24 : spec.kind === PJ_LOG ? 8 : 9) * -hx;
      const FC = K.fighter[own] && K.fighter[own].companion;
      if (FC && spec.origin !== '' && spec.origin === FC.origin) {
        // the companion himself flies this path (upCompanion draws him here)
        K.compRide[own] = 1; K.compRide3[own * 3] = x; K.compRide3[own * 3 + 1] = y; K.compRide3[own * 3 + 2] = z; K.compDir[own] = hx;
      } else {
        TMP[8] = x; TMP[9] = y; TMP[10] = z; TMP[11] = hx; TMP[12] = K.eSpin[ei];
        drawProj(K, spec.kind, own, spec, ctx);
        TMP[8] = x; TMP[9] = y; TMP[10] = z;
        drawTrail(K, ei, spec.kind, own, spec);
      }
      K.eLast[o4] = x; K.eLast[o4 + 1] = y; K.eLast[o4 + 2] = z; K.eLast[o4 + 3] = hx;
      K.eSpec[ei] = spec; K.eOwner[ei] = own;
      // the sim marks a fake on the entity (its move is already the looked-like one); the data flag also counts
      K.eFake[ei] = e.fake || spec.fake ? 1 : 0;
    } else if (K.eWas[ei]) {
      // gone: a recalled weapon flies back to the thrower's hand
      const spec = K.eSpec[ei];
      if (spec && K.eFake[ei] && K.anims) {
        // the dud: a tiny flag pops out where it ends
        const s = freeSlot(K);
        const a = s * SI, b = s * SF, o4 = ei * 4;
        for (let k = 0; k < SF; k++) K.sf[b + k] = 0;
        K.si[a + I_KIND] = K_FLAG; K.si[a + I_OWNER] = K.eOwner[ei]; K.si[a + I_LIVE] = 1; K.si[a + I_V] = 0; K.si[a + I_SEED] = ei; K.si[a + I_FLAG] = 0;
        K.sf[b + F_END] = 0.9; K.sf[b + F_FADE] = 0.15; K.sf[b + F_FADEAT] = -1;
        K.sf[b + F_OX] = K.eLast[o4]; K.sf[b + F_OY] = K.eLast[o4 + 1]; K.sf[b + F_OZ] = K.eLast[o4 + 2]; K.sf[b + F_DIR] = K.eLast[o4 + 3];
        K.smove[s] = ''; K.sspec[s] = spec;
      } else if (spec && spec.recall && K.anims && !(K.fighter[K.eOwner[ei]] && K.fighter[K.eOwner[ei]].prop && K.fighter[K.eOwner[ei]].prop.replacesRecall)) {
        // (a fighter whose trait flies the weapon home draws it from the trait vars instead: upProp)
        const s = freeSlot(K);
        const a = s * SI, b = s * SF, o4 = ei * 4;
        for (let k = 0; k < SF; k++) K.sf[b + k] = 0;
        K.si[a + I_KIND] = K_RECALL; K.si[a + I_OWNER] = K.eOwner[ei]; K.si[a + I_LIVE] = 1; K.si[a + I_V] = 0; K.si[a + I_SEED] = ei; K.si[a + I_FLAG] = 0;
        K.sf[b + F_END] = 0.34; K.sf[b + F_FADE] = 0.05; K.sf[b + F_FADEAT] = -1;
        K.sf[b + F_OX] = K.eLast[o4]; K.sf[b + F_OY] = K.eLast[o4 + 1]; K.sf[b + F_OZ] = K.eLast[o4 + 2]; K.sf[b + F_DIR] = K.eLast[o4 + 3];
        K.sf[b + F_P0] = K.eSpin[ei];
        K.smove[s] = ''; K.sspec[s] = spec;
      }
      K.ehN[ei] = 0;
    }
    K.eWas[ei] = on ? 1 : 0;
  }
}

function upRecall(K, s, ctx) {
  const sf = K.sf, b = s * SF, a = s * SI, own = K.si[a + I_OWNER];
  const spec = K.sspec[s];
  if (!spec || spec.kind === undefined) { K.si[a + I_LIVE] = 0; return; }
  const age = sf[b + F_AGE];
  const u = age / 0.32 < 1 ? age / 0.32 : 1;
  const e = u * u * (3 - 2 * u);
  jp(K, own, F_HAND, 0);
  const x = sf[b + F_OX] + (V3[0] - sf[b + F_OX]) * e;
  const y = sf[b + F_OY] + (V3[1] - sf[b + F_OY]) * e + Math.sin(u * 3.14159) * 0.35;
  const z = sf[b + F_OZ] + (V3[2] + 0.05 - sf[b + F_OZ]) * e;
  const hx = V3[0] >= sf[b + F_OX] ? 1 : -1;
  sf[b + F_P0] += ctx.dt * 18 * hx;
  if (u < 1) {
    TMP[8] = x; TMP[9] = y; TMP[10] = z; TMP[11] = hx; TMP[12] = sf[b + F_P0];
    drawProj(K, spec.kind, own, spec, ctx);
    // streak behind it
    projColor(K, spec, own);
    G[0] = x; G[1] = y; G[2] = z; G[3] = 0.1 * spec.size; G[4] = x - hx * 0.7; G[5] = y; G[6] = z; G[7] = 0.02;
    G[8] = TMP[0]; G[9] = TMP[1]; G[10] = TMP[2]; G[11] = 0.6; G[12] = ST_TRAIL; G[13] = s; G[14] = 0; G[15] = 1;
    seg(K.add);
  } else {
    // caught: flash at the hand
    projColor(K, spec, own);
    SQ.set(SQ_DEFAULT);
    SQ[0] = V3[0]; SQ[1] = V3[1]; SQ[2] = V3[2] + 0.08; SQ[6] = 0.1; SQ[7] = 3; SQ[8] = TMP[0] * 1.5; SQ[9] = TMP[1] * 1.5; SQ[10] = TMP[2] * 1.5;
    SQ[12] = 0.16; SQ[13] = SH_RING;
    spawnQ(ctx.fx.add);
    SQ[6] = 0.25; SQ[7] = 0.5; SQ[12] = 0.1; SQ[13] = SH_GLOW;
    spawnQ(ctx.fx.add);
    K.si[a + I_LIVE] = 0;
  }
}

// ------------------------------------------------------------------------------------------- showcase data

/**
 * Synthetic moves that show every effect (dev page ?plan=fx, tests). Each is a plain move with an fx field,
 * so the showcase runs through exactly the data path a real fighter uses.
 */
export function showcaseMoves() {
  const hit = (x, y, w, h) => ({ at: 1, len: 1, box: [[x, y, w, h]], damage: 500, strength: 2, hitstun: 18, blockstun: 12, guard: 'mid' });
  const mv = (id, anim, fx, s, a, r, box, extra) => Object.assign({ id, name: id, kind: 'special', input: '236P', from: ['stand'], startup: s, active: a, recovery: r, anim, hits: [hit(box[0], box[1], box[2], box[3])] }, fx ? { fx } : {}, extra || {});
  return [
    mv('fx:heatBeam', 'palmHigh', 'heatBeam', 10, 34, 14, [40, 140, 380, 20]),
    mv('fx:energyBeam', 'palmHigh', 'energyBeam', 14, 30, 16, [40, 110, 400, 30]),
    mv('fx:lightningArc', 'palmHigh', 'lightningArc', 10, 30, 14, [40, 100, 200, 40]),
    mv('fx:lightningStrike', 'uppercut', 'lightningStrike', 12, 16, 16, [120, 0, 80, 200]),
    mv('fx:grappleLine', 'uppercut', 'grappleLine', 8, 34, 14, [30, 120, 60, 40]),
    mv('fx:stickyLine', 'straightLong', 'stickyLine', 8, 24, 14, [30, 110, 250, 30]),
    mv('fx:chainLine', 'straightLong', 'chainLine', 9, 26, 16, [30, 110, 250, 30]),
    mv('fx:clawSlash', 'hook', ['clawSlash'], 6, 6, 14, [30, 100, 70, 50]),
    mv('fx:portal', 'palmHigh', 'portal', 10, 30, 14, [40, 100, 60, 40]),
    mv('fx:magnetField', 'palmHigh', { name: 'magnetField', len: 50 }, 10, 40, 14, [40, 100, 60, 40]),
    mv('fx:vines', 'stomp', 'vines', 10, 30, 16, [60, 0, 200, 60]),
    mv('fx:vineWhip', 'swingWide', 'vineWhip', 8, 16, 14, [40, 90, 220, 30]),
    mv('fx:smoke', 'stomp', 'smoke', 6, 10, 20, [30, 0, 40, 40]),
    mv('fx:gas', 'palmHigh', { name: 'gas', to: 'target' }, 8, 14, 18, [30, 0, 40, 40]),
    mv('fx:iceFloor', 'stomp', 'iceFloor', 8, 14, 16, [40, 0, 260, 20]),
    mv('fx:frostBreath', 'palmHigh', 'frostBreath', 8, 30, 14, [40, 120, 200, 40]),
    mv('fx:afterimage', 'shoulderCharge', 'afterimage', 6, 18, 14, [30, 90, 60, 40]),
    mv('fx:hover', 'airPunch', 'hover', 4, 40, 10, [30, 90, 60, 40]),
    mv('fx:shield', 'straightLong', null, 12, 2, 18, [40, 110, 60, 40], { projectile: { speed: 14, life: 60, fx: { name: 'shield', recall: true } } }),
    mv('fx:hammer', 'straightLong', null, 12, 2, 18, [40, 110, 60, 40], { projectile: { speed: 14, life: 60, fx: 'hammer' } }),
    mv('fx:metal', 'palmHigh', 'magnetField', 12, 2, 18, [40, 110, 60, 40], { projectile: { speed: 14, life: 60, fx: 'metal' } }),
    mv('fx:bolt', 'palmHigh', null, 12, 2, 18, [40, 110, 60, 40], { projectile: { speed: 14, life: 60, fx: 'bolt' } }),
    mv('fx:vineWave', 'stomp', null, 12, 2, 18, [40, 0, 60, 40], { projectile: { speed: 10, life: 60, fx: 'vine' } }),
    // the recast kits' own looks (docs/RECAST.md, tagged by combat)
    mv('fx:pillar', 'uppercut', { name: 'energyBeam', from: 'feet', to: 'ceiling', color: '#ffd21a' }, 6, 20, 16, [30, 0, 60, 220]),
    mv('fx:rayFan', 'palmHigh', 'rayFan', 10, 14, 14, [40, 100, 300, 40]),
    mv('fx:tether', 'palmHigh', 'tether', 10, 30, 14, [40, 100, 260, 40]),
    mv('fx:spinRing', 'swingWide', 'spinRing', 4, 24, 12, [-60, 40, 120, 100]),
    mv('fx:spike', 'stomp', 'spike', 8, 6, 16, [40, 0, 60, 40]),
    mv('fx:bulb', 'stomp', 'bulb', 10, 6, 16, [40, 0, 60, 40]),
    mv('fx:sporeBed', 'stomp', 'sporeBed', 10, 6, 16, [40, 0, 60, 40]),
    mv('fx:confetti', 'palmHigh', 'confetti', 8, 6, 16, [40, 80, 60, 40]),
    mv('fx:streamers', 'palmHigh', 'streamers', 8, 6, 16, [40, 100, 180, 40]),
    mv('fx:echo', 'straightLong', { name: 'afterimage', color: '#141018' }, 6, 10, 14, [30, 110, 70, 30]),
    mv('fx:flare', 'palmHigh', null, 10, 2, 16, [40, 110, 60, 40], { projectile: { speed: 0, life: 40, fx: 'flare' } }),
    mv('fx:caltrops', 'stomp', null, 10, 2, 16, [40, 0, 60, 40], { projectile: { speed: 5, life: 60, ground: true, fx: 'caltrops' } }),
    mv('fx:canister', 'palmHigh', null, 10, 2, 16, [40, 110, 60, 40], { projectile: { speed: 3, life: 70, fx: 'canister' } }),
    mv('fx:stick', 'straightLong', null, 10, 2, 16, [40, 110, 60, 40], { projectile: { speed: 8, life: 60, fx: 'stick' } }),
    mv('fx:rail', 'palmHigh', null, 10, 2, 16, [40, 110, 60, 40], { projectile: { speed: 10, life: 60, fx: 'rail' } }),
    mv('fx:voidPool', 'stomp', null, 10, 2, 16, [40, 0, 60, 40], { projectile: { speed: 0, life: 90, ground: true, fx: 'voidPool' } }),
    mv('fx:popper', 'palmHigh', null, 10, 2, 16, [40, 110, 60, 40], { projectile: { speed: 7, life: 60, fx: 'streamers' } }),
    mv('fx:dud', 'palmHigh', null, 10, 2, 16, [40, 110, 60, 40], { projectile: { speed: 7, life: 40, fake: true, looksLike: 'fx:popper' } }),
    mv('fx:door', 'palmHigh', 'door', 10, 30, 14, [40, 100, 60, 40]),
    mv('fx:bell', 'straightLong', null, 10, 2, 16, [40, 110, 60, 40], { projectile: { speed: 6, life: 50, fx: { name: 'bell', color: '#e0b04a' } } }),
    mv('fx:log', 'straightLong', null, 12, 2, 18, [40, 110, 60, 40], { projectile: { speed: 9, life: 60, fx: { name: 'log', color: '#7a5636' } } }),
    mv('fx:stone', 'straightLong', null, 12, 2, 18, [40, 110, 60, 40], { projectile: { speed: 11, life: 60, fx: 'stone' } }),
    mv('fx:snare', 'stomp', null, 10, 2, 16, [40, 0, 60, 40], { projectile: { speed: 0, life: 80, ground: true, fx: { name: 'snare', color: '#6a4a20' } } }),
  ];
}
export const SHOWCASE_PLAN = [
  'idle:30', 'fx:heatBeam:hit', 'fx:clawSlash:hit', 'fx:lightningArc:hit', 'fx:grappleLine:hit', 'fx:shield:proj', 'fx:portal:hit',
  'fx:magnetField:hit', 'fx:vines:hit', 'fx:smoke:hit', 'fx:iceFloor:hit', 'fx:energyBeam:hit', 'fx:hammer:proj', 'fx:afterimage:hit',
  'dashF', 'fx:chainLine:hit', 'fx:gas:hit', 'fx:frostBreath:hit', 'fx:lightningStrike:hit', 'fx:vineWhip:hit', 'fx:stickyLine:hit',
  'fx:bolt:proj', 'fx:metal:proj', 'fx:vineWave:proj', 'jump:1',
  'fx:pillar:hit', 'fx:rayFan:hit', 'fx:tether:hit', 'fx:spinRing:hit', 'fx:spike:hit', 'fx:bulb:hit', 'fx:sporeBed:hit', 'fx:confetti:hit',
  'fx:streamers:hit', 'fx:echo:hit', 'fx:flare:proj', 'fx:caltrops:proj', 'fx:canister:proj', 'fx:stick:proj', 'fx:rail:proj',
  'fx:voidPool:proj', 'fx:popper:proj', 'fx:dud:proj', 'fx:door:hit', 'fx:bell:proj', 'fx:log:proj', 'fx:stone:proj', 'fx:snare:proj',
  'idle:30',
];
