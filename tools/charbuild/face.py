"""One human head, sculpted from surface landmarks. Millimetres: origin between the pupils, x = the person's left, y up, z forward.

The skull, face and jaw are one star-shaped surface fitted through about 120 anatomical landmarks (LAND), so a face is changed by moving
real points: cheekbone, jaw angle, chin. Nose, lids, lips and ears are shaped on top of it. Face(...).field is the finished shape.
"""
import numpy as np
from scipy.ndimage import map_coordinates
from scipy.interpolate import CubicSpline as CS
from fig import V, length, smin, union, cut, both, sphere, ellipsoid, cone, rot_m

LAND = """
0 116 -12|0 112 20|0 101 48|0 85 69|0 68 79.5|0 50 85.5|0 34 87.5|0 19 87.5|0 4 81|0 -12 79|0 -28 81|0 -44 86.5|0 -53 88|0 -64 87|0 -74 86.5|0 -84 84|0 -97 87|0 -106 82.5|0 -111.5 72|0 -109 56|0 -100 36|0 -84 8
0 106 -48|0 86 -78|0 56 -97|0 20 -103|0 -10 -99|0 -38 -87|0 -62 -70
16 50 83.5|16 34 85.8|15 19 85.5|17 4 68.5|14 -12 75|15 -28 77.5|16 -44 82|15 -54 84.5|15 -64 83|15 -74 83|15 -85 81.5|15 -97 82.8|14 -107 76|14 -110.5 64|14 -105 48
32 50 76.5|32 34 80|32 20 80.5|32 11 71.8|32 0 66|32 -14 70.5|32 -26 75.5|32 -38 76|31 -50 74.5|29 -64 74|30 -77 72.5|30 -91 69|29 -103 59|26 -103 43
47 50 64|48 34 69|48 20 70.5|50 5 58|51 -6 57|49 -20 66|48 -32 66|46 -46 61.5|44 -62 57.5|43 -78 53|41 -93 44|36 -95 29
61 50 43|62 34 46|59 18 53|62 0 44|63 -17 47|61 -31 46|58 -47 41|55 -63 34|52 -79 26|47 -87 18|38 -85 8
76 50 -25|72 70 -25|58 94 -20|74 40 5|70 28 22|69.5 8 25|69.5 -13 23|70 -13 4|68 -30 12|64.5 -46 12|60 -62 5|54.5 -75 -2|45 -82 -8|72 0 -30|62 -30 -28|50 -50 -30|74 22 -35
66 45 -68|62 15 -75|52 -15 -75|40 -40 -68|44 82 -62|38 100 -40|40 102 8|45 88 38|57 84 10|63 70 20|56 68 46|30 75 68|30 96 45|35 105 18|36 108 -14|62 80 -40|30 -12 -92|33 30 -95|30 66 -86
"""
def landmarks(): return np.array([[float(q) for q in s.split()] for l in LAND.strip().split('\n') for s in l.split('|')])
def bump(P, c, s, d):                                         # move the landmarks near c by d, fading over s
    w = np.exp(-(((P-V(*c))/V(*np.broadcast_to(s, 3)))**2).sum(-1))[:, None]; return P+w*V(*d)

DEF = dict(width=1., length=1., height=1., cheek=0., cheekout=0., jaw=0., jawdrop=0., chin=0., chinw=0., chindrop=0., brow=0., fore=0., temple=0., full=0., orbit=0.,
    nose=1., nosew=1., nosel=0., bridge=0., bridgew=1., tip=0., tipr=1., alar=0., hump=0., flare=1., mouthw=25., upper=1., lower=1., lipz=1., bow=1., corner=0., mouthy=0., philtrum=1.,
    ipd=31.5, eyew=1., eyeh=1., tilt=1.8, lid=0., crease=1., hood=0., bag=0., fold=0., epi=0., ear=1., earout=0., neck=1., adam=0., scm=1., soft=1., eyez=60.)
EYER = 12.2; EYEX = 1.17                                       # the eyeball, and how much wider than round its front reads

