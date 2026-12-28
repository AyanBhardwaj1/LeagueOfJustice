// League of Justice: music instruments, rendered once into sample buffers (pure, Node and browser).
// Each builder returns { sr, ch: [Float32Array, ...] }. Melodic sounds use 24 kHz to save memory;
// cymbals and hats keep 48 kHz.

import {
  makeRng, rnd, buf, normalize, trim, drive, dcBlock, room, mtof, filter,
  addTone, addNoise, addPartials, addFM, addGrains, mixInto,
} from './dsp.js';

const HI = 48000, LO = 24000, LOW = 16000; // LOW for dark, low-passed sounds
const mono = (b, sr) => ({ sr, ch: [b] });

// ---- drums (midi numbers in the usual drum-map spirit; our own sounds) -----------------
export const DRUM = {
  KICK: 36, SNARE: 38, CLAP: 39, TOM_LO: 41, HAT: 42, TOM_MID: 45, HAT_OPEN: 46, TAIKO: 35, CRASH: 49, SHAKER: 70, RIM: 37, BOOM: 33, HULL: 34, HALYARD: 81, CHAIN: 82,
  // slate quarry
  ANVIL: 56, THUNDER_C: 30, STOMP: 31, STOMP_DRY: 32,
  // forest of glass
  HEART: 29, GLASS_SHAKE: 71,
  // neon freight yard
  KICK_IND: 28, CLANK: 57, RAIL: 58, CLACK: 59, SPARK: 72,
  // opera house
  TIMPANI: 47, TIMPANI_LO: 43, WINCH: 83,
  // glacier station
  CREAK: 84, ICE_CRACK: 85, FRAME: 86,
};

