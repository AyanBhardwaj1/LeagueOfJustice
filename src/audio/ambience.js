// League of Justice: stage ambience beds (pure, Node and browser). Each bed is a seamless
// stereo loop rendered once when its stage is chosen. Ids match data/stages/<id>.json "ambience".

import { makeRng, rnd, rndRange, buf, filter, addPartials, addTone, dcBlock } from './dsp.js';

const SR = 22050;

// Crossfade the end of a longer render into its start so it loops without a seam.
function loopify(b, loopSec, fadeSec) {
  const n = Math.round(loopSec * SR), f = Math.round(fadeSec * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = b[i];
  for (let i = 0; i < f; i++) { const t = i / f; out[i] = b[n + i] * (1 - t) + b[i] * t; }
  return out;
}
// Slowly moving value 0..1 (smoothed random steps), for gusts.
function drift(r, n, rate, smooth) {
  const out = new Float32Array(n);
  let v = 0.5, target = 0.5, k = 0;
  const every = Math.max(1, Math.round(SR / rate));
  for (let i = 0; i < n; i++) {
    if (k-- <= 0) { target = rnd(r); k = every; }
    v = v * smooth + target * (1 - smooth);
    out[i] = v;
  }
  return out;
}
function noise(r, n) { const b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = rnd(r) * 2 - 1; return b; }

const BEDS = {
  // Wind in the gantry, the sea against the gate, rigging pinging, a distant buoy bell.
  *tidal_lock_night(seed) {
    const r = makeRng(seed);
    const LOOP = 12, n = Math.round((LOOP + 2) * SR);
    const ch = [];
    const gust = drift(r, n, 0.5, 0.99992);
    for (let c = 0; c < 2; c++) {
      const b = new Float32Array(n);
      const wind = noise(r, n); filter(wind, 'bp', 480 + c * 40, 480 + c * 40, 0.8, 0, SR); yield;
      const whistle = noise(r, n); filter(whistle, 'bp', 1850 + c * 160, 1850 + c * 160, 10, 0, SR); yield;
      const sea = noise(r, n); filter(sea, 'lp', 380, 380, 0.7, 0, SR); yield;
      const slap = noise(r, n); filter(slap, 'bp', 1100, 1100, 1.1, 0, SR); yield;
      for (let i = 0; i < n; i++) {
        const t = i / SR, g = gust[i];
        const w = 0.5 + 0.5 * Math.sin(2 * Math.PI * (t / 6 + c * 0.13)); // waves every 6 s
        const ph = (t / 6 + c * 0.13 + 0.22) % 1;
        b[i] = wind[i] * (0.1 + 0.25 * g * g)
             + whistle[i] * 0.7 * Math.max(0, g - 0.55)
             + sea[i] * (0.18 + 0.6 * w * w * w)
             + slap[i] * (ph < 0.07 ? 0.4 * Math.sin(Math.PI * ph / 0.07) : 0);
      }
      for (let k = 0; k < 6; k++) // rigging pings
        addPartials(b, { t: rndRange(r, 0, LOOP), f: rndRange(r, 1300, 1700), dur: 0.9, amp: 0.05, d: 0.15, partials: [[1, 1], [2.17, 0.6, 0.7], [3.41, 0.3, 0.5]] }, SR);
      ch.push(b);
      yield;
    }
    for (const t of [1.5, 7.5]) for (let c = 0; c < 2; c++) { // the buoy bell, far off to the right
      const bell = buf(4.5, SR);
      addPartials(bell, { f: 293.7, dur: 4.4, amp: c ? 0.07 : 0.045, d: 1.3, partials: [[0.5, 0.4, 1.2], [1, 1], [1.19, 0.3, 0.6], [1.5, 0.3, 0.7], [2.0, 0.2, 0.5]] }, SR);
      filter(bell, 'lp', 1400, 1400, 0.7, 0, SR);
      const o = Math.round(t * SR);
      for (let i = 0; i < bell.length && o + i < n; i++) ch[c][o + i] += bell[i];
    }
    return finishBed(ch, LOOP, 0.5);
  },
  // A big empty training hall: air, the hum of the lights, a far-off fan.
  *training_room(seed) {
    const r = makeRng(seed);
    const LOOP = 8, n = Math.round((LOOP + 2) * SR);
    const ch = [];
    const d = drift(r, n, 0.3, 0.99995);
    for (let c = 0; c < 2; c++) {
      const air = noise(r, n);
      filter(air, 'lp', 900, 900, 0.7, 0, SR);
      filter(air, 'hp', 80, 80, 0.7, 0, SR);
      yield;
      for (let i = 0; i < n; i++) air[i] *= 0.08 + 0.05 * d[i];
      // whole-hertz hum, so it loops cleanly
      addTone(air, { f0: 100, dur: n / SR, amp: 0.012, a: 0.2, hold: true, r: 0.01 }, SR);
      addTone(air, { f0: 200, dur: n / SR, amp: 0.005, a: 0.2, hold: true, r: 0.01 }, SR);
      ch.push(air);
    }
    return finishBed(ch, LOOP, 0.35);
  },
};

function finishBed(ch, loopSec, level) {
  const out = ch.map(b => { dcBlock(b, SR); return loopify(b, loopSec, 1.5); });
  let p = 0; for (const b of out) for (let i = 0; i < b.length; i++) { const a = Math.abs(b[i]); if (a > p) p = a; }
  for (const b of out) for (let i = 0; i < b.length; i++) b[i] *= level / Math.max(1e-6, p);
  return { sr: SR, ch: out };
}

export const AMBIENCE_IDS = Object.keys(BEDS);
// Track or stage ids to beds (a stage file's "ambience" id is used directly when given).
export const STAGE_AMBIENCE = { training: 'training_room', greybox: 'training_room', tidal_lock: 'tidal_lock_night' };
// A builder you can run in slices: call step() until it returns the bed ({ sr, ch }).
export function ambienceBuilder(id, seed = 3) {
  if (!BEDS[id]) return null;
  const it = BEDS[id](seed);
  return { step() { const r = it.next(); return r.done ? r.value : null; } };
}
export function buildAmbience(id, seed = 3) {
  const b = ambienceBuilder(id, seed);
  if (!b) return null;
  let out = null;
  while (out === null) out = b.step();
  return out;
}
