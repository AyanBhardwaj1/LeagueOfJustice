// Determinism and save/restore (owner: qa; sim owner: sim).
//   node --expose-gc tests/qa/determinism.test.mjs [--rounds 6] [--frames 12000] [--seed 1] [--saves 8] [--replay 180]
// Release target: --rounds 10000 (brief section 11: same inputs, same result over 10,000 random rounds).
//
// Each round: a match on random (human-ish) inputs runs twice with the same seed.
//   run A alone records hash(m) and an events digest every frame and saves at random frames;
//   run B runs next to an unrelated match C (catches state kept outside m.S, in module variables);
//   every save is restored into a fresh match built with a different seed, and into the old match
//   after it moved on (rollback), and replayed: every frame must hash the same.
// Also: no Math.random / Date / performance.now during step(), hash() sees every word of the state,
// save() and restore() each under 1 ms.
import { createReport, args, loadEngine, loadFighterJson, loadRules, loadStage, xorshift, fillRandomInputs, prepare, now, percentile, errText } from './lib.mjs';

const A = args({ rounds: 8, frames: 12000, seed: 1, saves: 8, replay: 180, quiet: false, tag: true });
const R = createReport();

const engine = await loadEngine();
const fightersJson = loadFighterJson();
if (!engine.ok || !fightersJson.length) {
  if (engine.errors.length) for (const e of engine.errors) R.fail('engine modules import', e);
  else R.skip('determinism', `not built yet: ${[...engine.missing, ...(fightersJson.length ? [] : ['data/fighters/*.json'])].join(', ')}`);
  R.done();
} else {
  await run();
  R.done();
}

