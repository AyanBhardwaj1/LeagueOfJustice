// 2 vs 2 Tag (docs/CONTRACT.md section 11): each side is a team of two, one on point.
// Player vs CPU, two players, or CPU vs CPU. Best of three (rules.round / rules.tag).
// main.js owns the loop and the sim calls; this mode decides who presses what and when the match is over.
// inputs(), afterStep() and afterFrame() run inside a round: no allocation.
//
// CPU: one createCpu per team member (each knows its own fighter's moves); the one whose fighter is
// on point (view.team[side].point) presses the buttons. createCpu gets mode 'tag' and the partner and
// both opponents, so the AI can decide tags and assists itself (contract section 11, CPU).
//
// Needs the sim's tag mode. Until sim.createMatch understands teams (view.team present after the first
// fillView), begin() throws a plain error and the UI says so: there is no stand-in.

import { SIM_MASK } from '../core/input-bits.js';

const RESULTS_DELAY = 100;   // frames after matchEnd before the results screen (win pose plays)

export function createTag(game) {
  const mode = {
    name: 'tag',
    session: null,
    cpus: [[null, null], [null, null]],   // [side][member]
    level: [0, 0],
    matchEndAt: -1,
    resultsShown: false,
    resultArgs: {
      winner: -1, fighters: ['', ''], names: ['', ''], wins: [0, 0], line: '', mode: 'tag', cpu: null,
      teams: [['', ''], ['', '']], teamNames: [['', ''], ['', '']],
    },

    // setup: { teams: [[entryA1, entryA2], [entryB1, entryB2]], stage: {json, compiled}, cpu: [lvl, lvl], seed }
    begin(setup) {
      const { sim, ai } = game.parts;
      const T = setup.teams;
      const m = sim.createMatch({
        fighters: [[T[0][0].compiled, T[0][1].compiled], [T[1][0].compiled, T[1][1].compiled]],
        rules: game.rules, stage: setup.stage.compiled, seed: setup.seed | 0 || 1, mode: 'tag',
      });
      // the contract's sign that tag is really running: view.team exists
      const probe = sim.createView();
      sim.fillView(m, probe);
      if (!probe.team || !probe.team[0] || !probe.team[1]) {
        throw new Error('2 vs 2 Tag needs the sim\'s tag mode (contract section 11), which is not in this build yet.');
      }
      mode.session = { m, setup };
      for (let side = 0; side < 2; side++) {
        const lvl = setup.cpu[side] | 0;
        mode.level[side] = lvl;
        for (let k = 0; k < 2; k++) {
          mode.cpus[side][k] = lvl > 0
            ? ai.createCpu({
              level: lvl, player: side, mode: 'tag', rules: game.rules,
              seed: (Math.imul(setup.seed | 0, 31) + side * 7919 + k * 104729 + 1) | 0,
              fighter: T[side][k].json, partner: T[side][1 - k].json,
              opponent: T[1 - side][0].json, opponents: [T[1 - side][0].json, T[1 - side][1].json],
            })
            : null;
        }
      }
      mode.matchEndAt = -1;
      mode.resultsShown = false;
      return m;
    },

    humans() { return (mode.level[0] > 0 ? 0 : 1) + (mode.level[1] > 0 ? 0 : 1); },

    // Device bits -> sim bits for both sides. out is an Int32Array(2) owned by main.
    inputs(bits, view, events, out) {
      for (let side = 0; side < 2; side++) {
        if (mode.level[side] > 0) {
          const t = view.team && view.team[side];
          const c = mode.cpus[side][t && t.point === 1 ? 1 : 0];
          out[side] = c ? c.think(view, events) & SIM_MASK : 0;
        } else out[side] = bits[side] & SIM_MASK;
      }
      if (mode.matchEndAt >= 0) { out[0] = 0; out[1] = 0; }
    },

    afterStep(view, events) {
      const E = game.parts.events;
      const ROUND_START = E.ROUND_START, TAG_IN = E.TAG_IN != null ? E.TAG_IN : -1;
      const n = events.count, d = events.data;
      for (let k = 0; k < n; k++) {
        const type = d[k * 8];
        if (type === ROUND_START) {
          for (let s = 0; s < 2; s++) for (let j = 0; j < 2; j++) if (mode.cpus[s][j]) mode.cpus[s][j].reset();
        } else if (type === TAG_IN) {
          // the fighter coming in starts fresh (its CPU was not watching)
          const side = d[k * 8 + 2];
          if (side === 0 || side === 1) {
            const t = view.team && view.team[side];
            const c = mode.cpus[side][t && t.point === 1 ? 1 : 0];
            if (c) c.reset();
          }
        }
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

    // ui reads: winner, fighters (point ids), teams, wins, line, mode, cpu
    results(view) {
      const r = mode.resultArgs, T = mode.session.setup.teams;
      r.winner = view.wins[0] > view.wins[1] ? 0 : view.wins[1] > view.wins[0] ? 1 : -1;
      for (let s = 0; s < 2; s++) {
        const t = view.team && view.team[s];
        const pt = t && t.point === 1 ? 1 : 0;
        r.teams[s][0] = T[s][0].json.id; r.teams[s][1] = T[s][1].json.id;
        r.teamNames[s][0] = T[s][0].json.name; r.teamNames[s][1] = T[s][1].json.name;
        r.fighters[s] = T[s][pt].json.id;
        r.names[s] = T[s][0].json.name + ' & ' + T[s][1].json.name;
        r.wins[s] = view.wins[s];
      }
      // the winning team's point fighter speaks
      let w = null;
      if (r.winner >= 0) {
        const t = view.team && view.team[r.winner];
        w = T[r.winner][t && t.point === 1 ? 1 : 0].json;
      }
      const lines = w && w.lines && w.lines.win;
      r.line = lines && lines.length ? lines[(view.frame >>> 0) % lines.length] : '';
      r.cpu = mode.session.setup.cpu;
      return r;
    },

    end() {
      mode.session = null;
      mode.cpus[0][0] = mode.cpus[0][1] = mode.cpus[1][0] = mode.cpus[1][1] = null;
      mode.level[0] = mode.level[1] = 0;
    },
  };
  return mode;
}
