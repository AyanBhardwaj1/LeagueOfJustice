// League of Justice: contract-shaped fake view + a scripted "director" that plays two fighters through
// their moves (walks, dashes, jumps, attacks that hit/are blocked, reels, knockdowns, projectiles, a super).
// Owner: render. Used by src/render/dev.html and render tests; cse may use createStubView() as a view shape.
// Not a simulation: just enough to exercise every animation, effect and camera path of the renderer.

const EV_HIT = 1, EV_BLOCK = 2, EV_KNOCKDOWN = 18, EV_WAKEUP = 19, EV_SUPER_FLASH = 20, EV_SUPER_END = 21,
  EV_JUMP = 24, EV_LAND = 25, EV_DASH = 26, EV_PROJ_SPAWN = 29, EV_PROJ_HIT = 30, EV_THROW = 6, EV_ROUND_START = 10,
  EV_WALL_SPLAT = 14, EV_WALL_BREAK = 15, EV_PERFECT = 3, EV_STAGE_TRANSITION = 31;

function makePlayer() {
  return {
    id: '', x: 0, y: 0, vx: 0, vy: 0, facing: 1, health: 10000, healthMax: 10000, recover: 0, meter: 0,
    state: 'idle', move: '', moveFrame: 0, movePhase: '', moveLength: 0, hitstun: 0, blockstun: 0, hitstopSelf: 0,
    crouching: false, airborne: false, guarding: false, knockdown: false, combo: 0, comboDamage: 0, juggle: 0,
    counter: false, punish: false, invuln: false, armor: 0, lastStartup: 0, lastAdvantage: 0, inputs: 0,
    hurt: new Float32Array(4 * 16), nHurt: 0, hit: new Float32Array(4 * 8), nHit: 0, push: new Float32Array(4), trait: new Int32Array(16),
  };
}

export function createStubView() {
  const ents = [];
  for (let i = 0; i < 16; i++) ents.push({ active: false, kind: 0, owner: 0, move: '', fake: false, x: 0, y: 0, vx: 0, vy: 0, facing: 1, frame: 0, life: 0 });
  return {
    frame: 0, phase: 'intro', round: 1, timer: 99, wins: new Int32Array(2), hitstop: 0, superBy: -1,
    vow: { active: false, stakes: new Int32Array(2), winner: -1 },
    stage: { id: 'greybox', area: 0, halfWidth: 6, wallBroken: false, floorBroken: false, cracks: 0 },
    p: [makePlayer(), makePlayer()], ents,
  };
}

export function copyView(dst, src) {
  dst.frame = src.frame; dst.phase = src.phase; dst.round = src.round; dst.timer = src.timer; dst.hitstop = src.hitstop; dst.superBy = src.superBy;
  dst.stage.area = src.stage.area; dst.stage.wallBroken = src.stage.wallBroken; dst.stage.cracks = src.stage.cracks;
  for (let i = 0; i < 2; i++) {
    const a = dst.p[i], b = src.p[i];
    for (const k in b) {
      const v = b[k];
      if (v && v.length !== undefined && typeof v !== 'string') a[k].set(v); else a[k] = v;
    }
  }
  for (let i = 0; i < 16; i++) Object.assign(dst.ents[i], src.ents[i]);
}

// ---------------------------------------------------------------- director

const DEFAULT_PLAN = [
  'idle:40', 'walkF:40', 'walkB:30', 'c5L:hit', '5LL:block', 'crouch:30', '5MMH:hit', 'dashF', 'c5H:hit',
  '2H:hit', 'dashB', 'f5H:block', 'jump:1', '623H:hit', '236H:proj', 'c5M:hit', '6H:hit', '4M:hit', 'j.H:hit',
  '214H:block', '2M:hit', 'X:throw', '236236H:super', 'idle:30', 'break', 'idle:60', '5MMH:hit', 'idle:30',
];

/**
 * fighters: [json, json] (moves are looked up by id; missing moves are skipped).
 * opts: { plan: [...beats], loop: true, swap: true (alternate who attacks) }
 */
