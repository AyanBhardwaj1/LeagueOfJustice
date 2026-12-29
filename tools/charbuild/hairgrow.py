"""(From the agent office hair.py.) Hair as strips of strands, grown from the scalp: each strip follows a flow, keeps clear of the skull and falls with its own weight. Millimetres, head space.

Every style returns a list of strips dict(p=(n,k,3) centre lines, w=(n,k) half widths, up=(n,k,3) which way the flat side faces, seed, shade) and of solid meshes.
"""
import numpy as np
from fig import V, length, tube
from sculpt_compat import grad, fit_to, band_mesh, reduce_
from head_util import ss, gs

nrm = lambda a: a/np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
LINE = [(0, 67), (18, 67.5), (30, 63), (41, 56), (48, 38), (53, 14), (58, -8), (64, -15), (71, -12), (76, 20), (92, 27), (110, 22), (122, -6), (132, -38), (150, -55), (180, -58)]
def scalp(c=None, front=0., recede=0., line=LINE, soft=(-1.5, 3.5)):
    a, h = np.array(line, float).T
    def f(p):
        t = np.degrees(np.arctan2(np.abs(p[..., 0]), p[..., 2]+10)); y = np.interp(t, a, h)+front*gs(t/45, 1)+recede*gs((t-34)/13, 1); from facepaint import noise; return ss(*soft, p[..., 1]-y+2.4*noise(p, 3.1)+1.5*noise(p, 9.))
    return f
def roots(F, n, mask, rng, jit=.35):
    i = np.arange(n)+.5; ph = np.arccos(1-2*i/n); th = i*2.399963; d = np.stack([np.sin(ph)*np.sin(th), np.cos(ph), np.sin(ph)*np.cos(th)], -1)+rng.normal(0, jit*2/np.sqrt(n), (n, 3)); p = fit_to(F.base, nrm(d)*90, .8, 4)
    for _ in range(6): p = p-grad(F.base, p, .8)*F.base(p)[:, None]*.9
    k = mask(p) > rng.random(n)*.9+.05; return p[k]
def grow(F, r, d0, L, K, aim, stiff, clear, rng, wob=0.):
    """Walks every root K-1 steps. aim(p, t) is the wanted direction, stiff how fast it turns there, clear(t) the least height over the skin."""
    p = r+grad(F.base, r, .8)*.2; d = nrm(d0); out = [p.copy()]; n = len(r); L = np.broadcast_to(L, n); ph = rng.random((n, 3))*6.28
    for k in range(1, K):
        t = k/(K-1); a = nrm(aim(p, t)); d = nrm(d*(1-stiff)+a*stiff+(wob*np.sin(ph+t*7) if wob else 0)); p = p+d*(L/(K-1))[:, None]
        g = grad(F.base, p, .8); s = F.base(p); lift = np.maximum(clear(t)-s, 0); p = p+g*lift[:, None]; d = nrm(p-out[-1]); out.append(p.copy())
    return np.stack(out, 1)
def strips(F, P, w, rng, seedbase=0, shade=1., facing=None, twist=.35, root=.6, tip=.55):
    n, K, _ = P.shape; t = np.linspace(0, 1, K); g = grad(F.base, P.reshape(-1, 3), 1.).reshape(P.shape) if facing is None else facing; T = nrm(np.gradient(P, axis=1)); g = g+nrm(np.cross(T, g))*(rng.normal(0, twist, (n, 1, 1)))
    prof = np.minimum(root+(1-root)*np.minimum(t/.25, 1), 1-(1-tip)*np.maximum(t-.55, 0)/.45); return dict(p=P, w=np.broadcast_to(np.asarray(w).reshape(-1, 1), (n, 1))*prof*rng.uniform(.75, 1.2, (n, 1)), up=g, seed=rng.random(n), shade=np.broadcast_to(shade, n)*rng.uniform(.80, 1.18, n))
RIGHT = V(1, 0, 0); UP = V(0, 1, 0); FWD = V(0, 0, 1); A = lambda *v: np.array(v, float)

