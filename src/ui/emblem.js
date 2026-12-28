// League of Justice UI: the broken oath ring (nine points, one crack), as inline SVG markup.
// Same geometry as docs/readme/banner.svg. Built once per screen, never inside a round.
// Owner: ui.

let uid = 0;

/**
 * @param {object} o
 *   o.core  true: draw the dark core with the gold crest (logo use). false: open centre (timer use).
 *   o.glow  true: soft ember glow under the ring.
 *   o.cls   extra class on the <svg>
 */
export function oathRing(o = {}) {
  const id = 'oath' + (++uid);
  const pts = [];
  for (let k = 0; k < 9; k++) {
    const a = (-90 + k * 40) * Math.PI / 180;
    const tx = Math.cos(a) * 122, ty = Math.sin(a) * 122;
    const bx = Math.cos(a) * 103, by = Math.sin(a) * 103;
    const nx = -Math.sin(a) * 7.5, ny = Math.cos(a) * 7.5;
    pts.push(`<polygon class="pt pt${k}" points="${f(tx)},${f(ty)} ${f(bx + nx)},${f(by + ny)} ${f(bx - nx)},${f(by - ny)}"/>`);
  }
  const crack = 'M 18 -108 L 6 -60 L 24 -34 L 2 6 L 30 40 L 14 78 L 40 112';
  return `<svg class="oath-ring ${o.cls || ''}" viewBox="-130 -130 260 260" aria-hidden="true">
  <defs>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" style="stop-color:var(--ring-hi,#fff1c9)"/>
      <stop offset="0.45" style="stop-color:var(--ring-mid,#f3b54a)"/>
      <stop offset="1" style="stop-color:var(--ring-lo,#a8521c)"/>
    </linearGradient>
    <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e9eef7"/><stop offset="1" stop-color="#7d8aa6"/>
    </linearGradient>
  </defs>
  ${o.glow ? `<circle r="96" fill="none" stroke="#ff7a3d" stroke-width="16" opacity="0.28" class="ring-glow"/>` : ''}
  <g fill="none" stroke="url(#${id}g)" stroke-width="7" stroke-linecap="round" class="ring-arcs">
    <path d="M -10 -95.5 A 96 96 0 1 0 22 93.4"/>
    <path d="M 34 -89.8 A 96 96 0 0 1 58 76.2"/>
  </g>
  <g fill="url(#${id}g)" class="ring-points">${pts.join('')}</g>
  <path d="${crack}" fill="none" stroke="#fff3d6" stroke-width="3" stroke-linejoin="bevel" class="ring-crack"/>
  ${o.core ? `<circle r="30" fill="#140d1e" stroke="url(#${id}s)" stroke-width="3"/>
  <path d="M -12 -14 L 0 -22 L 12 -14 L 12 6 L 0 20 L -12 6 Z" fill="url(#${id}g)"/>` : ''}
</svg>`;
}

/** A small nine-point seal (round marks). */
export function sealMarkup() {
  let d = '';
  for (let k = 0; k < 18; k++) {
    const a = (-90 + k * 20) * Math.PI / 180;
    const r = k % 2 === 0 ? 10 : 6.2;
    d += (k === 0 ? 'M' : 'L') + f(Math.cos(a) * r) + ' ' + f(Math.sin(a) * r) + ' ';
  }
  return `<svg class="seal-svg" viewBox="-12 -12 24 24" aria-hidden="true"><path d="${d}Z"/></svg>`;
}

function f(v) { return (Math.round(v * 10) / 10).toString(); }
