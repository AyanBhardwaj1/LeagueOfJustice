"""The Regent, costume A "The Writ": a heavy black-violet velvet mantle with a hard, straight, square-cut shoulder line far
wider than the body, falling behind the arms to the floor; a high plain collar; a floor-length deep blue-black silk robe
mapped with constellations in fine silver thread, its long train dragging 150 cm behind him; wide bell sleeves that
hang past the wrists, lined in deep gold silk, his long hands showing at the mouths; long straight silver hair to
mid-back, centre parted; a black iron ring on the left forefinger. The nine iron moons are kitfx's orbit effect, not
part of the model. Sheet: docs/art/fighters/the_regent.md. Body metres, +x is his LEFT.

Every big cloth piece is a closed, solid volume with rounded edges (the gown is one filled bell with the legs inside it,
the mantle is a heavy slab, the sleeves are solid bells with a lined cup at the mouth). Thin two-sided shells fold
when they are reduced to a few thousand triangles, and their baked normals flip into white shards; solids do not."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, METAL, HAIRVOL, _seg_dist
from sdf import V, nrm, ss, gs, smin, length, Fn, Union, RBox
from limbs import Torso
from facepaint import noise, fbm


def rint(a, b, r):
    """Intersection of two distance fields with the edge rounded to radius r."""
    qa, qb = a+r, b+r
    return np.hypot(np.maximum(qa, 0), np.maximum(qb, 0))+np.minimum(np.maximum(qa, qb), 0)-r


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/2.30
    hy = lambda p: k.head_mm(p)[:, 1]
    def half_w(yy, z=0.):                                                                       # the torso's half width, walking out from the middle (never the arm)
        xs = np.linspace(0, .40, 200); v = f(np.c_[xs, np.full(200, yy), np.full(200, z)]); i = np.argmax(v > 0); return float(xs[max(i, 1)])
    # ---------------------------------------------------------------- the coat's line: shoulders, collar
    y_top = y['shoulder']+.030*sc
    zn_ = k.bone('neck')[2]
    def collar_f(p):                                                                            # a high standing collar: flares out as it rises, open in a V at the front
        fb = f(p); hyy = hy(p); x, yy, z = p[:, 0], p[:, 1], p[:, 2]
        rise = np.clip((yy-(y_top-.030))/(.17*sc), 0, 1); off = .024+.026*rise**1.5
        top = -98.-32.*ss(zn_-.01, zn_+.07, z)                                                    # tallest behind the jaw, dipping to the chin at the front
        u = rint(np.abs(fb-off)-.0065, (hyy-top)*k.hd.s/1000., .004)
        u = np.maximum(u, (y_top-.045)-yy)
        vee = .016+.055*rise-np.abs(x)-3.*np.maximum(0., (zn_+.02)-z)
        return np.maximum(u, vee)
    # ---------------------------------------------------------------- the gown: one filled bell from the floor to the neck, the legs inside it
    yw = y['waist']; yh = y['pelvis']-.05*sc; yk2 = y['knee']+.10*sc
    zc0 = k.bone('pelvis')[2]
    lv = [(.006, .300*sc, zc0+.235*sc, zc0-.290*sc, 2.0), (yk2, .245*sc, zc0+.185*sc, zc0-.210*sc, 2.0),
          (yh, half_w(yh)+.026, k.front_z(0, yh)+.030, k.back_z(0, yh)-.028, 2.2), (yw, half_w(yw)+.016, k.front_z(0, yw)+.016, k.back_z(0, yw)-.016, 2.2)]
    for i in (2, 1, 0):                                                                           # never narrower going down
        a, b = list(lv[i]), lv[i+1]; a[1] = max(a[1], b[1]+.01); a[2] = max(a[2], b[2]+.008); a[3] = min(a[3], b[3]-.008); lv[i] = tuple(a)
    skirt = Torso(lv)
    def skirt_f(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]; ang = np.arctan2(x, z-zc0)
        dn = ss(yw, .05, yy)                                                                      # folds open up towards the hem
        fold = (.0065*np.sin(ang*9.+.6+1.2*np.sin(yy*2.1))+.0025*np.sin(ang*23.+yy*4.))*dn
        u = skirt.f(p)-fold
        return rint(np.maximum(u, yy-(yw+.030)), .006-yy, .008)
    rtor = k.torso(bottom=yw-.06, neck_mm=-128., armhole=1.0)
    def top_th(p): return .0055+.0012*noise(p*1000., 40., 1)
    gown_top = k.layer(rtor, top_th)
    gown = Fn(lambda p: smin(gown_top(p), skirt_f(p), .022))
    def gown_w(v):
        W, _ = rig.weights(S, B, v); Wk = k.skirt_weights(v, .45); a = ss(yw+.03, yw-.04, v[:, 1])[:, None]; return W*(1-a)+Wk*a
    # the train: a low solid wedge rising out of the back of the gown, lying on the floor 150 cm behind him
    z_root = zc0-.380*sc; z_far = z_root-1.50
    def ytr(x, z): return .016+.20*sc*ss(z_root-.42*sc, z_root+.02, z)**1.6+.006*np.sin(x*2*np.pi/.16+z*3.)*ss(z_root-.2, z_root-.8, z)
    def wtr(z): return np.interp(z, [z_far, z_root-1.0, z_root-.2, z_root+.05], [.40, .40, .27*sc, .22*sc])
    def train_f(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]; e = 2e-3
        gz = (ytr(x, z+e)-ytr(x, z-e))/(2*e); gx = (ytr(x+e, z)-ytr(x-e, z))/(2*e)
        top = (yy-ytr(x, z))/np.sqrt(1+gz**2+gx**2)
        w = wtr(z); zend = z_far+.30*np.clip(x/w, -1, 1)**2
        side = np.maximum(np.abs(x)-w, zend-z)
        return np.maximum(rint(rint(top, side, .008), .002-yy, .003), z-(z_root+.03))
    train = Fn(train_f, V(-.45, -.01, z_far-.02), V(.45, .30*sc, z_root+.06))
    def train_w(v):
        Wk = k.skirt_weights(v, .30); W = np.zeros_like(Wk); W[:, S['root']] = 1.; a = ss(z_root-.05, z_root-.45*sc, v[:, 2])[:, None]; return Wk*(1-a)+W*a
    # ---------------------------------------------------------------- the velvet overcoat: fitted over the shoulders and chest, in at the waist,
    # flaring to the floor and out behind into the train, open down the front over the gown, the hem draped in folds
    ctor = k.torso(bottom=yw-.10, neck_mm=-132., armhole=1.10)
    shL_, shR_ = k.bone('upperarm_L'), k.bone('upperarm_R')
    def coat_th(p):                                                                              # thick velvet; a little padding builds the shoulder line out
        pad = sum(.010*gs(length(p-c_-V(0, .035*sc, 0))/(.075*sc), 1) for c_ in (shL_, shR_))
        return .016+pad+.0015*noise(p*1000., 35., 2)
    coat_top = k.layer(ctor, coat_th)
    lvc = [(.010, .345*sc, zc0+.270*sc, zc0-.430*sc, 2.0), (y['knee']-.10*sc, .300*sc, zc0+.225*sc, zc0-.300*sc, 2.0), (yk2, .268*sc, zc0+.200*sc, zc0-.235*sc, 2.0),
           (yh, half_w(yh)+.046, k.front_z(0, yh)+.050, k.back_z(0, yh)-.046, 2.2), (yw, half_w(yw)+.030, k.front_z(0, yw)+.032, k.back_z(0, yw)-.030, 2.2),
           (yw+.10*sc, half_w(yw+.10*sc)+.026, k.front_z(0, yw+.10*sc)+.028, k.back_z(0, yw+.10*sc)-.026, 2.2)]
    for i in range(len(lvc)-2, -1, -1):                                                          # never narrower going down, always outside the gown
        a = list(lvc[i]); b = lvc[i+1]; a[1] = max(a[1], b[1]+.004); a[2] = max(a[2], b[2]+.004); a[3] = min(a[3], b[3]-.004); lvc[i] = tuple(a)
    cskirt = Torso(lvc)
    def cfold(x, yy, z):
        ang = np.arctan2(x, z-zc0); dn = ss(yw, .10, yy)**1.3
        ph = ang*7.+.9*np.sin(ang*3.+1.)+.8*np.sin(yy*1.7)
        return dn*(.016*np.sin(ph)+.005*np.sin(ang*17.+yy*3.)), ph, dn
    def w_open(yy): return np.interp(yy, [0., yw, y['chest'], y_top+.10], [.165*sc, .050*sc, .040*sc, .020*sc])
    def coat_f(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]
        fo, ph, dn = cfold(x, yy, z)
        hem = .012+.030*(.5+.5*np.sin(ph+.6))*ss(.5, 1., dn)                                   # the hem rises on the fold crests: drape
        u = cskirt.f(p)-fo
        u = rint(np.maximum(u, yy-(yw+.10*sc)), hem-yy, .010)
        u = smin(u, coat_top(p), .030)
        cut = np.maximum(np.abs(x)-w_open(yy), (zc0+.02)-z)                                       # the front opening, down to the gown
        return rint(u, -cut, .007)
    coat = Union([Fn(coat_f), Fn(collar_f)], k=.010)
    def coat_w(v):
        W, _ = rig.weights(S, B, v); Wk = k.skirt_weights(v, .50); a = ss(yw+.04, yw-.06, v[:, 1])[:, None]; Wc = W*(1-a)+Wk*a
        hd_ = ss(y_top+.02, y_top+.12, v[:, 1])[:, None]; Wn = np.zeros_like(Wc); Wn[:, S['neck']] = 1.; return Wc*(1-hd_*.5)+Wn*hd_*.5
    # ---------------------------------------------------------------- bell sleeves set into the shoulders: narrow at the upper arm, flaring from the
    # elbow to a gold-lined mouth just past the wrist, the long hand coming out of it
    sl = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        sh, el, wr = k.bone('upperarm_'+sd), k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el)
        P = np.array([sh-nrm(el-sh)*.075*sc, el, wr, wr-fd*.005*sc]); L = length(np.diff(P, axis=0)); cum = np.r_[0, np.cumsum(L)]/L.sum()
        sl.append((P, cum, fd, nrm(fd+V(0, .55, 0))))
    RS = lambda t, cum: np.interp(t, [0, cum[1]*.5, cum[1], cum[2], 1.], [.098*sc, .076*sc, .074*sc, .112*sc, .122*sc])
    CUP = .075*sc
    def sleeve_f(p):
        o = np.full(len(p), 1.)
        for P, cum, fd, nm_ in sl:
            d, t = _seg_dist(p, P); r = RS(t, cum)
            fold = .004*np.sin(np.arctan2(p[:, 1]-P[2][1], p[:, 2]-P[2][2])*7.)*ss(cum[1], 1., t)
            mouth = (p-P[3])@nm_
            solid = rint(d-r-fold, mouth, .009)
            cup = np.maximum(d-(r-.012), -(mouth+CUP))                                           # the lined hollow the wrist sits in
            o = np.minimum(o, np.maximum(solid, -cup))
        return o
    sleeves = Fn(sleeve_f)
    def sleeve_w(v):
        W = np.zeros((len(v), len(S.names)))
        for (P, cum, fd, _), sd, side in ((sl[0], 'L', v[:, 0] >= 0), (sl[1], 'R', v[:, 0] < 0)):
            d, t = _seg_dist(v, P); a = ss(cum[1]-.05, cum[1]+.05, t); b = ss(.08, 0., t)*.5
            W[side, S['upperarm_'+sd]] = ((1-a)*(1-b))[side]; W[side, S['forearm_'+sd]] = a[side]; W[side, S['spine3']] = ((1-a)*b)[side]
        return W
    def arms_reg(p):                                                                               # the arm skin buried in the solid sleeve (shoulder to mid forearm)
        o = np.full(len(p), 1.)
        for P, cum, fd, nm_ in sl:
            d, t = _seg_dist(p, P); o = np.minimum(o, np.maximum(d-RS(t, cum)+.02, (p-P[3])@nm_+CUP+.03))
        return o
    # ---------------------------------------------------------------- long straight silver hair to mid-back: over the back of the head, falling over the yoke
    Fc = B['face']; base = Fc.base if hasattr(Fc, 'base') else Fc.field
    hs = k.hd.s/1000.
    def hhead(p):                                                                                  # over the crown, down the sides over the ears, framing the face
        q = k.head_mm(p); ax = np.abs(q[:, 0])
        off = 4.+3.*ss(80., 40., q[:, 1])+4.*ss(45., 70., ax)*gs((q[:, 1]+15.)/40., 1)
        part = 1.5*gs(q[:, 0]/3., 1)*ss(40., 90., q[:, 1])                                         # the centre parting
        sh = base(q)-off+part
        front = q[:, 2]-(-18.+30.*ss(30., 80., q[:, 1]))                                          # behind the ears; over the crown it meets the scalp cap
        u = rint(sh, front, 6.)
        return rint(u, -70.-q[:, 1], 8.)*hs
    y_hd = k.from_head_mm(V(0, 35, 0))[1]; y_end = y['shoulder']-.36*sc
    ys = np.linspace(y_end-.05, k.from_head_mm(V(0, 80, 0))[1], 160)
    zo = np.array([k.back_z(0, yy) for yy in ys])-.016
    zo = np.where(ys < y_top+.01, zo-.026, zo)                                                     # over the coat's back
    dy = ys[1]-ys[0]; nw = int(.06/dy)
    zw = np.array([zo[i:].min() for i in range(len(zo))])                                           # hangs straight down from whatever sticks out above
    zw = np.array([zw[max(0, i-nw):].min() for i in range(len(zw))])                                # ...and starts moving back 6 cm before it gets there
    hw_ = nw//2; ker = np.ones(2*hw_+1)/(2*hw_+1); zs_ = np.convolve(np.pad(zw, hw_, mode='edge'), ker, mode='valid')
    gz_ = np.gradient(zs_, dy)
    def hcur(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]
        zc = np.interp(yy, ys, zs_); sl_ = np.interp(yy, ys, gz_)
        w = np.interp(yy, [y_end, y['shoulder']-.10, y_top, y_hd], [.110*sc, .122*sc, .128*sc, .085*sc])
        d = np.abs(z-zc)/np.sqrt(1+sl_**2)-(.005+.010*(1-np.clip(x/w, -1, 1)**2))+.0012*np.sin(x*260.)
        yend = y_end+.050*sc*np.clip(x/w, -1, 1)**2+.030*np.abs(np.sin(x*70.+.4))+.012*np.abs(np.sin(x*190.))   # uneven tips, shorter at the sides
        return rint(rint(d, np.abs(x)-w, .005), np.maximum(yend-yy, yy-(y_hd+.02)), .005)
    hair = Fn(hcur)                                                                              # the sheet's scalp cap is the hair on the skull; this falls from the back of it
    def hair_w(v):
        W = np.zeros((len(v), len(S.names))); a = ss(y_top-.01, y_top+.07, v[:, 1]); W[:, S['head']] = a; W[:, S['spine3']] = 1-a; return W
    # ---------------------------------------------------------------- black iron ring on the left forefinger
    hj = B['hand'][1]; Rh = B['hand'][3]; wrL = k.bone('hand_L')
    ix = hj['index']; m0 = wrL+Rh@np.asarray(ix[0], float); m1 = wrL+Rh@np.asarray(ix[1], float)
    rc = m0+(m1-m0)*.42; fa = nrm(m1-m0); rr = max(.006, float(-f(rc[None])[0]))+.0011
    ring = k.ring(rc, fa, rr+.0012, .0018)
    # ---------------------------------------------------------------- parts (6)
    parts = [
        Part('coat', coat, V(-.50, 0., zc0-.50), V(.50, k.from_head_mm(V(0, -80, 0))[1], zc0+.40), .0028, 5200, FABRIC, keep=None, weights=coat_w),
        Part('gown', gown, V(-.42, 0., zc0-.40), V(.42, k.from_head_mm(V(0, -120, 0))[1], zc0+.36), .0030, 1800, FABRIC, keep=None, weights=gown_w),
        Part('train', train, V(-.45, -.01, z_far-.03), V(.45, .30*sc, z_root+.07), .0035, 800, FABRIC, keep=None, weights=train_w),
        Part('sleeves', sleeves, V(-1.0, .55, -.40), V(1.0, y_top+.08, .40), .0026, 2600, FABRIC, keep=None, weights=sleeve_w),
        Part('hair', hair, V(-.20, y_end-.03, -.45), V(.20, k.from_head_mm(V(0, 90, 0))[1], k.hd.o[2]+.06), .0018, 2200, HAIRVOL, keep=None, weights=hair_w),
        Part('ring', ring, rc-.03, rc+.03, .0005, 140, METAL, rigid='hand_L', keep=None),
    ]
    legs_reg = lambda p: np.maximum(np.maximum(p[:, 1]-(yw-.02), np.abs(p[:, 0])-.30), -arms_far(p))
    def arms_far(p):                                                                               # negative near the arms below the elbow: the legs region never takes the hands
        o = np.full(len(p), 1.)
        for P, cum, fd, nm_ in sl:
            d, t = _seg_dist(p, np.array([P[1], P[2], P[2]+fd*.25])); o = np.minimum(o, d-.09)
        return o
    regions = dict(gown=rtor, legs=legs_reg, arms=arms_reg, upper=k.sleeves(0., 1.70))
    info = dict(k=k, sc=sc, y_top=y_top, zc0=zc0, cfold=cfold, z_root=z_root, z_far=z_far, wtr=wtr, sl=sl, yw=yw,
                RS=RS, CUP=CUP, w_open=w_open, hides={})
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
        return gs(line/.0014, 1)*.55, ss(.0055, .0022, dot)

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'coat':
                c, h, r = paint_material(FABRIC, velvet, p, nn, seed=3, wear=.15)
                sheen = np.clip(1-np.abs(nn[:, 2]), 0, 1)**2; c = c*(1+.30*sheen[:, None])                 # velvet: bright at grazing angles
                c = c*(1+.10*g1[:, None])                                                                  # crushed pile
                fo, ph, dn = info['cfold'](x, yy, z); c = c*(1+.10*np.sin(ph)[:, None]*dn[:, None])       # light on the fold crests, dark in the hollows
                AO[m] = 1-.25*dn*(.5-.5*np.sin(ph))
                fr = z > info['zc0']
                d_open = np.abs(x)-info['w_open'](yy)
                trim = ss(.022, .014, d_open)*fr*(yy < info['y_top']+.02)                                  # a gold-thread border down the opening and round the hem
                trim = np.maximum(trim, ss(.075, .060, yy-.030*(.5+.5*np.sin(ph+.6))*ss(.5, 1., dn)))
                stitch = gs(np.abs(d_open-.026)/.0012, 1)*fr*((np.sin(yy*900.) > -.3))*(yy < info['y_top'])
                c = c*(1-trim[:, None])+gold*(1.+.15*g2[:, None])*trim[:, None]; c = c*(1-.30*stitch[:, None])
                seam = gs((yy-info['yw'])/.0018, 1)+gs((yy-(info['yw']+.10*sc))/.0018, 1)*.6          # waist seams
                for P_, cum, fd, nm_ in info['sl']:                                                       # the set-in sleeve seam round each shoulder
                    seam = seam+gs((length(p-P_[0])-.085*sc)/.002, 1)*(np.abs(x) > .12*sc)*.6
                c = c*(1-.35*np.clip(seam, 0, 1)[:, None])
                C[m] = c; H[m] = h+.25e-3*trim-.4e-3*np.clip(seam, 0, 1); R[m] = np.where(trim > .5, .38, .90)
            elif nm in ('gown', 'train'):
                c, h, r = paint_material(FABRIC, silk, p, nn, seed=5, wear=.1); r = np.full(len(p), .40)    # silk: smooth, glossy
                u = np.arctan2(x, z-info['zc0'])*.30; v = yy
                if nm == 'train': u = x; v = 1.6+(info['z_root']-z)*.9
                ln, dt = stars(u, v); c = c*(1-ln[:, None])+silver*ln[:, None]*.8; c = c*(1-dt[:, None])+silver*dt[:, None]
                if nm == 'train': c = c*.40; r = np.full(len(p), .70)
                hem = ss(.045, .035, yy) if nm == 'gown' else np.zeros(len(p))                          # gold hem band
                if nm == 'train':
                    w = info['wtr'](z); hem = np.maximum(ss(.030, .020, w-np.abs(x)), (nn[:, 1] < -.3)*1.)
                c = c*(1-hem[:, None])+gold*(1+.1*g2[:, None])*hem[:, None]
                if nm == 'gown': c = c*(1-.4*(gs(x/.0016, 1)*(z > info['zc0'])*(yy < info['yw']))[:, None])   # the front seam
                C[m] = c; H[m] = h*.5+.2e-3*hem; R[m] = np.where(hem > .5, .35, r)
            elif nm == 'sleeves':
                c, h, r = paint_material(FABRIC, slv, p, nn, seed=7, wear=.12)
                inner = np.zeros(len(p), bool); band = np.zeros(len(p))
                for Pp, cum, fd, nm_ in info['sl']:
                    side_ = np.sign(x) == np.sign(Pp[0][0]); mo = (p-Pp[3])@nm_
                    d, t = _seg_dist(p, Pp); rr = info['RS'](t, cum)
                    inner |= side_ & (d < rr-.006) & (mo > -info['CUP']-.01)                              # the lining inside the cup
                    band = np.maximum(band, ss(-.040*sc, -.030*sc, mo)*ss(-.004, -.010, mo)*side_*(d > rr-.008))   # gold band round the mouth
                c = np.where(inner[:, None], gold*(.75+.08*g2[:, None]), c); c = c*(1-band[:, None])+gold*(1.1+.08*g2[:, None])*band[:, None]
                C[m] = c; H[m] = h+.2e-3*band; R[m] = np.where(inner | (band > .5), .35, .45)
                AO[m] = np.where(inner, .55, 1.)
            elif nm == 'hair':
                qh = k.head_mm(p); lon = np.arctan2(qh[:, 0], qh[:, 2]+20.)
                on_head = ss(info['y_top']+.06, info['y_top']+.12, yy)
                u = np.where(on_head > .5, lon*.085, x)                                                    # strands run down: across them is x, or round the skull
                strand = .5+.5*np.sin(u*1500.+3.*noise(q*V(1, .15, 1), 4., 5)); lock = .5+.5*np.sin(u*260.+2.*noise(q*V(1, .2, 1), 15., 6))
                c, h, r = paint_material(HAIRVOL, hairc*.62, p, nn, wear=V(0, -1., 0))
                c = c*(.55+.30*strand[:, None]+.30*lock[:, None]); root = ss(.6, .95, (qh[:, 1]-40.)/60.)*gs(qh[:, 0]/14., 1); c = c*(1-.25*root[:, None])
                C[m] = c; H[m] = h+.35e-3*strand+.3e-3*lock; R[m] = np.clip(r, .35, .6)
            elif nm == 'ring':
                C[m] = iron*(1+.15*g2[:, None]); H[m] = .01e-3*g3; R[m] = .45
            else:
                c, h, r = paint_material(FABRIC, silk, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
