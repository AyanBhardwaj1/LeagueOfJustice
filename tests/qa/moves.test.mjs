// Every move of every fighter, in the real sim (owner: qa; sim owner: sim, data owner: combat).
//   node tests/qa/moves.test.mjs [--fighter meridian] [--move 236H] [--verbose]
// Brief section 11: "Every move of every fighter: hits, blocks, whiffs, cancels as the data says".
// For each move (training mode, the other fighter as the dummy):
//   comes out   its input, from its state (stand, crouch, air, dash), starts this move (MOVE_START)
//   timing      first active frame is startup+1; a whiffed ground move lasts startup+active+recovery
//   whiff       far away: no hit, no block, a WHIFF event
//   hit         point blank, dummy not guarding: a hit lands exactly when the view's hit boxes touch the
//               dummy's hurt boxes; first hit damage and strength as the data says
//   block       dummy guarding: blocked (unblockable and throws are not), chip as the data says
//   advantage   frames between the attacker and the dummy being free again = onHit / onBlock
//   guard       low hits a standing guard, overhead hits a crouching guard, mid is blocked both ways
//   cancels     on hit, every chain target and (if listed) a special and a super cancel the move;
//               a move that does not list "special" cannot be cancelled into one
// Boxes that never touch the dummy at point blank (anti-airs, far pokes) are listed, not failed.
import { readdirSync, readFileSync } from 'node:fs';
import { createReport, args, loadEngine, loadFighterJson, loadRules, loadStage, prepare, errText, BITS } from './lib.mjs';
import { parseInput, inputFrames, dirBits } from './notation.mjs';

const A = args({ fighter: '', move: '', verbose: false });
const R = createReport();
// feints (contract section 4: T during `feint` startup frames cancels the move) are judged once the sim has code for them
const FEINT_CODE = (() => {
  try {
    const dir = new URL('../../src/sim/', import.meta.url);
    const files = readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.js'));
    return files.some((f) => /feint/i.test(readFileSync(new URL(String(f), dir), 'utf8')));
  } catch { return true; }
})();
const FREE = new Set(['idle', 'walkF', 'walkB', 'crouch', 'guard', 'guardCrouch']);

const engine = await loadEngine();
const fj = loadFighterJson();
if (!engine.ok || !fj.length) {
  if (engine.errors.length) for (const e of engine.errors) R.fail('engine modules import', e);
  else R.skip('every move', `not built yet: ${[...engine.missing, ...(fj.length ? [] : ['data/fighters/*.json'])].join(', ')}`);
  R.done();
} else {
  try { run(); } catch (e) { R.fail('moves test', errText(e)); }
  R.done();
}

