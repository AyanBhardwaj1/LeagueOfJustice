"""Parts of the head that are not skin: the split between the lips, teeth, gums, tongue, the dark of the mouth, eyeballs.
Head millimetres (face.py space). cut_mouth and ball are from the agent office pipeline (rig.py, people_build.py)."""
import numpy as np
from fig import V, length, union, ellipsoid, rbox
from head_util import ss, gs
from sdf import Fn
from mesher import band_mesh, vnormals
import qem

def cut_mouth(F, v, t):
    """Splits the closed lips along the mouth line, so the jaw can really open."""
    w = F.c['mouthw']+.5; v = v.copy(); sd = v[:, 1]-F.mouthline(v[:, 0]); reg = (np.abs(v[:, 0]) < w) & (v[:, 2] > 55); near = reg & (np.abs(sd) < .45) & (np.abs(sd) < 3); v[near, 1] -= sd[near]; sd[near] = 0
    V_ = list(v); S = list(sd); R = list(reg); E = {}; out = []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in E: q = S[a]/(S[a]-S[b]); E[k] = len(V_); V_.append(V_[a]+(V_[b]-V_[a])*q); S.append(0.); R.append(True)
        return E[k]
    cross = lambda a, b: R[a] and R[b] and S[a]*S[b] < 0
    for a, b, c in t:
        if not (reg[a] or reg[b] or reg[c]): out.append((a, b, c)); continue
        x = [cross(a, b), cross(b, c), cross(c, a)]; n = sum(x)
        if n == 0: out.append((a, b, c)); continue
        while not x[0] or (n == 2 and not x[1]): a, b, c = b, c, a; x = x[1:]+x[:1]
        m = mid(a, b)
        if n == 1: out += [(a, m, c), (m, b, c)]
        else: k = mid(b, c); out += [(m, b, k), (a, m, k), (a, k, c)]
    v = np.array(V_); t = np.array(out); s = np.array(S); on = np.array(R) & (np.abs(s) < 1e-6); tri = s[t]; low = tri.min(1) < -1e-6; low &= np.array(R)[t].any(1) & (tri.max(1) <= 1e-6); up = ~low                                                  # slivers lying along the line go with the upper lip
    onl = np.zeros(len(v), bool); onl[t[low]] = True; onu = np.zeros(len(v), bool); onu[t[up]] = True; both = np.where(on & onl & onu)[0]; both = both[np.argsort(v[both, 0])]; inner = both[1:-1]; new = np.full(len(v), -1); new[inner] = len(v)+np.arange(len(inner))
    v = np.concatenate([v, v[inner]]); L = t[low]; t[low] = np.where(new[L] >= 0, new[L], L); side = np.zeros(len(v)); m = len(onl); side[:m] = np.where(on & onl & ~onu, -1, np.where(on & onu & ~onl, 1, 0)); side[len(v)-len(inner):] = -1; side[inner] = 1; return v, t, side, both

def ball(c, r, nu=26, nv=18, cut=1.9):                        # front of an eyeball, pole forward, with the cornea standing out
    A, Bt = np.meshgrid(np.linspace(0, 1, nv)**1.05*cut, np.arange(nu)*2*np.pi/nu, indexing='ij'); d = np.stack([np.sin(A)*np.cos(Bt), np.sin(A)*np.sin(Bt), np.cos(A)], -1).reshape(-1, 3); R = r+1.05*np.maximum(np.cos(np.minimum(A/.52, 1)*np.pi/2), 0).reshape(-1)**.8
    I = np.arange((nv-1)*nu).reshape(nv-1, nu); J = np.roll(I, -1, 1); t = np.concatenate([np.stack([I, I+nu, J+nu], -1).reshape(-1, 3), np.stack([I, J+nu, J], -1).reshape(-1, 3)]); return V(*c)+d*R[:, None], t, d


def _grad(f, a, e=.3):
    n = np.stack([f(a+e*np.eye(3)[i])-f(a-e*np.eye(3)[i]) for i in range(3)], -1); return n/np.maximum(length(n)[:, None], 1e-9)
def _mesh(g, lo, hi, h, target):
    v, t = band_mesh(Fn(g), lo, hi, h, lip=1.6)
    if len(t) > target: v, t, _ = qem.simplify(v, t, target, klen=1e-3)
    for _ in range(2): v = v-_grad(g, v)*g(v)[:, None]*.9
    return v, t, _grad(g, v)

def mouth_parts(F):
    """Teeth (upper, lower), tongue and the dark bag behind them. Returns list of dict(v, t, n, kind, jaw) in head mm."""
    ml = F.mouthline(0.); c = F.c; arch = lambda x: 76.5+c['chin']*.3-x*x/27.-(np.abs(x)/19)**4*2.5; out = []
    def teeth(up):
        xs, ws = (np.array([4.3, 12.3, 19.2, 25.3]), (4.2, 3.4, 3.7, 3.3)) if up else (np.array([2.8, 8.4, 14.3, 20.6]), (2.75, 2.9, 3.3, 3.3)); fs = []
        for x0, r in zip(xs*.90, ws):
            for s in (1, -1): x = s*x0; a = np.arctan(-2*x/27.); L = (5.2 if x0 < 6 else 4.6)*(1 if up else .86); fs.append(rbox((x, ml+(-1.3+L if up else -2.4-L), arch(abs(x))-(0 if up else 2.6)), (r*.9, L, 2.3), 1.5, (0, a, 0)))
        gum = lambda p: np.maximum(np.abs(p[..., 2]-arch(np.abs(p[..., 0]))+(1.2 if up else 3.6))-2.6, np.maximum(np.abs(p[..., 0])-25, (ml+5.6-p[..., 1]) if up else (p[..., 1]-ml+10.2))); return union(union(*fs, k=.35), gum, k=1.2)
    for up in (1, 0):
        g = teeth(up); v, t, n = _mesh(g, (-27, ml+(-3 if up else -17), 46), (27, ml+(17 if up else 0), 82), .8, 520)
        gum = (v[:, 1] > ml+6.8) if up else (v[:, 1] < ml-10.6); out.append(dict(v=v, t=t, n=n, kind='teeth', jaw=0. if up else 1., gum=gum.astype(float)))
    g = ellipsoid((0, ml-9.5, 54), (17, 6.5, 20)); v, t, n = _mesh(g, (-20, ml-18, 30), (20, ml, 78), 2.0, 300); out.append(dict(v=v, t=t, n=n, kind='tongue', jaw=.85))
    g = ellipsoid((0, ml-1, 46), (31, 24, 26)); v, t, n = _mesh(g, (-34, ml-28, 15), (34, ml+26, 76), 4., 400); out.append(dict(v=v, t=t[:, ::-1], n=-n, kind='mouthbag', jaw=.5))
    return out
