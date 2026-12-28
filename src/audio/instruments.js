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
export const DRUM = { KICK: 36, SNARE: 38, CLAP: 39, TOM_LO: 41, HAT: 42, TOM_MID: 45, HAT_OPEN: 46, TAIKO: 35, CRASH: 49, SHAKER: 70, RIM: 37, BOOM: 33, HULL: 34, HALYARD: 81, CHAIN: 82 };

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
export function horn(midi, { len = 2.0 } = {}) {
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
export function bowed(midi, { len = 2.2, seed = 21 } = {}) {
  const sr = midi < 52 ? LOW : LO, f = mtof(midi), r = makeRng(seed + midi);
  const b = buf(len, sr);
  for (let k = 0; k < 3; k++)
    addTone(b, { f0: f * (1 + (k - 1) * 0.003), dur: len, amp: 0.3, a: 0.18, hold: true, r: 0.3, type: 'saw', phase: rnd(r), vib: 0.005, vibRate: 4.8 + k * 0.3 }, sr);
  addNoise(b, { dur: len, amp: 0.05, a: 0.1, hold: true, r: 0.3, bp: Math.min(sr * 0.4, f * 6), q: 2 }, r, sr);
  filter(b, 'lp', Math.min(sr * 0.45, f * 5), Math.min(sr * 0.45, f * 9), 0.7, 0.4, sr);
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