export function createDirector(fighters, opts) {
  const o = opts || {};
  const D = {
    f: [fighters[0] || { moves: [] }, fighters[1] || { moves: [] }],
    plan: o.plan || DEFAULT_PLAN, loop: o.loop !== false, swap: o.swap !== false,
    beat: -1, who: 0, t: 0, act: null, phaseT: 0, frame: 0, intro: o.intro == null ? 90 : o.intro,
    moves: [new Map(), new Map()], ev: { count: 0, data: new Int32Array(8 * 64) },
    st: [{}, {}], proj: null, superLeft: 0, done: false, lap: 0,
  };
  for (let i = 0; i < 2; i++) for (const m of (D.f[i].moves || [])) D.moves[i].set(m.id, m);
  return D;
}

function ev(D, type, p, a, b, c, d, e) {
  const E = D.ev; if (E.count >= 64) return;
  const o = E.count * 8;
  E.data[o] = type; E.data[o + 1] = D.frame; E.data[o + 2] = p; E.data[o + 3] = a | 0; E.data[o + 4] = b | 0; E.data[o + 5] = c | 0; E.data[o + 6] = d | 0; E.data[o + 7] = e | 0;
  E.count++;
}

function total(m) { return (m.startup | 0) + (m.active | 0) + (m.recovery | 0); }

function setReact(p, state, n) { p.state = state; p.hitstun = n; p._react = n; p.move = ''; p.movePhase = ''; }

