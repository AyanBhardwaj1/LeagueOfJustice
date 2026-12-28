// League of Justice: data-level combo bound search. Owner: combat.
// Helper for tests/combat/combos.test.mjs (not a test file itself).
//
// Searches every chain, cancel, link and juggle the frame data allows and returns the most damaging route,
// using the rules' damage scaling, juggle limit, gravity growth and once-per-combo limits. It is generous where
// the real game is strict: in the air it ignores spacing, it assumes a wall and an armed breakable stage are
// always there (one transition's damage per combo), it may start on a counter hit, and hits always land at the
// best moment. So its result is an upper bound: if this is <= 55 percent, the real game can't do more without meter.
// qa's tools/combosearch.mjs checks the same thing against the real sim.

// dash attacks come out no earlier than this many frames into a forward dash
export const DASH_LEAD = 8;
const total = (m) => m.startup + m.active + m.recovery;
export const hitsOf = (m) => (m.hits.length ? m.hits : m.projectile && m.projectile.hit && !m.projectile.fake ? [{ ...m.projectile.hit, at: m.projectile.spawnAt, len: 1 }] : []);
const reachOf = (h) => Math.max(...h.box.map((b) => b[0] + b[2]));
const motionSum = (m, from, to) => { let s = 0; for (const [a, b, vx] of m.motion) for (let t = Math.max(a, from); t <= Math.min(b, to); t++) s += vx; return s; };
export const metered = (m) => m.cost > 0 || m.kind === 'oath' || m.kind === 'super';

/** Damage of one hit at combo index idx (0-based) with the rules' scaling, minimums and counter bonus. */
export function scaledDamage(h, kind, idx, rules, counter = false) {
  const cs = rules.damage.comboScaling;
  const pct = cs[Math.min(idx, cs.length - 1)];
  const min = rules.damage.minimumPercent[kind] ?? 10;
  let d = Math.floor((h.damage * Math.max(pct, min)) / 100);
  if (counter && idx === 0) d = Math.floor((d * rules.counterHit.damagePercent) / 100);
  return d;
}

/**
 * Best route for fighter f. Options: defHalf = defender hurtbox half width (cm), startDist = closest
 * centre-to-centre distance, allowMeter = include Oath/super, maxHits = safety cap.
 * Returns { damage, route, counter }. With opts.route = [ids] (and opts.counter) it follows that route instead and
 * returns { damage, connected, route, error } (error = where it stops connecting, or null).
 */
export function bestCombo(f, rules, opts = {}) {
  const tb = (f.trait && f.trait.rules && f.trait.rules.bound) || {};
  // Stance fighters: search each stance on its own (a stance change is never a cancel), keep the worst.
  if (tb.stance && opts.vars === undefined && !opts.route) {
    let worst = null;
    for (const [i, v] of tb.stance.values.entries()) {
      // a stance may carry its own damage bonus (stance.damagePercent[i]) on top of any general one
      const tb2 = { ...tb, stance: undefined, damagePercent: (tb.damagePercent || 0) + ((tb.stance.damagePercent || [])[i] || 0) };
      const r = withTraitBound(f, rules, opts, tb2, bestRaw(f, rules, { ...opts, vars: { [tb.stance.var]: v } }, tb2));
      if (!worst || r.damage > worst.damage) worst = { ...r, stance: v };
    }
    return worst;
  }
  return withTraitBound(f, rules, opts, tb, bestRaw(f, rules, opts, tb));
}

// Trait hints in trait.rules.bound: damagePercent (worst-case trait damage bonus on every hit), bestMovePercent
// (a copy of one move at this percent, e.g. a double), extraHit (one free trap hit per combo, see bestRaw).
function withTraitBound(f, rules, opts, tb, r) {
  if (opts.route) return r;
  let d = Math.floor((r.damage * (100 + (tb.damagePercent || 0))) / 100);
  if (tb.bestMovePercent) {
    const pool = f.moves.filter((m) => hitsOf(m).length && m.kind !== 'vow' && (opts.allowMeter || !metered(m)));
    const most = Math.max(0, ...pool.map((m) => hitsOf(m).reduce((s, h) => s + h.damage, 0)));
    d += Math.floor((most * tb.bestMovePercent) / 100);
  }
  return { ...r, damage: d, raw: r.damage };
}

