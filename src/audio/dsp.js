// League of Justice: small offline DSP kit (pure functions, Node and browser).
// Everything here runs at load time to build sound buffers. Nothing here is
// called during a round, so plain allocation is fine. All randomness comes from
// a seeded xorshift32, so every sound is the same on every machine.

export const SR = 48000;
const TAU = Math.PI * 2;

// ---- random -------------------------------------------------------------
export function makeRng(seed) { return { s: (seed >>> 0) || 0x9e3779b9 }; }
export function rnd(r) {
  let x = r.s;
  x ^= x << 13; x >>>= 0;
  x ^= x >>> 17;
  x ^= x << 5; x >>>= 0;
  r.s = x;
  return x / 4294967296;
}
export function rndRange(r, a, b) { return a + (b - a) * rnd(r); }
export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// ---- buffers ------------------------------------------------------------
export function buf(seconds, sr = SR) { return new Float32Array(Math.max(1, Math.ceil(seconds * sr))); }
export function mixInto(dst, src, atSec = 0, gain = 1, sr = SR) {
  const o = Math.round(atSec * sr);
  const n = Math.min(src.length, dst.length - o);
  for (let i = 0; i < n; i++) dst[o + i] += src[i] * gain;
  return dst;
}
export function scale(b, g) { for (let i = 0; i < b.length; i++) b[i] *= g; return b; }
export function peak(b) { let p = 0; for (let i = 0; i < b.length; i++) { const a = Math.abs(b[i]); if (a > p) p = a; } return p; }
export function rms(b) { let s = 0; for (let i = 0; i < b.length; i++) s += b[i] * b[i]; return Math.sqrt(s / Math.max(1, b.length)); }
export function normalize(b, target = 0.9) { const p = peak(b); if (p > 1e-9) scale(b, target / p); return b; }
export function fadeEdges(b, inSec = 0.0005, outSec = 0.01, sr = SR) {
  const ni = Math.min(b.length, Math.round(inSec * sr)), no = Math.min(b.length, Math.round(outSec * sr));
  for (let i = 0; i < ni; i++) b[i] *= i / ni;
  for (let i = 0; i < no; i++) b[b.length - 1 - i] *= i / no;
  return b;
}
// Cut trailing near-silence (keeps a short fade) so buffers are no longer than needed.
export function trim(b, floor = 0.0006, sr = SR) {
  let end = b.length - 1;
  while (end > 0 && Math.abs(b[end]) < floor) end--;
  const len = Math.min(b.length, end + Math.round(0.01 * sr));
  const out = b.length === len ? b : b.slice(0, len);
  return fadeEdges(out, 0, 0.008, sr);
}
export function reverse(b) { b.reverse(); return b; }
export function drive(b, amount = 1) {
  const k = Math.max(0.0001, amount), n = Math.tanh(k);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * k) / n;
  return b;
}
// DC blocker (one-pole high pass at ~10 Hz).
export function dcBlock(b, sr = SR) {
  const R = 1 - TAU * 10 / sr; let x1 = 0, y1 = 0;
  for (let i = 0; i < b.length; i++) { const x = b[i]; const y = x - x1 + R * y1; x1 = x; y1 = y; b[i] = y; }
  return b;
}

// ---- envelopes ----------------------------------------------------------
// Attack (linear) then exponential decay with time constant `d` (seconds).
export function envAD(t, a, d) {
  if (t < 0) return 0;
  if (t < a) return t / a;
  return Math.exp(-(t - a) / d);
}
// Attack, hold, release (for sustained tones). Total length `len`.
export function envAHR(t, a, len, r) {
  if (t < 0 || t > len) return 0;
  if (t < a) return t / a;
  if (t > len - r) return Math.max(0, (len - t) / r);
  return 1;
}

