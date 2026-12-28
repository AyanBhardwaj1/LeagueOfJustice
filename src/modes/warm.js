// Idle-time JIT warm-up (owner: cse).
// V8 boxes every double (and int32 above 2^30) in its first tiers, and a function called once per
// frame reaches its top tier only after ~5000 calls (about 85 s at 60 Hz). Until then the hot paths
// make garbage. While the title and menus are up, this runs a throwaway headless CPU vs CPU match in
// small time slices (sim step, fillView, CPU think, the versus mode's input path), so those functions
// are optimized before round 1. It never touches the real match, the renderer, the UI or audio, and
// it stops the moment a real fight starts. Optimized code is shared by every closure made from the
// same function, so warming a throwaway instance warms the real one.

import { createVersus } from './versus.js';
import { createTag } from './tag.js';

export const WARM_FRAMES = 6000;
const SLICE_MS = 6;

// onError(e): called once if the throwaway match throws (a real sim/AI bug; the warm-up then stops).
export function createWarmup(game, now, onError) {
  const w = {
    frames: 0, running: false, done: false, ms: 0, error: null,
    stop() { w.running = false; },
    // fighters: [entryA, entryB] ({json, compiled}); stage: {json, compiled}
    start(fighters, stage) {
      if (w.running || w.done) return;
      const P = game.parts;
      const fake = {
        parts: P, rules: game.rules,
        ui: { hud() {}, training() {}, show() {} },
        renderer: { setOptions() {} },
        onMatchOver() {},
        resyncViews() {},
      };
      let mode, m, vA, vB;
      const IN = new Int32Array(2);
      const NONE = [0, 0];
      let seed = 1;
      // matches alternate: versus, then 2 vs 2 tag (its own sim paths: tags, assists, partner frames;
      // the tag CPU presses TAG and ASSIST itself), so both are optimized before the first real fight
      let round = 0;
      function fresh() {
        const a = fighters[0], b = fighters[1];
        if (round++ % 2 === 0) {
          mode = createVersus(fake);
          m = mode.begin({ mode: 'versus', fighters, stage, cpu: [6, 6], seed: seed++, ids: [a.id, b.id], stageId: stage.id });
        } else {
          mode = createTag(fake);
          try {
            m = mode.begin({ mode: 'tag', teams: [[a, b], [b, a]], fighters: [a, b], stage, cpu: [6, 6], seed: seed++ });
          } catch (e) {   // a sim without tag: keep warming versus
            mode = createVersus(fake);
            m = mode.begin({ mode: 'versus', fighters, stage, cpu: [6, 6], seed: seed++, ids: [a.id, b.id], stageId: stage.id });
          }
        }
        P.sim.fillView(m, vA); P.sim.fillView(m, vB);
      }
      try {
        vA = P.sim.createView(); vB = P.sim.createView();
        fresh();
      } catch (e) { w.error = e; w.done = true; if (onError) onError(e); return; }
      w.running = true;
      const slice = () => {
        if (!w.running) return;
        const t0 = now();
        try {
          while (now() - t0 < SLICE_MS && w.frames < WARM_FRAMES) {
            mode.inputs(NONE, vB, m.events, IN);
            P.sim.step(m, IN[0], IN[1]);
            const t = vA; vA = vB; vB = t;
            P.sim.fillView(m, vB);
            mode.afterStep(vB, m.events);
            w.frames++;
            // a new match at matchEnd, and halfway through, so the tag match gets its share
            if (vB.phase === 'matchEnd' || (round === 1 && w.frames === WARM_FRAMES >> 1)) fresh();
          }
        } catch (e) {
          w.error = e; w.running = false; w.done = true;
          if (onError) onError(e);
          return;
        }
        w.ms += now() - t0;
        if (w.frames >= WARM_FRAMES) { w.running = false; w.done = true; mode.end(); return; }
        setTimeout(slice, 0);
      };
      setTimeout(slice, 0);
    },
  };
  return w;
}
