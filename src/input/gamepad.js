// League of Justice: gamepad helpers (pure functions, no DOM, no allocation). Owner: input.

import { UP, DOWN, LEFT, RIGHT } from '../core/input-bits.js';

export const DEFAULT_DEADZONE = 0.4;   // radial; generous so worn sticks do not drift
export const MENU_STICK = 0.55;        // menus need a firmer push
export const TRIGGER_PRESS = 0.4;      // analog triggers (buttons 6 and 7) count as pressed past this
const TAN_22_5 = 0.41421356237309503;  // 8 equal 45-degree sectors

/**
 * Stick (x right +, y down + as the Gamepad API reports) to absolute direction bits.
 * Radial deadzone, then 8-way snapping with equal sectors centred on the 8 directions.
 */
export function stickBits(x, y, deadzone = DEFAULT_DEADZONE) {
  if (!(x === x) || !(y === y)) return 0;            // NaN guard
  if (x * x + y * y < deadzone * deadzone) return 0;
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  let b = 0;
  if (ay <= ax * TAN_22_5) {                           // horizontal sector
    b = x > 0 ? RIGHT : LEFT;
  } else if (ax <= ay * TAN_22_5) {                    // vertical sector
    b = y > 0 ? DOWN : UP;
  } else {                                             // diagonal
    b = (x > 0 ? RIGHT : LEFT) | (y > 0 ? DOWN : UP);
  }
  return b;
}

/** Stick to one menu direction (4-way, dominant axis), or 0. */
export function stickMenuBits(x, y, threshold = MENU_STICK) {
  if (!(x === x) || !(y === y)) return 0;
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  if (ax < threshold && ay < threshold) return 0;
  if (ax >= ay) return x > 0 ? RIGHT : LEFT;
  return y > 0 ? DOWN : UP;
}

/**
 * Hat switch reported as one axis (common for non-standard pads, e.g. Firefox on macOS):
 * -1 up, -0.714 up-right, -0.428 right, -0.142 down-right, 0.142 down, 0.428 down-left, 0.714 left, 1 up-left;
 * anything outside [-1.1, 1.1] is neutral.
 */
export function hatBits(v) {
  if (!(v === v) || v < -1.1 || v > 1.1) return 0;
  const s = Math.round((v + 1) * 3.5);                 // 0..7
  switch (s) {
    case 0: return UP;
    case 1: return UP | RIGHT;
    case 2: return RIGHT;
    case 3: return DOWN | RIGHT;
    case 4: return DOWN;
    case 5: return DOWN | LEFT;
    case 6: return LEFT;
    case 7: return UP | LEFT;
    default: return 0;
  }
}

/** Is a GamepadButton (or an old numeric button) held? Index matters for analog triggers. */
export function buttonDown(b, index, standard) {
  if (b == null) return false;
  if (typeof b === 'number') return b > 0.5;
  if (standard && (index === 6 || index === 7)) return b.value > TRIGGER_PRESS || (b.pressed && !(b.value > 0));
  return b.pressed === true || b.value > 0.5;
}

/** Guess a label style from the Gamepad id string: 'xbox' | 'playstation' | 'nintendo' | 'generic'. */
export function padStyleOf(id) {
  const s = String(id || '').toLowerCase();
  if (/xbox|xinput|045e|microsoft/.test(s)) return 'xbox';
  if (/playstation|dualshock|dualsense|wireless controller|054c|sony/.test(s)) return 'playstation';
  if (/nintendo|pro controller|joy-con|057e|switch/.test(s)) return 'nintendo';
  return 'generic';
}

// Short labels by standard-mapping index, per style.
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Xbox'],
  playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'PS'],
  // Nintendo layout by position: bottom B, right A, left Y, top X.
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'L stick', 'R stick', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Home'],
};
// Position words for any standard-mapped pad.
const POSITION = ['bottom face', 'right face', 'left face', 'top face', 'left bumper', 'right bumper', 'left trigger', 'right trigger',
  'select', 'start', 'left stick press', 'right stick press', 'd-pad up', 'd-pad down', 'd-pad left', 'd-pad right', 'home'];

/** Short label for pad button i in a style, e.g. 'A', 'Cross', 'Pad 2'. */
export function padButtonLabel(i, style = 'generic') {
  const n = NAMES[style];
  if (n && i >= 0 && i < n.length) return n[i];
  return 'Pad ' + i;
}

/** Position words for pad button i on a standard-mapped pad, e.g. 'left face'; '' if unknown. */
export function padButtonPosition(i) {
  return i >= 0 && i < POSITION.length ? POSITION[i] : '';
}

/** A readable name from a Gamepad id ("Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)" -> "Xbox Wireless Controller"). */
export function padNameOf(id) {
  let s = String(id || '').replace(/\s*\((?:STANDARD GAMEPAD|Vendor:)[^)]*\)\s*/gi, ' ').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim();
  if (!s) s = 'Controller';
  return s.length > 40 ? s.slice(0, 39) + '…' : s;
}
