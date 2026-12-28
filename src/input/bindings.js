// League of Justice: input bindings (pure data + rules, no DOM). Owner: input.
//
// A binding maps an action ('up', 'L', 'start', ...) to a list of codes.
//   Keyboard code: KeyboardEvent.code, e.g. 'KeyU', 'ArrowLeft', 'Numpad4', 'Semicolon'.
//   Pad code:      'Pad' + standard-mapping button index, e.g. 'Pad2' (left face button).
// Players are 0 (player 1) and 1 (player 2).
//
// Shape (also what is saved, as JSON):
// { version: 1, preset: 'standard' | 'laptop',
//   players: [ { keys: { up: ['KeyW'], ... }, pad: { up: ['Pad12'], ... } }, { ... } ] }

import { ACTIONS } from '../core/input-bits.js';

export const BINDINGS_VERSION = 1;
export const MAX_PAD_BUTTONS = 32;
export const MAX_CODES_PER_ACTION = 4;

/** Interned 'Pad0'..'Pad31' so the hot path never builds strings. */
export const PAD_CODES = Object.freeze(Array.from({ length: MAX_PAD_BUTTONS }, (_, i) => 'Pad' + i));

const PAD_RE = /^Pad([0-9]|[12][0-9]|3[01])$/;
const KEY_RE = /^[A-Za-z][A-Za-z0-9]{0,31}$/;

/** Keys that can never be bound: Escape is kept for back and pause; the system keys stick on macOS. */
export const RESERVED_KEYS = Object.freeze(['Escape', 'MetaLeft', 'MetaRight', 'OSLeft', 'OSRight', 'ContextMenu', 'Fn', 'FnLock', 'Unidentified']);

/** Menu keys that always work, whatever the bindings. */
export const MENU_OK_KEYS = Object.freeze(['Enter', 'Space', 'NumpadEnter']);
export const MENU_BACK_KEYS = Object.freeze(['Escape', 'Backspace']);
/** Escape always pauses (and sets START for player 1 in poll()). */
export const PAUSE_KEY = 'Escape';
/** Standard-mapping pad buttons for menus (A/Cross ok, B/Circle back, Back/Select back, Start). */
export const PAD_MENU_OK = 0, PAD_MENU_BACK = 1, PAD_MENU_SELECT = 8, PAD_MENU_START = 9;

export function isPadCode(code) { return typeof code === 'string' && PAD_RE.test(code); }
export function padIndexOf(code) { return isPadCode(code) ? +code.slice(3) : -1; }
export function isKeyCode(code) { return typeof code === 'string' && KEY_RE.test(code) && !/^Pad[0-9]/.test(code); }
export function isBindable(code) {
  if (isPadCode(code)) return true;
  return isKeyCode(code) && RESERVED_KEYS.indexOf(code) < 0;
}
export function kindOf(code) { return isPadCode(code) ? 'pad' : (isKeyCode(code) ? 'keys' : ''); }

// Standard-mapping gamepad layout, same for both players.
// Top row (left face, top face, right bumper) = Light, Medium, Heavy;
// bottom row (bottom face, right face, right trigger) = Trait, Throw, Interact; left bumper or trigger = Guard.
// Tag mode (contract 11) takes the triggers: left trigger = Tag, right trigger = Assist;
// Guard keeps the left bumper, Interact (rare, stage objects) moves to the right stick press.
const PAD_DEFAULT = {
  up: ['Pad12'], down: ['Pad13'], left: ['Pad14'], right: ['Pad15'],
  L: ['Pad2'], M: ['Pad3'], H: ['Pad5'],
  T: ['Pad0'], X: ['Pad1'], G: ['Pad4'], I: ['Pad11'],
  tag: ['Pad6'], assist: ['Pad7'],
  start: ['Pad9'],
};

export const PRESETS = Object.freeze({
  // Contract section 7 defaults. Player 2 uses the number pad (full-size keyboards).
  standard: [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
      L: ['KeyU'], M: ['KeyI'], H: ['KeyO'], T: ['KeyJ'], X: ['KeyK'], G: ['KeyL'], I: ['Semicolon'],
      tag: ['KeyM'], assist: ['Comma'],
      start: ['Enter'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
      L: ['Numpad4'], M: ['Numpad5'], H: ['Numpad6'], T: ['Numpad1'], X: ['Numpad2'], G: ['Numpad3'], I: ['Numpad0'],
      tag: ['Numpad7'], assist: ['Numpad8'],
      start: ['NumpadEnter'] },
  ],
  // Two players on a laptop keyboard with no number pad.
  // Player 1: left hand WASD, right hand R T Y / F G H (tag B N). Player 2: right hand arrows, left hand I O P / K L ; (tag , /).
  laptop: [
    { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
      L: ['KeyR'], M: ['KeyT'], H: ['KeyY'], T: ['KeyF'], X: ['KeyG'], G: ['KeyH'], I: ['KeyV'],
      tag: ['KeyB'], assist: ['KeyN'],
      start: ['Digit1'] },
    { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
      L: ['KeyI'], M: ['KeyO'], H: ['KeyP'], T: ['KeyK'], X: ['KeyL'], G: ['Semicolon'], I: ['Period'],
      tag: ['Comma'], assist: ['Slash'],
      start: ['Enter'] },
  ],
});
export const PRESET_NAMES = Object.freeze(Object.keys(PRESETS));
export const PRESET_LABEL = Object.freeze({ standard: 'Full keyboard', laptop: 'Laptop (no number pad)' });

