// League of Justice UI: the night backdrop behind menus (when no fight is drawn under them).
// Nine cities on the horizon, the broken oath ring glowing above them, slow embers.
// Owner: ui.

import { h, frag } from './dom.js';
import { oathRing } from './emblem.js';

const SKYLINE_BACK = 'M0 420 V318 h40 v-22 h18 v34 h30 v-58 h22 v58 h26 v-30 h34 v40 h20 v-76 l12 -14 l12 14 v76 h30 v-36 h40 v26 h22 v-52 h16 v52 h36 v-24 h28 v34 h46 v-64 h10 v-18 h10 v18 h10 v64 h40 v-40 h36 v-40 h24 v40 h30 v-64 h18 v64 h26 v-28 h40 v38 h22 v-84 l14 -16 l14 16 v84 h34 v-46 h30 v36 h28 v-58 h18 v58 h36 v-30 h30 v40 h44 v-50 h22 v50 h38 v-20 h30 v-44 h20 v44 h34 V420 Z';
const SKYLINE_FRONT = 'M0 420 V360 h60 v-26 h30 v26 h50 v-44 h24 v44 h70 v-18 h40 v-30 h16 v30 h44 v18 h80 v-36 h20 v-20 h10 v20 h20 v36 h90 v-28 h50 v28 h60 v-52 h30 v52 h70 v-24 h40 v24 h66 v-40 h26 v40 h80 V420 Z';

export function createBackdrop() {
  const embers = h('div.bd-embers');
  for (let i = 0; i < 18; i++) {
    const e = h('i.ember');
    e.style.left = (5 + ((i * 53) % 90)) + '%';
    e.style.animationDelay = (-(i * 1.7) % 14).toFixed(1) + 's';
    e.style.animationDuration = (11 + (i % 5) * 2.3).toFixed(1) + 's';
    e.style.setProperty('--drift', ((i % 7) - 3) * 14 + 'px');
    embers.appendChild(e);
  }
  const ring = h('div.bd-ring');
  ring.appendChild(frag(oathRing({ glow: true })));
  const sky = frag(`<svg class="bd-skyline" viewBox="0 0 1280 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="${SKYLINE_BACK}" fill="#0d0b1c"/>
    <g fill="#ffcf7a" opacity="0.5">
      <rect x="92" y="290" width="3" height="3"/><rect x="214" y="270" width="3" height="3"/><rect x="505" y="284" width="3" height="3"/>
      <rect x="788" y="282" width="3" height="3"/><rect x="924" y="262" width="3" height="3"/><rect x="1108" y="296" width="3" height="3"/>
      <rect x="1180" y="312" width="3" height="3"/><rect x="330" y="300" width="3" height="3"/><rect x="640" y="300" width="3" height="3"/>
    </g>
    <path d="${SKYLINE_FRONT}" fill="#06050c"/>
  </svg>`);
  const el = h('div.layer.backdrop', h('div.bd-sky'), h('div.bd-glow'), ring, sky, embers, h('div.bd-grain'), h('div.bd-vignette'));
  return {
    el,
    set(on, name) {
      el.classList.toggle('active', !!on);
      if (name) el.dataset.for = name;
    },
  };
}
