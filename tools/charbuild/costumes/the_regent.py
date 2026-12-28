"""The Regent, costume A "The Writ": a heavy black-violet velvet mantle with a hard, straight, square-cut shoulder line far
wider than the body, falling behind the arms to the floor; a high plain collar; a floor-length deep blue-black silk robe
mapped with constellations in fine silver thread, its long train dragging 150 cm behind him; wide bell sleeves that
hang well below the hands, lined in deep gold silk; long straight silver hair to mid-back, centre parted; dark hose and
soft slippers under the robe; a black iron ring on the left forefinger. The nine iron moons are kitfx's orbit effect, not
part of the model. Sheet: docs/art/fighters/the_regent.md. Body metres, +x is his LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, METAL, HAIRVOL, _seg_dist
from sdf import V, nrm, ss, gs, smin, length, Fn, Union, RBox
from limbs import Torso
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/2.30
    hy = lambda p: k.head_mm(p)[:, 1]
    def half_w(yy, z=0.):                                                                       # the torso's half width, walking out from the middle (never the arm)
        xs = np.linspace(0, .40, 200); v = f(np.c_[xs, np.full(200, yy), np.full(200, z)]); i = np.argmax(v > 0); return float(xs[max(i, 1)])
    # ---------------------------------------------------------------- the squared mantle: a stiff yoke with a hard straight top line, the curtain behind
    y_top = y['shoulder']+.050*sc; yk = .095*sc; X_out = .39*sc                                # the flat line ends ~12 cm past each shoulder
    z_fr = k.front_z(0, y_top-yk)+.040*sc; z_bk = k.back_z(0, y_top-yk*.5)-.040*sc
    yoke_box = RBox(V(0, y_top-yk/2, (z_fr+z_bk)/2), (X_out, yk/2, (z_fr-z_bk)/2), .010)
    def yoke_f(p): return np.maximum(yoke_box(p), -(f(p)-.007))
    zn_ = k.bone('neck')[2]
    def collar_f(p):                                                                            # a high standing collar: flares out as it rises, open in a V at the front
        fb = f(p); hyy = hy(p); x, yy, z = p[:, 0], p[:, 1], p[:, 2]
        rise = np.clip((yy-(y_top-.012))/(.17*sc), 0, 1); off = .017+.028*rise**1.5
        top = -96.-34.*ss(zn_-.01, zn_+.07, z)                                                    # tallest behind the jaw, dipping to the chin at the front
        u = np.maximum.reduce([np.abs(fb-off)-.0045, hyy-top, (y_top-.012)-yy])
        vee = .012+.055*rise-np.abs(x)-3.*np.maximum(0., (zn_+.02)-z)
        return np.maximum(u, vee)
    # ---------------------------------------------------------------- floor-length robe with a long train, hose and slippers under it
    yw = y['waist']; yh = y['pelvis']-.05*sc; yk2 = y['knee']+.10*sc
    zc0 = k.bone('pelvis')[2]
    lv = [(.008, .310*sc, zc0+.250*sc, zc0-.300*sc, 2.0), (yk2, .250*sc, zc0+.190*sc, zc0-.215*sc, 2.0),
          (yh, half_w(yh)+.022, k.front_z(0, yh)+.026, k.back_z(0, yh)-.024, 2.2), (yw, half_w(yw)+.013, k.front_z(0, yw)+.013, k.back_z(0, yw)-.013, 2.2)]
    for i in (2, 1, 0):                                                                           # never narrower going down
        a, b = list(lv[i]), lv[i+1]; a[1] = max(a[1], b[1]+.01); a[2] = max(a[2], b[2]+.008); a[3] = min(a[3], b[3]-.008); lv[i] = tuple(a)
    skirt = Torso(lv)
    def skirt_f(p):
        u = skirt.f(p); u = np.maximum(u, -(u+.0050))                                            # hollow, then cut: an open hem the feet move in
        fold = .004*np.sin(np.arctan2(p[:, 0], p[:, 2]-zc0)*11.+.6)*ss(yw, .05, p[:, 1])
        return np.maximum.reduce([u-fold, p[:, 1]-(yw+.020), .008-p[:, 1]])
    rtor = k.torso(bottom=yw-.04, neck_mm=-128., armhole=1.0)
    robe_top = k.layer(rtor, .0042)
    robe = Fn(lambda p: smin(robe_top(p), skirt_f(p), .010))
    def robe_w(v):
        W, _ = rig.weights(S, B, v); Wk = k.skirt_weights(v, .45); a = ss(yw+.03, yw-.03, v[:, 1])[:, None]; return W*(1-a)+Wk*a
    # the train: rises out of the back of the robe and lies on the floor, 150 cm behind him, rounded at the end
    z_root = zc0-.290*sc; z_far = z_root-1.50
    def ytr(x, z): return .009+.20*sc*ss(z_root-.42*sc, z_root+.02, z)**1.6+.010*np.sin(x*2*np.pi/.15+z*3.)*ss(z_root-.2, z_root-.8, z)
    def wtr(z): return np.interp(z, [z_far, z_root-1.0, z_root-.2, z_root+.05], [.40, .40, .27*sc, .22*sc])
    def train_f(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]; e = 2e-3
        gz = (ytr(x, z+e)-ytr(x, z-e))/(2*e); gx = (ytr(x+e, z)-ytr(x-e, z))/(2*e)
        d = np.abs(yy-ytr(x, z))/np.sqrt(1+gz**2+gx**2)-.0028
        w = wtr(z); zend = z_far+.30*np.clip(x/w, -1, 1)**2
        return np.maximum.reduce([d, np.abs(x)-w, zend-z, z-(z_root+.03)])
    train = Fn(train_f, V(-.45, -.01, z_far-.02), V(.45, .30*sc, z_root+.06))
    def train_w(v):
        Wk = k.skirt_weights(v, .30); W = np.zeros_like(Wk); W[:, S['root']] = 1.; a = ss(z_root-.05, z_root-.45*sc, v[:, 2])[:, None]; return Wk*(1-a)+W*a
    hose = k.layer(lambda p: np.minimum(k.legs(top=yw, bottom=.02)(p), k.feet(top=y['ankle']+.05)(p)), lambda p: .0022+.0030*ss(y['ankle']+.05, y['ankle'], p[:, 1]))
    # ---------------------------------------------------------------- the mantle's curtain, hanging from the yoke behind the arms to the floor
    zrb = lambda yy: np.interp(yy, [l_[0] for l_ in lv], [l_[3] for l_ in lv])                 # the robe's back at the middle
    def zcur(x, yy):
        flare = ss(y_top-yk, .02, yy)
        z0 = np.minimum(z_bk-.004, zrb(np.clip(yy, .008, yw))-.016)-.050*sc*flare
        return z0+.060*sc*np.clip(np.abs(x)/X_out, 0, 1.2)**2+(.006+.020*flare)*np.sin(x*2*np.pi/(.17*sc)+.5)
    def curtain_f(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]; e = 2e-3
        gx = (zcur(x+e, yy)-zcur(x-e, yy))/(2*e); gy = (zcur(x, yy+e)-zcur(x, yy-e))/(2*e)
        d = np.abs(z-zcur(x, yy))/np.sqrt(1+gx**2+gy**2)-.0042
        xw = X_out+.050*sc*ss(y_top-yk, .02, yy)
        hem = .012+.006*np.sin(x*23.)
        return np.maximum.reduce([d, np.abs(x)-xw, hem-yy, yy-(y_top-.020)])
    # the front panels: open down the middle over the robe, hanging straight from the yoke's front edge and out over the robe's flare
    yt = np.linspace(0., y_top, 120); xs_ = np.array([0., .08, .16, .24])*sc
    zob = np.array([max(k.front_z(xx, yy) for xx in xs_)+.0042 if yy >= yw else np.interp(yy, [l_[0] for l_ in lv], [l_[2] for l_ in lv]) for yy in yt])+.030
    zob = np.maximum(zob, z_fr-.004)
    zfh = np.array([zob[i:].max() for i in range(len(zob))])                                       # hangs straight down from whatever sticks out above
    nw_ = 9; zfh = np.convolve(np.pad(zfh, nw_, mode='edge'), np.ones(2*nw_+1)/(2*nw_+1), mode='valid')
    w_open = lambda yy: np.interp(yy, [0., y_top], [.155*sc, .072*sc])
    def zfr(x, yy):
        flare = ss(y_top-yk, .02, yy)
        return np.interp(yy, yt, zfh)+.012*np.clip(np.abs(x)/X_out, 0, 1.2)**2+(.004+.012*flare)*np.sin(x*2*np.pi/(.15*sc)+1.3)
    def front_f(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]; e = 2e-3
        gx = (zfr(x+e, yy)-zfr(x-e, yy))/(2*e); gy = (zfr(x, yy+e)-zfr(x, yy-e))/(2*e)
        d = np.abs(z-zfr(x, yy))/np.sqrt(1+gx**2+gy**2)-.0042
        xw = X_out+.050*sc*ss(y_top-yk, .02, yy); hem = .012+.006*np.sin(x*23.)
        return np.maximum.reduce([d, np.abs(x)-xw, w_open(yy)-np.abs(x), hem-yy, yy-(y_top-.020)])
    z_fmax = float(zfh.max())+.03
    mantle = Union([Fn(yoke_f, V(-X_out-.02, y_top-yk-.02, z_bk-.03), V(X_out+.02, y_top+.02, z_fr+.03)), Fn(collar_f), Fn(curtain_f, V(-.62, 0, -.60), V(.62, y_top, .05)),
                    Fn(front_f, V(-.62, 0, z_fr-.10), V(.62, y_top, z_fmax))], k=.006)
    def mantle_w(v):
        W = np.zeros((len(v), len(S.names))); a = ss(y_top-yk-.02, y['knee'], v[:, 1])                  # stiff from the yoke, the hem swings a little with the hips
        W[:, S['spine3']] = 1-a; W[:, S['pelvis']] = a
        Wk = k.skirt_weights(v, .45); b = (ss(yw, y['knee'], v[:, 1])*.55*(v[:, 2] > zc0+.06))[:, None]   # the front panels give way to the knees
        return W*(1-b)+Wk*b
    # ---------------------------------------------------------------- bell sleeves, hanging well past the hands, lined in gold
    sl = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        sh, el, wr = k.bone('upperarm_'+sd), k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el)
        P = np.array([sh, el, wr, wr+fd*.345*sc]); L = length(np.diff(P, axis=0)); cum = np.r_[0, np.cumsum(L)]/L.sum()
        sl.append((P, cum, fd, nrm(fd+V(0, .75, 0))))
    def sleeve_f(p):
        o = np.full(len(p), 1.)
        for P, cum, fd, nm_ in sl:
            d, t = _seg_dist(p, P); r = np.interp(t, [0, cum[1], cum[2], 1.], [.070*sc, .082*sc, .160*sc, .205*sc])
            u = np.maximum(np.abs(d-r)-.0040, (p-P[3])@nm_)                                      # open at the mouth, the lower lip hanging longest
            o = np.minimum(o, u)
        return o
    sleeves = Fn(sleeve_f)
    def sleeve_w(v):
        W = np.zeros((len(v), len(S.names)))
        for (P, cum, fd, _), sd, side in ((sl[0], 'L', v[:, 0] >= 0), (sl[1], 'R', v[:, 0] < 0)):
            d, t = _seg_dist(v, P); a = ss(cum[1]-.05, cum[1]+.05, t); b = ss(.06, 0., t)*.5
            W[side, S['upperarm_'+sd]] = ((1-a)*(1-b))[side]; W[side, S['forearm_'+sd]] = a[side]; W[side, S['spine3']] = ((1-a)*b)[side]
        return W
    # ---------------------------------------------------------------- long straight silver hair to mid-back: over the back of the head, falling over the yoke
    Fc = B['face']; base = Fc.base if hasattr(Fc, 'base') else Fc.field
    hs = k.hd.s/1000.
    def hhead(p):
        q = k.head_mm(p); return np.maximum.reduce([base(q)-11., q[:, 1]-78., q[:, 2]-22., -60.-q[:, 1]])*hs
    y_hd = k.from_head_mm(V(0, -60, 0))[1]; y_end = y['shoulder']-.36*sc
    ys = np.linspace(y_end-.05, k.from_head_mm(V(0, 80, 0))[1], 160)
    zo = np.array([k.back_z(0, yy) for yy in ys])-.016
    zo = np.where(ys > y_top+.012, zo, np.minimum(zo, z_bk-.014))
    zo = np.where(ys < y_top-.02, np.minimum(zo, zcur(np.zeros(len(ys)), ys)-.016), zo)
    dy = ys[1]-ys[0]; nw = int(.06/dy)
    zw = np.array([zo[i:].min() for i in range(len(zo))])                                           # hangs straight down from whatever sticks out above
    zw = np.array([zw[max(0, i-nw):].min() for i in range(len(zw))])                                # ...and starts moving back 6 cm before it gets there
    hw_ = nw//2; ker = np.ones(2*hw_+1)/(2*hw_+1); zs_ = np.convolve(np.pad(zw, hw_, mode='edge'), ker, mode='valid')
    gz_ = np.gradient(zs_, dy)
    def hcur(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]
        zc = np.interp(yy, ys, zs_); sl_ = np.interp(yy, ys, gz_)
        w = np.interp(yy, [y_end, y['shoulder']-.10, y_top, y_hd], [.115*sc, .125*sc, .130*sc, .085*sc])
        d = np.abs(z-zc)/np.sqrt(1+sl_**2)-.011
        yend = y_end+.035*sc*(1-np.clip(x/w, -1, 1)**2)
        return np.maximum.reduce([d, np.abs(x)-w, yend-yy, yy-(y_hd+.02)])
    hair = Fn(lambda p: smin(hhead(p), hcur(p), .012))
    def hair_w(v):
        W = np.zeros((len(v), len(S.names))); a = ss(y_top-.01, y_top+.07, v[:, 1]); W[:, S['head']] = a; W[:, S['spine3']] = 1-a; return W
    # ---------------------------------------------------------------- black iron ring on the left forefinger
    hj = B['hand'][1]; Rh = B['hand'][3]; wrL = k.bone('hand_L')
    ix = hj['index']; m0 = wrL+Rh@np.asarray(ix[0], float); m1 = wrL+Rh@np.asarray(ix[1], float)
    rc = m0+(m1-m0)*.42; fa = nrm(m1-m0); rr = max(.006, float(-f(rc[None])[0]))+.0011
    ring = k.ring(rc, fa, rr+.0012, .0017)
    # ---------------------------------------------------------------- parts (7)
    parts = [
        Part('mantle', mantle, V(-.64, 0., -.62), V(.64, k.from_head_mm(V(0, -80, 0))[1], z_fmax+.02), .0026, 4000, FABRIC, keep=None, weights=mantle_w),
        Part('robe', robe, V(-.42, 0., zc0-.40), V(.42, k.from_head_mm(V(0, -120, 0))[1], zc0+.36), .0024, 2300, FABRIC, keep=None, weights=robe_w),
        Part('train', train, V(-.45, -.01, z_far-.03), V(.45, .30*sc, z_root+.07), .0030, 700, FABRIC, keep=None, weights=train_w),
        Part('sleeves', sleeves, V(-1.0, .55, -.40), V(1.0, y_top+.05, .40), .0024, 1800, FABRIC, keep=None, weights=sleeve_w),
        Part('hair', hair, V(-.20, y_end-.03, -.45), V(.20, k.from_head_mm(V(0, 90, 0))[1], k.hd.o[2]+.06), .0020, 1300, HAIRVOL, keep=None, weights=hair_w),
        Part('hose', hose, V(-.32, -.005, -.20), V(.32, yw+.02, .32), .0024, 700, FABRIC, keep=None),
        Part('ring', ring, rc-.03, rc+.03, .0005, 120, METAL, rigid='hand_L', keep=None),
    ]
    regions = dict(robe=rtor, hose=lambda p: np.minimum(k.legs(top=yw, bottom=.02)(p), k.feet(top=y['ankle']+.05)(p)))
    info = dict(k=k, sc=sc, y_top=y_top, yk=yk, X_out=X_out, z_fr=z_fr, z_bk=z_bk, zc0=zc0, z_root=z_root, z_far=z_far, wtr=wtr, sl=sl, yw=yw,
                hides={})
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    velvet = lin(cov.get('squared mantle', {}).get('color', '#1a1424')); silk = lin(cov.get('robe', {}).get('color', '#10142a'))
    slv = lin(cov.get('bell sleeves', {}).get('color', '#121016')); gold = lin('#8a6a2a'); silver = lin('#c8ccd8'); hairc = lin(spec.get('hair', {}).get('color', '#d8d8dc'))
    iron = lin(prp.get('iron ring', {}).get('color', '#2a2628'))
    rng = np.random.default_rng(41); cons = []                                                  # constellations: chains of 4-7 stars (u round him, v up)
    for _ in range(44):
        u0, v0 = rng.uniform(-.95, .95), rng.uniform(.05, 1.55); n_ = rng.integers(4, 8); pts = [np.array([u0, v0])]
        for j in range(n_-1): a_ = rng.uniform(0, 2*np.pi); pts.append(pts[-1]+rng.uniform(.035, .08)*np.array([np.cos(a_), np.sin(a_)]))
        cons.append(np.array(pts))
    dust = rng.uniform([-1., 0.], [1., 1.7], (140, 2))

    def stars(u, v):
        line = np.full(len(u), 9.); dot = np.full(len(u), 9.)
        for P in cons:
            for a, b in zip(P[:-1], P[1:]):
                d = b-a; t = np.clip(((u-a[0])*d[0]+(v-a[1])*d[1])/(d@d), 0, 1); line = np.minimum(line, np.hypot(u-a[0]-t*d[0], v-a[1]-t*d[1]))
            for s_ in P: dot = np.minimum(dot, np.hypot(u-s_[0], v-s_[1]))
        for s_ in dust: dot = np.minimum(dot, np.hypot(u-s_[0], v-s_[1])*1.8)
        return gs(line/.0011, 1)*.55, ss(.0045, .0018, dot)

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'mantle':
                c, h, r = paint_material(FABRIC, velvet, p, nn, seed=3)
                sheen = np.clip(1-np.abs(nn[:, 2]), 0, 1)**2; c = c*(1+.35*sheen[:, None])                  # velvet: bright at grazing angles
                edge = gs((yy-info['y_top'])/.004, 1)*(np.abs(x) < info['X_out']); c = c*(1+.25*edge[:, None])  # the hard top line catches the light
                C[m] = c; H[m] = h; R[m] = .92
            elif nm in ('robe', 'train'):
                c, h, r = paint_material(FABRIC, silk, p, nn, seed=5); r = np.full(len(p), .32)            # silk: smooth, glossy
                u = np.arctan2(x, z-info['zc0'])*.30; v = yy
                if nm == 'train': u = x; v = 1.6+(info['z_root']-z)*.9
                ln, dt = stars(u, v); c = c*(1-ln[:, None])+silver*ln[:, None]*.8; c = c*(1-dt[:, None])+silver*dt[:, None]
                if nm == 'train':
                    w = info['wtr'](z); rim = (np.abs(x) > w-.025) | (nn[:, 1] < -.3); c = np.where(rim[:, None], gold*(1+.1*g2[:, None]), c)
                C[m] = c; H[m] = h*.5; R[m] = r
            elif nm == 'sleeves':
                c, h, r = paint_material(FABRIC, slv, p, nn, seed=7)
                inner = np.zeros(len(p), bool)
                band = np.zeros(len(p))
                for Pp, cum, fd, nm_ in info['sl']:
                    side_ = np.sign(x) == np.sign(Pp[0][0]); band = np.maximum(band, ss(-.032*sc, -.022*sc, (p-Pp[3])@nm_)*side_)   # gold band round the mouth
                    d, t = _seg_dist(p, Pp); seg = np.clip(np.searchsorted(cum, t)-1, 0, len(Pp)-2); fr = (t-cum[seg])/np.maximum(cum[seg+1]-cum[seg], 1e-6)
                    a_ = Pp[seg]+(Pp[seg+1]-Pp[seg])*fr[:, None]; inner |= ((nn*(a_-p)).sum(1) > 0) & (np.sign(x) == np.sign(Pp[0][0]))
                c = np.where(inner[:, None], gold*(1+.08*g2[:, None]), c); c = c*(1-band[:, None])+gold*(1.1+.08*g2[:, None])*band[:, None]
                C[m] = c; H[m] = h+.15e-3*band; R[m] = np.where(inner | (band > .5), .35, .40)
            elif nm == 'hair':
                c, h, r = paint_material(HAIRVOL, hairc, p, nn, wear=V(0, -1., 0)); C[m] = c; H[m] = h; R[m] = r-.05
            elif nm == 'hose':
                c, h, r = paint_material(FABRIC, lin('#141018'), p, nn, seed=9); C[m] = c; H[m] = h; R[m] = .7
            elif nm == 'ring':
                C[m] = iron*(1+.15*g2[:, None]); H[m] = .01e-3*g3; R[m] = .45
            else:
                c, h, r = paint_material(FABRIC, silk, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
