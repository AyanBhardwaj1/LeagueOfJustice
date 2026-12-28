// League of Justice: synthesised effort sounds (grunts, shouts, hurt cries) per fighter.
// Formant synthesis: a glottal pulse train (pitch per fighter) plus breath noise, through
// parallel resonators at vowel formants scaled by vocal tract length. Pure, Node and browser.

import { SR, makeRng, rnd, rndRange, hashStr, normalize, trim, dcBlock, drive, filter, room } from './dsp.js';

const TAU = Math.PI * 2;

// Vowel formants (Hz), relative gain, bandwidth for an average adult tract.
const VOWELS = {
  a: [[730, 1.0, 90], [1090, 0.6, 110], [2440, 0.25, 160], [3400, 0.12, 250]],
  u: [[350, 1.0, 70], [800, 0.4, 90], [2250, 0.12, 150], [3300, 0.06, 250]],
  e: [[560, 1.0, 80], [1750, 0.5, 120], [2500, 0.3, 160], [3500, 0.12, 250]],
  o: [[540, 1.0, 80], [850, 0.6, 90], [2450, 0.15, 160], [3400, 0.08, 250]],
  ae: [[660, 1.0, 90], [1720, 0.55, 120], [2410, 0.28, 160], [3400, 0.12, 250]],
  uh: [[620, 1.0, 85], [1200, 0.5, 110], [2550, 0.2, 160], [3500, 0.1, 250]],
  h: [[700, 0.6, 300], [1400, 0.5, 300], [2600, 0.4, 300], [3600, 0.3, 300]],
  r: [[490, 1.0, 80], [1350, 0.5, 100], [1690, 0.45, 120], [3300, 0.1, 250]],  // low third formant
  m: [[250, 1.0, 50], [1150, 0.08, 200], [2300, 0.05, 250], [3300, 0.02, 300]], // closed lips, nasal
  n: [[260, 1.0, 50], [1700, 0.1, 200], [2600, 0.06, 250], [3300, 0.02, 300]],
};

// Effort kinds: id, length (s), vowel path, pitch contour [start, peak, end] multipliers,
// breath (extra 0..1), h (breathy onset seconds), loudness.
export const EFFORTS = [
  { id: 'light', len: 0.13, v: ['uh', 'a'], p: [1.05, 1.12, 0.95], breath: 0.25, h: 0.02, amp: 0.55 },
  { id: 'medium', len: 0.2, v: ['h', 'a', 'a'], p: [1.0, 1.18, 0.92], breath: 0.2, h: 0.03, amp: 0.7 },
  { id: 'heavy', len: 0.34, v: ['h', 'a', 'ae', 'a'], p: [1.0, 1.3, 0.85], breath: 0.15, h: 0.04, amp: 0.85 },
  { id: 'special', len: 0.3, v: ['e', 'a', 'a'], p: [1.1, 1.38, 0.9], breath: 0.12, h: 0.015, amp: 0.85 },
  { id: 'super', len: 0.7, v: ['h', 'a', 'a', 'ae', 'a', 'o'], p: [1.0, 1.45, 0.8], breath: 0.12, h: 0.05, amp: 1.0 },
  { id: 'hurt_light', len: 0.16, v: ['uh', 'u'], p: [1.15, 1.2, 0.85], breath: 0.3, h: 0.0, amp: 0.55 },
  { id: 'hurt_heavy', len: 0.42, v: ['a', 'ae', 'uh', 'u'], p: [1.35, 1.4, 0.75], breath: 0.25, h: 0.0, amp: 0.8 },
  { id: 'ko', len: 1.05, v: ['a', 'a', 'ae', 'uh', 'u', 'u'], p: [1.4, 1.45, 0.6], breath: 0.3, h: 0.0, amp: 0.85 },
  { id: 'throw', len: 0.42, v: ['h', 'uh', 'a', 'a'], p: [0.95, 1.2, 1.0], breath: 0.2, h: 0.05, amp: 0.85 },
  { id: 'jump', len: 0.12, v: ['h', 'uh'], p: [1.0, 1.05, 1.0], breath: 0.9, h: 0.05, amp: 0.35 },
  { id: 'unbind', len: 0.55, v: ['h', 'a', 'a', 'o'], p: [1.0, 1.35, 1.1], breath: 0.15, h: 0.03, amp: 1.0 },
  { id: 'taunt', len: 0.5, v: ['h', 'a', 'h', 'a'], p: [1.1, 1.2, 1.0], breath: 0.35, h: 0.02, amp: 0.6 },
  { id: 'guard', len: 0.22, v: ['n', 'o', 'o'], p: [1.05, 1.0, 0.85], breath: 0.15, h: 0.0, amp: 0.6 },
  { id: 'armor', len: 0.26, v: ['m', 'm', 'uh'], p: [0.95, 0.92, 0.85], breath: 0.08, h: 0.0, amp: 0.55 }, // a low grunt as armour lands
];
export const EFFORT_INDEX = {};
EFFORTS.forEach((e, i) => { EFFORT_INDEX[e.id] = i; });
export const EFFORT_VARIANTS = 2;