/** Advance one 60 Hz frame. Fills view, returns the events of this frame ({count, data}). */
export function directorStep(D, view) {
  D.ev.count = 0;
  D.frame++;
  view.frame = D.frame;
  const P = view.p;
  if (D.frame === 1) {
    P[0].x = -1.6; P[1].x = 1.6; P[0].facing = 1; P[1].facing = -1;
    P[0].id = D.f[0].id || 'a'; P[1].id = D.f[1].id || 'b';
    view.phase = D.intro > 0 ? 'intro' : 'fight';
    P[0].state = P[1].state = D.intro > 0 ? 'intro' : 'idle';
    ev(D, EV_ROUND_START, -1, 1);
  }
  if (view.phase === 'intro') {
    if (D.frame >= D.intro) { view.phase = 'fight'; P[0].state = P[1].state = 'idle'; }
    fillBoxes(D, view);
    return D.ev;
  }
  // global freeze (super flash)
  if (view.hitstop > 0) {
    view.hitstop--;
    fillBoxes(D, view);
    return D.ev;
  }
  if (view.phase === 'fight' && D.frame % 60 === 0 && view.timer > 0) view.timer--;
  // per-player hitstop: frozen players do nothing this frame
  const frozen0 = P[0].hitstopSelf > 0, frozen1 = P[1].hitstopSelf > 0;
  if (frozen0) P[0].hitstopSelf--;
  if (frozen1) P[1].hitstopSelf--;
  if (frozen0 && frozen1) { fillBoxes(D, view); return D.ev; }

  if (!D.act) nextBeat(D, view);
  const A = D.act;
  const atk = P[A.who], def = P[1 - A.who];
  A.t++;
  // reactions run on their own clock
  for (let i = 0; i < 2; i++) react(D, view, i);
  switch (A.kind) {
    case 'idle': case 'crouch':
      if (A.kind === 'crouch') { if (atk.state === 'idle') atk.state = 'crouch'; }
      if (A.t >= A.n) { if (atk.state === 'crouch') atk.state = 'idle'; D.act = null; }
      break;
    case 'walkF': case 'walkB': {
      const dir = A.kind === 'walkF' ? 1 : -1;
      atk.state = A.kind; atk.vx = atk.facing * dir * 0.04; atk.x += atk.vx;
      if (A.t >= A.n) { atk.state = 'idle'; atk.vx = 0; D.act = null; }
      break;
    }
    case 'dashF': case 'dashB': {
      const f = D.f[A.who].dash || {};
      const spec = A.kind === 'dashF' ? (f.forward || [18, 110]) : (f.back || [22, 90]);
      const n = spec[0], dist = spec[1] / 100;
      if (A.t === 1) ev(D, EV_DASH, A.who, A.kind === 'dashF' ? 1 : -1);
      atk.state = A.kind;
      const k0 = Math.sin(Math.min((A.t - 1) / n, 1) * Math.PI * 0.5), k1 = Math.sin(Math.min(A.t / n, 1) * Math.PI * 0.5);
      atk.vx = atk.facing * (A.kind === 'dashF' ? 1 : -1) * dist * (k1 - k0); atk.x += atk.vx;
      if (A.t >= n) { atk.state = 'idle'; atk.vx = 0; D.act = null; }
      break;
    }
    case 'jump': case 'jumpAttack': {
      const J = D.f[A.who].jump || {};
      const pre = J.prejump || 4, n = J.frames || 42, h = (J.height || 150) / 100;
      if (A.t <= pre) { atk.state = 'prejump'; if (A.t === pre) ev(D, EV_JUMP, A.who); break; }
      const t = A.t - pre;
      if (t <= n) {
        const u0 = (t - 1) / n, u1 = t / n;
        const y0 = 4 * h * u0 * (1 - u0), y1 = 4 * h * u1 * (1 - u1);
        atk.y = y1; atk.vy = y1 - y0; atk.airborne = true;
        atk.vx = atk.facing * (A.dir || 0) * 0.035; atk.x += atk.vx;
        if (A.kind === 'jumpAttack' && A.move && t >= (n * 0.35 | 0) && !A.started) { A.started = true; A.mt = 0; }
        if (A.started && A.mt < total(A.move)) { attackFrame(D, view, A, atk, def); }
        else { atk.state = 'jump'; atk.move = ''; atk.movePhase = ''; }
        break;
      }
      atk.y = 0; atk.vy = 0; atk.airborne = false; atk.vx = 0; atk.move = ''; atk.movePhase = '';
      if (t === n + 1) ev(D, EV_LAND, A.who, 600);
      atk.state = 'land';
      if (t >= n + 4) { atk.state = 'idle'; D.act = null; }
      break;
    }
    case 'attack': {
      if (A.mt < total(A.move)) attackFrame(D, view, A, atk, def);
      else { atk.state = A.move.from && A.move.from[0] === 'crouch' ? 'crouch' : 'idle'; atk.move = ''; atk.movePhase = ''; atk.nHit = 0; if (A.t > A.mt + 8 && !def._react) { if (atk.state === 'crouch') atk.state = 'idle'; endSuper(D, view); D.act = null; } }
      break;
    }
    case 'throw': {
      if (A.t <= 6) { atk.state = 'attack'; atk.move = A.move.id; atk.moveFrame = A.t; atk.movePhase = A.t <= 4 ? 'startup' : 'active'; atk.moveLength = total(A.move); break; }
      if (A.t === 7) { ev(D, EV_THROW, A.who, 0, 2); atk.move = ''; atk.movePhase = ''; atk.state = 'throwing'; def.state = 'thrown'; def._react = 0; def.hitstun = 0; }
      const n = (A.move.throw && A.move.throw.frames) || 30;
      if (A.t < 7 + n) { def.x = atk.x + atk.facing * (0.5 + 0.6 * Math.sin(((A.t - 7) / n) * Math.PI)); break; }
      if (A.t === 7 + n) { def.x = atk.x + atk.facing * 1.2; ev(D, EV_KNOCKDOWN, 1 - A.who); setReact(def, 'knockdown', 46); atk.state = 'idle'; }
      if (!def._react) D.act = null;
      break;
    }
    case 'break': {
      // wall break into the second area: the defender is blown through the end wall, then both land below
      const side = def.x >= atk.x ? 1 : -1;
      if (A.t === 1) {
        ev(D, EV_HIT, A.who, 1200, 4, 4 | 8, (def.x) * 100, 120);
        setReact(def, 'hitAir', 200); def._air = { vy: 0.1, vx: side * 0.12 }; def._free = true; def.hitstopSelf = 10; atk.hitstopSelf = 10;
      }
      if (A.t > 1 && def.x * side > 5.9 && !A.broke) { A.broke = true; ev(D, EV_WALL_BREAK, A.who, side, 1); view.stage.wallBroken = true; def._air.vy = Math.max(def._air.vy, 0.02); }
      if (A.broke) { def.x = Math.min(Math.max(def.x, -7.5), 7.5); }
      if (A.t === 70) {
        ev(D, EV_STAGE_TRANSITION, -1, 0, 1, 1);
        view.stage.area = 1;
        atk.x = -side * 1.2; def.x = side * 1.2; atk.y = 0; def.y = 0; atk.state = 'jump'; atk.airborne = false;
        setReact(def, 'knockdown', 40); ev(D, EV_KNOCKDOWN, 1 - A.who); ev(D, EV_LAND, A.who, 900); def._free = false;
        atk.state = 'land';
      }
      if (A.t === 76) atk.state = 'idle';
      if (A.t > 76 && !def._react) D.act = null;
      break;
    }
    case 'settle': {
      // walk both fighters back to a neutral spacing around the middle
      let done = true;
      for (let i = 0; i < 2; i++) {
        const p = P[i];
        if (p._react) { done = false; continue; }
        const tx = A.cx + (i === 0 ? -A.gap : A.gap) * (P[0].x < P[1].x ? 1 : -1);
        const d = tx - p.x;
        if (Math.abs(d) > 0.05) { done = false; p.vx = Math.sign(d) * 0.04; p.x += p.vx; p.state = Math.sign(d) === p.facing ? 'walkF' : 'walkB'; }
        else { p.vx = 0; if (p.state === 'walkF' || p.state === 'walkB') p.state = 'idle'; }
      }
      if (done || A.t > 140) { P[0].state = P[0]._react ? P[0].state : 'idle'; P[1].state = P[1]._react ? P[1].state : 'idle'; D.act = null; }
      break;
    }
    default: D.act = null;
  }
  // projectile
  if (D.proj) {
    const pr = D.proj, e = view.ents[0];
    pr.x += pr.vx; pr.life--; e.active = true; e.x = pr.x; e.y = pr.y; e.vx = pr.vx; e.owner = pr.owner; e.move = pr.move || ''; e.fake = !!pr.fake; e.facing = pr.vx >= 0 ? 1 : -1; e.frame++;
    e.life = pr.life;
    const tgt = P[1 - pr.owner];
    if (pr.life <= 0) { e.active = false; D.proj = null; }
    else if (!pr.hang && Math.abs(tgt.x - pr.x) < 0.35) {
      ev(D, EV_PROJ_HIT, pr.owner, 0, 2, 0, pr.x * 100, pr.y * 100);
      ev(D, EV_HIT, pr.owner, 600, 2, 32, pr.x * 100, pr.y * 100);
      setReact(tgt, 'hitHigh', 20); tgt.hitstopSelf = 8;
      e.active = false; D.proj = null;
    } else if (Math.abs(pr.x) > 7) { e.active = false; D.proj = null; }
  }
  // facing (when free)
  for (let i = 0; i < 2; i++) {
    const p = P[i], q = P[1 - i];
    if (!p.airborne && (p.state === 'idle' || p.state === 'crouch')) p.facing = q.x >= p.x ? 1 : -1;
    p.crouching = p.state === 'crouch' || p.state === 'guardCrouch' || p.state === 'blockCrouch' || p.state === 'hitCrouch';
    if (!p._free) p.x = Math.max(-5.7, Math.min(5.7, p.x));
  }
  fillBoxes(D, view);
  return D.ev;
}

