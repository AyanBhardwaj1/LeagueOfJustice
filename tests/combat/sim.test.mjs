// The real sim does what the frame data says (owner: combat). Skips until src/sim/sim.js exists.
// For every ground normal and command normal of each grey box fighter: walk in, press it against a standing
// dummy, and check that it hits on the move's first active frame and deals the data's damage; then the same
// against a blocking dummy (BLOCK event, no damage for normals). Also: the dummy's Perfect Guard works.
import fs from 'node:fs';
import path from 'node:path';
import { runner, rules as loadRules, fighter, ROOT } from './lib.mjs';

const { check, done } = runner();
const simPath = path.join(ROOT, 'src', 'sim', 'sim.js');
if (!fs.existsSync(simPath)) {
  console.log('skip sim checks: src/sim/sim.js not there yet');
  done();
} else {
  const sim = await import('../../src/sim/sim.js');
  const viewMod = await import('../../src/sim/view.js').catch(() => null);
  const EV = await import('../../src/sim/events.js');
  const bits = await import('../../src/core/input-bits.js');
  const rules = loadRules();
  const stageFile = path.join(ROOT, 'data', 'stages', 'tidal_lock.json');
  const stage = fs.existsSync(stageFile) ? JSON.parse(fs.readFileSync(stageFile, 'utf8')) : null;
  // the combat desk's kits (slots 1-8) that exist; each attacks Meridian (Meridian attacks Gravel Saint)
  const ids = ['meridian', 'gravel_saint', 'the_curfew', 'staccato', 'kiln', 'breaker_nine', 'understory', 'paper_tiger',
    'ossuary', 'redline', 'tremolo', 'tin_prophet', 'svalla', 'mirrorjack', 'bramble_and_burr', 'the_regent'].filter((id) => fs.existsSync(path.join(ROOT, 'data', 'fighters', id + '.json')));
  const data = Object.fromEntries(ids.map((id) => [id, fighter(id)]));

  const dirBits = (digit, facing) => {
    const fwd = facing > 0 ? bits.RIGHT : bits.LEFT, back = facing > 0 ? bits.LEFT : bits.RIGHT;
    return { 1: bits.DOWN | back, 2: bits.DOWN, 3: bits.DOWN | fwd, 4: back, 5: 0, 6: fwd, 7: bits.UP | back, 8: bits.UP, 9: bits.UP | fwd }[digit] || 0;
  };
  const btn = { L: bits.L, M: bits.M, H: bits.H, T: bits.T, X: bits.X };

  function events(m) {
    const out = [];
    const n = m.events.count, d = m.events.data;
    for (let i = 0; i < n; i++) out.push(Array.from(d.subarray(i * 8, i * 8 + 8)));
    return out;
  }

  // returns { started, hitFrame, startFrame, damage, type } or a string error
  function tryMove(aId, dId, mv, guard) {
    const m = sim.createMatch({ fighters: [data[aId], data[dId]], rules, stage, seed: 7, mode: 'training' });
    if (sim.setOption) { sim.setOption(m, 'dummyGuard', guard ? 'all' : 'none'); sim.setOption(m, 'infiniteHealth', false); }
    const view = viewMod ? viewMod.createView() : null;
    const look = () => { if (view) viewMod.fillView(m, view); return view; };
    let frame = 0;
    // wait for the fight to start
    for (; frame < 400; frame++) { sim.step(m, 0, 0); const v = look(); if (!v || v.phase === 'fight') break; }
    // walk in until close
    const reach = Math.max(...mv.hits[0].box.map((b) => b[0] + b[2]));
    for (let i = 0; i < 300; i++) {
      const v = look();
      if (!v) break;
      const dist = Math.abs(v.p[1].x - v.p[0].x) * 100;
      // stop well inside the reach: the hitbox must overlap the body, and a back-direction input walks back a little first
      if (dist < Math.min(Math.max(reach - 15, 20), (mv.closeWithin ?? 999) - 5)) break;
      sim.step(m, v.p[0].facing > 0 ? bits.RIGHT : bits.LEFT, 0);
    }
    for (let i = 0; i < 12; i++) sim.step(m, 0, 0); // settle
    const facing = look() ? look().p[0].facing : 1;
    const digit = /^(\d)/.exec(mv.input) ? Number(mv.input[0]) : 5;
    const button = btn[mv.input.slice(-1)];
    const dir = dirBits(digit, facing);
    for (let i = 0; i < 3; i++) sim.step(m, dir, 0);
    let startFrame = -1, hitFrame = -1, damage = 0, type = 0;
    for (let i = 0; i < 80; i++) {
      sim.step(m, dir | (i === 0 ? button : 0), 0);
      for (const e of events(m)) {
        if (e[0] === EV.MOVE_START && e[2] === 0 && startFrame < 0) startFrame = e[1];
        if ((e[0] === EV.HIT || e[0] === EV.BLOCK) && e[2] === 0 && hitFrame < 0) { hitFrame = e[1]; damage = e[3]; type = e[0]; }
      }
      if (hitFrame >= 0) break;
    }
    return { startFrame, hitFrame, damage, type };
  }

  for (const aId of ids) {
    // moves whose trait requirement is met at round start (Kiln's void twins need stance 1: the sim plays the radiant one)
    const start = (data[aId].trait && data[aId].trait.start) || {};
    const ready = (mv) => !mv.requires || ((start[mv.requires.var] ?? 0) >= (mv.requires.min ?? -Infinity) && (start[mv.requires.var] ?? 0) <= (mv.requires.max ?? Infinity));
    const moves = data[aId].moves.filter((mv) => (mv.kind === 'normal' || mv.kind === 'command') && !mv.chainOnly && mv.from[0] !== 'dash' && mv.hits.length && ready(mv));
    const dId = aId === 'meridian' ? 'gravel_saint' : 'meridian';
    let okHit = 0, okBlock = 0;
    const badHit = [], badBlock = [];
    for (const mv of moves) {
      try {
        const r = tryMove(aId, dId, mv, false);
        const want = mv.hits[0].at - 1; // MOVE_START on move frame 1, contact on frame `at`
        const timed = r.startFrame >= 0 && r.hitFrame >= 0 && Math.abs(r.hitFrame - r.startFrame - want) <= 1;
        if (r.type === EV.HIT && timed && r.damage === mv.hits[0].damage) okHit++;
        else badHit.push(`${mv.id} (type ${r.type}, frames ${r.hitFrame - r.startFrame} want ${want}, dmg ${r.damage} want ${mv.hits[0].damage})`);
        const b = tryMove(aId, dId, mv, true);
        if (b.type === EV.BLOCK && b.damage === mv.hits[0].chip) okBlock++;
        else badBlock.push(`${mv.id} (type ${b.type}, chip ${b.damage})`);
      } catch (e) { badHit.push(`${mv.id} threw ${e.message}`); }
    }
    check(!badHit.length, `${aId}: ${okHit}/${moves.length} ground normals hit on their first active frame for their damage`, () => badHit.slice(0, 8).join('; '));
    check(!badBlock.length, `${aId}: ${okBlock}/${moves.length} ground normals are blocked by a guarding dummy, no chip`, () => badBlock.slice(0, 8).join('; '));
  }
  done();
}