export function drum(id, seed = 3) {
  const r = makeRng(seed + id * 977);
  let b, sr = HI;
  switch (id) {
    case DRUM.KICK: {
      b = buf(0.45, sr);
      addTone(b, { f0: 160, f1: 46, glide: 0.028, dur: 0.42, amp: 1, a: 0.001, d: 0.14 }, sr);
      addNoise(b, { dur: 0.01, amp: 0.4, d: 0.002, hp: 2000 }, r, sr);
      drive(b, 1.8); break;
    }
    case DRUM.BOOM: { // deep cinematic hit
      b = buf(1.6, sr);
      addTone(b, { f0: 90, f1: 32, glide: 0.12, dur: 1.5, amp: 1, a: 0.002, d: 0.45 }, sr);
      addNoise(b, { dur: 0.6, amp: 0.4, d: 0.12, lp: 400 }, r, sr);
      drive(b, 1.6); b = room(b, { size: 0.8, mix: 0.25, tail: 0.8 }, sr); break;
    }
    case DRUM.SNARE: {
      b = buf(0.4, sr);
      addTone(b, { f0: 240, f1: 185, glide: 0.01, dur: 0.15, amp: 0.6, d: 0.04 }, sr);
      addNoise(b, { dur: 0.3, amp: 0.8, d: 0.07, bp: 3200, q: 0.6 }, r, sr);
      addNoise(b, { dur: 0.1, amp: 0.4, d: 0.02, hp: 6000 }, r, sr);
      drive(b, 1.5); b = room(b, { size: 0.35, mix: 0.18, tail: 0.3 }, sr); break;
    }
    case DRUM.CLAP: {
      b = buf(0.4, sr);
      for (let k = 0; k < 4; k++) addNoise(b, { t: k * 0.011, dur: k === 3 ? 0.25 : 0.02, amp: 0.7, d: k === 3 ? 0.06 : 0.006, bp: 1400, q: 1.1 }, r, sr);
      b = room(b, { size: 0.4, mix: 0.25, tail: 0.3 }, sr); break;
    }
    case DRUM.RIM: {
      b = buf(0.15, sr);
      addTone(b, { f0: 1700, dur: 0.05, amp: 0.6, d: 0.008 }, sr);
      addNoise(b, { dur: 0.03, amp: 0.5, d: 0.004, bp: 4000 }, r, sr); break;
    }
    case DRUM.HAT: {
      b = buf(0.12, sr);
      addNoise(b, { dur: 0.1, amp: 0.8, d: 0.016, hp: 7500 }, r, sr);
      addPartials(b, { f: 3200, dur: 0.08, amp: 0.05, d: 0.02, partials: [[1, 1], [1.47, 1], [1.83, 1], [2.31, 1]] }, sr); break;
    }
    case DRUM.HAT_OPEN: {
      b = buf(0.5, sr);
      addNoise(b, { dur: 0.45, amp: 0.7, d: 0.13, hp: 6500 }, r, sr);
      addPartials(b, { f: 3200, dur: 0.4, amp: 0.05, d: 0.1, partials: [[1, 1], [1.47, 1], [1.83, 1], [2.31, 1]] }, sr); break;
    }
    case DRUM.SHAKER: {
      b = buf(0.12, sr);
      addNoise(b, { dur: 0.1, amp: 0.6, a: 0.02, d: 0.02, bp: 6000, q: 0.8 }, r, sr); break;
    }
    case DRUM.CRASH: {
      b = buf(2.2, sr);
      addNoise(b, { dur: 2.1, amp: 0.6, a: 0.001, d: 0.55, hp: 4000 }, r, sr);
      addNoise(b, { dur: 1.0, amp: 0.3, d: 0.2, bp: 2500, q: 0.6 }, r, sr);
      addPartials(b, { f: 410, dur: 2, amp: 0.04, d: 0.6, partials: [[1, 1], [1.59, 1], [2.13, 1], [2.71, 1], [3.3, 1], [4.1, 1]] }, sr); break;
    }
    case DRUM.TOM_LO: case DRUM.TOM_MID: {
      const f = id === DRUM.TOM_LO ? 92 : 130;
      b = buf(0.6, sr);
      addTone(b, { f0: f * 1.6, f1: f, glide: 0.02, dur: 0.55, amp: 1, d: 0.13 }, sr);
      addNoise(b, { dur: 0.08, amp: 0.3, d: 0.015, lp: 1500 }, r, sr);
      drive(b, 1.4); b = room(b, { size: 0.45, mix: 0.2, tail: 0.4 }, sr); break;
    }
    case DRUM.TAIKO: { // big drum with skin slap
      b = buf(1.0, sr);
      addTone(b, { f0: 120, f1: 62, glide: 0.04, dur: 0.9, amp: 1, a: 0.002, d: 0.2 }, sr);
      addNoise(b, { dur: 0.15, amp: 0.45, d: 0.03, bp: 700, q: 0.7 }, r, sr);
      addNoise(b, { dur: 0.4, amp: 0.3, d: 0.1, lp: 300 }, r, sr);
      drive(b, 1.6); b = room(b, { size: 0.7, mix: 0.28, tail: 0.7 }, sr); break;
    }
    case DRUM.HULL: { // a ship's hull struck from inside: deep, wooden, wet
      b = buf(1.2, sr);
      addTone(b, { f0: 95, f1: 52, glide: 0.05, dur: 1.0, amp: 1, a: 0.002, d: 0.22 }, sr);
      addTone(b, { f0: 210, f1: 160, glide: 0.02, dur: 0.3, amp: 0.35, d: 0.05 }, sr); // the wood
      addNoise(b, { dur: 0.25, amp: 0.4, d: 0.05, bp: 420, q: 1.4 }, r, sr);
      addNoise(b, { t: 0.02, dur: 0.5, amp: 0.12, a: 0.02, d: 0.12, bp: 1400, bpEnd: 500, q: 2, sweep: 0.2 }, r, sr); // water
      drive(b, 1.5); b = room(b, { size: 0.8, damp: 0.6, mix: 0.3, tail: 0.9 }, sr); break;
    }
    case DRUM.HALYARD: { // a rope's metal clip against a mast in the wind
      b = buf(1.0, sr);
      addPartials(b, { f: 1480, dur: 0.9, amp: 0.4, d: 0.18, partials: [[1, 1], [2.17, 0.6, 0.7], [3.41, 0.35, 0.5], [5.02, 0.2, 0.35]] }, sr);
      addNoise(b, { dur: 0.02, amp: 0.3, d: 0.003, hp: 3000 }, r, sr);
      b = room(b, { size: 0.7, mix: 0.3, tail: 0.6 }, sr); break;
    }
    case DRUM.CHAIN: { // a short rattle of wet chain
      b = buf(0.5, sr);
      addGrains(b, { dur: 0.25, rate: 160, rateEnd: 40, amp: 0.6, tonal: true, fMin: 2200, fMax: 5200, grainDur: 0.02, fade: true }, r, sr);
      addNoise(b, { dur: 0.2, amp: 0.15, a: 0.01, d: 0.05, bp: 3000, q: 1 }, r, sr);
      b = room(b, { size: 0.6, mix: 0.25, tail: 0.4 }, sr); break;
    }
    case DRUM.ANVIL: { // a hammer on an anvil: hard click, bright inharmonic ring
      b = buf(1.4, sr);
      addNoise(b, { dur: 0.012, amp: 0.8, d: 0.002, hp: 2500 }, r, sr);
      addPartials(b, { f: 1180, dur: 1.3, amp: 0.5, d: 0.35, partials: [[1, 1], [2.76, 0.6, 0.6], [5.4, 0.35, 0.35], [8.93, 0.2, 0.2], [1.51, 0.25, 0.8]] }, sr);
      addTone(b, { f0: 220, f1: 140, glide: 0.01, dur: 0.12, amp: 0.4, d: 0.03 }, sr);
      b = room(b, { size: 0.75, mix: 0.25, tail: 0.6 }, sr); break;
    }
    case DRUM.THUNDER_C: { // a roll of thunder tuned to C: a low resonance at 65 Hz under the rumble
      b = buf(3.2, sr);
      addNoise(b, { dur: 3.1, amp: 0.9, a: 0.25, d: 1.0, lp: 260, lpEnd: 90, sweep: 1.2 }, r, sr);
      addNoise(b, { t: 0.05, dur: 0.5, amp: 0.25, a: 0.01, d: 0.15, bp: 900, q: 0.8 }, r, sr); // the crack
      addTone(b, { f0: 65.4, dur: 3.0, amp: 0.45, a: 0.3, d: 1.1 }, sr);
      addTone(b, { f0: 130.8, dur: 2.0, amp: 0.12, a: 0.3, d: 0.6 }, sr);
      for (let k = 0; k < 4; k++) addNoise(b, { t: 0.3 + k * 0.45 + rnd(r) * 0.2, dur: 0.6, amp: 0.35, a: 0.05, d: 0.2, lp: 180 }, r, sr);
      drive(b, 1.3); break;
    }
    case DRUM.STOMP: case DRUM.STOMP_DRY: { // a work boot on a timber floor: low thump and board
      b = buf(id === DRUM.STOMP ? 0.9 : 0.35, sr);
      addTone(b, { f0: 110, f1: 48, glide: 0.03, dur: 0.3, amp: 1, a: 0.001, d: 0.09 }, sr);
      addNoise(b, { dur: 0.06, amp: 0.5, d: 0.012, bp: 650, q: 1.6 }, r, sr);
      addNoise(b, { dur: 0.15, amp: 0.25, d: 0.035, lp: 400 }, r, sr);
      drive(b, 1.7);
      if (id === DRUM.STOMP) b = room(b, { size: 0.8, damp: 0.5, mix: 0.3, tail: 0.7 }, sr); break;
    }
    case DRUM.HEART: { // a heartbeat: lub-dub
      b = buf(0.7, sr);
      addTone(b, { f0: 70, f1: 45, glide: 0.04, dur: 0.22, amp: 1, a: 0.008, d: 0.07 }, sr);
      addTone(b, { t: 0.2, f0: 62, f1: 42, glide: 0.04, dur: 0.2, amp: 0.7, a: 0.008, d: 0.06 }, sr);
      filter(b, 'lp', 160, 160, 0.8, 0, sr); break;
    }
    case DRUM.GLASS_SHAKE: { // a fistful of glass beads
      b = buf(0.25, sr);
      addGrains(b, { dur: 0.15, rate: 900, rateEnd: 200, amp: 0.3, tonal: true, fMin: 4500, fMax: 9000, grainDur: 0.004 }, r, sr); break;
    }
    case DRUM.KICK_IND: { // a heavy, slightly broken kick
      b = buf(0.5, sr);
      addTone(b, { f0: 190, f1: 42, glide: 0.035, dur: 0.48, amp: 1, a: 0.001, d: 0.16 }, sr);
      addNoise(b, { dur: 0.03, amp: 0.5, d: 0.006, bp: 3000, q: 0.8 }, r, sr);
      drive(b, 3.2); break;
    }
    case DRUM.CLANK: { // a rail chair struck with a bar: dull metal
      b = buf(0.6, sr);
      addPartials(b, { f: 410, dur: 0.55, amp: 0.5, d: 0.12, partials: [[1, 1], [2.32, 0.8, 0.6], [3.9, 0.5, 0.4], [6.1, 0.3, 0.3]] }, sr);
      addNoise(b, { dur: 0.03, amp: 0.6, d: 0.005, bp: 2200, q: 1 }, r, sr);
      drive(b, 1.4); b = room(b, { size: 0.5, mix: 0.18, tail: 0.3 }, sr); break;
    }
    case DRUM.RAIL: { // the snare: a rail end hit flat, with a ring
      b = buf(0.5, sr);
      addNoise(b, { dur: 0.25, amp: 0.8, d: 0.05, bp: 2600, q: 0.7 }, r, sr);
      addPartials(b, { f: 870, dur: 0.45, amp: 0.25, d: 0.1, partials: [[1, 1], [2.71, 0.7], [4.4, 0.4]] }, sr);
      addTone(b, { f0: 260, f1: 190, glide: 0.01, dur: 0.1, amp: 0.4, d: 0.03 }, sr);
      drive(b, 1.8); b = room(b, { size: 0.45, mix: 0.2, tail: 0.3 }, sr); break;
    }
    case DRUM.CLACK: { // a wheel over a rail joint: clack-clack
      b = buf(0.35, sr);
      for (const t of [0, 0.075]) {
        addTone(b, { t, f0: 180, f1: 110, glide: 0.01, dur: 0.08, amp: 0.7, d: 0.02 }, sr);
        addNoise(b, { t, dur: 0.05, amp: 0.5, d: 0.008, bp: 1500, q: 1.3 }, r, sr);
      }
      drive(b, 1.5); break;
    }
    case DRUM.SPARK: { // an arc snapping across a gap
      b = buf(0.2, sr);
      addGrains(b, { dur: 0.12, rate: 1200, rateEnd: 300, amp: 0.6, hp: 3000, grainDur: 0.002 }, r, sr);
      addTone(b, { f0: 120, dur: 0.12, amp: 0.15, d: 0.05, type: 'square' }, sr); break;
    }
    case DRUM.TIMPANI: case DRUM.TIMPANI_LO: { // a tuned kettle drum: D2 (or A1), a soft felt attack, a long bloom
      const f = id === DRUM.TIMPANI ? 73.4 : 55;
      b = buf(1.6, LO); sr = LO;
      addPartials(b, { f, dur: 1.5, amp: 0.8, a: 0.004, d: 0.45, partials: [[1, 1], [1.5, 0.5, 0.7], [1.98, 0.35, 0.5], [2.44, 0.2, 0.4], [2.9, 0.1, 0.3]] }, sr);
      addTone(b, { f0: f * 1.5, f1: f, glide: 0.03, dur: 0.3, amp: 0.4, d: 0.08 }, sr);
      addNoise(b, { dur: 0.05, amp: 0.25, d: 0.01, lp: 1200 }, r, sr);
      drive(b, 1.3); b = room(b, { size: 0.8, mix: 0.3, tail: 0.8 }, sr); break;
    }
    case DRUM.WINCH: { // a stage winch: a ratchet pawl over a cog, then the cable creak
      b = buf(0.5, sr);
      for (let k = 0; k < 4; k++) { addTone(b, { t: k * 0.045, f0: 1700 - k * 90, dur: 0.01, amp: 0.5, d: 0.003 }, sr); addNoise(b, { t: k * 0.045, dur: 0.015, amp: 0.4, d: 0.004, bp: 2200, q: 2 }, r, sr); }
      addTone(b, { t: 0.18, f0: 320, f1: 260, glide: 0.2, dur: 0.25, amp: 0.15, d: 0.08, type: 'saw', vib: 0.04, vibRate: 31 }, sr);
      break;
    }
    case DRUM.CREAK: { // the glacier creaking: a slow, rough, low glide
      b = buf(1.2, LOW); sr = LOW;
      addTone(b, { f0: 70, f1: 52, glide: 1.0, dur: 1.1, amp: 0.5, a: 0.15, d: 0.4, type: 'saw', vib: 0.06, vibRate: 17 }, sr);
      filter(b, 'lp', 600, 400, 0.9, 0, sr);
      b = room(b, { size: 0.8, mix: 0.3, tail: 0.8 }, sr); break;
    }
    case DRUM.ICE_CRACK: { // ice cracking: a sharp snap and a few glassy splinters
      b = buf(0.8, sr);
      addNoise(b, { dur: 0.03, amp: 1, d: 0.006, bp: 1600, q: 0.9 }, r, sr);
      for (let k = 0; k < 5; k++) addPartials(b, { t: 0.01 + rnd(r) * 0.2, f: 2000 + rnd(r) * 3000, dur: 0.2, amp: 0.12, d: 0.05, partials: [[1, 1], [2.76, 0.3]] }, sr);
      addTone(b, { f0: 90, f1: 50, glide: 0.1, dur: 0.3, amp: 0.4, d: 0.08 }, sr);
      b = room(b, { size: 0.8, mix: 0.3, tail: 0.8 }, sr); break;
    }
    case DRUM.FRAME: { // a frame drum: a soft low skin and a dry slap
      b = buf(0.8, sr);
      addTone(b, { f0: 95, f1: 78, glide: 0.06, dur: 0.6, amp: 0.9, a: 0.002, d: 0.15 }, sr);
      addNoise(b, { dur: 0.06, amp: 0.3, d: 0.015, bp: 900, q: 0.8 }, r, sr);
      b = room(b, { size: 0.6, mix: 0.2, tail: 0.5 }, sr); break;
    }
    default: b = buf(0.05, sr);
  }
  dcBlock(b, sr);
  normalize(b, 0.9);
  return mono(trim(b, 0.0006, sr), sr);
}

