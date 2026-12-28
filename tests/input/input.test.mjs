// Unit tests: src/input/input.js with fake keyboard events, fake gamepads and fake storage (owner: input).
//   node tests/input/input.test.mjs
import { createInput, STORAGE_KEY } from '../../src/input/input.js';
import { L, M, H, T, X, G, I, UP, DOWN, LEFT, RIGHT, START, TAG, ASSIST } from '../../src/core/input-bits.js';
import { Session } from 'node:inspector/promises';
import { createReport, makeWorld, makePad, press, FakeStorage } from './fake.mjs';

const R = createReport();

R.run('keyboard basics', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  const a = inp.poll();
  R.check(Array.isArray(a) && a.length === 2 && a[0] === 0 && a[1] === 0, 'poll returns [0, 0] at rest');
  R.check(inp.poll() === a, 'poll returns the same array every call');
  w.down('KeyU');
  R.eq(inp.poll()[0], L, 'P1 U = Light');
  w.down('KeyD');
  R.eq(inp.poll()[0], L | RIGHT, 'P1 U + D = Light + right');
  w.up('KeyU'); w.up('KeyD');
  R.eq(inp.poll()[0], 0, 'released');
  w.down('Numpad4'); w.down('ArrowDown');
  const b = inp.poll();
  R.check(b[0] === 0 && b[1] === (L | DOWN), 'P2 numpad 4 + down arrow go to player 2 only', b);
  w.up('Numpad4'); w.up('ArrowDown');
  const all = { KeyU: L, KeyI: M, KeyO: H, KeyJ: T, KeyK: X, KeyL: G, Semicolon: I, KeyM: TAG, Comma: ASSIST, KeyW: UP, KeyS: DOWN, KeyA: LEFT, KeyD: RIGHT };
  let good = true;
  for (const c in all) { w.down(c); if (inp.poll()[0] !== all[c]) good = false; w.up(c); inp.poll(); }
  R.check(good, 'every P1 default key gives its bit');
  w.down('Numpad7'); w.down('Numpad8');
  const t2 = inp.poll();
  R.check(t2[1] === (TAG | ASSIST) && t2[0] === 0, 'P2 numpad 7 / 8 = Tag / Assist', t2);
  w.up('Numpad7'); w.up('Numpad8');
  inp.destroy();
  R.eq(w.win.count('keydown'), 0, 'destroy removes listeners');
});

R.run('tap latch', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  w.down('KeyU'); w.up('KeyU');
  R.eq(inp.poll()[0], L, 'a tap between two polls still shows once');
  R.eq(inp.poll()[0], 0, '...and only once');
  w.down('KeyU');
  inp.poll();
  w.down('KeyU', { repeat: true });
  w.up('KeyU');
  R.eq(inp.poll()[0], 0, 'auto-repeat keydown does not re-latch');
});

R.run('socd', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  w.down('KeyA'); w.down('KeyD');
  R.eq(inp.poll()[0], 0, 'left + right = neutral');
  w.up('KeyA');
  R.eq(inp.poll()[0], RIGHT, 'release left -> right');
  w.up('KeyD');
  w.down('KeyW'); w.down('KeyS');
  R.eq(inp.poll()[0], UP, 'up + down = up');
});

R.run('preventDefault', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  R.check(w.down('KeyU').defaultPrevented, 'bound key prevented');
  R.check(w.down('ArrowUp').defaultPrevented, 'arrow prevented (no page scroll)');
  R.check(w.down('Space').defaultPrevented, 'space prevented (no page scroll)');
  R.check(!w.down('KeyZ').defaultPrevented, 'unbound key not prevented');
  R.check(!w.down('KeyI', { ctrlKey: true }).defaultPrevented, 'ctrl shortcuts pass through');
  const field = { tagName: 'INPUT' };
  const e = w.down('KeyO', { target: field });
  R.check(!e.defaultPrevented && (inp.poll()[0] & H) === 0, 'typing in a text field is ignored');
  const native = { tagName: 'DIV', closest: (s) => (s === '[data-native-keys]' ? {} : null) };
  R.check(!w.down('KeyJ', { target: native }).defaultPrevented, 'data-native-keys area is left alone');
});

