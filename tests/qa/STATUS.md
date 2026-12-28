# QA status

Owner: qa. Short and true. Updated 2026-12-28 08:25 UTC.
Run everything: `node tests/run.mjs` (add `--browser` for tests that open Chromium).
Last routine run: 21 files, 1000 passed, 3 failed, 9 skipped.

## Passing
- Fighter data (meridian, gravel_saint) against contract section 4: schema, unique ids, chain targets, core kit, no shared move sets, no well-known names, sentence case, and all 224 onHit/onBlock values match their numbers and `tools/framedata.mjs`.
- Roster: 24 entries, fields, unique ids, original names, heights agree with the fighter files.
- Owners' own tests for input, combat, audio, stages, core (one flaky, below).

## Failing (owner told)
- ai: `think()` allocates ~50 bytes a call (their test); ~17 KB/s for two CPUs in Chrome after warm-up.
- ui: training overlay update allocates ~10 bytes a frame (their test).
- cse: `tests/core/perf-pool-fixed.test.mjs` fails about 1 run in 3 (heap check is flaky).
- Browser run: no real draw calls yet (renderer is still a stand-in in the game).

## Not tested yet
- Determinism over random rounds, save/restore under 1 ms, rollback replay: waiting for `src/sim/sim.js` and `src/sim/view.js` (tests written).
- Garbage and heap growth in a 60-minute headless CPU run: same wait (test written).
- Combo search, no meterless combo above 55%: same wait (tool and quick test written).
- Every move hits, blocks, whiffs, cancels as the data says: same wait (test written, not yet run against a real sim, so it may need fixes of its own).
- Browser speed: tool works (`node tools/perf.cjs`); the game still runs stand-in sim, renderer and UI parts, so its numbers mean little. Every time measured on this machine is SOFTWARE GL, NOT REPRESENTATIVE.
- 276 pairings balance (ai's `tools/balance.mjs`), menus with mouse/keyboard/controller, speed on the founder's Mac.
