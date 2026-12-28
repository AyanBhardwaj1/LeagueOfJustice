// Finding a way across the room and walking it. No page access in here, so Node can test it.
// solid: [[x0, z0, x1, z1]] boxes on the floor. The room runs from (0, -d) to (w, 0), any other place says its area.
import { clamp, wrap } from '../engine/math.js';
export const ROOM = { w: 24, d: 15 }, WIDE = .27;       // the walker's radius, the same one main.js pushes out of furniture
export function createFloor(solid, { area = { x0: 0, x1: ROOM.w, z0: -ROOM.d, z1: 0 }, r = WIDE, cell = .15 } = {}) {
  const { x0: ax, x1: bx, z0: az, z1: bz } = area, nx = Math.round((bx-ax)/cell), nz = Math.round((bz-az)/cell), X = i => ax+(i+.5)*cell, Z = j => az+(j+.5)*cell, room = new Float32Array(nx*nz);
  // free space around a point beyond the walker's own width; below 0 means it does not fit
  const edge = (x, z) => Math.min(x-ax-.35, bx-.4-x, bz-.35-z, z-az-.4)+.02, space = (x, z) => { let m = edge(x, z); for (const [x0, z0, x1, z1] of solid) { const q = Math.hypot(x-clamp(x, x0, x1), z-clamp(z, z0, z1))-r; if (q < m) m = q; } return m; };
  // the same for every cell of the grid, but a box only counts for the cells close to it: further away than FAR makes no difference to the way
  const FAR = .8; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) room[j*nx+i] = Math.min(FAR, edge(X(i), Z(j)));
  for (const [x0, z0, x1, z1] of solid) { const e = r+FAR, i1 = Math.min(nx-1, Math.ceil((x1+e-ax)/cell)), j1 = Math.min(nz-1, Math.ceil((z1+e-az)/cell)); for (let j = Math.max(0, Math.floor((z0-e-az)/cell)); j <= j1; j++) { const z = Z(j), dz = z-clamp(z, z0, z1); for (let i = Math.max(0, Math.floor((x0-e-ax)/cell)); i <= i1; i++) { const x = X(i), dx = x-clamp(x, x0, x1), q = Math.sqrt(dx*dx+dz*dz)-r, n = j*nx+i; if (q < room[n]) room[n] = q; } } }
  const at = (x, z) => [clamp(Math.floor((x-ax)/cell), 0, nx-1), clamp(Math.floor((z-az)/cell), 0, nz-1)], NEED = .035;
  // nearest cell somebody fits in, within `far` metres
  function near(x, z, far = 2) { const [ci, cj] = at(x, z), R = Math.ceil(far/cell); let best = -1, bd = far; for (let j = Math.max(0, cj-R); j <= Math.min(nz-1, cj+R); j++) for (let i = Math.max(0, ci-R); i <= Math.min(nx-1, ci+R); i++) { if (room[j*nx+i] < NEED) continue; const q = Math.hypot(X(i)-x, Z(j)-z); if (q < bd) { bd = q; best = j*nx+i; } } return best; }
  const clear = (a, b, need = .05) => { const l = Math.hypot(b[0]-a[0], b[1]-a[1]), n = Math.ceil(l/.06); for (let k = 0; k <= n; k++) { const t = n ? k/n : 0; if (space(a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t) < need) return false; } return true; };
  // [[x, z], ...] from one place to another, or null if there is no way
  function route(from, to, far = 1.2) {
    const s = near(from[0], from[1], 3), e = near(to[0], to[1], far); if (s < 0 || e < 0) return null; const fits = space(to[0], to[1]) >= 0, end = fits ? [...to] : [X(e%nx), Z(Math.floor(e/nx))];
    if (clear(from, end)) return [[...from], end];
    const g = new Float32Array(nx*nz).fill(Infinity), came = new Int32Array(nx*nz).fill(-1), shut = new Uint8Array(nx*nz), heap = [], ei = e%nx, ej = Math.floor(e/nx);
    const push = (n, f) => { let i = heap.push([f, n])-1; while (i) { const p = (i-1)>>1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let k = i*2+1; if (k >= heap.length) break; if (k+1 < heap.length && heap[k+1][0] < heap[k][0]) k++; if (heap[i][0] <= heap[k][0]) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return top[1]; };
    const guess = (i, j) => { const a = Math.abs(i-ei), b = Math.abs(j-ej); return Math.max(a, b)+.414*Math.min(a, b); }; g[s] = 0; push(s, 0);
    while (heap.length) { const n = pop(); if (shut[n]) continue; shut[n] = 1; if (n === e) break; const i = n%nx, j = Math.floor(n/nx);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i+di, b = j+dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const m = b*nx+a; if (shut[m] || room[m] < NEED) continue; if (di && dj && (room[j*nx+a] < NEED || room[b*nx+i] < NEED)) continue;
        const cost = g[n]+(di && dj ? 1.414 : 1)*(1+1.2*clamp(1-room[m]/.45)); if (cost < g[m]) { g[m] = cost; came[m] = n; push(m, cost+guess(a, b)); } } }       // keeping a little away from furniture costs less
    if (!shut[e]) return null; const raw = []; for (let n = e; n >= 0; n = came[n]) raw.push([X(n%nx), Z(Math.floor(n/nx))]); raw.push([...from]); raw.reverse(); raw.push(end);
    const out = [raw[0]]; let k = 0; while (k < raw.length-1) { let m = raw.length-1; while (m > k+1 && !clear(raw[k], raw[m], .09)) m--; if (m === k+1) { m = raw.length-1; while (m > k+1 && !clear(raw[k], raw[m], .03)) m--; } out.push(raw[m]); k = m; } return out;
  }
  return { space, near, route, clear, free: (x, z) => space(x, z) >= 0 };
}
export const length = path => path.slice(1).reduce((n, p, i) => n+Math.hypot(p[0]-path[i][0], p[1]-path[i][1]), 0);
// Follows a way. step() says which direction and how fast to go; the caller moves the body, so furniture still stops it.
// speed: the person's own walking speed setting, 1 is normal
export function follow(path, speed = 1) {
  const total = length(path), pace = clamp(total/2.4, 2.6, 6.2)*speed; let seg = 0, best = total, slow = 0;
  const point = (from, i, more) => { let p = from; for (let k = i+1; k < path.length; k++) { const l = Math.hypot(path[k][0]-p[0], path[k][1]-p[1]); if (l >= more) { const t = more/l; return [p[0]+(path[k][0]-p[0])*t, p[1]+(path[k][1]-p[1])*t]; } more -= l; p = path[k]; } return path.at(-1); };
  return { total, path, end: path.at(-1),
    step(x, z, dt) {
      while (seg < path.length-2) { const a = path[seg], b = path[seg+1], l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, u = ((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l; if (u > l-.12 || Math.hypot(b[0]-x, b[1]-z) < .16) seg++; else break; }
      const a = path[seg], b = path[seg+1] ?? a, l = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1, u = clamp(((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/(l*l)), on = [a[0]+(b[0]-a[0])*u, a[1]+(b[1]-a[1])*u];
      const left = Math.hypot(b[0]-on[0], b[1]-on[1])+length(path.slice(seg+1)), gap = Math.hypot(path.at(-1)[0]-x, path.at(-1)[1]-z), aim = point(on, seg, .42), look = point(on, seg, 1.5), dx = aim[0]-x, dz = aim[1]-z, d = Math.hypot(dx, dz) || 1, v = Math.min(pace, Math.sqrt(2*7*Math.max(left, gap))+.15);
      if (left < best-.02) { best = left; slow = 0; } else slow += dt;
      return { vx: dx/d*v, vz: dz/d*v, face: Math.hypot(look[0]-x, look[1]-z) > .5 ? Math.atan2(look[0]-x, look[1]-z) : null, left: Math.max(left, gap), done: gap < .09 || (left < .2 && slow > .35), stuck: slow > 1.4 };
    } };
}
// Where to stand to talk to somebody at a desk and see their screens: beside or behind the chair, wherever there is room.
export function standAt(desk, floor) { const s = desk.seat, a = desk.yaw+Math.PI; for (const [da, r] of [[2.5, 1.25], [-2.5, 1.25], [Math.PI, 1.35], [2, 1.3], [-2, 1.3], [2.6, 1], [-2.6, 1], [Math.PI, .95], [1.6, 1.05], [-1.6, 1.05]]) { const x = s[0]+Math.sin(a+da)*r, z = s[2]+Math.cos(a+da)*r; if (x > .6 && x < 23.4 && z < -.6 && z > -14.4 && floor.space(x, z) >= .01) return { x, z, yaw: Math.atan2(s[0]-x, s[2]-z), pitch: -.12 }; } return null; }
export const turn = (yaw, to, k) => wrap(yaw+wrap(to-yaw)*k);
