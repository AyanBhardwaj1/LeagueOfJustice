// Leaning in to a screen: where the camera goes, which screen you are looking at, and where that screen lands on the page.
import { v3, clamp } from '../engine/math.js';
const FOV = .80, tall = (fov, asp) => asp < 1 ? Math.min(1.5, fov*1.18) : fov;       // same widening as the walking camera
export const facing = s => v3.norm(v3.cross(s.ux, s.uy));       // the way a screen looks into the room
export function rayTo(cam, fv, asp, nx, ny) { const f = [Math.sin(cam.yaw)*Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw)*Math.cos(cam.pitch)], z = v3.mul(f, -1), x = v3.norm(v3.cross([0, 1, 0], z)), y = v3.cross(z, x), k = Math.tan(fv/2); return v3.norm(v3.add(f, v3.add(v3.mul(x, nx*k*asp), v3.mul(y, ny*k)))); }
// Nearest screen the ray meets from its front: {s, u, v, d}, u and v from the top left corner
export function hit(eye, dir, list, max) { let best = null; for (const s of list) { if (!s.look) continue; const n = facing(s), c = v3.dot(dir, n); if (c > -.08) continue; const to = v3.sub(s.c, eye), d = v3.dot(to, n)/c; if (d <= 0 || d > (best?.d ?? max)) continue; const q = v3.sub(v3.mad(eye, dir, d), s.c), u = v3.dot(q, s.ux)/v3.dot(s.ux, s.ux), v = v3.dot(q, s.uy)/v3.dot(s.uy, s.uy); if (Math.abs(u) > 1.04 || Math.abs(v) > 1.04) continue; best = { s, d, u: clamp(u*.5+.5), v: clamp(.5-v*.5) }; } return best; }
// The screen you are standing in front of, if any. Generous: turning roughly towards it is enough.
export function ahead(eye, dir, list) { let best = null, score = .80; for (const s of list) { if (!s.look) continue; const wall = s.kind === 'over', to = v3.sub(s.c, eye), d = v3.len(to); if (d > (wall ? 5.5 : 2.5) || v3.dot(v3.mul(to, -1/d), facing(s)) < .12) continue; const c = v3.dot(to, dir)/d-(wall ? .02 : 0); if (c > score) { score = c; best = s; } } return best; }
// Camera straight in front of the screen, near enough that it fills the view. On a tall phone the panel takes the whole page instead.
export function pose(s, W, H) {
  const asp = W/H, w = v3.len(s.ux)*2, h = v3.len(s.uy)*2, n = facing(s), fv = tall(FOV, asp), k = Math.tan(fv/2), wall = s.kind === 'over', fit = Math.max(h/2/(k*(wall ? .92 : .93)), w/2/(k*asp*(wall ? .97 : .955))), wide = w/2/(fit*k*asp)*W, sheet = !wall && (wide < 760 || h/2/(fit*k)*H < 400), d = sheet ? h/2/(k*1.25) : fit;
  const rw = w/2/(d*k*asp)*W, rh = h/2/(d*k)*H; return { p: v3.mad(s.c, n, d), n, yaw: Math.atan2(-n[0], -n[2]), pitch: 0, fov: FOV, sheet, rect: { x: (W-rw)/2, y: (H-rh)/2, w: rw, h: rh } };
}
// The way there: up and over the shoulder, then down in front of the glass, so nobody's head is in the way.
export function path(from, to, k, wall) { const mid = wall ? v3.mix(from, to.p, .5) : v3.add(v3.mad(to.p, to.n, .42), [0, .46, 0]), a = (1-k)*(1-k), b = 2*k*(1-k), c = k*k; return [0, 1, 2].map(i => a*from[i]+b*mid[i]+c*to.p[i]); }
