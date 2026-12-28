// Simple parts from which the known towers and bridges are put together. All in metres; x and z on the ground, y up from the street.
// Every part ends up in one mesh per city (19 numbers a corner), every cable and mast in one list of lines, every lamp in one list of dots.
const PI = Math.PI;
export const rect = (w, d = w) => [[-w/2, -d/2], [w/2, -d/2], [w/2, d/2], [-w/2, d/2]];
export const cut = (w, d, c, e = c) => [[-w/2+c, -d/2], [w/2-c, -d/2], [w/2, -d/2+e], [w/2, d/2-e], [w/2-c, d/2], [-w/2+c, d/2], [-w/2, d/2-e], [-w/2, -d/2+e]];      // corners cut off
export const ngon = (n, r, turn = 0, q = 1) => Array.from({ length: n }, (_, i) => { const a = turn+i/n*2*PI; return [Math.cos(a)*r, Math.sin(a)*r*q]; });
export const map = (p, f) => Object.assign(p.map(f), { soft: p.soft });
export const soft = p => Object.assign(p, { soft: true });
export const round = (r, q = 1, n = 28) => soft(ngon(n, r, 0, q));
export const pill = (w, d, r, n = 5) => soft([[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([x, z], k) => Array.from({ length: n+1 }, (_, i) => { const a = -PI/2+k*PI/2+i/n*PI/2; return [x*(w/2-r)+Math.cos(a)*r, z*(d/2-r)+Math.sin(a)*r]; })));      // rounded corners

export function builder(rnd) {
  const V = [], I = [], lines = [], lamps = [], spots = []; let ox = 0, oz = 0, oy = 0, c = 1, s = 0, st = {};
  const wx = (x, z) => ox+c*x+s*z, wz = (x, z) => oz-s*x+c*z;
  const vert = (x, y, z, nx, ny, nz, u, v, w, y0, h, m) => { V.push(wx(x, z), oy+y, wz(x, z), c*nx+s*nz, ny, -s*nx+c*nz, u, v, st.k, st.seed, st.lit, st.crown, st.c[0], st.c[1], st.c[2], w, oy+y0, h, m); return V.length/19-1; };
  const nrm = (a, b, d) => { const p = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], q = [d[0]-a[0], d[1]-a[1], d[2]-a[2]], n = [p[1]*q[2]-p[2]*q[1], p[2]*q[0]-p[0]*q[2], p[0]*q[1]-p[1]*q[0]], l = Math.hypot(...n); return l < 1e-6 ? null : n.map(e => e/l); };
  const turn = p => { let t = 0; p.forEach((e, i) => { const q = p[(i+1)%p.length]; t += e[0]*q[1]-e[1]*q[0]; }); return t; };          // which way round the corners go
  const around = p => p.reduce((t, e, i) => t+Math.hypot(e[0]-p[(i+1)%p.length][0], e[1]-p[(i+1)%p.length][1]), 0);
  const B = { V, I, lines, lamps, spots,
    // stand here: x, z on the map, turned by `rot`; what follows is measured from there
    at(x, z, rot = 0, y = 0) { ox = x; oz = z; oy = y; c = Math.cos(rot); s = Math.sin(rot); st = { k: 0, c: [.10, .13, .16], lit: 1, seed: rnd(), crown: 0 }; return B; },
    // surface: kind 0 glass wall, 1 stone with windows, 2 bands, 3 upright piers, 4 flats with balconies, 5 plain, 12 lantern, 13 bright metal
    mat(k, col, o = {}) { st = { ...st, k, c: col ?? st.c, crown: 0, lit: k === 5 || k === 13 ? 0 : 1, ...o }; return B; },
    // rings of corners [height, corners], joined from bottom to top
    loft(rings, { cap = true } = {}) {
      const n = rings[0][1].length, y0 = rings[0][0], y1 = rings.at(-1)[0], h = Math.max(y1-y0, .1), big = rings.reduce((a, r) => around(r[1]) > around(a) ? r[1] : a, rings[0][1]), dir = turn(big) > 0 ? 1 : -1, per = [0]; for (let i = 0; i < n; i++) per.push(per[i]+Math.hypot(big[(i+1)%n][0]-big[i][0], big[(i+1)%n][1]-big[i][1]));
      if (rings[0][1].soft) { const row = rings.map(([y, p], j) => { const lo = rings[Math.max(j-1, 0)], hi = rings[Math.min(j+1, rings.length-1)]; return Array.from({ length: n+1 }, (_, i) => { const e = p[i%n], a = big[(i+n-1)%n], b = big[(i+1)%n], l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, nx = (b[1]-a[1])*dir/l, nz = -(b[0]-a[0])*dir/l, g = hi[1][i%n], f = lo[1][i%n], ny = -((g[0]-f[0])*nx+(g[1]-f[1])*nz)/Math.max(hi[0]-lo[0], .01), k = Math.hypot(1, ny); return vert(e[0], y, e[1], nx/k, ny/k, nz/k, per[i], oy+y, per[n], y0, h, 9); }); });
        for (let j = 0; j < rings.length-1; j++) for (let i = 0; i < n; i++) I.push(row[j][i], row[j][i+1], row[j+1][i], row[j][i+1], row[j+1][i+1], row[j+1][i]); }
      else for (let j = 0; j < rings.length-1; j++) { const [ya, p] = rings[j], [yb, q] = rings[j+1]; for (let i = 0; i < n; i++) { const k = (i+1)%n, a = [p[i][0], ya, p[i][1]], b = [p[k][0], ya, p[k][1]], d = [q[i][0], yb, q[i][1]], e = [q[k][0], yb, q[k][1]], w = per[i+1]-per[i]; if (w < .05) continue;
        const T = Math.hypot(a[0]+e[0], a[2]+e[2]) >= Math.hypot(b[0]+d[0], b[2]+d[2]) ? [[a, b, e], [a, e, d]] : [[a, b, d], [b, e, d]];          // the fold that points outwards
        for (const t of T) { let g = nrm(...t); if (!g) continue; if (dir > 0) g = [-g[0], -g[1], -g[2]]; I.push(...t.map(v => vert(...v, ...g, v === a || v === d ? 0 : w, oy+v[1], w, y0, h, 9))); } } }
      if (cap) B.cap(rings.at(-1)[1], y1, y0, h); return B; },
    cap(p, y, y0 = 0, h = 1) { const n = p.length, cx = p.reduce((t, e) => t+e[0], 0)/n, cz = p.reduce((t, e) => t+e[1], 0)/n, m = Math.min(...p.map(e => Math.hypot(e[0]-cx, e[1]-cz))); if (m < .4) return B; const keep = st; if (![5, 8, 12, 13].includes(st.k)) st = { ...st, crown: 0 }; const o = vert(cx, y, cz, 0, 1, 0, 0, 0, m, y0, h, m), r = p.map(e => vert(e[0], y, e[1], 0, 1, 0, e[0]-cx, e[1]-cz, m, y0, h, m)); for (let i = 0; i < n; i++) I.push(o, r[i], r[(i+1)%n]); st = keep; return B; },
    // straight, tapered (top = share of the foot), twisted (radians) or bent (f(t) gives [scale x, scale z, turn, dx, dz])
    up(p, y0, y1, { top = 1, topz = top, twist = 0, seg = 1, f, cap = true, dx = 0, dz = 0 } = {}) { if (twist && seg === 1) seg = 18; const rings = []; for (let j = 0; j <= seg; j++) { const t = j/seg, [a, b, r = 0, x = 0, z = 0] = f ? f(t) : [1+(top-1)*t, 1+(topz-1)*t, twist*t], q = Math.cos(r), w = Math.sin(r); rings.push([y0+(y1-y0)*t, map(p, ([X, Z]) => [(X*q+Z*w)*a+x+dx, (-X*w+Z*q)*b+z+dz])]); } return B.loft(rings, { cap }); },
    box(w, d, y0, y1, x = 0, z = 0) { return B.up(rect(w, d), y0, y1, { dx: x, dz: z }); },
    // setbacks: [width, depth, up to height, shift x, shift z], each on top of the one before
    steps(list, y = 0, x = 0, z = 0) { for (const [w, d, t, dx = 0, dz = 0] of list) { B.box(w, d, y, t, x+dx, z+dz); y = t; } return B; },
    point(p, y0, y1, dx = 0, dz = 0) { return B.loft([[y0, map(p, e => [e[0]+dx, e[1]+dz])], [y1, map(p, () => [dx, dz])]], { cap: false }); },
    // walls up to a roof that leans: f(x, z) is the height of the roof there. The walls keep their surface, the roof is plain unless it is glass
    lean(p, y0, f, roof) { const n = p.length, hi = p.map(e => f(e[0], e[1])), keep = st, dir = turn(p) > 0 ? 1 : -1, top = Math.max(...hi); for (let i = 0; i < n; i++) { const k = (i+1)%n, w = Math.hypot(p[k][0]-p[i][0], p[k][1]-p[i][1]), g = [(p[k][1]-p[i][1])/w*dir, 0, -(p[k][0]-p[i][0])/w*dir], F = [[p[i][0], y0, p[i][1], 0], [p[k][0], y0, p[k][1], w], [p[k][0], hi[k], p[k][1], w], [p[i][0], hi[i], p[i][1], 0]].map(([x, y, z, u]) => vert(x, y, z, ...g, u, oy+y, w, y0, top-y0, 9)); I.push(F[0], F[1], F[2], F[0], F[2], F[3]); }
      let g = nrm(...[0, 1, 2].map(i => [p[i][0], hi[i], p[i][1]])) ?? [0, 1, 0]; if (g[1] < 0) g = g.map(e => -e); if (roof) st = { ...st, ...roof }; else if (st.k !== 0 && st.k !== 13) st = { ...st, k: 5 }; const r = p.map((e, i) => vert(e[0], hi[i], e[1], ...g, e[0], oy+hi[i], 30, y0, top-y0, 9)); for (let i = 1; i < n-1; i++) I.push(r[0], r[i], r[i+1]); st = keep; return B; },
    // half a ball, or a bulb of any outline f(t) -> share of the radius
    dome(r, y0, y1, f = t => Math.sqrt(Math.max(1-t*t, 0)), x = 0, z = 0, q = 1) { const S = 8; return B.loft(Array.from({ length: S+1 }, (_, j) => { const t = Math.sin(j/S*PI/2), w = Math.max(f(t), 0); return [y0+(y1-y0)*t, map(round(r, q, 20), e => [e[0]*w+x, e[1]*w+z])]; }), { cap: false }); },
    ball(r, y, x = 0, z = 0) { return B.loft(Array.from({ length: 13 }, (_, j) => { const a = -PI/2+j/12*PI; return [y+Math.sin(a)*r, map(round(r, 1, 22), e => [e[0]*Math.cos(a)+x, e[1]*Math.cos(a)+z])]; }), { cap: false }); },
    // a flat road or deck along world points [x, z, y]
    strip(pts, half, id, side = 2, edgeCol = [.16, .155, .15]) { let u = 0; const keep = [ox, oz, oy, c, s]; ox = oz = oy = 0; c = 1; s = 0; const edge = (j, o) => { const a = pts[j-1] ?? pts[j], b = pts[j+1] ?? pts[j], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1; return [pts[j][0]-(b[1]-a[1])/L*o, pts[j][2], pts[j][1]+(b[0]-a[0])/L*o]; };
      for (let i = 0; i < pts.length-1; i++) { const l = Math.hypot(pts[i+1][0]-pts[i][0], pts[i+1][1]-pts[i][1]) || 1, dx = (pts[i+1][0]-pts[i][0])/l, dz = (pts[i+1][1]-pts[i][1])/l; st = { ...st, k: 8, seed: id, c: [dx, 0, dz], lit: 0, crown: 0 };
        const F = [[edge(i, -half), u, -half], [edge(i+1, -half), u+l, -half], [edge(i+1, half), u+l, half], [edge(i, half), u, half]].map(([p, a, b]) => vert(...p, 0, 1, 0, a, b, half, 0, 1, half)); I.push(F[0], F[1], F[2], F[0], F[2], F[3]);
        if (side) { st = { ...st, k: 5, c: edgeCol }; for (const g of [-1, 1]) { const a = edge(i, half*g), b = edge(i+1, half*g), E = [[a, 0, 0], [b, l, 0], [b, l, -side], [a, 0, -side]].map(([p, uu, d]) => vert(p[0], p[1]+d, p[2], -dz*g, 0, dx*g, uu, p[1]+d, l, 0, 1, 9)); I.push(E[0], E[1], E[2], E[0], E[2], E[3]); } } u += l; }
      [ox, oz, oy, c, s] = keep; return B; },
    // thin things: from, to, thickness at both ends, colour, how much of it shines at night
    line(a, b, w = .5, w2 = w, col = [.16, .16, .165], glow = 0) { lines.push(wx(a[0], a[2]), oy+a[1], wz(a[0], a[2]), w, wx(b[0], b[2]), oy+b[1], wz(b[0], b[2]), w2, ...col, glow); return B; },
    mast(y0, y1, w = 1.2, w2 = .3, x = 0, z = 0, col, glow = 0) { return B.line([x, y0, z], [x, y1, z], w, w2, col, glow).beacon(x, y1+.5, z); },
    beacon(x, y, z, size = 7) { lamps.push(wx(x, z), oy+y, wz(x, z), size, 5, .35, .18, .2+rnd()*.9); return B; },
    lamp(x, y, z, size, r, g, b, blink = 0) { lamps.push(wx(x, z), oy+y, wz(x, z), size, r, g, b, blink); return B; },
    // keep the made-up neighbours this far away
    spot(r) { spots.push([ox, oz, r]); return B; },
  };
  return B;
}