// Voice parameters: f0 (Hz), tract (formant scale: >1 smaller/higher, <1 larger/deeper),
// breath 0..1, rasp 0..1 (gravel: subharmonic and roughness), tense 0..1 (brighter source).
// Unknown fighters get stable parameters derived from their id.
export function voiceParams(id, table) {
  if (table && table[id]) return Object.assign({ f0: 140, tract: 1, breath: 0.25, rasp: 0.1, tense: 0.5 }, table[id]);
  const h = hashStr(id || 'x');
  const high = (h & 1) === 1;
  return {
    f0: high ? 190 + (h >>> 3) % 60 : 95 + (h >>> 3) % 50,
    tract: high ? 1.1 + ((h >>> 9) % 10) / 100 : 0.9 + ((h >>> 9) % 12) / 100,
    breath: 0.15 + ((h >>> 13) % 30) / 100,
    rasp: ((h >>> 17) % 35) / 100,
    tense: 0.4 + ((h >>> 21) % 40) / 100,
  };
}

function lerp(a, b, t) { return a + (b - a) * t; }
function contour(p, x) { // rise to the peak at 25 %, then fall
  return x < 0.25 ? lerp(p[0], p[1], x / 0.25) : lerp(p[1], p[2], (x - 0.25) / 0.75);
}

