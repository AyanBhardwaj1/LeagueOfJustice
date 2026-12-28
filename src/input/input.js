// League of Justice: input devices -> one 16-bit word per player per frame. Owner: input.
//
//   const input = createInput();           // once at boot; loads saved bindings itself
//   const b = input.poll();                 // right before each sim step: b[0], b[1] (same array every call)
//   const m = input.menu();                 // once per frame in menus: edges only, with key-repeat
//   input.menu(0), input.menu(1)            // per-player edges of the same frame (character select)
//
// Keyboard: KeyboardEvent.code, two players on one keyboard, held state updated by events; a tap that
// starts and ends between two polls is latched so the sim still sees it for one frame.
// Gamepads: standard mapping, left stick with radial deadzone + 8-way snap, d-pad, hot-plug, per-player.
// SOCD (contract 3): left+right = neither, up+down = up. Applied to the combined word of each player.
// Sandboxed pages: storage or gamepads may be refused; we degrade quietly and report it in devices().
// poll() and menu() allocate nothing (navigator.getGamepads() itself may, inside the browser, when a pad is connected).

import {
  UP, DOWN, LEFT, RIGHT, START, BUTTONS, DIRS, TEAM, ACTIONS, ACTION_BIT, cleanSOCD,
} from '../core/input-bits.js';
import {
  defaultBindings, normalizeBindings, assignBinding, resetPlayers, isBindable, isPadCode, isKeyCode,
  PAD_CODES, MAX_PAD_BUTTONS, MENU_OK_KEYS, MENU_BACK_KEYS, PAUSE_KEY, PRESETS,
  PAD_MENU_OK, PAD_MENU_BACK, PAD_MENU_SELECT, PAD_MENU_START,
} from './bindings.js';
import {
  stickBits, stickMenuBits, hatBits, buttonDown, padStyleOf, padNameOf, DEFAULT_DEADZONE, MENU_STICK,
} from './gamepad.js';
import { describeBinding, labelOf as labelOfCode } from './notation.js';
import { mixRumble, clearRumble, rumbleKindOf } from './rumble.js';

export const STORAGE_KEY = 'loj.input.v1';

// Menu bits: directions reuse UP/DOWN/LEFT/RIGHT; the rest sit in the low bits.
const MOK = 1, MBACK = 2, MSTART = 4, MPAUSE = 8, MANY = 16;
const MENU_DIR_BITS = [UP, DOWN, LEFT, RIGHT];
const OUT_MASK = BUTTONS | DIRS | TEAM | START;

const MAX_KEYS = 192;
const MAX_PADS = 8;
const MENU_DEDUPE_MS = 2;     // menu() calls this close together share one result (same frame)
const KEYBOARD = 'keyboard', PAD = 'pad';

function defaultNow() {
  return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
}

function isNativeTarget(t) {
  if (!t || typeof t !== 'object') return false;
  const tag = t.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (t.isContentEditable === true) return true;
  if (typeof t.closest === 'function') {
    try { return t.closest('[data-native-keys]') !== null; } catch (_) { return false; }
  }
  return false;
}