function endSuper(D, view) { if (view.phase === 'super') { view.phase = 'fight'; view.superBy = -1; ev(D, EV_SUPER_END, D.act ? D.act.who : 0); } }

function attackFrame(D, view, A, atk, def) {
  const m = A.move;
  A.mt++;
  const f = A.mt, S = m.startup | 0, Ac = m.active | 0;
  atk.state = 'attack'; atk.move = m.id; atk.moveFrame = f; atk.moveLength = total(m);
  atk.movePhase = f <= S ? 'startup' : f <= S + Ac ? 'active' : 'recovery';
  // super: freeze the world for the flash on frame 1
  if (A.result === 'super' && f === 1) {
    view.phase = 'super'; view.superBy = A.who; view.hitstop = 42; ev(D, EV_SUPER_FLASH, A.who, 0, 42);
  }
  // forward motion for rushing moves
  if (A.lunge && f <= S + Ac) { atk.vx = atk.facing * A.lunge; atk.x += atk.vx; }
  const hit = m.hits && m.hits[0];
  if (f === S + 1) {
    if (m.projectile || A.result === 'proj') {
      const pj = m.projectile || {};
      // speed is cm per frame (contract §2), the view wants m; 0 = it hangs where it was thrown for its life
      const sp = pj.speed != null ? pj.speed / 100 : 0.14, life = pj.life != null ? pj.life | 0 : 999;
      D.proj = { x: atk.x + atk.facing * 0.6, y: (pj.ground || m.anim === 'stomp') ? 0.05 : atk.y + 1.25, vx: atk.facing * sp, owner: A.who, life,
        // like the sim: a fake carries the looked-like move's id and fake = true
        move: pj.fake && pj.looksLike ? pj.looksLike : m.id, fake: !!pj.fake, hang: sp === 0 };
      ev(D, EV_PROJ_SPAWN, A.who, 0, 0, 0, D.proj.x * 100, D.proj.y * 100);
    } else if (hit && hit.box && hit.box[0]) {
      const b = hit.box[0];
      const hx = atk.x + atk.facing * (b[0] + b[2] * 0.8) / 100, hy = atk.y + (b[1] + b[3] * 0.5) / 100 + (atk.airborne ? 0.9 : 0);
      const s = hit.strength | 0;
      if (A.result === 'block') {
        ev(D, EV_BLOCK, A.who, 0, s, 0, hx * 100, hy * 100);
        def.state = b[1] < 30 ? 'blockCrouch' : 'block'; def.blockstun = hit.blockstun || 12; def._block = def.blockstun;
        def.hitstopSelf = atk.hitstopSelf = 5 + s;
      } else if (A.result === 'hit' || A.result === 'super') {
        const launch = m.anim === 'uppercut' || m.anim === 'risingUppercut';
        const kd = m.anim === 'sweep' || m.anim === 'sweepSpin' || m.anim === 'slide' || s >= 4 || A.result === 'super';
        ev(D, EV_HIT, A.who, 800, s, (launch ? 4 : 0) | (kd ? 16 : 0) | (A.result === 'super' ? 64 : 0) | (A.counter ? 1 : 0), hx * 100, hy * 100);
        def.hitstopSelf = atk.hitstopSelf = 6 + s * 2;
        if (launch) { setReact(def, 'hitAir', 40); def._air = { vy: 0.11, vx: atk.facing * 0.03 }; }
        else if (kd) { setReact(def, 'hitAir', 26); def._air = { vy: m.anim === 'sweep' ? 0.05 : 0.08, vx: atk.facing * 0.04 }; }
        else setReact(def, b[1] < 30 ? 'hitLow' : (hy - def.y < 1.25 ? 'hitLow' : 'hitHigh'), hit.hitstun || 16);
        def.combo++;
        def.health = Math.max(1, def.health - 800);
      }
    }
  }
}