// ---- oscillators (added into `out`) ------------------------------------
// opts: t start, dur, f0, f1 (end freq), glide (time constant of the pitch move; 0 = linear over dur),
// amp, a, d (AD env) or hold:true (AHR with r), type sine|tri|saw|square|pulse, pw, phase, vib, vibRate
export function addTone(out, o, sr = SR) {
  const t0 = o.t || 0, dur = o.dur, amp = o.amp ?? 0.5, f0 = o.f0, f1 = o.f1 ?? o.f0;
  const glide = o.glide ?? 0, type = o.type || 'sine', a = o.a ?? 0.001, d = o.d ?? dur / 4;
  const r = o.r ?? 0.02, hold = !!o.hold, pw = o.pw ?? 0.5, vib = o.vib ?? 0, vibRate = o.vibRate ?? 5.5;
  const s0 = Math.round(t0 * sr), n = Math.min(out.length - s0, Math.round(dur * sr));
  let ph = o.phase ?? 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let f;
    if (glide > 0) f = f1 + (f0 - f1) * Math.exp(-t / glide);
    else f = f0 + (f1 - f0) * (t / dur);
    if (vib) f *= 1 + vib * Math.sin(TAU * vibRate * t);
    const dt = f / sr;
    ph += dt; ph -= Math.floor(ph);
    let v;
    switch (type) {
      case 'sine': v = Math.sin(TAU * ph); break;
      case 'tri': v = 1 - 4 * Math.abs(ph - 0.5); break;
      case 'saw': v = 2 * ph - 1 - polyBlep(ph, dt); break;
      case 'square': case 'pulse': {
        v = ph < pw ? 1 : -1;
        v += polyBlep(ph, dt);
        let p2 = ph - pw; if (p2 < 0) p2 += 1;
        v -= polyBlep(p2, dt);
        break;
      }
      default: v = Math.sin(TAU * ph);
    }
    const e = hold ? envAHR(t, a, dur, r) : envAD(t, a, d);
    out[s0 + i] += v * e * amp;
  }
  return out;
}
function polyBlep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}

// Inharmonic struck-metal partials (bells, gongs, clanks).
// partials: [[ratio, gain, decayScale], ...]
export function addPartials(out, o, sr = SR) {
  const parts = o.partials;
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k];
    addTone(out, { t: o.t, dur: o.dur, f0: o.f * p[0], f1: o.f * p[0] * (o.bend ?? 1), glide: o.glide ?? 0,
      amp: (o.amp ?? 0.3) * p[1], a: o.a ?? 0.0008, d: (o.d ?? 0.5) * (p[2] ?? 1), type: 'sine', phase: (k * 0.37) % 1 }, sr);
  }
  return out;
}

// Two-operator FM tone (bright bells, zaps).
export function addFM(out, o, sr = SR) {
  const t0 = o.t || 0, dur = o.dur, amp = o.amp ?? 0.4, fc = o.f, ratio = o.ratio ?? 2, a = o.a ?? 0.001, d = o.d ?? 0.3;
  const idx0 = o.index ?? 3, idxD = o.indexDecay ?? d * 0.5, f1 = o.f1 ?? fc, glide = o.glide ?? 0.05;
  const s0 = Math.round(t0 * sr), n = Math.min(out.length - s0, Math.round(dur * sr));
  let pc = 0, pm = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = f1 + (fc - f1) * Math.exp(-t / glide);
    pm += f * ratio / sr; pc += f / sr;
    const I = idx0 * Math.exp(-t / idxD);
    out[s0 + i] += Math.sin(TAU * pc + I * Math.sin(TAU * pm)) * envAD(t, a, d) * amp;
  }
  return out;
}

// ---- noise --------------------------------------------------------------
// White noise burst with an AD envelope into a fresh buffer region of `out`.
export function addNoise(out, o, rng, sr = SR) {
  const t0 = o.t || 0, dur = o.dur, amp = o.amp ?? 0.5, a = o.a ?? 0.0005, d = o.d ?? dur / 4;
  const hold = !!o.hold, r = o.r ?? 0.02;
  const s0 = Math.round(t0 * sr), n = Math.min(out.length - s0, Math.round(dur * sr));
  const tmp = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    tmp[i] = (rnd(rng) * 2 - 1) * (hold ? envAHR(t, a, dur, r) : envAD(t, a, d));
  }
  if (o.lp) filter(tmp, 'lp', o.lp, o.lpEnd ?? o.lp, o.q ?? 0.707, o.sweep ?? 0, sr);
  if (o.hp) filter(tmp, 'hp', o.hp, o.hpEnd ?? o.hp, o.q ?? 0.707, o.sweep ?? 0, sr);
  if (o.bp) filter(tmp, 'bp', o.bp, o.bpEnd ?? o.bp, o.q ?? 1.2, o.sweep ?? 0, sr);
  if (o.lp2) filter(tmp, 'lp', o.lp2, o.lp2, 0.707, 0, sr);
  for (let i = 0; i < n; i++) out[s0 + i] += tmp[i] * amp;
  return out;
}