// Render one effort for one voice. Returns a mono Float32Array at SR.
export function renderEffort(kind, vp, variant = 0, seed = 1) {
  const e0 = typeof kind === 'string' ? EFFORTS[EFFORT_INDEX[kind]] : kind;
  // A fighter can say its own short words for an effort (voices.json "words"): a sound path
  // such as ["h", "uh", "p"] for "hup". A final "p" closes the lips: the sound stops short.
  let e = e0, close = false;
  const w = vp.words && vp.words[e0.id];
  if (w && w.length) {
    let path = w[variant % w.length].slice();
    if (path[path.length - 1] === 'p') { close = true; path.pop(); }
    path = path.filter(x => VOWELS[x]);
    if (path.length) e = { ...e0, v: path.length === 1 ? [path[0], path[0]] : path, h: path[0] === 'h' ? Math.max(0.02, e0.h) : 0 };
  }
  const r = makeRng((seed ^ Math.imul(variant + 1, 0x9e3779b1) ^ hashStr(e.id)) >>> 0);
  const len = e.len * rndRange(r, 0.9, 1.12);
  const n = Math.round(len * SR);
  const src = new Float32Array(n), noise = new Float32Array(n);
  const f0 = vp.f0 * rndRange(r, 0.95, 1.06);
  const rasp = vp.rasp, tense = vp.tense ?? 0.5;
  const breath = Math.min(1, (vp.breath ?? 0.25) + e.breath);
  // Glottal source: band-limited saw (polyBLEP) through a one-pole low-pass for a soft
  // rolloff (brighter when tense), plus jitter and, for rasp, period doubling.
  let ph = 0, jit = 0, sub = 0, lp = 0;
  const lpc = 1 - Math.exp(-TAU * (700 + tense * 2600) / SR);
  for (let i = 0; i < n; i++) {
    const x = i / n, t = i / SR;
    if ((i & 63) === 0) jit = (rnd(r) - 0.5) * 0.02 * (1 + rasp * 2);
    const f = f0 * contour(e.p, x) * (1 + jit + 0.008 * Math.sin(TAU * 6 * t));
    const dt = f / SR;
    ph += dt;
    if (ph >= 1) { ph -= 1; sub = 1 - sub; }
    let v = 2 * ph - 1;
    if (ph < dt) { const u = ph / dt; v -= u + u - u * u - 1; }
    else if (ph > 1 - dt) { const u = (ph - 1) / dt; v -= u * u + u + u + 1; }
    v = -v; // falling edge first, like a glottal closure
    lp += (v - lp) * lpc;
    v = lp * 2.2;
    if (rasp > 0) v *= 1 - rasp * 0.6 * sub * (0.7 + 0.3 * rnd(r)); // period doubling = gravel
    const on = e.h > 0 ? Math.min(1, Math.max(0, (t - e.h) / 0.02)) : Math.min(1, t / 0.008);
    const off = close ? Math.max(0, Math.min(1, (len - t) / 0.012)) : Math.max(0, Math.min(1, (len - t) / (len * 0.35)));
    src[i] = v * 0.18 * on * off;
    const nh = e.h > 0 && t < e.h + 0.02 ? 1 : 0;
    noise[i] = (rnd(r) * 2 - 1) * (breath * 0.5 * off * (0.4 + 0.6 * on) + nh * 0.8 * Math.min(1, t / 0.006)) * (1 + rasp * 0.5 * (rnd(r) - 0.5));
  }
  // An 'h' inside a path (not the first sound) stops the voice for a moment: "ha-ha-ha".
  const path = e.v, segs = path.length - 1, fs = vp.tract;
  if (path.indexOf('h', 1) > 0) {
    let hs = 0;
    const k = 1 - Math.exp(-1 / (0.006 * SR));
    for (let i = 0; i < n; i++) {
      const ni = Math.round((i / n) * segs);
      hs += ((ni > 0 && path[ni] === 'h' ? 1 : 0) - hs) * k;
      src[i] *= 1 - 0.9 * hs;
      noise[i] += (rnd(r) * 2 - 1) * 0.5 * hs;
    }
  }
  // Formant bank with the vowel path moving over time.
  const out = new Float32Array(n);
  for (let fi = 0; fi < 4; fi++) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b2 = 0, a1 = 0, a2 = 0, g = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 31) === 0) {
        const x = segs > 0 ? (i / n) * segs : 0;
        const si = Math.min(Math.max(segs - 1, 0), Math.floor(x)), u = segs > 0 ? x - si : 0;
        const A = VOWELS[path[si]][fi], B = VOWELS[path[Math.min(segs, si + 1)]][fi];
        const freq = lerp(A[0], B[0], u) * fs, bw = lerp(A[2], B[2], u) * (0.9 + fs * 0.1);
        g = lerp(A[1], B[1], u);
        const w = TAU * Math.min(freq, SR * 0.45) / SR, q = Math.max(0.5, freq / bw);
        const al = Math.sin(w) / (2 * q), d0 = 1 + al;
        b0 = al / d0; b2 = -al / d0; a1 = -2 * Math.cos(w) / d0; a2 = (1 - al) / d0;
      }
      const xi = src[i] + noise[i] * 0.35;
      const y = b0 * xi + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = xi; y2 = y1; y1 = y;
      out[i] += y * g;
    }
  }
  for (let i = 0; i < n; i++) out[i] += src[i] * 0.04; // a little chest
  filter(out, 'hp', 70, 70, 0.707);
  filter(out, 'peak', 2800 * fs, 2800 * fs, 1.0, 0, SR, 3);
  dcBlock(out);
  drive(out, 1.2 + rasp * 1.5);
  const res = room(out, { size: 0.2, damp: 0.5, mix: 0.08, tail: 0.12 });
  normalize(res, 0.7 * e.amp);
  return trim(res);
}

// All efforts × variants for one fighter, indexed effortIndex * EFFORT_VARIANTS + variant.
export function buildVoiceSet(id, table, seed = 1) {
  const vp = voiceParams(id, table);
  const s = (hashStr(id || 'x') ^ seed) >>> 0;
  const outArr = new Array(EFFORTS.length * EFFORT_VARIANTS);
  for (let k = 0; k < EFFORTS.length; k++)
    for (let v = 0; v < EFFORT_VARIANTS; v++) outArr[k * EFFORT_VARIANTS + v] = renderEffort(EFFORTS[k], vp, v, s);
  return outArr;
}
