// Everything that opens over the room, in the order it was opened. Escape closes the top one, the keyboard stays inside it, and afterwards goes back to where it was.
const inside = 'a[href],button,input,select,textarea,[tabindex]';
const usable = root => [...root.querySelectorAll(inside)].filter(e => !e.disabled && e.tabIndex >= 0 && e.getClientRects().length && !e.closest('[inert]') && getComputedStyle(e).visibility !== 'hidden');
export function createPanels({ home, changed }) {
  const stack = [];
  // What lies under the top panel cannot be reached: not with Tab, not by a screen reader, not by a stray tap.
  function settle() { const top = [...stack].reverse().find(p => p.modal), over = top ? stack.slice(stack.indexOf(top)).map(p => p.el) : null; for (const c of document.body.children) { if (/^(SCRIPT|STYLE|LINK)$/.test(c.tagName)) continue; const free = !top || over.includes(c) || top.beside.includes(c.id) || c.hasAttribute('data-always'); if (c.inert === free) c.inert = !free; } changed?.(top ?? null); }
  const P = {
    // o: {close, modal, beside: ids that stay usable next to it, focus: element or false, key: e => true if it was used}
    open(el, o) { const old = stack.findIndex(p => p.el === el); if (old >= 0) stack.splice(old, 1); const a = document.activeElement, back = old >= 0 ? null : a && a !== document.body && !el.contains(a) ? a : null; stack.push({ el, modal: true, beside: [], ...o, back }); settle(); if (o.focus !== false) (o.focus ?? usable(el)[0] ?? el).focus({ preventScroll: true }); },
    // call when it has closed, by whatever way
    shut(el, refocus = true) { const i = stack.findIndex(p => p.el === el); if (i < 0) return; const [p] = stack.splice(i, 1), had = el.contains(document.activeElement) || document.activeElement === document.body || !document.activeElement; settle(); if (!refocus || !had) return; const b = p.back; if (b?.isConnected && b.getClientRects().length && !b.closest('[inert]') && getComputedStyle(b).visibility !== 'hidden') b.focus({ preventScroll: true }); else { const t = P.top; t ? (usable(t.el)[0] ?? t.el).focus({ preventScroll: true }) : home()?.focus({ preventScroll: true }); } },
    get top() { return stack.at(-1) ?? null; }, get modal() { return [...stack].reverse().find(p => p.modal) ?? null; }, has: el => stack.some(p => p.el === el),
    closeTop() { const p = stack.at(-1); if (!p) return false; p.close(); return true; },
    closeAll(keep = () => false) { for (const p of [...stack].reverse()) if (!keep(p.el)) p.close(true); },
    // Tab goes round inside the top panel and whatever stays usable beside it
    tab(e) { const p = P.modal; if (!p) return false; const all = [...document.body.children].filter(c => !c.inert).flatMap(usable); if (!all.length) { e.preventDefault(); return true; } const i = all.indexOf(document.activeElement); if (i < 0 || (e.shiftKey ? i === 0 : i === all.length-1)) { e.preventDefault(); all[e.shiftKey ? (i < 0 ? all.length-1 : all.length-1) : 0].focus(); return true; } return false; },
  }; return P;
}