function react(D, view, i) {
  const p = view.p[i];
  if (p.hitstopSelf > 0) return;
  if (p._block > 0) {
    p.blockstun = --p._block;
    p.x -= p.facing * 0.012;
    if (p._block <= 0) { p.state = 'idle'; p.blockstun = 0; }
    return;
  }
  if (!p._react) return;
  if (p.state === 'hitAir') {
    const a = p._air;
    p.y += a.vy; p.vy = a.vy; a.vy -= 0.0062; p.x += a.vx; p.airborne = true;
    if (p.y <= 0 && a.vy < 0) {
      p.y = 0; p.vy = 0; p.airborne = false;
      ev(D, EV_KNOCKDOWN, i); setReact(p, 'knockdown', 44);
    }
    return;
  }
  p._react--;
  p.hitstun = p._react;
  if (p.state === 'hitHigh' || p.state === 'hitLow' || p.state === 'hitCrouch') p.x -= p.facing * 0.01;
  if (p._react <= 0) {
    if (p.state === 'knockdown') { setReact(p, 'wakeup', 24); ev(D, EV_WAKEUP, i); return; }
    p.state = 'idle'; p.hitstun = 0; p._react = 0; p.combo = 0;
  }
}

function nextBeat(D, view) {
  const P = view.p;
  // settle between attack beats so spacing stays sane
  if (D.needSettle) { D.needSettle = false; D.act = { kind: 'settle', who: 0, t: 0, cx: Math.max(-3, Math.min(3, (P[0].x + P[1].x) * 0.5)), gap: 0.62 + D.gapExtra }; return; }
  D.beat++;
  if (D.beat >= D.plan.length) {
    if (!D.loop) { D.done = true; D.act = { kind: 'idle', who: 0, t: 0, n: 1e9 }; return; }
    D.beat = 0; D.lap++;
    view.stage.area = 0; view.stage.wallBroken = false; ev(D, EV_ROUND_START, -1, 1);
  }
  const spec = D.plan[D.beat];
  // 'fx:<effect>:<result>' names a showcase move (kitfx.showcaseMoves) whose id is 'fx:<effect>'
  const parts = spec.split(':');
  const name = parts[0] === 'fx' ? 'fx:' + parts[1] : parts[0], arg = parts[0] === 'fx' ? parts[2] : parts[1];
  const who = D.swap ? (D.beat + D.lap) & 1 : 0;
  D.who = who;
  D.gapExtra = 0;
  if (name === 'idle' || name === 'crouch' || name === 'walkF' || name === 'walkB') { D.act = { kind: name, who, t: 0, n: +arg || 30 }; return; }
  if (name === 'dashF' || name === 'dashB') { D.act = { kind: name, who, t: 0 }; D.needSettle = true; return; }
  if (name === 'jump') { D.act = { kind: 'jump', who, t: 0, dir: +arg || 0 }; D.needSettle = true; return; }
  if (name === 'break') { D.act = { kind: 'break', who, t: 0 }; D.needSettle = true; return; }
  const m = D.moves[who].get(name);
  if (!m) { D.act = { kind: 'idle', who, t: 0, n: 1 }; return; }
  const air = m.from && m.from.indexOf('air') >= 0;
  const lunge = m.anim === 'rushPunch' || m.anim === 'shoulderCharge' || m.anim === 'slide' ? 0.03 : 0;
  if (m.anim === 'superWave' || m.kind === 'super') D.gapExtra = 0.25;
  if (m.projectile) D.gapExtra = 1.4;
  else if (m.fx) D.gapExtra = 0.9;
  if (air) D.act = { kind: 'jumpAttack', who, t: 0, dir: 1, move: m, result: arg || 'hit', mt: 0, started: false };
  else if (m.kind === 'throw') D.act = { kind: 'throw', who, t: 0, move: m };
  else D.act = { kind: 'attack', who, t: 0, move: m, result: arg || 'hit', mt: 0, lunge, counter: arg === 'counter' };
  D.needSettle = true;
}

