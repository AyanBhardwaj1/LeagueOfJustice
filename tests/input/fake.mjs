// Fake browser pieces for input unit tests (owner: input). Not a test file itself.

export function createReport() {
  let passed = 0, failed = 0;
  const r = {
    check(cond, name, detail) {
      if (cond) { passed++; console.log('ok ' + name); }
      else { failed++; console.log('FAIL ' + name + (detail !== undefined ? ': ' + (typeof detail === 'function' ? detail() : JSON.stringify(detail)) : '')); }
      return !!cond;
    },
    eq(a, b, name) { return r.check(a === b, name, () => 'got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b)); },
    run(name, fn) {
      try { fn(); } catch (e) { failed++; console.log('FAIL ' + name + ': threw ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | ')); }
    },
    done() { console.log(passed + ' passed, ' + failed + ' failed'); process.exitCode = failed ? 1 : 0; },
  };
  return r;
}

export class FakeTarget {
  constructor() { this.l = new Map(); this.hidden = false; }
  addEventListener(type, fn) { if (!this.l.has(type)) this.l.set(type, []); this.l.get(type).push(fn); }
  removeEventListener(type, fn) { const a = this.l.get(type); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }
  emit(type, e) { const a = this.l.get(type); if (a) for (const fn of a.slice()) fn(e); return e; }
  count(type) { const a = this.l.get(type); return a ? a.length : 0; }
}

export function keyEvent(type, code, o = {}) {
  return {
    type, code, repeat: false, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, isComposing: false,
    target: null, defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    ...o,
  };
}

export class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

export function makePad(index, id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', mapping = 'standard', nButtons = 17, nAxes = 4) {
  const buttons = [];
  for (let i = 0; i < nButtons; i++) buttons.push({ pressed: false, touched: false, value: 0 });
  const axes = [];
  for (let i = 0; i < nAxes; i++) axes.push(0);
  return { index, id, mapping, connected: true, buttons, axes, timestamp: 0 };
}

export function press(pad, i, down = true, value) {
  pad.buttons[i].pressed = down;
  pad.buttons[i].value = value !== undefined ? value : (down ? 1 : 0);
}

/** A world: window-like target, document, navigator with pads, storage, manual clock. */
export function makeWorld({ pads = true, storage = new FakeStorage() } = {}) {
  const win = new FakeTarget();
  const doc = new FakeTarget();
  const list = [null, null, null, null];
  const nav = pads ? { getGamepads() { return list; } } : {};
  const clock = { t: 1000 };
  const w = {
    win, doc, nav, list, storage, clock,
    opts(extra = {}) {
      return { target: win, document: doc, navigator: nav, storage, now: () => clock.t, ...extra };
    },
    down(code, o) { return win.emit('keydown', keyEvent('keydown', code, o)); },
    up(code, o) { return win.emit('keyup', keyEvent('keyup', code, o)); },
    tick(ms = 17) { clock.t += ms; },   // integer ms: a double clock would box on every read and hide our own allocations
    plug(pad, event = true) { list[pad.index] = pad; if (event) win.emit('gamepadconnected', { gamepad: pad }); return pad; },
    unplug(pad) { list[pad.index] = null; pad.connected = false; win.emit('gamepaddisconnected', { gamepad: pad }); },
  };
  return w;
}
