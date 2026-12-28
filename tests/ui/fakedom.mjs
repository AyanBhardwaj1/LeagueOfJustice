// League of Justice UI tests: a tiny fake DOM that counts every write, so tests can check that
// the HUD touches the DOM only when a value changes. Not a real DOM: just what src/ui/hud.js and
// src/ui/training.js use. Owner: ui.

export const counter = { writes: 0, reset() { this.writes = 0; } };

class FakeNode {
  constructor() { this.parentNode = null; this.childNodes = []; }
  get firstChild() { return this.childNodes[0] || null; }
  get firstElementChild() { for (const c of this.childNodes) if (c instanceof FakeEl) return c; return null; }
  appendChild(n) { if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; this.childNodes.push(n); counter.writes++; return n; }
  append(...ns) { for (const n of ns) this.appendChild(typeof n === 'string' ? new FakeText(n) : n); }
  // removeChild and insertBefore shift in place (no splice), so moving nodes allocates nothing
  removeChild(n) {
    const a = this.childNodes, i = a.indexOf(n);
    if (i >= 0) { for (let k = i; k < a.length - 1; k++) a[k] = a[k + 1]; a.length--; }
    n.parentNode = null; counter.writes++; return n;
  }
  insertBefore(n, ref) {
    if (n.parentNode) n.parentNode.removeChild(n);
    const a = this.childNodes, i = ref ? a.indexOf(ref) : -1;
    n.parentNode = this;
    if (i < 0) a.push(n);
    else { a.push(n); for (let k = a.length - 1; k > i; k--) a[k] = a[k - 1]; a[i] = n; }
    counter.writes++;
    return n;
  }
}

class FakeText extends FakeNode {
  constructor(s) { super(); this._v = String(s); }
  get nodeValue() { return this._v; }
  set nodeValue(v) { this._v = v; counter.writes++; }
}

class FakeStyle {
  constructor() { this._t = ''; this._p = {}; this._d = ''; }
  get transform() { return this._t; }
  set transform(v) { this._t = v; counter.writes++; }
  get display() { return this._d; }
  set display(v) { this._d = v; counter.writes++; }
  setProperty(k, v) { this._p[k] = v; counter.writes++; }
}

class FakeClassList {
  // allocation-free after the first use of each class name, so the HUD's own allocation shows
  constructor(el) { this.el = el; }
  _m() { const el = this.el; if (!el._map) { el._map = {}; for (const c of el._raw.split(/\s+/)) if (c) el._map[c] = true; } return el._map; }
  contains(c) { return !!this._m()[c]; }
  add(...cs) { const m = this._m(); for (const c of cs) m[c] = true; this.el._dirty = true; counter.writes++; }
  remove(...cs) { const m = this._m(); for (const c of cs) m[c] = false; this.el._dirty = true; counter.writes++; }
  toggle(c, force) { const m = this._m(); const on = force === undefined ? !m[c] : !!force; m[c] = on; this.el._dirty = true; counter.writes++; return on; }
}

class FakeEl extends FakeNode {
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this._raw = ''; this._map = null; this._dirty = false;
    this.style = new FakeStyle();
    this.classList = new FakeClassList(this);
    this.dataset = {};
    this.attrs = {};
    this.tabIndex = 0;
    if (tag === 'template') this.content = new FakeEl('div');
  }
  get className() {
    if (this._dirty) { this._raw = Object.keys(this._map).filter((k) => this._map[k]).join(' '); this._dirty = false; }
    return this._raw;
  }
  set className(v) { this._raw = v; this._map = null; this._dirty = false; counter.writes++; }
  set textContent(v) { this.childNodes = [new FakeText(v)]; counter.writes++; }
  get textContent() { return this.childNodes.map((c) => c._v ?? c.textContent).join(''); }
  set innerHTML(v) {
    // only <template> parsing is used (frag()): give back one element per top-level tag
    const target = this.content || this;
    target.childNodes = [];
    const m = /^\s*<([a-zA-Z0-9]+)/.exec(v);
    if (m) target.appendChild(new FakeEl(m[1]));
    counter.writes++;
  }
  setAttribute(k, v) { this.attrs[k] = v; counter.writes++; }
  addEventListener() {}
  removeEventListener() {}
  scrollIntoView() {}
  querySelectorAll() { return []; }
  get offsetWidth() { return 0; }
}

export function installFakeDom() {
  globalThis.Node = FakeNode;
  globalThis.document = {
    createElement: (t) => new FakeEl(t),
    createTextNode: (s) => new FakeText(s),
    querySelectorAll: () => [],
    head: new FakeEl('head'),
    styleSheets: [],
  };
  return { root: new FakeEl('div'), counter };
}
