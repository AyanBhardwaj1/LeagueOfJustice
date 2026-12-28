// League of Justice UI: settings. Sound, video (frame counter, quality, Copy speed report),
// controls (remap through the input module) and accessibility.
// Owner: ui.

import { h } from '../dom.js';
import { createMenu } from '../menu.js';
import { PALETTES } from '../prefs.js';
import { hint } from './mainmenu.js';
import { ACTIONS, ACTION_LABEL } from '../../core/input-bits.js';

const TABS = [['sound', 'Sound'], ['video', 'Video'], ['controls', 'Controls'], ['access', 'Accessibility']];
const QUALITY = [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];

export function createSettings(ui) {
  const ctx = ui.ctx;
  const tabList = createMenu(TABS.map(([k, label]) => ({ label, key: k, onPick: () => enterPanel() })), {
    cls: 'st-tabs', sound: ui.sound, moveSound: 'tab',
    onFocus: (it) => openTab(it.key),
    onRight: () => enterPanel(),
    onBack: () => leaveSettings(),
  });
  const panel = h('div.st-panel');
  const panelTitle = h('h3.st-ptitle');
  const panelNote = h('p.st-pnote');
  const extra = h('div.st-extra');
  const el = h('section', h('header.st-head', h('h2', 'Settings')),
    h('div.st-body', tabList.el, h('div.st-right', panelTitle, panelNote, panel, extra)),
    h('div.hints', hint('move', 'Move and change'), hint('ok', 'Choose'), hint('back', 'Back')));

  let tab = 'sound', menu = null, inPanel = false, capturing = null, remapPlayer = 0, remapDevice = 'keys';

  const vol = (k, label, desc) => ({ kind: 'slider', label, desc, min: 0, max: 100, step: 5, get: () => ui.setting('volume.' + k, 0.8), set: (v) => ui.set('volume.' + k, v / 100), format: (v) => v + '%' });

  function items(t) {
    if (t === 'sound') return [vol('master', 'Master'), vol('music', 'Music'), vol('sfx', 'Effects'), vol('voice', 'Voices and announcer')];
    if (t === 'video') return [
      { kind: 'toggle', label: 'Frame counter', desc: 'Frames per second in the corner', get: () => !!ui.setting('frameCounter', false), set: (v) => ui.set('frameCounter', v) },
      { kind: 'choice', label: 'Quality', options: QUALITY, get: () => ui.setting('quality', 'auto'), set: (v) => ui.set('quality', v) },
      { label: 'Speed test', hint: 'A fixed 60-second computer fight', cls: 'st-bench-btn', onPick: () => speedTest() },
      { label: 'Copy speed report', hint: 'For sending to the studio', cls: 'st-report-btn', onPick: () => copyReport() },
    ];
    if (t === 'access') return [
      { kind: 'choice', label: 'Colours', options: PALETTES, get: () => { const v = ui.setting('colorBlind', 'off'); return v === true ? 'redgreen' : v || 'off'; }, set: (v) => ui.set('colorBlind', v) },
      { kind: 'toggle', label: 'Less flashing', desc: 'Softer hit sparks and screen flashes', get: () => !!ui.setting('reduceFlash', false), set: (v) => ui.set('reduceFlash', v) },
      { kind: 'toggle', label: 'Less camera shake', get: () => !!ui.setting('reduceShake', false), set: (v) => ui.set('reduceShake', v) },
      { kind: 'toggle', label: 'Subtitles', desc: 'Announcer and fighter lines as text', get: () => !!ui.setting('subtitles', true), set: (v) => ui.set('subtitles', v) },
      { kind: 'toggle', label: 'Larger text', get: () => !!ui.setting('largeText', false), set: (v) => ui.set('largeText', v) },
    ];
    if (t === 'controls') return controlItems();
    return [];
  }

  // ---------- controls
  function inp() { return ctx.input || null; }
  function codesOf(p, action) {
    const b = inp() && inp().bindings && inp().bindings.players && inp().bindings.players[p];
    if (!b) return [];
    const list = (remapDevice === 'pad' ? b.pad : b.keys) || {};
    return list[action] || [];
  }
  function label(code, p) {
    const i = inp();
    if (i && i.labelOf) return i.labelOf(code, p);
    return String(code).replace(/^Key/, '').replace(/^Digit/, '');
  }
  // controllers: which pad plays for whom. Each connected pad gets a row; its own left and right
  // (or the arrows) move it between Player 1, Player 2 and not used. Pressing a button on a pad
  // lights its row, so two identical pads can be told apart.
  function padList() {
    const i = inp();
    if (!i || !i.devices) return [];
    try { return (i.devices().pads || []).filter((p) => p.connected); } catch (e) { return []; }
  }
  function padSig() { return padList().map((p) => p.index + ':' + p.player).join(','); }
  function padItems() {
    const i = inp();
    const pads = padList();
    const out = [{ kind: 'header', label: 'Controllers' }];
    if (!pads.length) {
      out.push({ label: 'No controller found', hint: 'Plug one in and press a button', cls: 'st-nopad', valueText: () => '', onPick: () => ui.toast('Press any button on the controller so the browser shows it to the game.') });
      return out;
    }
    for (const p of pads) {
      out.push({
        kind: 'choice', label: (p.name || 'Controller') + ' (' + (p.index + 1) + ')', cls: 'st-pad', pad: p.index,
        options: [[0, 'Player 1'], [1, 'Player 2'], [-1, 'Not used']],
        get: () => { const q = padList().find((x) => x.index === p.index); return q ? q.player : -1; },
        set: (v) => {
          if (i.assignPad && i.assignPad(p.index, v)) ui.toast((p.name || 'Controller ' + (p.index + 1)) + (v < 0 ? ' is not used now.' : ' plays for player ' + (v + 1) + '.'));
          padSeen = padSig();
          panelNote.textContent = devicesNote();
        },
      });
    }
    // rumble (input module, keys rumble and rumbleStrength): greyed when no controller can rumble
    const rum = i.devices ? (i.devices() || {}) : {};
    const canRumble = pads.some((p) => p.rumble && p.rumble !== 'none');
    const rumDesc = !pads.length ? 'No controller connected' : canRumble ? 'Hits and supers shake the controller' : 'These controllers can\u2019t rumble';
    out.push({ kind: 'toggle', label: 'Controller rumble', desc: rumDesc, cls: canRumble ? 'st-rumble' : 'st-rumble st-off', get: () => !!ui.setting('rumble', rum.rumble ? rum.rumble.on : true), set: (v) => { ui.set('rumble', v); if (v) testRumble(); } });
    out.push({ kind: 'slider', label: 'Rumble strength', cls: canRumble ? 'st-rumble' : 'st-rumble st-off', min: 0, max: 100, step: 10, get: () => Math.round(100 * ui.setting('rumbleStrength', rum.rumble ? rum.rumble.strength : 0.8)), set: (v) => ui.set('rumbleStrength', v / 100), format: (v) => v + '%' });
    if (canRumble) out.push({ label: 'Test rumble', hint: 'One heavy hit', onPick: () => testRumble() });
    return out;
  }
  function controlItems() {
    const i = inp();
    const out = padItems().concat([{ kind: 'header', label: 'Change buttons' }]);
    out.push(
      { kind: 'choice', label: 'Player', options: [[0, 'Player 1'], [1, 'Player 2']], get: () => remapPlayer, set: (v) => { remapPlayer = v; rebuild(); } },
      { kind: 'choice', label: 'Device', options: [['keys', 'Keyboard'], ['pad', 'Controller']], get: () => remapDevice, set: (v) => { remapDevice = v; rebuild(); } },
    );
    if (i && i.applyPreset && remapDevice === 'keys') {
      out.push({ label: 'Keyboard layout', hint: 'Full keyboard or laptop', valueText: () => '', onPick: () => openPresets() });
    }
    out.push({ kind: 'header', label: remapDevice === 'pad' ? 'Controller buttons' : 'Keys' });
    for (const a of ACTIONS) {
      out.push({
        label: ACTION_LABEL[a] || a, cls: 'st-bind', action: a,
        hint: (codesOf(remapPlayer, a).map((c) => label(c, remapPlayer)).join('  ') || 'Not set'),
        onPick: () => startCapture(a),
      });
    }
    out.push({ kind: 'header', label: 'Reset' });
    out.push({ label: 'Reset this player to defaults', onPick: () => { if (i && i.resetBindings) i.resetBindings(remapPlayer); ui.toast('Controls reset for player ' + (remapPlayer + 1) + '.'); rebuild(); } });
    return out;
  }
  function openPresets() {
    const i = inp();
    const names = { standard: 'Full keyboard', laptop: 'Laptop (no number pad)' };
    showExtra(h('div.st-presets', h('p', 'Pick a layout for both players on one keyboard.'),
      ...Object.keys(names).map((k) => h('button.btn', { type: 'button', onclick: () => { i.applyPreset(k); ui.toast('Layout set: ' + names[k] + '.'); showExtra(null); rebuild(); } }, names[k]))));
  }
  function startCapture(action) {
    const i = inp();
    if (!i || !(i.captureBinding || i.capture)) { ui.toast('Controls can be changed once the game has started its input.'); return; }
    const who = 'player ' + (remapPlayer + 1);
    showExtra(h('div.st-capture', h('div.cap-ring'), h('p', h('b', 'Press a ' + (remapDevice === 'pad' ? 'controller button' : 'key') + ' for ' + (ACTION_LABEL[action] || action)), ' (' + who + ')'), h('p.small', 'Escape cancels.')));
    const done = (res) => {
      capturing = null;
      showExtra(null);
      if (res && res.ok === false) ui.toast(res.reason || 'That one cannot be used.');
      else if (res && res.moved && res.moved.length) ui.toast('Swapped: ' + res.moved.map((m) => (ACTION_LABEL[m.action] || m.action) + ' (player ' + (m.player + 1) + ')').join(', ') + ' got the old one.');
      rebuild();
    };
    capturing = i.captureBinding
      ? i.captureBinding(remapPlayer, action, done, { kind: remapDevice === 'pad' ? 'pad' : 'keys' })
      : i.capture((code) => { i.setBinding(remapPlayer, action, code); done({ ok: true }); }, { kind: remapDevice });
    if (typeof capturing !== 'function') capturing = () => {};
  }
  function devicesNote() {
    const i = inp();
    if (!i || !i.devices) return 'Keyboard and mouse work everywhere. Controllers work in browsers that allow them.';
    const d = i.devices();
    const pads = (d.pads || []).filter((p) => p.connected);
    const parts = [];
    parts.push(pads.length ? pads.length + (pads.length === 1 ? ' controller' : ' controllers') + ' connected: ' + pads.map((p) => (p.name || 'Controller') + (p.player >= 0 ? ' (player ' + (p.player + 1) + ')' : '')).join(', ') + '.' : 'No controller connected. Press a button on one to wake it.');
    if (d.message) parts.push(d.message);
    return parts.join(' ');
  }

  function testRumble() {
    const i = inp();
    // a fake wall break rumbles every pad strongly for 450 ms (input module); does nothing while rumble is off or 0
    if (!i.rumble) return;
    if (!ui.setting('rumble', true) || !(ui.setting('rumbleStrength', 0.8) > 0)) { ui.toast('Rumble is off.'); return; }
    i.rumble({ count: 1, data: Int32Array.from([15, 0, 0, 0, 0, 0, 0, 0]) });
  }

  // ---------- speed test: perf's benchmark runs in place and draws its own results card
  function speedTest() {
    if (!ctx.speedTest) { ui.toast('The speed test is not available on this page.'); return; }
    ui.sound('start');
    ui.show('fight');               // hide the menus; the bench shows the fight and its own card
    let p;
    try { p = ctx.speedTest(); } catch (err) { p = Promise.reject(err); }
    Promise.resolve(p).catch((err) => { ui.show('settings', { tab: 'video' }); ui.toast('The speed test could not start: ' + (err && err.message ? err.message : 'unknown error')); });
  }

  // ---------- speed report (clipboard only from the click)
  function copyReport() {
    let text = '';
    try { text = ctx.speedReport ? String(ctx.speedReport()) : 'The speed report is not available on this page.'; }
    catch (err) { text = 'Could not make the speed report: ' + (err && err.message); }
    const box = h('textarea.st-report', { readonly: true, rows: 10, 'data-native-keys': '', spellcheck: 'false' });
    box.value = text;
    const status = h('p.st-report-status', 'Copying…');
    showExtra(h('div.st-reportwrap', status, box, h('button.btn', { type: 'button', 'data-native-keys': '', onclick: () => { box.focus(); box.select(); } }, 'Select all')));
    const refused = () => { status.textContent = 'Your browser kept the clipboard closed here. Select the text below and copy it.'; status.className = 'st-report-status warn'; box.focus(); box.select(); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => { status.textContent = 'Copied. Paste it in your message to the studio. The text is below too.'; status.className = 'st-report-status ok'; }, refused);
      } else refused();
    } catch (err) { refused(); }
  }

  // ---------- layout
  function showExtra(node) { extra.innerHTML = ''; if (node) extra.appendChild(node); extra.classList.toggle('show', !!node); }

  let padTimer = 0, padSeen = '';
  function watchPads(on) {
    clearInterval(padTimer);
    padTimer = 0;
    if (!on) return;
    padSeen = padSig();
    padTimer = setInterval(() => {
      if (capturing) return;
      const sig = padSig();
      if (sig !== padSeen) { padSeen = sig; panelNote.textContent = devicesNote(); rebuild(); }
    }, 700);
  }
  function pingPad(index) {
    if (!menu || tab !== 'controls') return;
    for (const r of menu.rows) {
      if (r.it && r.it.pad === index) { r.row.classList.remove('ping'); void r.row.offsetWidth; r.row.classList.add('ping'); }
    }
  }
  function openTab(t) {
    tab = t;
    watchPads(t === 'controls');
    panelTitle.textContent = (TABS.find((x) => x[0] === t) || [, ''])[1];
    panelNote.textContent = t === 'controls' ? devicesNote() : t === 'video' ? 'Speed test: a fixed 60-second computer fight. When it ends, press Copy and paste the text to us. The build machine has no graphics chip, so only your computer\u2019s numbers count.' : '';
    showExtra(null);
    rebuild(false);
  }
  function rebuild(keepFocus = true) {
    const at = keepFocus && menu ? menu.index : 0;
    panel.innerHTML = '';
    menu = createMenu(items(tab), { cls: 'st-list', sound: ui.sound, onBack: () => leavePanel(), start: 0 });
    panel.appendChild(menu.el);
    if (keepFocus && at > 0) menu.focus(Math.min(at, menu.rows.length - 1), false);
    menu.el.classList.toggle('dim', !inPanel);
    // mouse use of the panel moves focus into it
    menu.el.addEventListener('pointerdown', () => { if (!inPanel) enterPanel(); }, { capture: true });
  }
  function enterPanel() { inPanel = true; tabList.el.classList.add('dim'); menu && menu.el.classList.remove('dim'); ui.sound('ok'); }
  function leavePanel() { if (capturing) return; inPanel = false; tabList.el.classList.remove('dim'); menu && menu.el.classList.add('dim'); showExtra(null); }
  function leaveSettings() {
    ui.applySettings();
    if (!ui.back()) ui.show(ui.ctx && ui.ctx.inFight ? 'pause' : 'menu');
  }

  return {
    el,
    capturing: () => !!capturing,
    enter(a) {
      inPanel = false;
      tabList.el.classList.remove('dim');
      openTab(a.tab || tab);
      if (a.tab) { tabList.focus(TABS.findIndex((x) => x[0] === a.tab), false); }
    },
    leave() { if (capturing) { capturing(); capturing = null; } showExtra(null); watchPads(false); },
    nav(e) {
      if (capturing) return;
      if (e.device === 'pad' && e.padIndex >= 0) pingPad(e.padIndex);
      if (inPanel) { if (!menu.nav(e) && e.left) leavePanel(); return; }
      tabList.nav(e);
    },
  };
}
