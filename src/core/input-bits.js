// League of Justice: input encoding shared by input, sim, AI, UI and tests.
// One 16-bit integer per player per frame (contract sections 3 and 11).
// Pure integer helpers only: runs in Node with no DOM, allocates nothing.

export const L = 1 << 0;      // Light
export const M = 1 << 1;      // Medium
export const H = 1 << 2;      // Heavy
export const T = 1 << 3;      // Trait
export const X = 1 << 4;      // Throw
export const G = 1 << 5;      // Guard
export const I = 1 << 6;      // Interact
export const UP = 1 << 7;
export const DOWN = 1 << 8;
export const LEFT = 1 << 9;
export const RIGHT = 1 << 10;
export const START = 1 << 11; // menus and pause only; the sim ignores it
export const TAG = 1 << 12;    // tag mode (contract 11): swap point and partner; does nothing in versus
export const ASSIST = 1 << 13; // tag mode: partner jumps in for its assist; does nothing in versus

export const ATTACKS = L | M | H;               // the three attack buttons (pairs make Oath versions)
export const BUTTONS = L | M | H | T | X | G | I; // every fight button
export const DIRS = UP | DOWN | LEFT | RIGHT;
export const TEAM = TAG | ASSIST;              // the two tag-mode buttons (kept out of BUTTONS so 7-button code is unchanged)
export const ALL = BUTTONS | DIRS | START | TEAM;
export const SIM_MASK = BUTTONS | DIRS | TEAM;  // what the sim reads (START stripped)

// Action names used by bindings, the remap screen and saved settings.
// Order is the order the settings screen lists them.
export const ACTIONS = Object.freeze(['up', 'down', 'left', 'right', 'L', 'M', 'H', 'T', 'X', 'G', 'I', 'tag', 'assist', 'start']);
export const ACTION_BIT = Object.freeze({
  up: UP, down: DOWN, left: LEFT, right: RIGHT,
  L, M, H, T, X, G, I, tag: TAG, assist: ASSIST, start: START,
});
// Plain names for the settings screen (sentence case).
export const ACTION_LABEL = Object.freeze({
  up: 'Up', down: 'Down', left: 'Left', right: 'Right',
  L: 'Light', M: 'Medium', H: 'Heavy', T: 'Trait', X: 'Throw', G: 'Guard', I: 'Interact',
  tag: 'Tag', assist: 'Assist', start: 'Start',
});
// Button letter -> bit, for parsing notation such as "236LM".
export const BUTTON_BIT = Object.freeze({ L, M, H, T, X, G, I });

/**
 * SOCD cleaning (contract section 3): left+right together = neither, up+down together = up.
 * Devices already apply this before poll() returns; the sim may apply it again safely (idempotent).
 */
export function cleanSOCD(bits) {
  bits |= 0;
  if ((bits & (LEFT | RIGHT)) === (LEFT | RIGHT)) bits &= ~(LEFT | RIGHT);
  if ((bits & (UP | DOWN)) === (UP | DOWN)) bits &= ~DOWN;
  return bits;
}

/** Horizontal axis after SOCD: -1 left, 0 neutral, +1 right (absolute). */
export function xOf(bits) {
  const l = (bits & LEFT) !== 0, r = (bits & RIGHT) !== 0;
  return l === r ? 0 : (r ? 1 : -1);
}

/** Vertical axis after SOCD: -1 down, 0 neutral, +1 up. Up wins over down. */
export function yOf(bits) {
  if (bits & UP) return 1;
  if (bits & DOWN) return -1;
  return 0;
}

/**
 * Numpad direction 1..9. facing = +1 (default) gives absolute (6 = right);
 * facing = -1 mirrors so that 6 = forward for a fighter facing left.
 *   7 8 9
 *   4 5 6
 *   1 2 3
 */
export function dirOf(bits, facing = 1) {
  const x = facing < 0 ? 0 - xOf(bits) : xOf(bits);   // 0 - 0 is +0; -0 would box as a HeapNumber
  return 5 + x + 3 * yOf(bits);
}

/** Direction bits for a numpad direction relative to facing (inverse of dirOf). 5 or invalid -> 0. */
export function bitsOfDir(dir, facing = 1) {
  dir |= 0;
  if (dir < 1 || dir > 9) return 0;
  const x0 = ((dir - 1) % 3) - 1;          // -1, 0, +1
  const y = dir <= 3 ? -1 : (dir <= 6 ? 0 : 1);   // no division: (dir - 1) / 3 would box a fraction before tier-up
  const x = facing < 0 ? 0 - x0 : x0;
  let b = 0;
  if (x > 0) b |= RIGHT; else if (x < 0) b |= LEFT;
  if (y > 0) b |= UP; else if (y < 0) b |= DOWN;
  return b;
}

/** 1 if holding toward the facing direction, else 0. */
export function holdsForward(bits, facing) {
  const x = xOf(bits);
  return (facing < 0 ? x < 0 : x > 0) ? 1 : 0;
}

/** 1 if holding away from the facing direction, else 0. */
export function holdsBack(bits, facing) {
  const x = xOf(bits);
  return (facing < 0 ? x > 0 : x < 0) ? 1 : 0;
}

/** Bits that went down this frame. */
export function pressedBits(now, prev) { return (now & ~prev) & 0xffff; }
/** Bits that went up this frame. */
export function releasedBits(now, prev) { return (prev & ~now) & 0xffff; }

/** Number of set bits (for counting buttons, e.g. pairs). */
export function popcount(v) {
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}
