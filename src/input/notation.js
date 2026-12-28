// League of Justice: input notation and binding labels. Owner: input.
// Numpad notation (facing-relative, 6 = forward):   7 8 9 / 4 5 6 / 1 2 3
// Per-frame helpers return integers or interned cached strings: no allocation after the first use of a combo.

import { dirOf, BUTTONS, TEAM } from '../core/input-bits.js';
import { isPadCode, padIndexOf } from './bindings.js';
import { padButtonLabel, padButtonPosition } from './gamepad.js';

const LETTERS = ['L', 'M', 'H', 'T', 'X', 'G', 'I', 'Tg', 'As'];   // bits 0..6, then TAG (1<<12) and ASSIST (1<<13)
// 9-bit button index: L..I stay in bits 0..6, TAG and ASSIST fold down from bits 12, 13 to 7, 8.
function btnIndex(bits) { return (bits & 127) | ((bits >>> 5) & 384); }
const ARROWS = ['', '↙', '↓', '↘', '←', '', '→', '↖', '↑', '↗'];

/** Numpad direction 1..9 relative to facing (+1 right, -1 left). Integer, no allocation. */
export function dirDigit(bits, facing = 1) { return dirOf(bits, facing); }

/** Just the button bits (L M H T X G I, plus TAG and ASSIST). */
export function buttonBits(bits) { return bits & (BUTTONS | TEAM); }

const btnCache = new Array(512);
/** Buttons as letters in contract order, e.g. 'LM', 'HTg' (Tag), 'As' (Assist); '' for none. Cached. */
export function buttonsText(bits) {
  const b = btnIndex(bits);
  let s = btnCache[b];
  if (s === undefined) {
    s = '';
    for (let i = 0; i < 9; i++) if (b & (1 << i)) s += LETTERS[i];
    btnCache[b] = s;
  }
  return s;
}

const numCache = new Array(10 * 512);
/** '5', '2M', '3LM', '6' ... for the training input display. Cached, interned. */
export function toNumpad(bits, facing = 1) {
  const d = dirOf(bits, facing);
  const k = d * 512 + btnIndex(bits);
  let s = numCache[k];
  if (s === undefined) { s = String(d) + buttonsText(bits); numCache[k] = s; }
  return s;
}

const arrowCache = new Array(10 * 512);
/** Same as toNumpad with arrows: '↘M', '→', 'L'; neutral with no buttons is '·'. Cached. */
export function toArrows(bits, facing = 1) {
  const d = dirOf(bits, facing);
  const k = d * 512 + btnIndex(bits);
  let s = arrowCache[k];
  if (s === undefined) {
    s = ARROWS[d] + buttonsText(bits);
    if (s === '') s = '·';
    arrowCache[k] = s;
  }
  return s;
}

/** Arrow glyph for a numpad digit ('' for 5). */
export function arrowOf(dir) { return ARROWS[dir] || ''; }

// ---- binding labels (settings screen; not per frame) ----

const PUNCT = {
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
  BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '\\',
};
const NAMED = {
  Space: 'Space bar', Enter: 'Enter', NumpadEnter: 'Number pad enter', Escape: 'Escape', Backspace: 'Backspace',
  Tab: 'Tab', CapsLock: 'Caps lock', ShiftLeft: 'Left shift', ShiftRight: 'Right shift',
  ControlLeft: 'Left control', ControlRight: 'Right control', AltLeft: 'Left alt', AltRight: 'Right alt',
  ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow',
  Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'Page up', PageDown: 'Page down',
  NumpadAdd: 'Number pad +', NumpadSubtract: 'Number pad -', NumpadMultiply: 'Number pad *',
  NumpadDivide: 'Number pad /', NumpadDecimal: 'Number pad .', NumpadEqual: 'Number pad =', NumLock: 'Num lock',
};
const SHORT = {
  Space: 'Space', Enter: 'Enter', NumpadEnter: 'Num enter', Escape: 'Esc', Backspace: 'Bksp', Tab: 'Tab',
  CapsLock: 'Caps', ShiftLeft: 'L shift', ShiftRight: 'R shift', ControlLeft: 'L ctrl', ControlRight: 'R ctrl',
  AltLeft: 'L alt', AltRight: 'R alt', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  PageUp: 'Pg up', PageDown: 'Pg dn', Delete: 'Del', Insert: 'Ins',
  NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadMultiply: 'Num *', NumpadDivide: 'Num /', NumpadDecimal: 'Num .',
};

function layoutChar(code, layout) {
  if (!layout || typeof layout.get !== 'function') return '';
  try {
    const c = layout.get(code);
    return typeof c === 'string' && c.length > 0 && c.length <= 2 && c.trim() ? c.toUpperCase() : '';
  } catch (_) { return ''; }
}

function keyChar(code, layout) {
  const l = layoutChar(code, layout);
  if (l) return l;
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  return PUNCT[code] || '';
}

/**
 * A binding in plain words for the settings screen: 'Key U', 'Number pad 4', 'Left arrow', 'Pad button 2'.
 * opts.layout: a KeyboardLayoutMap (code -> character) so non-QWERTY users see their own key caps.
 * opts.padNames: true adds the position, 'Pad button 2 (left face)'.
 */
export function describeBinding(code, opts) {
  if (typeof code !== 'string' || code === '') return 'Not set';
  if (isPadCode(code)) {
    const i = padIndexOf(code);
    const pos = opts && opts.padNames ? padButtonPosition(i) : '';
    return pos ? 'Pad button ' + i + ' (' + pos + ')' : 'Pad button ' + i;
  }
  const ch = keyChar(code, opts && opts.layout);
  if (ch) return 'Key ' + ch;
  if (NAMED[code]) return NAMED[code];
  let m = /^Numpad([0-9])$/.exec(code);
  if (m) return 'Number pad ' + m[1];
  m = /^F([0-9]{1,2})$/.exec(code);
  if (m) return 'F' + m[1];
  return code.replace(/([a-z])([A-Z0-9])/g, '$1 $2');
}

/**
 * Short label for key caps in menus: 'U', ';', '←', 'Num 4', and pad buttons by style ('A', 'Cross', 'Pad 2').
 * style: 'xbox' | 'playstation' | 'nintendo' | 'generic'.
 */
export function labelOf(code, style = 'generic', layout = null) {
  if (typeof code !== 'string' || code === '') return '—';
  if (isPadCode(code)) return padButtonLabel(padIndexOf(code), style);
  const ch = keyChar(code, layout);
  if (ch) return ch;
  if (SHORT[code]) return SHORT[code];
  const m = /^Numpad([0-9])$/.exec(code);
  if (m) return 'Num ' + m[1];
  return describeBinding(code);
}

/** A list of codes in plain words: 'Key U or Pad button 2'; 'Not set' if empty. */
export function describeCodes(codes, opts) {
  if (!codes || codes.length === 0) return 'Not set';
  let s = '';
  for (let i = 0; i < codes.length; i++) s += (i ? ' or ' : '') + describeBinding(codes[i], opts);
  return s;
}
