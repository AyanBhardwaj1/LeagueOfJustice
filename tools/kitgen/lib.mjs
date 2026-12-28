// Authoring helpers for fighter JSON (scratch; the JSON files are the source of truth).
export const STOP = [5, 7, 10, 11, 14];
export const BSTOP = [4, 6, 8, 9, 10];
export const METER = [[20, 10], [40, 20], [60, 30], [80, 40], [0, 0]];

// h(at, len, box(es), damage, guard, hitstun, blockstun, opts)
export function h(at, len, box, damage, guard, hitstun, blockstun, o = {}) {
  const strength = o.s ?? (damage >= 800 ? 2 : damage >= 450 ? 1 : 0);
  const boxes = Array.isArray(box[0]) ? box : [box];
  return {
    at, len, box: boxes, damage, chip: o.chip ?? 0, guard,
    hitstun, blockstun, hitstop: o.stop ?? STOP[strength],
    push: o.push ?? [[10, 14], [14, 18], [18, 24], [20, 26], [30, 40]][strength],
    knock: o.knock ?? 'none', launch: o.launch ?? [0, 0],
    juggle: o.juggle ?? (strength >= 2 ? 2 : 1),
    meter: o.meter ?? METER[strength], strength,
  };
}

// m(id, name, kind, input, from, startup, active, recovery, hits, extra)
export function m(id, name, kind, input, from, startup, active, recovery, hits, x = {}) {
  const mv = {
    id, name, kind, input, from: Array.isArray(from) ? from : [from],
    startup, active, recovery, hits,
    cancel: x.cancel ?? [], chain: x.chain ?? [],
    motion: x.motion ?? [], invuln: x.invuln ?? [], armor: x.armor ?? [],
    cost: x.cost ?? (kind === 'oath' ? 1000 : kind === 'super' ? 4000 : 0),
    projectile: x.projectile ?? null,
    onHit: 0, onBlock: 0,
    anim: x.anim,
  };
  for (const k of ['closeWithin', 'chainOnly', 'hold', 'throw', 'tags', 'requires', 'landing', 'until', 'hurtExtra', 'note', 'vow', 'group', 'version', 'followOnHit', 'feint', 'counter', 'fx']) {
    if (x[k] !== undefined) mv[k] = x[k];
  }
  if (!mv.anim) throw new Error('anim missing on ' + id);
  // Limb hurtbox: the striking limb is hittable from the first active frame to midway through recovery.
  if (mv.hurtExtra === undefined && hits.length && kind !== 'throw' && !(x.throw)) {
    const hb = hits[0].box[0];
    const from = startup + 1, to = Math.min(startup + active + Math.ceil(recovery / 2), startup + active + recovery);
    const shrink = Math.min(12, Math.floor(hb[2] / 3));
    if (hb[0] > 0 && hb[2] - shrink > 4) mv.hurtExtra = [[from, to, hb[0], hb[1], hb[2] - shrink, hb[3]]];
  }
  return mv;
}

// specials: build L/M/H + Oath from a per-version function
export function special(group, name, motion, build, oathPair = 'LM') {
  const out = [];
  for (const b of ['L', 'M', 'H']) {
    const mv = build(b);
    mv.group = group; mv.version = b;
    out.push(mv);
  }
  const o = build('O');
  o.group = group; o.version = 'oath';
  out.push(o);
  return out;
}

// one-hit move shorthand: one(id, name, kind, input, from, [st, ac, re], [dmg, guard, hitstun, blockstun], box, hitOpts, moveOpts)
export function one(id, name, kind, input, from, f, d, box, ho = {}, mo = {}) {
  const [st, ac, re] = f;
  return m(id, name, kind, input, from, st, ac, re, [h(st + 1, ho.len ?? ac, box, d[0], d[1], d[2], d[3], ho)], mo);
}
// L/M/H + Oath group: fn(b) returns a move for b in 'L','M','H','O'
export function group(name, fn) {
  return ['L', 'M', 'H', 'O'].map((b) => { const mv = fn(b); mv.group = name; mv.version = b === 'O' ? 'oath' : b; return mv; });
}
export const pick = (b, o) => o[b];

// Tag moves with render effect names (src/render/kitfx.js EFFECTS / PROJ). rules: [[regex on move id, fx or null, projectile fx or null]];
// the first rule whose regex matches a move wins.
export function applyFx(moves, rules) {
  for (const mv of moves) for (const [re, fx, pfx] of rules) {
    if (!re.test(mv.id)) continue;
    if (fx) mv.fx = fx;
    if (pfx && mv.projectile) mv.projectile.fx = pfx;
    break;
  }
  return moves;
}