R.run('focus and cmd', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  w.down('KeyD'); inp.poll();
  w.win.emit('blur', {});
  R.eq(inp.poll()[0], 0, 'blur clears held keys');
  w.down('KeyA'); inp.poll();
  w.doc.hidden = true; w.doc.emit('visibilitychange', {});
  R.eq(inp.poll()[0], 0, 'hidden tab clears held keys');
  w.doc.hidden = false;
  w.down('KeyU', { metaKey: true });
  R.eq(inp.poll()[0], 0, 'keys pressed with Cmd held are not held (their keyup never comes on macOS)');
  w.down('KeyD'); inp.poll();
  w.down('MetaLeft'); w.up('MetaLeft');
  R.eq(inp.poll()[0], 0, 'Cmd release clears every held key');
  w.down('KeyD'); inp.poll();
  w.win.emit('pagehide', {});
  R.eq(inp.poll()[0], 0, 'pagehide clears');
});

R.run('start and pause', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  w.down('Enter');
  R.eq(inp.poll()[0], START, 'Enter = P1 START');
  let m = inp.menu();
  R.check(m.ok && m.start && m.pause && m.player === 0, 'Enter = ok + start + pause in menus', m);
  w.up('Enter'); w.tick();
  w.down('Escape');
  R.eq(inp.poll()[0], START, 'Escape = P1 START');
  m = inp.menu();
  R.check(m.back && m.pause && !m.ok, 'Escape = back + pause', m);
  w.up('Escape'); w.tick();
  w.down('NumpadEnter');
  const b = inp.poll();
  R.check(b[1] === START && b[0] === 0, 'NumpadEnter = P2 START');
  m = inp.menu();
  R.check(m.p[1].start && m.p[1].ok && !m.p[0].ok && m.player === 1, 'NumpadEnter = P2 ok + start', m);
});

R.run('menu edges', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  inp.menu();
  w.tick();
  w.down('KeyS');
  let m = inp.menu();
  R.check(m.down && m.p[0].down && !m.p[1].down && m.device === 'keyboard', 'press = edge for that player', m);
  w.tick();
  R.check(!inp.menu().down, 'held: no edge next frame');
  w.tick(300);
  R.check(!inp.menu().down, 'held 317 ms: still no repeat');
  w.tick(60);
  R.check(inp.menu().down, 'held past 360 ms: repeats');
  w.tick(30);
  R.check(!inp.menu().down, 'not again 30 ms later');
  w.tick(60);
  R.check(inp.menu().down, 'repeats every 85 ms');
  w.up('KeyS'); w.tick();
  inp.menu();
  w.tick();
  w.down('ArrowRight');
  m = inp.menu();
  R.check(m.right && inp.menu(1).right && !inp.menu(0).right && m.player === 1, 'arrows move player 2 cursor; merged also sees it');
  R.check(inp.menu().right, 'second call in the same frame returns the same edges (no stealing)');
  w.tick();
  R.check(!inp.menu().right, 'next frame clear');
  w.up('ArrowRight');
  w.tick();
  w.down('Space'); w.up('Space');
  R.check(inp.menu().ok, 'a tap between two menu calls still gives ok');
  w.tick();
  w.down('KeyU'); R.check(inp.menu(0).ok, 'P1 Light key = ok'); w.up('KeyU'); w.tick();
  w.down('KeyI'); R.check(inp.menu(0).back, 'P1 Medium key = back'); w.up('KeyI'); w.tick();
  w.down('Numpad4'); R.check(inp.menu(1).ok && !inp.menu(0).ok, 'P2 Light key = ok for P2'); w.up('Numpad4'); w.tick();
  w.down('Backspace'); R.check(inp.menu().back, 'Backspace = back'); w.up('Backspace'); w.tick();
  w.down('KeyZ');
  m = inp.menu();
  R.check(m.any && m.p[0].any && !m.p[1].any && !m.ok, 'unbound key = any (merged, and player 1 for the title screen)', m);
  w.up('KeyZ'); w.tick();
  w.down('KeyJ');
  m = inp.menu();
  R.check(m.any && m.p[0].any && !m.ok, 'P1 Trait key = any for P1');
});