// ---- melodic --------------------------------------------------------------------
// Bass: two saws and a sub through a low-pass with a short pluck envelope. Long enough to hold.
export function bass(midi, { bright = 1, len = 1.2 } = {}) {
  const sr = LOW, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f, dur: len, amp: 0.5, a: 0.003, d: 0.9, type: 'saw' }, sr);
  addTone(b, { f0: f * 1.004, dur: len, amp: 0.4, a: 0.003, d: 0.9, type: 'saw', phase: 0.3 }, sr);
  filter(b, 'lp', 2200 * bright, 380 * bright, 1.1, 0.09, sr);
  addTone(b, { f0: f, dur: len, amp: 0.55, a: 0.004, d: 1.0, type: 'sine' }, sr);
  drive(b, 1.6); dcBlock(b, sr); normalize(b, 0.85);
  return mono(b, sr);
}

// Pluck: Karplus-Strong string with a bright attack (arpeggios, sonar-like figures).
export function pluck(midi, { decay = 0.996, len = 1.0, tone = 0.5, seed = 11 } = {}) {
  const sr = LO, f = mtof(midi), r = makeRng(seed + midi);
  const N = Math.max(2, Math.round(sr / f));
  const line = new Float32Array(N);
  for (let i = 0; i < N; i++) line[i] = rnd(r) * 2 - 1;
  const b = buf(len, sr);
  let idx = 0, last = 0;
  for (let i = 0; i < b.length; i++) {
    const cur = line[idx];
    const nxt = line[(idx + 1) % N];
    const v = (cur * tone + nxt * (1 - tone)) * decay;
    last = v;
    line[idx] = v;
    idx = (idx + 1) % N;
    b[i] = cur;
  }
  addTone(b, { f0: f * 2, dur: 0.2, amp: 0.15, d: 0.04, type: 'tri' }, sr);
  filter(b, 'lp', 5000, 1800, 0.8, 0.3, sr);
  dcBlock(b, sr); normalize(b, 0.8);
  return mono(trim(b, 0.0006, sr), sr);
}

