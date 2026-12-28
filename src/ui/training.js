// League of Justice UI: the training overlay (frame data, input display, dummy and recorder state).
//
//   const t = createTrainingOverlay(parent, { ctx });
//   t.update(view, info)   // every frame in training. Allocates nothing, writes only on change.
//   info (preallocated by main): { recording, playing, recLen, recPos, slot, dummy, cpuLevel,
//          options: { dummyGuard, infiniteHealth, infiniteMeter, counterHitAll, showBoxes } }
//
// The settings themselves are changed from the pause menu (screens/pause.js); this panel shows them.
// Owner: ui.

import { h, txt } from './dom.js';
import { buildTables, numStr, signedStr, groupedStr } from './tables.js';
import { dirOf, L, M, H, T, X, G, I } from '../core/input-bits.js';
import { readSetting } from './prefs.js';

const NONE = 32767;          // sim: unknown frame data (src/sim/layout.js NONE)
const ROWS = 16;
const BTN = [L, M, H, T, X, G, I];
const BTN_NAME = ['L', 'M', 'H', 'T', 'X', 'G', 'I'];
const BTN_MASK = L | M | H | T | X | G | I;

// Row classes for every direction x button set, built once: 'ir d6 bL bM'
const ROW_CLS = [];
function buildRowCls() {
  if (ROW_CLS.length) return;
  for (let d = 0; d <= 9; d++) {
    for (let m = 0; m < 128; m++) {
      let c = 'ir d' + d;
      for (let k = 0; k < 7; k++) if (m & (1 << k)) c += ' b' + BTN_NAME[k];
      ROW_CLS.push(c);
    }
  }
}
// compact button index 0..127 from input bits (bits are L..I = 1<<0 .. 1<<6 already)
function btnIndex(bits) { return bits & BTN_MASK; }
// numpad digit seen from the other side; used instead of dirOf(bits, -1), whose -xOf() makes -0
// (a boxed double) on neutral or vertical input
const MIRROR = [0, 3, 2, 1, 6, 5, 4, 9, 8, 7];

export const DUMMY_LABEL = { stand: 'Stands', crouch: 'Crouches', jump: 'Jumps', cpu: 'Computer', record: 'Recording', playback: 'Playback' };
export const GUARD_LABEL = { none: 'Never guards', all: 'Guards everything', 'after-first': 'Guards after the first hit', random: 'Guards at random' };

