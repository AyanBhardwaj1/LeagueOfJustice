"""Bodies, clothes, hands and the chair. Metres, y up, z forward, seated."""
import numpy as np
from collections import defaultdict
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import CubicSpline as CS
from scipy.spatial import cKDTree
from figure import *
from rig import *
from sculpt import band_mesh, reduce_, grad, fit_to
from head import ss, gs

wom = lambda c: c['style'] in ('bob', 'braid', 'curls', 'bun')
def body(c, J):
    """The bare figure, which the clothes hang on."""
    b = c['build']; w = J['armL'][0]; t = .6+.4*b; q = [ellipsoid((0, .905, -.040), (.134*t, .168, .100*t)), ellipsoid((0, .735, -.030), (.122*b, .135, .092*b)), ellipsoid((0, .590, -.020), (.165*b, .105, .120*b)), cone((-w+.03, 1.012, -.042), (w-.03, 1.012, -.042), .045*t)]
    for s in (1, -1):
        q += [cone((s*.030, 1.105, -.050), (s*(w-.012), 1.036, -.048), .032, .027), ellipsoid((s*(w+.001), 1.014, -.036), (.041*t, .054, .046*t)), ellipsoid((s*.075, .955, -.095), (.068, .085, .036))]
        q += [ellipsoid((s*.066, .905, .040), (.056, .060, .050), (.25, s*.25, 0))] if wom(c) else [ellipsoid((s*.070, .955, .030), (.076*t, .056, .036), (0, s*.25, s*.15))]
    if b > 1.15: q.append(ellipsoid((0, .700, .030), (.132, .125, .100)))
    f = union(*q, k=.055)
    for n in 'LR': sh, el, wr = J['arm'+n], J['fore'+n], J['hand'+n]; r = .55+.45*b; f = union(f, union(cone(sh, el, .046*r, .037*r), cone(el, el+(wr-el)*.35, .037*r, .036*r), cone(el+(wr-el)*.35, wr, .036*r, .025), k=.02), k=.022)
    return f

# ---- small builders
def head_w(): W = np.zeros((1, len(BONES))); W[0, B['head']] = 1; return W
def add(fig, v, t, n, mat, J, part, uv=None, **k):
    fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); fl = (fn*n[t[:, 0]]).sum(1) < 0; t = t.copy(); t[fl] = t[fl][:, ::-1]; W = np.repeat(head_w(), len(v), 0) if part == 'head' else body_weights(v, J, part); fig.add(v, t, n, mat, W, np.stack([v[:, 0]+.65, v[:, 1]], 1)/1.3 if uv is None else uv, **k)
def solid(fig, f, lo, hi, h, target, mat, J, part, **k): v, t = band_mesh(f, lo, hi, h, lip=1.7); v, t = reduce_(v, t, target); v = fit_to(f, v, h*.4); add(fig, v, t, grad(f, v, h*.4), mat, J, part, **k)
def sheet(P, th, closed=False):
    """A sheet of real thickness over a grid of points (n, m, 3), and the metres run along it both ways."""
    n, m = P.shape[:2]; du = np.roll(P, -1, 0)-np.roll(P, 1, 0) if closed else np.gradient(P, axis=0); N = np.cross(du, np.gradient(P, axis=1)); N /= np.maximum(length(N)[..., None], 1e-12); s = np.cumsum(np.concatenate([np.zeros((1, m)), length(np.diff(P, axis=0))]), 0); r = np.cumsum(np.concatenate([np.zeros((n, 1)), length(np.diff(P, axis=1))], 1), 1); e = np.ones((n, m)); e[:, 0] = e[:, -1] = .15
    if not closed: e[0] = e[-1] = .15
    A, C = P+N*(th*.5*e)[..., None], P-N*(th*.5*e)[..., None]; I = np.arange(n*m).reshape(n, m); K = np.roll(I, -1, 0) if closed else I[1:]; I0 = I if closed else I[:-1]; a, b, c, d = I0[:, :-1].ravel(), K[:, :-1].ravel(), K[:, 1:].ravel(), I0[:, 1:].ravel(); T = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); k = n*m; Ta = np.concatenate([T, T[:, ::-1]+k])
    for x, y in [(I0[:, 0], K[:, 0]), (K[:, -1], I0[:, -1])]+([] if closed else [(I[0, 1:], I[0, :-1]), (I[-1, :-1], I[-1, 1:])]): Ta = np.concatenate([Ta, np.stack([x, y+k, y], 1), np.stack([x, x+k, y+k], 1)])
    uv = np.stack([s.ravel(), r.ravel()], 1); return np.concatenate([A.reshape(-1, 3), C.reshape(-1, 3)]), Ta, np.concatenate([N.reshape(-1, 3), -N.reshape(-1, 3)]), np.concatenate([uv, uv])