// Ping: a clean sine bell with long echo, like a sonar at night.
export function ping(midi, { len = 2.0 } = {}) {
  const sr = LO, f = mtof(midi);
  const b = buf(len, sr);
  addFM(b, { f, ratio: 3.01, index: 0.8, indexDecay: 0.05, dur: len * 0.6, amp: 0.6, a: 0.002, d: 0.35 }, sr);
  addTone(b, { f0: f * 2, dur: 0.6, amp: 0.1, d: 0.1 }, sr);
  // Echoes
  const dry = b.slice(0);
  mixInto(b, dry, 0.31, 0.35, sr); mixInto(b, dry, 0.62, 0.15, sr);
  normalize(b, 0.7);
  return mono(trim(b, 0.0006, sr), sr);
}

// Pad: a whole chord in one stereo buffer (several detuned saws, slow attack, gentle filter).
export function padChord(midis, { len = 2.6, cutoff = 1400, attack = 0.35, release = 0.8, seed = 5 } = {}) {
  const sr = LOW;
  const L = buf(len, sr), R = buf(len, sr);
  const r = makeRng(seed);
  for (let k = 0; k < midis.length; k++) {
    const f = mtof(midis[k]);
    for (let d = 0; d < 3; d++) {
      const det = 1 + (d - 1) * 0.0045 + (rnd(r) - 0.5) * 0.001;
      const target = d === 0 ? L : d === 2 ? R : (k & 1 ? L : R);
      addTone(target, { f0: f * det, dur: len, amp: 0.18, a: attack, hold: true, r: release, type: 'saw', phase: rnd(r), vib: 0.0015, vibRate: 0.3 + rnd(r) * 0.4 }, sr);
    }
  }
  filter(L, 'lp', cutoff * 0.7, cutoff, 0.8, 0, sr);
  filter(R, 'lp', cutoff * 0.7, cutoff, 0.8, 0, sr);
  dcBlock(L, sr); dcBlock(R, sr);
  const p = Math.max(1e-6, Math.max(...[L, R].map(x => { let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return m; })));
  for (let i = 0; i < L.length; i++) { L[i] *= 0.75 / p; R[i] *= 0.75 / p; }
  return { sr, ch: [L, R] };
}

