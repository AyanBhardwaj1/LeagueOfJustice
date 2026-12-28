# QA status

Owner: qa. Short and true. Updated 2026-12-28 09:10 UTC.
Run everything: `node tests/run.mjs`. Add `--browser` for the tests that open Chromium, and `--browser --soak` for the 10-minute soak.
Last routine run (Node only): 35 files, 2982 passed, 21 failed, 6 skipped. Most of the failures are fixed since; see below.

## Passing
- **Determinism**: random-input rounds run twice give the same hash and events every frame. Save, then restore into a fresh match or roll back in place, replays identically (48 save points). hash() covers all 686 words. No Math.random/Date/performance.now. save and restore take under 0.001 ms at p99; step takes 3 µs median.
- **Every move of all 10 fighters, in the real sim** (`tests/qa/moves.test.mjs`, 100 checks):
  - the input comes out
  - active frames and length match the data
  - it whiffs from far away, with a WHIFF event
  - it hits when the boxes touch, for the data's damage
  - block and chip work
  - measured advantage equals onHit/onBlock
  - guard levels hold (Guard button, and back or down-back in the corner)
  - listed chain, special and super cancels work, and nothing unlisted does
- **Fighter data**: contract section 4, unique ids, no input clashes, chain targets, core kit, no shared move sets, original names. Every onHit/onBlock agrees with `tools/framedata.mjs`.
- **Roster**: 24 entries, fields, heights.
- **Combo search** (real sim, beam search): every fighter's best meterless combo is under 55%. The highest is kiln at 41.9%, an 11-hit 5H loop (told combat).
- **Heap over 60 minutes** of headless CPU vs CPU: game data grows 79 KB, then stays flat.
- **Static code rules**: ES modules, local imports, no package imports, nothing browser-only or nondeterministic in sim/data/ai/core.

## Failing (owner told)
- ninefold 421H (overhead) misses crouching opponents completely (combat).
- Garbage in long CPU vs CPU play is still 8–60 B/frame after 60k frames: ai `snapProj` and `record`; sim `afterFrame` and `koEvent`. It reaches 0.35 B/frame after 90k frames. The first minutes make 120–150 B/frame from V8 deopts (sim and ai are on it; sim is adding a loading-screen warm-up).
- The training dummy's 'after-first' guard blocks the first hit too, so it behaves like 'all' (sim).
- Owners' own tests: combat `rules.test` (docs/combat.md for ninefold); stages `scenes.test` (4 stage scene files missing).

## Not tested yet
- **End to end in the browser** (`tests/qa/e2e.test.cjs`): menus, fight setup, select, stage, a full best of 3 against the computer, results, Rematch, with no console or GL errors. Written; its first run stopped because the menus changed (title → fight setup), and it now follows the new flow. Waiting for a browser slot to run again.
- **2v2 tag**: the e2e test plays it as soon as the fight setup offers it (the card exists; whether a tag match runs end to end is untested).
- **10-minute soak** (`tests/qa/soak.test.cjs`, heap after GC every minute, no new GPU resources, no errors): written, not run yet.
- Stance-1 moves (kiln .q and T.r), Vow moves, throw escapes and perfect-guard timing in the moves suite. Balance over all pairings.
- Speed on a real GPU. Every time measured on this machine is SOFTWARE GL, NOT REPRESENTATIVE.
