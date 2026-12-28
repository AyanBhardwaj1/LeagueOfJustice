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
import { createReport, args, loadEngine, loadFighterJson, loadRules, loadStage, prepare, errText, BITS } from './lib.mjs';
import { parseInput, inputFrames, dirBits } from './notation.mjs';

const A = args({ fighter: '', move: '', verbose: false });
const R = createReport();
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
      for (let i = 0; i < 20; i++) step(m, 0, 0);
      fillView(m, view);
      const facing = view.p[0].facing >= 0 ? 1 : -1;
      const p2back = dirBits(6, -facing); // back for player 2, who faces player 1
      const p2bits = o.p2 === 'stand' ? p2back : o.p2 === 'crouch' ? (p2back | BITS.DOWN) : 0;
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
      const tr = { started: -1, startedOther: -1, otherId: '', firstActive: -1, firstActiveFrame: -1, endFrame: -1, hits: [], blocks: [], whiff: false,
        overlap: -1, cancelStarted: -1, cancelFlag: -1, freeA: -1, freeD: -1, lastHitFrame: -1, lastAdv: null, boxes: null, maxMoveFrame: 0, facing };
      const total = (mv.startup | 0) + (mv.active | 0) + (mv.recovery | 0);
      const limit = seq.length + total + 200;
      let follow = null, followAt = -1;
      for (let f = 0; f < limit; f++) {
        let bits = f < seq.length ? seq[f] : 0;
        if (follow && f >= followAt && f - followAt < follow.length) bits = follow[f - followAt];
        step(m, bits, p2bits);
        const ev = m.events;
        for (let i = 0; i < ev.count; i++) {
          const t = ev.data[i * 8], pl = ev.data[i * 8 + 2];
          if (t === E.MOVE_START && pl === 0) {
            const idx = ev.data[i * 8 + 3];
            if (tr.started < 0) { if (idx === mi) tr.started = f; else if (tr.startedOther < 0) { tr.startedOther = f; tr.otherId = (F.moves[idx] || {}).id || `#${idx}`; } }
            else if (o.cancelTo !== undefined && idx === o.cancelTo && tr.cancelStarted < 0) { tr.cancelStarted = f; tr.cancelFlag = ev.data[i * 8 + 6]; }
            else if (o.cancelTo !== undefined && idx !== mi && tr.cancelStarted < 0 && tr.cancelOther === undefined) tr.cancelOther = { f, id: (F.moves[idx] || {}).id, flag: ev.data[i * 8 + 6] };
          } else if (t === E.HIT && pl === 0) { tr.hits.push({ f, dmg: ev.data[i * 8 + 3], str: ev.data[i * 8 + 4], flags: ev.data[i * 8 + 5] }); tr.lastHitFrame = f; }
          else if (t === E.BLOCK && pl === 0) { tr.blocks.push({ f, chip: ev.data[i * 8 + 3], str: ev.data[i * 8 + 4] }); tr.lastHitFrame = f; }
          else if (t === E.PERFECT_GUARD && pl === 1) tr.blocks.push({ f, chip: 0, perfect: true });
          else if (t === E.WHIFF && pl === 0) tr.whiff = true;
        }
        fillView(m, view);
        const p0 = view.p[0], p1 = view.p[1];
        if (tr.started >= 0 && p0.move === mv.id) {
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

    const fails = { input: [], timing: [], whiff: [], hit: [], block: [], adv: [], guard: [], cancel: [], noCancel: [] };
    const notes = { noReach: [], untested: [] };
    let tested = 0;
    const specials = F.moves.map((x, i) => [x, i]).filter(([x]) => x.kind === 'special' && (x.cost | 0) === 0 && !parseInput(x.input).air && !parseInput(x.input).charge);
    const supers = F.moves.map((x, i) => [x, i]).filter(([x]) => x.kind === 'super' && !parseInput(x.input).air);
    for (let mi = 0; mi < F.moves.length; mi++) {
      const mv = F.moves[mi];
      if (A.move && mv.id !== A.move) continue;
      if (mv.kind === 'vow') { notes.untested.push(`${mv.id} (vow: needs its own test)`); continue; }
      if (mv.chainOnly) continue; // reached through its starter's chain below
      if (mv.requires) { notes.untested.push(`${mv.id} (requires ${JSON.stringify(mv.requires)})`); continue; }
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
      const closeLayout = twin && !mv.closeWithin ? [-gap, gap] : 'close';
      // whiff, far away
      const w = scenario(mi, { layout: [-450, 450], guard: 'none' });
      if (w.started < 0) {
        if (!mv.closeWithin) fails.input.push(`${mv.id} (${mv.input}): ${w.startedOther >= 0 ? `came out as ${w.otherId}` : 'never started'}`);
      } else {
        if (w.firstActive !== mv.startup + 1 && !mv.projectile && mv.active > 0) fails.timing.push(`${mv.id}: first active frame ${w.firstActive}, data ${mv.startup + 1}`);
        if (!variable && w.maxMoveFrame !== total) fails.timing.push(`${mv.id}: lasted ${w.maxMoveFrame} frames, data ${total}`);
        if (w.hits.length || w.blocks.length) fails.whiff.push(`${mv.id}: connected from 900 cm away`);
        else if (!w.whiff && !mv.projectile && (mv.hits || []).length && !isThrow) fails.whiff.push(`${mv.id}: no WHIFF event`);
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
        else if (h.overlap < 0 && h.hits.length && !isThrow) fails.hit.push(`${mv.id}: hit although its boxes never touched the dummy's hurt boxes`);
        else if (h.overlap < 0 && !isThrow) { notes.noReach.push(mv.id); continue; }
      } else if (!h.hits.length) { notes.noReach.push(`${mv.id} (projectile)`); continue; }
      if (h.hits.length) {
        const first = h.hits[0];
        if (first.dmg !== hit0.damage) fails.hit.push(`${mv.id}: first hit did ${first.dmg}, data ${hit0.damage}`);
        if (first.str !== hit0.strength) fails.hit.push(`${mv.id}: hit strength ${first.str}, data ${hit0.strength}`);
      }
      const groundAdv = !air && !mv.projectile && typeof mv.onHit === 'number' && !(mv.hits || []).some((x) => x.knock && x.knock !== 'none') && !isThrow;
      if (h.hits.length && groundAdv && h.freeA >= 0 && h.freeD >= 0) {
        const adv = h.freeD - h.freeA;
        if (adv !== mv.onHit) fails.adv.push(`${mv.id}: on hit ${adv >= 0 ? '+' : ''}${adv} measured, data ${mv.onHit}${h.lastAdv !== null && h.lastAdv !== 32767 ? ` (sim's own lastAdvantage ${h.lastAdv})` : ''}`);
      }
      // block
      if (!isThrow) {
        const b = scenario(mi, { layout: closeLayout, guard: 'all' });
        if (hit0.guard === 'unblockable') { if (b.blocks.length) fails.block.push(`${mv.id}: unblockable but was blocked`); }
        else if (!b.blocks.length) fails.block.push(`${mv.id}: a dummy set to guard everything did not block it${b.hits.length ? ' (it hit)' : ''}`);
        else {
          if (b.blocks[0].chip !== (hit0.chip | 0) && !b.blocks[0].perfect) fails.block.push(`${mv.id}: chip ${b.blocks[0].chip}, data ${hit0.chip | 0}`);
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
          const res = (t) => (t.hits.length ? 'hit' : t.blocks.length ? 'blocked' : 'missed');
          const want = { low: ['hit', 'blocked'], overhead: ['blocked', 'hit'], mid: ['blocked', 'blocked'], high: ['blocked', null] }[g];
          if (res(st) !== want[0]) fails.guard.push(`${mv.id} (${g}) vs standing guard: ${res(st)}, should be ${want[0]}`);
          if (want[1] && res(cr) !== want[1] && !(res(cr) === 'missed' && g !== 'overhead')) fails.guard.push(`${mv.id} (${g}) vs crouching guard: ${res(cr)}, should be ${want[1]}`);
        }
      }
      // cancels on hit
      if (h.hits.length && !isThrow) {
        const cancel = mv.cancel || [];
        const targets = [];
        if (cancel.includes('chain')) for (const t of mv.chain || []) { const ti = indexOf(t); if (ti >= 0) targets.push(['chain', ti]); }
        if (cancel.includes('special') && specials.length) targets.push(['special', specials[0][1]]);
        if (cancel.includes('super') && supers.length) targets.push(['super', supers[0][1]]);
        for (const [kind, ti] of targets) {
          const tm = F.moves[ti];
          const tp = parseInput(tm.input);
          if (tp.air && !air) continue;
          if (tm.closeWithin && !mv.closeWithin) continue; // the close version needs the close range
          const seqT = inputFrames(tp.air ? tm.input.slice(2) : tm.input, h.facing);
          const c = scenario(mi, { layout: closeLayout, guard: 'none', cancelTo: ti, cancelSeq: seqT });
          if (c.cancelStarted < 0) fails.cancel.push(`${mv.id} -> ${tm.id} (${kind}): did not come out${c.cancelOther ? `; ${c.cancelOther.id} came out instead` : ''}`);
          else if (c.endFrame >= 0 && c.cancelStarted > c.endFrame) fails.cancel.push(`${mv.id} -> ${tm.id} (${kind}): came out only after the move ended (a link, not a cancel)`);
        }
        if (!cancel.includes('special') && specials.length && !mv.projectile) {
          const [sm, si] = specials[0];
          const c = scenario(mi, { layout: closeLayout, guard: 'none', cancelTo: si, cancelSeq: inputFrames(sm.input, h.facing) });
          if (c.cancelStarted >= 0 && (c.endFrame < 0 || c.cancelStarted <= c.endFrame) && c.cancelFlag === 1) fails.noCancel.push(`${mv.id}: cancelled into ${sm.id} although its cancel list is ${JSON.stringify(cancel)}`);
        }
      }
      if (A.verbose) console.log(`  ${F.id} ${mv.id}: whiff ${JSON.stringify({ s: w.started, a: w.firstActive, len: w.maxMoveFrame, whiff: w.whiff })} hit ${JSON.stringify({ hits: h.hits.length, ov: h.overlap, adv: h.freeD - h.freeA })}`);
    }
    const show = (l) => `${l.length}: ${l.slice(0, 8).join('; ')}${l.length > 8 ? ' …' : ''}`;
    const owner = (k) => ({ input: 'sim/combat', timing: 'sim', whiff: 'sim', hit: 'sim/combat', block: 'sim', adv: 'sim/combat', guard: 'sim', cancel: 'sim/combat', noCancel: 'sim' }[k]);
    const label = { input: 'every move comes out from its input', timing: 'active frames and length match the data', whiff: 'whiffs far away (and says so)', hit: 'hits exactly when its boxes touch, for the data damage', block: 'is blocked by a guarding dummy, chip as data', adv: 'measured frame advantage = onHit / onBlock', guard: 'high / low / overhead / mid guard rules', cancel: 'every listed chain, special and super cancel works on hit', noCancel: 'no cancel into a special unless listed' };
    for (const k of Object.keys(fails)) R.check(!fails[k].length, `${F.id}: ${label[k]} (${tested} moves)`, () => `[${owner(k)}] ${show(fails[k])}`);
    if (notes.noReach.length) R.note(`${F.id}: boxes never touch a standing dummy at point blank (not judged): ${notes.noReach.join(', ')}`);
    if (notes.untested.length) R.note(`${F.id}: not tested here: ${notes.untested.join(', ')}`);
  }
}