// Lead: a voice-like saw and pulse blend with delayed vibrato. Held notes are cut by the sequencer.
export function lead(midi, { len = 1.3, cutoff = 2600, square = 0.4 } = {}) {
  const sr = LO, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f, dur: len, amp: 0.45, a: 0.02, hold: true, r: 0.15, type: 'saw', vib: 0.006, vibRate: 5.2 }, sr);
  addTone(b, { f0: f * 0.998, dur: len, amp: 0.45 * square, a: 0.02, hold: true, r: 0.15, type: 'pulse', pw: 0.35, vib: 0.006, vibRate: 5.0 }, sr);
  filter(b, 'lp', cutoff * 1.5, cutoff, 0.9, 0.12, sr);
  drive(b, 1.3); dcBlock(b, sr); normalize(b, 0.7);
  return mono(b, sr);
}

// Horn: soft brass swell for night themes (slower attack, darker).
export function horn(midi, { len = 2.0 } = {}) { // (len: the longest note it can hold)
  const sr = LOW, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f, dur: len, amp: 0.5, a: 0.12, hold: true, r: 0.3, type: 'saw', vib: 0.004, vibRate: 4.6 }, sr);
  addTone(b, { f0: f * 1.003, dur: len, amp: 0.35, a: 0.14, hold: true, r: 0.3, type: 'saw', phase: 0.5 }, sr);
  addTone(b, { f0: f / 2, dur: len, amp: 0.15, a: 0.12, hold: true, r: 0.3, type: 'sine' }, sr);
  filter(b, 'lp', 500, 1500, 0.8, 0.25, sr);
  drive(b, 1.2); dcBlock(b, sr); normalize(b, 0.7);
  const out = room(b, { size: 0.7, mix: 0.25, tail: 0.6, hp: 120 }, sr);
  normalize(out, 0.7);
  return mono(out, sr);
}