function fillBoxes(D, view) {
  for (let i = 0; i < 2; i++) {
    const p = view.p[i];
    const hgt = ((D.f[i].body && D.f[i].body.height) || 180) / 100;
    const h = p.crouching ? hgt * 0.62 : p.state === 'knockdown' ? 0.4 : hgt;
    p.nHurt = 2;
    p.hurt[0] = p.x - 0.28; p.hurt[1] = p.y; p.hurt[2] = p.x + 0.28; p.hurt[3] = p.y + h * 0.78;
    p.hurt[4] = p.x - 0.16 + p.facing * 0.05; p.hurt[5] = p.y + h * 0.78; p.hurt[6] = p.x + 0.16 + p.facing * 0.05; p.hurt[7] = p.y + h;
    p.push[0] = p.x - 0.22; p.push[1] = p.y; p.push[2] = p.x + 0.22; p.push[3] = p.y + h * 0.9;
    p.nHit = 0;
    if (p.movePhase === 'active') {
      const m = D.moves[i].get(p.move);
      const b = m && m.hits && m.hits[0] && m.hits[0].box && m.hits[0].box[0];
      if (b) {
        const a = p.x + p.facing * b[0] / 100, c = p.x + p.facing * (b[0] + b[2]) / 100;
        const yo = p.airborne ? 0.9 : 0;
        p.nHit = 1; p.hit[0] = Math.min(a, c); p.hit[2] = Math.max(a, c); p.hit[1] = p.y + yo + b[1] / 100; p.hit[3] = p.y + yo + (b[1] + b[3]) / 100;
      }
    }
  }
}