def short(F, mask, rng, n=420, L=(9, 15), w=1.7, clear=1.2, flow=None):          # clipped sides, lying down
    r = roots(F, n, mask, rng); g = grad(F.base, r, 1.); fl = flow or (lambda p: A(0, -1, -.55)+0*p); d = nrm(fl(r)-g*(fl(r)*g).sum(-1, keepdims=True)+g*.35); return strips(F, grow(F, r, d, rng.uniform(*L, len(r)), 3, lambda p, t: fl(p), .35, lambda t: clear*(.3+t), rng), w, rng, twist=.25, root=.4, tip=.3)

def bob(F, c, rng, sc):                                        # chin length, side parting, swept fringe
    px = 20.; out = []; dp = deep(c, 0, 26)
    for layer, (n, lift, w) in enumerate(((300, 1.5, 5.), (440, 3.5, 4.), (440, 5.5, 3.2), (900, 3., 2.6))):
        r = roots(F, n, sc if layer < 3 else (lambda p: sc(p)*(1-dp(p))*(p[..., 2] > 5)), rng); side = np.where(r[:, 0] > px-.02*np.maximum(-r[:, 2], 0)*8, 1., -1.); front = ss(25, 62, r[:, 2])*ss(40, 62, r[:, 1]); g = grad(F.base, r, 1.); d = nrm(g*.35+np.stack([side*.9, .15+0*side, -.05-front*.0], -1)); top = r[:, 1]
        bottom = -70-6*rng.random(len(r))-8*gs(r[:, 2]/50, 1); L = np.clip((top-bottom)*1.05+18+22*(top > 80), 40, 240); fr = (front > .4) & (side < 0); L = np.where(fr, rng.uniform(78, 118, len(r)), L)
        s2 = side[:, None]; f2 = front[:, None]
        def aim(p, t):
            around = nrm(np.stack([np.sign(p[:, 0])*np.abs(p[:, 2])*0, -np.ones(len(p)), 0*p[:, 2]], -1)); a = A(0, -1, 0)+s2*A(1, 0, 0)*max(0, .55-t*2.2); a = a+f2*(s2 < 0)*A(-1.1, .25, .10)*max(0, .95-t*1.0); a = a+np.stack([-np.sign(p[:, 0])*ss(-45, -78, p[:, 1])*.55, 0*p[:, 0], .10*ss(-20, -70, p[:, 1])], -1); return a
        P = grow(F, r, d, L, 8, aim, .52, lambda t: lift*(.35+.8*min(t*2.2, 1)), rng, .02); P = keepoff(F, P); out.append(strips(F, P, w, rng, shade=[.85, 1., 1.08, 1.][layer], twist=.20, tip=.8))
    fl = lambda p: np.stack([np.where(p[:, 0] > px-.16*np.maximum(-p[:, 2], 0), 1., -1.)*(.25+ss(40, 100, p[:, 1])), -np.ones(len(p)), -.15+0*p[:, 0]], 1); return out+[fringe_fuzz(F, rng, sc, 260)], [cap(F, lambda p: 5.*ss(.35, 1., sc(p))-1.0-1.4*gs((p[..., 0]-px+.16*np.maximum(-p[..., 2], 0))/3., 1)*ss(60, 80, p[..., 1]), fl, .92)]
def keepoff(F, P, face=True):                                 # nothing hangs over the eyes
    x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; w = ss(52, 40, x)*ss(24, 8, y)*ss(30, 50, z); Q = P.copy(); Q[..., 0] += np.sign(P[..., 0])*w*(54-x); return Q