// Stab: brass-like hit with a fast filter envelope (accents in the hot section).
export function stab(midis, { len = 0.7 } = {}) {
  const sr = LO;
  const b = buf(len, sr);
  for (let k = 0; k < midis.length; k++) {
    const f = mtof(midis[k]);
    addTone(b, { f0: f, dur: len, amp: 0.3, a: 0.006, d: 0.18, type: 'saw' }, sr);
    addTone(b, { f0: f * 1.006, dur: len, amp: 0.25, a: 0.006, d: 0.18, type: 'saw', phase: 0.4 }, sr);
  }
  filter(b, 'lp', 4200, 600, 1.2, 0.07, sr);
  drive(b, 1.5); dcBlock(b, sr);
  const out = room(b, { size: 0.5, mix: 0.2, tail: 0.4 }, sr);
  normalize(out, 0.8);
  return mono(trim(out, 0.0006, sr), sr);
}

// Bowed: a slow-bowed string (double bass low, strings high): saws with a slow swell,
// bow noise and vibrato that arrives late. Held notes are cut by the sequencer.
export function bowed(midi, { len = 2.2, seed = 21, bright = 1, noise = 0.05 } = {}) {
  const sr = midi < 52 ? LOW : LO, f = mtof(midi), r = makeRng(seed + midi);
  const b = buf(len, sr);
  for (let k = 0; k < 3; k++)
    addTone(b, { f0: f * (1 + (k - 1) * 0.003), dur: len, amp: 0.3, a: 0.18, hold: true, r: 0.3, type: 'saw', phase: rnd(r), vib: 0.005, vibRate: 4.8 + k * 0.3 }, sr);
  addNoise(b, { dur: len, amp: noise, a: 0.1, hold: true, r: 0.3, bp: Math.min(sr * 0.4, f * 6), q: 2 }, r, sr);
  filter(b, 'lp', Math.min(sr * 0.45, f * 5 * bright), Math.min(sr * 0.45, f * 9 * bright), 0.7, 0.4, sr);
  filter(b, 'peak', Math.min(sr * 0.4, f * 3), Math.min(sr * 0.4, f * 3), 1.2, 0, sr, 4); // body resonance
  dcBlock(b, sr); normalize(b, 0.7);
  return mono(b, sr);
}

// Bell: the tide clock's bell (a clear struck tone with a long ring).
export function bell(midi, { len = 2.4 } = {}) {
  const sr = LO, f = mtof(midi);
  const b = buf(len, sr);
  addPartials(b, { f, dur: len, amp: 0.4, d: 0.7, partials: [[0.5, 0.5, 1.3], [1, 1], [1.19, 0.35, 0.6], [1.5, 0.4, 0.8], [2, 0.3, 0.6], [2.51, 0.2, 0.4], [3.0, 0.12, 0.3]] }, sr);
  normalize(b, 0.7);
  return mono(trim(b, 0.0006, sr), sr);
}

// Drip: a tuned drop of water in a big stone chamber.
export function drip(midi, { len = 0.9 } = {}) {
  const sr = LO, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f * 0.6, f1: f * 1.25, glide: 0.012, dur: 0.12, amp: 0.7, a: 0.0005, d: 0.03 }, sr);
  addTone(b, { f0: f, dur: 0.4, amp: 0.25, d: 0.09 }, sr);
  const out = room(b, { size: 0.9, damp: 0.3, mix: 0.45, tail: 0.6 }, sr);
  normalize(out, 0.7);
  return mono(trim(out, 0.0006, sr), sr);
}

// ---- added for the slate quarry, the forest of glass and the freight yard -----------------
// Choir: a wordless chord sung by a few voices each (detuned saws, late vibrato) through
// formant band-passes. vowel 'm' is a closed hum, 'u' and 'o' rounder, 'a' an open "ah".
const FORMANTS = {
  m: [[260, 1.0, 60], [1100, 0.06, 140], [2300, 0.03, 200]],
  u: [[320, 1.0, 70], [800, 0.45, 90], [2300, 0.08, 160]],
  o: [[460, 1.0, 80], [820, 0.6, 90], [2600, 0.12, 170]],
  a: [[720, 1.0, 90], [1180, 0.7, 100], [2550, 0.28, 160]],
};
export function choir(midis, { len = 3.0, attack = 0.6, release = 0.9, vowel = 'm', seed = 9 } = {}) {
  const sr = LOW, r = makeRng(seed);
  const src = [buf(len, sr), buf(len, sr)];
  for (let k = 0; k < midis.length; k++) {
    const f = mtof(midis[k]);
    for (let v = 0; v < 4; v++) {
      const det = 1 + (v - 1.5) * 0.0035 + (rnd(r) - 0.5) * 0.002;
      addTone(src[v & 1], { f0: f * det, dur: len, amp: 0.16, a: attack * (0.8 + rnd(r) * 0.4), hold: true, r: release, type: 'saw', phase: rnd(r), vib: 0.007, vibRate: 4.3 + rnd(r) * 1.4 }, sr);
    }
  }
  const fm = FORMANTS[vowel] || FORMANTS.m;
  const out = [buf(len, sr), buf(len, sr)];
  for (let c = 0; c < 2; c++) {
    for (const [ff, g, bw] of fm) {
      const t = src[c].slice(0);
      filter(t, 'bp', ff, ff, ff / bw, 0, sr);
      filter(t, 'bp', ff, ff, ff / (bw * 1.6), 0, sr);
      for (let i = 0; i < t.length; i++) out[c][i] += t[i] * g;
    }
    dcBlock(out[c], sr);
  }
  let p = 1e-6; for (const x of out) for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  for (const x of out) for (let i = 0; i < x.length; i++) x[i] *= 0.75 / p;
  return { sr, ch: out };
}

