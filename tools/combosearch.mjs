#!/usr/bin/env node
// Combo search on the real sim (owner: qa).
//   node tools/combosearch.mjs [--fighter id] [--vs id] [--beam 24] [--depth 14] [--budget 120] [--limit 55]
//                              [--starts close,right] [--counter both|on|off] [--json out.json] [--verbose]
//
// Finds the highest-damage meterless combo per fighter by searching links, chains, cancels,
// jump-ins, dashes and juggles over the fighter data, running the real simulation. save/restore
// make every branch cheap: each node of the search is a saved sim state taken on the frame a hit
// of the combo connected.
//
// A combo is only counted while it is real: the training dummy is set to guard everything once the first
// hit lands, so any gap is blocked and ends that branch. Moves that cost meter are never
// pressed, and a branch dies if any move started by the attacker spent meter.
//
// Fails (exit 1) when any combo does more than --limit percent (default 55) of the opponent's health,
// and prints the route.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadEngine, loadFighterJson, loadRules, loadStage, prepare, now, errText } from '../tests/qa/lib.mjs';
import { parseInput, inputFrames, dirBits } from '../tests/qa/notation.mjs';

// Frames after a hit before the next input starts. Small ones cancel during hitstop; with the 8-frame
// buffer and 5-frame link window, a few points cover links; larger ones time juggles.
const CANCEL_DELAYS = [0, 2, 4, 6, 9, 12, 16, 20, 25, 30, 36];
const JUMP_WAITS = [4, 8, 12, 16, 20];

export async function setup() {
  const engine = await loadEngine();
  if (!engine.ok) throw new Error(`engine not ready: ${[...engine.missing, ...engine.errors].join('; ')}`);
  const fighters = loadFighterJson();
  if (!fighters.length) throw new Error('no data/fighters/*.json yet');
  const P = prepare(engine, fighters.map((f) => f.json), loadRules(), loadStage());
  return { engine, fighters: P.fightersJson, compiled: P.fighters, rules: P.rules, stage: P.stage };
}

function moveActions(fj, facing, { starter }) {
  const acts = [];
  fj.moves.forEach((mv, index) => {
    if (!mv || (mv.cost | 0) > 0) return;
    if (mv.kind === 'vow' || mv.kind === 'oath' || mv.kind === 'super') return;
    if (mv.kind === 'throw' && !starter) return;
    const p = parseInput(mv.input);
    if (p.error) return;
    if (p.pair) return; // pairs are oath versions
    if (p.air) {
      for (const jd of starter ? [9, 8] : [9]) for (const w of JUMP_WAITS) {
        const press = inputFrames(mv.input.slice(2), facing);
        if (!press) continue;
        const seq = [dirBits(jd, facing)];
        for (let i = 1; i < w; i++) seq.push(0);
        acts.push({ index, id: mv.id, label: `jump${jd === 9 ? ' forward' : ''} +${w} ${mv.input}`, seq: seq.concat(press), air: true });
      }
      return;
    }
    const seq = inputFrames(mv.input, facing);
    if (!seq) return;
    acts.push({ index, id: mv.id, label: mv.input, seq });
    if (mv.kind === 'normal' || mv.kind === 'command') {
      const f = dirBits(6, facing);
      for (const w of starter ? [6, 12] : [8]) {
        const dash = [f, 0, f];
        for (let i = 0; i < w; i++) dash.push(0);
        acts.push({ index, id: mv.id, label: `66 +${w} ${mv.input}`, seq: dash.concat(seq) });
      }
    }
  });
  return acts;
}