// ---- bridges. a and b are the ends of the deck [x, z] on the map, `towers` are shares of the way, `y` the height of the deck.
// kind: hang (cables between towers), stay (straight cables), arch, truss (steel frame), beam
export function bridge(B, { kind = 'hang', a, b, y = 45, half = 13, towers = [.25, .75], top = 150, col = [.30, .31, .33], id = 900, ends = .12, piers = 0, glow = .5, legs = 2, gap = 0, side = 3, sideCol }) {
  const L = Math.hypot(b[0]-a[0], b[1]-a[1]), dx = (b[0]-a[0])/L, dz = (b[1]-a[1])/L, at = (t, o = 0) => [a[0]+(b[0]-a[0])*t-dz*o, a[1]+(b[1]-a[1])*t+dx*o], rot = -Math.atan2(dz, dx), dy = t => Math.max(y*Math.min(1, t/ends, (1-t)/ends), 1.2), P = (t, h, o = 0) => { const p = at(t, o); return [p[0], h, p[1]]; };
  const deck = g => Array.from({ length: 25 }, (_, i) => [...at(i/24), Math.max(dy(i/24)-g, 1)]), w = [-half-.5, half+.5], put = (t, f) => { const [x, z] = at(t); B.at(x, z, rot).mat(5, col); f(); };
  B.at(0, 0).strip(deck(0), half, id, side, sideCol); if (gap) B.strip(deck(gap), half*.9, id+3, 2);
  const n0 = piers || Math.floor(L/90); for (let i = 1; i < n0; i++) { const t = i/n0; if (kind !== 'beam' && t > towers[0]-(towers[1]-towers[0])*(kind === 'stay' ? .5 : 0) && t < towers.at(-1)+(kind === 'stay' ? .2 : 0)) continue; put(t, () => B.box(3, half*1.6, -2, dy(t)-2)); }
  if (kind === 'hang') { for (const t of towers) put(t, () => { for (const z of w) B.steps([[6, 5, y], [5, 4.4, (y+top)/2], [4, 3.8, top]], -2, 0, z); for (const h of [y-6, y+(top-y)*.36, y+(top-y)*.68, top-5]) B.box(3.4, half*2, h, h+4.5); B.beacon(0, top+2, 0, 9); }); B.at(0, 0);
    const K = [[ends*.4, dy(ends*.4)], ...towers.map(t => [t, top]), [1-ends*.4, dy(1-ends*.4)]]; for (let k = 0; k < K.length-1; k++) { const [t0, h0] = K[k], [t1, h1] = K[k+1], mid = k > 0 && k < K.length-2, n = Math.max(6, Math.round((t1-t0)*L/40)), low = dy((t0+t1)/2)+5, c = t => { const q = (t-t0)/(t1-t0); return mid ? low+(top-low)*(2*q-1)**2 : h0+(h1-h0)*q-4*q*(1-q)*Math.abs(h1-h0)*.18; };
      for (const z of w) for (let i = 0; i < n; i++) { const A = t0+(t1-t0)*i/n, C = t0+(t1-t0)*(i+1)/n; B.line(P(A, c(A), z), P(C, c(C), z), .55, .55, col, glow*.3); if (i) { B.line(P(A, c(A), z), P(A, dy(A), z), .12, .12, col); if (glow) { const p = P(A, c(A)+.7, z); B.lamp(...p, 3, 2.2*glow, 1.9*glow, 1.4*glow); } } } } }
  if (kind === 'stay') for (const t of towers) { put(t, () => { for (const z of legs > 1 ? w : [0]) B.up(rect(7, 6), -2, top, { top: .5, dz: z }); B.beacon(0, top+2, 0, 9); }); const span = Math.min(...towers.map(q => q === t ? 9 : Math.abs(q-t)/2), t, 1-t)*.94; B.at(0, 0); for (const z of w) for (let i = 1; i <= 10; i++) for (const g of [-1, 1]) B.line(P(t, top-(10-i)*(top-y)*.045, legs > 1 ? z : 0), P(t+g*span*i/10, dy(t+g*span*i/10), z), .22, .22, [.55, .55, .55], glow*.4); }
  if (kind === 'arch') { const [t0, t1] = towers, n = 26, h = t => 4*(t-t0)*(t1-t)/(t1-t0)**2*(top-2), k = t => legs > 1 ? 1 : 1-h(t)/top; B.at(0, 0); for (const z of legs ? w : [0]) for (let i = 0; i < n; i++) { const A = t0+(t1-t0)*i/n, C = t0+(t1-t0)*(i+1)/n; B.line(P(A, h(A), z*k(A)), P(C, h(C), z*k(C)), 2.6, 2.6, col, glow); if (h(A) > y) for (const zz of legs ? [z] : w) B.line(P(A, h(A), z*k(A)), P(A, y, zz), .16, .16, col); } }
  if (kind === 'truss') { const n = Math.round(L/22), hh = t => Math.max(...towers.map(q => (top-y)*Math.max(.3, 1-Math.abs(t-q)/.11))); B.at(0, 0); for (const z of w) for (let i = 0; i < n; i++) { const A = i/n, C = (i+1)/n, u = dy(A), v = dy(C); if (A < ends || C > 1-ends) continue; B.line(P(A, u+hh(A), z), P(C, v+hh(C), z), 1.1, 1.1, col).line(P(A, u, z), P(A, u+hh(A), z), .7, .7, col).line(P(A, i%2 ? u : u+hh(A), z), P(C, i%2 ? v+hh(C) : v, z), .7, .7, col); }
    for (const t of towers) put(t, () => { for (const z of w) B.box(4, 4, -2, top, 0, z).point(rect(4), top, top+12, 0, z); }); }
  return B;
}