R.run('capture', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  let got;
  inp.captureBinding(0, 'L', (r) => { got = r; });
  R.check(inp.capturing(), 'capturing');
  w.tick(); inp.menu();
  const e = w.down('KeyZ');
  R.check(got && got.ok && inp.bindings.players[0].keys.L[0] === 'KeyZ' && e.defaultPrevented, 'next key binds Light', got);
  w.tick();
  const m = inp.menu();
  R.check(!m.ok && !m.any, 'captured key does not leak into the next menu frame (no re-trigger)', m);
  w.up('KeyZ'); w.tick(); inp.menu();
  w.down('KeyZ');
  R.eq(inp.poll()[0], L, 'new binding works in poll');
  w.up('KeyZ');
  got = 'unset';
  inp.captureBinding(0, 'M', (r) => { got = r; });
  w.down('Escape');
  R.check(got === null && inp.bindings.players[0].keys.M[0] === 'KeyI' && !inp.capturing(), 'Escape cancels capture');
  w.up('Escape');
  got = 'unset';
  inp.captureBinding(0, 'M', (r) => { got = r; }, { kind: 'pad' });
  w.down('KeyQ');
  R.check(got === 'unset' && inp.capturing(), 'pad-only capture ignores keys');
  const pad = w.plug(makePad(0));
  press(pad, 7); w.tick(); inp.menu();
  R.check(got && got.ok && inp.bindings.players[0].pad.M[0] === 'Pad7', 'pad button captured', got);
  press(pad, 7, false); w.tick(); inp.menu();
  let code = 'unset';
  const cancel = inp.capture((c) => { code = c; }, { kind: 'keys' });
  press(pad, 3); w.tick(); inp.menu();
  R.check(code === 'unset', 'key-only capture ignores pad');
  cancel();
  R.check(!inp.capturing(), 'cancel() stops capture');
  w.down('MetaLeft');
  R.check(!inp.capturing(), 'capture stopped already');
  let tg;
  inp.captureBinding(0, 'tag', (res) => { tg = res; });
  w.down('KeyQ');
  R.check(tg && tg.ok && inp.bindings.players[0].keys.tag[0] === 'KeyQ', 'tag can be remapped by capture');
  w.up('KeyQ');
  press(pad, 3, false);                      // still held from the key-only capture check above
  w.tick(); inp.menu(); inp.poll();
  w.down('KeyQ');
  R.eq(inp.poll()[0], TAG, 'remapped tag key gives TAG');
  w.up('KeyQ');
  const r = inp.setBinding(0, 'L', 'Escape');
  R.check(!r.ok && r.reason, 'setBinding refuses Escape with a reason');
});

R.run('storage', () => {
  const st = new FakeStorage();
  const w = makeWorld({ storage: st });
  const inp = createInput(w.opts());
  R.eq(inp.devices().storage, 'ok', 'storage ok');
  inp.setBinding(1, 'H', 'KeyP');
  R.check(st.getItem(STORAGE_KEY) && JSON.parse(st.getItem(STORAGE_KEY)).bindings.players[1].keys.H[0] === 'KeyP', 'saved on change');
  inp.destroy();
  const w2 = makeWorld({ storage: st });
  const inp2 = createInput(w2.opts());
  w2.down('KeyP');
  R.eq(inp2.poll()[1], H, 'loaded on boot');
  inp2.resetBindings(1);
  R.eq(inp2.bindings.players[1].keys.H[0], 'Numpad6', 'resetBindings(p)');
  R.check(inp2.applyPreset('laptop') && inp2.bindings.players[1].keys.L[0] === 'KeyI', 'applyPreset laptop');
  w2.up('KeyP');
  w2.down('KeyI');
  const b = inp2.poll();
  R.check(b[1] === L && b[0] === 0, 'laptop preset: I = P2 Light');
  R.eq(JSON.parse(st.getItem(STORAGE_KEY)).bindings.preset, 'laptop', 'preset saved');

  const bad = new FakeStorage(); bad.setItem(STORAGE_KEY, '{not json');
  const inp3 = createInput(makeWorld({ storage: bad }).opts());
  R.eq(inp3.bindings.players[0].keys.L[0], 'KeyU', 'corrupt save -> defaults');

  const throwing = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() {} };
  const inp4 = createInput(makeWorld({ storage: throwing }).opts());
  const r4 = inp4.setBinding(0, 'L', 'KeyZ');
  const d4 = inp4.devices();
  R.check(r4.ok && d4.storage === 'blocked' && /can't be saved/.test(d4.message), 'storage that throws: quietly blocked, still works', d4);

  const win = { addEventListener() {}, removeEventListener() {}, get localStorage() { throw new Error('SecurityError'); } };
  let ok = true, d5;
  try { const inp5 = createInput({ target: win, document: null, navigator: {}, now: () => 0 }); d5 = inp5.devices(); } catch (e) { ok = false; }
  R.check(ok && d5.storage === 'blocked', 'sandboxed frame (localStorage getter throws) does not crash', d5);

  const inp6 = createInput(makeWorld({ storage: st }).opts({ bindings: { players: [{ keys: { L: ['KeyB'] } }] } }));
  R.eq(inp6.bindings.players[0].keys.L[0], 'KeyB', 'explicit bindings option wins over saved');
});

