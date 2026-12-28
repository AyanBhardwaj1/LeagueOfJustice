"""Generalised cylinders for limbs and torso: a smooth axis, elliptic sections at stations along it, and muscle bellies as
bumps in (station, angle) on top. This is how real proportions get in: every section is a measured width and depth."""
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from sdf import Shape, V, length, nrm, gs

def _angdiff(a, b): return (a-b+np.pi) % (2*np.pi)-np.pi

class Limb(Shape):
    """axis: joint points (k, 3) the limb passes through. front: a vector that says which way 'front' (angle 0) points at the start.
    stations: rows (s, a, b) or (s, a, b, cu, cv): at arc fraction s the section is an ellipse with half-width a along the front
    axis... no: a along SIDE (angle 90 deg), b along FRONT (angle 0), centred at (cu along side, cv along front).
    bumps: rows (s, angle_deg, s_width, angle_width_deg, height): positive height = a muscle, negative = a groove.
    cap0/cap1: how the ends close: 'flat' (buried), or a radius for a round end."""
    def __init__(s, axis, front, stations, bumps=(), samples=48, cap0='flat', cap1='flat', name=''):
        P = np.asarray(axis, float); s.name = name
        if len(P) > 2:
            d = np.r_[0, np.cumsum(length(np.diff(P, axis=0)))]; cs = CubicSpline(d/d[-1], P, bc_type='natural'); u = np.linspace(0, 1, samples); A = cs(u)
        else: A = P[0]+(P[1]-P[0])*np.linspace(0, 1, 12)[:, None]
        D = np.diff(A, axis=0); Lg = length(D); S = np.r_[0, np.cumsum(Lg)]; s.A, s.D, s.Lg, s.S, s.Ltot = A, D, Lg, S, S[-1]
        T = nrm(np.r_[D[:1], (D[1:]+D[:-1])/2, D[-1:]]); F = np.zeros_like(T); f = nrm(np.asarray(front, float)-T[0]*(np.asarray(front, float)@T[0]))
        for i in range(len(T)):                                       # parallel transport of 'front' along the axis
            if i: f = f-T[i]*(f@T[i]); f = nrm(f)
            F[i] = f
        s.T, s.F, s.G = T, F, np.cross(T, F)                          # G = side axis (angle +90)
        st = np.array(stations, float);
        if st.shape[1] == 3: st = np.c_[st, np.zeros((len(st), 2))]
        uu = np.linspace(0, 1, 257); s.uu = uu; s.sec = np.stack([PchipInterpolator(st[:, 0], st[:, k])(np.clip(uu, st[0, 0], st[-1, 0])) for k in range(1, 5)], 1)
        s.bumps = np.array(bumps, float).reshape(-1, 5); s.cap0, s.cap1 = cap0, cap1
        m = s.sec[:, :2].max()+np.abs(s.sec[:, 2:]).max()+(s.bumps[:, 4].clip(0).sum() if len(s.bumps) else 0)+.005
        s.lo, s.hi = A.min(0)-m, A.max(0)+m

    def local(s, p):
        """Arc fraction, side and front coordinates, and how far past an end the point lies."""
        N = len(p); best = np.full(N, np.inf); seg = np.zeros(N, int); tt = np.zeros(N)
        for j in range(len(s.D)):
            w = p-s.A[j]; t = np.clip((w@s.D[j])/(s.Lg[j]**2), 0, 1); q = w-t[:, None]*s.D[j]; d2 = (q*q).sum(1); m = d2 < best
            best[m], seg[m], tt[m] = d2[m], j, t[m]
        c = s.A[seg]+tt[:, None]*s.D[seg]; q = p-c; sf = (s.S[seg]+tt*s.Lg[seg])/s.Ltot
        Fi = s.F[seg]*(1-tt[:, None])+s.F[seg+1]*tt[:, None]; Ti = nrm(s.D[seg]); Fi = nrm(Fi-Ti*(Fi*Ti).sum(1, keepdims=True)); Gi = np.cross(Ti, Fi)
        u, v = (q*Gi).sum(1), (q*Fi).sum(1); al = (q*Ti).sum(1)
        over = np.where(sf <= 0, -al, np.where(sf >= 1, al, 0.)); return sf, u, v, over

    def secat(s, sf):
        x = np.clip(sf, 0, 1)*256; i = np.minimum(x.astype(int), 255); fr = (x-i)[:, None]; return (s.sec[i]*(1-fr)+s.sec[i+1]*fr).T
    def radius(s, sf, ang):
        a, b, cu, cv = s.secat(sf)
        R = a*b/np.sqrt((b*np.sin(ang))**2+(a*np.cos(ang))**2+1e-18)
        for s0, a0, sw, aw, h in s.bumps: R = R+h*gs(sf-s0, sw)*gs(_angdiff(ang, np.radians(a0)), np.radians(aw))
        return R, cu, cv

    def f(s, p):
        sf, u, v, over = s.local(p); _, _, cu, cv = s.secat(sf)
        x, y = u-cu, v-cv; ang = np.arctan2(x, y); r = np.hypot(x, y); R, _, _ = s.radius(sf, ang); d = r-R
        for end, cap in ((0, s.cap0), (1, s.cap1)):
            m = (sf <= 0) if end == 0 else (sf >= 1)
            if not m.any(): continue
            if cap == 'flat': d[m] = np.maximum(d[m], over[m])
            else: rr = float(cap); dm = d[m]; o = over[m]; d[m] = np.where(o > 0, np.sqrt(np.maximum(dm+rr, 0)**2+o**2)-rr, dm)
        return d