// Glass: a glass harmonica (pure, slightly beating partials, soft attack). bow: a wet finger
// round a wine glass (slower swell, slow beating, no attack at all). Sines by recurrence (fast).
function addSines(b, f, parts, attack, release, sr) {
  const n = b.length, len = n / sr;
  for (const [ratio, amp, envScale] of parts) {
    const w = 2 * Math.PI * f * ratio / sr;
    if (w >= Math.PI * 0.9) continue;
    const c2 = 2 * Math.cos(w);
    let y1 = Math.sin(-w), y2 = Math.sin(-2 * w);
    const at = Math.max(1, attack * envScale * sr), relN = Math.max(1, release * envScale * sr), relStart = n - relN;
    for (let i = 0; i < n; i++) {
      const y = c2 * y1 - y2; y2 = y1; y1 = y;
      let e = i < at ? i / at : 1;
      if (i > relStart) e *= (n - i) / relN;
      b[i] += y * amp * e;
    }
  }
}
export function glass(midi, { len = 3.0, bow = false, sr = LO } = {}) {
  const f = mtof(midi);
  const b = buf(len, sr);
  const a = bow ? 0.9 : 0.12, rr = bow ? 0.8 : 0.5;
  addSines(b, f, bow ? [[1, 0.5, 1], [1.0025, 0.35, 1], [2.002, 0.05, 0.7]] : [[1, 0.5, 1], [1.0025, 0.35, 1], [2.002, 0.12, 0.7], [3.01, 0.05, 0.5]], a, rr, sr);
  normalize(b, 0.7);
  return mono(b, sr);
}

// Tine: a plucked glass tine (kalimba-like): a soft knock, a pure tone and a quick high partial.
export function tine(midi, { len = 1.6 } = {}) {
  const sr = LO, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f, dur: len, amp: 0.6, a: 0.001, d: 0.45 }, sr);
  addTone(b, { f0: f * 5.4, dur: 0.2, amp: 0.18, a: 0.0005, d: 0.03 }, sr);
  addTone(b, { f0: f * 2.01, dur: 0.8, amp: 0.1, a: 0.001, d: 0.15 }, sr);
  addTone(b, { f0: f * 0.5, dur: 0.05, amp: 0.25, a: 0.0005, d: 0.01 }, sr); // the knock
  const out = room(b, { size: 0.55, mix: 0.2, tail: 0.5, hp: 300 }, sr);
  normalize(out, 0.7);
  return mono(trim(out, 0.0006, sr), sr);
}

// Synth bass: a pulsing saw through a resonant low-pass that snaps shut. grit: the hot one,
// distorted and brighter.
export function synbass(midi, { len = 0.9, grit = 0 } = {}) {
  const sr = LOW, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f, dur: len, amp: 0.5, a: 0.002, hold: true, r: 0.05, type: 'saw' }, sr);
  addTone(b, { f0: f * 0.5, dur: len, amp: 0.4, a: 0.002, hold: true, r: 0.05, type: 'square', pw: 0.5 }, sr);
  filter(b, 'lp', 1800 + grit * 2200, 220 + grit * 300, 3.0, 0.07, sr);
  drive(b, 1.6 + grit * 3); dcBlock(b, sr); normalize(b, 0.8);
  return mono(b, sr);
}

// Hum: an electrical drone tuned to a note: the note's buzz and its octave, with a mains-like
// ripple on top.
export function hum(midi, { len = 4.4 } = {}) {
  const sr = LOW, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f, dur: len, amp: 0.35, a: 0.4, hold: true, r: 0.6, type: 'square', pw: 0.18 }, sr);
  addTone(b, { f0: f * 2.003, dur: len, amp: 0.2, a: 0.5, hold: true, r: 0.6, type: 'saw' }, sr);
  filter(b, 'bp', f * 3, f * 3, 1.4, 0, sr);
  addTone(b, { f0: f, dur: len, amp: 0.3, a: 0.4, hold: true, r: 0.6 }, sr);
  for (let i = 0; i < b.length; i++) b[i] *= 0.8 + 0.2 * Math.sin(2 * Math.PI * 6 * i / sr);
  drive(b, 1.4); dcBlock(b, sr); normalize(b, 0.7);
  return mono(b, sr);
}

