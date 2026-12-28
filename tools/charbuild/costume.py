"""Costume as fields over the body: cloth is the body's own surface pushed out by a thickness and cut by a region; straps are
thin layers over the cloth limited to a ribbon round a path; hard props (tank, plate, buckles, rings, bracer) are solids.
Every part also says its material and how it is painted (paint()). Body metres. The pieces are those of the fighter sheet."""
import numpy as np
from sdf import V, length, nrm, ss, gs, Fn, Union, Capsule, Ellipsoid, RBox, Sphere, frame_from
from facepaint import noise, fbm

# materials (vertex 'mat' byte, see FORMAT.md)
SKIN, EYE, MOUTH, HAIRCAP, STRAND, TEAR, CLOTH, LEATHER, METAL, NACRE, ROPE, RUBBER = range(12)

def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)]); return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)

class Part:
    def __init__(s, name, field, lo, hi, h, tris, mat, rigid=None, paint=None, keep=None):
        s.name, s.field, s.lo, s.hi, s.h, s.tris, s.mat, s.rigid, s.paint, s.keep = name, field, np.asarray(lo, float), np.asarray(hi, float), h, tris, mat, rigid, paint, keep

def _poly(pts, n=60):
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(length(np.diff(pts, axis=0)))]; s = np.linspace(0, d[-1], n); return np.stack([np.interp(s, d, pts[:, i]) for i in range(3)], 1)

def _seg_dist(p, P):
    best = np.full(len(p), np.inf); tt = np.zeros(len(p)); acc = 0.; L = length(np.diff(P, axis=0)); tot = L.sum()
    for i in range(len(P)-1):
        a, b = P[i], P[i+1]; d = b-a; t = np.clip(((p-a)@d)/max(d@d, 1e-12), 0, 1); q = length(p-a-t[:, None]*d); m = q < best; best[m] = q[m]; tt[m] = (acc+t[m]*L[i])/tot; acc += L[i]
    return best, tt

def project(f, P, off, it=12):
    P = np.array(P, float)
    for _ in range(it):
        e = 4e-4; g = np.stack([f(P+e*np.eye(3)[i])-f(P-e*np.eye(3)[i]) for i in range(3)], -1); g = g/np.maximum(length(g)[:, None], 1e-9); P = P-g*np.clip(f(P)-off, -.02, .02)[:, None]
    return P

def back_z(f, x, y, z0=-.45):
    z = np.full(np.shape(x), z0, float); p = lambda: np.stack([np.broadcast_to(x, z.shape), np.broadcast_to(y, z.shape), z], -1).reshape(-1, 3)
    for _ in range(120): d = f(p()).reshape(z.shape); z = np.minimum(z+np.where(d > .0002, np.clip(d, .0002, .03)*.9, 0), .0)
    return z
def front_z(f, x, y, z0=.45):
    z = np.full(np.shape(x), z0, float); p = lambda: np.stack([np.broadcast_to(x, z.shape), np.broadcast_to(y, z.shape), z], -1).reshape(-1, 3)
    for _ in range(120): d = f(p()).reshape(z.shape); z = np.maximum(z-np.where(d > .0002, np.clip(d, .0002, .03)*.9, 0), .0)
    return z