def deep(c, lo=-1, hi=24): return scalp(c, **c.get('hairline', {}), soft=(lo, hi))        # 0 at the hairline, 1 well inside it
def cap(F, H, flow, tone=.8, tris=1700, h=2.4):
    """The body of the hair: a soft shell H(p) millimetres over the scalp (negative = none), which carries its strand direction, so the strips on top never show skin."""
    f = lambda p: F.base(p)-H(p); v, t = band_mesh(f, (-104, -96, -140), (104, 158, 112), h, lip=1.6); v, t = reduce_(v, t[F.base(v)[t].max(1) > -.6], tris); u, t = np.unique(t, return_inverse=True); v = fit_to(f, v[u], 1.); t = t.reshape(-1, 3); n = grad(f, v, 1.2); edge = ss(-.1, .75, F.base(v)); d = flow(v); d = nrm(d-n*(d*n).sum(-1, keepdims=True)); return 'cap', (v, t, n, d, tone, edge)
def ride(F, p, L, k, H, flow, turn=0., wave=0., phase=0., settle=.30, dip=.0):
    """Walks along the skull with the flow, at a height that rises from the root and settles again, so hair lies instead of standing up."""
    n0 = len(p); P = np.empty((n0, k, 3)); q = p.copy(); f0 = flow(p); L, H, turn, wave = (np.broadcast_to(a, n0) for a in (L, H, turn, wave))
    for i, s in enumerate(np.linspace(0, 1, k)):
        n = grad(F.base, q, .8); f = nrm(.3*f0+.7*flow(q)); b = np.cross(n, f); a = turn*(1-.4*s)+wave*np.cos(phase+s*5.5); f = f*np.cos(a)[:, None]+b*np.sin(a)[:, None]; f = nrm(f-n*(f*n).sum(1)[:, None])
        rise = 1-(1-min(s/.46, 1))**2.; P[:, i] = q+n*(H*rise*(1-settle*s**3)+.3)[:, None]; pace = .30+1.35*ss(.05, .55, s); q = q+f*(L/(k-1)*pace)[:, None]; q = q-grad(F.base, q, .8)*F.base(q)[:, None]
    return P
def lockwise(p, rng, gap, *spread):                           # neighbours share their bend and length, which makes locks
    from scipy.spatial import cKDTree
    m = max(8, int(len(p)/gap)); c = p[rng.choice(len(p), m, replace=False)]; own = cKDTree(c).query(p)[1]; return [rng.normal(size=m)[own]*s for s in spread]
def clipped(F, mask, rng, n, flow, L=(5, 11), w=.75, shade=.95):                          # short sides: many fine hairs lying almost flat
    r = roots(F, n, mask, rng); g = grad(F.base, r, 1.); d = flow(r)+rng.normal(0, .10, r.shape); d = nrm(d-g*(d*g).sum(-1, keepdims=True)); L = rng.uniform(*L, len(r)); P = [r-g*.2]
    for s in (0., 1.): q = P[-1]+nrm(d*(.8+.5*s)+grad(F.base, P[-1], 1.)*(.42*(1-s)+.04))*(L/2)[:, None]; P.append(q)
    return strips(F, np.stack(P, 1), w, rng, shade=shade, twist=.12, root=.5, tip=.35)
def fringe_fuzz(F, rng, sc, n=420, up=.5, L=(5, 11)):                    # sparse fine hairs that carry the hairline into the skin
    e = lambda p: sc(p)*(1-sc(p))*4; r = roots(F, n*9, lambda p: e(p)*(p[..., 2] > -30), rng)[:n]; g = grad(F.base, r, 1.); fr = (r[:, 2] > 38)[:, None]; d = np.where(fr, A(.05, up, -.8), A(0, -.6, -.6))+rng.normal(0, .18, r.shape); d = nrm(d-g*(d*g).sum(-1, keepdims=True)); L = rng.uniform(*L, len(r))[:, None]; return strips(F, np.stack([r-g*.2, r+d*L*.5+g*.9, r+d*L+g*.7], 1), .42, rng, shade=.9, twist=.1, root=.7, tip=.2)
