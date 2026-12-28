// League of Justice: what an experienced player knows about a fighter (owner: ai).
// buildKnowledge(json, rules) reads one fighter JSON (contract section 4) once, outside the round,
// and returns flat typed tables the CPU reads in think() without allocating.
// Accepts the raw JSON or a compiled fighter that keeps it as `.json` (src/data/load.js does).
// Distances here are centimetres, times are frames.

export const K_NORMAL = 0, K_COMMAND = 1, K_SPECIAL = 2, K_OATH = 3, K_SUPER = 4, K_THROW = 5,
  K_TRAIT = 6, K_VOW = 7, K_AIR = 8, K_INTERACT = 9;
const KIND_CODE = { normal: 0, command: 1, special: 2, oath: 3, super: 4, throw: 5, trait: 6, vow: 7, air: 8, interact: 9 };

export const GD_HIGH = 0, GD_MID = 1, GD_LOW = 2, GD_OVERHEAD = 3, GD_UNBLOCKABLE = 4, GD_THROW = 5;
const GUARD_CODE = { high: 0, mid: 1, low: 2, overhead: 3, unblockable: 4, throw: 5 };

export const KN_NONE = 0, KN_DOWN = 1, KN_HARD = 2, KN_LAUNCH = 3, KN_WALLSPLAT = 4, KN_BOUNCE = 5, KN_SPIN = 6;
const KNOCK_CODE = { none: 0, down: 1, hard: 2, launch: 3, wallsplat: 4, bounce: 5, spin: 6 };

// from-stance bits
export const FR_STAND = 1, FR_CROUCH = 2, FR_AIR = 4, FR_DASH = 8;
// cancel bits (same meaning as the sim's CF_*)
export const CC_CHAIN = 1, CC_SPECIAL = 2, CC_SUPER = 4, CC_JUMP = 8, CC_TRAIT = 16;
// tags (combat may write them; otherwise inferred)
export const TG_REVERSAL = 1, TG_ANTIAIR = 2, TG_POKE = 4, TG_LAUNCHER = 8, TG_OVERHEAD = 16, TG_LOW = 32,
  TG_PROJECTILE = 64, TG_CMDGRAB = 128, TG_PLUS = 256, TG_SAFE = 512, TG_COMBO = 1024;
const TAG_CODE = { reversal: 1, antiair: 2, poke: 4, launcher: 8, overhead: 16, low: 32, projectile: 64, commandGrab: 128, plus: 256, safe: 512, combo: 1024 };

// motion codes; the direction sequence is in motSeq
export const MO_NONE = 0, MO_SEQ = 1, MO_CHARGE_B = 2, MO_CHARGE_D = 3;

export const MAX_HITS = 6;       // hits stored per move
export const MAX_SEQ = 8;        // motion directions stored per move
export const TRAV_F = 96;        // frames of forward travel stored per move (travAt)

function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }

/** Parse numpad notation such as "j.2H", "236LM", "[4]6M", "4X", "IX" into parts. */
export function parseInput(s) {
  let air = false, charge = 0, i = 0;
  s = String(s || '');
  if (s.startsWith('j.')) { air = true; i = 2; }
  if (s[i] === '[') { charge = +s[i + 1]; i += 3; }
  let digits = '';
  while (i < s.length && s[i] >= '0' && s[i] <= '9') digits += s[i++];
  const buttons = s.slice(i);
  return { air, charge, digits, buttons };
}

const BTN = { L: 1, M: 2, H: 4, T: 8, X: 16, G: 32, I: 64 };