function openStorage(explicit, win) {
  const none = { state: 'none', get() { return null; }, set() { return false; } };
  let ls = explicit;
  if (explicit === null) return none;
  if (ls === undefined) {
    try { ls = win ? win.localStorage : undefined; } catch (_) { return { state: 'blocked', get() { return null; }, set() { return false; } }; }
  }
  if (!ls || typeof ls.getItem !== 'function') return none;
  const s = {
    state: 'ok',
    get(k) { try { return ls.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { ls.setItem(k, v); return true; } catch (_) { s.state = 'blocked'; return false; } },
  };
  try { ls.setItem('loj.probe', '1'); ls.removeItem('loj.probe'); } catch (_) { s.state = 'blocked'; }
  return s;
}

function makeMenuResult(withMeta) {
  const r = { up: false, down: false, left: false, right: false, ok: false, back: false, start: false, pause: false, any: false };
  r.player = -1; r.device = ''; r.padIndex = -1;
  if (withMeta) r.p = null;
  return r;
}

function fillMenuResult(r, e) {
  r.up = (e & UP) !== 0; r.down = (e & DOWN) !== 0; r.left = (e & LEFT) !== 0; r.right = (e & RIGHT) !== 0;
  r.ok = (e & MOK) !== 0; r.back = (e & MBACK) !== 0; r.start = (e & MSTART) !== 0; r.pause = (e & MPAUSE) !== 0;
  r.any = (e & MANY) !== 0;
}

/**
 * opts: {
 *   bindings      initial bindings (overrides saved ones; normalized),
 *   target        EventTarget for keyboard + gamepad events (default window),
 *   document      for visibilitychange (default document),
 *   navigator     for getGamepads / keyboard layout (default navigator),
 *   storage       a Storage-like object, or null for none (default window.localStorage),
 *   now           () => ms clock (default performance.now),
 *   deadzone, repeatDelay (ms, 360), repeatRate (ms, 85)
 * }
 */
export function createInput(opts = {}) {
  const win = opts.target !== undefined ? opts.target : (typeof window !== 'undefined' ? window : null);
  const doc = opts.document !== undefined ? opts.document : (typeof document !== 'undefined' ? document : null);
  const nav = opts.navigator !== undefined ? opts.navigator : (typeof navigator !== 'undefined' ? navigator : null);
  const now = typeof opts.now === 'function' ? opts.now : defaultNow;
  const storage = openStorage(opts.storage, win);
  let deadzone = typeof opts.deadzone === 'number' ? opts.deadzone : DEFAULT_DEADZONE;
  let repeatDelay = typeof opts.repeatDelay === 'number' ? opts.repeatDelay : 360;
  let repeatRate = typeof opts.repeatRate === 'number' ? opts.repeatRate : 85;
  // Rumble settings (cse keeps them in its settings as 'rumble' and 'rumbleStrength' and passes them in).
  let rumbleOn = opts.rumble !== false;
  let rumbleScale = typeof opts.rumbleStrength === 'number' && opts.rumbleStrength >= 0 ? (opts.rumbleStrength > 1 ? 1 : opts.rumbleStrength) : 0.8;

  // ---------- saved settings ----------
  let padPrefs = {};               // gamepad id -> player, only when the player chose it
  let bindings;
  {
    let saved = null;
    const raw = storage.get(STORAGE_KEY);
    if (raw) { try { saved = JSON.parse(raw); } catch (_) { saved = null; } }
    if (saved && saved.padPlayers && typeof saved.padPlayers === 'object') {
      for (const id in saved.padPlayers) {
        const v = saved.padPlayers[id];
        if (v === 0 || v === 1 || v === -1) padPrefs[id] = v;
      }
    }
    bindings = opts.bindings ? normalizeBindings(opts.bindings) : (saved && saved.bindings ? normalizeBindings(saved.bindings) : defaultBindings());
  }
  function save() {
    return storage.set(STORAGE_KEY, JSON.stringify({ v: 1, bindings, padPlayers: padPrefs }));
  }

  // ---------- keyboard state ----------
  const keySlot = new Map();
  const keyCodes = [];
  const keyHeld = new Uint8Array(MAX_KEYS);
  const keyFight = new Int32Array(MAX_KEYS * 2);
  const keyMenu = new Int32Array(MAX_KEYS * 2);
  const keyOwner = new Int8Array(MAX_KEYS);
  const keyPrevent = new Uint8Array(MAX_KEYS);
  let kbFight0 = 0, kbFight1 = 0, kbMenu0 = 0, kbMenu1 = 0;
  let fightLatch0 = 0, fightLatch1 = 0, menuLatch0 = 0, menuLatch1 = 0, anyLatch = 0;

  function slotFor(code) {
    let s = keySlot.get(code);
    if (s !== undefined) return s;
    if (keyCodes.length >= MAX_KEYS) return -1;
    s = keyCodes.length;
    keyCodes.push(code);
    keySlot.set(code, s);
    keyOwner[s] = -1;
    return s;
  }

  // ---------- gamepad state ----------
  const padConnected = new Uint8Array(MAX_PADS);
  const padStandard = new Uint8Array(MAX_PADS);
  const padPlayer = new Int8Array(MAX_PADS).fill(-1);
  const padPrevMask = new Int32Array(MAX_PADS);
  const padIds = new Array(MAX_PADS).fill('');
  const padStyles = new Array(MAX_PADS).fill('generic');
  const padRumble = new Array(MAX_PADS).fill('none');
  // rumble: per-player pending [strong, weak, ms], per-pad running effect, one reused params object per pad
  const rPend = new Float64Array(6);
  const rEndAt = new Float64Array(MAX_PADS), rMag = new Float64Array(MAX_PADS), rTime = new Float64Array(1);
  const rParams = [];
  for (let i = 0; i < MAX_PADS; i++) rParams.push({ startDelay: 0, duration: 0, strongMagnitude: 0, weakMagnitude: 0 });
  const padFightMap = new Int32Array(2 * MAX_PAD_BUTTONS);
  const padMenuDirMap = new Int32Array(2 * MAX_PAD_BUTTONS);
  let padCount = 0;
  let padFight0 = 0, padFight1 = 0, padMenu0 = 0, padMenu1 = 0;
  let gamepads = (nav && typeof nav.getGamepads === 'function') ? 'ok' : 'unsupported';

  // ---------- menu state ----------
  const mres = makeMenuResult(true), mp0 = makeMenuResult(false), mp1 = makeMenuResult(false);
  mp0.player = 0; mp1.player = 1;
  mres.p = [mp0, mp1];
  const repeatAt = new Float64Array(8);
  let prev0 = 0, prev1 = 0, resync = false;
  const lastMenuAt = new Float64Array(1); lastMenuAt[0] = -Infinity;   // typed slot: storing a double here does not box it
  let lastDevice = '', lastPad = -1;
  let dev0 = '', dev1 = '', devPad0 = -1, devPad1 = -1;   // per player: device of the last press

  // ---------- capture + listeners ----------
  let captureCb = null, captureKind = 'any';
  const anyListeners = [];
  let layout = null;

  const out = [0, 0];

  // ---------- bindings -> tables ----------
  function rebuild() {
    keyFight.fill(0); keyMenu.fill(0); keyOwner.fill(-1); keyPrevent.fill(0);
    padFightMap.fill(0); padMenuDirMap.fill(0);
    for (let p = 0; p < 2; p++) {
      const pb = bindings.players[p];
      for (let ai = 0; ai < ACTIONS.length; ai++) {
        const a = ACTIONS[ai], bit = ACTION_BIT[a];
        let mbit = 0;
        if (bit & DIRS) mbit = bit; else if (a === 'L') mbit = MOK; else if (a === 'M') mbit = MBACK; else if (a === 'start') mbit = MSTART | MPAUSE;
        const keys = pb.keys[a];
        for (let k = 0; k < keys.length; k++) {
          const s = slotFor(keys[k]);
          if (s < 0) continue;
          keyFight[s * 2 + p] |= bit;
          keyMenu[s * 2 + p] |= mbit;
          if (keyOwner[s] < 0) keyOwner[s] = p;
          keyPrevent[s] = 1;
        }
        const pads = pb.pad[a];
        for (let k = 0; k < pads.length; k++) {
          const j = +pads[k].slice(3);
          padFightMap[p * MAX_PAD_BUTTONS + j] |= bit;
          if (bit & DIRS) padMenuDirMap[p * MAX_PAD_BUTTONS + j] |= bit;
        }
      }
    }
    for (const c of MENU_OK_KEYS) {
      const s = slotFor(c); const o = keyOwner[s] >= 0 ? keyOwner[s] : 0;
      keyMenu[s * 2 + o] |= MOK; keyPrevent[s] = 1;
    }
    for (const c of MENU_BACK_KEYS) {
      const s = slotFor(c); const o = keyOwner[s] >= 0 ? keyOwner[s] : 0;
      keyMenu[s * 2 + o] |= MBACK; if (c !== 'Escape') keyPrevent[s] = 1;
    }
    { const s = slotFor(PAUSE_KEY); keyMenu[s * 2] |= MPAUSE; keyFight[s * 2] |= START; }
    recomputeKeys();
  }

  function recomputeKeys() {
    let f0 = 0, f1 = 0, m0 = 0, m1 = 0;
    const n = keyCodes.length;
    for (let s = 0; s < n; s++) {
      if (keyHeld[s] === 0) continue;
      f0 |= keyFight[s * 2]; f1 |= keyFight[s * 2 + 1];
      m0 |= keyMenu[s * 2]; m1 |= keyMenu[s * 2 + 1];
    }
    kbFight0 = f0; kbFight1 = f1; kbMenu0 = m0; kbMenu1 = m1;
  }

  function clearKeys() {
    keyHeld.fill(0);
    fightLatch0 = fightLatch1 = 0;
    menuLatch0 = menuLatch1 = 0;
    recomputeKeys();
  }

  function fireAny(code, player, device, padIndex) {
    for (let i = 0; i < anyListeners.length; i++) {
      try { anyListeners[i](code, player, device, padIndex); } catch (err) {
        if (typeof console !== 'undefined') console.error('input: onAnyKey listener failed', err);
      }
    }
  }

  // ---------- keyboard events ----------
  function onKeyDown(e) {
    const code = e.code;
    if (typeof code !== 'string' || code === '' || e.isComposing) return;
    if (isNativeTarget(e.target) && code !== PAUSE_KEY) return;
    if (captureCb) { captureKey(e, code); return; }
    // macOS: while Cmd is held, keyup for other keys never arrives. Do not hold them, let shortcuts through.
    if (e.metaKey && code !== 'MetaLeft' && code !== 'MetaRight') return;
    const s = slotFor(code);
    if (s < 0) return;
    if (keyPrevent[s] && !e.ctrlKey && typeof e.preventDefault === 'function') e.preventDefault();
    if (keyHeld[s] === 0) {
      keyHeld[s] = 1;
      const o = keyOwner[s];
      fightLatch0 |= keyFight[s * 2]; fightLatch1 |= keyFight[s * 2 + 1];
      menuLatch0 |= keyMenu[s * 2] | (o <= 0 || keyMenu[s * 2] ? MANY : 0);   // unowned keys count as player 1's 'any'
      menuLatch1 |= keyMenu[s * 2 + 1] | (o === 1 || keyMenu[s * 2 + 1] ? MANY : 0);
      anyLatch = MANY;
      lastDevice = KEYBOARD;
      if (o === 1) { dev1 = KEYBOARD; devPad1 = -1; } else { dev0 = KEYBOARD; devPad0 = -1; }
      recomputeKeys();
    }
    if (!e.repeat) fireAny(code, keyOwner[s], KEYBOARD, -1);
  }

  function onKeyUp(e) {
    const code = e.code;
    if (typeof code !== 'string' || code === '') return;
    if (code === 'MetaLeft' || code === 'MetaRight') { clearKeys(); return; }
    const s = keySlot.get(code);
    if (s === undefined || keyHeld[s] === 0) return;
    keyHeld[s] = 0;
    recomputeKeys();
  }

  function onBlur() { clearKeys(); stopRumble(); }
  function onVisibility() { if (doc && doc.hidden) { clearKeys(); stopRumble(); } }

  // ---------- capture (remap screen) ----------
  function captureKey(e, code) {
    if (!e.ctrlKey && !e.metaKey && typeof e.preventDefault === 'function') e.preventDefault();
    if (e.repeat) return;
    if (code === PAUSE_KEY) { finishCapture(null, KEYBOARD, -1); return; }
    if (captureKind === 'pad' || !isKeyCode(code) || !isBindable(code)) return;
    finishCapture(code, KEYBOARD, -1);
  }

  function capturePad(edge, padIndex) {
    if (captureKind === 'keys') return;
    const j = 31 - Math.clz32(edge & -edge);
    finishCapture(PAD_CODES[j], PAD, padIndex);
  }

  function finishCapture(code, device, padIndex) {
    const cb = captureCb;
    captureCb = null;
    resync = true;
    menuLatch0 = menuLatch1 = 0; anyLatch = 0;
    if (cb) cb(code, device, padIndex);
  }

  // ---------- gamepads ----------
  function autoPlayer(id) {
    if (Object.prototype.hasOwnProperty.call(padPrefs, id)) return padPrefs[id];
    let on0 = false, on1 = false;
    for (let i = 0; i < MAX_PADS; i++) {
      if (!padConnected[i]) continue;
      if (padPlayer[i] === 0) on0 = true; else if (padPlayer[i] === 1) on1 = true;
    }
    if (!on0) return 0;
    if (!on1) return 1;
    return 0;
  }

  function registerPad(gp) {
    if (!gp) return;
    const i = gp.index;
    if (!(i >= 0 && i < MAX_PADS)) return;
    const id = String(gp.id || '');
    if (padConnected[i] && padIds[i] === id) return;
    if (!padConnected[i]) padCount++;
    padConnected[i] = 1;
    padIds[i] = id;
    padStyles[i] = padStyleOf(id);
    padRumble[i] = rumbleKindOf(gp);
    rEndAt[i] = 0; rMag[i] = 0;
    padStandard[i] = gp.mapping === 'standard' ? 1 : 0;
    padPrevMask[i] = 0;
    padPlayer[i] = -1;
    padPlayer[i] = autoPlayer(id);
  }

  function dropPad(i) {
    if (!(i >= 0 && i < MAX_PADS) || !padConnected[i]) return;
    padConnected[i] = 0;
    padPrevMask[i] = 0;
    padPlayer[i] = -1;
    padCount--;
  }

  function getPadList() {
    if (gamepads !== 'ok') return null;
    try { return nav.getGamepads(); } catch (_) { gamepads = 'blocked'; return null; }
  }

  function scanPads() {
    const list = getPadList();
    if (!list) return;
    const n = list.length < MAX_PADS ? list.length : MAX_PADS;
    for (let k = 0; k < n; k++) {
      const gp = list[k];
      if (gp && gp.connected !== false) registerPad(gp);
    }
  }

  function readPads() {
    padFight0 = padFight1 = padMenu0 = padMenu1 = 0;
    if (padCount === 0) return;
    const list = getPadList();
    if (!list) return;
    const n = list.length < MAX_PADS ? list.length : MAX_PADS;
    for (let k = 0; k < n; k++) {
      const gp = list[k];
      if (!gp || gp.connected === false) continue;
      const i = gp.index;
      if (!(i >= 0 && i < MAX_PADS)) continue;
      if (!padConnected[i]) registerPad(gp);
      const std = padStandard[i] === 1;
      const btns = gp.buttons;
      const nb = btns ? (btns.length < MAX_PAD_BUTTONS ? btns.length : MAX_PAD_BUTTONS) : 0;
      let mask = 0;
      for (let j = 0; j < nb; j++) if (buttonDown(btns[j], j, std)) mask |= 1 << j;
      const axes = gp.axes;
      let stick = 0, mstick = 0;
      if (axes && axes.length >= 2) {
        stick = stickBits(axes[0], axes[1], deadzone);
        mstick = stickMenuBits(axes[0], axes[1], MENU_STICK);
      }
      if (!std && axes && axes.length >= 10) { const h = hatBits(axes[9]); stick |= h; mstick |= h; }
      const edge = mask & ~padPrevMask[i];
      padPrevMask[i] = mask;
      const p = padPlayer[i];
      if (edge !== 0) {
        lastDevice = PAD; lastPad = i;
        if (p === 1) { dev1 = PAD; devPad1 = i; } else { dev0 = PAD; devPad0 = i; }
        if (captureCb) { capturePad(edge, i); continue; }
        anyLatch = MANY;
        if (p === 1) menuLatch1 |= MANY; else menuLatch0 |= MANY;   // a pad set to nobody still wakes player 1's 'any' (title screen)
        if (anyListeners.length) {
          let e2 = edge, j = 0;
          while (e2 !== 0) { if (e2 & 1) fireAny(PAD_CODES[j], p, PAD, i); e2 >>>= 1; j++; }
        }
      }
      if (p < 0) continue;
      let fb = 0, md = 0, m2 = mask, j = 0;
      const base = p * MAX_PAD_BUTTONS;
      while (m2 !== 0) {
        if (m2 & 1) { fb |= padFightMap[base + j]; md |= padMenuDirMap[base + j]; }
        m2 >>>= 1; j++;
      }
      let mb = md | mstick;
      if (mask & (1 << PAD_MENU_OK)) mb |= MOK;
      if (mask & ((1 << PAD_MENU_BACK) | (1 << PAD_MENU_SELECT))) mb |= MBACK;
      if (mask & (1 << PAD_MENU_START)) mb |= MSTART | MPAUSE;
      if (p === 0) { padFight0 |= fb | stick; padMenu0 |= mb; } else { padFight1 |= fb | stick; padMenu1 |= mb; }
    }
  }

  function onPadConnected(e) {
    if (gamepads === 'unsupported') return;
    if (e && e.gamepad) registerPad(e.gamepad);
    if (gamepads === 'ok') scanPads();
  }
  function onPadDisconnected(e) {
    if (e && e.gamepad) dropPad(e.gamepad.index);
  }

  // ---------- public: poll ----------
  function poll() {
    readPads();
    const a = kbFight0 | fightLatch0 | padFight0;
    const b = kbFight1 | fightLatch1 | padFight1;
    fightLatch0 = 0; fightLatch1 = 0;
    out[0] = cleanSOCD(a) & OUT_MASK;
    out[1] = cleanSOCD(b) & OUT_MASK;
    return out;
  }

  /** Held bits right now without consuming taps (remap screen "try your keys"). */
  function peek(p) {
    return cleanSOCD(p === 1 ? (kbFight1 | padFight1) : (kbFight0 | padFight0)) & OUT_MASK;
  }

  // ---------- public: menu ----------
  function edgesFor(p, cur, lat, t) {
    const prev = p === 0 ? prev0 : prev1;
    let e = (cur & ~prev) | lat;
    for (let d = 0; d < 4; d++) {
      const bit = MENU_DIR_BITS[d], idx = p * 4 + d;
      if ((cur & bit) === 0) continue;
      if (e & bit) repeatAt[idx] = t + repeatDelay;
      else if (t >= repeatAt[idx]) { e |= bit; repeatAt[idx] = t + repeatRate; }
    }
    if (p === 0) prev0 = cur; else prev1 = cur;
    return e;
  }

  function computeMenu(t) {
    readPads();
    const c0 = kbMenu0 | padMenu0, c1 = kbMenu1 | padMenu1;
    const l0 = menuLatch0, l1 = menuLatch1, la = anyLatch;
    menuLatch0 = 0; menuLatch1 = 0; anyLatch = 0;
    if (captureCb || resync) {
      resync = false;
      prev0 = c0; prev1 = c1;
      for (let i = 0; i < 8; i++) repeatAt[i] = t + repeatDelay;
      fillMenuResult(mp0, 0); fillMenuResult(mp1, 0); fillMenuResult(mres, 0);
      mres.player = -1;
      return;
    }
    const e0 = edgesFor(0, c0, l0, t), e1 = edgesFor(1, c1, l1, t);
    fillMenuResult(mp0, e0);
    fillMenuResult(mp1, e1);
    fillMenuResult(mres, e0 | e1 | la);
    mres.player = (e0 & ~MANY) !== 0 ? 0 : ((e1 & ~MANY) !== 0 ? 1 : (e0 ? 0 : (e1 ? 1 : -1)));
    mres.device = lastDevice;
    mres.padIndex = lastDevice === PAD ? lastPad : -1;
    mp0.device = dev0; mp0.padIndex = devPad0;
    mp1.device = dev1; mp1.padIndex = devPad1;
  }

  function menu(p) {
    const t = now();
    if (!(t >= lastMenuAt[0] && t - lastMenuAt[0] < MENU_DEDUPE_MS)) { computeMenu(t); lastMenuAt[0] = t; }
    return p === 0 ? mp0 : (p === 1 ? mp1 : mres);
  }

  // ---------- public: bindings ----------
  function setBinding(player, action, code) {
    const res = assignBinding(bindings, player, action, code);
    if (res.ok) { rebuild(); save(); }
    return res;
  }

  function setBindings(b) {
    bindings = normalizeBindings(b);
    rebuild(); save();
    return bindings;
  }

  function resetBindings(player = -1) {
    resetPlayers(bindings, player === 0 || player === 1 ? player : -1);
    rebuild(); save();
    return bindings;
  }

  function applyPreset(name) {
    if (!PRESETS[name]) return false;
    const keep = bindings.players.map((pl) => pl.pad);
    bindings = defaultBindings(name);
    bindings.players[0].pad = keep[0]; bindings.players[1].pad = keep[1];
    rebuild(); save();
    return true;
  }

  function capture(cb, copts) {
    if (typeof cb !== 'function') return () => {};
    captureCb = cb;
    captureKind = copts && (copts.kind === 'keys' || copts.kind === 'pad') ? copts.kind : 'any';
    return function cancel() {
      if (captureCb === cb) { captureCb = null; resync = true; }
    };
  }

  function captureBinding(player, action, done, copts) {
    return capture((code) => {
      if (code == null) { if (done) done(null); return; }
      const res = setBinding(player, action, code);
      if (done) done(res);
    }, copts);
  }

  function capturing() { return captureCb !== null; }

  // ---------- public: devices ----------
  function assignPad(index, player) {
    if (!(index >= 0 && index < MAX_PADS) || !(player === 0 || player === 1 || player === -1)) return false;
    if (!padConnected[index]) return false;
    padPlayer[index] = player;
    if (padIds[index]) padPrefs[padIds[index]] = player;
    save();
    return true;
  }

  function devices() {
    if (gamepads === 'ok') scanPads();
    const pads = [];
    for (let i = 0; i < MAX_PADS; i++) {
      if (!padConnected[i]) continue;
      pads.push({ index: i, id: padIds[i], name: padNameOf(padIds[i]), player: padPlayer[i], style: padStyles[i], standard: padStandard[i] === 1, rumble: padRumble[i], connected: true });
    }
    let message = '';
    if (gamepads === 'blocked') message = 'Controllers are blocked on this page. The keyboard still works.';
    else if (gamepads === 'unsupported') message = 'This browser does not support controllers. The keyboard still works.';
    if (storage.state !== 'ok') message += (message ? ' ' : '') + "Key changes can't be saved on this page, so they last until you close it.";
    return {
      keyboard: true, storage: storage.state, gamepads, pads, message,
      rumble: { on: rumbleOn, strength: rumbleScale },
      preset: bindings.preset, layout: layout ? 'local' : 'standard', lastDevice,
    };
  }

  function styleForPlayer(player) {
    for (let i = 0; i < MAX_PADS; i++) if (padConnected[i] && padPlayer[i] === player) return padStyles[i];
    for (let i = 0; i < MAX_PADS; i++) if (padConnected[i]) return padStyles[i];
    return 'generic';
  }

  function labelOf(code, player = 0) {
    return labelOfCode(code, isPadCode(code) ? styleForPlayer(player) : 'generic', layout);
  }
  function describe(code) { return describeBinding(code, { layout }); }

  function onAnyKey(cb) {
    if (typeof cb !== 'function') return () => {};
    anyListeners.push(cb);
    return function off() { const i = anyListeners.indexOf(cb); if (i >= 0) anyListeners.splice(i, 1); };
  }

  function setOptions(o) {
    if (!o) return;
    if (typeof o.deadzone === 'number' && o.deadzone >= 0 && o.deadzone < 1) deadzone = o.deadzone;
    if (typeof o.repeatDelay === 'number' && o.repeatDelay > 0) repeatDelay = o.repeatDelay;
    if (typeof o.repeatRate === 'number' && o.repeatRate > 0) repeatRate = o.repeatRate;
    if (typeof o.rumble === 'boolean') { rumbleOn = o.rumble; if (!rumbleOn) stopRumble(); }
    if (typeof o.rumbleStrength === 'number' && o.rumbleStrength >= 0) {
      rumbleScale = o.rumbleStrength > 1 ? 1 : o.rumbleStrength;
      if (rumbleScale === 0) stopRumble();
    }
  }

  // ---------- rumble (fight feedback from sim events) ----------
  function swallow() { /* playEffect may reject (hidden page, preempted, refused): never an error for the game */ }

  function findGamepad(list, i) {
    if (i < list.length) { const g = list[i]; if (g && g.index === i) return g; }
    for (let k = 0; k < list.length; k++) { const g = list[k]; if (g && g.index === i) return g; }
    return null;
  }

  function playOn(gp, i, strong, weak, ms) {
    try {
      const va = gp.vibrationActuator;
      if (va && typeof va.playEffect === 'function') {
        const P = rParams[i];
        P.duration = ms | 0; P.strongMagnitude = strong; P.weakMagnitude = weak;
        const pr = va.playEffect('dual-rumble', P);
        if (pr && typeof pr.then === 'function') pr.then(undefined, swallow);
        return true;
      }
      const ha = gp.hapticActuators;
      if (ha && ha.length && ha[0] && typeof ha[0].pulse === 'function') {
        const pr = ha[0].pulse(strong > weak ? strong : weak, ms | 0);
        if (pr && typeof pr.then === 'function') pr.then(undefined, swallow);
        return true;
      }
    } catch (_) { padRumble[i] = 'none'; }
    return false;
  }

  /**
   * Feed one event ring ({ count, data }, contract 6). Call once per frame with the frame's events
   * (or after each step). Each pad rumbles for the strongest event of its player in this batch; a weaker one
   * does not cut a stronger one short. Returns the number of pads started. No allocation unless a pad starts.
   */
  function rumble(ring) {
    if (!rumbleOn || !(rumbleScale > 0) || padCount === 0 || gamepads !== 'ok') return 0;
    if (mixRumble(ring, rPend, rumbleScale) === 0) return 0;
    rTime[0] = now();
    let list = null, played = 0;
    for (let i = 0; i < MAX_PADS; i++) {
      if (!padConnected[i] || padRumble[i] === 'none') continue;
      const p = padPlayer[i];
      if (p !== 0 && p !== 1) continue;
      const st = rPend[p * 3], wk = rPend[p * 3 + 1], ms = rPend[p * 3 + 2];
      if (!(ms > 0) || (st <= 0 && wk <= 0)) continue;
      const mag = st > wk ? st : wk;
      if (rTime[0] < rEndAt[i] && mag < rMag[i] * 0.8) continue;   // a stronger effect is still running
      if (list === null) { list = getPadList(); if (!list) break; }
      const gp = findGamepad(list, i);
      if (!gp) continue;
      if (playOn(gp, i, st, wk, ms)) { rEndAt[i] = rTime[0] + ms; rMag[i] = mag; played++; }
    }
    clearRumble(rPend);
    return played;
  }

  /** Stop every pad's motors now (pause, menus, round end, page hidden). */
  function stopRumble() {
    clearRumble(rPend);
    if (padCount === 0 || gamepads !== 'ok') return;
    rTime[0] = now();
    let any = false;
    for (let i = 0; i < MAX_PADS; i++) {
      if (padConnected[i] && rEndAt[i] > rTime[0]) any = true;
      else { rEndAt[i] = 0; rMag[i] = 0; }   // already finished on its own: nothing to stop
    }
    if (!any) return;   // cheap to call every frame: only touches the pads while a rumble is running
    const list = getPadList();
    for (let i = 0; i < MAX_PADS; i++) {
      if (!padConnected[i] || !(rEndAt[i] > 0)) continue;
      rEndAt[i] = 0; rMag[i] = 0;
      const gp = list ? findGamepad(list, i) : null;
      if (!gp) continue;
      try {
        const va = gp.vibrationActuator;
        if (va && typeof va.reset === 'function') { const pr = va.reset(); if (pr && typeof pr.then === 'function') pr.then(undefined, swallow); }
      } catch (_) { /* ignore */ }
    }
  }

  // ---------- wire up ----------
  const listen = [];
  function on(t, type, fn, o) {
    if (!t || typeof t.addEventListener !== 'function') return;
    t.addEventListener(type, fn, o);
    listen.push([t, type, fn, o]);
  }
  on(win, 'keydown', onKeyDown, true);
  on(win, 'keyup', onKeyUp, true);
  on(win, 'blur', onBlur, false);
  on(win, 'pagehide', onBlur, false);
  on(doc, 'visibilitychange', onVisibility, false);
  if (gamepads !== 'unsupported') {
    on(win, 'gamepadconnected', onPadConnected, false);
    on(win, 'gamepaddisconnected', onPadDisconnected, false);
    scanPads();   // also detects a sandboxed page that refuses gamepads
  }
  try {
    if (nav && nav.keyboard && typeof nav.keyboard.getLayoutMap === 'function') {
      const pr = nav.keyboard.getLayoutMap();
      if (pr && typeof pr.then === 'function') pr.then((m) => { layout = m; }, () => {});
    }
  } catch (_) { /* layout names are a nicety */ }

  function destroy() {
    for (const [t, type, fn, o] of listen) { try { t.removeEventListener(type, fn, o); } catch (_) { /* ignore */ } }
    listen.length = 0;
    anyListeners.length = 0;
    captureCb = null;
    clearKeys();
    stopRumble();
  }

  rebuild();

  return {
    poll, peek, menu, devices, setBinding, setBindings, resetBindings, applyPreset,
    capture, captureBinding, capturing, assignPad, labelOf, describe, onAnyKey, setOptions, destroy,
    rumble, stopRumble,
    save,
    get bindings() { return bindings; },
  };
}

