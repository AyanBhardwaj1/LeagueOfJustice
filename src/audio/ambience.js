// League of Justice: stage ambience beds (pure, Node and browser). Each bed is a seamless
// stereo loop rendered once when its stage is chosen. Ids match data/stages/<id>.json "ambience".

import { makeRng, rnd, rndRange, buf, filter, addPartials, addTone, addNoise, addGrains, dcBlock } from './dsp.js';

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
  // Arrieta's Terrace: rain on slate, wind gusts over the quarry, the crane's chains, thunder far off.
  *slate_quarry_storm(seed) {
    const r = makeRng(seed);
    const LOOP = 14, n = Math.round((LOOP + 2) * SR);
    const gust = drift(r, n, 0.4, 0.99993);
    const ch = [];
    for (let c = 0; c < 2; c++) {
      const b = new Float32Array(n);
      const rain = noise(r, n); filter(rain, 'hp', 1800, 1800, 0.7, 0, SR); filter(rain, 'lp', 7000, 7000, 0.7, 0, SR); yield;
      const body = noise(r, n); filter(body, 'lp', 700, 700, 0.7, 0, SR); yield;
      const wind = noise(r, n); filter(wind, 'bp', 360 + c * 50, 360 + c * 50, 0.9, 0, SR); yield;
      for (let i = 0; i < n; i++) {
        const g = gust[i];
        b[i] = rain[i] * (0.16 + 0.08 * g) + body[i] * 0.12 + wind[i] * (0.08 + 0.3 * g * g);
      }
      // drops on slate: hard little ticks
      addGrains(b, { dur: n / SR - 0.1, rate: 140, rateEnd: 140, amp: 0.09, hp: 2500, grainDur: 0.003, fade: false }, r, SR);
      yield;
      // the crane's chains swinging, now and then
      for (let k = 0; k < 3; k++)
        addGrains(b, { t: rndRange(r, 0.5, LOOP - 1), dur: 0.7, rate: 60, rateEnd: 20, amp: 0.08, tonal: true, fMin: 1800, fMax: 4200, grainDur: 0.02, fade: true }, r, SR);
      ch.push(b);
    }
    // distant thunder (same in both ears, a little late on the right)
    for (const [t, a] of [[2.0, 0.5], [9.5, 0.35]]) {
      const th = buf(4.5, SR);
      addNoise(th, { dur: 4.4, amp: 1, a: 0.6, d: 1.4, lp: 160, lpEnd: 70, sweep: 1.5 }, r, SR);
      for (let k = 0; k < 3; k++) addNoise(th, { t: 0.4 + k * 0.7 + rnd(r) * 0.3, dur: 0.9, amp: 0.5, a: 0.1, d: 0.3, lp: 120 }, r, SR);
      const o = Math.round(t * SR);
      for (let c = 0; c < 2; c++) { const oc = o + c * 200; for (let i = 0; i < th.length && oc + i < n; i++) ch[c][oc + i] += th[i] * a; }
      yield;
    }
    return finishBed(ch, LOOP, 0.38);
  },
  // The Ringing Grove at twilight: glass leaves ringing in the wind, the furnace roaring far off, crickets.
  *forest_of_glass_twilight(seed) {
    const r = makeRng(seed);
    const LOOP = 12, n = Math.round((LOOP + 2) * SR);
    const gust = drift(r, n, 0.3, 0.99994);
    const ch = [];
    // leaves of the grove are tuned: pick from one chord (F sharp minor, added ninth)
    const LEAF = [739.99, 830.61, 1108.73, 1318.51, 1479.98, 1661.22, 2217.46];
    for (let c = 0; c < 2; c++) {
      const b = new Float32Array(n);
      const wind = noise(r, n); filter(wind, 'bp', 600 + c * 80, 600 + c * 80, 0.8, 0, SR); yield;
      const roar = noise(r, n); filter(roar, 'lp', 180, 180, 0.7, 0, SR); filter(roar, 'lp', 180, 180, 0.7, 0, SR); yield;
      for (let i = 0; i < n; i++) {
        const g = gust[i], t = i / SR;
        b[i] = wind[i] * (0.05 + 0.16 * g * g) + roar[i] * (0.5 + 0.15 * Math.sin(2 * Math.PI * t / 7));
      }
      // ringing leaves: more of them when the wind gusts
      for (let k = 0; k < 40; k++) {
        const t = rndRange(r, 0, LOOP), g = gust[Math.round(t * SR)];
        if (rnd(r) > 0.3 + g) continue;
        addPartials(b, { t, f: LEAF[(rnd(r) * LEAF.length) | 0] * (1 + (rnd(r) - 0.5) * 0.002), dur: 2.0, amp: 0.035 * (0.4 + rnd(r)), d: 0.5, partials: [[1, 1], [2.76, 0.3, 0.4], [5.4, 0.1, 0.2]] }, SR);
      }
      yield;
      // crickets: chirps of a few pulses at about 4.6 kHz
      for (let k = 0; k < 24; k++) {
        const t0 = rndRange(r, 0, LOOP), f = 4500 + rnd(r) * 300 + c * 90;
        for (let q = 0; q < 4; q++) addTone(b, { t: t0 + q * 0.018, f0: f, dur: 0.012, amp: 0.025, a: 0.002, d: 0.005 }, SR);
      }
      ch.push(b);
      yield;
    }
    return finishBed(ch, LOOP, 0.45);
  },
  // The freight yard in the rain: rain on steel, a transformer's hum, buzzing neon, trains far off.
  *neon_freight_yard_rain(seed) {
    const r = makeRng(seed);
    const LOOP = 12, n = Math.round((LOOP + 2) * SR);
    const ch = [];
    for (let c = 0; c < 2; c++) {
      const b = new Float32Array(n);
      const rain = noise(r, n); filter(rain, 'hp', 1500, 1500, 0.7, 0, SR); yield;
      const steel = noise(r, n); filter(steel, 'bp', 3100 + c * 300, 3100 + c * 300, 6, 0, SR); yield; // rain ringing on steel
      const far = noise(r, n); filter(far, 'lp', 220, 220, 0.7, 0, SR); yield;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        // a distant train: a rumble that swells and passes once a loop
        const pass = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 3) / 7))));
        b[i] = rain[i] * 0.12 + steel[i] * 0.16 + far[i] * (0.15 + 0.6 * pass * pass);
      }
      // the transformer: 50 Hz and its harmonics, whole hertz so it loops cleanly
      addTone(b, { f0: 50, dur: n / SR, amp: 0.03, a: 0.3, hold: true, r: 0.01 }, SR);
      addTone(b, { f0: 100, dur: n / SR, amp: 0.025, a: 0.3, hold: true, r: 0.01 }, SR);
      addTone(b, { f0: 150, dur: n / SR, amp: 0.01, a: 0.3, hold: true, r: 0.01 }, SR);
      // the neon: a buzz with flickers
      const neon = new Float32Array(n);
      addTone(neon, { f0: 100, dur: n / SR, amp: 0.02, a: 0.3, hold: true, r: 0.01, type: 'saw' }, SR);
      filter(neon, 'hp', 1200, 1200, 0.7, 0, SR);
      let flick = 1;
      for (let i = 0; i < n; i++) { if ((i & 1023) === 0) flick = rnd(r) < 0.05 ? 0.1 : 1; b[i] += neon[i] * flick * (c ? 0.6 : 1); }
      // wheel clacks of the passing train
      for (let k = 0; k < 10; k++) {
        const t = 4 + k * 0.55;
        addNoise(b, { t, dur: 0.05, amp: 0.06, d: 0.01, bp: 900, q: 1.4 }, r, SR);
        addNoise(b, { t: t + 0.08, dur: 0.05, amp: 0.05, d: 0.01, bp: 900, q: 1.4 }, r, SR);
      }
      ch.push(b);
      yield;
    }
    return finishBed(ch, LOOP, 0.45);
  },
  // The opera house on fire: the roar of the fly tower burning, crackle, timber groaning
  // overhead, and sirens far off in the street.
  *opera_house_fire(seed) {
    const r = makeRng(seed);
    const LOOP = 12, n = Math.round((LOOP + 2) * SR);
    const ch = [];
    for (let c = 0; c < 2; c++) {
      const b = new Float32Array(n);
      const roar = noise(r, n); filter(roar, 'lp', 380 + c * 40, 380 + c * 40, 0.7, 0, SR); yield;
      const breath = noise(r, n); filter(breath, 'bp', 900, 900, 0.8, 0, SR); yield;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        // the fire breathes: two slow swells a loop (whole cycles, so it loops cleanly)
        const w = 0.7 + 0.3 * Math.sin(2 * Math.PI * t / 6 + c);
        b[i] = roar[i] * 0.55 * w + breath[i] * 0.1 * w;
      }
      // crackle and pops
      for (let k = 0; k < 120; k++) addNoise(b, { t: rnd(r) * LOOP, dur: 0.006 + rnd(r) * 0.01, amp: 0.05 + rnd(r) * 0.12, d: 0.003, hp: 1500 + rnd(r) * 3000 }, r, SR);
      yield;
      // timber groaning overhead: slow creaking glides, low
      for (const t of [1.5 + c * 0.4, 7.2 - c * 0.3]) {
        addTone(b, { t, f0: 95, f1: 70, glide: 1.6, dur: 1.8, amp: 0.05, a: 0.4, d: 0.6, type: 'saw', vib: 0.05, vibRate: 13 }, SR);
      }
      // sirens far off: a slow rise and fall, quiet and dark
      const sir = new Float32Array(n);
      addTone(sir, { t: 2, f0: 620, f1: 900, glide: 2.5, dur: 2.6, amp: 0.02, a: 0.8, d: 0.5 }, SR);
      addTone(sir, { t: 4.6, f0: 900, f1: 620, glide: 2.5, dur: 2.6, amp: 0.02, a: 0.3, d: 0.8 }, SR);
      filter(sir, 'lp', 1100, 1100, 0.7, 0, SR);
      for (let i = 0; i < n; i++) b[i] += sir[i] * (c ? 0.7 : 1);
      ch.push(b);
      yield;
    }
    return finishBed(ch, LOOP, 0.45);
  },
  // The glacier station in polar night: wind in gusts, masts rattling, snow hiss, the glacier
  // groaning far below.
  *glacier_station_night(seed) {
    const r = makeRng(seed);
    const LOOP = 12, n = Math.round((LOOP + 2) * SR);
    const ch = [];
    for (let c = 0; c < 2; c++) {
      const b = new Float32Array(n);
      const wind = noise(r, n); filter(wind, 'bp', 520 + c * 60, 520 + c * 60, 0.6, 0, SR); yield;
      const hiss = noise(r, n); filter(hiss, 'hp', 4200, 4200, 0.7, 0, SR); yield;
      for (let i = 0; i < n; i++) {
        const t = i / SR;
        // gusts: slow swells, three and two a loop (whole cycles, so it loops cleanly)
        const g = 0.55 + 0.3 * Math.sin(2 * Math.PI * t / 4 + c * 0.8) + 0.15 * Math.sin(2 * Math.PI * t / 6 + 1.3);
        b[i] = wind[i] * 0.5 * g + hiss[i] * 0.05 * (0.6 + 0.4 * g);
      }
      // the masts' guy lines rattling and a wind cup ticking, in bursts
      for (const t0 of [1.2 + c * 0.3, 5.1, 8.6 - c * 0.4]) {
        for (let k = 0; k < 9; k++) addNoise(b, { t: t0 + k * (0.05 + rnd(r) * 0.03), dur: 0.01, amp: 0.05 + rnd(r) * 0.05, d: 0.004, bp: 2600 + rnd(r) * 1400, q: 2 }, r, SR);
      }
      yield;
      // the glacier groaning far below: slow low glides
      for (const t of [2.5 + c * 0.5, 9.0 - c * 0.3]) {
        addTone(b, { t, f0: 58, f1: 44, glide: 2.0, dur: 2.2, amp: 0.07, a: 0.6, d: 0.8, type: 'saw', vib: 0.04, vibRate: 11 }, SR);
      }
      ch.push(b);
      yield;
    }
    const lp = ch.map(b => { filter(b, 'lp', 2600, 2600, 0.7, 0, SR); return b; });
    return finishBed(lp, LOOP, 0.45);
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
export const STAGE_AMBIENCE = {
  training: 'training_room', greybox: 'training_room', tidal_lock: 'tidal_lock_night',
  slate_quarry: 'slate_quarry_storm', forest_of_glass: 'forest_of_glass_twilight', neon_freight_yard: 'neon_freight_yard_rain',
  opera_house: 'opera_house_fire', glacier_station: 'glacier_station_night',
};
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
