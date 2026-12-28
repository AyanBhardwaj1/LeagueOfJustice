// CPU vs CPU on the real sim (owner: ai): the levels are ordered and the whole match is deterministic.
//   node tests/ai/match.test.mjs [--n 6]
// Every pairing is played with the stronger level on each side in turn, so the fighter matchup cancels out.
// Skipped while the sim is not built.
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function check(cond, name, detail) {
  if (cond) { passed++; console.log(`ok ${name}`); } else { failed++; console.log(`FAIL ${name}${detail ? ` (${detail})` : ''}`); }
}
const nArg = process.argv.indexOf('--n');
const N = nArg > 0 ? Math.max(1, +process.argv[nArg + 1] | 0) : 4;

if (!existsSync(join(ROOT, 'src/sim/sim.js')) || !existsSync(join(ROOT, 'src/sim/view.js'))) {
  console.log('skip CPU matches: sim not built');
} else {
  let B = null;
  try { B = await import('../../tools/balance.mjs'); } catch (e) { failed++; console.log(`FAIL tools/balance.mjs loads: ${String(e && e.message || e)}`); }
  if (B) {
    const have = new Set(B.fighterIds());
    const want = [['meridian', 'gravel_saint'], ['staccato', 'breaker_nine'], ['the_curfew', 'understory'], ['kiln', 'paper_tiger']];
    const pairs = want.filter(([a, b]) => have.has(a) && have.has(b));
    if (!pairs.length) { const ids = [...have]; if (ids.length >= 2) pairs.push([ids[0], ids[1]]); }
    // win rate of the first level over the second, both sides, all pairs
    const ladder = (hi, lo, seed, skill) => {
      let w = 0, l = 0, d = 0;
      const sh = skill ? B.newSkill() : null, sl = skill ? B.newSkill() : null;
      for (const [a, b] of pairs) {
        for (const [x, y] of [[a, b], [b, a]]) {
          const r = B.runPairing(x, y, N, { levels: [hi, lo], seed, skill });
          w += r.winsA; l += r.winsB; d += r.draws;
          if (skill) for (const k of Object.keys(sh)) { sh[k] += r.skillA[k]; sl[k] += r.skillB[k]; }
        }
      }
      return { rate: (w + d / 2) / Math.max(1, w + l + d), w, l, d, sh, sl, n: w + l + d };
    };
    const pc = (a, b) => (b ? a / b : 0);
    const pt = (x) => `${Math.round(x * 100)}%`;
    try {
      const t0 = Date.now();
      const r61 = ladder(6, 1, 7);
      check(r61.rate >= 0.8, `level 6 clearly beats level 1 (${(r61.rate * 100).toFixed(0)}%, ${r61.w}-${r61.l} over ${r61.w + r61.l + r61.d} matches, needs 80%)`);
      const r42 = ladder(4, 2, 9);
      check(r42.rate >= 0.55, `level 4 beats level 2 (${(r42.rate * 100).toFixed(0)}%, ${r42.w}-${r42.l}, needs 55%)`);
      const r63 = ladder(6, 3, 11, true);
      check(r63.rate >= 0.65, `level 6 beats level 3 (${(r63.rate * 100).toFixed(0)}%, ${r63.w}-${r63.l}, needs 65%)`);
      // level 6 is a real test, judged from the events of those matches (tools/balance.mjs skillTracker)
      const S6 = r63.sh, S3 = r63.sl;
      const blk6 = pc(S6.seenBlock, S6.seen), blk3 = pc(S3.seenBlock + S3.fastBlock, S3.seen + S3.fast), blkA6 = pc(S6.seenBlock + S6.fastBlock, S6.seen + S6.fast);
      check(blk6 >= 0.65 && S6.seen >= 10, `level 6 blocks attacks it sees coming (${pt(blk6)} of ${S6.seen}, all blockable ${pt(blkA6)}; level 3 ${pt(blk3)}; needs 65%)`);
      const pun6 = pc(S6.punHit, S6.pun), pun3 = pc(S3.punHit, S3.pun);
      check(pun6 >= 0.6 && pun6 > pun3, `level 6 punishes blocked unsafe moves (${pt(pun6)} of ${S6.pun}; level 3 ${pt(pun3)}; needs 60%)`);
      const aa6 = pc(S6.aa, S6.jumps), aa3 = pc(S3.aa, S3.jumps);
      check(aa6 >= 0.6 && pc(S6.jumpHit, S6.jumps) <= 0.2, `level 6 anti-airs jumps at it (${pt(aa6)} of ${S6.jumps}, jump-ins landed ${pt(pc(S6.jumpHit, S6.jumps))}; level 3 ${pt(aa3)}; needs 60%)`);
      const te6 = pc(S6.techs, S6.grabs), te3 = pc(S3.techs, S3.grabs);
      check(te6 >= 0.7 && te6 > te3, `level 6 techs most throws (${pt(te6)} of ${S6.grabs}; level 3 ${pt(te3)}; needs 70%)`);
      check(S6.supers > 0, `level 6 spends full bars on supers (${(S6.supers / r63.n).toFixed(2)} a match, Oath moves ${(S6.oath / r63.n).toFixed(1)})`);
      // 2v2 tag (contract 11), when the sim has it: level 6 team beats level 1 team, and it tags and assists
      const ids = [...have];
      const team = (x, y) => `${x}+${y}`;
      const tA = have.has('meridian') && have.has('staccato') ? team('meridian', 'staccato') : team(ids[0], ids[1]);
      const tB = have.has('gravel_saint') && have.has('breaker_nine') ? team('gravel_saint', 'breaker_nine') : team(ids[1], ids[0]);
      let tagOk = true;
      try { B.runMatch({ fighters: [tA.split('+').map(B.fighterJson), tB.split('+').map(B.fighterJson)], levels: [3, 3], seed: 1, maxFrames: 600 }); } catch { tagOk = false; }
      if (tagOk) {
        let w = 0, l = 0, tags = 0, assists = 0, games = 0;
        for (const [x, y] of [[tA, tB], [tB, tA]]) {
          const r = B.runPairing(x, y, 2, { levels: [6, 1], seed: 13 });
          w += r.winsA; l += r.winsB; tags += r.statsA.tags; assists += r.statsA.assists; games += r.n;
        }
        check(w >= games - 1, `2v2 tag: level 6 team beats level 1 team (${w}-${l})`);
        check(tags > 0 && assists > 0, `2v2 tag: level 6 tags out and calls assists (${(tags / games).toFixed(1)} tags, ${(assists / games).toFixed(1)} assists a match)`);
      } else console.log('skip 2v2 tag matches: the sim has no tag mode yet');
      // the same seed plays the same match, frame for frame
      const [a, b] = pairs[0];
      const opts = { fighters: [B.fighterJson(a), B.fighterJson(b)], levels: [5, 3], seed: 1234, maxFrames: 20000 };
      const m1 = B.runMatch(opts), m2 = B.runMatch(opts);
      const same = m1.frames === m2.frames && m1.winner === m2.winner && JSON.stringify(m1.stats) === JSON.stringify(m2.stats);
      check(same, `a CPU match is deterministic with a seed (${m1.frames} frames both times)`);
      const m3 = B.runMatch({ ...opts, seed: 4321 });
      check(m3.frames !== m1.frames || JSON.stringify(m3.stats) !== JSON.stringify(m1.stats), 'another seed plays a different match');
      console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    } catch (e) { failed++; console.log(`FAIL CPU matches run: ${String(e && e.stack || e).split('\n').slice(0, 2).join(' ')}`); }
  }
}
console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