function copyMap(src) {
  const out = {};
  for (const a of ACTIONS) out[a] = src[a] ? src[a].slice() : [];
  return out;
}

/** Fresh default bindings for a preset ('standard' if unknown). */
export function defaultBindings(preset = 'standard') {
  if (!PRESETS[preset]) preset = 'standard';
  const p = PRESETS[preset];
  return {
    version: BINDINGS_VERSION,
    preset,
    players: [
      { keys: copyMap(p[0]), pad: copyMap(PAD_DEFAULT) },
      { keys: copyMap(p[1]), pad: copyMap(PAD_DEFAULT) },
    ],
  };
}

function cleanList(list, kind) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (let i = 0; i < list.length && out.length < MAX_CODES_PER_ACTION; i++) {
    const c = list[i];
    if (kind === 'pad' ? !isPadCode(c) : !(isKeyCode(c) && isBindable(c))) continue;
    if (out.indexOf(c) < 0) out.push(c);
  }
  return out;
}

/**
 * Turn anything (saved JSON, a caller's partial object, garbage) into valid bindings.
 * Unknown or broken entries fall back to the preset's defaults; an empty list stays empty (unbound).
 */
export function normalizeBindings(raw) {
  const preset = raw && typeof raw === 'object' && PRESETS[raw.preset] ? raw.preset : 'standard';
  const out = defaultBindings(preset);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.players)) return out;
  const fromSave = [{ keys: {}, pad: {} }, { keys: {}, pad: {} }];
  for (let p = 0; p < 2; p++) {
    const rp = raw.players[p];
    if (!rp || typeof rp !== 'object') continue;
    for (const kind of ['keys', 'pad']) {
      const rk = rp[kind];
      if (!rk || typeof rk !== 'object') continue;
      for (const a of ACTIONS) {
        const l = cleanList(rk[a], kind);
        if (l) { out.players[p][kind][a] = l; fromSave[p][kind][a] = true; }
      }
    }
  }
  // An action the save does not know yet (e.g. tag and assist, added later) gets its default codes,
  // minus any code the player already uses for something else (keys: either player; pad: same player).
  for (let p = 0; p < 2; p++) {
    for (const kind of ['keys', 'pad']) {
      for (const a of ACTIONS) {
        if (fromSave[p][kind][a]) continue;
        const list = out.players[p][kind][a];
        for (let i = list.length - 1; i >= 0; i--) {
          const c = list[i];
          let used = false;
          for (let q = 0; q < 2 && !used; q++) {
            if (kind === 'pad' && q !== p) continue;
            for (const b of ACTIONS) {
              if (q === p && b === a) continue;
              if (fromSave[q][kind][b] && out.players[q][kind][b].indexOf(c) >= 0) { used = true; break; }
            }
          }
          if (used) list.splice(i, 1);
        }
      }
    }
  }
  return out;
}

/** Reset one player (0/1) or both (-1) to the preset's defaults, in place. */
export function resetPlayers(b, player = -1, preset = b.preset) {
  const d = defaultBindings(preset);
  b.preset = d.preset;
  for (let p = 0; p < 2; p++) if (player < 0 || player === p) b.players[p] = d.players[p];
  return b;
}

/**
 * Bind `code` to `action` for `player`, in place. The action's list for that device kind becomes [code].
 * A keyboard key is unique across both players; a pad button is unique within one player's pad map.
 * If that leaves another action with nothing, it receives this action's previous code (a swap).
 * Returns { ok, reason, moved: [{ player, action, code }] } (code '' = that action lost one of its codes).
 */
export function assignBinding(b, player, action, code) {
  const res = { ok: false, reason: '', moved: [] };
  if (player !== 0 && player !== 1) { res.reason = 'Player must be 0 or 1.'; return res; }
  if (ACTIONS.indexOf(action) < 0) { res.reason = 'Unknown action.'; return res; }
  const kind = kindOf(code);
  if (!kind) { res.reason = 'That is not a key or a pad button.'; return res; }
  if (!isBindable(code)) { res.reason = 'That key is kept for menus.'; return res; }
  const list = b.players[player][kind][action];
  if (list.length === 1 && list[0] === code) { res.ok = true; return res; }
  const old = list.length ? list[0] : '';
  const players = kind === 'keys' ? [0, 1] : [player];
  for (const p of players) {
    const map = b.players[p][kind];
    for (const a of ACTIONS) {
      if (p === player && a === action) continue;
      const l = map[a];
      const at = l.indexOf(code);
      if (at < 0) continue;
      l.splice(at, 1);
      if (l.length === 0 && old && old !== code) {
        l.push(old);
        res.moved.push({ player: p, action: a, code: old });
      } else {
        res.moved.push({ player: p, action: a, code: '' });
      }
    }
  }
  b.players[player][kind][action] = [code];
  res.ok = true;
  return res;
}

/** Which (player, action) owns a code, or null. Keyboard: first match across players. */
export function findBinding(b, code, player = -1) {
  const kind = kindOf(code);
  if (!kind) return null;
  for (let p = 0; p < 2; p++) {
    if (player >= 0 && p !== player) continue;
    for (const a of ACTIONS) if (b.players[p][kind][a].indexOf(code) >= 0) return { player: p, action: a };
  }
  return null;
}