// Train horn: three reeds a minor third and a tritone apart, a slow swell and a slight sag.
export function trainHorn(midi, { len = 2.2 } = {}) {
  const sr = LOW;
  const b = buf(len, sr);
  for (const iv of [0, 3, 6]) {
    const f = mtof(midi + iv);
    addTone(b, { f0: f * 1.01, f1: f * 0.995, dur: len, amp: 0.3, a: 0.09, hold: true, r: 0.35, type: 'saw' }, sr);
    addTone(b, { f0: f * 1.013, f1: f * 0.998, dur: len, amp: 0.2, a: 0.1, hold: true, r: 0.35, type: 'pulse', pw: 0.3, phase: 0.4 }, sr);
  }
  filter(b, 'lp', 1600, 1100, 0.9, 0, sr);
  drive(b, 1.5); dcBlock(b, sr);
  const out = room(b, { size: 0.9, damp: 0.5, mix: 0.4, tail: 1.0, hp: 120 }, sr);
  normalize(out, 0.7);
  return mono(out, sr);
}

// Glass chord: bowed wine glasses, one per chord note, spread left and right (a pad).
// Soprano: a wordless "ah" with a singer's vibrato and a breathy edge that frays (fray 0..1:
// how much the note shakes and the breath shows). Formants tuned for a high voice.
export function soprano(midi, { len = 2.8, fray = 0.35, seed = 41 } = {}) {
  const sr = LO, f = mtof(midi), r = makeRng(seed + midi);
  const src = buf(len, sr);
  for (let k = 1; k <= 10; k++) {
    if (f * k > sr * 0.45) break;
    addTone(src, { f0: f * k, dur: len, amp: 0.5 / k, a: 0.09, hold: true, r: 0.35, vib: 0.011 + fray * 0.006, vibRate: 5.6, phase: rnd(r) }, sr);
  }
  addNoise(src, { dur: len, amp: 0.05 + fray * 0.08, a: 0.15, hold: true, r: 0.35, bp: Math.min(sr * 0.4, f * 2), q: 1.5 }, r, sr);
  const out = buf(len, sr);
  for (const [ff, g, bw] of [[Math.max(f * 1.05, 880), 1.0, 130], [1350, 0.45, 150], [2950, 0.25, 220], [3900, 0.08, 300]]) {
    const t = src.slice(0);
    filter(t, 'bp', ff, ff, ff / bw, 0, sr);
    for (let i = 0; i < t.length; i++) out[i] += t[i] * g;
  }
  for (let i = 0; i < out.length; i++) out[i] += src[i] * 0.08; // the body under the formants
  dcBlock(out, sr); normalize(out, 0.7);
  return mono(out, sr);
}

// A musical saw, bowed: a near-pure tone with a wide, slow singer's vibrato and a soft swell.
export function musicalSaw(midi, { len = 3.0 } = {}) {
  const sr = LO, f = mtof(midi);
  const b = buf(len, sr);
  addTone(b, { f0: f, dur: len, amp: 0.5, a: 0.4, hold: true, r: 0.6, vib: 0.018, vibRate: 5.2 }, sr);
  addTone(b, { f0: f * 2, dur: len, amp: 0.05, a: 0.5, hold: true, r: 0.6, vib: 0.018, vibRate: 5.2 }, sr);
  dcBlock(b, sr); normalize(b, 0.7);
  return mono(b, sr);
}
// A piano note: struck partials (slightly stretched) with a felt hammer, ringing out.
export function piano(midi, { len = 3.0 } = {}) {
  const sr = LO, f = mtof(midi), r = makeRng(61 + midi);
  const b = buf(len, sr);
  const parts = [];
  for (let k = 1; k <= 8; k++) if (f * k * (1 + 0.0004 * k * k) < sr * 0.45) parts.push([k * (1 + 0.0004 * k * k), 1 / (k * k * 0.6 + 0.4), 1 / Math.sqrt(k)]);
  addPartials(b, { f, dur: len, amp: 0.45, a: 0.002, d: len * 0.3, partials: parts }, sr);
  addNoise(b, { dur: 0.03, amp: 0.08, d: 0.008, bp: Math.min(sr * 0.4, f * 4), q: 1 }, r, sr);
  dcBlock(b, sr); normalize(b, 0.7);
  return mono(trim(b, 0.0006, sr), sr);
}

export function glassChord(midis, { len = 3.0 } = {}) {
  const sr = LOW;
  const L = buf(len, sr), R = buf(len, sr);
  for (let k = 0; k < midis.length; k++) {
    const m = midis[k] < 60 ? midis[k] + 12 : midis[k]; // glasses do not sing low
    const g = glass(m, { bow: true, len, sr }).ch[0];
    const pan = midis.length > 1 ? k / (midis.length - 1) : 0.5;
    const gl = 1 - pan * 0.7, gr = 0.3 + pan * 0.7;
    for (let i = 0; i < L.length; i++) { L[i] += g[i] * gl; R[i] += g[i] * gr; }
  }
  let p = 1e-6; for (const x of [L, R]) for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i]));
  for (const x of [L, R]) for (let i = 0; i < x.length; i++) x[i] *= 0.7 / p;
  return { sr, ch: [L, R] };
}
