"""Signed distance shapes for sculpting people. Metres unless a module says otherwise; y up, z forward, +x is the figure's left.

Every shape is a Shape: callable on (n, 3) points, with a bounding box. Unions only evaluate the members whose box (grown by the
blend radius) is near the points, so a body made of a few hundred parts stays fast in numpy.
"""
import numpy as np

V = lambda *a: np.array(a, np.float64)
def length(p): return np.sqrt((p*p).sum(-1))
def nrm(a): return a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def ss(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def gs(x, s): return np.exp(-(x/s)**2)
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b)-h*h*k*.25
def smax(a, b, k): return -smin(-a, -b, k)
def rot_m(e):
    """Rotation from Euler angles (x, y, z) in radians, applied as R = Rz Ry Rx."""
    a, b, c = e; ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    return np.array([[cb*cc, sa*sb*cc-ca*sc, ca*sb*cc+sa*sc], [cb*sc, sa*sb*sc+ca*cc, ca*sb*sc-sa*cc], [-sb, sa*cb, ca*cb]])
def frame_from(z, up=(0, 1, 0)):
    """Orthonormal frame whose third axis is z."""
    z = nrm(np.asarray(z, float)); u = np.asarray(up, float)
    if abs(z@nrm(u)) > .95: u = V(1, 0, 0) if abs(z[0]) < .9 else V(0, 0, 1)
    x = nrm(np.cross(u, z)); y = np.cross(z, x); return np.stack([x, y, z], 1)

class Shape:
    lo = hi = None
    def __call__(self, p): return self.f(p)
    def f(self, p): raise NotImplementedError
    def box(self): return self.lo, self.hi

class Fn(Shape):
    def __init__(s, f, lo=None, hi=None): s.fn, s.lo, s.hi = f, None if lo is None else V(*lo), None if hi is None else V(*hi)
    def f(s, p): return s.fn(p)

class Sphere(Shape):
    def __init__(s, c, r): s.c, s.r = V(*c), r; s.lo, s.hi = s.c-r, s.c+r
    def f(s, p): return length(p-s.c)-s.r

class Ellipsoid(Shape):
    def __init__(s, c, r, rot=None):
        s.c, s.r = V(*c), V(*r); s.R = None if rot is None else (rot if np.ndim(rot) == 2 else rot_m(rot)); m = s.r.max(); s.lo, s.hi = s.c-m, s.c+m
    def f(s, p):
        q = p-s.c
        if s.R is not None: q = q@s.R
        k0 = length(q/s.r); k1 = length(q/(s.r*s.r)); return k0*(k0-1)/np.maximum(k1, 1e-12)

class Capsule(Shape):
    """Round cone from a (radius ra) to b (radius rb)."""
    def __init__(s, a, b, ra, rb=None):
        s.a, s.b = V(*a), V(*b); s.ra = ra; s.rb = ra if rb is None else rb; s.d = s.b-s.a; s.L2 = max(s.d@s.d, 1e-12); m = max(s.ra, s.rb)
        s.lo, s.hi = np.minimum(s.a, s.b)-m, np.maximum(s.a, s.b)+m
    def f(s, p):
        t = np.clip(((p-s.a)@s.d)/s.L2, 0, 1); return length(p-s.a-s.d*t[:, None])-(s.ra+(s.rb-s.ra)*t)

class RBox(Shape):
    def __init__(s, c, h, r, rot=None):
        s.c, s.h, s.r = V(*c), V(*h), r; s.R = None if rot is None else (rot if np.ndim(rot) == 2 else rot_m(rot)); m = np.linalg.norm(s.h); s.lo, s.hi = s.c-m, s.c+m
    def f(s, p):
        q = p-s.c
        if s.R is not None: q = q@s.R
        q = np.abs(q)-(s.h-s.r); return length(np.maximum(q, 0))+np.minimum(q.max(-1), 0)-s.r