R.run('gamepads', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  R.eq(inp.devices().gamepads, 'ok', 'gamepads ok');
  const p0 = w.plug(makePad(0));
  const p1 = w.plug(makePad(1, 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'));
  let d = inp.devices();
  R.check(d.pads.length === 2 && d.pads[0].player === 0 && d.pads[1].player === 1, 'first pad -> P1, second -> P2', d.pads);
  R.check(d.pads[1].style === 'playstation' && d.pads[0].name === 'Xbox Wireless Controller', 'pad style and name');
  press(p0, 2);
  R.eq(inp.poll()[0], L, 'pad 1 left face = P1 Light');
  press(p0, 2, false);
  press(p1, 5); press(p1, 12);
  let b = inp.poll();
  R.check(b[1] === (H | UP) && b[0] === 0, 'pad 2 right bumper + d-pad up = P2 Heavy + up', b);
  press(p1, 5, false); press(p1, 12, false);
  p0.axes[0] = 0.9; p0.axes[1] = 0.05;
  R.eq(inp.poll()[0], RIGHT, 'stick right');
  p0.axes[0] = 0.15; p0.axes[1] = 0.2;
  R.eq(inp.poll()[0], 0, 'stick in deadzone');
  p0.axes[0] = -0.7; p0.axes[1] = 0.7;
  R.eq(inp.poll()[0], DOWN | LEFT, 'stick down-left');
  p0.axes[0] = 0; p0.axes[1] = 0;
  press(p0, 6, true, 0.2);
  R.eq(inp.poll()[0], 0, 'light trigger touch is not Tag');
  press(p0, 6, true, 0.9);
  R.eq(inp.poll()[0], TAG, 'left trigger = Tag');
  press(p0, 6, false);
  press(p0, 7, true, 0.9);
  R.eq(inp.poll()[0], ASSIST, 'right trigger = Assist');
  press(p0, 7, false);
  press(p0, 4);
  R.eq(inp.poll()[0], G, 'left bumper = Guard');
  press(p0, 4, false);
  press(p0, 11);
  R.eq(inp.poll()[0], I, 'right stick press = Interact');
  press(p0, 11, false);
  w.down('KeyA'); press(p0, 15);
  R.eq(inp.poll()[0], 0, 'keyboard left + pad right on one player = neutral (socd across devices)');
  w.up('KeyA'); press(p0, 15, false);
  press(p0, 9);
  R.eq(inp.poll()[0], START, 'pad start = START');
  press(p0, 9, false);
  R.check(inp.assignPad(0, 1), 'assignPad');
  press(p0, 3);
  b = inp.poll();
  R.check(b[1] === M && b[0] === 0, 'reassigned pad feeds player 2', b);
  press(p0, 3, false);
  R.check(inp.assignPad(0, -1), 'assignPad off');
  press(p0, 3);
  b = inp.poll();
  R.check(b[0] === 0 && b[1] === 0, 'pad switched off feeds nobody');
  press(p0, 3, false);
  inp.assignPad(0, 0);
  w.unplug(p1);
  d = inp.devices();
  R.check(d.pads.length === 1 && d.pads[0].index === 0, 'unplug removes pad');
  press(p1, 2);
  R.eq(inp.poll()[1], 0, 'unplugged pad gives nothing');
  // replug: remembered choice by id
  const st = w.storage;
  R.eq(JSON.parse(st.getItem(STORAGE_KEY)).padPlayers['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'], 0, 'pad choice saved by id');
  const p2 = makePad(2, 'Generic USB Joystick', '', 12, 10);
  w.plug(p2, false);
  d = inp.devices();
  R.check(d.pads.some((p) => p.index === 2 && p.standard === false), 'pad found by scan even without a connected event');
  p2.axes[9] = 0.714;
  R.eq(inp.poll()[1], LEFT, 'non-standard pad hat switch (axis 9) = left');
  R.eq(inp.labelOf('Pad0', 0), 'A', 'labelOf uses the player pad style');
  R.eq(inp.describe('Pad0'), 'Pad button 0', 'describe');
});

R.run('pad menus', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  const pad = w.plug(makePad(0));
  let anyCode = '', anyPlayer = -2;
  const off = inp.onAnyKey((code, player, device) => { if (device === 'pad') { anyCode = code; anyPlayer = player; } });
  inp.menu(); w.tick();
  press(pad, 0);
  let m = inp.menu();
  R.check(m.ok && m.p[0].ok && m.device === 'pad' && m.padIndex === 0, 'pad bottom face = ok', m);
  R.check(inp.menu(0).device === 'pad' && inp.menu(0).padIndex === 0 && inp.menu(0).player === 0, 'per-player result carries device, padIndex, player');
  R.check(anyCode === 'Pad0' && anyPlayer === 0, 'onAnyKey sees pad buttons');
  press(pad, 0, false); w.tick(); inp.menu(); w.tick();
  press(pad, 1); R.check(inp.menu().back, 'pad right face = back'); press(pad, 1, false); w.tick(); inp.menu(); w.tick();
  press(pad, 9); m = inp.menu(); R.check(m.start && m.pause, 'pad start = start + pause'); press(pad, 9, false); w.tick(); inp.menu(); w.tick();
  press(pad, 13); R.check(inp.menu().down, 'd-pad down'); press(pad, 13, false); w.tick(); inp.menu(); w.tick();
  pad.axes[0] = 0.8; pad.axes[1] = 0.6;
  m = inp.menu();
  R.check(m.right && !m.down, 'stick in menus is 4-way', m);
  pad.axes[0] = 0; pad.axes[1] = 0; w.tick(); inp.menu(); w.tick();
  press(pad, 2);
  inp.poll();                 // the loop polls before the menu reads: the press must not be lost
  m = inp.menu();
  R.check(m.any && m.p[0].any, 'pad press seen by poll() still reaches menu().any');
  off();
  press(pad, 2, false); w.tick(); inp.menu();
  anyCode = '';
  press(pad, 4); w.tick(); inp.menu();
  R.eq(anyCode, '', 'onAnyKey unsubscribe');
});