// Sparse crackle: many tiny decaying clicks (rubble, debris, sparks).
// o: t, dur, rate (grains/sec at start), rateEnd, grainDur, amp, lp, hp, fMin, fMax (for tonal pings)
export function addGrains(out, o, rng, sr = SR) {
  const t0 = o.t || 0, dur = o.dur, rate0 = o.rate ?? 200, rate1 = o.rateEnd ?? rate0 * 0.1;
  const gd = o.grainDur ?? 0.012, amp = o.amp ?? 0.3, tonal = !!o.tonal;
  let t = 0;
  while (t < dur) {
    const k = t / dur;
    const rate = rate0 + (rate1 - rate0) * k;
    t += -Math.log(1 - rnd(rng) * 0.999) / Math.max(1, rate);
    if (t >= dur) break;
    const g = amp * (0.3 + 0.7 * rnd(rng)) * (o.fade === false ? 1 : Math.pow(1 - k, 1.5));
    const len = gd * (0.5 + rnd(rng));
    if (tonal) {
      const f = rndRange(rng, o.fMin ?? 1500, o.fMax ?? 6000);
      addTone(out, { t: t0 + t, dur: len * 4, f0: f, f1: f * (o.bend ?? 1), amp: g, a: 0.0002, d: len, type: 'sine', phase: rnd(rng) }, sr);
    } else {
      const s0 = Math.round((t0 + t) * sr), n = Math.min(out.length - s0, Math.round(len * sr));
      for (let i = 0; i < n; i++) out[s0 + i] += (rnd(rng) * 2 - 1) * g * Math.exp(-i / (len * sr * 0.3));
    }
  }
  if (o.lp || o.hp) {
    const s0 = Math.round(t0 * sr), n = Math.min(out.length - s0, Math.round((dur + gd * 6) * sr));
    const view = out.subarray(s0, s0 + n);
    if (o.lp) filter(view, 'lp', o.lp, o.lp, 0.707, 0, sr);
    if (o.hp) filter(view, 'hp', o.hp, o.hp, 0.707, 0, sr);
  }
  return out;
}

