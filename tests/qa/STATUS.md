# QA status

Owner: qa. Short and true. Updated 2026-12-28 10:55 UTC.
Run everything: `node tests/run.mjs`. Add `--browser` for the browser tests (each one runs under `flock /tmp/loj-browser.lock`); add `--browser --soak` for the 10-minute soak.

## Passing
- **Determinism** (16 checks):
  - random-input rounds, half of them 2v2 tag with random tag and assist presses, give the same hash and events every frame
  - save, restore into a fresh match, and rollback in place all replay identically
  - hash() covers all 1013 words
  - no Math.random, Date or performance.now
- **Every move of all 24 fighters in the real sim** (`moves.test.mjs`, 284 checks):
  - input, frames, whiff, hit, damage, block and chip, measured advantage, guard levels
  - push and pull direction, chain, special and super cancels
  - fakes, feints, counters, trait-gated moves, and trait follow-up hits
- **Fighter data** (776 checks): contract section 4, and frame data agrees with `tools/framedata.mjs`.
- **Garbage and heap, headless**: steady CPU vs CPU play allocates 1.1–1.4 B/frame in the young generation; live data over 60 game minutes grows 89 KB.
- **10-minute browser soak** (CPU vs CPU, 1280x720):
  - JS heap after GC grows 783 KB from minute 2 on
  - renderer GPU-side memory stays flat at 36–73 MB
  - no textures made after warm-up
  - no console, page or WebGL errors, and the context is never lost
  - 4.6 fps, SOFTWARE GL, NOT REPRESENTATIVE
- **In the browser, 1v1 up to the fight**, with real mouse clicks: title → menu "Fight" → setup → select → stage → VS → the fight loads with the picked fighters. Mouse clicks used to be swallowed by the toast layer; cse and ui fixed that.

## Failing / open
- The full e2e best of 3 → results → Rematch → 2v2 Tag has not finished a run yet. The last attempt stopped answering mid-match while other desks' browsers held 2–6 GB. It is re-running under the browser lock with `?quality=low`.

## Not tested yet
- Vow moves (IX); paper_tiger 2T and understory 2T (their trait variables are recomputed every frame).
- Speed on a real GPU. Every time measured here is SOFTWARE GL, NOT REPRESENTATIVE.