def lay(fig, P, th, mat, J, part, closed=False, **k): v, t, n, uv = sheet(P, th, closed); fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); m = (fn*n[t[:, 0]]).sum() < 0; W = np.repeat(head_w(), len(v), 0) if part == 'head' else body_weights(v, J, part); fig.add(v, t[:, ::-1] if m else t, n, mat, W, uv/1.3, **k)
def lathe(a, b, prof, n=26, sq=(1, 1)):                       # rings round an axis: prof = [(along 0..1, radius)]
    a, b = V(*a), V(*b); d = (b-a)/np.linalg.norm(b-a); u = np.cross(d, V(0, 1, 0) if abs(d[1]) < .9 else V(0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(u, d); return np.stack([[a+(b-a)*t+(u*np.cos(x)*sq[0]+w*np.sin(x)*sq[1])*r for t, r in prof] for x in np.arange(n)*2*np.pi/n])
def turned(fig, c, P, mat, J, part, tone=.5):                 # a closed turned solid from lathe rings, single skin
    n, m = P.shape[:2]; I = np.arange(n*m).reshape(n, m); K = np.roll(I, -1, 0); a, b, d, e = I[:, :-1].ravel(), K[:, :-1].ravel(), K[:, 1:].ravel(), I[:, 1:].ravel(); t = np.concatenate([np.stack([a, b, d], 1), np.stack([a, d, e], 1)]); v = P.reshape(-1, 3); N = mesh_normals(v, t); N *= 1 if ((v-c)*N).sum() > 0 else -1; add(fig, v, t, N, mat, J, part, tone=tone)
def loops(f):
    """Ordered open edges of a quad mesh, longest first."""
    cnt = defaultdict(int); q = [[a for i, a in enumerate(x) if a != x[i-1]] for x in f.tolist()]
    for x in q:
        for i in range(len(x)): cnt[(x[i], x[(i+1) % len(x)])] += 1
    nx = defaultdict(list); out = []
    for a, b in cnt:
        if (b, a) not in cnt: nx[a].append(b)
    while nx:
        s = a = next(iter(nx)); L = [s]
        while a in nx:
            b = nx[a].pop()
            if not nx[a]: del nx[a]
            a = b
            if a == s: break
            L.append(a)
        out.append(np.array(L))
    return sorted(out, key=len, reverse=True)
class Skin3:                                                  # the finished garment, for laying details on
    def __init__(S, v, t): from mathutils.bvhtree import BVHTree; S.b = BVHTree.FromPolygons(v.tolist(), t.tolist(), all_triangles=True)
    def z(S, x, y, off=.0, z0=.6): h = S.b.ray_cast((x, y, z0), (0, 0, -1)); return V(x, y, (h[0][2] if h[0] else .06)+off)

def _uv(v, J, q):                                             # metres round and along: 0 torso, then upper and lower sleeve, left and right
    if q == 0: return np.stack([np.arctan2(v[:, 0], v[:, 2]+.035)*.155+.65, v[:, 1]-np.maximum(np.hypot(v[:, 0], v[:, 2]+.035)-.08, 0)*ss(.97, 1.05, v[:, 1])], 1), None
    n = 'LR'[(q-1)//2]; p0, p1, s0 = (J['arm'+n], J['fore'+n], 0.) if q % 2 else (J['fore'+n], J['hand'+n], .275); d = p1-p0; L = np.linalg.norm(d); d = d/L; g = v-p0; t = g@d; r = g-t[:, None]*d; u = np.cross(d, V(0, 0, 1)); u /= np.linalg.norm(u); w = np.cross(d, u); return np.stack([np.arctan2(r@w, r@u)*.052+.65, .05+s0+t], 1), length(r)+np.maximum(0, np.maximum(-t, t-L))*1.3
def emit_cloth(fig, v, t, n, mat, J):
    """Adds a garment, splitting vertices where the weave has to break: the armholes and the wrap line."""
    al = [_uv(v, J, q) for q in range(5)]; D = np.stack([a[1] for a in al[1:]]); on = (D.min(0) < .075) & (np.abs(v[:, 0]) > J['armL'][0]-.030); cl = np.where(on, D.argmin(0)+1, 0); c = cl[t]; k = np.where(c[:, 1] == c[:, 2], c[:, 1], c[:, 0]); per = (2*np.pi*.155, 2*np.pi*.052); keep, nv, nu = {}, [], []; T = np.empty_like(t)
    for i in range(len(t)):
        q = al[k[i]][0][t[i]].copy(); p = per[int(k[i] > 0)]; q[:, 0] -= np.round((q[:, 0]-q[0, 0])/p)*p
        for j in range(3):
            key = (t[i, j], k[i], round(q[j, 0]*2000))
            if key not in keep: keep[key] = len(nv); nv.append(t[i, j]); nu.append(q[j])
            T[i, j] = keep[key]
    nv = np.array(nv); add(fig, v[nv], T, n[nv], mat, J, 'body', np.array(nu)/1.3)

CUT = dict(sweater=dict(ease=.013, bend=6., stiff=18., grow=.05, neck=.075, y=1.092), hoodie=dict(ease=.016, bend=5., stiff=18., grow=.06, neck=.078, y=1.086), windbreaker=dict(ease=.016, bend=1.5, stiff=20., grow=.065, neck=.076, y=1.090, v=.075),
    cardigan=dict(ease=.012, bend=3.5, stiff=16., grow=.05, neck=.075, y=1.100, open=1), shirt=dict(ease=.010, bend=4., stiff=18., grow=.045, neck=.070, y=1.104, v=.055), turtleneck=dict(gap=.007, ease=.006, bend=1.2, stiff=16., grow=.035, neck=.068, y=1.095))
NECKR = lambda p: cone((0, 1.03, -.040), (0, 1.16, -.026), .058, .056)(p)
def dress(fig, c, J, F, place, fast=False):
    import drape as D
    k = CUT[c['top']]; S = c.get('size', 1.); FIT['g'] = lambda p: F.field((p-V(0, EY, ZH))/S*1000); bd = body(c, J); e = k['ease']; loose = lambda p: e*(1-.45*ss(.95, 1.04, p[..., 1]))+.010*np.exp(-((p[..., 1]-.70)/.10)**2)*(p[..., 1] < .95); shell = lambda p: smin(bd(p), NECKR(p), .035)-loose(p)
    v, f = D.quads(shell, (-.36, .50, -.24), (.36, 1.17, .46), .0125 if fast else .0092); cen = v[f].mean(1); wr = {n: (J['fore'+n], J['hand'+n]) for n in 'LR'}
    ta = np.linspace(-np.pi, np.pi, 72); tr = neck_r(ta, k['y']-.03*np.cos(ta)+SIDE*np.sin(ta)**2); ny = lambda p: k['y']-.030*np.clip((p[:, 2]+.03)/.07, -1, 1)+SIDE*(1-np.clip((p[:, 2]+.03)/.07, -1, 1)**2)-k.get('v', 0)*np.clip(p[:, 2]/.05, 0, 1)*np.clip(1-np.abs(p[:, 0])/.050, 0, 1); out = (cen[:, 1] < .552) | (((np.hypot(cen[:, 0], cen[:, 2]+.034) < np.interp(np.arctan2(cen[:, 0], cen[:, 2]+.034), ta, tr)+k.get('gap', .011)+.040*np.clip((cen[:, 2]+.034)/np.maximum(np.hypot(cen[:, 0], cen[:, 2]+.034), 1e-6), 0, 1)**3) | ((np.abs(cen[:, 0]) < .05) & (cen[:, 2] > 0) & (k.get('v', 0) > 0) & (cen[:, 1] < 1.1))) & (cen[:, 1] > ny(cen)))       # hem, and a neckline lower in front
    for a, w in wr.values(): d = (w-a)/np.linalg.norm(w-a); out |= ((cen-a)@d/np.linalg.norm(w-a) > .90) & (length(cen-w) < .10)
    if k.get('open'): out |= (np.abs(cen[:, 0]) < np.interp(cen[:, 1], [.55, .75, .92, 1.08], [.085, .056, .046, .040])) & (cen[:, 2] > .0)
    v, f = D.prune(v, f[~out]); L = loops(f); pin = np.zeros(len(v)); pin[v[:, 1] < .575] = 1
    for l in L: pin[l] = np.maximum(pin[l], np.where((np.abs(v[l][:, 0]) < .10) & (v[l][:, 2] > .02) & (v[l][:, 1] < 1.0), .25, 1.) if k.get('open') else 1.)
    for a, w in wr.values(): pin = np.maximum(pin, ss(.045, .015, length(v-(a+(w-a)*.90))))
    pin = np.maximum(pin, .35*ss(1.02, 1.05, v[:, 1])); hull = band_mesh(bd, (-.34, .48, -.20), (.34, 1.14, .42), .011, lip=1.5)
    v = D.smooth(D.drape(v, f, pin, hull, frames=12 if fast else 22, grow=k['grow'], bend=k['bend'], stiff=k['stiff'], quality=4 if fast else 6), f, 5, .5)
    nb = np.full((len(v), 2), -1)                             # run the open edges smooth
    for l in L: ok = len(np.unique(l)) == len(l) and len(l) > 8; nb[l] = np.stack([np.roll(l, 1), np.roll(l, -1)], 1) if ok else -1
    e = np.where((nb[:, 0] >= 0) & (length(v-v[nb[:, 0]]) < .03) & (length(v-v[nb[:, 1]]) < .03))[0]
    for _ in range(10): v[e] = v[e]*.5+(v[nb[e, 0]]+v[nb[e, 1]])*.25
    t = np.concatenate([f[:, [0, 1, 2]], f[f[:, 2] != f[:, 3]][:, [0, 2, 3]]]); n = mesh_normals(v, t); v2, t2 = reduce_(v, t, 6500); n2 = n[cKDTree(v).query(v2, k=3)[1]].mean(1); emit_cloth(fig, v2, t2, n2/np.maximum(length(n2)[:, None], 1e-9), CLOTH, J)
    TRIM[c['top']](fig, c, J, F, place, Skin3(v, t), [v[l] for l in L], bd)
    if c['top'] != 'shirt':
        for a, w in wr.values(): lay(fig, lathe(a+(w-a)*.82, a+(w-a)*1.03, [(0, .036), (.04, .0385), (.3, .038), (.65, .035), (.97, .033), (1, .030)], 24)[:, ::-1], .003, CLOTH, J, 'body', True)
    lower(fig, c, J)

FIT = {}                                                      # the head being dressed: its field, in metres
def neck_r(th, y, z=-.034):                                   # how far the neck reaches in each direction, at each height
    R = np.linspace(.036, .084, 45); p = np.stack([R[None]*np.sin(th)[:, None], np.repeat(np.broadcast_to(y, th.shape)[:, None], 45, 1), z+R[None]*np.cos(th)[:, None]], -1); i = FIT['g'](p) < .0; k = np.cumprod(i, 1).sum(1); r = R[np.clip(k, 0, 44)]; return np.minimum(gaussian_filter1d(np.maximum(r, np.maximum(np.roll(r, 1), np.roll(r, -1))), 1.6, mode='wrap'), .075)
SIDE = .022                                                   # a neckline climbs where it crosses the shoulder
def ring(y, r, tilt, z=-.034, n=44, side=SIDE): th = np.pi+np.linspace(0, 2*np.pi, n, endpoint=False); Y = y-tilt*np.cos(th)+side*np.sin(th)**2; q = neck_r(th, Y, z)+(r-.060); return np.stack([q*np.sin(th), Y, z+q*np.cos(th)], 1), th
def collar(fig, J, y, r, tilt, h, th, mat, lean=.004):        # a knitted neckband
    P, a = ring(y, r, tilt); o = np.stack([np.sin(a), 0*a, np.cos(a)], 1); lay(fig, np.stack([P+V(0, 1, 0)*h*u+o*(q-lean*u*2) for u, q in ((-.5, .003), (-.3, .0055), (0, .006), (.3, .0045), (.5, .001))], 1), th, mat, J, 'body', True)
def button(fig, p, n, J, r=.0055, mat=CLOTH3, tone=.5): p, n = V(*p), V(*n)/np.linalg.norm(n); turned(fig, p-n*.002, lathe(p, p+n*.0032, [(0, r), (.7, r), (1, r*.86), (1, r*.6), (.72, r*.5), (.72, .0002)], 12), mat, J, 'body', tone)
def tee(fig, c, J, bd, mat, y, r, tilt):                      # the top underneath, seen in an open front
    g = lambda p: smin(bd(p), NECKR(p), .035)-.0045-.0018*np.sin(p[..., 1]*52+4*np.sin(p[..., 0]*21))*ss(.95, .70, p[..., 1]); lim = lambda p: p[..., 1]-(y-.004-tilt*np.clip((p[..., 2]+.034)/r, -1, 1)+SIDE*(1-np.clip((p[..., 2]+.034)/r, -1, 1)**2)); solid(fig, both(both(both(g, lim, .002), lambda p: -.004-p[..., 2], .002), lambda p: np.abs(p[..., 0])-.105, .002), (-.115, .56, -.02), (.115, 1.13, .16), .006, 1200, mat, J, 'body'); collar(fig, J, y+.001, r, tilt, .015, .0025, mat)
def yoke(fig, J, bd, mat, y, r, tilt):                        # the inside of the neck of a garment, so nothing shows through
    a = lambda p: np.hypot(p[..., 0], p[..., 2]+.034); c_ = lambda p: (p[..., 2]+.034)/np.maximum(a(p), 1e-6); solid(fig, both(both(lambda p: smin(bd(p), NECKR(p), .035)-.0040, lambda p: p[..., 1]-(y-tilt*c_(p)+SIDE*(1-c_(p)**2)), .002), lambda p: np.maximum(a(p)-.118, .985-p[..., 1]), .002), (-.125, .98, -.16), (.125, 1.15, .09), .007, 900, mat, J, 'body')
def rope(fig, J, pts, R, pleat, ph, sides=14, closed=True, sq=.72):                      # gathered cloth along a path
    pts = np.asarray(pts); m = len(pts); T = np.roll(pts, -1, 0)-np.roll(pts, 1, 0) if closed else np.gradient(pts, axis=0); T /= length(T)[:, None]; o = pts-V(0, 0, -.034); o[:, 1] = 0; o /= np.maximum(length(o)[:, None], 1e-6); u = o-T*(o*T).sum(1, keepdims=True); u /= length(u)[:, None]; w = np.cross(T, u); s = np.linspace(0, 1, m); R = np.broadcast_to(R, m)
    g = np.stack([pts+(u*np.cos(x)*sq+w*np.sin(x))*(R*(1+pleat*np.sin(5*x+ph+3*np.sin(s*6.28))+.5*pleat*np.sin(3*x-ph*2+s*9)))[:, None] for x in np.arange(sides)*2*np.pi/sides], 1); I = np.arange(m*sides).reshape(m, sides); K = np.roll(I, -1, 0) if closed else I[1:]; p = I if closed else I[:-1]; q, r_ = np.roll(p, -1, 1), np.roll(K, -1, 1); t = np.concatenate([np.stack([p, q, r_], -1).reshape(-1, 3), np.stack([p, r_, K], -1).reshape(-1, 3)]); v = g.reshape(-1, 3); n = mesh_normals(v, t); n *= 1 if ((v-np.repeat(pts, sides, 0))*n).sum() > 0 else -1
    add(fig, v, t, n, CLOTH2, J, 'body', np.stack([np.tile(np.arange(sides)*.012, m)+.3, np.repeat(np.cumsum(np.r_[0, length(np.diff(pts, axis=0))]), sides)], 1)/1.3)
def hood(fig, J, mat, thin=1., up=V(0, .020, 0)):
    q = CS(np.linspace(0, 1, 9), np.array([(.052, 1.030, .074), (.086, 1.052, .036), (.103, 1.082, -.030), (.080, 1.104, -.098), (0, 1.112, -.132), (-.080, 1.104, -.098), (-.103, 1.082, -.030), (-.086, 1.052, .036), (-.052, 1.030, .074)])+up)(np.linspace(0, 1, 27)); r = np.interp(np.linspace(0, 1, 27), [0, .12, .5, .88, 1], [.011, .021, .030, .021, .011])*thin
    f = cut(union(union(*[cone(a, b, x, y) for a, b, x, y in zip(q[:-1], q[1:], r[:-1], r[1:])], k=.006), ellipsoid((0, 1.062, -.128), (.112, .080, .046), (-.30, 0, 0)), k=.030), ellipsoid((0, 1.160, -.075), (.078, .060, .056)), .016); an = lambda p: np.arctan2(p[..., 0], -(p[..., 2]+.02))
    solid(fig, disp(f, lambda p: (.0042*np.sin(an(p)*5+p[..., 1]*30)+.0014*np.sin(an(p)*9-p[..., 1]*45+1))*ss(.03, -.08, p[..., 2])), (-.15, .94, -.20), (.15, 1.19, .11), .0055, 2600, mat, J, 'body')

def t_sweater(fig, c, J, F, place, G, edge, bd): yoke(fig, J, bd, CLOTH, 1.095, .069, .031); collar(fig, J, 1.095, .069, .031, .026, .004, CLOTH); phones(fig, J)
def t_turtle(fig, c, J, F, place, G, edge, bd):
    P, a = ring(1.088, .0615, .018, -.032, side=.008); o = np.stack([np.sin(a), 0*a, np.cos(a)], 1); lay(fig, np.stack([P+V(0, h, 0)+o*q for h, q in ((-.02, .004), (0, .0025), (.035, .001), (.052, .002), (.054, .006), (.040, .008), (.012, .0095), (.006, .008))], 1), .003, CLOTH, J, 'body', True)
    for y, r, tilt, R, ph, ox in ((1.084, .083, .030, .024, .3, .004), (1.112, .077, .018, .020, 1.9, -.003), (1.066, .094, .042, .021, 4., .008)): P, a = ring(y, r, tilt, -.032, 36, side=.010); P[:, 0] += ox*np.cos(a)+.004*np.sin(a*2+ph); P[:, 1] += .006*np.sin(a*3+ph)+.004*np.sin(a*5+ph*2); rope(fig, J, P, R*(1+.10*np.sin(a*4+ph)), .13, ph)
    for x0, y1, dz, ph in ((.040, .800, .016, .7), (.066, .735, .009, 2.6)): ys = np.linspace(1.035, y1, 14); P = np.stack([G.z(x0+.012*np.sin((1.03-y)*13+ph), y, dz) for y in ys]); P[0] = V(x0-.012, 1.052, .062); rope(fig, J, np.stack([gaussian_filter1d(P[:, i], .8, mode='nearest') for i in range(3)], 1), np.linspace(.022, .030, 14), .15, ph, 14, False, .42)
def t_hoodie(fig, c, J, F, place, G, edge, bd):
    tee(fig, c, J, bd, CLOTH2, 1.088, .067, .030); hood(fig, J, CLOTH)
    for s, l in ((1, .150), (-1, .128)):
        P = np.stack([G.z(s*(.040+.006*np.sin((1.03-y)*30+s)), y, .0045) for y in np.linspace(1.030, 1.030-l, 12)]); P[0] = (s*.044, 1.050, .080); v, t, n = tube(P, .0024, 7); add(fig, v, t, n, CLOTH3, J, 'body'); v, t, n = tube([P[-1], P[-1]+V(0, -.016, 0)], .0030, 7); add(fig, v, t, n, METAL, J, 'body')
    lay(fig, np.stack([np.stack([G.z(x, y, .0035) for x in np.linspace(-.115+.35*(y-.6), .115-.35*(y-.6), 11)]) for y in np.linspace(.60, .735, 8)])[::-1], .003, CLOTH, J, 'body')
def t_wind(fig, c, J, F, place, G, edge, bd):
    tee(fig, c, J, bd, CLOTH2, 1.092, .066, .030); hood(fig, J, CLOTH, .85)
    for s in (1, -1):                                         # the unzipped top falls open in two flaps
        P = np.stack([np.stack([G.z(s*(.006+(y-.975)*(.72+.45*u)), min(y+.004*u, 1.02), .003+.010*np.sin(np.pi*u*.83)*max(0, y-.975)/.06)*V(1, 0, 1)+V(0, y+.004*u, -.35*max(y-1.02, 0)) for u in (0, .34, .67, 1)]) for y in np.linspace(1.036, .975, 8)]); lay(fig, P if s > 0 else P[::-1], .0025, CLOTH, J, 'body')
    ys = np.linspace(.60, .978, 30); lay(fig, np.stack([np.stack([G.z(x, y, .0012) for x in (-.012, -.004, .004, .012)]) for y in ys])[::-1], .002, CLOTH3, J, 'body', tone=.35); z = np.stack([G.z(0, y, .0030) for y in ys]); v, t, n = tube(z, .0022, 6); add(fig, v, t, n, METAL, J, 'body'); v, t, n = tube([z[-1]+V(0, .003, .003), z[-1]+V(0, -.020, .004)], [.0040, .0028], 7); add(fig, v, t, n, METAL, J, 'body')
def surf(f, x, y): z = np.linspace(-.02, .20, 400); i = np.where(f(np.stack([np.full(400, x), np.full(400, y), z], -1)) < 0)[0]; return z[i.max()] if len(i) else 0
def t_cardi(fig, c, J, F, place, G, edge, bd):
    yoke(fig, J, bd, CLOTH2, 1.088, .068, .032)
    tee(fig, c, J, bd, CLOTH2, *((1.080, .070, .034) if wom(c) else (1.092, .066, .030))); l = max(edge, key=lambda p: np.ptp(p[:, 1])); ok = lambda l: (l[:, 1] > .60) & (np.abs(l[:, 0]) < .125); i = np.where(~ok(l))[0]; l = np.roll(l, -i[0]-1, 0) if len(i) else l; st = np.diff(np.r_[0, ok(l).astype(int), 0]); a, b = np.where(st == 1)[0], np.where(st == -1)[0]; j = np.argmax(b-a); p = l[a[j]:b[j]]
    s = np.r_[0, np.cumsum(length(np.diff(p, axis=0)))]; u = np.linspace(0, s[-1], 80); p = np.stack([gaussian_filter1d(np.interp(u, s, p[:, i]), 2.5, mode='nearest') for i in range(3)], 1); T = np.gradient(p, axis=0); T /= length(T)[:, None]; o = p-V(0, 0, -.036); o[:, 1] = np.maximum(p[:, 1]-1.02, 0)*1.5; o /= length(o)[:, None]; w = np.cross(T, o); w /= length(w)[:, None]; w *= np.sign(((p-V(0, 1.0, -.03))*w)[40].sum() or 1)
    lay(fig, np.stack([p+w*(x*.017)+o*h for x, h in ((-.80, .0035), (-.45, .0062), (0, .0066), (.5, .0055), (1., .003))], 1), .0045, CLOTH, J, 'body'); z = p[(p[:, 0] > 0) & (p[:, 1] < .95) & (p[:, 1] > .62)]
    for y in np.linspace(.66, .92, 4):
        if len(z): button(fig, z[np.argmin(np.abs(z[:, 1]-y))]+V(.002, 0, .0085), (.1, 0, 1), J, .0078, GEAR)
    if not wom(c):
        for y in (1.018, .985): button(fig, V(0, y, surf(bd, 0, y)+.0050), (0, 0, 1), J, .0048, GEAR)
def t_shirt(fig, c, J, F, place, G, edge, bd):
    yoke(fig, J, bd, CLOTH2, 1.080, .066, .032); tee(fig, c, J, bd, CLOTH2, 1.084, .066, .032)             # stand and leaf of the collar, open at the throat over a plain tee
    th = np.linspace(-2.62, 2.62, 41); a = np.abs(th)/2.62; x, z = np.sin(th+np.pi), np.cos(th+np.pi); o = np.stack([x, 0*th, z], 1); fy = np.interp(a, [0, .3, .6, .8, 1], [1.146, 1.146, 1.141, 1.124, 1.098]); fy = gaussian_filter1d(fy, 1.5, mode='nearest'); nr = neck_r(th+np.pi, fy-.012)+.0075+.002*a; fold = np.stack([nr*x, fy, -.034+nr*z], 1); drop = gaussian_filter1d(np.interp(a, [0, .35, .6, .85, 1], [.036, .031, .021, .050, .062]), 1.2, mode='nearest'); outw = gaussian_filter1d(np.interp(a, [0, .35, .6, .85, 1], [.016, .022, .033, .021, .012]), 1.2, mode='nearest'); fw = np.sign(x)*np.interp(a, [0, .75, 1], [0, 0, .012]); rows = []
    for u in np.linspace(0, 1, 6): q = fold+o*(outw*(u**.7)+.004*np.sin(np.pi*u))[:, None]-V(0, 1, 0)*(drop*u)[:, None]; q[:, 0] += fw*u; q[:, 2] += np.interp(a, [0, .8, 1], [0, 0, .008])*u; rows.append(q)
    lay(fig, np.stack(rows, 1), .0026, CLOTH, J, 'body', tone=.52); lay(fig, np.stack([fold-o*.0015-V(0, 1, 0)*.036*u for u in np.linspace(0, 1, 4)], 1)[::-1], .0022, CLOTH, J, 'body', tone=.45)
    lay(fig, np.stack([np.stack([G.z(x, y, h) for x, h in ((-.0165, .0010), (-.0140, .0030), (0, .0034), (.0140, .0030), (.0165, .0010))]) for y in np.linspace(.585, 1.000, 26)])[::-1], .002, CLOTH, J, 'body', tone=.52, casts=0)
    for y in (.985, .905, .825, .745, .665): button(fig, G.z(0, y, .0040), (0, 0, 1), J, .0055, CLOTH2)
    lay(fig, np.stack([np.stack([G.z(x, y-(.010*(1-abs(x-.092)/.036) if y < .87 else 0), .0030) for x in np.linspace(.056, .128, 9)]) for y in np.linspace(.862, .952, 10)])[::-1], .0024, CLOTH, J, 'body', tone=.53, casts=0); lay(fig, np.stack([np.stack([G.z(x, y, .0046) for x in np.linspace(.054, .130, 9)]) for y in (.938, .946, .956)])[::-1], .0022, CLOTH, J, 'body', tone=.56, casts=0)
    for n in 'LR': q, w = J['fore'+n], J['hand'+n]; lay(fig, lathe(q+(w-q)*.80, q+(w-q)*1.02, [(0, .040), (.05, .0415), (.5, .0395), (.95, .0350), (1, .0315)], 24)[:, ::-1], .003, CLOTH, J, 'body', True, tone=.52)
TRIM = dict(sweater=t_sweater, turtleneck=t_turtle, hoodie=t_hoodie, windbreaker=t_wind, cardigan=t_cardi, shirt=t_shirt)

def cup(fig, c, n, J, part, k):                               # one headphone: shell, cushion, badge
    for prof, mat, tone in (([(0, .001), (.0, .030), (.12, .036), (.55, .0375), (.62, .034), (.64, .001)], GEAR, .8), ([(.64, .001), (.64, .024), (.86, .025), (.90, .020), (.90, .001)], GEAR, 1.), ([(.905, .001), (.905, .013), (.935, .012), (.94, .001)], METAL, .25)): turned(fig, c+n*.002, lathe(c-n*.016*k, c+n*.020*k, [(a, r*k) for a, r in prof], 24, (1., .86)), mat, J, part, tone)
def phones(fig, J):                                           # headphones resting round the neck
    a = np.linspace(-2.15, 2.15, 26); P = np.stack([.096*np.sin(a), 1.128+.010*np.cos(a), -.034-.100*np.cos(a)], 1); o = P-V(0, 1.12, -.034); o /= length(o)[:, None]; lay(fig, np.stack([P+o*h+V(0, 1, 0)*k for h, k in ((-.004, -.010), (.003, -.011), (.005, 0), (.003, .011), (-.004, .010))], 1), .004, GEAR, J, 'body')
    for s in (1, -1): n = V(s*.42, .25, .87); cup(fig, V(s*.082, 1.070, .078), n/np.linalg.norm(n), J, 'body', 1.)
def gear(fig, c, J, F, place):
    """Things worn on the head: glasses, a headset, a beanie, a headband."""
    W_ = F.c['width']
    if c.get('glasses'):
        e = F.E; z = e[2]+22.7
        def T(p, r, m=METAL, cl=False): a, b, n = tube(p, r, 8, cl); add(fig, place(a), b, n, m, J, 'head')
        for s in (1, -1): a = np.arange(40)*2*np.pi/40; T([V(s*(e[0]+.5+22.5*np.cos(x)), -2.5+21.5*np.sin(x), z-.0052*(22.5*np.cos(x)+4)**2*(np.cos(x) > -.2)) for x in a], 1.15, METAL, True); T([(s*(e[0]+22.5), 3, z-3.6), (s*(e[0]+30), 4, z-6), (s*(W_*72+2.), 3, z-22), (s*(W_*74+2.5), 1, 12), (s*(W_*75+3), 0, -12), (s*(W_*74+2), -8, -26), (s*(W_*71), -22, -30)], [1.0, 1.1, 1., .9, 1.2, 1.5, 1.6]); T([(s*(e[0]-18), -8, z-2), (s*(e[0]-20.5), -10, z-7), (s*(e[0]-22), -9, z-9)], [.6, .6, 1.8])
        T([(-(e[0]-21.5), 1.5, z), (-5, 4.6, z+1.6), (0, 5.2, z+2), (5, 4.6, z+1.6), (e[0]-21.5, 1.5, z)], 1.1)
    if c.get('headset'):
        a = np.linspace(-1.62, 1.62, 36); P = np.stack([(83*W_)*np.sin(a), 20+118*np.cos(a), -16-4*np.cos(a)], 1); o = np.stack([np.sin(a), np.cos(a), 0*a], 1); lay(fig, place(np.stack([P+o*h+V(0, 0, 1)*k for h, k in ((-1.5, -9), (1.5, -10), (3, 0), (1.5, 10), (-1.5, 9))], 1)), .003, GEAR, J, 'head')
        for s in (1, -1): cup(fig, place(V(s*(79*W_+7), -6, -15)), V(s, 0, .06)/np.hypot(1, .06), J, 'head', .92)
        v, t, n = tube([(82*W_+9, -22, 4), (81*W_+8, -46, 34), (66, -66, 66), (46, -72, 86), (36, -72, 93)], [2.0, 1.8, 1.8, 2., 2.2], 8); add(fig, place(v), t, n, GEAR, J, 'head'); g = ellipsoid((33, -72, 95), (8, 5, 5)); v, t = band_mesh(g, (20, -82, 85), (46, -62, 105), 1.6, lip=2); add(fig, place(v), t, grad(g, v, .3), GEAR, J, 'head', tone=.8)
    an = lambda p: np.arctan2(p[..., 0], p[..., 2]+13)
    if c['style'] == 'beanie':
        sk = union(ellipsoid((0, 24, -13), (82*W_, 101, 103)), lambda p: F.base(p)-3.2, k=6); tilt = lambda p: .26*(p[..., 2]-40)
        dome = both(disp(union(sk, ellipsoid((0, 96, -34), (54, 40, 58)), k=22), lambda p: 2.2*np.sin(an(p)*5+p[..., 1]*.11)*ss(70, 100, p[..., 1])+1.4*np.sin(p[..., 1]*.20+2*np.sin(an(p)*3))*ss(-30, -80, p[..., 2])), lambda p: 36-tilt(p)-p[..., 1], 3.); band = both(grow(sk, 5.2), lambda p: np.abs(p[..., 1]-41+tilt(p))-17.5, 4.)
        for g, k, tone in ((dome, 3000, .5), (band, 2200, .54)):
            v, t = band_mesh(g, (-100, -8, -128), (100, 142, 102), 2.6, lip=1.6); v, t = reduce_(v, t, k); v = fit_to(g, v, .8); n = grad(g, v, .8); t = t[(grad(sk, v[t].mean(1), .8)*n[t].mean(1)).sum(1) > -.2]; add(fig, place(v), t, n, CLOTH2, J, 'head', np.stack([an(v)*.092+.65, .5+(v[:, 1]+.26*v[:, 2])*.00125], 1)/1.3, tone=tone)
    if c['style'] == 'locs': sk = union(ellipsoid((0, 20, -13), (78, 94, 100)), lambda p: F.base(p)-3., k=6); g = both(sk, lambda p: np.abs(p[..., 1]-52+.26*(p[..., 2]-40))-11.5, 3.); v, t = band_mesh(g, (-95, 10, -128), (95, 120, 102), 2.4, lip=1.6); v, t = reduce_(v, t, 1500); v = fit_to(g, v, .8); add(fig, place(v), t, grad(g, v, .8), CLOTH, J, 'head', np.stack([an(v)*.09+.65, .5+v[:, 1]*.001], 1)/1.3)

# ---- below the desk, and the hands
def hand_sdf(J, n, g=1.):
    """Relaxed on the keys: palm, knuckles, three-part fingers, thumb."""
    s = 1 if n == 'L' else -1; w = J['hand'+n]; el = J['fore'+n]; kn = w+V(-s*.014, .008, .080); f = [cone(w+(el-w)*.24, w+V(0, .001, -.004), .0255, .0215), rbox((w+kn)/2+V(0, -.001, .004), (.0365, .0125*g, .047), .012, (-.05, s*.17, s*.05)), ellipsoid(w+V(-s*.024, -.007, .032), (.015, .012, .030), (0, s*.35, 0)), ellipsoid(w+V(s*.020, -.007, .036), (.013, .011, .032))]; tip = []
    for i in range(4):
        o = (i-1.5)*.0192; L = (.041, .047, .043, .034)[i]; r = (.0088, .0092, .0088, .0077)[i]*g; a = kn+V(s*o, -.002*abs(i-1.4), -.0045*abs(i-1.2)); m = a+V(s*o*.10, .006, L*.66); e = m+V(0, -.015, L*.46); q = e+V(0, -.017, L*.20); f += [union(sphere(a, r*1.12), cone(a, m, r, r*.95), sphere(m, r*1.01), cone(m, e, r*.93, r*.86), cone(e, q, r*.86, r*.72), k=.0035), cone(w+V(s*o*.35, .010, .02), a+V(0, .004, 0), .0035, .0042)]; tip.append((q+V(0, .0035, .0045), r))
    th = w+V(-s*.028, -.004, .022); t2 = th+V(-s*.020, -.002, .030); t3 = t2+V(-s*.006, -.006, .026); t4 = t3+V(s*.002, -.008, .018); f.append(union(cone(th, t2, .0135*g, .0106*g), sphere(t2, .0106*g), cone(t2, t3, .0102*g, .0094*g), cone(t3, t4, .0094*g, .0076*g), k=.004)); tip.append((t4+V(-s*.002, .005, 0), .0086)); return union(*f, k=.0065), tip
def chair():
    P = [(rbox((0, .445, .02), (.245, .040, .245), .038), CHAIR, ([-.27, .39, -.25], [.27, .51, .29]), .011, 400)]
    back = lambda p: rbox((0, .80, -.205), (.215, .285, .026), .025)(p-np.stack([np.zeros_like(p[..., 0]), np.zeros_like(p[..., 0]), 1.15*p[..., 0]**2-.10*(p[..., 1]-.8)], -1)); P.append((back, CHAIR, ([-.25, .49, -.29], [.25, 1.11, -.06]), .011, 700))
    fr = [cone((0, .10, 0), (0, .42, 0), .026), cone((0, .41, -.14), (0, .41, .12), .030), cone((0, .41, -.14), (0, .55, -.262), .019), cone((0, .55, -.262), (0, .76, -.262), .019)]
    for i in range(5): a = i*2*np.pi/5+.3; e = V(np.sin(a)*.29, .075, np.cos(a)*.29); fr += [cone((0, .115, 0), e, .024, .015), sphere(e-V(0, .043, 0), .031)]
    for s in (1, -1): fr += [cone((s*.18, .41, -.05), (s*.285, .43, -.05), .014), cone((s*.285, .43, -.05), (s*.285, .635, -.06), .014), cone((s*.285, .648, -.14), (s*.285, .648, .075), .020)]
    P.append((union(*fr, k=.008), FRAME, ([-.35, 0, -.35], [.35, .80, .35]), .009, 1300)); return P
def lower(fig, c, J):
    b = c['build']; legs = [ellipsoid((0, .555, -.015), (.155*b, .088, .125*b))]; shoes = []
    for s in (1, -1): h, k_, a = V(s*.085*b, .545, .0), V(s*.115*b, .535, .435), V(s*.110, .115, .400); legs.append(union(cone(h, k_, .083*(.4+.6*b), .058*(.6+.4*b)), cone(k_, a, .057*(.6+.4*b), .043), k=.03)); x = s*.112; shoes.append(both(union(ellipsoid((x, .060, .425), (.046, .056, .070)), ellipsoid((x+s*.006, .040, .505), (.047, .038, .085)), k=.03), lambda p: .004-p[..., 1], .008))
    fold = lambda p: .0030*np.sin(p[..., 1]*70+p[..., 0]*40)*np.exp(-((p[..., 1]-.16)/.08)**2)+.0035*np.sin(p[..., 2]*62+7*np.sin(p[..., 0]*25))*(np.exp(-((p[..., 2]-.10)/.07)**2)+np.exp(-((p[..., 2]-.40)/.06)**2))*(p[..., 1] > .45)
    solid(fig, both(disp(union(*legs, k=.03), fold), lambda p: .088-p[..., 1], .008), (-.27, .06, -.2), (.27, .68, .56), .010, 1500, PANTS, J, 'legs'); solid(fig, union(*shoes, k=.002), (-.2, -.01, .32), (.2, .14, .62), .008, 500, SHOE, J, 'legs')
    for n in 'LR':
        f, tip = hand_sdf(J, n, .84 if wom(c) else .96); w = J['hand'+n]; v, t = band_mesh(f, w-V(.085, .06, .09), w+V(.085, .06, .19), .0028, lip=1.7); v, t = reduce_(v, t, 1500); v = fit_to(f, v, .0008); tone = .30+.45*np.exp(-((v[:, 2]-w[2]-.082)/.014)**2)
        for p, r in tip: tone = np.where(length((v-p)*V(1, 1, .8)) < r*.62, .02, np.where(length(v-p) < r*1.6, .62, tone))
        add(fig, v, t, grad(f, v, .0008), HAND, J, 'hand'+n, tone=tone)
    for g, m, (lo, hi), h, k in chair(): solid(fig, g, lo, hi, h, k, m, J, 'root')