def build(B, S, spec):
    """Returns (parts, regions). regions: dict of functions p -> signed distance into the region (negative inside), used to
    cut the skin away under cloth."""
    body = B['field']; J = B['J']; hd = B['head']; f = lambda p: body.f(p) if hasattr(body, 'f') else body(p)
    yp = J['pelvis'][1]; ys = J['shoulder'][1]; ya = J['ankle'][1]
    hy = lambda p: hd.to_head(p)[:, 1]; hz = lambda p: hd.to_head(p)[:, 2]
    # ---------------------------------------------------------------- vest: high neck, American armholes, down to the hips
    xl_y = ys+np.array([-.24, -.12, -.085, -.055, -.025, 0., .03, .06, .10]); xl_v = np.array([.26, .21, .158, .128, .108, .097, .086, .077, .071])
    vest_bot = yp+.005
    def vest_reg(p):
        x, y = np.abs(p[:, 0]), p[:, 1]; top = hy(p)-(-131.-16*ss(35, -40, hz(p)))
        return np.maximum.reduce([(vest_bot-y), top*hd.s/1000., x-np.interp(y, xl_y, xl_v)])
    zipx = lambda p: np.abs(p[:, 0])
    def vest_t(p):
        y = p[:, 1]; t = .0032+.0030*ss(J['neck'][1]-.01, J['neck2'][1]+.03, y)
        return t
    vest = Fn(lambda p: np.maximum(f(p)-vest_t(p), vest_reg(p)))
    # ---------------------------------------------------------------- leggings and boots
    waist = yp+.115; boot = ya+.095
    kn = J['knee']
    def leg_reg(p): x, y = np.abs(p[:, 0]), p[:, 1]; return np.maximum.reduce([y-waist, boot-.012-y, x-.30])
    def leg_t(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; k = q-(kn+V(0, .005, .05)); pad = ss(1.0, .80, length(k*V(1/.062, 1/.075, 1/.05)))*(q[:, 2] > kn[2]-.01)
        return .0016+.0042*pad
    legs = Fn(lambda p: np.maximum(f(p)-leg_t(p), leg_reg(p)))
    def boot_reg(p): x, y = np.abs(p[:, 0]), p[:, 1]; return np.maximum(y-boot, x-.30)
    def boot_f(p):
        y = p[:, 1]; shell = np.maximum(f(p)-.0034-.0016*ss(boot-.03, boot, y), boot_reg(p))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(p[:, 1], .02), p[:, 2]]*V(1, 1, 1))-.0055, p[:, 1]-.016)
        sole = np.maximum(sole, -p[:, 1]-.0005)
        # split toe: a groove between the big toe and the rest
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; tx = J['toe'][0]-.012; gro = np.maximum.reduce([.0035-np.abs(q[:, 0]-tx-.004*(q[:, 2]-J['toe'][2])), q[:, 2]-(J['toe'][2]+.08), (J['ball'][2]+.015)-q[:, 2]])
        return np.minimum(shell, sole)
    boots = Fn(boot_f)
    regions = dict(vest=vest_reg, legs=leg_reg, boots=boot_reg)
    # ---------------------------------------------------------------- harness
    cloth = Fn(lambda p: f(p)-np.where(p[:, 1] > waist-.02, vest_t(p), leg_t(p)))
    zf = lambda x, y: float(front_z(f, np.array([x]), np.array([y]))[0]); zb = lambda x, y: float(back_z(f, np.array([x]), np.array([y]))[0])
    y_plate = ys-.150; yb = yp+.070; yl = J['knee'][1]+.20; hyb = yb
    paths = []
    for sx in (1, -1):
        P = [(sx*.032, y_plate+.030, zf(sx*.032, y_plate+.03)), (sx*.060, ys-.07, zf(sx*.06, ys-.07)), (sx*.080, ys+.005, zf(sx*.08, ys+.005)-.01), (sx*.085, ys+.035, -.005),
             (sx*.080, ys+.005, zb(sx*.08, ys+.005)+.01), (sx*.075, ys-.10, zb(sx*.075, ys-.10)), (sx*.070, yb+.02, zb(sx*.07, yb+.02))]
        paths.append(('shoulder', _poly(P, 90), .0205))
        P = [(sx*.150, yb-.02, zf(sx*.15, yb-.02)*.2), (sx*.150, (yb+yl)/2, zf(sx*.15, (yb+yl)/2)*.2), (sx*.140, yl+.02, zf(sx*.14, yl+.02)*.2)]
        paths.append(('thighstrap', _poly(P, 40), .0175))
    paths.append(('center', _poly([(0, y_plate-.035, zf(0, y_plate-.035)), (0, yb, zf(0, yb))], 30), .020))
    lay0, lay1 = .0004, .0040
    proj = []
    for nm, P, w in paths: proj.append((nm, project(cloth, P, (lay0+lay1)/2), w))
    def harness_f(p):
        c = cloth(p); layer = np.abs(c-(lay0+lay1)/2)-(lay1-lay0)/2; out = np.full(len(p), 1.)
        for nm, P, w in proj: d, _ = _seg_dist(p, P); out = np.minimum(out, np.maximum(layer, d-w))
        belt = np.maximum(c-.0058, -(c-.0005)); belt = np.maximum(belt, np.abs(p[:, 1]-yb)-.026); belt = np.maximum(belt, np.abs(p[:, 0])-.40)
        loops = np.maximum(np.abs(c-.0025)-.0018, np.abs(p[:, 1]-yl)-.018); loops = np.maximum(loops, .02-np.abs(p[:, 0]))
        return np.minimum.reduce([out, belt, loops])
    harness = Fn(harness_f)
    # chest plate: a shell oval on the sternum, on a leather back
    pc = project(cloth, np.array([[0, y_plate, zf(0, y_plate)]]), .010)[0]
    e = 4e-4; g = np.array([cloth(pc[None]+e*np.eye(3)[i])[0]-cloth(pc[None]-e*np.eye(3)[i])[0] for i in range(3)]); n0 = nrm(g)
    Rp = frame_from(n0, V(0, 1, 0)); Rp = np.stack([Rp[:, 0], Rp[:, 1], Rp[:, 2]], 1)
    plate = Ellipsoid(pc+n0*.000, (.055, .040, .0075), Rp); back = Ellipsoid(pc-n0*.003, (.061, .046, .006), Rp)
    # buckles on the front shoulder straps and beside the belt front; D-rings at the belt sides
    metal = []
    for nm, P, w in proj:
        if nm == 'shoulder':
            i = 12; c0 = P[i]; d0 = nrm(P[i+1]-P[i-1]); nn = nrm(np.cross(d0, V(1, 0, 0)) if abs(d0[0]) < .9 else V(0, 0, 1)); nn = nn if nn[2] > 0 else -nn
            metal.append(('buckle', RBox(c0+nn*.004, (.016, .026, .0032), .0012, _fr(d0, nn))))
    for sx in (1, -1):
        c0 = np.array([sx*(_side_x(f, yb-.030, .0)+.011), yb-.030, 0.]); c0 = project(cloth, c0[None], .011)[0]
        metal.append(('dring', _Torus(c0, nrm(V(sx, 0, 0)), .016, .0032)))
    bz = zf(0, yb)
    metal.append(('buckle', RBox(project(cloth, np.array([[0, yb, bz]]), .0085)[0], (.034, .030, .0040), .0015, np.eye(3))))
    # tank: valve up behind the right shoulder (-x), down across the back toward the left hip
    top = np.array([-.115, ys+.045, 0.]); bot = np.array([.115, yp+.06, 0.]); top[2] = zb(top[0]*.7, top[1]-.04)-.092; bot[2] = zb(bot[0]*.7, bot[1]+.03)-.094
    ax = nrm(top-bot); L = .55; mid = (top+bot)/2; a = mid-ax*(L/2-.075); b = mid+ax*(L/2-.075)
    tank = _Cyl(a, b, .084, .072)
    valve = Union([Capsule(b+ax*.06, b+ax*.105, .016, .016), Capsule(b+ax*.098-nrm(np.cross(ax, V(0, 0, 1)))*.03, b+ax*.098+nrm(np.cross(ax, V(0, 0, 1)))*.03, .011, .011),
                   _Torus(b+ax*.13, ax, .022, .0045), Capsule(b+ax*.10, b+ax*.135, .006, .006)], k=.004)
    # rescue line: a coil of rope on the left hip, clipped to the D-ring
    hipc = np.array([.0, yb-.115, 0.]); hipc[0] = float(_side_x(f, hipc[1], .0))+.040; hipc[2] = .010
    coil = []
    rng = np.random.default_rng(7)
    for i in range(5): coil.append(_Torus(hipc+V(.006*(i % 2), 0, 0)+rng.normal(0, .003, 3)*V(1, 1, 1), nrm(V(1, .10*rng.normal(), .25)), .074+.005*(i-2)+.002*rng.normal(), .0085))
    coil.append(Capsule(hipc+V(.010, -.070, .02), hipc+V(.012, -.23, .035), .0085, .0085)); coil.append(Capsule(hipc+V(.012, -.23, .035), hipc+V(.008, -.33, .015), .0085, .0080))
    rope = Union(coil, k=.003)
    # bracer on the right forearm: a brass sleeve, a dive computer on the back of the wrist, a small line reel on the side
    el = S.P('forearm_R'); wr = S.P('hand_R'); fa = wr-el; Lf = length(fa[None])[0]; fd = fa/Lf
    dors = _dorsal(B, -1)
    def bracer_f(p):
        q = p-el; t = q@fd; r = length(q-t[:, None]*fd[None]); band = np.maximum(np.abs(t-Lf*.63)-Lf*.21, 0)
        return np.maximum(f(p)-.0085, np.maximum(-(f(p)-.0035), (np.abs(t-Lf*.63)-Lf*.21)))
    comp_c = el+fd*Lf*.74; comp_c = project(Fn(lambda p: f(p)-.0085), (comp_c+dors*.05)[None], .0085)[0]
    comp = _Cyl(comp_c-dors*.002, comp_c+dors*.010, .019, .017)
    side = nrm(np.cross(fd, dors)); reel_c = project(Fn(lambda p: f(p)-.0085), (el+fd*Lf*.55+side*.06)[None], .0085)[0]
    reel = _Cyl(reel_c-side*.001, reel_c+side*.014, .017, .015)
    bracer = Union([Fn(bracer_f), comp, reel], k=.003)
    lo3 = lambda c, r: (np.asarray(c)-r, np.asarray(c)+r)
    parts = [
        Part('vest', vest, (-.30, yp-.04, -.20), (.30, hd.o[1]-.10, .20), .0020, 3600, CLOTH, keep=lambda p: f(p) > -.002),
        Part('legs', legs, (-.30, boot-.05, -.20), (.30, waist+.03, .20), .0022, 2500, CLOTH, keep=lambda p: f(p) > -.002),
        Part('boots', boots, (-.25, -.005, -.12), (.25, boot+.03, .30), .0018, 1600, RUBBER, keep=lambda p: f(p) > -.002),
        Part('harness', harness, (-.42, yl-.06, -.20), (.42, ys+.07, .22), .0012, 3200, LEATHER, keep=lambda p: cloth(p) > -.0002),
        Part('plate', Union([plate, back], k=.002), pc-.08, pc+.08, .0012, 500, NACRE, rigid='spine3'),
        Part('metal', Union([m for _, m in metal], k=.001), (-.30, yb-.08, -.25), (.30, ys+.06, .25), .0008, 500, METAL),
        Part('tank', Union([tank, valve], k=.006), np.minimum(a, b)-.15, np.maximum(a, b)+.20, .0030, 1200, METAL, rigid='spine2'),
        Part('rope', rope, hipc-.16+V(0, -.20, 0), hipc+.16, .0016, 1200, ROPE, rigid='pelvis'),
        Part('bracer', bracer, np.minimum(el, wr)-.09, np.maximum(el, wr)+.09, .0013, 1100, METAL, rigid='forearmTw_R'),
    ]
    info = dict(y_plate=y_plate, yb=yb, yl=yl, waist=waist, boot=boot, tank=(a, b, ax), hipc=hipc, plate=(pc, n0, Rp), comp=(comp_c, dors), metal=[(k, m) for k, m in metal],
                zip=lambda p: np.abs(p[:, 0]), vest_reg=vest_reg)
    return parts, regions, info