def sweep(F, c, rng, sc):                                     # clipped sides and a full top brushed up and back
    top = lambda p: ss(54, 74, p[..., 1]+.12*np.clip(-p[..., 2], -20, 60)-.06*np.abs(p[..., 0])); fl = lambda p: nrm(np.stack([-.16-.10*ss(0, 60, p[:, 2])+.004*p[:, 0], -.10+0*p[:, 0], -np.ones(len(p))], 1)); side = lambda p: A(0, -1, -.75)+0*p; both_ = lambda p: nrm(fl(p)*top(p)[:, None]+side(p)*(1-top(p))[:, None]*.8)
    ht = lambda p: (6+15*ss(-20, 58, p[..., 2])+3*ss(-80, 10, p[..., 2]))*(1-.55*ss(24, 60, np.abs(p[..., 0]+6))); dp = deep(c); H = lambda p: ss(.3, .9, sc(p))*(1.1+top(p)*(.22+.78*dp(p))*(ht(p)*.72+1.6*np.sin(p[..., 0]*.42+.03*p[..., 2]+2*np.sin(p[..., 2]*.05))*ss(-60, 20, p[..., 2])))-.9
    out = []
    for n, a, b, w, sh in ((420, -1., 1., 2.4, .85), (640, 0., 2., 1.9, 1.), (420, 1., 3.2, 1.3, 1.12)):
        r = roots(F, n, lambda p: sc(p)*top(p), rng); tn, wv, dl, dh = lockwise(r, rng, 6, .14, .08, .10, .08); fr = ss(-30, 65, r[:, 2]); L = (36+44*fr)*(1+dl)*rng.uniform(.92, 1.08, len(r)); out.append(strips(F, ride(F, r, L, 8, np.maximum(ht(r)*.72*(1+dh)*top(r)*(.22+.78*dp(r))+rng.uniform(a, b, len(r))+.6, .5), fl, tn, .05+np.abs(wv), wv*40, .15), w, rng, shade=sh, twist=.12, tip=.35, root=.45))
    return out+[fringe_fuzz(F, rng, sc, 380)], [cap(F, H, both_, .72)]
def curls(F, c, rng, sc):
    out = []
    for n, lift, w, sh in ((300, 5, 2.7, .72), (380, 13, 2.4, .95), (360, 21, 2.0, 1.08), (150, 3, 1.7, 1.), (151, 12, 2.0, 1.05)):
        edge = n == 150; dp = deep(c, 2, 26); r = roots(F, n*(6 if n in (150, 151) else 1), (lambda p: sc(p)*(1-dp(p))*(p[..., 2] > -40)) if edge else (lambda p: sc(p)*(np.abs(p[..., 0]+12) < 30)*(p[..., 1] > 62)*(p[..., 2] > -50)) if n == 151 else sc, rng); g = grad(F.base, r, 1.); side = np.where(r[:, 0]+(rng.normal(0, 22, len(r)) if n == 151 else 0) > -12, 1., -1.); top = ss(20, 90, r[:, 1]); fr = ss(30, 65, r[:, 2]); d = nrm(g*1.2+np.stack([side*.35, .4+0*side, .1*fr], -1)); L = np.clip((r[:, 1]+78)*.95+34, 60, 200)*rng.uniform(.82, 1.08, len(r))*(.5 if edge else 1); K = 16
        L = np.where(fr > .5, np.minimum(L, rng.uniform(80, 130, len(r))), L); s2 = side[:, None]
        P = grow(F, r, d, L, K, lambda p, t: A(0, -1, 0)+s2*A(1.0, 0, 0)*max(0, .7-t*1.5)+nrm(p*V(1, 0, 1))*.32*(t < .75)-nrm(p*V(1, 0, 1))*.25*(t > .8), .34, lambda t: lift*(.4+.9*min(1, t*2)), rng, .10)
        P = keepoff(F, P); T = nrm(np.gradient(P, axis=1)); N2 = grad(F.base, P.reshape(-1, 3), 1.).reshape(P.shape); N1 = nrm(np.cross(T, N2)); t = np.linspace(0, 1, K); s = t*L[:, None]; wl = rng.uniform(40, 62, (len(r), 1)); a = rng.random((len(r), 1))*6.28+s/wl*6.283*np.where(rng.random((len(r), 1)) < .5, 1, -1); R = (rng.uniform(4.2, 7.4, (len(r), 1))*np.minimum(t*3.2, 1))[..., None]
        off = N1*np.cos(a)[..., None]+N2*np.sin(a)[..., None]*.6; Q = P+off*R; k = F.base(Q)[..., None]; Q = Q+grad(F.base, Q.reshape(-1, 3), 1.).reshape(Q.shape)*np.maximum(1.5-k, 0); q = strips(F, Q, w, rng, shade=sh, facing=N2+off*.35, twist=.25, tip=.38, root=.5); out.append(q)
    return out, [cap(F, lambda p: (8+3*np.sin(p[..., 0]*.21+np.sin(p[..., 2]*.13)*2)*np.sin(p[..., 1]*.17+p[..., 2]*.11))*ss(.35, 1., sc(p))-1., lambda p: np.stack([.7*np.sin(p[:, 1]*.35+p[:, 2]*.2), -np.ones(len(p)), .7*np.cos(p[:, 1]*.3+p[:, 0]*.2)], 1), .32)]
