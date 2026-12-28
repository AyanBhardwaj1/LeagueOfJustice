// League of Justice UI: tiny DOM helpers. Used while building screens (outside a round).
// Owner: ui.

/**
 * h('div.card.big', { onclick, 'data-id': 'x', text: 'Hello' }, child, 'text', [more])
 * Tag may carry .classes; attrs may be omitted.
 */
export function h(tag, attrs, ...kids) {
  let cls = '';
  const dot = tag.indexOf('.');
  if (dot >= 0) { cls = tag.slice(dot + 1).replace(/\./g, ' '); tag = tag.slice(0, dot) || 'div'; }
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  if (attrs) {
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'text') el.textContent = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'class') el.className = (el.className ? el.className + ' ' : '') + v;
      else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}

/** A Text node we can update with .nodeValue (no new nodes, no layout read). */
export function txt(s = '') { return document.createTextNode(s); }

/** Parse SVG/HTML markup into a single element. */
export function frag(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