class Torso(Shape):
    """Star-shaped round a vertical axis. levels: rows (y, half_width, z_front, z_back, squareness); bumps as in Limb but
    (y, angle_deg, y_width, angle_width_deg, height), angle 0 = front, 90 = the figure's left. Mirror-symmetric in x."""
    def __init__(s, levels, bumps=(), y0=None, y1=None):
        L = np.array(levels, float); s.y = np.linspace(L[0, 0], L[-1, 0], 400); s.tab = np.stack([PchipInterpolator(L[:, 0], L[:, k])(s.y) for k in range(1, 5)], 1)
        s.bumps = np.array(bumps, float).reshape(-1, 5); s.y0, s.y1 = L[0, 0] if y0 is None else y0, L[-1, 0] if y1 is None else y1
        w = s.tab[:, 0].max()+.02; s.lo, s.hi = V(-w, L[0, 0]-.02, s.tab[:, 2].min()-.03), V(w, L[-1, 0]+.02, s.tab[:, 1].max()+.03)
    def sec(s, y):
        x = np.clip((y-s.y[0])/(s.y[-1]-s.y[0]), 0, 1)*399; i = np.minimum(x.astype(int), 398); fr = (x-i)[:, None]; return (s.tab[i]*(1-fr)+s.tab[i+1]*fr).T
    def R(s, y, ang):
        w, zf, zb, n = s.sec(y); zc = (zf+zb)/2; dd = (zf-zb)/2
        R = (np.abs(np.sin(ang)/w)**n+np.abs(np.cos(ang)/dd)**n)**(-1/n)
        ab = np.abs(ang)
        for y0, a0, yw, aw, h in s.bumps: R = R+h*gs(y-y0, yw)*gs(_angdiff(ab, np.radians(abs(a0))), np.radians(aw))
        return R, zc
    def f(s, p):
        y = np.clip(p[:, 1], s.y[0], s.y[-1]); w, zf, zb, n = s.sec(y); zc = (zf+zb)/2; x, z = p[:, 0], p[:, 2]-zc; ang = np.arctan2(x, z); r = np.hypot(x, z)
        R, _ = s.R(y, ang); d = (r-R)*.92
        d = np.maximum(d, np.maximum(s.y0-p[:, 1], p[:, 1]-s.y1)); return d