def fit(P, lam=.35, n=(361, 721)):
    """Smooth radius over the sphere of directions, through the landmarks."""
    Q = P*V(-1, 1, 1); P = np.concatenate([P, Q[P[:, 0] > .5]]); r = length(P); d = P/r[:, None]
    ker = lambda a, b: np.sqrt(np.maximum(2-2*a@b.T, 0)+.0006)**3; K = ker(d, d); m = len(d); T = np.concatenate([np.ones((m, 1)), d], 1)
    A = np.zeros((m+4, m+4)); A[:m, :m] = K+np.eye(m)*lam*1e-3; A[:m, m:] = T; A[m:, :m] = T.T; w = np.linalg.solve(A, np.concatenate([r, np.zeros(4)]))
    ph = np.linspace(-np.pi/2, np.pi/2, n[0]); th = np.linspace(-np.pi, np.pi, n[1]); PH, TH = np.meshgrid(ph, th, indexing='ij'); D = np.stack([np.cos(PH)*np.sin(TH), np.sin(PH), np.cos(PH)*np.cos(TH)], -1).reshape(-1, 3)
    R = np.concatenate([ker(D[i:i+40000], d)@w[:m]+w[m]+D[i:i+40000]@w[m+1:] for i in range(0, len(D), 40000)]).reshape(n)
    gp = np.gradient(R, ph, axis=0); gt = np.gradient(R, th, axis=1)/np.maximum(np.cos(PH), .05); k = 1/np.sqrt(1+(gp**2+gt**2)/R**2)
    def f(p):
        l = np.maximum(length(p), 1e-6); a = np.arcsin(np.clip(p[..., 1]/l, -1, 1)); b = np.arctan2(p[..., 0], p[..., 2]); u = np.stack([(a/np.pi+.5)*(n[0]-1), (b/(2*np.pi)+.5)*(n[1]-1)]).reshape(2, -1)
        return ((l.reshape(-1)-map_coordinates(R, u, order=1, mode='nearest'))*map_coordinates(k, u, order=1, mode='nearest')).reshape(l.shape)
    return f

def local(f, lo, hi, m=14.):                                   # f matters only inside a box; far away return a safe distance
    lo, hi = V(*lo), V(*hi)
    def g(p):
        d = length(np.maximum(np.maximum(lo-p, p-hi), 0)); r = d+m; i = d < m
        if i.any(): r = r.copy(); r[i] = f(p[i])
        return r
    return g
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
gs = lambda x, s: np.exp(-(x/s)**2)

