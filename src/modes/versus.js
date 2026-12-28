// Versus: two players on one keyboard, player vs CPU, or CPU vs CPU. Best of three (rules.json).
// main.js owns the loop and the sim calls; this mode decides who presses what and when the match is over.
// inputs(), afterStep() and afterFrame() run inside a round: no allocation.

import { SIM_MASK } from '../core/input-bits.js';

const RESULTS_DELAY = 100;   // frames after matchEnd before the results screen (win pose plays)

// name: 'versus', or 'ladder' (a versus match the UI strings into a ladder; results carry the name).
export function createVersus(game, name) {
  const mode = {
    name: name || 'versus',
    session: null,
    cpus: [null, null],
    matchEndAt: -1,
    resultsShown: false,
    resultArgs: { winner: -1, fighters: ['', ''], names: ['', ''], wins: [0, 0], line: '', mode: name || 'versus', cpu: null, teams: null },

    // setup: { fighters:[entryA, entryB], stage:{json, compiled}, cpu:[lvl, lvl], seed }
    begin(setup) {
      const { sim, ai } = game.parts;
      const a = setup.fighters[0], b = setup.fighters[1];
      // story fights against the Regent carry his rule per round (docs/story/format.md, fight.rules)
      const decrees = setup.story && Array.isArray(setup.story.rules) ? setup.story.rules : null;
      const m = sim.createMatch({ fighters: [a.compiled, b.compiled], rules: game.rules, stage: setup.stage.compiled, seed: setup.seed | 0 || 1, mode: 'versus', decrees });
      mode.session = { m, setup };
      for (let i = 0; i < 2; i++) {
        const lvl = setup.cpu[i] | 0;
        mode.cpus[i] = lvl > 0
          ? ai.createCpu({ level: lvl, player: i, mode: 'versus', rules: game.rules, seed: (Math.imul(setup.seed | 0, 31) + i * 7919 + 1) | 0, fighter: setup.fighters[i].json, opponent: setup.fighters[1 - i].json })
          : null;
      }
      mode.matchEndAt = -1;
      mode.resultsShown = false;
      return m;
    },

    humans() { return (mode.cpus[0] ? 0 : 1) + (mode.cpus[1] ? 0 : 1); },

    // Device bits -> sim bits for both sides. out is an Int32Array(2) owned by main.
    inputs(bits, view, events, out) {
      const c0 = mode.cpus[0], c1 = mode.cpus[1];
      out[0] = c0 ? c0.think(view, events) & SIM_MASK : bits[0] & SIM_MASK;
      out[1] = c1 ? c1.think(view, events) & SIM_MASK : bits[1] & SIM_MASK;
      if (mode.matchEndAt >= 0) { out[0] = 0; out[1] = 0; }
    },

    afterStep(view, events) {
      const ROUND_START = game.parts.events.ROUND_START;
      const n = events.count, d = events.data;
      for (let k = 0; k < n; k++) {
        if (d[k * 8] === ROUND_START) { if (mode.cpus[0]) mode.cpus[0].reset(); if (mode.cpus[1]) mode.cpus[1].reset(); }
      }
      if (mode.matchEndAt < 0 && view.phase === 'matchEnd') mode.matchEndAt = view.frame;
    },

    // Once per rendered frame, after the steps.
    afterFrame(view, frameEvents) {
      game.ui.hud(view, frameEvents);
      if (mode.matchEndAt >= 0 && !mode.resultsShown && view.frame - mode.matchEndAt >= RESULTS_DELAY) {
        mode.resultsShown = true;
        game.onMatchOver(mode.results(view));
      }
    },

    results(view) {
      const r = mode.resultArgs, s = mode.session.setup;
      r.winner = view.wins[0] > view.wins[1] ? 0 : view.wins[1] > view.wins[0] ? 1 : -1;
      r.fighters[0] = s.fighters[0].json.id; r.fighters[1] = s.fighters[1].json.id;
      r.names[0] = s.fighters[0].json.name; r.names[1] = s.fighters[1].json.name;
      r.wins[0] = view.wins[0]; r.wins[1] = view.wins[1];
      const w = r.winner >= 0 ? s.fighters[r.winner].json : null;
      const lines = w && w.lines && w.lines.win;
      r.line = lines && lines.length ? lines[(view.frame >>> 0) % lines.length] : '';
      r.cpu = s.cpu;
      return r;
    },

    end() {
      mode.session = null;
      mode.cpus[0] = mode.cpus[1] = null;
    },
  };
  return mode;
}