function run() {
  const { createMatch, step, save, restore, snapshotSize, setOption, resetPositions } = engine.sim;
  const { createView, fillView } = engine.view;
  const E = engine.events;
  const need = ['setOption', 'resetPositions'].filter((k) => typeof engine.sim[k] !== 'function');
  if (need.length) { R.fail('src/sim/sim.js exports the training hooks', `missing ${need.join(', ')}`); return; }
  const P = prepare(engine, fj.map((f) => f.json), loadRules(), loadStage());
  const ids = P.fightersJson.map((f) => f.id);
  const view = createView();

  for (let a = 0; a < ids.length; a++) {
    if (A.fighter && ids[a] !== A.fighter) continue;
    const d = ids.length > 1 ? (a + 1) % ids.length : a;
    const F = P.fightersJson[a];
    const m = createMatch({ fighters: [P.fighters[a], P.fighters[d]], rules: P.rules, stage: P.stage, seed: 1, mode: 'training' });
    for (let i = 0; i < 900; i++) { fillView(m, view); if (view.phase === 'fight') break; step(m, 0, 0); }
    fillView(m, view);
    if (view.phase !== 'fight') { R.fail(`${F.id}: training match reaches the fight`, `phase ${view.phase} after 900 frames`); continue; }
    const base = new Int32Array(snapshotSize(m));
    save(m, base);
    const indexOf = (id) => F.moves.findIndex((x) => x.id === id);

    // ---- one scenario: returns a trace of what happened
    function scenario(mi, o) {
      const mv = F.moves[mi];
      restore(m, base);
      setOption(m, 'infiniteMeter', true);
      setOption(m, 'infiniteHealth', true);
      setOption(m, 'counterHitAll', false);
      setOption(m, 'dummyGuard', o.guard || 'none');
      resetPositions(m, o.layout || 'close');
      // player 2 guards with the Guard button (held from before the move, so its Perfect Guard try has expired):
      // holding back would also walk away from short moves; the guard level rules are the same
      const p2bits = o.p2 === 'stand' ? BITS.G : o.p2 === 'crouch' ? (BITS.G | BITS.DOWN) : o.p2 === 'back' ? BITS.RIGHT : o.p2 === 'downback' ? (BITS.RIGHT | BITS.DOWN) : o.p2 === 'crouchOnly' ? BITS.DOWN : 0;
      for (let i = 0; i < 40; i++) step(m, 0, p2bits);
      // a move gated on a trait variable: the variable is set just before the input (sim's training traitVar option)
      if (mv.requires && mv.requires.var) setOption(m, 'traitVar', { player: 0, name: mv.requires.var, value: needed(mv.requires) });
      fillView(m, view);
      const facing = view.p[0].facing >= 0 ? 1 : -1;
      const p = parseInput(mv.input);
      const seq = [];
      const from = mv.from || ['stand'];
      if (from.includes('air') && p.air) {
        seq.push(dirBits(8, facing));
        const wait = ((F.jump && F.jump.prejump) || 4) + (o.airWait || 8);
        for (let i = 0; i < wait; i++) seq.push(0);
        seq.push(...inputFrames(mv.input.slice(2), facing));
      } else if (from.includes('dash') && !from.includes('stand') && !from.includes('crouch')) {
        const f = dirBits(6, facing);
        seq.push(f, 0, f, 0, 0, 0);
        seq.push(...inputFrames(mv.input, facing));
      } else if (from.includes('crouch') && !from.includes('stand') && p.dir > 3 && !p.motion && !p.charge) {
        seq.push(BITS.DOWN, BITS.DOWN, BITS.DOWN);
        seq.push(...inputFrames(mv.input, facing).map((b) => b | BITS.DOWN));
      } else {
        if (from.includes('crouch') && !from.includes('stand')) seq.push(BITS.DOWN, BITS.DOWN);
        seq.push(...inputFrames(mv.input, facing));
      }
      if (mv.hold) { // hold moves stay active while the button is held: hold it through startup and some active frames
        let k = seq.length - 1; while (k > 0 && !seq[k]) k--;
        const held = seq[k];
        seq.splice(k + 1, 0, ...new Array((mv.startup | 0) + 6).fill(held));
      }
      const tr = { started: -1, startedOther: -1, otherId: '', firstActive: -1, firstActiveFrame: -1, endFrame: -1, hits: [], blocks: [], whiff: false,
        overlap: -1, cancelStarted: -1, cancelFlag: -1, freeA: -1, freeD: -1, lastHitFrame: -1, lastAdv: null, boxes: null, maxMoveFrame: 0, facing,
        dist: Math.round(Math.abs(view.p[1].x - view.p[0].x) * 100), p2hits: [], spawned: 0, pressed: -1, pushX0: null, pushSide: 0, pushSign: 0 };
      const total = (mv.startup | 0) + (mv.active | 0) + (mv.recovery | 0);
      const limit = seq.length + total + 200;
      let follow = null, followAt = -1, pressNow = false, p2From = -1;
      const firstPress = seq.findIndex((b) => b !== 0);
      for (let f = 0; f < limit; f++) {
        let bits = f < seq.length ? seq[f] : 0;
        if (follow && f >= followAt && f - followAt < follow.length) bits = follow[f - followAt];
        // crouching starter into a crouching chain: keep the starter's direction held (letting go and pressing down
        // again is a 22 motion, and 3 -> 2 -> 3 is a 623 by the forgiving motion rules)
        if (o.holdDir && f >= firstPress && (!follow || f < followAt + follow.length) && !(bits & (BITS.DOWN | BITS.UP | BITS.LEFT | BITS.RIGHT))) bits |= o.holdDir;
        if (pressNow) { bits |= o.pressAt.bits; pressNow = false; tr.pressed = f; }
        let b2 = p2bits;
        if (p2From >= 0 && f >= p2From && f - p2From < o.p2At.seq.length) b2 = o.p2At.seq[f - p2From];
        step(m, bits, b2);
        const ev = m.events;
        for (let i = 0; i < ev.count; i++) {
          const t = ev.data[i * 8], pl = ev.data[i * 8 + 2];
          if (t === E.MOVE_START && pl === 0) {
            const idx = ev.data[i * 8 + 3];
            if (tr.started < 0) { if (idx === mi) tr.started = f; else if (tr.startedOther < 0) { tr.startedOther = f; tr.otherId = (F.moves[idx] || {}).id || `#${idx}`; } }
            else if (o.cancelTo !== undefined && idx === o.cancelTo && tr.cancelStarted < 0) { tr.cancelStarted = f; tr.cancelFlag = ev.data[i * 8 + 6]; }
            else if (o.cancelTo !== undefined && idx !== mi && tr.cancelStarted < 0 && tr.cancelOther === undefined) tr.cancelOther = { f, id: (F.moves[idx] || {}).id, kind: (F.moves[idx] || {}).kind, flag: ev.data[i * 8 + 6] };
          } else if (t === E.HIT && pl === 0) { tr.hits.push({ f, dmg: ev.data[i * 8 + 3], str: ev.data[i * 8 + 4], flags: ev.data[i * 8 + 5] }); tr.lastHitFrame = f; }
          else if (t === E.HIT && pl === 1) tr.p2hits.push(f);
          else if (t === E.PROJECTILE_SPAWN && pl === 0) tr.spawned++;
          else if (t === E.BLOCK && pl === 0) { tr.blocks.push({ f, chip: ev.data[i * 8 + 3], str: ev.data[i * 8 + 4] }); tr.lastHitFrame = f; }
          else if (t === E.PERFECT_GUARD && pl === 1) tr.blocks.push({ f, chip: 0, perfect: true });
          else if (t === E.WHIFF && pl === 0) tr.whiff = true;
        }
        fillView(m, view);
        const p0 = view.p[0], p1 = view.p[1];
        if (tr.started >= 0 && p0.move === mv.id) {
          if (o.pressAt && tr.pressed < 0 && !pressNow && p0.moveFrame === o.pressAt.frame) pressNow = true;
          if (o.p2At && p2From < 0 && p0.moveFrame === o.p2At.frame) p2From = f + 1;
          if (p0.moveFrame > tr.maxMoveFrame) tr.maxMoveFrame = p0.moveFrame;
          if (p0.movePhase === 'active' && tr.firstActive < 0) {
            tr.firstActive = p0.moveFrame; tr.firstActiveFrame = f;
            tr.boxes = { n: p0.nHit, hit: Array.from(p0.hit.subarray(0, 4 * p0.nHit)), x: p0.x, y: p0.y, facing: p0.facing };
          }
          if (tr.overlap < 0 && p0.nHit > 0) {
            for (let h = 0; h < p0.nHit && tr.overlap < 0; h++) for (let k = 0; k < p1.nHurt; k++) {
              const ax0 = p0.hit[h * 4], ay0 = p0.hit[h * 4 + 1], ax1 = p0.hit[h * 4 + 2], ay1 = p0.hit[h * 4 + 3];
              const bx0 = p1.hurt[k * 4], by0 = p1.hurt[k * 4 + 1], bx1 = p1.hurt[k * 4 + 2], by1 = p1.hurt[k * 4 + 3];
              if (ax0 < bx1 && bx0 < ax1 && ay0 < by1 && by0 < ay1) { tr.overlap = f; break; }
            }
          }
        }
        if (tr.started >= 0 && tr.endFrame < 0 && p0.move !== mv.id && f > tr.started) tr.endFrame = f;
        // which way the first hit sends the dummy: +1 away from the attacker, -1 toward (first 3 cm of movement)
        if (tr.hits.length && tr.pushX0 === null) { tr.pushX0 = p1.x; tr.pushSide = p1.x >= p0.x ? 1 : -1; }
        else if (tr.pushX0 !== null && tr.pushSign === 0 && f <= tr.hits[0].f + 40 && Math.abs(p1.x - tr.pushX0) > 0.03) tr.pushSign = Math.sign((p1.x - tr.pushX0) * tr.pushSide);
        if (o.cancelSeq && !follow && (tr.hits.length || tr.blocks.length)) { follow = o.cancelSeq; followAt = f + 1; }
        if (tr.lastHitFrame >= 0 && f > tr.lastHitFrame) {
          const fa = p0.move === '' && FREE.has(p0.state) && !p0.airborne;
          const fd = FREE.has(p1.state) && p1.hitstun === 0 && p1.blockstun === 0 && !p1.airborne;
          if (fa && tr.freeA < 0) tr.freeA = f;
          if (fd && tr.freeD < 0) tr.freeD = f;
          if (!fa) tr.freeA = -1; // must stay free
          if (!fd) tr.freeD = -1;
          if (tr.freeA >= 0 && tr.freeD >= 0 && f > Math.max(tr.freeA, tr.freeD) + 2) { tr.lastAdv = p0.lastAdvantage; break; }
        } else if (tr.started >= 0 && tr.endFrame >= 0 && f > tr.endFrame + 30 && !tr.hits.length && !tr.blocks.length && !follow) break;
      }
      return tr;
    }

    const fails = { input: [], timing: [], whiff: [], hit: [], push: [], block: [], adv: [], guard: [], back: [], cancel: [], noCancel: [], special: [] };
    let pushJudged = 0;
    const extraTested = [];
    const F2 = P.fightersJson[d];
    const hw = ((P.stageJson.areas || [])[0] || {}).halfWidth || 600; // cm
    let backTried = 0;
    const notes = { noReach: [], untested: [], landHit: [], followUp: [] };
    let tested = 0;
    const specials = F.moves.map((x, i) => [x, i]).filter(([x]) => x.kind === 'special' && (x.cost | 0) === 0 && !parseInput(x.input).air && !parseInput(x.input).charge);
    const airSpecials = F.moves.map((x, i) => [x, i]).filter(([x]) => x.kind === 'special' && (x.cost | 0) === 0 && parseInput(x.input).air && !parseInput(x.input).charge && !x.requires);
    const supers = F.moves.map((x, i) => [x, i]).filter(([x]) => x.kind === 'super' && !parseInput(x.input).air);
    for (let mi = 0; mi < F.moves.length; mi++) {
      const mv = F.moves[mi];
      if (A.move && mv.id !== A.move) continue;
      if (mv.kind === 'vow') { notes.untested.push(`${mv.id} (vow: needs its own test)`); continue; }
      if (mv.chainOnly) continue; // reached through its starter's chain below
      // a move gated on a trait variable is tested with the variable set to what it needs
      if (mv.requires) {
        const r = mv.requires;
        if (!F.trait || !F.trait.vars || F.trait.vars[r.var] === undefined) { notes.untested.push(`${mv.id} (requires ${JSON.stringify(r)}: no such trait var)`); continue; }
        // a var the trait recomputes every frame (e.g. "a decoy is out") cannot be set from outside
        restore(m, base); setOption(m, 'traitVar', { player: 0, name: r.var, value: needed(r) }); step(m, 0, 0); fillView(m, view);
        if (view.p[0].trait[F.trait.vars[r.var]] !== needed(r)) { notes.untested.push(`${mv.id} (requires ${r.var} ${needed(r)}: the trait recomputes it every frame, so it cannot be set here)`); continue; }
        extraTested.push(`${mv.id} (${r.var} = ${needed(r)})`);
      }
      const p = parseInput(mv.input);
      if (p.error) { fails.input.push(`${mv.id}: ${p.error}`); continue; }
      tested++;
      const total = mv.startup + mv.active + mv.recovery;
      const hit0 = (mv.hits || [])[0] || (mv.projectile && mv.projectile.hit);
      const isThrow = mv.kind === 'throw' || (hit0 && hit0.guard === 'throw');
      const air = (mv.from || []).includes('air');
      const variable = mv.until || mv.hold || mv.landing !== undefined || air || mv.projectile;
      // a far normal (its close twin has closeWithin) is tried just outside the close range
      const twin = F.moves.find((x) => x.closeWithin && x.input === mv.input && x.id !== mv.id && !x.chainOnly);
      const gap = twin ? Math.ceil((twin.closeWithin + 20) / 2) : 0;
      // a close normal is tried well inside its range (the 'close' layout is 100 cm apart, wider than most closeWithin)
      const inner = mv.closeWithin ? Math.max(25, Math.floor((mv.closeWithin - 10) / 2)) : 0;
      const closeLayout = mv.closeWithin ? [-inner, inner] : twin ? [-gap, gap] : 'close';
      // whiff, far away
      const w = scenario(mi, { layout: [-450, 450], guard: 'none' });
      if (w.started < 0) {
        if (!mv.closeWithin) fails.input.push(`${mv.id} (${mv.input}): ${w.startedOther >= 0 ? `came out as ${w.otherId}` : 'never started'}`);
      } else {
        if (w.firstActive !== mv.startup + 1 && !mv.projectile && mv.active > 0) fails.timing.push(`${mv.id}: first active frame ${w.firstActive}, data ${mv.startup + 1}`);
        if (!variable && w.maxMoveFrame !== total) fails.timing.push(`${mv.id}: lasted ${w.maxMoveFrame} frames, data ${total}`);
        const reach = Math.max(0, ...(mv.hits || []).flatMap((x) => (x.box || []).map((b) => b[0] + b[2])))
          + Math.max(0, ...(mv.motion || []).map((r) => Math.max(0, r[2]) * Math.max(0, r[1] - r[0] + 1)));
        const conn = w.hits.length || w.blocks.length;
        if (conn && !mv.projectile && reach < w.dist - 60) fails.whiff.push(`${mv.id}: connected from ${w.dist} cm away (reach about ${reach} cm)`);
        else if (!conn && !w.whiff && !mv.projectile && (mv.hits || []).length && !isThrow && w.firstActive >= 0) fails.whiff.push(`${mv.id}: no WHIFF event`);
      }
      // a fake projectile (looks like a real one) must never hit or be blocked
      if (mv.projectile && mv.projectile.fake) {
        for (const [lay, g] of [['close', 'none'], [[-150, 150], 'none'], [[-150, 150], 'all']]) {
          const fk = scenario(mi, { layout: lay, guard: g });
          if (fk.hits.length || fk.blocks.length) fails.special.push(`${mv.id}: fake projectile ${fk.hits.length ? 'hit' : 'was blocked'} at ${JSON.stringify(lay)}`);
          else if (!fk.spawned && fk.started >= 0) fails.special.push(`${mv.id}: fake projectile never appeared (no PROJECTILE_SPAWN)`);
        }
        extraTested.push(`${mv.id} (fake)`);
      }
      // feint: Trait during the feint frames of startup cancels the move; after them it does not
      if (Array.isArray(mv.feint) && mv.feint.length === 2 && !FEINT_CODE) {
        notes.untested.push(`${mv.id} (feint ${mv.feint.join('-')}: no feint code in src/sim yet)`);
      } else if (Array.isArray(mv.feint) && mv.feint.length === 2) {
        const [ff, ft] = mv.feint;
        const rec = (F.trait && F.trait.params && F.trait.params.feintRecovery) || 0;
        const inW = scenario(mi, { layout: [-300, 300], guard: 'none', pressAt: { frame: ff, bits: BITS.T } });
        const late = scenario(mi, { layout: [-300, 300], guard: 'none', pressAt: { frame: ft + 1, bits: BITS.T } });
        if (inW.firstActive >= 0 || inW.spawned) fails.special.push(`${mv.id}: Trait on startup frame ${ff + 1} (feint ${ff}-${ft}) did not cancel it (it reached its active frames)`);
        else if (rec && inW.endFrame >= 0 && inW.pressed >= 0 && inW.endFrame - inW.pressed > rec + 30) fails.special.push(`${mv.id}: feint took ${inW.endFrame - inW.pressed} frames to end, feintRecovery ${rec}`);
        if (late.firstActive < 0 && !late.spawned && ft + 1 < mv.startup) fails.special.push(`${mv.id}: Trait on startup frame ${ft + 2}, after the feint frames ${ff}-${ft}, still cancelled it`);
        extraTested.push(`${mv.id} (feint)`);
      }
      // counter stance: a strike inside the window is caught and answered; the counter takes no damage
      if (mv.counter && Array.isArray(mv.counter.window)) {
        const [cw0, cw1] = mv.counter.window;
        // a crouching stance (2T) is tested with a low jab (a standing 5L passes over it); a standing one with a
        // standing jab (lows beat it)
        const low = /^[123]/.test(mv.input || '');
        const jab = F2.moves.find((x) => x.input === (low ? '2L' : '5L') && !x.chainOnly && !x.closeWithin) || F2.moves.find((x) => x.input === (low ? '2L' : '5L'));
        const js = jab ? jab.startup | 0 : 4;
        const at = Math.max(1, cw0 + 2 - js); // the jab's first active frame lands a little inside the window
        const ct = scenario(mi, { layout: [-40, 40], guard: 'none', p2At: { frame: at, seq: low ? [BITS.DOWN | BITS.L, BITS.DOWN, BITS.DOWN, 0] : [BITS.L, 0] } });
        if (!ct.hits.length) fails.special.push(`${mv.id}: counter stance (window ${cw0}-${cw1}) did not answer a ${low ? '2L' : '5L'} timed into its window${ct.p2hits.length ? ` (the ${low ? '2L' : '5L'} hit it)` : ''}`);
        else if (ct.p2hits.length) fails.special.push(`${mv.id}: the counter answered but the ${low ? '2L' : '5L'} also hit`);
        extraTested.push(`${mv.id} (counter)`);
      }
      if (!hit0) continue;
      // hit at point blank
      const h = scenario(mi, { layout: closeLayout, guard: 'none' });
      if (h.started < 0) {
        if (mv.closeWithin) fails.input.push(`${mv.id} (${mv.input}, close): ${h.startedOther >= 0 ? `came out as ${h.otherId}` : 'never started'}`);
        else notes.untested.push(`${mv.id} (at ${JSON.stringify(closeLayout)} ${h.startedOther >= 0 ? `${h.otherId} came out` : 'nothing came out'}, hit/block not tested)`);
        continue;
      }
      if (!mv.projectile) {
        if (h.overlap >= 0 && !h.hits.length) fails.hit.push(`${mv.id}: boxes touched on frame ${h.overlap} but no hit${h.blocks.length ? ' (blocked by a dummy set to not guard)' : ''}`);
        // an air move that hits on the frame it lands: the view after that step already shows the landing
        // a fast-moving box can hit on its first active frame while the view (drawn after the step's movement)
        // shows it already past the dummy: noted, and the sim owner knows
        else if (h.overlap < 0 && h.hits.length && !isThrow && h.hits[0].f <= h.firstActiveFrame && fastAt(mv, mv.startup + 1)) notes.landHit.push(mv.id);
        else if (h.overlap < 0 && h.hits.length && !isThrow) fails.hit.push(`${mv.id}: hit although its boxes never touched the dummy's hurt boxes`);
        else if (h.overlap < 0 && !isThrow) { notes.noReach.push(mv.id); continue; }
      } else if (!h.hits.length) { notes.noReach.push(`${mv.id} (projectile)`); continue; }
      if (h.hits.length) {
        const first = h.hits[0];
        // the first hit to connect may be a later one of the list (an early hit can pass over or fall short)
        const listed = mv.projectile ? [hit0] : (mv.hits || []);
        // a gated move under a trait rule that scales damage (e.g. kiln void stance voidDamagePercent 110)
        const dmgOk = (x) => x.damage === first.dmg || (mv.requires && traitPct(F, /damagepercent/i).some((pc) => Math.abs(Math.floor(x.damage * pc / 100) - first.dmg) <= 1));
        const same = listed.filter(dmgOk);
        if (!same.length) fails.hit.push(`${mv.id}: first hit did ${first.dmg}, data ${listed.map((x) => x.damage).join('/')}`);
        else if (!same.some((x) => x.strength === first.str)) fails.hit.push(`${mv.id}: hit strength ${first.str}, data ${same.map((x) => x.strength).join('/')}`);
        // direction: a launch's x (knocked moves) or the on-hit push; negative means pulled toward the attacker
        const rec = same.find((x) => x.strength === first.str) || same[0];
        if (rec && !isThrow) {
          const knocked = rec.knock && rec.knock !== 'none';
          const lx = Array.isArray(rec.launch) ? rec.launch[0] | 0 : 0;
          const px = Array.isArray(rec.push) ? rec.push[0] | 0 : rec.push | 0;
          const want = knocked && Math.abs(lx) >= 2 ? Math.sign(lx) : !knocked && Math.abs(px) >= 20 ? Math.sign(px) : 0;
          if (want && h.pushSign && h.pushSign !== want) fails.push.push(`${mv.id}: the hit ${h.pushSign > 0 ? 'pushed the dummy away' : 'pulled the dummy in'}, data ${knocked ? `launch x ${lx} (${rec.knock})` : `push ${px}`}`);
          if (want) pushJudged++;
        }
      }
      const groundAdv = !air && !mv.projectile && typeof mv.onHit === 'number' && !(mv.hits || []).some((x) => x.knock && x.knock !== 'none') && !isThrow;
      // a trait follow-up that hits after the move ended (tremolo's echo) moves the measured window: the sim's own
      // lastAdvantage for the move is judged instead
      const listedHits = mv.projectile ? [hit0] : (mv.hits || []);
      const followUp = (h.endFrame >= 0 && h.hits.some((x) => x.f >= h.endFrame)) || h.hits.some((x) => !listedHits.some((y) => y.damage === x.dmg))
        || h.hits.length > listedHits.length * Math.max(1, (mv.projectile && mv.projectile.hitsMax) | 0 || 1);
      if (h.hits.length && groundAdv && followUp) {
        if (h.lastAdv !== null && h.lastAdv !== 32767 && h.lastAdv !== mv.onHit) fails.adv.push(`${mv.id}: on hit, sim's lastAdvantage ${h.lastAdv}, data ${mv.onHit} (a trait follow-up hit later)`);
        notes.followUp.push(mv.id);
      } else if (h.hits.length && groundAdv && h.freeA >= 0 && h.freeD >= 0) {
        const adv = h.freeD - h.freeA;
        if (adv !== mv.onHit) fails.adv.push(`${mv.id}: on hit ${adv >= 0 ? '+' : ''}${adv} measured, data ${mv.onHit}${h.lastAdv !== null && h.lastAdv !== 32767 ? ` (sim's own lastAdvantage ${h.lastAdv})` : ''}`);
      }
      // block
      if (!isThrow) {
        const b = scenario(mi, { layout: closeLayout, guard: 'all' });
        if (hit0.guard === 'unblockable') { if (b.blocks.length) fails.block.push(`${mv.id}: unblockable but was blocked`); }
        else if (!b.blocks.length) fails.block.push(`${mv.id}: a dummy set to guard everything did not block it${b.hits.length ? ' (it hit)' : ''}`);
        else {
          const chips = (mv.projectile ? [hit0] : (mv.hits || [])).map((x) => x.chip | 0);
          const tc = mv.requires ? traitPct(F, /chippercent/i) : [];
          // a trait chip rule is a percent of the damage (kiln voidChipPercent) or of the data chip (tin_prophet lamplighterChipPercent)
          const chipOk = chips.includes(b.blocks[0].chip) || (mv.projectile ? [hit0] : (mv.hits || [])).some((x) => tc.some((pc) => Math.abs(Math.floor((x.damage | 0) * pc / 100) - b.blocks[0].chip) <= 1 || Math.abs(Math.floor((x.chip | 0) * pc / 100) - b.blocks[0].chip) <= 1));
          if (!chipOk && !b.blocks[0].perfect) fails.block.push(`${mv.id}: chip ${b.blocks[0].chip}, data ${chips.join('/')}`);
          if (!air && !mv.projectile && typeof mv.onBlock === 'number' && b.freeA >= 0 && b.freeD >= 0) {
            const adv = b.freeD - b.freeA;
            if (adv !== mv.onBlock) fails.adv.push(`${mv.id}: on block ${adv >= 0 ? '+' : ''}${adv} measured, data ${mv.onBlock}${b.lastAdv !== null && b.lastAdv !== 32767 ? ` (sim's own lastAdvantage ${b.lastAdv})` : ''}`);
          }
        }
        // guard levels with the dummy holding back / down-back itself
        const g = hit0.guard;
        if (['low', 'overhead', 'mid', 'high'].includes(g) && !air) {
          const st = scenario(mi, { layout: closeLayout, guard: 'none', p2: 'stand' });
          const cr = scenario(mi, { layout: closeLayout, guard: 'none', p2: 'crouch' });
          // the first contact decides (a high-then-low mix-up is blocked high, then hits low: that is right)
          const res = (t) => { const h0 = t.hits.length ? t.hits[0].f : 1e9, b0 = t.blocks.length ? t.blocks[0].f : 1e9; return h0 === 1e9 && b0 === 1e9 ? 'missed' : h0 < b0 ? 'hit' : 'blocked'; };
          const want = { low: ['hit', 'blocked'], overhead: ['blocked', 'hit'], mid: ['blocked', 'blocked'], high: ['blocked', null] }[g];
          if (res(st) !== want[0]) fails.guard.push(`${mv.id} (${g}) vs standing guard: ${res(st)}, should be ${want[0]}`);
          if (want[1] && res(cr) === 'missed' && g === 'overhead') {
            const co = scenario(mi, { layout: closeLayout, guard: 'none', p2: 'crouchOnly' });
            fails.guard.push(`${mv.id} (overhead) vs crouching guard: missed${co.hits.length ? '' : ' (it misses a crouching player who does not guard, too: its boxes pass over, a data question)'}`);
          } else if (want[1] && res(cr) !== want[1] && !(res(cr) === 'missed' && g !== 'overhead')) fails.guard.push(`${mv.id} (${g}) vs crouching guard: ${res(cr)}, should be ${want[1]}`);
          // holding back (and down-back) guards too: tried in the corner so player 2 cannot walk away
          if (!mv.projectile && backTried < 4 && (g === 'mid' || g === 'low')) {
            backTried++;
            const half = Array.isArray(closeLayout) ? closeLayout[1] : 50;
            const corner = [hw - 30 - 2 * half, hw - 30];
            const bk = scenario(mi, { layout: corner, guard: 'none', p2: g === 'low' ? 'downback' : 'back' });
            if (res(bk) === 'missed') backTried--; // out of reach of a crouching player in the corner: try another move
            else if (res(bk) !== 'blocked') fails.back.push(`${mv.id} (${g}) vs ${g === 'low' ? 'down-back' : 'back'} held in the corner: ${res(bk)}`);
          }
        }
      }
      // cancels on hit
      if (h.hits.length && !isThrow) {
        const cancel = mv.cancel || [];
        const targets = [];
        if (cancel.includes('chain')) for (const t of mv.chain || []) { const ti = indexOf(t); if (ti >= 0) targets.push(['chain', ti]); }
        const spl = air ? airSpecials : specials;
        if (cancel.includes('special') && spl.length) targets.push(['special', spl[0][1]]);
        if (cancel.includes('super') && supers.length && !air) targets.push(['super', supers[0][1]]);
        for (const [kind, ti] of targets) {
          const tm = F.moves[ti];
          const tp = parseInput(tm.input);
          if (tp.air !== air && kind === 'special') continue;
          if (tp.air && !air) continue;
          if (tm.closeWithin && !mv.closeWithin) continue; // the close version needs the close range
          const seqT = inputFrames(tp.air ? tm.input.slice(2) : tm.input, h.facing);
          const downish = (d) => d >= 1 && d <= 3;
          const sd = parseInput(mv.input).dir;
          const holdDir = kind === 'chain' && downish(sd) && downish(tp.dir) ? dirBits(sd, h.facing) : 0;
          const c = scenario(mi, { layout: closeLayout, guard: 'none', cancelTo: ti, cancelSeq: seqT, holdDir });
          // a special or super cancel that comes out as another move of that kind still proves the cancel works
          // (the starter's own direction can turn 236 into 623 or 41236: the motions are forgiving by design)
          if (c.cancelStarted < 0 && kind !== 'chain' && c.cancelOther && c.cancelOther.flag === 1 && (c.cancelOther.kind === kind || (kind === 'special' && c.cancelOther.kind === 'oath'))) continue;
          // the chain lists both twins (c5M and f5M): which one comes out depends on the distance, either is right
          const twinT = kind === 'chain' ? F.moves.findIndex((x, xi) => xi !== ti && x.input === tm.input && (mv.chain || []).includes(x.id)) : -1;
          if (c.cancelStarted < 0 && twinT >= 0 && c.cancelOther && c.cancelOther.id === F.moves[twinT].id) continue;
          if (c.cancelStarted < 0) fails.cancel.push(`${mv.id} -> ${tm.id} (${kind}): did not come out${c.cancelOther ? `; ${c.cancelOther.id} came out instead` : ''}`);
          else if (c.endFrame >= 0 && c.cancelStarted > c.endFrame) fails.cancel.push(`${mv.id} -> ${tm.id} (${kind}): came out only after the move ended (a link, not a cancel)`);
        }
        if (!cancel.includes('special') && specials.length && !mv.projectile) {
          const [sm, si] = specials[0];
          const c = scenario(mi, { layout: closeLayout, guard: 'none', cancelTo: si, cancelSeq: inputFrames(sm.input, h.facing) });
          if (c.cancelStarted >= 0 && (c.endFrame < 0 || c.cancelStarted <= c.endFrame) && c.cancelFlag === 1) fails.noCancel.push(`${mv.id}: cancelled into ${sm.id} although its cancel list is ${JSON.stringify(cancel)}`);
        }
      }
      if (A.verbose) console.log(`  ${F.id} ${mv.id}: whiff ${JSON.stringify({ s: w.started, a: w.firstActive, len: w.maxMoveFrame, whiff: w.whiff })} hit ${JSON.stringify({ hits: h.hits.length, firstHitF: h.hits.length ? h.hits[0].f : -1, started: h.started, active: h.firstActiveFrame, end: h.endFrame, ov: h.overlap, adv: h.freeD - h.freeA })}`);
    }
    const show = (l) => `${l.length}: ${l.slice(0, 8).join('; ')}${l.length > 8 ? ' …' : ''}`;
    const owner = (k) => ({ input: 'sim/combat', timing: 'sim', whiff: 'sim', hit: 'sim/combat', block: 'sim', adv: 'sim/combat', guard: 'sim', back: 'sim', push: 'sim/combat', special: 'sim/combat', cancel: 'sim/combat', noCancel: 'sim' }[k]);
    const label = { input: 'every move comes out from its input', timing: 'active frames and length match the data', whiff: 'whiffs far away (and says so)', hit: 'hits exactly when its boxes touch, for the data damage', block: 'is blocked by a guarding dummy, chip as data', adv: 'measured frame advantage = onHit / onBlock', guard: 'high / low / overhead / mid guard rules (Guard button held)', back: 'holding back / down-back blocks', push: 'a hit pushes away, or pulls in when the data says (push / launch x)', special: 'fakes, feints and counters behave as the data says', cancel: 'every listed chain, special and super cancel works on hit', noCancel: 'no cancel into a special unless listed' };
    if (extraTested.length) R.note(`${F.id}: also tested: ${extraTested.join(', ')}`);
    for (const k of Object.keys(fails)) if (k !== 'special' || extraTested.length) R.check(!fails[k].length, `${F.id}: ${label[k]} (${tested} moves)`, () => `[${owner(k)}] ${show(fails[k])}`);
    if (notes.noReach.length) R.note(`${F.id}: boxes never touch a standing dummy at point blank (not judged): ${notes.noReach.join(', ')}`);
    if (notes.followUp.length) R.note(`${F.id}: a trait follow-up hit after the move, so on-hit advantage is the sim's lastAdvantage: ${notes.followUp.join(', ')}`);
    if (notes.landHit.length) R.note(`${F.id}: fast boxes that hit on their first active frame before the view shows them touching (not judged): ${notes.landHit.join(', ')}`);
    if (notes.untested.length) R.note(`${F.id}: not tested here: ${notes.untested.join(', ')}`);
  }
}

// self motion of at least 5 cm a frame vertically or 10 horizontally on move frame t
function fastAt(mv, t) {
  for (const r of mv.motion || []) if (t >= r[0] && t <= r[1] && (Math.abs(r[3] || 0) >= 5 || Math.abs(r[2] || 0) >= 10)) return true;
  return false;
}

// a value of a trait variable that meets a move's requires {var, min, max, spend}
function needed(r) {
  if (r.min !== undefined) return Math.max(r.min | 0, r.spend | 0);
  if (r.max !== undefined) return Math.min(r.max | 0, Math.max(0, r.spend | 0));
  return Math.max(1, r.spend | 0);
}

// percent values of a fighter's trait rules whose names match re (e.g. voidDamagePercent)
function traitPct(F, re) {
  const out = [];
  for (const [k, v] of Object.entries((F.trait && F.trait.rules) || {})) if (re.test(k) && typeof v === 'number') out.push(v);
  return out;
}