const inRange = (m, vars) => {
  if (!vars || !m.requires || vars[m.requires.var] === undefined) return true;
  const v = vars[m.requires.var];
  return v >= (m.requires.min ?? -Infinity) && v <= (m.requires.max ?? Infinity);
};

function bestRaw(f, rules, opts, tb) {
  const { defHalf = 30, startDist = 40, allowMeter = false, maxHits = 40, route = null, vars } = opts;
  const R = rules;
  const meterMax = R.meter.max;
  const usable = f.moves.filter((m) => hitsOf(m).length && m.kind !== 'vow' && (allowMeter || !metered(m)) && inRange(m, vars));
  // a counter stance's answer can start a combo (never part of one)
  const counterOf = (m) => (typeof m.counter.hit === 'string' ? ((f.trait && f.trait.hits) || {})[m.counter.hit] : m.counter.hit);
  if (tb.counterHit) for (const m of f.moves) if (m.counter && counterOf(m) && (allowMeter || !metered(m))) usable.push({ id: m.id + '(counter)', name: 'counter', kind: m.kind, input: m.input, from: ['stand'],
    startup: 0, active: counterOf(m).len, recovery: m.counter.recovery, starterOnly: true, hits: [{ ...counterOf(m), at: 1 }], cancel: [], chain: [], motion: [], invuln: [], armor: [], cost: 0 });
  // a trap the fighter set up earlier may hit once in any combo: a free move that links whenever the defender is stunned
  if (tb.extraHit) usable.push({ id: '(trap)', name: 'trap', kind: 'trait', input: '-', from: ['any'], startup: 0, active: 1, recovery: 0, trap: true,
    hits: [{ ...tb.extraHit, at: 1, len: 1 }], cancel: [], chain: [], motion: [], invuln: [], armor: [], cost: 0 });
  const isGrab = (m) => hitsOf(m)[0].guard === 'throw';
  const closeOf = new Map();
  for (const m of f.moves) if (m.closeWithin !== undefined) for (const fr of m.from) closeOf.set(m.input + '@' + fr, m.closeWithin);
  const variantOk = (m, d) => {
    if (m.closeWithin !== undefined) return d <= m.closeWithin;
    if (m.chainOnly) return true;
    for (const fr of m.from) { const cw = closeOf.get(m.input + '@' + fr); if (cw !== undefined) return d > cw; }
    return true;
  };
  const airTime = (vy, j) => {
    const decay = Math.max(R.juggle.minLaunchPercent, 100 - R.juggle.launchDecayPerHitPercent * j) / 100;
    const grav = (R.gravity.hitGravity * Math.min(R.juggle.maxGravityPercent, 100 + R.juggle.gravityPerHitPercent * j)) / 100;
    return Math.max(R.juggle.airHitstunMin, Math.ceil((2 * vy * decay) / grav));
  };
  const transitionDamage = (idx) => Math.floor((R.transition.damageMax * Math.max(R.damage.comboScaling[Math.min(idx, R.damage.comboScaling.length - 1)], 10)) / 100);

  // Play move m against situation st, its first hit landing `delay` frames after the previous contact.
  // st: { mode: 'ground'|'air'|'spin', stun, j, idx, flags(1 bounce, 2 splat, 4 spin, 8 transition), d, counter }
  function play(m, st, d) {
    const hs = hitsOf(m);
    if (m.projectile && !m.hits.length && st.idx > 0) {
      // a projectile appears at its offset: a defender nearer than its back edge is never touched; a still one only
      // touches a defender around where it stands (generous: the defender's width counts on both sides)
      const p = m.projectile, ox = (p.offset || [0, 0])[0];
      const back = ox + Math.min(...p.box.map((b) => b[0])), front = ox + reachOf({ box: p.box }) + (p.spread || 0) * Math.max(0, (p.count || 1) - 1);
      if (st.mode !== 'air' && d + defHalf < back) return null;
      if (!p.speed && st.mode !== 'air' && d - defHalf > front) return null;
    }
    if (st.mode !== 'air' && !m.trap) {
      if (!variantOk(m, d)) return null;
      if (m.hits.length && reachOf(hs[0]) + defHalf < d - motionSum(m, 1, hs[0].at)) return null;
    } else if (st.j + hs[0].juggle > R.juggle.limit || hs[0].juggle === 0) return null;
    let { mode, j, idx, flags } = st;
    if (m.trap) flags |= 16;
    let stun = 0, dmg = 0, lastAt = hs[0].at, dist = d - motionSum(m, 1, hs[0].at);
    for (let k = 0; k < hs.length; k++) {
      const h = hs[k];
      if (k > 0) { // later hits of the same move must still find the defender stunned
        if (h.at - lastAt > stun) break;
        if (mode === 'air' && (j + h.juggle > R.juggle.limit || h.juggle === 0)) break;
      }
      if (mode === 'air') j += h.juggle;
      const ch = st.counter && idx === 0;
      dmg += scaledDamage(h, m.kind, idx, R, ch);
      idx++; lastAt = h.at;
      let knock = h.knock;
      if (ch && knock === 'none' && h.strength === 2 && mode === 'ground' && !m.from.includes('air')) knock = R.counterHit.heavyCounterKnock;
      if (knock === 'wallsplat' && !(flags & 2)) {
        flags |= 2; mode = 'air'; j += R.wall.splatJugglePoints; stun = R.wall.splatFrames + R.wall.slideFrames;
        if (!(flags & 8)) { dmg += transitionDamage(idx); idx++; flags |= 8; }
      } else if (knock === 'bounce' && !(flags & 1)) {
        flags |= 1; mode = 'air'; j += R.bounce.bounceJugglePoints; stun = airTime(R.bounce.bounceVy, j);
        if (!(flags & 8)) { dmg += transitionDamage(idx); idx++; flags |= 8; }
      } else if (knock === 'spin' && !(flags & 4) && mode === 'ground') {
        flags |= 4; mode = 'spin'; stun = R.spin.frames;
      } else if (knock === 'hard') {
        if (!(flags & 8)) { dmg += transitionDamage(idx); idx++; flags |= 8; }
        return { dmg, st: { mode: 'end' }, lastAt };
      } else if (knock === 'launch' || (mode === 'air' && knock !== 'none') || mode === 'air') {
        const vy = h.launch[1] > 0 ? h.launch[1] : R.juggle.airDefaultLaunch[1];
        if (mode !== 'air') j += R.juggle.launcherStarts;
        mode = 'air'; stun = airTime(vy, j);
      } else if (knock !== 'none') {
        return { dmg, st: { mode: 'end' }, lastAt }; // down on the ground, a second splat/bounce/spin: combo over
      } else {
        const chBonus = ch ? R.counterHit.hitstunBonusByStrength[h.strength] : 0;
        if (mode === 'spin') { mode = 'ground'; }
        stun = h.hitstun + chBonus;
        const grow = idx > 3 ? Math.min(R.pushback.maxComboPushPercent, 100 + R.pushback.comboPushGrowth * (idx - 3)) : 100;
        dist += (h.push[0] * grow) / 100;
      }
    }
    dist -= motionSum(m, lastAt + 1, total(m));
    return { dmg, st: { mode, stun, j, idx, flags, d: Math.max(dist, startDist), counter: st.counter, spent: (st.spent || 0) + (m.cost || 0) }, lastAt };
  }

  // How m connects after `last` hit on its frame lastAt in situation st: returns the distance at m's contact, or null.
  function connect(last, lastAt, st, dContact, m) {
    if (m.starterOnly) return null;
    if (m.trap) return st.flags & 16 || st.stun < 1 ? null : dContact; // the trap needs no free attacker
    if (isGrab(m)) return null; // throws never grab a stunned fighter
    const lastAir = last.from.includes('air') && !last.from.includes('stand');
    const rem = lastAir ? (last.landing ?? R.movement.landingRecoveryAfterAirAttack) : total(last) - lastAt;
    const dashing = m.from.includes('dash') && !m.from.includes('stand');
    const f1 = hitsOf(m)[0].at + (dashing ? DASH_LEAD : 0);
    const mAir = m.from.includes('air') && !m.from.includes('stand');
    const isChain = last.cancel.includes('chain') && last.chain.includes(m.id);
    const isSpecial = mAir === lastAir && ((last.cancel.includes('special') && (m.kind === 'special' || m.kind === 'oath')) || (last.cancel.includes('super') && m.kind === 'super'));
    if ((isChain || isSpecial) && !dashing && f1 <= st.stun) return dContact; // cancel on the first frame after contact
    if (m.chainOnly || mAir || rem + f1 > st.stun) return null;
    const spare = st.stun - rem - f1; // walk or dash in with spare frames
    let close = spare * f.walk.forward;
    if (spare >= f.dash.forward[0]) close = Math.max(close, f.dash.forward[1] + (spare - f.dash.forward[0]) * f.walk.forward);
    return Math.max(st.d - close, startDist);
  }

  const memo = new Map();
  // best damage after `last` has just hit (contact on its frame lastAt), situation st
  function after(last, lastAt, st, dContact) {
    if (st.mode === 'end' || st.idx >= maxHits) return { dmg: 0, route: [] };
    const key = `${last.id}|${lastAt}|${st.mode}|${st.stun}|${st.j}|${st.idx}|${st.flags}|${Math.round(st.d / 5)}|${st.counter ? 1 : 0}|${st.spent || 0}`;
    const got = memo.get(key);
    if (got) return got;
    let best = { dmg: 0, route: [] };
    for (const m of usable) {
      if ((st.spent || 0) + (m.cost || 0) > meterMax) continue; // never more meter than the bar holds
      const d = connect(last, lastAt, st, dContact, m);
      if (d === null) continue;
      const res = play(m, st, d);
      if (!res) continue;
      const rest = after(m, res.lastAt, res.st, d);
      if (res.dmg + rest.dmg > best.dmg) best = { dmg: res.dmg + rest.dmg, route: [m.id, ...rest.route] };
    }
    memo.set(key, best);
    return best;
  }

  const starterOf = (m) => (R.damage.starterPercent[hitsOf(m)[0].strength] ?? 100) / 100;
  const projLast = (m) => ({ ...m, cancel: [], chain: [], recovery: 0, startup: 0, active: 1 });

  if (route) {
    // follow a fixed route; report how far it connects and its damage
    const byId = new Map(f.moves.map((m) => [m.id, m]));
    const m0 = byId.get(route[0]);
    if (!m0) return { damage: 0, connected: 0, route: [], error: 'unknown move ' + route[0] };
    const st0 = { mode: 'ground', stun: 0, j: 0, idx: 0, flags: 0, d: startDist, counter: !!opts.counter };
    let res = play(m0, st0, m0.hits.length ? startDist : 0);
    if (!res) return { damage: 0, connected: 0, route: [], error: route[0] + ' does not reach' };
    const firstDmg = res.dmg;
    let dmg = 0, last = m0.hits.length ? m0 : projLast(m0), lastAt = m0.hits.length ? res.lastAt : 1, dC = startDist, n = 1;
    for (const id of route.slice(1)) {
      const m = byId.get(id);
      if (!m || res.st.mode === 'end') break;
      const d = connect(last, lastAt, res.st, dC, m);
      if (d === null) break;
      const r2 = play(m, res.st, d);
      if (!r2) break;
      dmg += r2.dmg; res = r2; last = m; lastAt = r2.lastAt; dC = d; n++;
    }
    return { damage: firstDmg + Math.floor(dmg * starterOf(m0)), connected: n, route: route.slice(0, n), error: n < route.length ? `stops after ${route[n - 1]}: ${route[n]} does not connect` : null };
  }

  let best = { damage: 0, route: [], counter: false };
  for (const counter of [false, true]) {
    for (const m of usable) {
      if (m.chainOnly) continue;
      const proj = !m.hits.length;
      const st0 = { mode: 'ground', stun: 0, j: 0, idx: 0, flags: 0, d: startDist, counter };
      const res = play(m, st0, proj ? 0 : startDist);
      if (!res) continue;
      // a projectile or trap that hits from afar: the attacker may already be free (generous)
      const rest = proj ? after(projLast(m), 1, res.st, res.st.d) : after(m, res.lastAt, res.st, startDist);
      // starter scaling applies from the second hit on (generous: the whole first move counts as unscaled)
      const dmg = res.dmg + Math.floor(rest.dmg * starterOf(m));
      if (dmg > best.damage) best = { damage: dmg, route: [m.id, ...rest.route], counter };
    }
  }
  return best;
}

/** Follow one route: routeCombo(f, rules, ['c5L', '5LL', '236H']) -> { damage, connected, error }. */
export function routeCombo(f, rules, route, opts = {}) { return bestCombo(f, rules, { allowMeter: true, ...opts, route }); }
