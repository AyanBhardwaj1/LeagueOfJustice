// Quick combo search in the routine suite (owner: qa). The full search is tools/combosearch.mjs.
//   node tests/qa/combos.test.mjs [--beam 8] [--depth 8] [--budget 20]
// Per fighter (against every fighter, midscreen point blank and in the corner, normal and counter hit):
//   - the search finds a real combo of at least 2 hits (so the search, inputs and dummy work)
//   - no meterless combo it finds does more than 55% of the opponent's health
// A small beam can miss the worst combo: passing here is not the release check (run the tool with defaults).
import { createReport, args, errText } from './lib.mjs';

const A = args({ beam: 8, depth: 8, budget: 20, limit: 55 });
const R = createReport();
let search;
try { search = await import('../../tools/combosearch.mjs'); } catch (e) { R.fail('tools/combosearch.mjs imports', errText(e)); R.done(); process.exit(); }

let ctx;
try { ctx = await search.setup(); } catch (e) {
  if (/not ready|no data/.test(String(e && e.message))) R.skip('combo search', String(e.message));
  else R.fail('combo search setup', errText(e));
}
if (ctx) {
  const ids = ctx.fighters.map((f) => f.id);
  const n = ids.length;
  for (let a = 0; a < n; a++) {
    let top = null, crashed = false;
    for (let d = 0; d < n; d++) {
      try {
        const r = search.searchPair(ctx, a, d, { beam: A.beam, depth: A.depth, budget: A.budget, starts: ['close', 'right'], counter: 'both' });
        for (const x of r.results) if (!top || x.percent > top.percent) top = x;
      } catch (e) { crashed = true; R.fail(`${ids[a]} vs ${ids[d]}: combo search runs`, errText(e)); }
    }
    if (crashed || !top) continue;
    R.check(top.hits >= 2, `${ids[a]}: the search finds a real combo (best ${top.hits} hits)`, `best route: ${top.text || 'nothing landed'}`);
    R.check(top.percent <= A.limit, `${ids[a]}: no meterless combo above ${A.limit}% (best found ${top.percent.toFixed(1)}%: ${top.text})`, `${top.percent.toFixed(1)}% on ${top.defender} (${top.start}${top.counter ? ', counter hit' : ''}): ${top.text}`);
  }
}
R.done();