// One search for attacker a (player 0) against defender d (player 1).
export function searchPair(ctx, a, d, opts = {}) {
  const o = { beam: 24, depth: 14, budget: 120, starts: ['close', 'right'], counter: 'both', verbose: false, ...opts };
  const { engine, fighters, compiled, rules, stage } = ctx;
  const { createMatch, step, save, restore, snapshotSize, setOption, resetPositions } = engine.sim;
  const { createView, fillView } = engine.view;
  const E = engine.events;
  const view = createView();
  const results = [];
  const t0 = now();
  let sims = 0, steps = 0;
  const why = o.why || null; // optional tally of why branches end (debugging)

  for (const startName of o.starts) for (const ch of o.counter === 'both' ? [false, true] : [o.counter === 'on']) {
    const m = createMatch({ fighters: [compiled[a], compiled[d]], rules, stage, seed: 1, mode: 'training' });
    const size = snapshotSize(m);
    setOption(m, 'infiniteHealth', false);
    setOption(m, 'infiniteMeter', false);
    // The dummy does not guard until the first hit lands, then guards everything it can (any gap is blocked).
    // ('after-first' would do this, but the sim clears the idle timer before it reads it, so it guards the
    // first hit too; reported to sim.)
    setOption(m, 'dummyGuard', 'none');
    setOption(m, 'counterHitAll', ch);
    // get to the fight
    for (let i = 0; i < 600; i++) { fillView(m, view); if (view.phase === 'fight') break; step(m, 0, 0); }
    resetPositions(m, startName);
    for (let i = 0; i < 30; i++) step(m, 0, 0);
    fillView(m, view);
    const facing = view.p[0].facing >= 0 ? 1 : -1;
    const healthMax = view.p[1].healthMax || fighters[d].health;
    const rootBuf = new Int32Array(size);
    save(m, rootBuf);
    const starters = moveActions(fighters[a], facing, { starter: true });
    const followups = moveActions(fighters[a], facing, { starter: false });
    const work = new Int32Array(size);
    const deadline = t0 + o.budget * 1000;

    // Runs one action from a saved state. Returns a child node or null.
    function tryAction(fromBuf, act, delay, baseHits, keep) {
      restore(m, fromBuf);
      sims++;
      fillView(m, view);
      let cancelled = false, started = false, frame = 0;
      const total = delay + act.seq.length + 70;
      for (frame = 0; frame < total; frame++) {
        const k = frame - delay;
        const bits = k >= 0 && k < act.seq.length ? act.seq[k] : 0;
        step(m, bits, 0); steps++;
        const ev = m.events;
        let hit = false, dead = false;
        for (let i = 0; i < ev.count; i++) {
          const t = ev.data[i * 8], pl = ev.data[i * 8 + 2];
          if (t === E.MOVE_START && pl === 0) {
            if (ev.data[i * 8 + 7]) dead = true; // spent meter
            if (ev.data[i * 8 + 3] === act.index) { started = true; cancelled = ev.data[i * 8 + 6] === 1; }
            else if (k >= 0 && !started) dead = true; // a different move came out
          } else if (t === E.BLOCK && pl === 0) dead = true;
          else if (t === E.PERFECT_GUARD && pl === 1) dead = true;
          else if (t === E.HIT && pl === 0 && started) hit = true;
        }
        if (dead) { if (why) why.dead = (why.dead || 0) + 1; return null; }
        fillView(m, view);
        if (baseHits > 0 && view.p[0].combo === 0) { if (why) why.drop = (why.drop || 0) + 1; return null; } // combo dropped
        if (hit) {
          if (view.p[0].combo <= baseHits) { if (why) why.reset = (why.reset || 0) + 1; return null; }
          if (baseHits === 0) setOption(m, 'dummyGuard', 'all'); // from the first hit on, every gap is blocked
          let buf = null;
          if (keep) { buf = new Int32Array(size); save(m, buf); }
          return { buf, hits: view.p[0].combo, dmg: healthMax - view.p[1].health, cancelled, delay, act, key: keyOf(view) };
        }
        if (!started && k > act.seq.length + 10) { if (why) why.never = (why.never || 0) + 1; return null; } // never came out
      }
      if (why) why.nohit = (why.nohit || 0) + 1;
      return null;
    }
    // Lets the current node play out with no more input; returns the final damage.
    function settle(buf) {
      restore(m, buf);
      let best = 0;
      for (let i = 0; i < 240; i++) {
        step(m, 0, 0); steps++;
        fillView(m, view);
        best = Math.max(best, healthMax - view.p[1].health);
        if (view.p[0].combo === 0 && i > 2) break;
        if (view.p[1].health <= 0) break;
      }
      return best;
    }
    function keyOf(v) {
      const p0 = v.p[0], p1 = v.p[1];
      return `${p0.move}|${p0.moveFrame}|${Math.round(p0.x * 100)}|${Math.round(p1.x * 100)}|${Math.round(p1.y * 100)}|${Math.round(p1.vy * 1000)}|${p1.hitstun}|${p0.juggle}|${p1.juggle}|${p0.combo}|${p1.health}|${p1.knockdown}`;
    }

    let best = { dmg: 0, node: null };
    let beam = [];
    // depth 0: starters from the root
    const seen = new Set();
    for (const act of starters) {
      const c = tryAction(rootBuf, act, 0, 0, true);
      if (!c || seen.has(c.key)) continue;
      seen.add(c.key);
      c.parent = null; c.depth = 1;
      beam.push(c);
    }
    let depth = 1, timedOut = false;
    const score = (n) => { n.final = n.final ?? settle(n.buf); return n.final; };
    for (const n of beam) if (score(n) > best.dmg) best = { dmg: n.final, node: n };
    beam.sort((x, y) => y.final - x.final);
    beam = beam.slice(0, o.beam);
    while (beam.length && depth < o.depth) {
      const next = [];
      const seenD = new Set();
      for (const node of beam) {
        if (now() > deadline) { timedOut = true; break; }
        for (const act of followups) for (const dl of CANCEL_DELAYS) {
          const c = tryAction(node.buf, act, dl, node.hits, false);
          if (!c || seenD.has(c.key)) continue;
          seenD.add(c.key);
          c.parent = node; c.depth = depth + 1;
          next.push(c);
        }
      }
      if (!next.length) break;
      // rank by damage so far; rebuild the saved state only for the ones we keep, then settle them
      // Half the beam goes to the most damage so far, half to the longest combos (a big ender such as a
      // knockdown special scores well but cannot be extended; long strings keep the search going).
      next.sort((x, y) => y.dmg - x.dmg || y.hits - x.hits);
      const byDmg = next.slice(0, Math.ceil(o.beam / 2));
      // the other half: longest first, normals and commands (still cancellable) before specials, and at most
      // two nodes per last move so one ender cannot fill it
      const open = (n) => { const k = fighters[a].moves[n.act.index].kind; return k === 'normal' || k === 'command' || k === 'air' ? 1 : 0; };
      const rest = next.slice(byDmg.length).sort((x, y) => y.hits - x.hits || open(y) - open(x) || y.dmg - x.dmg);
      const perMove = new Map();
      const varied = [];
      for (const n of rest) { const c = perMove.get(n.act.id) || 0; if (c < 2) { varied.push(n); perMove.set(n.act.id, c + 1); } }
      const pick = byDmg.concat(varied);
      const parents = beam;
      beam = [];
      for (const n of pick) {
        if (beam.length >= o.beam) break;
        const again = tryAction(n.parent.buf, n.act, n.delay, n.parent.hits, true);
        if (!again) continue;
        n.buf = again.buf;
        beam.push(n);
      }
      for (const n of parents) n.buf = null; // parents are done: keep only the route metadata
      for (const n of beam) if (score(n) > best.dmg) best = { dmg: n.final, node: n };
      beam.sort((x, y) => y.final - x.final);
      depth++;
      if (o.verbose) console.log(`  ${fighters[a].id} vs ${fighters[d].id} ${startName}${ch ? ' counter' : ''} depth ${depth}: ${next.length} children, best ${best.dmg}`);
      if (timedOut) break;
    }
    const route = [];
    for (let n = best.node; n; n = n.parent) route.unshift(n);
    results.push({
      attacker: fighters[a].id, defender: fighters[d].id, start: startName, counter: ch,
      damage: best.dmg, healthMax, percent: (100 * best.dmg) / healthMax,
      hits: route.length ? route[route.length - 1].hits : 0,
      route: route.map((n, i) => ({ move: n.act.id, input: n.act.label, delay: n.delay, how: i === 0 ? 'start' : n.cancelled ? 'cancel' : 'link' })),
      text: routeText(route),
      depthReached: depth, timedOut, depthLimited: depth >= o.depth && beam.length > 0,
    });
  }
  return { results, sims, steps, ms: now() - t0 };
}