def combed(p, knot): w = ss(-35, 35, p[:, 2])[:, None]; return nrm(nrm(knot-p)*(1-w)+w*np.stack([.010*p[:, 0], (.30 if knot[1] > 0 else -.02)+0*p[:, 0], -np.ones(len(p))], 1))
def back(F, c, rng, sc, knot, tight=3.):                      # brushed back to one point
    out = []
    for n, lift, w, sh in ((260, 1.6, 4.0, .85), (420, 2.8, 3.0, 1.)):
        r = roots(F, n, lambda p: sc(p)*(1-ss(28, 16, p[..., 1])*ss(-32, -22, p[..., 2])), rng); g = grad(F.base, r, 1.); to = combed(r, knot); d = nrm(to-g*(to*g).sum(-1, keepdims=True)+g*.12); L = length(knot-r)*np.where(r[:, 2] > 0, 1.22, 1.12)+6
        P = ride(F, r, L, 9, lift*rng.uniform(.8, 1.3, len(r)), lambda p: combed(p, knot), rng.normal(0, .06, len(r)), .05, rng.uniform(0, 6, len(r)), .1); e = ss(16, 0, length(P-knot))[..., None]; out.append(strips(F, P, w, rng, shade=sh, twist=.10, tip=.7))
    return out
def slick(F, sc, knot, h=2.2): return cap(F, lambda p: (h+.55*np.sin(np.arctan2(p[..., 0]-knot[0], np.where(np.abs(knot[1]) > 80, p[..., 2]-knot[2], p[..., 1]-knot[1]))*26))*ss(.35, 1., sc(p))-.8, lambda p: combed(p, knot), .85)
def wrap(path, R, rng, n, w, turns=(.0, .5), flat=1., shade=1., K=None):                 # strips that follow a thick tube, for braids, buns and locks
    path = np.asarray(path, float); m = len(path); T = nrm(np.gradient(path, axis=0)); u = nrm(np.cross(T, V(.31, .2, .93))); v = np.cross(T, u); s = np.linspace(0, 1, m); a = (np.arange(n)/n*6.283+rng.uniform(-.2, .2, n))[:, None]+rng.uniform(*turns, n)[:, None]*6.283*s; o = u*np.cos(a)[..., None]+v*np.sin(a)[..., None]*flat; return dict(p=path+o*np.asarray(R).reshape(-1, 1), w=np.full((n, m), w)*rng.uniform(.8, 1.2, (n, 1)), up=o, seed=rng.random(n), shade=np.full(n, shade)*rng.uniform(.8, 1.18, n))
