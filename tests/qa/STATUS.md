# QA status

Owner: qa. Short and true. Updated 2026-12-28 10:25 UTC.
Run everything: `node tests/run.mjs`. Add `--browser` for the browser tests (each one runs under `flock /tmp/loj-browser.lock`); add `--browser --soak` for the 10-minute soak.

## Passing (headless, against the current modules)
- **Determinism** (16 checks):
  - random-input rounds, half of them 2v2 tag with random tag and assist presses, give the same hash and events every frame
  - save, restore into a fresh match, and rollback in place all replay identically
  - hash() covers all 1013 words
  - no Math.random, Date or performance.now
- **Every move of all 13 fighters in the real sim** (`moves.test.mjs`, 175 of 176 checks):
  - input, frames, whiff, hit, damage, block and chip, measured advantage, guard levels
  - push and pull direction, chain, special and super cancels
  - fakes, feints, counters, and trait-gated moves (set through `setOption('traitVar')`)
- **Fighter data** (`data.test.mjs`): contract section 4 and frame data against `tools/framedata.mjs` (hitstun 0 counts as 1 frame).
- **Combo search**: every fighter's best meterless combo is 30.5–38.9%, under the 55% limit.
- **Garbage and JS heap**: steady CPU vs CPU play allocates 1.1–1.4 B/frame in the young generation; live data over 60 game minutes grows 89 KB.
- **In the browser, 1v1 up to the fight**, all with real mouse clicks: boot in 1.5 s → title → menu "Fight" → setup (1 vs 1, Computer, level 4) → select → stage → VS → the fight loads with the picked fighters.

## Failing (owner told)
- **Chrome renderer memory grows until the kernel kills it.** The 10-minute soak's renderer was OOM-killed at about 11 minutes holding 8 GB of shared (GPU-side) memory. Other desks' long browser runs reached 2–6 GB. Short runs (2–5 minutes, before the first round ends) stay flat at about 66 MB. Finding the event that starts it (render / cse, main told).
- **The e2e best of 3 never reaches results**: the page stopped answering for over 150 s mid-match, probably from the memory pressure above.
- ledger T: the data says -19 on hit, the sim and framedata say -18 (combat2 is rebuilding the file).
- redline 22M: motion frames 10.5 and 11.5 are not whole frames (combat).

## Not tested yet
- Results → Rematch, and the whole 2v2 tag flow in the browser: these come after the memory fix (`QA_E2E_ONLY=tag` runs only the tag flow).
- Vow moves (IX); paper_tiger 2T and understory 2T (their trait variables are recomputed every frame).
- Speed on a real GPU. Every time measured here is SOFTWARE GL, NOT REPRESENTATIVE.