export function createTrainingOverlay(parent, o = {}) {
  buildTables();
  buildRowCls();
  const ctx = o.ctx || {};

  // ---- frame data card (top right, under the P2 bar)
  const moveName = txt('—'), moveId = txt(''), startup = txt('—'), adv = txt('—'), dmg = txt('0');
  const advEl = h('b.fd-adv', adv);
  const card = h('div.fd-card',
    h('div.fd-title', 'Frame data'),
    h('div.fd-move', h('span.fd-move-name', moveName), h('span.fd-move-id', moveId)),
    h('div.fd-grid',
      h('div.fd-cell', h('span.fd-k', 'Startup'), h('b.fd-v', startup), h('span.fd-u', 'frames')),
      h('div.fd-cell', h('span.fd-k', 'Advantage'), advEl, h('span.fd-u', 'frames')),
      h('div.fd-cell', h('span.fd-k', 'Combo damage'), h('b.fd-v', dmg))));

  // ---- status strip (dummy + recorder)
  const dummyText = txt(''), guardText = txt(''), recText = txt(''), recNum = txt(''), recOf = txt(''), recMax = txt('');
  const hintText = txt('Pause for training settings');
  const recEl = h('div.tr-rec', h('i.rec-dot'), h('span', recText), h('span.rec-num', recNum), h('span.rec-of', recOf), h('span.rec-num', recMax));
  const FLAG_KEYS = ['infiniteHealth', 'infiniteMeter', 'counterHitAll', 'showBoxes'];
  const flags = {
    infiniteHealth: h('span.tr-flag', 'Infinite health'),
    infiniteMeter: h('span.tr-flag', 'Infinite meter'),
    counterHitAll: h('span.tr-flag', 'Every hit counters'),
    showBoxes: h('span.tr-flag', 'Boxes shown'),
  };
  const status = h('div.tr-status',
    h('div.tr-dummy', h('span.tr-k', 'Dummy'), h('span.tr-v', dummyText), h('span.tr-sep', '·'), h('span.tr-v', guardText)),
    h('div.tr-flags', flags.infiniteHealth, flags.infiniteMeter, flags.counterHitAll, flags.showBoxes),
    recEl,
    h('div.tr-hint', hintText));

  // ---- input display (left), newest on top
  const list = h('div.ir-list');
  const rows = [];
  for (let k = 0; k < ROWS; k++) {
    const digit = txt(''), frames = txt('');
    const row = h('div.ir.d0',
      h('span.ir-arrow', h('i')),
      h('span.ir-digit', digit),
      h('span.ir-btns', ...BTN_NAME.map((b) => h('i.chip.c' + b, b))),
      h('span.ir-frames', frames));
    rows.push({ row, digit, frames, held: 0 });
    list.appendChild(row);
  }
  const inputs = h('div.ir-panel', h('div.ir-title', 'Inputs'), list);

  const el = h('div.training', inputs, card, status);
  parent.appendChild(el);

  const st = {
    visible: false, showInputs: null, showData: null,
    moveKey: '', startup: -1, adv: -99999, dmg: -1,
    dummy: '', guard: '', rec: -1, recPos: -1, recLen: -1,
    lastDir: -1, lastBtn: -1, head: 0, count: 0, frame: -1,
    flag: { infiniteHealth: null, infiniteMeter: null, counterHitAll: null, showBoxes: null },
    advSign: 0, lastCombo: 0, keys: '',
  };

  function setVisible(v) {
    if (v === st.visible) return;
    st.visible = v;
    el.classList.toggle('show', v);
  }

  function pushRow(d, b) {
    // move the bottom row to the top (no new nodes)
    const r = rows[ROWS - 1];
    for (let k = ROWS - 1; k > 0; k--) rows[k] = rows[k - 1];
    rows[0] = r;
    list.insertBefore(r.row, list.firstChild);
    r.row.className = ROW_CLS[d * 128 + b];
    r.digit.nodeValue = numStr(d);
    r.held = 1;
    r.frames.nodeValue = numStr(1);
    if (st.count < ROWS) st.count++;
  }

  function update(view, info) {
    if (!view) return;
    const showInputs = !!readSetting(ctx, 'inputDisplay', true);
    const showData = !!readSetting(ctx, 'frameData', true);
    if (showInputs !== st.showInputs) { st.showInputs = showInputs; inputs.classList.toggle('off', !showInputs); }
    if (showData !== st.showData) { st.showData = showData; card.classList.toggle('off', !showData); }

    const p = view.p[0];
    const dt = st.frame < 0 ? 1 : view.frame - st.frame;
    const newFrame = dt !== 0;
    st.frame = view.frame;

    // input display: a new row whenever direction or buttons change
    if (newFrame) {
      const bits = p.inputs | 0;
      const d0 = dirOf(bits, 1);
      const d = p.facing < 0 ? MIRROR[d0] : d0;
      const b = btnIndex(bits);
      if (d !== st.lastDir || b !== st.lastBtn) {
        st.lastDir = d; st.lastBtn = b;
        pushRow(d, b);
      } else if (st.count > 0) {
        const r = rows[0];
        if (r.held < 999) { r.held += dt > 0 && dt < 8 ? dt : 1; r.frames.nodeValue = numStr(r.held > 999 ? 999 : r.held); }
      }
    }

    // frame data of P1's last move
    const mv = p.lastMove || p.move;
    if (mv && mv !== st.moveKey && (p.lastStartup | 0) !== NONE) {
      st.moveKey = mv;
      moveName.nodeValue = p.lastMoveName || p.moveName || mv;
      moveId.nodeValue = mv;
    }
    const su = p.lastStartup | 0;
    if (su !== st.startup) { st.startup = su; startup.nodeValue = su === NONE || su <= 0 ? '—' : numStr(su); }
    const a = p.lastAdvantage | 0;
    if (a !== st.adv) {
      st.adv = a;
      adv.nodeValue = a === NONE ? '—' : signedStr(a);
      const sign = a === NONE ? 0 : a > 0 ? 1 : a < 0 ? -1 : 2;
      if (sign !== st.advSign) {
        st.advSign = sign;
        advEl.className = sign === 1 ? 'fd-adv plus' : sign === -1 ? 'fd-adv minus' : sign === 2 ? 'fd-adv even' : 'fd-adv';
      }
    }
    const combo = p.combo | 0;
    if (combo > 0 && (p.comboDamage | 0) !== st.dmg) { st.dmg = p.comboDamage | 0; dmg.nodeValue = groupedStr(st.dmg); }

    if (!info) return;
    if (info.keys && info.keys !== st.keys) { st.keys = info.keys; hintText.nodeValue = info.keys; }
    // dummy and recorder
    const dm = info.dummy || 'stand';
    if (dm !== st.dummy) { st.dummy = dm; dummyText.nodeValue = DUMMY_LABEL[dm] || dm; }
    const opt = info.options;
    if (opt) {
      const g = opt.dummyGuard || 'none';
      if (g !== st.guard) { st.guard = g; guardText.nodeValue = GUARD_LABEL[g] || g; }
      for (let i = 0; i < FLAG_KEYS.length; i++) {
        const k = FLAG_KEYS[i];
        const v = !!opt[k];
        if (v !== st.flag[k]) { st.flag[k] = v; flags[k].classList.toggle('on', v); }
      }
    }
    const rec = info.recording ? 1 : info.playing ? 2 : 0;
    if (rec !== st.rec) {
      st.rec = rec;
      recEl.className = rec === 1 ? 'tr-rec on recording' : rec === 2 ? 'tr-rec on playing' : 'tr-rec';
      recText.nodeValue = rec === 1 ? 'Recording ' : rec === 2 ? 'Playing back ' : '';
      recOf.nodeValue = rec ? ' / ' : '';
      st.recPos = -1; st.recLen = -1;
    }
    if (rec) {
      const pos = info.recPos | 0, len = info.recLen | 0;
      if (pos !== st.recPos) { st.recPos = pos; recNum.nodeValue = numStr(pos); }
      if (len !== st.recLen) { st.recLen = len; recMax.nodeValue = numStr(len); }
    }
  }

  return { el, update, setVisible };
}