def braid(F, c, rng, sc):
    kn = V(16, -46, -98); out = back(F, c, rng, sc, kn); path = np.array([(16, -44, -97), (30, -72, -98), (62, -118, -88), (96, -158, -52), (112, -192, 8), (112, -236, 58), (108, -290, 82), (104, -345, 92), (102, -392, 96)], float); from scipy.interpolate import CubicSpline as CS; q = CS(np.linspace(0, 1, len(path)), path); M = 46; t = np.linspace(0, 1, M); C = q(t); T = nrm(q(t, 1)); sd = nrm(np.cross(T, nrm(C*V(1, 0, 1)+V(0, 0, 30)))); up = np.cross(sd, T); R = (12.5*(1-.45*t)*np.minimum(1, .55+t*8)); per = 9.5; solids = []
    for j in range(3): a = t*per*np.pi*2/1.5*.75+j*2.0944; X = np.sin(a); Z = np.sin(2*a); pth = C+sd*(X*R*.86)[:, None]+up*(Z*R*.42)[:, None]; solids.append((pth, R*.62, .9)); out.append(wrap(pth, R*.66, rng, 9, 3.6, (-.4, .4), shade=1.))
    end = C[-1]; tail = np.stack([end+(V(0, -1, .05)*k*7+0) for k in range(6)]); r = rng.normal(0, 3.4, (26, 1, 3))*np.linspace(.6, 1.6, 6)[None, :, None]*V(1, .2, 1); P = tail[None]+r; out.append(dict(p=P, w=np.full((26, 6), 2.6), up=nrm(r+1e-3), seed=rng.random(26), shade=np.ones(26))); band = ('band', tube(np.stack([end+V(0, 3, 0), end+V(0, -4, 0)]), 6.8, 10)); return out+[fringe_fuzz(F, rng, sc, 320, .8)], [('tube', s) for s in solids]+[band, slick(F, sc, kn)]
def bun(F, c, rng, sc):
    kn = V(0, 104, -52); out = back(F, c, rng, sc, kn); ctr = V(0, 124, -60); ax = nrm(V(0, 1, -.35)); u = nrm(np.cross(ax, FWD)); v = np.cross(ax, u); solids = []
    for j, (r0, h, rr) in enumerate(((25, -6, 11.5), (21, 6, 11.), (12, 15, 11.), (5, 18, 9.))):
        a = np.linspace(0, 6.6, 30)+j*1.9; pth = ctr+u*(np.cos(a)*r0)[:, None]+v*(np.sin(a)*r0)[:, None]+ax*(h+3*np.sin(a*1.5+j))[:, None]; solids.append(('tube', (pth, np.full(30, rr), .85))); out.append(wrap(pth, rr*1.06, rng, 16, 4.6, (.25, .6), shade=1.05))
    return out+[fringe_fuzz(F, rng, sc, 320, .8)], solids+[slick(F, sc, kn)]
def locs(F, c, rng, sc):
    out, solids = [], []; r = roots(F, 210, sc, rng, .2); g = grad(F.base, r, 1.); r = r[g[:, 1] > -.55]; g = grad(F.base, r, 1.); fr = ss(20, 60, r[:, 2]); side = np.sign(r[:, 0]+rng.normal(0, 14, len(r))); L = rng.uniform(74, 122, len(r))*(1-.30*fr); d = nrm(g*1.1+UP*.30); s2 = side[:, None]
    P = grow(F, r, d, L, 9, lambda p, t: A(0, .25-3.4*t, 0)+s2*A(.50, 0, 0)*max(0, 1-t*1.5)+nrm(p*V(1, 0, 1))*.22*(1-t)-A(0, 0, .15), .42, lambda t: 6+8*min(1, t*2), rng, .13); P = keepoff(F, P)
    for i, q in enumerate(P): s = np.linspace(0, 1, 9); solids.append(('tube', (q, 5.2*(1-.25*s)*(1+.10*np.sin(s*23+i))*np.where(s > .97, .12, 1), rng.uniform(.75, 1.2))))
    return [clipped(F, sc, rng, 900, lambda p: A(0, .2, -1)+0*p, w=1.4)], solids
def beanie(F, c, rng, sc): return [clipped(F, lambda p: sc(p)*ss(34, 18, p[..., 1]), rng, 500, lambda p: A(0, -1, -.45)+0*p, (8, 15), .6), fringe_fuzz(F, rng, sc, 260)], [cap(F, lambda p: 2.6*ss(.3, .95, sc(p))*ss(50, 36, p[..., 1])-.8, lambda p: A(0, -1, -.45)+0*p, .8, 1200)]
STYLES = dict(bob=bob, sweep=sweep, curls=curls, braid=braid, bun=bun, locs=locs, beanie=beanie)

