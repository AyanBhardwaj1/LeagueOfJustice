// Integer and fixed-point helpers shared by the sim, data loader, AI and tools.
// Node-safe: no DOM, no performance.now, no floats inside the step path.
// Units: 1 m = 10000 units, 1 cm = 100 units (CONTRACT section 2).

export const UNITS_PER_M = 10000;
export const UNITS_PER_CM = 100;
export const FPS = 60;
export const FRAME_MS = 1000 / 60;

// Data -> sim, done once in the loader (floats allowed here, never in step()).
export function cmToUnits(cm) { return Math.round(cm * UNITS_PER_CM) | 0; }
// Sim -> render/view (floats are fine outside the sim).
export function unitsToM(u) { return u / UNITS_PER_M; }
export function unitsToCm(u) { return u / UNITS_PER_CM; }

export function abs(a) { return a < 0 ? -a | 0 : a | 0; }
export function sign(a) { return a > 0 ? 1 : a < 0 ? -1 : 0; }
export function min(a, b) { return a < b ? a : b; }
export function max(a, b) { return a > b ? a : b; }
export function clamp(a, lo, hi) { return a < lo ? lo : a > hi ? hi : a; }

// Integer division that rounds toward zero, like C. Guards b === 0.
export function idiv(a, b) { return b === 0 ? 0 : (a / b) | 0; }

// a * b / c without overflowing 32 bits for |a*b| < 2^53 (uses doubles exactly, result truncated).
// Deterministic: every value is an integer below 2^53, so the double maths is exact.
export function mulDiv(a, b, c) { return c === 0 ? 0 : Math.trunc((a * b) / c) | 0; }

// Fixed-point percentage: a * pct / 100, truncated.
export function pct(a, p) { return Math.trunc((a * p) / 100) | 0; }

// Integer square root (floor), deterministic, for 0 <= n < 2^31.
export function isqrt(n) {
  n = n | 0;
  if (n <= 0) return 0;
  let x = n, y = (x + 1) >>> 1;          // >>> so 2^31 - 1 does not wrap negative
  while (y < x) { x = y; y = (x + ((n / x) | 0)) >>> 1; }
  return x | 0;
}

// xorshift32. The sim keeps its state inside the Int32Array: s = S[RNG]; s = xorshift32(s); S[RNG] = s.
export function xorshift32(s) {
  s |= 0;
  if (s === 0) s = 0x6d2b79f5;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  return s | 0;
}
// Uniform integer in [0, n) from an rng word (n > 0, n < 2^16 for an even spread).
export function rngRange(word, n) { return ((word >>> 16) * n) >>> 16; }

// FNV-1a over an Int32Array (all 4 bytes of every word). Returns an unsigned 32-bit number.
export function fnv1a32(arr, start = 0, end = arr.length) {
  let h = 0x811c9dc5 | 0;
  for (let i = start; i < end; i++) {
    const v = arr[i];
    h = Math.imul(h ^ (v & 0xff), 0x01000193);
    h = Math.imul(h ^ ((v >>> 8) & 0xff), 0x01000193);
    h = Math.imul(h ^ ((v >>> 16) & 0xff), 0x01000193);
    h = Math.imul(h ^ ((v >>> 24) & 0xff), 0x01000193);
  }
  return h >>> 0;
}

// Sine/cosine table in fixed point (ONE = 1 << 14) over 1024 steps per turn, built once at import.
// For any sim code that needs an angle (projectile arcs, camera-free maths). Built with Math.sin at
// load, then only table reads: the table is identical on every engine because each entry is rounded.
export const TRIG_ONE = 1 << 14;
export const TRIG_STEPS = 1024;
const SIN = new Int32Array(TRIG_STEPS);
for (let i = 0; i < TRIG_STEPS; i++) SIN[i] = Math.round(Math.sin((i / TRIG_STEPS) * 2 * Math.PI) * TRIG_ONE) | 0;
export function isin(step) { return SIN[step & (TRIG_STEPS - 1)]; }
export function icos(step) { return SIN[(step + (TRIG_STEPS >> 2)) & (TRIG_STEPS - 1)]; }
