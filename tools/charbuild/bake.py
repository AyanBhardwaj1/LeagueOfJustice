"""Bakes a skin atlas from the sculpt: every texel finds its point on the true (undecimated) surface, then
- normal: the field's own gradient there (all the detail the decimation threw away) plus painted relief (wrinkles, creases,
  lip lines, knuckles), in the same tangent frame the shader rebuilds;
- albedo: the painters (facepaint.py for the head, bodypaint.py for the rest);
- roughness, cavity/ambient occlusion from the field, and thickness (how much light gets through: ears, nostrils, fingers, lids).
Atlas A = albedo rgb (sRGB) + thickness; atlas B = normal xy + roughness + occlusion."""
import numpy as np
from uv import raster, dilate
from sdf import length, nrm

def tangents(v, n, uv, t):
    """Per-vertex tangent (xyz) and handedness from the UV layout, Gram-Schmidt against the normal."""
    p0, p1, p2 = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; u0, u1, u2 = uv[t[:, 0]], uv[t[:, 1]], uv[t[:, 2]]
    e1, e2 = p1-p0, p2-p0; d1, d2 = u1-u0, u2-u0; r = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; r = np.where(np.abs(r) < 1e-14, 1e-14, r)
    T = (e1*d2[:, 1:2]-e2*d1[:, 1:2])/r[:, None]; Bt = (e2*d1[:, 0:1]-e1*d2[:, 0:1])/r[:, None]
    tv = np.zeros_like(v); bv = np.zeros_like(v)
    for i in range(3): np.add.at(tv, t[:, i], T); np.add.at(bv, t[:, i], Bt)
    tv = tv-n*(tv*n).sum(1, keepdims=True); tv = nrm(tv); sgn = np.where((np.cross(n, tv)*bv).sum(1) < 0, -1., 1.); return tv, sgn

def gradf(f, p, e=3e-4):
    g = np.stack([f(p+e*np.eye(3)[i])-f(p-e*np.eye(3)[i]) for i in range(3)], -1); return g/np.maximum(length(g)[:, None], 1e-12)