// ---- filters ------------------------------------------------------------
// RBJ biquad, in place, cutoff moving from f0 to f1 (exponential when sweep=0 means over the
// whole buffer; sweep>0 is a time constant in seconds). Coefficients update every 16 samples.
export function filter(b, type, f0, f1 = f0, q = 0.707, sweep = 0, sr = SR, gainDb = 0) {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  const n = b.length, lr = Math.log(f1 / f0);
  for (let i = 0; i < n; i++) {
    if ((i & 15) === 0) {
      const t = i / sr;
      let f = sweep > 0 ? f1 + (f0 - f1) * Math.exp(-t / sweep) : f0 * Math.exp(lr * (i / n));
      f = Math.min(Math.max(f, 10), sr * 0.45);
      const w = TAU * f / sr, cw = Math.cos(w), sw = Math.sin(w), al = sw / (2 * q);
      let c0, c1, c2, d0, d1, d2;
      if (type === 'lp') { c0 = (1 - cw) / 2; c1 = 1 - cw; c2 = c0; d0 = 1 + al; d1 = -2 * cw; d2 = 1 - al; }
      else if (type === 'hp') { c0 = (1 + cw) / 2; c1 = -(1 + cw); c2 = c0; d0 = 1 + al; d1 = -2 * cw; d2 = 1 - al; }
      else if (type === 'bp') { c0 = al; c1 = 0; c2 = -al; d0 = 1 + al; d1 = -2 * cw; d2 = 1 - al; }
      else if (type === 'peak') {
        const A = Math.pow(10, gainDb / 40);
        c0 = 1 + al * A; c1 = -2 * cw; c2 = 1 - al * A; d0 = 1 + al / A; d1 = -2 * cw; d2 = 1 - al / A;
      } else { c0 = 1; c1 = 0; c2 = 0; d0 = 1; d1 = 0; d2 = 0; }
      b0 = c0 / d0; b1 = c1 / d0; b2 = c2 / d0; a1 = d1 / d0; a2 = d2 / d0;
    }
    const x = b[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    b[i] = y;
  }
  return b;
}
export function lowpass(b, f, q, sr = SR) { return filter(b, 'lp', f, f, q ?? 0.707, 0, sr); }
export function highpass(b, f, q, sr = SR) { return filter(b, 'hp', f, f, q ?? 0.707, 0, sr); }

// ---- room ---------------------------------------------------------------
// Small Schroeder/Moorer room: 6 damped combs + 2 allpasses. Returns a new buffer with the
// tail appended. size 0..1 (room size), damp 0..1, mix = wet level, pre = predelay seconds.
const COMBS = [1116, 1188, 1277, 1356, 1422, 1491];
const APS = [556, 441];
export function room(b, { size = 0.4, damp = 0.4, mix = 0.2, tail = 0.4, pre = 0.006, hp = 180 } = {}, sr = SR) {
  const extra = Math.round(tail * sr);
  const out = new Float32Array(b.length + extra);
  out.set(b);
  const wet = new Float32Array(out.length);
  const k = sr / 44100 * (0.45 + size * 0.75);
  const fb = 0.7 + size * 0.26;
  const pd = Math.round(pre * sr);
  for (let c = 0; c < COMBS.length; c++) {
    const L = Math.max(8, Math.round(COMBS[c] * k));
    const line = new Float32Array(L);
    let idx = 0, lp = 0;
    for (let i = 0; i < out.length; i++) {
      const src = i - pd >= 0 && i - pd < b.length ? b[i - pd] : 0;
      const y = line[idx];
      lp = y * (1 - damp) + lp * damp;
      line[idx] = src + lp * fb;
      idx = idx + 1 === L ? 0 : idx + 1;
      wet[i] += y;
    }
  }
  for (let a = 0; a < APS.length; a++) {
    const L = Math.max(4, Math.round(APS[a] * k));
    const line = new Float32Array(L);
    let idx = 0;
    for (let i = 0; i < wet.length; i++) {
      const y = line[idx];
      const x = wet[i];
      line[idx] = x + y * 0.5;
      wet[i] = y - x * 0.5;
      idx = idx + 1 === L ? 0 : idx + 1;
    }
  }
  if (hp) highpass(wet, hp, 0.707, sr);
  const g = mix / COMBS.length * 2.2;
  for (let i = 0; i < out.length; i++) out[i] += wet[i] * g;
  return out;
}

// Exponentially decaying stereo noise impulse response, for ConvolverNode rooms in the browser.
export function impulseResponse(seconds, decay, seed = 7, sr = SR) {
  const r = makeRng(seed);
  const n = Math.round(seconds * sr);
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const e = Math.pow(1 - i / n, decay);
    L[i] = (rnd(r) * 2 - 1) * e; R[i] = (rnd(r) * 2 - 1) * e;
  }
  lowpass(L, 6000, 0.7, sr); lowpass(R, 6000, 0.7, sr);
  return [L, R];
}

// Equal-power stereo widen of a mono buffer with a tiny delay (for pads).
export function stereoize(mono, delaySec = 0.011, sr = SR) {
  const d = Math.round(delaySec * sr);
  const L = new Float32Array(mono.length + d), R = new Float32Array(mono.length + d);
  for (let i = 0; i < mono.length; i++) { L[i] += mono[i]; R[i + d] += mono[i]; }
  return [L, R];
}

// ---- notes --------------------------------------------------------------
export function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function noteToMidi(name) {
  const m = /^([a-gA-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) return -1;
  let n = NOTE[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return n + (parseInt(m[3], 10) + 1) * 12;
}

// Fingerprint for determinism tests.
export function fingerprint(b) {
  let h = 2166136261;
  for (let i = 0; i < b.length; i += 7) { h ^= (b[i] * 32767) | 0; h = Math.imul(h, 16777619); }
  return h >>> 0;
}