async function run() {
  const { createMatch, step, save, restore, snapshotSize } = engine.sim;
  const hash = (m) => engine.sim.hash(m) | 0; // hash() may be unsigned; the frame records are Int32Array
  const missingFns = ['createMatch', 'step', 'save', 'restore', 'hash', 'snapshotSize'].filter((k) => typeof engine.sim[k] !== 'function');
  if (missingFns.length) { R.fail('src/sim/sim.js exports the contract API', `missing ${missingFns.join(', ')}`); return; }
  let compiled, rules, stage;
  try {
    const P = prepare(engine, fightersJson.map((f) => f.json), loadRules(), loadStage());
    compiled = P.fighters; rules = P.rules; stage = P.stage;
  } catch (e) { R.fail('compileRules / compileFighter / compileStage', errText(e)); return; }
  const ids = fightersJson.map((f) => f.json.id);
  const N = A.frames;
  // pairs of two are 1v1; pairs of four are 2v2 tag (team 1: pair[0] + pair[2], team 2: pair[1] + pair[3])
  const make = (pair, seed) => pair.length === 4
    ? createMatch({ fighters: [[compiled[pair[0]], compiled[pair[2]]], [compiled[pair[1]], compiled[pair[3]]]], rules, stage, seed, mode: 'tag' })
    : createMatch({ fighters: [compiled[pair[0]], compiled[pair[1]]], rules, stage, seed, mode: 'versus' });
  const TAG_BITS = [1 << 12, 1 << 13]; // tag, assist (contract section 11)

  let m0;
  try { m0 = make([0, Math.min(1, compiled.length - 1)], A.seed); } catch (e) { R.fail('createMatch', errText(e)); return; }
  if (!(m0.S instanceof Int32Array)) { R.fail('m.S is an Int32Array', `got ${m0.S && m0.S.constructor && m0.S.constructor.name}`); return; }
  const size = snapshotSize(m0);
  R.check(Number.isInteger(size) && size >= m0.S.length, `snapshotSize(m) covers m.S (${size} words, ${(size * 4 / 1024).toFixed(1)} KB)`, `snapshotSize ${size}, m.S.length ${m0.S.length}`);
  const ev = m0.events;
  R.check(ev && ev.data instanceof Int32Array && ev.data.length === 8 * 64 && Number.isInteger(ev.count), 'm.events is { count, data: Int32Array(8*64) }', () => `got ${ev && ev.data && ev.data.length}`);

  // ---- buffers, allocated once
  const in1 = new Uint16Array(N), in2 = new Uint16Array(N), c1 = new Uint16Array(N), c2 = new Uint16Array(N); // 16 bits hold TAG (1<<12) and ASSIST (1<<13)
  const hA = new Int32Array(N), eA = new Int32Array(N);
  const hInit = new Int32Array(1);
  const saves = Array.from({ length: A.saves }, () => new Int32Array(size));
  const saveAt = new Int32Array(A.saves);
  const evDigest = (m) => {
    const e = m.events; let h = 0x811c9dc5 ^ e.count;
    const n = Math.min(e.count, 64) * 8;
    for (let i = 0; i < n; i++) h = Math.imul(h ^ e.data[i], 16777619);
    return h | 0;
  };

  // ---- trap nondeterministic globals during step()
  const traps = { random: 0, date: 0, perf: 0 };
  const realRandom = Math.random, realDateNow = Date.now, realPerfNow = performance.now.bind(performance);
  const arm = () => {
    Math.random = () => { traps.random++; return realRandom(); };
    Date.now = () => { traps.date++; return realDateNow(); };
    performance.now = () => { traps.perf++; return realPerfNow(); };
  };
  const disarm = () => { Math.random = realRandom; Date.now = realDateNow; performance.now = realPerfNow; };

  let mismatch = null, evMismatch = null, restoreFresh = null, restoreInPlace = null, restoreExact = null, thrown = null;
  let replayed = 0, savePoints = 0, roundsDone = 0, flat = 0, tagRounds = 0, tagsSeen = 0;
  const TAG_EV = engine.events && typeof engine.events.TAG_IN === 'number' ? engine.events.TAG_IN : -1;
  const t0 = now();
  for (let r = 0; r < A.rounds && !thrown; r++) {
    const seed = (A.seed + r * 7919) | 0;
    const tag = A.tag && r % 2 === 1 && ids.length >= 4;
    const pair = tag ? [r % ids.length, (r * 7 + 1) % ids.length, (r * 3 + 2) % ids.length, (r * 5 + 3) % ids.length] : [r % ids.length, (r * 7 + 1) % ids.length];
    const rng = xorshift(seed ^ 0x5bd1e995);
    fillRandomInputs(in1, rng); fillRandomInputs(in2, rng);
    fillRandomInputs(c1, rng); fillRandomInputs(c2, rng);
    // tag rounds: press tag or assist now and then
    if (tag) for (const arr of [in1, in2]) for (let f = 0; f < N; f++) if (rng.chance(0.01)) { const b = TAG_BITS[rng.int(2)]; for (let k = 0; k < 3 && f + k < N; k++) arr[f + k] |= b; }
    for (let j = 0; j < A.saves; j++) saveAt[j] = rng.int(N);
    saveAt.sort();
    const repro = `round ${r} (${tag ? `tag ${ids[pair[0]]}+${ids[pair[2]]} vs ${ids[pair[1]]}+${ids[pair[3]]}` : `${ids[pair[0]]} vs ${ids[pair[1]]}`}, seed ${seed}); repeat with --seed ${A.seed} --rounds ${r + 1} --frames ${N}`;
    if (tag) tagRounds++;
    try {
      // run A
      arm();
      const m = make(pair, seed);
      hInit[0] = hash(m);
      let sj = 0;
      const distinct = new Set();
      for (let f = 0; f < N; f++) {
        while (sj < A.saves && saveAt[sj] === f) { save(m, saves[sj]); sj++; }
        step(m, in1[f], in2[f]);
        hA[f] = hash(m); eA[f] = evDigest(m);
        if (tag && TAG_EV >= 0) for (let k = 0; k < m.events.count; k++) if (m.events.data[k * 8] === TAG_EV) tagsSeen++;
        if (f < 1200 && distinct.size < 200) distinct.add(hA[f]);
      }
      if (distinct.size < 50) flat++;
      // run B with an unrelated match C stepping alongside
      const m2 = make(pair, seed);
      const m3 = make(pair.length === 4 ? [pair[1], pair[0], pair[3], pair[2]] : [pair[1], pair[0]], seed ^ 0x2468ace);
      if (hash(m2) !== hInit[0] && !mismatch) mismatch = `${repro}: the new match hashes differently before any step`;
      for (let f = 0; f < N; f++) {
        step(m3, c1[f], c2[f]);
        step(m2, in1[f], in2[f]);
        if (!mismatch && hash(m2) !== hA[f]) { mismatch = `${repro}: first different hash at frame ${f}`; }
        if (!evMismatch && evDigest(m2) !== eA[f]) { evMismatch = `${repro}: events differ at frame ${f}`; }
        if (mismatch) break;
      }
      // restore each save into a fresh match made with another seed, replay; then roll the old match back
      for (let j = 0; j < A.saves; j++) {
        const k = saveAt[j];
        savePoints++;
        const want = k === 0 ? hInit[0] : hA[k - 1];
        const fresh = make(pair, seed + 12345); // same fighters (configuration), another seed: the seed must live in m.S
        restore(fresh, saves[j]);
        if (!restoreExact) for (let i = 0; i < fresh.S.length; i++) if (fresh.S[i] !== saves[j][i]) { restoreExact = `${repro}: after restore, S[${i}] = ${fresh.S[i]} but the save holds ${saves[j][i]}`; break; }
        if (hash(fresh) !== want) { restoreFresh = restoreFresh || `${repro}: restore at frame ${k} into a fresh match hashes ${hash(fresh)}, the saved state hashed ${want}`; }
        const end = Math.min(N, k + A.replay);
        for (let f = k; f < end && !restoreFresh; f++) {
          step(fresh, in1[f], in2[f]); replayed++;
          if (hash(fresh) !== hA[f]) restoreFresh = `${repro}: restored at frame ${k} into a fresh match, replay differs at frame ${f}`;
          else if (evDigest(fresh) !== eA[f]) restoreFresh = `${repro}: restored at frame ${k} into a fresh match, events differ at frame ${f}`;
        }
        restore(m, saves[j]);
        if (hash(m) !== want) restoreInPlace = restoreInPlace || `${repro}: rollback to frame ${k} hashes differently`;
        for (let f = k; f < end && !restoreInPlace; f++) {
          step(m, in1[f], in2[f]); replayed++;
          if (hash(m) !== hA[f]) restoreInPlace = `${repro}: rollback to frame ${k}, replay differs at frame ${f}`;
        }
      }
      disarm();
    } catch (e) {
      disarm();
      thrown = `${repro}: ${errText(e)}`;
    }
    roundsDone++;
    if (!A.quiet && A.rounds >= 100 && (r + 1) % 100 === 0) R.note(`${r + 1}/${A.rounds} rounds, ${((now() - t0) / 1000).toFixed(0)} s`);
    if (mismatch && restoreFresh && restoreInPlace) break;
  }
  const secs = ((now() - t0) / 1000).toFixed(1);
  if (thrown) R.fail('step() runs random rounds without throwing', thrown);
  else R.ok(`step() runs random rounds without throwing (${roundsDone} rounds x ${N} frames, ${tagRounds} of them 2v2 tag, ${secs} s)`);
  if (tagRounds) R.check(TAG_EV < 0 || tagsSeen > 0, `the 2v2 tag rounds really tag (${tagsSeen} TAG_IN events)`, 'random TAG presses never brought a partner in');
  R.check(!mismatch, `same seed and inputs give the same hash every frame (${roundsDone} rounds)`, mismatch);
  R.check(!evMismatch, 'same seed and inputs give the same events every frame', evMismatch);
  R.check(!restoreExact, 'restore() copies the save into m.S exactly', restoreExact);
  R.check(!restoreFresh, `save, restore into a fresh match, replay: identical (${savePoints} save points, ${replayed} replayed frames)`, restoreFresh);
  R.check(!restoreInPlace, 'rollback in place (restore an older save) replays identically', restoreInPlace);
  R.check(traps.random + traps.date + traps.perf === 0, 'no Math.random, Date.now or performance.now in the sim', `Math.random ${traps.random}, Date.now ${traps.date}, performance.now ${traps.perf} calls`);
  R.check(flat === 0, 'the hash changes as the fight moves (it is not a constant)', `${flat} rounds had under 50 distinct hashes in their first 1200 frames`);

  // ---- hash covers every word: flip one bit anywhere in S, the hash must change
  {
    const m = make([0, Math.min(1, compiled.length - 1)], A.seed);
    const rng = xorshift(99);
    for (let f = 0; f < 600; f++) step(m, rng.next() & 0x7ff, rng.next() & 0x7ff);
    const base = hash(m);
    const blind = [];
    const stride = Math.max(1, Math.floor(m.S.length / 4096));
    for (let i = 0; i < m.S.length; i += stride) {
      const v = m.S[i];
      m.S[i] = v ^ 1;
      if (hash(m) === base) blind.push(i);
      m.S[i] = v;
    }
    R.check(!blind.length, `hash() changes when any word of m.S changes (${Math.ceil(m.S.length / stride)} words tried)`, () => `${blind.length} words not hashed, first: ${blind.slice(0, 10).join(', ')}`);
  }

  // ---- different inputs give different states (the inputs are really used)
  {
    const a = make([0, Math.min(1, compiled.length - 1)], A.seed), b = make([0, Math.min(1, compiled.length - 1)], A.seed);
    const rng = xorshift(5);
    let same = true;
    for (let f = 0; f < 900; f++) {
      const x = rng.next() & 0x7ff, y = rng.next() & 0x7ff;
      step(a, x, y); step(b, f < 300 ? x : 0, y);
    }
    same = hash(a) === hash(b);
    R.check(!same, 'different inputs lead to a different state', 'player 1 mashing and player 1 idle ended in the same hash after 900 frames');
  }

  // ---- timing
  {
    const m = make([0, Math.min(1, compiled.length - 1)], A.seed);
    const rng = xorshift(7);
    for (let f = 0; f < 1500; f++) step(m, rng.next() & 0x7ff, rng.next() & 0x7ff);
    const buf = new Int32Array(size);
    const n = 3000;
    const ts = new Float64Array(n), tr = new Float64Array(n), tst = new Float64Array(n);
    for (let i = 0; i < 200; i++) { save(m, buf); restore(m, buf); step(m, 0, 0); } // warm up
    if (global.gc) global.gc();
    for (let i = 0; i < n; i++) {
      let t = now(); save(m, buf); ts[i] = now() - t;
      t = now(); restore(m, buf); tr[i] = now() - t;
      t = now(); step(m, rng.next() & 0x7ff, rng.next() & 0x7ff); tst[i] = now() - t;
    }
    const st = (a) => { const s = Array.from(a).sort((x, y) => x - y); return { p50: percentile(s, 50), p99: percentile(s, 99), max: s[s.length - 1], mean: s.reduce((x, y) => x + y, 0) / s.length }; };
    const S = st(ts), Rr = st(tr), T = st(tst);
    const f3 = (x) => x.toFixed(4);
    R.check(S.p99 < 1 && S.mean < 1, `save() under 1 ms (median ${f3(S.p50)} ms, p99 ${f3(S.p99)} ms, worst ${f3(S.max)} ms)`, `median ${f3(S.p50)} ms, p99 ${f3(S.p99)} ms, worst ${f3(S.max)} ms`);
    R.check(Rr.p99 < 1 && Rr.mean < 1, `restore() under 1 ms (median ${f3(Rr.p50)} ms, p99 ${f3(Rr.p99)} ms, worst ${f3(Rr.max)} ms)`, `median ${f3(Rr.p50)} ms, p99 ${f3(Rr.p99)} ms, worst ${f3(Rr.max)} ms`);
    R.note(`step(): median ${f3(T.p50)} ms, p99 ${f3(T.p99)} ms, worst ${f3(T.max)} ms (shared 4-core machine, Node; worst cases include other agents' load)`);
    R.check(T.p99 < 1, 'step() p99 under 1 ms in Node (script budget is 4 ms a frame for everything)', `p99 ${f3(T.p99)} ms`);
  }
}
