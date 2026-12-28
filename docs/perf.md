# Performance: budgets, speed test, measurements

Owner: perf. Target machine: **MacBook Air M1 (fanless, 7-core GPU), Chrome or Safari, 60 fps locked**.
Everything in this file is either *measured in Node* (exact, machine independent counts: allocations, GL calls,
draw calls, triangles, CPU time on this box's CPU) or *estimated* (GPU time from `tools/gpucost.mjs`).
The build machine has **no GPU** (software rendering, a few fps), so no frame rate in this file is a real one.
The only real frame rates come from the speed test run on the founder's Mac.

## 1. Budget sheet

| what | budget | where it is checked |
| --- | --- | --- |
| frame | 16.7 ms, 60 fps locked, 1% low >= 58 fps | speed test card (FPS avg / 1% low / worst) |
| script (all JS in a frame) | <= 4 ms | speed test "Script ms", Node: `tests/perf/modules.test.mjs` |
| &nbsp; sim step + view | 0.6 ms | Node module test |
| &nbsp; computer players (both) | 0.6 ms | Node module test |
| &nbsp; renderer CPU side (incl. animator, skeleton, skinning upload) | 2.5 ms | Node module test (real renderer on a mock WebGL2) |
| &nbsp; audio | 0.4 ms | Node module test |
| &nbsp; HUD | rest | speed test "By part" row |
| graphics (GPU) | <= 10 ms | speed test "GPU" (timer query where the browser has it, else the sync probe); estimate: `node tools/gpucost.mjs` |
| draw calls | <= 90 | counted at the WebGL context in the speed test and in Node |
| triangles a fighter | 45,000 near / 12,000 far | model files (`assets/fighters/*/model.json` LODs) |
| triangles a stage | 200,000 | stage scenes |
| GPU memory | <= 250 MB | speed test "GPU memory estimate" (textures + buffers + targets, counted at the context) |
| garbage in a round | none (budget here: < 1 byte a frame per owner, steady play) | Node module test (V8 sampling heap profiler) |

## 2. The speed test (benchmark)

A fixed 60-second fight, computer vs computer (Meridian vs Meridian, level 6, seed 1) on **Tidal Lock**, the heaviest
stage, with counter-hit sparks on every hit, two windows of free meter so both fighters land a super (the super
motion is put in for them if the computer did not do it by the end of the window), camera cuts, wall splats and
stage breaks. **One sim step is drawn per screen refresh**, so every machine draws exactly the same 3,600 frames;
the card prints a fight hash: *same build + same hash = same fight*, so two reports can be compared.

How to start it:

- In the game: **Settings → Video → Speed test** (works inside a hosted page, where a URL query may not reach the page).
- From code / the console: `window.__loj.ctx.speedTest()` (options: `{ frames, pre, auto, warm, probe }`).
- By URL: `index.html?mode=bench` (`&auto=1` starts without the Start button, `&frames=600` shorter run,
  `&p1=…&p2=…&stage=…&level=…&seed=…` other fights, `&probe=0` no GPU probe, `&warm=0` no JIT warm-up).

The results card has **Copy results** (clipboard; if the browser refuses, the text is selected so Cmd+C copies it),
**Run again** and **Back to the game**. The copied text holds: build, browser, GPU name (and a SOFTWARE RENDERER
warning when the browser is not using the GPU), screen and internal resolution, fight hash, what happened in the fight,
how many skinned fighter models were drawn, FPS average / 1% low / worst / median, long frames, script ms with a
per-part table (render, computer players, sim, HUD, audio: average, 99th percentile, worst), GPU ms from
`EXT_disjoint_timer_query_webgl2` where present (Chrome on Mac usually has it, Safari does not), a GPU sync probe (the
same frozen frame drawn 60 times with a 1-pixel readback; CPU time and readback time subtracted), draw calls and
triangles counted at the WebGL context, dynamic resolution scale and how often it dropped or climbed, JS heap, the
browser's long-frame reports (PerformanceObserver `long-animation-frame`/`longtask`; browsers expose no GC entries),
and the GPU memory estimate. The fight starts only after the fighter models have streamed in.

The run loop itself allocates nothing (`tests/perf/bench.test.mjs` checks 0 B/frame with an integer clock). In the
browser each `performance.now()` result is a boxed number, so the 7 clock reads a frame cost about 100 bytes; that is
the measuring cost and is reported as such.

## 3. GPU cost (static estimate, `node tools/gpucost.mjs [--md|--json]`)

The tool reads every shader in `src/render/` and `src/render/char/`, counts texture fetches and arithmetic on the worst
path of the fragment shader (scalar-equivalent instructions; matrix multiplies weighted), and models a frame on an
M1 7-core GPU: 896 lanes at 1.278 GHz, 56 texture units, 68 GB/s, derated for the browser (ALU 45%, texture 55%,
bandwidth 60%). Internal resolution 0.9 MP (dynamic resolution), 4x MSAA, 2048 shadow map, post at canvas size
(2.3 MP), browser compositor to the 2880x1800 display. **An estimate, not a measurement**: it is there to say which
pass to look at first.

### Per shader

| program | FS tex | FS ~scalar | VS ~scalar | used for |
| --- | --- | --- | --- | --- |
| stage | 5 | 876 | 94 | stage, main pass (baked light, water, sky, glass) |
| stageShadow | 0 | 0 | 69 | stage casters, shadow pass |
| blob / caps | 5 | 549 | 116 / 149 | puppet bodies and debris (fighters without a model) |
| fx | 0 | 118 | 94 | sparks, dust, bursts, rings (blended) |
| post | 1 | 100 | 13 | grade, vignette, flash, grain, upscale |
| seg | 0 | 420 | 126 | ribbons and trails |
| char.skin | 7 | 776 | 289 | skinned fighter: skin |
| char.eye | 5 | 1159 | 289 | skinned fighter: eyes |
| char.gear | 7 | 861 | 289 | skinned fighter: suit and gear |
| char.haircap / strand / mouth | 7 / 5 / 5 | 551 / 477 / 354 | 289 | hair, mouth |
| char.shadow | 0 | 0 | 139 | skinned fighter, shadow pass |

### Frame estimates

| scene | estimate | biggest items (ms) |
| --- | --- | --- |
| fight (two fighters mid-screen) | **4.6 ms** of 10 | MSAA store+resolve 1.6, stage 1.3, compositor 0.7, post 0.5 |
| super close-up (one fighter a third of the screen, bursts, flash) | **4.9 ms** | MSAA 1.6, stage 1.0, post 0.5, gear 0.4, fx 0.2 |
| 2v2 tag, four fighters on screen | **4.7 ms** | as fight |

Findings:

1. **Fits with room** on the model (about half the 10 ms budget). The single biggest item is not a shader: it is
   memory traffic for the 4x MSAA target (storing samples and resolving). On a tile GPU most of it goes away if the
   driver is told the depth and the multisampled colour are dead after the resolve: `gl.invalidateFramebuffer` on
   the read framebuffer around the `blitFramebuffer` (sent to render). Expected about 1 ms.
2. Stage fragment shader is the heaviest shader per screen (water and lit paths ~800-870 instructions, 5 shadow taps).
   If the Mac report shows GPU > 10 ms, the stage's shadow filter on the far background is the next lever.
3. Fighter shaders are heavy per pixel (eye 1159, gear 861) but cover little of the screen; they matter in supers.
4. Post runs at canvas resolution (2.3 MP), not at the 0.9 MP internal one: 0.5 ms. Fine.
5. Everything is `highp`; `mediump` in post and fx would help Safari a little. Low priority.

## 4. CPU profile (Node, `node --expose-gc tests/perf/modules.test.mjs [--report]`)

The real renderer (`createRenderer`) runs on a mock WebGL2 context (every WebGL2 method and constant name read from
Chromium, in `tests/perf/webgl2-names.json`), with the real sim, both computer players, animator, skeletons and
skinning, and the real audio module on a mock audio context. 15,000 frames warm-up, then 3,000 measured frames of the
bench fight (3 rounds). Times are this build machine's CPU (shared with other jobs), roughly comparable to an M1 core.

Latest run, after the chartech, render, anim and ai fixes below landed:

| part | avg ms a frame | 99th | budget |
| --- | --- | --- | --- |
| sim step + view | 0.003 | 0.021 | 0.6 |
| computer players (both) | 0.003 | 0.017 | 0.6 |
| renderer CPU side (with animator + skeleton) | 0.063 | 0.107 | 2.5 |
| audio | 0.001 | 0.005 | 0.4 |
| **all** | **0.069** | | 4.0 (HUD measured in the browser) |

GL calls 300 a frame (uniform3f 60, uniform3fv 28, activeTexture 22, useProgram 22, bindTexture 19, drawElements 18);
**draw calls 23.9 a frame** (budget 90; 43.6 before the chartech batching). Self time by owner: chartech 0.034 ms
(`skeleton.js solve` 0.015), render 0.025, sim 0.003, anim 0.003, ai 0.002.

The first run (before the fixes) read: renderer 0.63 ms (99th 6.0, model upload on first use), sim 0.045, ai 0.033,
audio 0.007, all 0.72 ms; `skeleton.js solve` 0.33 ms; 409 GL calls, 43.6 draws. In the headless browser (software GL)
the speed test then counted 42 draws average, 44 worst, about 167k triangles, GPU memory estimate 73 MB (targets 34,
textures 35, buffers 4). These timings are this shared build machine's CPU, not the Mac.

### Garbage a frame, steady play (budget < 1 byte per owner)

| owner | first run | latest | where (latest) |
| --- | --- | --- | --- |
| chartech | **2,690** | 420 (in flux: edits in progress) | `chardraw.js finishPose` 275 (face tables: boxed weight + for-in), `retarget.js retargetPuppet` 126, `skeleton.js setWorld` 16 (was `retarget.js` `Math.hypot`) |
| render | 375 | 24 | `renderer.js frame` 17, `fx.js updatePool` 4, `processEvents` 2, `camera.js cameraHit` 1 |
| anim | 470 | **0** (anim's own run: warm-up of every state before TurboFan, rare helpers inlined) | |
| audio | 19 | **0.8** | |
| ai | 1.7 | **0** | |
| sim | 0.1 | **0.2** | |
| bench | 0 | 0 (0.5 with the real clock: boxed `performance.now()`) | |

The first run was about 3.5 KB a frame (210 KB a second, a young-generation GC every couple of seconds); the latest is
about 0.45 KB a frame, nearly all of it chartech's face and retarget code, which is being reworked. The cause is the same everywhere: in V8 a double passed to or returned from a call that is not
inlined is boxed (16 bytes); `Math.hypot` allocates in its builtin (measured: ~56 bytes more a call than `Math.sqrt` of
the sum of squares). Fixes: `Math.hypot(x, y, z)` to `Math.sqrt(x*x + y*y + z*z)`; pass doubles through a module-level
`Float64Array` scratch; write results into a typed-array slot instead of returning them. 

### Top fixes sent

- **chartech** (landed, measured above): `Math.hypot` to `Math.sqrt` in `retarget.js` (5 sites,
  -2.7 KB/frame expected); `skeleton.js` matrix helpers unrolled and the skin loop fused (chartech measures ~6 µs a
  fighter for `solve`); draw batches built at load: neighbouring submeshes with the same shader and maps merged, uniforms
  set once per program switch, textures bound on change, shadow casters merged: **6 main + 3 shadow draws a fighter
  (was 11 + 8)**, which keeps 4 fighters in 2v2 tag well under 90; LOD0 to be rebuilt under 44.9k triangles (45,968 now).
- **render**: `updateAnimator` and `mat4LookAt` arguments through `Float64Array`s, inline `damp`, `m3Euler` via a scratch
  array in `solvePuppet`; `invalidateFramebuffer` around the MSAA resolve; `charDrawCount` counts eye/mouth/strand shadow
  draws that `drawShadow` skips.
- **anim**: `updateAnimatorF(A, pv, nv, F, frame, globalStop)` taking a `Float64Array`; scratch arrays in pivotBody,
  rotFrame, statePose, runCycle, gait.
- **audio**: intensity every 6th frame or into a slot; `rnd` / `panX` into slots.
- **ai**: `halfWidthCm` cached per stage.
- **sim**: nothing needed.

## 5. When the founder's speed report comes in

Go down the copied card:

| card line | if over budget | owner / first fix |
| --- | --- | --- |
| GPU says SOFTWARE RENDERER | the browser is not using the GPU: nothing else on the card means anything | founder: turn on hardware acceleration in the browser settings |
| Skinned fighter models drawn < 2 of 2 | models did not load: numbers are for the stand-in puppets | render / chartech: model loading |
| FPS 1% low < 58 but script and GPU fine | display not at 60 Hz, or GC / long frames | look at "Long frames" and JS heap; garbage list above |
| Script ms > 4 | the "By part" rows say who | render (skeleton, GL calls), ai, sim, hud, audio |
| GPU ms > 10 | resolution scale at its floor | render: MSAA invalidate, MSAA 4 to 2 on Safari, stage shadow taps; chartech: eye/gear shaders |
| Draw calls > 90 | | chartech: merged draws; render: stage batches |
| GPU memory > 250 MB | | chartech: texture sizes (about 36 MB a fighter today) |
| Resolution scale drops often | GPU bound | as the GPU line |

## 6. Tests

- `node --expose-gc tests/perf/bench.test.mjs`: the speed test's fight runs in Node twice to the same hash with
  supers, hits and the software-renderer warning; the run loop allocates 0 bytes a frame. With `QA_BROWSER=1` it also
  opens the speed test headless (software GL) by URL and checks the browser's hash equals Node's, draw calls and
  triangles are counted, the Copy button exists; then starts it in place through `__loj.ctx.speedTest()`, clicks
  Copy and Back to the game, and checks the game comes back.
- `node --expose-gc tests/perf/modules.test.mjs [--report]`: per-module script time and garbage budgets (section 4).
  It fails on garbage for any owner over 1 byte a frame; at the latest run that was chartech and render
  (420 and 24 bytes); every time budget passes. About 6 seconds.
- `node tools/gpucost.mjs`: the GPU estimate (section 3); `node tests/perf/gpucost.test.mjs` checks the tool finds
  every program and the three scene estimates stay under 10 ms.