export function routeText(route) {
  return route.map((n, i) => {
    if (i === 0) return n.act.label;
    if (n.cancelled) return `> ${n.act.label}${n.delay ? ` (+${n.delay})` : ''}`;
    return `, ${n.act.label} (+${n.delay})`;
  }).join(' ').replace(/ ,/g, ',');
}

async function main() {
  const argv = process.argv.slice(2);
  const opt = { beam: 24, depth: 14, budget: 120, limit: 55, starts: 'close,right', counter: 'both', fighter: '', vs: '', json: '', verbose: false };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    if (!(k in opt)) { console.error(`unknown option ${argv[i]}`); process.exit(2); }
    if (typeof opt[k] === 'boolean') opt[k] = true;
    else opt[k] = typeof opt[k] === 'number' ? Number(argv[++i]) : argv[++i];
  }
  let ctx;
  try { ctx = await setup(); } catch (e) { console.log(`FAIL combo search could not start: ${errText(e)}`); console.log('0 passed, 1 failed'); process.exit(1); }
  const ids = ctx.fighters.map((f) => f.id);
  const atk = opt.fighter ? [ids.indexOf(opt.fighter)] : ids.map((_, i) => i);
  const def = opt.vs ? [ids.indexOf(opt.vs)] : ids.map((_, i) => i);
  if (atk.includes(-1) || def.includes(-1)) { console.error(`unknown fighter; have ${ids.join(', ')}`); process.exit(2); }
  const all = [];
  let passed = 0, failed = 0;
  console.log(`combo search: beam ${opt.beam}, depth ${opt.depth}, budget ${opt.budget} s per pairing, starts ${opt.starts}, counter ${opt.counter}, limit ${opt.limit}%`);
  for (const a of atk) {
    let top = null;
    for (const d of def) {
      let r;
      try { r = searchPair(ctx, a, d, { ...opt, starts: opt.starts.split(',') }); } catch (e) {
        console.log(`FAIL ${ids[a]} vs ${ids[d]}: search crashed: ${errText(e)}`); failed++; continue;
      }
      console.log(`  ${ids[a]} vs ${ids[d]}: ${r.sims} branches, ${r.steps} sim frames, ${(r.ms / 1000).toFixed(1)} s`);
      for (const x of r.results) {
        all.push(x);
        console.log(`    ${x.start}${x.counter ? ' counter-hit' : ''}: ${x.damage} (${x.percent.toFixed(1)}%) ${x.hits} hits${x.timedOut ? ' [stopped at time budget]' : ''}${x.depthLimited ? ' [hit depth limit: may go further]' : ''}: ${x.text || '(nothing landed)'}`);
        if (!top || x.percent > top.percent) top = x;
      }
    }
    if (!top) continue;
    const name = `${ids[a]}: best meterless combo ${top.percent.toFixed(1)}% (${top.damage} on ${top.defender}, ${top.start}${top.counter ? ', counter hit' : ''}) under ${opt.limit}%`;
    if (top.percent > opt.limit) { failed++; console.log(`FAIL ${name}: ${top.text}`); }
    else if (top.damage === 0) { failed++; console.log(`FAIL ${ids[a]}: the search landed no hit at all (inputs or setup broken?)`); }
    else { passed++; console.log(`ok ${name}`); console.log(`   route: ${top.text}`); }
    const deep = all.filter((x) => x.attacker === ids[a] && x.depthLimited);
    if (deep.length) console.log(`   note: ${deep.length} search(es) reached the depth limit still finding hits; raise --depth to be sure there is no loop`);
  }
  if (opt.json) writeFileSync(opt.json, JSON.stringify(all, null, 2));
  console.log(`${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
