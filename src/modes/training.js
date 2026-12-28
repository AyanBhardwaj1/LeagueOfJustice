// Training: player 1 against a dummy (player 2). Dummy stance, guard options, record/playback,
// instant reset, frame data on screen (the UI's training panel reads the view and `info`).
// inputs(), afterStep(), afterFrame() run every frame: no allocation.

import { SIM_MASK, LEFT, RIGHT, UP, DOWN } from '../core/input-bits.js';

export const REC_MAX = 600;     // 10 s of dummy recording per slot
export const REC_SLOTS = 3;
const REC_LEAD = 30;            // frames of "get ready" before recording starts

// Mirror left/right so a recording plays the same way whichever side the dummy faces.
function mirror(b) {
  const l = b & LEFT, r = b & RIGHT;
  return (b & ~(LEFT | RIGHT)) | (l ? RIGHT : 0) | (r ? LEFT : 0);
}

export function createTraining(game) {
  const recs = [new Uint16Array(REC_MAX), new Uint16Array(REC_MAX), new Uint16Array(REC_MAX)];
  let rec = recs[0];
  const info = {
    recording: false, armed: false, playing: false, loop: true,
    slot: 1, slots: REC_SLOTS, slotLen: new Int32Array(REC_SLOTS + 1),   // slotLen[1..3]
    recLen: 0, recPos: 0, recMax: REC_MAX,
    dummy: 'stand', cpuLevel: 3, layout: 'center',
    options: { dummyGuard: 'none', infiniteHealth: true, infiniteMeter: false, counterHitAll: false, showBoxes: false },
    keys: 'Backspace reset, 7 8 9 reset left, middle, right, 0 record the dummy, - play the recording',
  };
  let armedFor = 0;
  let cpu = null;

  const mode = {
    name: 'training',
    session: null,
    info,

    begin(setup) {
      const { sim } = game.parts;
      const a = setup.fighters[0], b = setup.fighters[1];
      const m = sim.createMatch({ fighters: [a.compiled, b.compiled], rules: game.rules, stage: setup.stage.compiled, seed: setup.seed | 0 || 1, mode: 'training' });
      mode.session = { m, setup };
      const o = info.options;
      sim.setOption(m, 'dummy', 1);
      sim.setOption(m, 'infiniteHealth', o.infiniteHealth);
      sim.setOption(m, 'infiniteMeter', o.infiniteMeter);
      sim.setOption(m, 'dummyGuard', o.dummyGuard);
      sim.setOption(m, 'counterHitAll', o.counterHitAll);
      sim.setOption(m, 'showBoxes', o.showBoxes);
      info.recording = info.armed = info.playing = false;
      info.recPos = 0;
      cpu = null;
      if (info.dummy === 'cpu') mode.makeCpu();
      return m;
    },

    makeCpu() {
      const s = mode.session && mode.session.setup;
      if (!s) return;
      cpu = game.parts.ai.createCpu({ level: info.cpuLevel, player: 1, seed: 77, fighter: s.fighters[1].json, opponent: s.fighters[0].json });
    },

    humans() { return 1; },

    option(key, value) {
      const m = mode.session && mode.session.m;
      if (key === 'dummyStance' || key === 'dummy') {
        info.dummy = value;
        if (value === 'cpu') mode.makeCpu(); else cpu = null;
        return;
      }
      if (key === 'cpuLevel') { info.cpuLevel = value | 0; if (info.dummy === 'cpu') mode.makeCpu(); return; }
      if (key === 'loop') { info.loop = !!value; return; }
      if (key in info.options) info.options[key] = value;
      if (m) game.parts.sim.setOption(m, key, value);
      if (key === 'showBoxes' && game.renderer.setOptions) game.renderer.setOptions({ showBoxes: !!value });
    },

    reset(layout) {
      const m = mode.session && mode.session.m;
      if (!m) return;
      info.layout = layout || info.layout || 'center';
      game.parts.sim.resetPositions(m, info.layout);
      if (info.playing) info.recPos = 0;
      if (cpu) cpu.reset();
      game.resyncViews();
    },

    // slot 1..3 (the UI's slots); no slot = the current one. Calling record() again stops it.
    useSlot(slot) {
      const k = slot >= 1 && slot <= REC_SLOTS ? slot | 0 : info.slot;
      info.slot = k; rec = recs[k - 1]; info.recLen = info.slotLen[k];
    },
    record(slot) {
      if (info.recording || info.armed) { mode.stopRecording(); return; }
      mode.useSlot(slot);
      info.playing = false;
      info.armed = true; armedFor = 0;
      info.recLen = 0; info.recPos = 0; info.slotLen[info.slot] = 0;
    },
    playback(slot) {
      if (info.playing && (slot == null || slot === info.slot)) { info.playing = false; return; }
      if (info.recording || info.armed) mode.stopRecording();
      mode.useSlot(slot);
      if (info.recLen > 0) { info.playing = true; info.recPos = 0; }
    },
    stopRecording() {
      if (info.recording) info.slotLen[info.slot] = info.recLen;
      info.armed = false;
      info.recording = false;
      info.playing = false;
    },

    inputs(bits, view, events, out) {
      const me = bits[0] & SIM_MASK;
      const dummyFacing = view.p[1].facing < 0 ? -1 : 1;
      if (info.armed) {
        // player 1 takes the dummy; both stand still for the lead-in
        out[0] = 0; out[1] = 0;
        if (++armedFor >= REC_LEAD) { info.armed = false; info.recording = true; info.recLen = 0; }
        return;
      }
      if (info.recording) {
        out[0] = 0; out[1] = me;
        rec[info.recLen++] = dummyFacing < 0 ? mirror(me) : me;
        info.slotLen[info.slot] = info.recLen;
        if (info.recLen >= REC_MAX) info.recording = false;
        return;
      }
      out[0] = me;
      if (info.playing) {
        const b = rec[info.recPos++];
        out[1] = dummyFacing < 0 ? mirror(b) : b;
        if (info.recPos >= info.recLen) { if (info.loop) info.recPos = 0; else info.playing = false; }
        return;
      }
      const d = info.dummy;
      if (d === 'cpu' && cpu) out[1] = cpu.think(view, events) & SIM_MASK;
      else if (d === 'crouch') out[1] = DOWN;
      else if (d === 'jump') out[1] = UP;
      else if (d === 'human') out[1] = bits[1] & SIM_MASK;   // player 2's device drives the dummy
      else out[1] = 0;
    },

    afterStep() {},

    afterFrame(view, frameEvents) {
      game.ui.hud(view, frameEvents);
      game.ui.training(view, info);
    },

    // Keys while training (only while a training session runs and no menu is open).
    // 7 8 9 sit left, middle, right on the keyboard like the resets they do. Keys the player bound
    // to a fight action are skipped by main.js (the laptop preset uses Digit1 for start).
    key(code) {
      if (code === 'Backspace') mode.reset(info.layout);
      else if (code === 'Digit7') mode.reset('left');
      else if (code === 'Digit8') mode.reset('center');
      else if (code === 'Digit9') mode.reset('right');
      else if (code === 'Digit0') mode.record();
      else if (code === 'Minus') mode.playback();
      else return false;
      return true;
    },

    end() { mode.session = null; cpu = null; info.recording = info.armed = info.playing = false; },
  };
  return mode;
}