def _fr(d, n):
    x = nrm(d); z = nrm(n-x*(n@x)); y = np.cross(z, x); return np.stack([x, y, z], 1)

class _Torus(Fn):
    def __init__(s, c, ax, R, r):
        s.c, s.ax, s.R, s.r = np.asarray(c, float), nrm(np.asarray(ax, float)), R, r; s.lo, s.hi = s.c-(R+r)-1e-3, s.c+(R+r)+1e-3
    def f(s, p):
        q = p-s.c; h = q@s.ax; rr = length(q-h[:, None]*s.ax[None]); return np.hypot(rr-s.R, h)-s.r
    def __call__(s, p): return s.f(p)

class _Cyl(Fn):
    """Capped cylinder a->b, radius r, rounded edge of radius r-r2."""
    def __init__(s, a, b, r, r2):
        s.a, s.b, s.r, s.k = np.asarray(a, float), np.asarray(b, float), r, r-r2; L = s.b-s.a; s.L = np.linalg.norm(L); s.d = L/s.L; s.lo, s.hi = np.minimum(s.a, s.b)-r-1e-3, np.maximum(s.a, s.b)+r+1e-3
    def f(s, p):
        q = p-s.a; h = q@s.d-s.L/2; rr = length(q-(q@s.d)[:, None]*s.d[None]); k = s.k
        dx = rr-(s.r-k); dy = np.abs(h)-(s.L/2-k); return np.minimum(np.maximum(dx, dy), 0)+np.hypot(np.maximum(dx, 0), np.maximum(dy, 0))-k
    def __call__(s, p): return s.f(p)