class Face:
    """Everything about one face: the field, and the curves the shader, texture and rig need (lids, lips)."""
    def __init__(F, **k):
        c = F.c = {**DEF, **k}; P = landmarks()
        P = P*V(c['width'], 1, 1); P[:, 2] = np.where(P[:, 2] < 0, P[:, 2]*c['length'], P[:, 2]); P[:, 1] = np.where(P[:, 1] > 30, 30+(P[:, 1]-30)*c['height'], P[:, 1])
        for a in ((c['cheekout'], (62, -17, 40), (16, 14, 34), (1, 0, .15)), (c['cheek'], (47, -24, 64), (17, 13, 18), (.25, 0, 1)), (c['jaw'], (56, -72, 5), (22, 24, 34), (1, 0, 0)), (c['jawdrop'], (52, -80, 5), (24, 18, 34), (0, -1, 0)),
                  (c['chin'], (0, -98, 86), (26, 14, 20), (0, 0, 1)), (c['chinw'], (24, -100, 72), (16, 14, 26), (1, 0, .2)), (c['chindrop'], (0, -108, 74), (34, 18, 34), (0, -1, 0)), (c['brow'], (24, 19, 82), (30, 9, 16), (0, 0, 1)),
                  (c['fore'], (0, 52, 82), (46, 24, 30), (0, 0, 1)), (c['temple'], (66, 24, 30), (14, 26, 26), (1, 0, 0)), (c['full'], (46, -50, 58), (20, 20, 26), (.6, 0, .8)), (c['orbit'], (32, 3, 70), (16, 10, 12), (0, 0, 1))):
            if a[0]: P = bump(P, a[1], a[2], V(*a[3])*a[0])
        F.base = fit(P); F.E = V(c['ipd'], 0, c['eyez']); F.field = F.build()

    # ---- eyes: curves of the open lids in front view, x measured from the eye centre toward the temple
    def lidline(F, x, up):
        c = F.c; w0, w1 = -14.3*c['eyew'], 14.8*c['eyew']; t = np.clip((x-w0)/(w1-w0), 0, 1); base = -.5*c['tilt']+c['tilt']*t
        if up: return base+c['eyeh']*5.0*np.power(np.maximum(np.sin(np.pi*t**.86), 0), .74)+c['lid']*np.sin(np.pi*t)-c['epi']*1.0*gs(t-.12, .16)
        return base-c['eyeh']*5.7*np.power(np.maximum(np.sin(np.pi*t**1.18), 0), .80)
    def aperture(F, p):                                       # negative inside the opening
        c = F.c; x = p[..., 0]-F.E[0]; y = p[..., 1]-F.E[1]; w0, w1 = -14.3*c['eyew'], 14.8*c['eyew']; d = np.maximum(y-F.lidline(x, 1), F.lidline(x, 0)-y)*.86; return np.maximum(np.maximum(d, np.maximum(w0-x, x-w1)), F.sock(p))
    def sock(F, p): q = p-F.E; k = length(q/V(EYEX*11.9, 11.9, 11.8)); return np.maximum((1-k)*12.0, 3.0-q[..., 2])        # the wet floor the opening is cut down to
    # ---- mouth: the closed line and the two red borders
    def mouthline(F, x):
        c = F.c; w = c['mouthw']; a = np.abs(x)/w; return -64.4+c['mouthy']-.75*gs(a, .17)*c['bow']+.75*gs(a-.42, .24)+c['corner']*np.clip(a, 0, 1.2)**2.4
    def lipup(F, x):
        c = F.c; w = c['mouthw']; a = np.clip(np.abs(x)/w, 0, 1); return F.mouthline(x)+c['upper']*7.0*np.power(np.maximum(1-a**1.55, 0), .92)*(1+.16*c['bow']*gs(a-.25, .13)-.10*c['bow']*gs(a, .10))
    def lipdn(F, x):
        c = F.c; w = c['mouthw']; a = np.clip(np.abs(x)/w, 0, 1); return F.mouthline(x)-c['lower']*9.6*np.power(np.maximum(1-a**2.1, 0), .85)
    def liph(F, x, y):                                        # how far the lips stand out
        c = F.c; w = c['mouthw']; a = np.abs(x)/w; m, u, d = F.mouthline(x), F.lipup(x), F.lipdn(x); body = np.power(np.clip(1-a**2.6, 0, 1), .75)
        tu = np.maximum(y-m, 0)/np.maximum(u-m, .6); td = np.maximum(m-y, 0)/np.maximum(m-d, .6)
        up = np.where(tu < .30, np.sqrt(np.clip(1-(1-tu/.30)**2, 0, 1)), np.where(tu < 1, 1-.50*ss(.30, 1.05, tu), .5*np.exp(-np.maximum(tu-1, 0)*1.6)))
        lo = np.where(td < .34, np.sqrt(np.clip(1-(1-td/.34)**2, 0, 1)), np.where(td < 1, 1-.62*ss(.34, 1.05, td), .38*np.exp(-np.maximum(td-1, 0)*2.4)))
        h = np.where(y > m, up*6.2*np.sqrt(c['upper']), lo*7.6*np.sqrt(c['lower']))*body*c['lipz']-.5*gs(a, .9)*np.where(y > m, np.exp(-tu*3.), np.exp(-td*3.))
        return h-1.7*gs(np.abs(x)-w-1.2, 3.2)*gs(y-F.mouthline(x), 4.6)
    def nose(F):
        c = F.c; g, w, L = c['nose'], c['nosew'], c['nosel']; bw = c['bridgew']; T = V(0, -31-L+c['tip'], 86+16.5*g); hz = c['hump']
        br = [V(0, 6, 78.5+c['bridge']), V(0, -6, 82.5+c['bridge']*.9+hz*.4), V(0, -17, 88.5+(g-1)*8+c['bridge']*.5+hz), V(0, -26, 94+(g-1)*13+hz*.3)]
        parts = [cone(br[0], br[1], 5.0*bw, 5.0*bw), cone(br[1], br[2], 5.0*bw, 5.6*bw), cone(br[2], br[3], 5.6*bw, 6.2*c['tipr'])]
        parts += [ellipsoid(T-V(0, 0, 7.6*c['tipr']), (7.6*c['tipr'], 7.0*c['tipr'], 7.8*c['tipr'])), cone((0, 2, 69), (0, -30, 78), 9*bw, 12.5*w)]
        for s in (1, -1): parts += [ellipsoid((s*4.6*c['tipr'], T[1]-.4, T[2]-7.6), (5.4*c['tipr'], 5.4, 6.6))]
        al = [ellipsoid((s*11.6*w*c['flare'], -36.6-L*.8+c['alar'], 84.0+12*(g-1)), (5.9*w, 6.8, 11.8), (0, s*.42, s*.16)) for s in (1, -1)]
        col = cone(T+V(0, -4.6, -5.5), (0, -43-L*.7, 87), 3.3, 4.2); f = union(union(union(*parts, k=9.), col, k=5.5), *al, k=9.5)   # wings flow into the tip
        for s in (1, -1): f = cut(f, ellipsoid((s*6.9*w, -42.6-L*.8+c['tip']*.5, 90.5+(g-1)*7), (3.3*w, 4.6, 6.2), (.30, s*.30, s*.34)), 1.5)
        return f
    def ear(F, s=1):
        c = F.c; e = c['ear']*.94; M = rot_m((-.20, .50+c['earout'], -.06)); o = V(73.*c['width'], -5, -15.5); S = lambda f: (lambda p: f(((p*V(s, 1, 1)-o)@M)/e)*e)
        key = np.array([[1.5, 2, 7.5], [4.5, 7, 3], [6.5, 14, 6], [6.2, 23, 9.5], [6.5, 30.5, 3.5], [8.0, 32, -6.5], [9.0, 25, -15.5], [9.2, 12, -18.6], [8.2, -2, -16.5], [6.6, -14, -11.5], [4.6, -22, -5.5]])
        H = CS(np.linspace(0, 1, len(key)), key)(np.linspace(0, 1, 22)); hel = union(*[cone(a, b, 2.35, 2.35) for a, b in zip(H[:-1], H[1:])], k=1.2)
        A = CS(np.linspace(0, 1, 6), np.array([[5.6, 22, -5], [6.8, 14, -9.0], [7.4, 4, -10.8], [6.8, -5, -8.6], [5.4, -11, -3], [4.4, -12.5, 2.5]]))(np.linspace(0, 1, 12)); an = union(*[cone(a, b, 2.5, 2.4) for a, b in zip(A[:-1], A[1:])], k=1.5)
        plate = union(ellipsoid((3.2, 8, -4.5), (3.0, 24, 14.5)), ellipsoid((3.2, -14, -3), (3.0, 12, 9)), cone((-9, 3, -3), (0, 2, -4), 16, 12), k=6.); f = cut(plate, ellipsoid((8, .5, -1.6), (11.5, 12.5, 7.8)), 2.2); f = union(union(f, hel, k=1.6), an, k=1.8)
        f = union(f, ellipsoid((4.2, -22, -.8), (2.7, 7.8, 6.6)), k=4.); f = union(f, ellipsoid((3.6, -3.5, 7.8), (2.9, 5.2, 3.0), (0, .3, 0)), k=3.); return S(f)
    def neckf(F):
        c = F.c; n = c['neck']; m = c['scm']; X = lambda f: (lambda p: f(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)))
        col = union(cone((0, -40, -26), (0, -125, -30), 52*n, 48*n), cone((0, -125, -30), (0, -235, -48), 48*n, 58*n), k=10)
        sc = X(union(cone((60*n, -38, -30), (40*n, -110, -8), 9, 8.5*m), cone((40*n, -110, -8), (11, -203, 8), 8.5*m, 6*m), k=8)); tr = X(union(cone((24, -40, -62), (42*n, -150, -56), 18, 20), cone((42*n, -150, -56), (120, -205, -58), 20, 22), k=20))
        lar = union(ellipsoid((0, -146, 14*n+c['adam']), (10, 13, 9)), cone((0, -118, 8), (0, -200, -2), 14, 13), k=10); clav = X(cone((10, -207, 6), (150, -192, -30), 7.5, 7)); return union(col, sc, tr, lar, clav, ellipsoid((0, -290, -45), (150, 100, 66)), k=14.)
    def build(F):
        c = F.c; nf = F.nose()
        if c.get('_nosebend'):                                     # broken nose: the lower two thirds pushed to one side, the bridge flattened
            bd = c['_nosebend']; nf0 = nf; nf = lambda p, nf0=nf0, bd=bd: nf0(p-np.stack([bd*3.2*ss(-6, -26, p[..., 1])*ss(70, 92, p[..., 2]), 0*p[..., 1], 0*p[..., 1]], -1))
        nose = local(nf, (-26, -54, 55), (26, 16, 115)); ears = [local(F.ear(s), (min(s*60, s*105), -50, -48), (max(s*60, s*105), 34, 12)) for s in (1, -1)]; neck = local(F.neckf(), (-210, -400, -130), (210, -18, 60), 30.)
        def f(p):
            x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; front = ss(20, 50, z); d = F.base(p); X = x-F.E[0]; Y = y-F.E[1]
            # soft modelling as a height over the surface: tear trough, folds, philtrum, chin
            h = c['bag']*1.5*gs((Y+10.5+.010*X*X)/3.6, 1)*gs(X/13, 1)-(.9+c['bag'])*gs((Y+15-.10*X+.012*X*X)/2.6, 1)*ss(17, 2, X)*ss(-17, -8, X); fx = 18+(-34-y)*.50
            h += c['fold']*(-1.5*gs(x-fx-.5, 1.9)+1.3*gs(x-fx-7, 6))*ss(-74, -60, y)*ss(-32, -40, y); h += c['philtrum']*(.5*gs(x-4.6, 2.2)-.65*gs(x, 2.6))*ss(-44, -49, y)*ss(-62, -57, y); h += -1.1*gs(x/15, 1)*gs((y+83.5-c['mouthy'])/4.0, 1)
            d = smin(smin(d-h*front, neck(p), 16*c['soft']), nose(p), 6.5)
            near = (np.abs(y+65) < 26) & (x < 40) & (z > 40); lh = np.zeros_like(d)
            if near.any(): lh[near] = F.liph(x[near], y[near])
            d = d-lh*.92*ss(60, 74, z); e = (np.abs(X) < 30) & (np.abs(Y) < 26) & (z > 30)
            if e.any():                                       # lids over the eyeball, the crease above, then the opening
                q = np.stack([x, y, z], -1)[e]; Xe, Ye = X[e], Y[e]; ln = (length((q-F.E)/V(1.20, 1.03, 1.0))-(EYER+2.1))*.95; de = smin(d[e], ln, 5.0); lu = F.lidline(Xe, 1); cr = lu+3.3+1.4*c['crease']; w = ss(-17, -9, Xe)*ss(19, 8, Xe)
                de = de+1.5*c['crease']*gs((Ye-cr)/1.25, 1)*w-c['hood']*2.6*gs((Ye-cr-3.6+.10*Xe)/3.4, 1)*ss(-16, 4, Xe)*ss(26, 14, Xe)
                if c['epi']: de = de-c['epi']*2.0*gs(np.hypot((Xe+14.5)/4.2, (Ye-.4)/5.0), 1)
                d = d.copy(); d[e] = -smin(-de, F.aperture(q), 1.1)
            for g in ears: d = smin(d, g(p), 5.)
            return d
        return f