def bake(f, v, n, tan, sgn, uv, t, size, painter, chunk=120000, verbose=True, tri_field=None):
    """painter(P, N, tri_region_info) -> dict(albedo (k,3) linear, height (k,) metres, rough (k,), extra...)."""
    import time; t0 = time.time(); W, H = size; tri, bary = raster(uv[t], size); m = tri >= 0; idx = np.where(m.ravel())[0]; ti = tri.ravel()[idx]; b = bary.reshape(-1, 3)[idx]
    if verbose: print(f'  raster {m.sum()} texels {time.time()-t0:.1f}s', flush=True)
    vt = t[ti]; P = (v[vt]*b[..., None]).sum(1); N = nrm((n[vt]*b[..., None]).sum(1)); T = (tan[vt]*b[..., None]).sum(1); T = nrm(T-N*(T*N).sum(1, keepdims=True)); S = np.where((sgn[vt]*b).sum(1) < 0, -1., 1.); Bv = np.cross(N, T)*S[:, None]
    # world size of one texel along u and v, per triangle
    du = np.zeros(len(t)); dv = np.zeros(len(t)); p0, p1, p2 = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; q0, q1, q2 = uv[t[:, 0]]*[W, H], uv[t[:, 1]]*[W, H], uv[t[:, 2]]*[W, H]
    e1, e2 = p1-p0, p2-p0; d1, d2 = q1-q0, q2-q0; r = d1[:, 0]*d2[:, 1]-d2[:, 0]*d1[:, 1]; r = np.where(np.abs(r) < 1e-12, 1e-12, r)
    Pu = (e1*d2[:, 1:2]-e2*d1[:, 1:2])/r[:, None]; Pv = (e2*d1[:, 0:1]-e1*d2[:, 0:1])/r[:, None]; du = length(Pu)[ti]; dv = length(Pv)[ti]
    out = dict(alb=np.zeros((len(idx), 3)), h=np.zeros(len(idx)), rough=np.zeros(len(idx)), ao=np.ones(len(idx)), thick=np.zeros(len(idx)), nts=np.zeros((len(idx), 3)))
    groups = [(None, f)] if tri_field is None else tri_field
    order = np.arange(len(idx)) if tri_field is None else np.concatenate([np.where(gm[ti])[0] for gm, _ in tri_field])
    jobs = []
    for gm, ff in groups:
        sel = np.arange(len(idx)) if gm is None else np.where(gm[ti])[0]
        for a in range(0, len(sel), chunk): jobs.append((sel[a:a+chunk], ff))
    done = 0
    for sl, f in jobs:
        p = P[sl].copy()
        for _ in range(3):
            d = np.clip(f(p), -.004, .004); g = gradf(f, p); p = p-g*d[:, None]
        g = gradf(f, p, 2.5e-4); bad = (g*N[sl]).sum(1) < .2; g[bad] = N[sl][bad]
        pr = painter(p, g, ti[sl])
        out['alb'][sl] = pr['albedo']; out['h'][sl] = pr.get('height', 0); out['rough'][sl] = pr.get('rough', .5)
        # cavity / ambient occlusion from the field
        occ = np.zeros(len(p))
        for dd, w in ((.002, .35), (.005, .30), (.011, .22), (.024, .13)): occ += w*np.clip((dd-f(p+g*dd))/dd, 0, 1)
        out['ao'][sl] = np.clip(1-occ*1.15, 0, 1)*pr.get('ao', 1.)
        # thickness: march inward until we come out the other side
        th = np.full(len(p), .06); open_ = np.ones(len(p), bool)
        for dd in (.0015, .003, .0045, .0065, .009, .012, .016, .021, .028, .038, .05):
            o = (f(p-g*dd) > 0) & open_; th[o] = dd; open_ &= ~o
        out['thick'][sl] = th
        out['nts'][sl] = np.stack([(g*T[sl]).sum(1), (g*Bv[sl]).sum(1), (g*N[sl]).sum(1)], 1)
        done += len(sl)
        if verbose: print(f'  bake {done}/{len(idx)} {time.time()-t0:.1f}s', flush=True)
    # painted relief -> slopes in texture space (one-sided at chart borders)
    Himg = np.zeros(H*W); Himg[idx] = out['h']; Himg = Himg.reshape(H, W); M = m
    def slope(axis, step):
        f_ = np.roll(Himg, -1, axis); b_ = np.roll(Himg, 1, axis); mf = np.roll(M, -1, axis); mb = np.roll(M, 1, axis)
        d = np.where(mf & mb, (f_-b_)/2, np.where(mf, f_-Himg, np.where(mb, Himg-b_, 0)))
        return d.ravel()[idx]/np.maximum(step, 1e-6)
    sx = slope(1, du); sy = slope(0, dv); nn = out['nts']; nn = nrm(nn+np.stack([-sx, -sy, np.zeros_like(sx)], 1)*nn[:, 2:3])
    A = np.zeros((H*W, 4)); Bm = np.zeros((H*W, 4))
    srgb = lambda c: np.where(c <= .0031308, c*12.92, 1.055*np.power(np.maximum(c, 0), 1/2.4)-.055)
    trans = np.clip(np.exp(-(out['thick']-.0015)/.009), 0, 1)
    A[idx, :3] = srgb(np.clip(out['alb'], 0, 1)); A[idx, 3] = trans
    Bm[idx, 0] = nn[:, 0]*.5+.5; Bm[idx, 1] = nn[:, 1]*.5+.5; Bm[idx, 2] = np.clip(out['rough'], 0, 1); Bm[idx, 3] = out['ao']
    A = dilate(A.reshape(H, W, 4), M); Bm = dilate(Bm.reshape(H, W, 4), M)
    to8 = lambda x: np.clip(np.round(x*255), 0, 255).astype(np.uint8)
    if verbose: print(f'  bake done {time.time()-t0:.1f}s', flush=True)
    return to8(A), to8(Bm), M