def brows(F, B, rng, n=300):
    """Short hairs that rise at the nose and lie toward the temple."""
    bx = np.sort(rng.random(n)**.9); X = B.get('x0', 13)+bx*B.get('len', 40); cen = 15.5+B.get('y', 0)+B.get('arch', 4.5)*np.sin(np.pi*bx**.85)+B.get('slope', 1.5)*(bx-.5)-B.get('drop', 3)*np.maximum(bx-.62, 0)*2.2; th = B.get('th', 4.2)*(1-.72*ss(.45, 1.05, bx)); Y = cen+rng.uniform(-.85, .75, n)*th; p = np.stack([X, Y, np.sqrt(np.maximum(90**2-X**2-Y**2, 100))], -1)
    for _ in range(8): g = grad(F.field, p, .6); p = p-V(0, 0, 1)*(F.field(p)/np.maximum(g[:, 2], .35))[:, None]
    lean = ss(0, .35, bx); d = nrm(np.stack([.55+.65*lean, (1-lean)*.70+lean*(.18+.50*(cen-Y)/th-.55*ss(.55, 1, bx)), .15+0*bx], -1)); L = rng.uniform(4.6, 8.2, n)*(1-.35*bx); P = [p-grad(F.field, p, .6)*.2]; k = 3
    for i in range(1, k): q = P[-1]+d*(L/(k-1))[:, None]; g = grad(F.field, q, .6); q = q-g*(F.field(q)-.42*(1 if i == 1 else .6))[:, None]; P.append(q); d = nrm(d+np.stack([.25+0*bx, -.10*np.ones(n), 0*bx], -1))
    P = np.stack(P, 1); return dict(p=P, w=np.outer(rng.uniform(.16, .28, n), [.8, 1, .3]), up=np.stack([grad(F.field, P[:, i], .6) for i in range(k)], 1), seed=rng.random(n), shade=rng.uniform(.85, 1.2, n))
def lashes(F, rng, up=True, n=44, L=6.4):
    c = F.c; t = np.linspace(.10, .97, n) if up else np.linspace(.30, .95, n); x = -14.3*c['eyew']+t*29.1*c['eyew']; y = F.lidline(x, 1 if up else 0); R = np.sqrt(np.maximum(13.4**2-(x/1.15)**2-y**2, 20)); p = F.E+np.stack([x, y+(.2 if up else -.2), R], -1); s = 1 if up else -1; f = (.55+.45*np.sin(np.pi*t**1.4)); d = nrm(np.stack([(x/14)*.7, s*(.10 if up else .5)+0*x, 1.0+0*x], -1)); L = L*f*rng.uniform(.8, 1.1, n); k = 4; P = [p]
    for i in range(1, k): P.append(P[-1]+d*(L/(k-1))[:, None]); d = nrm(d+V(0, s*.38, -.02))
    P = np.stack(P, 1); return dict(p=P, w=np.outer(np.ones(n), [.20, .17, .11, .03])*(1. if up else .75), up=np.broadcast_to(V(0, 1, .2), P.shape).copy()+np.stack([x/14, 0*x, 0*x], -1)[:, None], seed=rng.random(n), shade=np.ones(n))