def _side_x(f, y, z):
    x = np.array([.45]);
    for _ in range(80): d = f(np.array([[x[0], y, z]])); x = x-np.maximum(d, .0005)*.9
    return x[0]

def _dorsal(B, sx):
    Rh = B['hand'][3]; d = Rh[:, 1].copy(); d[0] *= sx; return nrm(d)

# ---------------------------------------------------------------- paint
def painter(spec, info, f):
    cs = {c['piece']: c for c in spec.get('costume', [])}; pr = {c['piece']: c for c in spec.get('props', [])}
    neo = lin(cs.get('sleeveless high-neck vest', {}).get('color', '#1c2a30')); leather = lin(cs.get('harness', {}).get('color', '#8c3b22')); pearl = lin(cs.get('sternum plate', {}).get('color', '#e8dccb'))
    rust = lin('#7a4a2a'); brass = lin('#b08040'); steel = lin(pr.get('tank', {}).get('color', '#9c5a3a')); ropec = lin(pr.get('rescue line coil', {}).get('color', '#d9a441')); boot = lin('#1a2024'); sole = lin('#4a4d4f'); pad = lin('#2a2a2a')
    a, b, ax = info['tank']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .45, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; k1, k2, k3 = g1[m], g2[m], g3[m]
            if nm in ('vest', 'legs'):
                c = np.tile(neo, (m.sum(), 1))*(1+.10*k2[:, None]); h = .010e-3*k3+.006e-3*k1; r = .62+.06*k2
                if nm == 'vest':                              # front zip with a rubber pull, side panels a shade darker
                    x = np.abs(p[:, 0]); zf = p[:, 2] > 0; zipm = ss(.0065, .004, x)*zf; teeth = zipm*(np.sin(p[:, 1]*2*np.pi/.0028) > 0)
                    h = h+zipm*.6e-3-ss(.0075, .0065, x)*zf*.5e-3; c = c*(1-zipm[:, None]*.35)+zipm[:, None]*teeth[:, None]*V(.06, .06, .065); r = np.where(zipm > .5, .35, r)
                    pan = gs((x-.105)/.002, 1); h -= pan*.35e-3; c *= (1-.25*ss(.105, .11, x)[:, None]*(1-zipm[:, None]))
                    col = ss(info['y_plate']+.27, info['y_plate']+.29, p[:, 1]); h -= gs((p[:, 1]-(info['y_plate']+.285))/.0015, 1)*.25e-3
                else:
                    knee = np.clip((f(p)-.0026)/.0025, 0, 1); c = c*(1-knee[:, None])+pad*knee[:, None]*(1+.15*k2[:, None]); h += knee*(.03e-3*np.sin(p[:, 1]*700)**8); r = np.where(knee > .5, .75, r)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'boots':
                s_ = ss(.020, .014, p[:, 1]); c = boot*(1+.08*k2[:, None]); c = c*(1-s_[:, None])+sole*s_[:, None]*(1+.1*k1[:, None]); h = .01e-3*k3-s_*.15e-3*(np.sin(p[:, 2]*900)**6)
                C[m] = c; H[m] = h; R[m] = .7+.15*s_
            elif nm == 'harness':
                wear = np.clip(.5+.8*k2+ .6*ss(-.3, .8, N[m, 1])*ss(info['y_plate']+.08, info['y_plate']+.20, p[:, 1]), 0, 1.4)
                c = leather*(1+.18*k1[:, None])*(1+.35*wear[:, None]*V(.9, .75, .6)); h = .02e-3*k3+.015e-3*noise(q, .9, 4)-gs(fbm(q, 4.)/.08, 1)*.01e-3
                C[m] = c; H[m] = h; R[m] = .5-.12*wear+.06*k1
            elif nm == 'plate':
                c = pearl*(1+.08*k2[:, None])+V(.02, -.01, .03)*k1[:, None]; h = .012e-3*np.sin(length(q-q.mean(0))*2.1+k2*3)
                C[m] = c; H[m] = h; R[m] = .18
            elif nm == 'metal':
                C[m] = brass*(1+.12*k2[:, None]); H[m] = .006e-3*k3; R[m] = .30+.12*np.clip(k2, 0, 1)
            elif nm == 'tank':
                t = ((p-a)@ax)/np.linalg.norm(b-a); band = ss(.30, .33, t)*ss(.72, .69, t); rr = np.clip(.5+.9*fbm(q, 25.)+.5*k1, 0, 1)
                c = steel*(1+.25*k1[:, None]); paint_ = band*(1-rr*.55); c = c*(1-paint_[:, None])+pearl*paint_[:, None]*(1+.05*k2[:, None])
                valve = t > .98; c[valve] = brass*(1+.15*k2[valve, None])
                C[m] = c; H[m] = .01e-3*k3-.02e-3*rr*(1-band); R[m] = np.where(valve, .28, .35+.4*rr*(1-band)+.1*band)
            elif nm == 'rope':
                tw = np.sin(np.arctan2(q[:, 1], q[:, 2])*0+(q[:, 0]+q[:, 1]+q[:, 2])*2*np.pi/4.0)
                C[m] = ropec*(1+.10*k2[:, None])*(.85+.15*tw[:, None]); H[m] = .25e-3*np.abs(tw)+.02e-3*k3; R[m] = .8
            elif nm == 'bracer':
                cc, dors = info['comp']; on = ss(.020, .017, length(np.cross(p-cc, dors)[:, :])) * ss(.006, .009, (p-cc)@dors)
                c = brass*(1+.15*k2[:, None]); c = c*(1-on[:, None])+V(.015, .025, .025)*on[:, None]
                C[m] = c; H[m] = .008e-3*k3; R[m] = np.where(on > .5, .08, .30+.15*np.clip(k2, 0, 1))
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