class Union(Shape):
    """Smooth union. Members far from a point (outside their box grown by `reach`) are skipped there."""
    def __init__(s, parts, k=.01, reach=None):
        s.parts = [q for q in parts if q is not None]; s.k = k; s.reach = max(k*1.5, .006) if reach is None else reach
        boxes = [q.box() for q in s.parts]
        if all(b[0] is not None for b in boxes): s.lo = np.min([b[0] for b in boxes], 0); s.hi = np.max([b[1] for b in boxes], 0)
    def f(s, p):
        d = np.full(len(p), 1e3)
        for q in s.parts:
            lo, hi = q.box()
            if lo is None: d = smin(d, q(p), s.k); continue
            g = s.reach; m = np.all((p >= lo-g) & (p <= hi+g), 1)
            if not m.any(): continue
            if m.all(): d = smin(d, q(p), s.k); continue
            d[m] = smin(d[m], q(p[m]), s.k)
        return d

class Cut(Shape):
    """a minus b, blended over k."""
    def __init__(s, a, b, k=.004): s.a, s.b, s.k = a, b, k; s.lo, s.hi = a.box()
    def f(s, p):
        d = s.a(p); lo, hi = s.b.box()
        m = np.ones(len(p), bool) if lo is None else np.all((p >= lo-s.k*2) & (p <= hi+s.k*2), 1)
        if m.any(): d = d.copy(); d[m] = smax(d[m], -s.b(p[m]), s.k)
        return d

class Inter(Shape):
    def __init__(s, a, b, k=.004): s.a, s.b, s.k = a, b, k; s.lo, s.hi = a.box()
    def f(s, p): return smax(s.a(p), s.b(p), s.k)

class Offset(Shape):
    def __init__(s, a, r): s.a, s.r = a, r; lo, hi = a.box(); s.lo, s.hi = (None, None) if lo is None else (lo-max(r, 0), hi+max(r, 0))
    def f(s, p): return s.a(p)-s.r

class Displace(Shape):
    """a minus a height field h(p) (positive h pushes the surface out). `amp` bounds |h| for the box."""
    def __init__(s, a, h, amp=.01): s.a, s.h = a, h; lo, hi = a.box(); s.lo, s.hi = (None, None) if lo is None else (lo-amp, hi+amp)
    def f(s, p): return s.a(p)-s.h(p)

class Local(Shape):
    """Only exact inside a box; outside it returns the distance to the box plus a margin (safe for unions)."""
    def __init__(s, a, lo, hi, m=.01): s.a, s.lo, s.hi, s.m = a, V(*lo), V(*hi), m
    def f(s, p):
        d = length(np.maximum(np.maximum(s.lo-p, p-s.hi), 0)); r = d+s.m; i = d < s.m
        if i.any(): r[i] = s.a(p[i])
        return r

class Transformed(Shape):
    """A shape built in its own frame: p_local = (p - origin) @ R, scaled by s."""
    def __init__(s, a, origin, R=None, scale=1.):
        s.a, s.o, s.R, s.s = a, V(*origin), np.eye(3) if R is None else R, scale; lo, hi = a.box()
        if lo is not None:
            c = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])])*scale@s.R.T+s.o; s.lo, s.hi = c.min(0), c.max(0)
    def f(s, p): return s.a(((p-s.o)@s.R)/s.s)*s.s

def grad(f, p, e=2e-4):
    n = np.stack([f(p+e*np.eye(3)[i])-f(p-e*np.eye(3)[i]) for i in range(3)], -1); return n/np.maximum(length(n)[:, None], 1e-12)
def project(f, p, e=2e-4, it=3, clamp=None):
    """Moves points onto the surface along the field's gradient."""
    for _ in range(it):
        d = f(p)
        if clamp is not None: d = np.clip(d, -clamp, clamp)
        p = p-grad(f, p, e)*d[:, None]*.9
    return p