def beard(F, rng, n=1900, L=(5, 10), sc=1.):
    p = np.stack([rng.uniform(-72, 72, n*3), rng.uniform(-124, -34, n*3), rng.uniform(-14, 96, n*3)], -1)
    for _ in range(14): p = p-grad(F.field, p, .8)*(F.field(p)*.8)[:, None]
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; g = grad(F.field, p, .8); line = np.interp(x, [0, 12, 26, 32, 48, 62, 75], [-45, -46.5, -57, -62, -56, -32, -14]); w = F.c['mouthw']; lip = (y < F.lipup(x)+1.6) & (y > F.lipdn(x)-1.8) & (x < w+1.); soul = (x > 5) & (x < 15) & (y < F.lipdn(x)) & (y > -84); sch = (y > -54) & (x < 3)
    k = (y < line) & ~lip & ~soul & ~sch & (z > np.interp(y, [-120, -70, -30], [22, -4, 8])) & (y > np.interp(z, [0, 60, 85], [-96, -122, -118])) & (g[:, 1] > -.93); p, g, x, y = p[k][:n], g[k][:n], x[k][:n], y[k][:n]
    mo = y > -61; d = np.stack([np.sign(p[:, 0])*np.where(mo, .8, .1), np.where(mo, -.55, -1.), .25+0*x], -1); d = nrm(d-g*(d*g).sum(-1, keepdims=True)*.9+g*.35); L_ = rng.uniform(*L, len(p))*np.where(mo, .62, 1)*sc*np.interp(y, [-70, -36], [1, .5]); P = [p-g*.4]; K = 3
    for i in range(1, K): q = P[-1]+d*(L_/(K-1))[:, None]; gg = grad(F.field, q, .8); fq = F.field(q); q = q+gg*(np.maximum(.9*i-fq, 0)-np.maximum(fq-(1.4+.55*i), 0))[:, None]; P.append(q)   # lies on the skin: never a spike; d = nrm(d+V(0, -.22, .02)+rng.normal(0, .10, d.shape))
    P = np.stack(P, 1); return dict(p=P, w=np.outer(rng.uniform(.75, 1.25, len(p)), [.8, 1, .35]), up=np.repeat(g[:, None], K, 1)+rng.normal(0, .25, (len(p), 1, 3)), seed=rng.random(len(p)), shade=rng.uniform(.7, 1.1, len(p)))

def moustache(F, rng, n=900, L=(13, 20), walrus=True):
    """Hairs from the skin between the nose and the upper lip, combed down and out; a walrus one hangs over the upper lip."""
    w = F.c['mouthw']; p = np.stack([rng.uniform(-w-6, w+6, n*5), rng.uniform(-66, -38, n*5), rng.uniform(55, 105, n*5)], -1)
    for _ in range(14): p = p-grad(F.field, p, .8)*(F.field(p)*.8)[:, None]
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; g = grad(F.field, p, .8)
    top = np.interp(x, [0, 6, 13, 20, 28, 36], [-44.5, -45.5, -47.5, -50, -55, -62]); nose = np.hypot(x/16, (y+40)/6) < 1
    k = (y < top) & (y > F.lipup(x)+.6) & (x < w+6) & (z > 50) & ~nose & (g[:, 2] > .2); p, g, x = p[k][:n], g[k][:n], x[k][:n]
    out = np.sign(p[:, 0])*(.08+.40*(x/(w+6))**1.5); d = nrm(np.stack([out, -1+0*x, .30+0*x], -1)); d = nrm(d-g*(d*g).sum(-1, keepdims=True)*.85+g*.25)
    L_ = rng.uniform(*L, len(p))*(1.0 if walrus else .6)*(1-.25*(x/(w+6))**2); P = [p-g*.3]; K = 4
    for i in range(1, K):
        q = P[-1]+d*(L_/(K-1))[:, None]; gg = grad(F.field, q, .8); fq = F.field(q); q = q+gg*(np.maximum(1.1*i+.4-fq, 0)-np.maximum(fq-((2.6+2.4*i) if walrus else (1.8+1.3*i)), 0))[:, None]; P.append(q); d = nrm(d+V(0, -.35, .05)+rng.normal(0, .06, d.shape))   # combed flat: no spikes
    P = np.stack(P, 1); return dict(p=P, w=np.outer(rng.uniform(.9, 1.5, len(p)), [1.0, 1, .75, .30]), up=np.repeat(g[:, None], K, 1)+rng.normal(0, .2, (len(p), 1, 3)), seed=rng.random(len(p)), shade=rng.uniform(.55, 1.05, len(p)))