R.run('blocked gamepads', () => {
  const w = makeWorld();
  w.nav.getGamepads = () => { throw new Error('SecurityError: gamepad is disallowed by permissions policy'); };
  let inp, ok = true;
  try { inp = createInput(w.opts()); } catch (_) { ok = false; }
  R.check(ok, 'refused gamepads do not crash createInput');
  const d = inp.devices();
  R.check(d.gamepads === 'blocked' && /blocked/.test(d.message), 'devices() says controllers are blocked', d);
  w.win.emit('gamepadconnected', { gamepad: makePad(0) });
  w.down('KeyU');
  R.eq(inp.poll()[0], L, 'keyboard still works');
  const inp2 = createInput(makeWorld({ pads: false }).opts());
  R.eq(inp2.devices().gamepads, 'unsupported', 'no Gamepad API = unsupported');
});

// Allocation: V8's sampling heap profiler (counting objects already collected) over a long loop of
// poll() + menu() with keys held and two pads changing buttons. Any steady allocation in src/input/ shows up
// as bytes proportional to the loop length; what remains is JIT warm-up noise (a few KB, flat).
{
  const N = 600000;
  const w = makeWorld();
  const inp = createInput(w.opts());
  const pad = w.plug(makePad(0));
  w.plug(makePad(1));
  w.down('KeyD'); w.down('Numpad4');
  pad.axes[0] = 0.8;
  let acc = 0;
  const loop = (n) => {
    for (let i = 0; i < n; i++) {
      const v = (i & 16) !== 0;
      pad.buttons[i & 7].pressed = v; pad.buttons[i & 7].value = v ? 1 : 0;
      const b = inp.poll();
      acc += b[0] + b[1];
      w.clock.t += 17;
      if (inp.menu().ok) acc++;
      if (inp.menu(1).any) acc++;
    }
  };
  loop(20000);   // warm up, let the JIT settle
  let bytes = -1, sites = '';
  try {
    const s = new Session(); s.connect();
    await s.post('HeapProfiler.enable');
    await s.post('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    loop(N);
    const { profile } = await s.post('HeapProfiler.stopSampling');
    s.disconnect();
    bytes = 0;
    const found = [];
    (function walk(n) {
      const f = n.callFrame;
      if (n.selfSize > 0 && /\/src\/input\//.test(f.url)) { bytes += n.selfSize; found.push(`${f.functionName || '(anon)'}:${f.lineNumber + 1} ${n.selfSize} B`); }
      for (const c of n.children) walk(c);
    })(profile.head);
    sites = found.join(', ');
  } catch (e) {
    console.log('skip no allocation: heap profiler unavailable (' + e.message + ')');
  }
  if (bytes >= 0) {
    R.check(acc > 0, 'allocation loop actually produced input');
    R.check(bytes < 48 * 1024, `poll() + menu() x ${N} with keys held and 2 pads: ${(bytes / 1024).toFixed(1)} KB from src/input (16 B per call would be ${(N * 48 / 1048576).toFixed(0)} MB)`, () => sites);
  }
}

R.done();