export function buildKnowledge(src, rules) {
  const json = src && src.json && src.json.moves ? src.json : src;
  if (!json || !Array.isArray(json.moves)) throw new Error('buildKnowledge: fighter JSON with moves[] expected');
  const R = rules || {};
  const moves = json.moves;
  const n = moves.length;
  const K = {
    id: json.id || '?', name: json.name || '?', n,
    health: num(json.health, 10000),
    walkF: num(json.walk && json.walk.forward, 4), walkB: num(json.walk && json.walk.back, 3),
    dashF: 0, dashFFrames: 0, dashB: 0, dashBFrames: 0, dashBInv: 0,
    jumpPre: 4, jumpH: 150, jumpFrames: 42, jumpF: 4.5, jumpB: 4, gravity: 0,
    bodyW: 50, bodyH: 180, crouchH: 110, airW: 50, airH: 120, airY: 20,
    ids: new Array(n), index: new Map(),
    kind: new Int8Array(n), from: new Int8Array(n), tags: new Int32Array(n),
    startup: new Int16Array(n), active: new Int16Array(n), recovery: new Int16Array(n), total: new Int16Array(n),
    firstHit: new Int16Array(n), lastActive: new Int16Array(n),
    nHits: new Int8Array(n),
    hitAt: new Int16Array(n * MAX_HITS), hitLen: new Int16Array(n * MAX_HITS), hitGuard: new Int8Array(n * MAX_HITS),
    hitDmg: new Int16Array(n * MAX_HITS), hitStun: new Int16Array(n * MAX_HITS), blockStun: new Int16Array(n * MAX_HITS),
    hitKnock: new Int8Array(n * MAX_HITS), hitPushH: new Int16Array(n * MAX_HITS), hitPushB: new Int16Array(n * MAX_HITS),
    hitStr: new Int8Array(n * MAX_HITS), hitStop: new Int8Array(n * MAX_HITS),
    hitReach: new Int16Array(n * MAX_HITS), hitYLo: new Int16Array(n * MAX_HITS), hitYHi: new Int16Array(n * MAX_HITS),
    hitXLo: new Int16Array(n * MAX_HITS),
    guardMask: new Int8Array(n), damage: new Int32Array(n),
    reach: new Int16Array(n), reachNear: new Int16Array(n), yLo: new Int16Array(n), yHi: new Int16Array(n),
    travel: new Int16Array(n), travAt: new Int16Array(n * TRAV_F), landAt: new Int16Array(n),
    onHit: new Int16Array(n), onBlock: new Int16Array(n), knock: new Int8Array(n),
    cancel: new Int8Array(n), chainStart: new Int16Array(n), chainCount: new Int8Array(n), chainList: null,
    invFrom: new Int16Array(n), invTo: new Int16Array(n), invType: new Int8Array(n),
    armorFrom: new Int16Array(n), armorTo: new Int16Array(n), armorHits: new Int8Array(n),
    cost: new Int16Array(n),
    proj: new Int8Array(n), projSpeed: new Float32Array(n), projSpeed100: new Int16Array(n), projSpawn: new Int16Array(n), projLife: new Int16Array(n),
    projX: new Int16Array(n), projYLo: new Int16Array(n), projYHi: new Int16Array(n),
    throwEscape: new Int8Array(n), throwRange: new Int16Array(n),
    motion: new Int8Array(n), dir: new Int8Array(n), buttons: new Int16Array(n), air: new Int8Array(n),
    seqLen: new Int8Array(n), seq: new Int8Array(n * MAX_SEQ), chargeDir: new Int8Array(n),
    airborneMove: new Int8Array(n), chainOnly: new Int8Array(n), dashOnly: new Int8Array(n),
    closeWithin: new Int16Array(n), farFrom: new Int16Array(n), landing: new Int16Array(n),
    // picked lists (indices), filled below
    fastest: -1, fastestCrouch: -1, throwF: -1, throwB: -1, vow: -1,
    pokes: null, antiAirs: null, reversals: null, lows: null, overheads: null, projectiles: null,
    supers: null, specials: null, jumpIns: null, launchers: null, airNormals: null,
    maxPokeReach: 100, maxReach: 100,
  };

  // ---- body and movement ----
  const d = json.dash || {};
  if (Array.isArray(d.forward)) { K.dashFFrames = num(d.forward[0], 18); K.dashF = num(d.forward[1], 100); }
  if (Array.isArray(d.back)) { K.dashBFrames = num(d.back[0], 22); K.dashB = num(d.back[1], 90); K.dashBInv = num(d.back[2], 0); }
  const j = json.jump || {};
  K.jumpPre = num(j.prejump, 4); K.jumpH = num(j.height, 150); K.jumpFrames = num(j.frames, 42);
  K.jumpF = num(j.forward, 4.5); K.jumpB = num(j.back, 4);
  K.gravity = 8 * K.jumpH / (K.jumpFrames * K.jumpFrames);
  K.grav100 = Math.round(K.gravity * 100);
  K.jumpDist = Math.round(K.jumpF * (K.jumpFrames + K.jumpPre));
  K.walkF100 = Math.round(K.walkF * 100); K.walkB100 = Math.round(K.walkB * 100);
  const hurt = json.hurt || {};
  const ext = (list, out) => {
    if (!Array.isArray(list) || !list.length) return false;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const b of list) { if (!Array.isArray(b)) continue; x0 = Math.min(x0, b[0]); x1 = Math.max(x1, b[0] + b[2]); y0 = Math.min(y0, b[1]); y1 = Math.max(y1, b[1] + b[3]); }
    if (x1 < x0) return false;
    out[0] = x0; out[1] = x1; out[2] = y0; out[3] = y1; return true;
  };
  const e4 = [0, 0, 0, 0];
  if (ext(hurt.stand, e4)) { K.bodyW = Math.max(20, e4[1] - e4[0]); K.bodyH = e4[3]; K.bodyFront = e4[1]; }
  if (ext(hurt.crouch, e4)) K.crouchH = e4[3];
  if (ext(hurt.air, e4)) { K.airW = Math.max(20, e4[1] - e4[0]); K.airH = e4[3] - e4[2]; K.airY = e4[2]; }
  if (K.bodyFront === undefined) K.bodyFront = K.bodyW / 2;
  for (const k of ['bodyW', 'bodyH', 'crouchH', 'airW', 'airH', 'airY', 'bodyFront', 'dashF', 'dashB']) K[k] = Math.round(K[k]);

  // ---- moves ----
  const chains = [];
  for (let i = 0; i < n; i++) {
    const mv = moves[i];
    const id = String(mv.id);
    K.ids[i] = id; K.index.set(id, i);
    const kind = KIND_CODE[mv.kind] !== undefined ? KIND_CODE[mv.kind] : 0;
    K.kind[i] = kind;
    let fr = 0;
    const from = Array.isArray(mv.from) ? mv.from : (mv.from ? [mv.from] : ['stand']);
    for (const f of from) fr |= f === 'stand' ? FR_STAND : f === 'crouch' ? FR_CROUCH : f === 'air' ? FR_AIR : f === 'dash' ? FR_DASH : f === 'any' ? 15 : 0;
    const p = parseInput(mv.input || mv.id);
    if (p.air || kind === K_AIR) fr = (fr & ~(FR_STAND | FR_CROUCH)) | FR_AIR;
    if (!fr) fr = FR_STAND | FR_CROUCH;
    K.from[i] = fr;
    K.airborneMove[i] = (fr & FR_AIR) && !(fr & (FR_STAND | FR_CROUCH)) ? 1 : 0;
    K.chainOnly[i] = mv.chainOnly ? 1 : 0;
    K.dashOnly[i] = (fr & FR_DASH) && !(fr & (FR_STAND | FR_CROUCH | FR_AIR)) ? 1 : 0;
    K.closeWithin[i] = num(mv.closeWithin, 0);
    K.landing[i] = num(mv.landing, 0);
    K.air[i] = p.air ? 1 : 0;
    let b = 0;
    for (const c of p.buttons) b |= BTN[c] || 0;
    K.buttons[i] = b;
    // direction sequence
    let digits = p.digits;
    if (p.charge) {
      K.motion[i] = p.charge === 2 ? MO_CHARGE_D : MO_CHARGE_B;
      K.chargeDir[i] = p.charge;
    } else if (digits.length > 1) K.motion[i] = MO_SEQ;
    if (!digits.length) digits = '5';
    K.dir[i] = +digits[digits.length - 1];
    const sl = Math.min(MAX_SEQ, digits.length);
    K.seqLen[i] = sl;
    for (let k = 0; k < sl; k++) K.seq[i * MAX_SEQ + k] = +digits[digits.length - sl + k];

    const su = num(mv.startup, 5), ac = num(mv.active, 2), re = num(mv.recovery, 10);
    K.startup[i] = su; K.active[i] = ac; K.recovery[i] = re; K.total[i] = su + ac + re;
    K.cost[i] = num(mv.cost, kind === K_OATH ? 1000 : kind === K_SUPER ? 4000 : 0);

    // self motion: forward travel up to each frame
    const travelTo = (frame) => {
      let t = 0;
      if (Array.isArray(mv.motion)) for (const m of mv.motion) {
        if (!Array.isArray(m)) continue;
        const a = m[0], z = Math.min(m[1], frame);
        if (z >= a) t += (z - a + 1) * num(m[2], 0);
      }
      return t;
    };

    // hits
    const hits = Array.isArray(mv.hits) ? mv.hits : [];
    const nh = Math.min(MAX_HITS, hits.length);
    K.nHits[i] = nh;
    let gm = 0, dmg = 0, reach = 0, reachNear = 1e9, ylo = 1e9, yhi = -1e9, first = 0, last = 0;
    for (let h = 0; h < nh; h++) {
      const hit = hits[h], o = i * MAX_HITS + h;
      const at = num(hit.at, su + 1), len = num(hit.len, ac);
      if (h === 0) first = at;
      last = Math.max(last, at + len - 1);
      K.hitAt[o] = at; K.hitLen[o] = len;
      let g = GUARD_CODE[hit.guard];
      if (g === undefined) g = kind === K_THROW ? GD_THROW : (K.airborneMove[i] ? GD_OVERHEAD : GD_MID);
      K.hitGuard[o] = g; gm |= 1 << g;
      K.hitDmg[o] = num(hit.damage, 0); dmg += num(hit.damage, 0);
      K.hitStun[o] = num(hit.hitstun, 12); K.blockStun[o] = num(hit.blockstun, 8);
      K.hitKnock[o] = KNOCK_CODE[hit.knock] || 0;
      const push = Array.isArray(hit.push) ? hit.push : [10, 14];
      K.hitPushH[o] = num(push[0], 10); K.hitPushB[o] = num(push[1], 14);
      K.hitStr[o] = num(hit.strength, 1);
      K.hitStop[o] = num(hit.hitstop, 6);
      let r = 0, rn = 1e9, lo = 1e9, hi = -1e9;
      const boxes = Array.isArray(hit.box) ? hit.box : [];
      for (const bx of boxes) {
        if (!Array.isArray(bx)) continue;
        r = Math.max(r, bx[0] + bx[2]); rn = Math.min(rn, bx[0]);
        lo = Math.min(lo, bx[1]); hi = Math.max(hi, bx[1] + bx[3]);
      }
      if (!boxes.length) { r = 60; rn = 0; lo = 0; hi = 150; }
      const tr = travelTo(at);
      K.hitReach[o] = r + tr; K.hitXLo[o] = rn + tr; K.hitYLo[o] = lo; K.hitYHi[o] = hi;
      reach = Math.max(reach, r + tr); reachNear = Math.min(reachNear, rn + tr);
      ylo = Math.min(ylo, lo); yhi = Math.max(yhi, hi);
    }
    K.travel[i] = travelTo(K.total[i]);
    for (let f = 0; f < TRAV_F; f++) K.travAt[i * TRAV_F + f] = travelTo(f);
    // a move that lifts off the ground (a rising reversal): the frame it comes down, rise then fall at jump gravity
    if (Array.isArray(mv.motion) && !K.airborneMove[i]) {
      let h = 0, top = -1;
      for (const sg of mv.motion) if (Array.isArray(sg) && num(sg[3], 0) > 0) { h += (num(sg[1], 0) - num(sg[0], 0) + 1) * num(sg[3], 0); top = Math.max(top, num(sg[1], 0)); }
      if (h > 0 && K.gravity > 0) K.landAt[i] = Math.floor(top + Math.sqrt((2 * h) / K.gravity));   // within a frame of the sim
    }
    if (!nh) { first = su + 1; last = su + ac; reachNear = 0; ylo = 0; yhi = 0; }
    K.firstHit[i] = first; K.lastActive[i] = last;
    K.guardMask[i] = gm; K.damage[i] = dmg;
    K.reach[i] = reach; K.reachNear[i] = reachNear; K.yLo[i] = ylo; K.yHi[i] = yhi;

    // projectile
    const pr = mv.projectile;
    if (pr && typeof pr === 'object') {
      K.proj[i] = 1;
      K.projSpeed[i] = num(pr.speed, 6);
      K.projSpeed100[i] = Math.round(num(pr.speed, 6) * 100);
      K.projSpawn[i] = num(pr.spawnAt, su + 1);
      K.projLife[i] = num(pr.life, 90);
      let px = 40, plo = 80, phi = 140;
      const off = Array.isArray(pr.offset) ? pr.offset : [0, 0];
      if (Array.isArray(pr.box) && pr.box.length) {
        const bx = Array.isArray(pr.box[0]) ? pr.box[0] : pr.box;
        px = num(off[0], 0) + num(bx[0], 0) + num(bx[2], 40); plo = num(off[1], 0) + num(bx[1], 80); phi = plo + num(bx[3], 40);
      }
      K.projX[i] = px; K.projYLo[i] = plo; K.projYHi[i] = phi;
      K.reach[i] = Math.max(K.reach[i], px + K.projSpeed[i] * Math.min(K.projLife[i], 120));
      K.reachNear[i] = 0;
      if (!nh) {
        const ph = pr.hit || {};
        const g = GUARD_CODE[ph.guard];
        K.guardMask[i] = 1 << (g === undefined ? GD_MID : g);
        K.damage[i] = num(ph.damage, 0);
        K.firstHit[i] = K.projSpawn[i];
        K.lastActive[i] = K.total[i];
        K.yLo[i] = plo; K.yHi[i] = phi;
        // one stored hit so the guard code can read it
        const o = i * MAX_HITS;
        K.nHits[i] = 1; K.hitAt[o] = K.projSpawn[i]; K.hitLen[o] = K.projLife[i];
        K.hitGuard[o] = g === undefined ? GD_MID : g; K.hitDmg[o] = num(ph.damage, 0);
        K.hitStun[o] = num(ph.hitstun, 16); K.blockStun[o] = num(ph.blockstun, 12);
        K.hitKnock[o] = KNOCK_CODE[ph.knock] || 0; K.hitStr[o] = num(ph.strength, 3);
        const push = Array.isArray(ph.push) ? ph.push : [10, 14];
        K.hitPushH[o] = num(push[0], 10); K.hitPushB[o] = num(push[1], 14);
        K.hitReach[o] = K.reach[i]; K.hitXLo[o] = 0; K.hitYLo[o] = plo; K.hitYHi[o] = phi;
      }
    }

    // frame advantage (data wins; else derived from the last hit)
    let oh = 0, ob = 0;
    if (nh) {
      const o = i * MAX_HITS + nh - 1;
      const rem = K.total[i] - K.hitAt[o];
      oh = K.hitStun[o] - rem; ob = K.blockStun[o] - rem;
      K.knock[i] = K.hitKnock[o];
    } else if (K.proj[i]) {
      oh = 0; ob = -2; K.knock[i] = K.hitKnock[i * MAX_HITS];
    }
    K.onHit[i] = typeof mv.onHit === 'number' ? mv.onHit : oh;
    K.onBlock[i] = typeof mv.onBlock === 'number' ? mv.onBlock : ob;
    if (K.knock[i] !== KN_NONE && K.knock[i] !== KN_SPIN && K.knock[i] !== KN_WALLSPLAT && typeof mv.onHit !== 'number') K.onHit[i] = 30;

    // cancels
    let cc = 0;
    if (Array.isArray(mv.cancel)) for (const c of mv.cancel) {
      if (c === 'chain') cc |= CC_CHAIN; else if (c === 'special') cc |= CC_SPECIAL; else if (c === 'super') cc |= CC_SUPER;
      else if (c === 'jump') cc |= CC_JUMP; else if (c === 'trait') cc |= CC_TRAIT;
    }
    if ((kind === K_SPECIAL && (R.cancel ? R.cancel.specialToSuper !== false : true)) ||
        (kind === K_OATH && (R.cancel ? R.cancel.oathToSuper !== false : true))) cc |= CC_SUPER;
    K.cancel[i] = cc;
    chains.push(Array.isArray(mv.chain) ? mv.chain.map(String) : []);

    // invulnerability: earliest strike-covering window
    if (Array.isArray(mv.invuln)) for (const v of mv.invuln) {
      if (!Array.isArray(v)) continue;
      const t = v[2] === 'strike' ? 1 : v[2] === 'throw' ? 2 : v[2] === 'projectile' ? 4 : v[2] === 'all' ? 7 : 0;
      if (!K.invType[i] || v[0] < K.invFrom[i]) { K.invFrom[i] = v[0]; K.invTo[i] = v[1]; K.invType[i] = t; }
    }
    if (Array.isArray(mv.armor) && mv.armor.length && Array.isArray(mv.armor[0])) { K.armorFrom[i] = mv.armor[0][0]; K.armorTo[i] = mv.armor[0][1]; K.armorHits[i] = Math.max(1, Math.min(9, mv.armor[0][2] | 0 || 1)); }

    // throws
    if (kind === K_THROW || (K.guardMask[i] & (1 << GD_THROW))) {
      K.throwEscape[i] = mv.throw && typeof mv.throw.escape === 'number' ? mv.throw.escape : num(R.throw && R.throw.escapeWindow, 7);
      K.throwRange[i] = K.reach[i];
    }

    // tags
    let tg = 0;
    if (Array.isArray(mv.tags)) for (const t of mv.tags) tg |= TAG_CODE[t] || 0;
    if (!(tg & TG_REVERSAL) && (K.invType[i] & 1) && K.invFrom[i] <= 1 && K.invTo[i] >= K.firstHit[i] - 1 && nh) tg |= TG_REVERSAL;
    if (!(tg & TG_PROJECTILE) && K.proj[i]) tg |= TG_PROJECTILE;
    if (K.guardMask[i] & (1 << GD_LOW)) tg |= TG_LOW;
    if (K.guardMask[i] & (1 << GD_OVERHEAD) && !K.airborneMove[i]) tg |= TG_OVERHEAD;
    if ((K.guardMask[i] & (1 << GD_THROW)) && K.throwEscape[i] === 0 && K.kind[i] !== K_THROW) tg |= TG_CMDGRAB;
    K.tags[i] = tg;
  }
  // chain lists
  let total = 0;
  for (const c of chains) total += c.length;
  K.chainList = new Int16Array(Math.max(1, total));
  let w = 0;
  for (let i = 0; i < n; i++) {
    K.chainStart[i] = w;
    let c = 0;
    for (const id of chains[i]) { const t = K.index.get(id); if (t !== undefined) { K.chainList[w++] = t; c++; } }
    K.chainCount[i] = c;
  }

  // far versions: same input and stance as a move with closeWithin
  for (let i = 0; i < n; i++) {
    if (!K.closeWithin[i]) continue;
    const inp = String(moves[i].input || moves[i].id);
    for (let k = 0; k < n; k++) {
      if (k === i || K.closeWithin[k] || K.chainOnly[k] || K.dashOnly[k]) continue;
      if (String(moves[k].input || moves[k].id) === inp && (K.from[k] & K.from[i])) K.farFrom[k] = Math.max(K.farFrom[k], K.closeWithin[i]);
    }
  }

  // ---- picked lists ----
  const grounded = (i) => (K.from[i] & (FR_STAND | FR_CROUCH)) && !K.airborneMove[i];
  const isStrike = (i) => K.nHits[i] > 0 && !(K.guardMask[i] & (1 << GD_THROW)) && K.kind[i] !== K_VOW;
  const pokes = [], aas = [], revs = [], lows = [], ohs = [], projs = [], sups = [], specs = [], jins = [], launch = [], airn = [], grabs = [];
  let fastest = -1, fastestCrouch = -1;
  for (let i = 0; i < n; i++) {
    const k = K.kind[i];
    if (k === K_VOW) { K.vow = i; continue; }
    if (K.chainOnly[i] || K.dashOnly[i]) continue;
    if (K.tags[i] & TG_CMDGRAB) { if (grounded(i)) grabs.push(i); continue; }
    if (k === K_THROW) {
      if (K.cost[i] === 0 && K.buttons[i] === BTN.X && K.motion[i] === MO_NONE) {
        if (K.dir[i] === 4 || K.dir[i] === 1) { if (K.throwB < 0) K.throwB = i; }
        else if (K.throwF < 0) K.throwF = i;
      }
      continue;
    }
    if (!isStrike(i) && !K.proj[i]) continue;
    if (K.airborneMove[i]) {
      airn.push(i);
      if (K.yLo[i] < 40 || K.hitXLo[i * MAX_HITS] >= 0) jins.push(i);
      continue;
    }
    if (!grounded(i)) continue;
    const free = K.cost[i] === 0;
    if ((k === K_NORMAL || k === K_COMMAND) && free && K.motion[i] === MO_NONE) {
      if (fastest < 0 || K.firstHit[i] < K.firstHit[fastest] || (K.firstHit[i] === K.firstHit[fastest] && K.reach[i] > K.reach[fastest])) fastest = i;
      if (K.dir[i] <= 3 && (fastestCrouch < 0 || K.firstHit[i] < K.firstHit[fastestCrouch])) fastestCrouch = i;
      if (K.firstHit[i] <= 16 && K.onBlock[i] >= -8) pokes.push(i);
      if (K.tags[i] & TG_LOW) lows.push(i);
      if (K.tags[i] & TG_OVERHEAD) ohs.push(i);
      if (K.knock[i] === KN_LAUNCH) launch.push(i);
    }
    if ((K.tags[i] & TG_ANTIAIR) || ((K.tags[i] & TG_REVERSAL) && K.yHi[i] >= 150) ||
        (K.yHi[i] >= K.bodyH * 0.95 && K.firstHit[i] <= 14 && K.reachNear[i] < 60 && !K.proj[i])) aas.push(i);
    if (K.tags[i] & TG_REVERSAL) revs.push(i);
    if (K.proj[i]) projs.push(i);
    if (k === K_SUPER) sups.push(i);
    if (k === K_SPECIAL || k === K_OATH) specs.push(i);
  }
  pokes.sort((a, b) => K.reach[b] - K.reach[a]);
  aas.sort((a, b) => aaScore(K, b) - aaScore(K, a));
  jins.sort((a, b) => K.damage[b] - K.damage[a]);
  K.fastest = fastest; K.fastestCrouch = fastestCrouch;
  K.pokes = Int16Array.from(pokes); K.antiAirs = Int16Array.from(aas); K.reversals = Int16Array.from(revs);
  K.lows = Int16Array.from(lows); K.overheads = Int16Array.from(ohs); K.projectiles = Int16Array.from(projs);
  K.supers = Int16Array.from(sups); K.specials = Int16Array.from(specs); K.jumpIns = Int16Array.from(jins);
  K.launchers = Int16Array.from(launch); K.airNormals = Int16Array.from(airn); K.cmdGrabs = Int16Array.from(grabs);
  K.maxPokeReach = pokes.length ? K.reach[pokes[0]] : 80;
  let mr = 0;
  for (let i = 0; i < n; i++) if (isStrike(i) && grounded(i) && !K.proj[i] && !K.chainOnly[i]) mr = Math.max(mr, K.reach[i]);
  K.maxReach = mr || 100;
  if (K.throwF < 0 && K.throwB >= 0) K.throwF = K.throwB;
  K.throwRangeCm = K.throwF >= 0 ? K.throwRange[K.throwF] : 70;
  return K;
}

function aaScore(K, i) {
  let s = 0;
  if (K.tags[i] & TG_ANTIAIR) s += 50;
  if (K.invType[i] & 1) s += 30;
  s -= K.firstHit[i] * 2;
  s += Math.min(60, K.yHi[i] - K.bodyH) * 0.5;
  if (K.cost[i] > 0) s -= 40;
  return s;
}

/** True if move i comes out from a fresh press at feet distance d (cm): close/far versions, chain-only moves. */
export function startsAt(K, i, d) {
  if (K.chainOnly[i] || K.dashOnly[i]) return false;
  if (K.closeWithin[i] && d > K.closeWithin[i]) return false;
  if (K.farFrom[i] && d <= K.farFrom[i]) return false;
  return true;
}

/** True if a fighter in stance (FR_*) may start move i. */
export function canStartFrom(K, i, stance) { return (K.from[i] & stance) !== 0; }
