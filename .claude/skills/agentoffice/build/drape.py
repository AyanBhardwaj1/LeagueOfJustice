"""Clothes that really hang: a loose shell round the body is let go in Blender's cloth solver, so the folds at elbows, armpits and waist are its own."""
import bpy, numpy as np
from figure import V, length

Z = lambda v: np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)      # y up to z up
Yup = lambda v: np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
def _obj(name, v, f):
    me = bpy.data.meshes.new(name); me.from_pydata(Z(np.asarray(v)).tolist(), [], [list(map(int, q)) for q in f]); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def _read(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); v = np.empty(len(m.vertices)*3); m.vertices.foreach_get('co', v); f = [tuple(p.vertices) for p in m.polygons]; e.to_mesh_clear(); return Yup(v.reshape(-1, 3)), f
def quads(field, lo, hi, step):
    """Even quads over a closed shape: one vertex per grid cell the surface crosses, one quad per crossed grid edge."""
    lo = np.array(lo, float); n = np.ceil((np.array(hi)-lo)/step).astype(int)+1; vol = np.empty(n, np.float32); Y, Z_ = np.meshgrid(lo[1]+np.arange(n[1])*step, lo[2]+np.arange(n[2])*step, indexing='ij')
    for i in range(n[0]): vol[i] = field(np.stack([np.full_like(Y, lo[0]+i*step), Y, Z_], -1))
    s = vol < 0; P = np.zeros((*(n-1), 3)); C = np.zeros(n-1); f = []
    for a in range(3):                                        # crossings along each axis feed the four cells round that edge
        b, c = (a+1) % 3, (a+2) % 3; A = np.moveaxis(vol, a, 0); x = np.argwhere(np.moveaxis(s, a, 0)[1:] != np.moveaxis(s, a, 0)[:-1]); r = [q for q in range(3) if q != a]; e = np.empty_like(x); e[:, a] = x[:, 0]; e[:, r[0]], e[:, r[1]] = x[:, 1], x[:, 2]; k = tuple(e.T); g = e.copy(); g[:, a] += 1; d0, d1 = vol[k], vol[tuple(g.T)]; p = e.astype(float); p[:, a] += d0/(d0-d1); ok = (e[:, b] > 0) & (e[:, c] > 0) & (e[:, b] < n[b]-1) & (e[:, c] < n[c]-1); e, p, d0 = e[ok], p[ok], d0[ok]; Q = []
        for u, w in ((-1, -1), (0, -1), (0, 0), (-1, 0)): h = e.copy(); h[:, b] += u; h[:, c] += w; np.add.at(P, tuple(h.T), p); np.add.at(C, tuple(h.T), 1); Q.append(np.ravel_multi_index(h.T, n-1))
        Q = np.stack(Q, 1); Q[d0 > 0] = Q[d0 > 0][:, ::-1]; f.append(Q)
    f = np.concatenate(f); u, f = np.unique(f, return_inverse=True); return lo+(P.reshape(-1, 3)[u]/C.ravel()[u][:, None])*step, f.reshape(-1, 4)
def prune(v, f):
    u = np.unique(f); m = np.zeros(len(v), int); m[u] = np.arange(len(u)); return v[u], m[f]
def drape(v, f, pin, body, frames=26, grow=.07, bend=.6, stiff=12., mass=.25, gap=.004, quality=5, damp=2., selfhit=True):
    """v, f: quads. pin: 0..1 per vertex. body: (vertices, triangles) to rest on."""
    sc = bpy.context.scene; sc.frame_start, sc.frame_end = 1, frames+1; sc.gravity = (0, 0, -9.81); b = _obj('body', *body); b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = gap; b.collision.cloth_friction = 12
    o = _obj('cloth', v, [q if q[2] != q[3] else q[:3] for q in f.tolist()]); g = o.vertex_groups.new(name='pin'); w = np.round(np.clip(pin, 0, 1)*20).astype(int)
    for i in range(1, 21): j = np.where(w == i)[0]; len(j) and g.add(j.tolist(), i/20, 'REPLACE')
    c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings; s.quality = quality; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff*.4; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = s.shear_damping = damp; s.air_damping = 2.; s.shrink_min = -grow; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1.; k = c.collision_settings; k.distance_min = gap; k.collision_quality = 2; k.use_self_collision = selfhit; k.self_distance_min = .004; c.point_cache.frame_start, c.point_cache.frame_end = 1, frames+1
    for i in range(1, frames+2): sc.frame_set(i)
    r, _ = _read(o); sc.frame_set(1); bpy.data.objects.remove(o); bpy.data.objects.remove(b); return r
def smooth(v, f, it=2, k=.5):
    e = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 3]], f[:, [3, 0]]]); e = np.concatenate([e, e[:, ::-1]]); n = np.zeros(len(v)); np.add.at(n, e[:, 0], 1)
    for _ in range(it): a = np.zeros_like(v); np.add.at(a, e[:, 0], v[e[:, 1]]); v = v+(a/np.maximum(n, 1)[:, None]-v)*k
    return v
