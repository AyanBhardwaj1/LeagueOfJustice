"""Turns a signed distance field into a clean triangle mesh: narrow-band marching cubes in bricks (so a whole body at a
millimetre stays within memory), welding, small-piece removal, and mesh helpers (normals, adjacency, smoothing)."""
import numpy as np
from skimage import measure
from sdf import V, length, grad

def band_mesh(f, lo, hi, h, up=4, lip=1.6, brick=6, verbose=False):
    """Marching cubes of f at step h inside [lo, hi]. f is sampled on a coarse grid (h*up) first, and exactly only near the surface."""
    lo, hi = V(*lo), V(*hi); H = h*up; n = np.ceil((hi-lo)/H).astype(int)+1
    ax = [lo[i]+np.arange(n[i])*H for i in range(3)]; C = np.empty(n, np.float32); Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij'); YZ = np.stack([Y.ravel(), Z.ravel()], 1)
    for i, x in enumerate(ax[0]): C[i] = f(np.concatenate([np.full((len(YZ), 1), x), YZ], 1)).reshape(Y.shape)
    near = np.abs(C) < H*lip; verts, tris, nvert = [], [], 0; F = brick*up
    for bi in range(0, n[0]-1, brick):
        for bj in range(0, n[1]-1, brick):
            for bk in range(0, n[2]-1, brick):
                sl = (slice(bi, min(bi+brick, n[0]-1)+1), slice(bj, min(bj+brick, n[1]-1)+1), slice(bk, min(bk+brick, n[2]-1)+1))
                cb = C[sl]
                if not near[sl].any() or (cb.min() > 0 or cb.max() < 0) and np.abs(cb).min() > H*lip: continue
                m = [(s.stop-s.start-1)*up+1 for s in sl]; o = np.array([bi, bj, bk])*up
                idx = [np.minimum((np.arange(m[k])+up//2)//up, sl[k].stop-sl[k].start-1) for k in range(3)]; g = np.ix_(*idx)
                vol = cb[g].astype(np.float64); nr = near[sl][g]; q = np.argwhere(nr)
                if len(q): vol[q[:, 0], q[:, 1], q[:, 2]] = f(lo+(q+o)*h)
                if vol.min() > 0 or vol.max() < 0: continue
                try: v, t, *_ = measure.marching_cubes(vol, 0, spacing=(h, h, h), allow_degenerate=False)
                except (RuntimeError, ValueError): continue
                verts.append(v+lo+o*h); tris.append(t+nvert); nvert += len(v)
    if not verts: return np.zeros((0, 3)), np.zeros((0, 3), int)
    v = np.concatenate(verts); t = np.concatenate(tris); v, t = weld(v, t, h*1e-3)
    # marching cubes winds by the volume's axes; make normals point out (along +grad)
    j = np.arange(0, len(t), max(1, len(t)//400)); a, b, c = v[t[j]].transpose(1, 0, 2)
    if (np.cross(b-a, c-a)*grad(f, a, h*.5)).sum() < 0: t = t[:, ::-1]
    if verbose: print(f'  mc {len(t)} tris at {h*1000:.2f} mm', flush=True)
    return v, t

def weld(v, t, eps):
    k = np.round(v/eps).astype(np.int64); u, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel()
    nv = np.zeros((len(u), 3)); np.add.at(nv, inv, v); cnt = np.bincount(inv, minlength=len(u)); nv /= cnt[:, None]
    t = inv[t]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return nv, t[ok]

def compact(v, t, *attrs):
    used = np.unique(t); m = np.full(len(v), -1); m[used] = np.arange(len(used)); out = [v[used], m[t]] + [a[used] for a in attrs]; return out

def components(t, nv):
    """Connected component label per vertex."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]]]); g = coo_matrix((np.ones(len(e), np.int8), (e[:, 0], e[:, 1])), shape=(nv, nv)); return connected_components(g, directed=False)[1]

def keep_big(v, t, min_tris=200):
    lab = components(t, len(v)); tl = lab[t[:, 0]]; u, c = np.unique(tl, return_counts=True); ok = np.isin(tl, u[c >= min_tris]); return compact(v, t[ok])

def vnormals(v, t):
    f = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); n = np.zeros_like(v)
    for i in range(3): np.add.at(n, t[:, i], f)
    return n/np.maximum(length(n)[:, None], 1e-15)

def edges(t):
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); return np.unique(e, axis=0)

def laplacian_smooth(v, t, it=1, lam=.5, mask=None):
    e = edges(t)
    for _ in range(it):
        s = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(s, e[:, 0], v[e[:, 1]]); np.add.at(s, e[:, 1], v[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1)
        d = s/np.maximum(c, 1)[:, None]-v; w = lam if mask is None else lam*mask[:, None]; v = v+d*w
    return v

def boundary_loops(t):
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); key = e[:, 0].astype(np.int64)*(1 << 32)+e[:, 1]; rev = e[:, 1].astype(np.int64)*(1 << 32)+e[:, 0]
    b = e[~np.isin(key, rev)]; nxt = {int(a): int(c) for a, c in b}; loops = []
    while nxt:
        s = next(iter(nxt)); L = [s]; a = nxt.pop(s)
        while a != s and a in nxt: L.append(a); a = nxt.pop(a)
        loops.append(np.array(L))
    return sorted(loops, key=len, reverse=True)
