// League of Justice UI: a list menu that works the same with mouse, keyboard and controller.
//
//   const m = createMenu([
//     { label: 'Versus a friend', onPick() {} },
//     { label: 'Story', soon: true, note: 'Not built yet' },
//     { kind: 'header', label: 'Sound' },
//     { kind: 'slider', label: 'Music', min: 0, max: 100, step: 5, get, set },
//     { kind: 'toggle', label: 'Less flashing', get, set },
//     { kind: 'choice', label: 'Quality', options: [['auto','Auto'], ['low','Low']], get, set },
//   ], { onBack, sound });
//   m.nav(edges)   // {up,down,left,right,ok,back} from input.menu(); returns true if used
//
// Owner: ui.

import { h, txt } from './dom.js';

export function createMenu(items, opts = {}) {
  const el = h('div.menu' + (opts.cls ? '.' + opts.cls : ''));
  el.setAttribute('role', 'menu');
  const rows = [];
  let index = -1;

  for (const it of items) {
    const kind = it.kind || 'button';
    if (kind === 'header') {
      el.appendChild(h('div.menu-header', it.label));
      continue;
    }
    const valueText = txt('');
    const row = h('div.menu-item.k-' + kind + (it.soon ? '.soon' : '') + (it.cls ? '.' + it.cls : ''));
    row.setAttribute('role', 'menuitem');
    row.tabIndex = -1;
    const label = h('span.mi-label', it.label);
    row.appendChild(label);
    if (it.soon) row.appendChild(h('span.mi-soon', it.note || 'Not built yet'));
    let track = null, knob = null;
    if (kind === 'slider') {
      knob = h('span.mi-knob');
      track = h('span.mi-track', h('span.mi-track-fill'), knob);
      row.appendChild(h('span.mi-value.mi-slider', h('span.mi-arrow.l', '\u2039'), track, h('span.mi-num', valueText), h('span.mi-arrow.r', '\u203a')));
    } else if (kind === 'toggle') {
      row.appendChild(h('span.mi-value.mi-toggle', h('span.mi-switch', h('span.mi-dot')), h('span.mi-num', valueText)));
    } else if (kind === 'choice') {
      row.appendChild(h('span.mi-value.mi-choice', h('span.mi-arrow.l', '\u2039'), h('span.mi-num', valueText), h('span.mi-arrow.r', '\u203a')));
    } else if (it.hint) {
      row.appendChild(h('span.mi-hint', it.hint));
    }
    if (it.desc) row.appendChild(h('span.mi-desc', it.desc));
    const r = { it, kind, row, valueText, track };
    const ri = rows.length;
    rows.push(r);
    row.addEventListener('pointerenter', () => focus(ri, false));
    row.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (kind === 'slider' && track && (e.target === track || track.contains(e.target))) {
        const b = track.getBoundingClientRect();
        const f = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
        const min = it.min ?? 0, max = it.max ?? 100, step = it.step ?? 5;
        setVal(r, Math.round((min + f * (max - min)) / step) * step);
        e.preventDefault();
      }
    });
    row.addEventListener('click', (e) => {
      focus(ri, false);
      const t = e.target;
      if (t.classList && t.classList.contains('mi-arrow')) { change(r, t.classList.contains('l') ? -1 : 1); return; }
      if (kind === 'slider') return;
      activate(r);
    });
    el.appendChild(row);
  }

  function value(r) { return r.it.get ? r.it.get() : undefined; }

  function render(r) {
    const it = r.it, v = value(r);
    if (r.kind === 'slider') {
      const min = it.min ?? 0, max = it.max ?? 100;
      const f = max > min ? (v - min) / (max - min) : 0;
      r.row.style.setProperty('--f', String(Math.max(0, Math.min(1, f))));
      r.valueText.nodeValue = it.format ? it.format(v) : String(v);
    } else if (r.kind === 'toggle') {
      r.row.classList.toggle('on', !!v);
      r.valueText.nodeValue = v ? (it.onText || 'On') : (it.offText || 'Off');
    } else if (r.kind === 'choice') {
      const o = (it.options || []).find((x) => x[0] === v);
      r.valueText.nodeValue = o ? o[1] : String(v ?? '');
    } else if (it.valueText) {
      r.valueText.nodeValue = it.valueText();
    }
    r.row.classList.toggle('disabled', !!(it.disabled && it.disabled()));
  }

  function setVal(r, v) {
    const it = r.it;
    if (r.kind === 'slider') {
      const min = it.min ?? 0, max = it.max ?? 100;
      v = Math.max(min, Math.min(max, v));
    }
    if (v === value(r)) return;
    it.set && it.set(v);
    render(r);
    opts.sound && opts.sound(r.kind === 'toggle' ? 'toggle' : 'tick');
  }

  function change(r, dir) {
    const it = r.it;
    if (it.disabled && it.disabled()) return false;
    if (r.kind === 'slider') { setVal(r, (value(r) ?? 0) + dir * (it.step ?? 5)); return true; }
    if (r.kind === 'toggle') { setVal(r, !value(r)); return true; }
    if (r.kind === 'choice') {
      const os = it.options || [];
      let k = os.findIndex((x) => x[0] === value(r));
      k = (k + dir + os.length) % os.length;
      setVal(r, os[k][0]);
      return true;
    }
    return false;
  }

  function activate(r) {
    const it = r.it;
    if (it.disabled && it.disabled()) { opts.sound && opts.sound('deny'); return; }
    if (it.soon) { opts.onSoon ? opts.onSoon(it) : null; opts.sound && opts.sound('deny'); flash(r.row); return; }
    if (r.kind === 'toggle' || r.kind === 'choice') { change(r, 1); return; }
    if (r.kind === 'slider') return;
    opts.sound && opts.sound('ok');
    it.onPick && it.onPick();
  }

  function flash(row) {
    row.classList.remove('nudge');
    void row.offsetWidth;            // restart the nudge animation (menus only, never in a round)
    row.classList.add('nudge');
  }

  function focus(i, scroll = true, notify = true) {
    if (i < 0 || i >= rows.length) return;
    if (index >= 0 && rows[index]) rows[index].row.classList.remove('focus');
    index = i;
    const row = rows[i].row;
    row.classList.add('focus');
    if (scroll && row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
    if (notify && opts.onFocus) opts.onFocus(rows[i].it, i);
  }

  function move(d) {
    if (!rows.length) return;
    let i = index < 0 ? 0 : index;
    for (let n = 0; n < rows.length; n++) {
      i = (i + d + rows.length) % rows.length;
      if (!rows[i].it.skip) break;
    }
    focus(i);
    opts.sound && opts.sound(opts.moveSound || 'move');
  }

  function nav(e) {
    if (!e) return false;
    if (e.up) { move(-1); return true; }
    if (e.down) { move(1); return true; }
    const r = rows[index];
    if (e.left) { if (r && change(r, -1)) return true; if (opts.onLeft) { opts.onLeft(); return true; } return false; }
    if (e.right) { if (r && change(r, 1)) return true; if (opts.onRight) { opts.onRight(); return true; } return false; }
    if (e.ok) { if (r) activate(r); return true; }
    if (e.back) { if (opts.onBack) { opts.sound && opts.sound('back'); opts.onBack(); return true; } return false; }
    return false;
  }

  function refresh() { for (const r of rows) render(r); }
  refresh();
  if (rows.length) focus(opts.start ?? 0, false, false);

  return {
    el, nav, refresh, focus,
    get index() { return index; },
    get item() { return rows[index] ? rows[index].it : null; },
    rows,
  };
}
