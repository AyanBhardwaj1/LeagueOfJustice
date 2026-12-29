"""Tin Prophet (slot 20, the armoured genius): the bell-tower automaton, built as costume over a featureless tin body.

A smooth faceless tin oval for a head (a seam down the front, a few rivets, the polish brighter where people touched it),
a monstrance sunburst halo behind it (24 straight and wavy rays on a ring, 90 cm across, gilt rubbed to bronze); the chest
an INVERTED bronze bell, its lipped rim across the shoulders, narrowing to the waist, enamelled blue and gold worn through
to bronze, verdigris in the hollows, cast inscriptions round the rim, a tall pointed lancet window of stained glass at the
sternum (14 x 34 cm, leaded, one mullion) with the gold strand glowing behind; seven stacked tin waist rings; narrow
crimson tabards front and back to the shins, frayed and wax-spotted; overlapping tin and bronze plates riveted over the
arms, thighs and shins, ball elbows and disc knees; square stone plinths for feet with the old iron bolts and a brass
bellows vent in each heel; two leather-and-brass bellows on the back, nozzles down; on the RIGHT arm a cast bronze bell
(40 cm) as a fist on a socket ring, clapper inside; on the LEFT the long tin hand with a small bell set in the palm; two
folded spare arms on hooks at the waist rings and a brass hand bell on the hip.

Palette (docs/art/fighters/tin_prophet.md): bronze #6e4a2a, tin #a8a8a0, crimson #7a2a2a, verdigris #4f8a72, stone
#8a8478, enamel blue #4a6a9a, gold thread #a08a4a, brass #b08a3c; the bell bronze #a8804a is the shock rings and the
window's glow (effects). Body metres, +x is the fighter's LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, STONE, GLOW, _seg_dist, _poly
from sdf import V, nrm, length, ss, gs, smax, smin, Fn, Union, Capsule, Ellipsoid, RBox
from facepaint import noise, fbm

PAL = dict(bronze='#6e4a2a', tin='#a8a8a0', crimson='#7a2a2a', verd='#4f8a72', stone='#8a8478', enamel='#4a6a9a', gold='#a08a4a', gilt='#a8803c',
           brass='#b08a3c', iron='#3a3430', leather='#5a3a24', wood='#3a2a1e', wax='#e8dcc0', lead='#1e1c1c')
GLASS = ['#24408a', '#8a1c24', '#c88a24', '#2a6a3a', '#3a5aa8', '#a83a2a']

def hand_frame_R(B):
    Rh = B['hand'][3]; M = np.diag([-1., 1., 1.]); return M@Rh[:, 0], M@Rh[:, 1], M@Rh[:, 2]

def rbox2(qx, qy, r):
    """Rounded rectangle from the two signed half-extents' excesses."""
    return length(np.c_[np.maximum(qx, 0), np.maximum(qy, 0)])+np.minimum(np.maximum(qx, qy), 0)-r

def radius_table(f, ys, zc, NT=96, r0=.42):
    """The body's radius round (0, y, zc) at angles th (from +z towards +x), the max over the heights ys."""
    th = np.linspace(-np.pi, np.pi, NT, endpoint=False); out = np.zeros(NT)
    for y in ys:
        dx, dz = np.sin(th), np.cos(th); r = np.full(NT, r0)
        for _ in range(120):
            d = f(np.stack([r*dx, np.full(NT, y), zc+r*dz], 1)); r = np.where(d > .0005, np.maximum(r-np.clip(d, .0005, .03)*.9, 0.), r)
        out = np.maximum(out, r)
    for _ in range(2): out = np.maximum(out, (np.roll(out, 1)+np.roll(out, -1))/2)
    return th, out

def onehot(S, n, bone): W = np.zeros((n, len(S.names))); W[:, S.names.index(bone)] = 1.; return W

def lancet(u, v, w, v0, v1):
    """A pointed (equilateral) lancet arch, half-width w, from v0 up to the apex at v1: 2D signed distance."""
    vs = v1-w*np.sqrt(3.)
    d = np.where(v < vs, np.abs(u)-w, length(np.c_[np.abs(u)+w, v-vs])-2*w)
    return np.maximum(d, v0-v)

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82; hs = k.hd.s/1000.
    parts = []; regions = {}; rng = np.random.default_rng(20)
    # ================================================================== the head: a smooth tin oval over the bare head (the head builder hides what's inside)
    q = np.c_[rng.uniform(-120, 120, 160000), rng.uniform(-170, 150, 160000), rng.uniform(-140, 150, 160000)]
    fh = lambda qq: f(k.from_head_mm(qq))/hs
    qi = q[fh(q) < 1.5]; qi = qi[(qi[:, 1] > -112) | (qi[:, 2] > 35)]                          # the head and the chin, not the neck
    nr = lambda c, r: float(np.sqrt((((qi-c)/r)**2).sum(1)).max())
    hc0 = V(0., -14., 2.); hr = V(80., 128., 104.); hr = hr*nr(hc0, hr)
    for _ in range(60):                                                                       # the smallest oval that holds the head: nudge the centre, squeeze an axis
        best = (np.prod(hr), hc0, hr)
        for ax_ in range(3):
            for sg in (-1, 1):
                c2 = hc0.copy(); c2[ax_] += sg*1.5; r2 = hr*nr(c2, hr)
                if np.prod(r2) < best[0]: best = (np.prod(r2), c2, r2)
            r3 = hr.copy(); r3[ax_] *= .985; r3 = r3*nr(hc0, r3)
            if np.prod(r3) < best[0]: best = (np.prod(r3), hc0.copy(), r3)
        if best[0] > np.prod(hr)-1: break
        hc0, hr = best[1], best[2]
    hr = hr+V(3., 3., 3.)
    ell = Ellipsoid(hc0, hr)
    def shell_mm(qq):
        d = ell(qq); x, y, z = qq[:, 0], qq[:, 1], qq[:, 2]
        dent = 1.2*noise(qq*V(1, 1, 1), 38., 77)                                                   # two hundred years of dents
        seam = -.8*gs(x/1.6, 1)*ss(0, 30, z)*ss(-140, -100, y)*ss(130, 110, y)
        e = (qq-hc0)/hr; lat = np.arcsin(np.clip(e[:, 1]/np.maximum(length(e), 1e-6), -1, 1)); lon = np.arctan2(e[:, 0], e[:, 2])
        band = 2.6*ss(.090, .075, np.abs(lat-.30))                                                  # a riveted bronze brow band stands proud
        seams = -.9*gs((lat-.05)/.012, 1)-.9*gs((np.abs(lon)-1.75)/.012, 1)*ss(.85, .6, lat)       # plate seams: across under the brow, down each side
        riv = np.full(len(qq), 9.)
        for la, n_, l0, l1 in ((.30-.050, 16, -2.6, 2.6), (.30+.050, 16, -2.6, 2.6), (.05, 12, -2.9, 2.9)):
            for lo in np.linspace(l0, l1, n_):
                if abs(lo) < .12: continue
                c_ = hc0+hr*V(np.cos(la)*np.sin(lo), np.sin(la), np.cos(la)*np.cos(lo)); riv = np.minimum(riv, length(qq-c_)-4.2)
        return smin(d+dent*.4+seam+seams-band, riv, 1.6)
    shell = Fn(lambda p: shell_mm(k.head_mm(p))*hs)
    hlo, hhi = k.from_head_mm(hc0-hr-12), k.from_head_mm(hc0+hr+12)
    parts.append(Part('head', shell, np.minimum(hlo, hhi)-.02, np.maximum(hlo, hhi)+.02, .0012, 2400, METAL, rigid='head'))
    regions['head'] = lambda p: ell(k.head_mm(p))*hs
    # ================================================================== the halo: a monstrance sunburst behind the head
    hcn = k.from_head_mm(V(0., 45., -150.)); hz = nrm(k.from_head_mm(V(0., 45., -50.))-hcn); hy = k.from_head_mm(V(0., 145., -150.))-hcn
    hy = nrm(hy-hz*(hy@hz)); hx = np.cross(hy, hz); HR = np.stack([hx, hy, hz], 1)
    RING = .228; NR = 24
    def halo(p):
        qq = (p-hcn)@HR; u, v, w = qq[:, 0], qq[:, 1], qq[:, 2]; r = np.hypot(u, v); ang = np.arctan2(u, v)
        ring = rbox2(np.abs(r-RING)-.014, np.abs(w)-.006, .004)
        i = np.round(ang/(2*np.pi/NR)); da = ang-i*2*np.pi/NR; s = r*np.sin(da); al = r*np.cos(da)
        ii = (i.astype(int) % NR); down = np.abs(np.abs(i*2*np.pi/NR)-np.pi) < np.radians(50)     # no rays where the bell's rim is
        st = np.maximum.reduce([np.abs(s)-.021*np.clip((.452-al)/.21, 0, 1), al-.452, RING+.01-al, np.abs(w)-.0065+.003*ss(.25, .45, al)])
        wv = s-.013*np.sin((al-RING)*2*np.pi/.068)*ss(RING, RING+.03, al)
        wa = np.maximum.reduce([(np.abs(wv)-.0068+.0035*ss(.26, .40, al))/1.45, al-.400, RING+.01-al, np.abs(w)-.0050])
        rays = np.where(ii % 2 == 0, st, wa); rays = np.where(down, 1., rays)
        return smin(ring, rays, .004)
    parts.append(Part('halo', Fn(halo), hcn-.47, hcn+.47, .0024, 1200, METAL, rigid='head'))
    # ================================================================== the bell chest: an inverted bell, lip across the shoulders, crown at the waist
    ybot, ytop = Y['waist']+.005, Y['neck']+.040
    P = np.c_[rng.uniform(-.42, .42, 260000), rng.uniform(ybot, ytop, 260000), rng.uniform(-.32, .32, 260000)]
    tor = k.torso(bottom=ybot-.02, neck_mm=-150., armhole=1.0); P = P[(f(P) < 0) & (tor(P) < 0)]
    yy = np.linspace(ybot, ytop, 28); ax = np.zeros(len(yy)); z0 = np.zeros(len(yy)); z1 = np.zeros(len(yy))
    for j, y0 in enumerate(yy):
        m = np.abs(P[:, 1]-y0) < .012
        if m.sum() > 20: ax[j] = np.abs(P[m, 0]).max(); z0[j] = P[m, 2].min(); z1[j] = P[m, 2].max()
        elif j: ax[j], z0[j], z1[j] = ax[j-1], z0[j-1], z1[j-1]
    ax = np.clip(ax+.028, .15, .262); zcb = (z0+z1)/2; az = (z1-z0)/2+.028
    ax = np.maximum.accumulate(ax); az = np.maximum.accumulate(az)                                # flaring upward: wider at the shoulders
    u_ = (yy-ybot)/(ytop-ybot); ax = ax+.050*u_**4; az = az+.030*u_**4
    for _ in range(2): ax[1:-1] = (ax[:-2]+ax[1:-1]+ax[2:])/3; az[1:-1] = (az[:-2]+az[1:-1]+az[2:])/3; zcb[1:-1] = (zcb[:-2]+zcb[1:-1]+zcb[2:])/3
    crown = .60+.40*np.sqrt(np.clip((yy-ybot)/.065, 0, 1)); ax = ax*crown; az = az*crown
    sl = np.sqrt(1+np.gradient(ax, yy)**2)
    def prof(y): return np.interp(y, yy, ax), np.interp(y, yy, az), np.interp(y, yy, zcb), np.interp(y, yy, sl)
    def bell_solid(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; a, b, c, s = prof(y); e = np.hypot(x/a, (z-c)/b)
        d = (e-1)*np.minimum(a, b)/s
        band = .0030*ss(.018, .010, np.abs(y-(ytop-.055)))+.0025*ss(.010, .005, np.abs(y-(ybot+.07)))   # the inscription band and a fillet
        return np.maximum.reduce([d-band, ybot-y, y-ytop])
    zfr = lambda y: np.interp(y, yy, zcb)+np.interp(y, yy, az)                                     # the bell's front at x = 0
    wv0, wv1, ww = Y['chest']-.245, Y['chest']+.095, .070
    def win2(p): return lancet(p[:, 0], p[:, 1], ww, wv0, wv1)
    yl = ytop+.004; lip_c = V(0., yl, float(np.interp(ytop, yy, zcb)))
    def lip(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-lip_c[2]; e = np.hypot(x/.40, z/.235)
        droop = .018*e**2; plate = np.maximum(np.abs(y-(yl-droop))-.011, (e-1)*.235)
        roll = length(np.c_[(e-1)*.235+.012, y-(yl-droop-.004)])-.017
        neck = .068-np.hypot(x/1.0, (z+.002)/1.12)
        return np.maximum(smin(plate, roll, .006), neck)
    neck_hole = lambda p: np.where(p[:, 1] > ytop-.06, .070-np.hypot(p[:, 0], (p[:, 2]-lip_c[2]+.002)/1.12), -1.)
    sockets = []
    for s in (1, -1):
        sd = 'L' if s > 0 else 'R'; j0, j1 = k.bone('upperarm_'+sd), k.bone('forearm_'+sd); a = nrm(j1-j0)
        sockets.append(k.ring(j0+a*.028, a, .074, .017))
    mull = RBox(V(0., (wv0+wv1)/2-.01, 0), V(.0055, (wv1-wv0)/2-.01, .010), .002)
    def bell(p):
        zf = zfr(p[:, 1]); w2 = win2(p); recess = np.maximum(w2, zf-.016-p[:, 2])
        frame = np.maximum.reduce([w2-.012, -w2, np.abs(p[:, 2]-zf)-.006])                         # a raised moulding round the window
        body_ = smin(smax(bell_solid(p), -recess, .002), lip(p), .018)
        mu = np.maximum(mull(np.c_[p[:, 0], p[:, 1], p[:, 2]-(zf-.010)]), w2)
        out = np.minimum.reduce([body_, frame, mu])
        out = np.maximum(out, neck_hole(p))
        return np.minimum(out, np.minimum(sockets[0](p), sockets[1](p)))
    parts.append(Part('bell', Fn(bell), V(-.48, ybot-.04, -.34), V(.48, yl+.05, .34), .0024, 3600, METAL, rigid='spine3'))
    regions['bell'] = bell_solid
    # an undersuit of dark riveted iron plate under everything: no skin shows between the pieces anywhere
    us_reg = k.torso(bottom=Y['crotch']-.06, neck_mm=-90., armhole=1.06)
    def us_th(p): return .0045+.0012*(np.sin(p[:, 1]*2*np.pi/.045) > .7)                         # overlapping bands
    parts.append(k.part('undersuit', k.layer(us_reg, us_th), (-.40, Y['crotch']-.10, -.30), (.40, k.from_head_mm(V(0, -60, 0))[1], .30), .0024, 1600, METAL, keep_out=False))
    regions['undersuit'] = us_reg
    def window(p):
        zf = zfr(p[:, 1]); return np.maximum(win2(p)-.004, np.abs(p[:, 2]-(zf-.014))-.0035)
    wc = V(0., (wv0+wv1)/2, float(zfr(np.array([(wv0+wv1)/2]))[0]))
    parts.append(Part('window', Fn(window), wc-V(.10, .23, .09), wc+V(.10, .23, .09), .0012, 500, GLOW, rigid='spine3'))
    # ================================================================== two bellows on the back, nozzles down
    def zback(x, y):
        a, b, c, s = prof(y); return c-b*np.sqrt(np.clip(1-(x/a)**2, .05, 1))
    bel = []; BT, BL = ytop-.050, .360
    for s in (1, -1):
        xc = s*.112
        def bellows(p, xc=xc):
            x, y, z = p[:, 0], p[:, 1], p[:, 2]; u = x-xc; v = BT-y; w = zback(np.clip(x, -.25, .25), np.clip(y, ybot, ytop))-z
            t = np.clip(v/BL, 0, 1); D = .022+.060*(1-t)**.8; hw = .074-.024*t
            pleat = .009*np.abs(((w/.014) % 1.)-.5)*2
            core = np.maximum.reduce([np.abs(u)-(hw-.004-pleat), -w, w-D, v-BL, -v])
            board = np.maximum.reduce([np.abs(u)-hw, np.abs(w-D)-.0045, v-BL-.015, -v-.012])
            noz = Capsule(V(xc, BT-BL+.01, 0), V(xc, BT-BL-.075, 0), .020, .009)(np.c_[x, y, z-(zback(xc, BT-BL)-.020)])
            hinge = Capsule(V(xc-.05, BT-BL, 0), V(xc+.05, BT-BL, 0), .011, .011)(np.c_[x, y, z-(zback(xc, BT-BL)-.012)])
            return np.minimum.reduce([smin(core, board, .002), noz, hinge])
        bel.append(Fn(bellows))
    parts.append(Part('bellows', Union(bel, k=0), V(-.24, BT-BL-.11, -.42), V(.24, BT+.03, -.05), .0018, 700, LEATHER, rigid='spine3'))
    # ================================================================== seven stacked tin waist rings, two at the neck
    zw = float(np.mean([J['hip'][2], k.bone('spine1')[2]])); ring_y = np.linspace(ybot-.012, Y['hip']-.030, 7)
    tabs = [radius_table(f, (y-.012, y, y+.012), zw) for y in ring_y]
    zn = float(k.bone('neck')[2]); neck_y = (yl+.012, yl+.040)
    ntabs = [radius_table(f, (y-.006, y, y+.006), zn, r0=.11) for y in neck_y]
    def ring_set(p, ys, tbs, zc_, grow, hh):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc_; th = np.arctan2(x, z); rr = np.hypot(x, z); out = np.full(len(p), 1.)
        for i, (yi, (tt, R)) in enumerate(zip(ys, tbs)):
            Ri = np.interp(th, tt, R, period=2*np.pi)+grow+.004*(i % 2)
            out = np.minimum(out, rbox2(np.abs(rr-Ri-.007)-.004, np.abs(y-yi)-hh, .0035))
        return out
    rings = Fn(lambda p: np.minimum(ring_set(p, ring_y, tabs, zw, .010, .0090), ring_set(p, neck_y, ntabs, zn, .006, .0075)))
    parts.append(k.part('rings', rings, (-.32, ring_y[-1]-.04, -.30), (.32, neck_y[-1]+.03, .26), .0017, 900, METAL, keep_out=False))
    # ================================================================== plates over the arms and legs; ball elbows, disc knees; the bell in the left palm
    def lame(t, t0, t1, n, base=.0055, rise=.0055):
        s = np.clip((t-t0)/(t1-t0), 0, 1)*n; fr = s-np.floor(s)
        return base+rise*ss(.05, .80, fr)*ss(1., .90, fr)                                       # each lame rises to an overlapping lip
    def arm_th(p):
        side = np.where(p[:, 0] > 0, 1, -1); t = np.where(side > 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
        return np.where(t < 1, lame(t, .0, .92, 4, .010, .007), lame(t, 1.04, 2.00, 5, .009, .007))
    arm_reg = k.sleeves(0., 2.00)
    elbows = []; ebr = []
    for s in (1, -1):
        sd = 'L' if s > 0 else 'R'; c = k.bone('forearm_'+sd)
        r_ = float(-f(c[None])[0])+.016; elbows.append(Ellipsoid(c, (r_, r_, r_))); ebr.append((c, r_, 'forearm_'+sd))
    Rh = B['hand'][3]; fl_, bl_ = nrm(Rh[:, 0]), nrm(Rh[:, 1]); pcen = k.bone('hand_L')+fl_*.058*sc-bl_*.020*sc
    pb0, pb1 = pcen+bl_*.006, pcen-bl_*.046
    def palm_bell(p):
        a = nrm(pb1-pb0); t = (p-pb0)@a; rho = length(np.cross(p-pb0, a[None])); L = float((pb1-pb0)@a); u = np.clip(t/L, 0, 1)
        rr = .016+.008*u+.012*u**3; outer = np.maximum((rho-rr)/1.1, np.maximum(-t, t-L)); inner = np.maximum(rho-(rr-.004), .018-t)
        return np.minimum(smax(outer, -inner, .0015), length(p-(pb0+a*(L-.006)))-.0075)
    arms = Union([k.layer(arm_reg, arm_th)]+elbows+[Fn(palm_bell, pcen-.06, pcen+.06)], k=.002)
    def arm_w(v):
        W = rig.weights(S, B, v)[0]
        for c, r_, bn in ebr:
            m = length(v-c) < r_+.004; W[m] = onehot(S, m.sum(), bn)
        m = length(v-pcen) < .055; W[m] = onehot(S, m.sum(), 'hand_L'); return W
    parts.append(k.part('arm_plates', arms, (-.95, Y['crotch']-.25, -.30), (.95, Y['neck']+.06, .40), .0016, 2600, METAL, keep_out=False, weights=arm_w))
    regions['arms'] = arm_reg
    def hands_reg(p):                                                                            # the long tin hands, jointed like the arms
        out = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); out = np.minimum(out, np.where((p[:, 0]*s_ > .1) & (d < .14) & (t < 3.0), (1.96-t)*.25, 1.))
        return out
    def hand_th(p): return .0024+.0010*(np.sin(np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])*40.) > .6)
    parts.append(k.part('gauntlets', k.layer(hands_reg, hand_th), (-.95, Y['crotch']-.45, -.30), (.95, Y['chest'], .40), .0010, 2200, METAL, keep_out=False))
    regions['hands'] = hands_reg
    def leg_th(p):
        t = np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0])
        bulk = .008*gs((t-.45)/.35, 1)+.007*gs((t-1.35)/.25, 1)                                      # thigh and calf plates swell like the muscle under them
        return np.where(t < 1, lame(t, .0, .92, 5, .013, .008), lame(t, 1.04, 1.95, 4, .011, .008))+bulk
    def leg_reg(p):
        out = np.full(len(p), 1.)
        for s in (1, -1):
            t, d = k.leg_t(p, s); out = np.minimum(out, np.where((p[:, 0]*s > -.005) & (d < .16), np.maximum(-.02-t, t-1.95)*.25, 1.))
        return out
    knees = []; kbr = []
    for s in (1, -1):
        sd = 'L' if s > 0 else 'R'; c = k.bone('calf_'+sd); n_ = nrm(V(s*.45, 0, 1.)); zf_ = c+n_*(float(-f(c[None])[0])+.012)
        knees.append(k.cyl(zf_-n_*.012, zf_+n_*.020, .080, .074)); knees.append(Ellipsoid(zf_+n_*.012, (.026, .026, .012), k.frame(n_)))
        kbr.append((zf_, 'calf_'+sd))
    legs = Union([k.layer(leg_reg, leg_th)]+knees, k=.002)
    def leg_w(v):
        W = rig.weights(S, B, v)[0]
        for c, bn in kbr:
            m = length(v-c) < .085; W[m] = onehot(S, m.sum(), bn)
        return W
    parts.append(k.part('leg_plates', legs, (-.36, .10, -.25), (.36, Y['waist'], .28), .0017, 2600, METAL, keep_out=False, weights=leg_w))
    regions['legs'] = leg_reg
    # ================================================================== square stone plinths for feet
    PT = .136; pl = []; plc = []
    for s in (1, -1):
        fx = s*(abs(J['ankle'][0])+abs(J['toe'][0]))/2; zh, zt = float(J['heel'][2]), float(J['toe'][2])
        c = V(fx, PT/2, (zh+zt)/2); half = V(.096, PT/2, (zt-zh)/2+.030); plc.append((c, half))
        def plinth(p, c=c, half=half):
            qq = p-c; chip = .003*np.clip(noise(p*1000., 22., 91)*2-.6, 0, 1)
            blk = RBox(V(0, 0, 0), half, .010)(qq)+chip
            vent = np.maximum.reduce([np.abs(qq[:, 0])-.040, np.abs(qq[:, 1]+.005)-.022, -(qq[:, 2]+half[2]-.010)])
            grille = np.maximum.reduce([np.abs(((qq[:, 0]/.012) % 1.)-.5)*.012-.0022, np.abs(qq[:, 1]+.005)-.022, np.abs(qq[:, 2]+half[2]-.007)-.003, np.abs(qq[:, 0])-.040])
            out = np.minimum(smax(blk, -vent, .002), grille)
            for bx in (-1, 1):
                for bz in (-1, 1):
                    out = np.minimum(out, k.cyl(c+V(bx*(half[0]-.026), half[1]-.004, bz*(half[2]-.030)), c+V(bx*(half[0]-.026), half[1]+.007, bz*(half[2]-.030)), .011, .010)(p))
                out = np.minimum(out, length(qq-V(bx*(half[0]-.032), -.012, half[2]))-.010)
            return out
        pl.append(Fn(plinth, c-half-.03, c+half+.03))
    def plinth_w(v): return {'foot_L': (v[:, 0] > 0).astype(float), 'foot_R': (v[:, 0] <= 0).astype(float)}
    parts.append(Part('plinths', Union(pl, k=0), V(-.30, -.01, -.20), V(.30, PT+.03, .36), .0020, 450, STONE, weights=plinth_w))
    regions['feet'] = k.feet(top=PT-.004)
    # ================================================================== the tabards: narrow crimson panels front and back, chest rim to the shins
    ytb, yhem = ybot+.050, Y['knee']-.235
    ys = np.linspace(yhem-.02, ytb+.02, 60); zF = np.zeros(len(ys)); zB = np.zeros(len(ys))
    for j, y in enumerate(ys):
        xs = (-.10, -.05, 0., .05, .10) if y > Y['crotch'] else (-.10, -.06, .06, .10)
        fz = max(k.front_z(x, y) for x in xs); bz = min(k.back_z(x, y) for x in xs)
        add = .030 if y > Y['hip']-.05 else .026; kn = gs((y-Y['knee'])/.07, 1)
        zF[j] = fz+add+.026*kn; zB[j] = bz-add-.010*kn
    for _ in range(6): zF[1:-1] = np.maximum(zF[1:-1], (zF[:-2]+zF[2:])/2); zB[1:-1] = np.minimum(zB[1:-1], (zB[:-2]+zB[2:])/2)
    for _ in range(4): zF[1:-1] = (zF[:-2]+zF[1:-1]+zF[2:])/3; zB[1:-1] = (zB[:-2]+zB[1:-1]+zB[2:])/3
    TW = .100
    def tabard(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; wave = .0035*np.sin(x*2*np.pi/.085+1.3)
        fray = .020*np.abs(((x/.032) % 1.)-.5)*2+.010*noise(np.c_[x*1000., y*0, z*0], 9., 55)
        hem = yhem+fray; edge = np.maximum.reduce([np.abs(x)-TW, y-ytb, hem-y])
        fr = np.maximum(np.abs(z-np.interp(y, ys, zF)-wave)-.0035, edge); bk = np.maximum(np.abs(z-np.interp(y, ys, zB)+wave)-.0035, edge)
        return np.minimum(fr, bk)
    parts.append(k.part('tabards', Fn(tabard), (-TW-.02, yhem-.04, -.40), (TW+.02, ytb+.02, .40), .0018, 1000, FABRIC, keep_out=False, weights=lambda v: k.skirt_weights(v, stiff=.5)))
    # ================================================================== the bell fist on the right arm
    fing, back, thumb = hand_frame_R(B); a = nrm(fing); wr = k.bone('hand_R'); BLn = .40
    b0 = wr+a*.030
    def bell_fist(p):
        t = (p-b0)@a; rho = length(np.cross(p-b0, a[None])); u = np.clip(t/BLn, 0, 1)
        rr = .078+.030*u+.072*u**3.2; th = .011+.013*ss(.74, .95, u)
        outer = smax((rho-rr-.004*ss(.012, .006, np.abs(u-.30))-.004*ss(.012, .006, np.abs(u-.84)))/1.25, t-BLn, .006)
        cap = Ellipsoid(b0+a*.035, (.078, .078, .055), k.frame(a))(p)
        outer = np.minimum(np.maximum(outer, .035-t), np.maximum(cap, t-.04))
        inner = np.maximum(rho-(rr-th), .070-t)
        body_ = smax(outer, -inner, .004)
        clap = np.minimum(Capsule(b0+a*.07, b0+a*.33, .010, .010)(p), length(p-(b0+a*.345))-.033)
        canon = k.cyl(wr-a*.010, b0+a*.012, .046, .050)(p); sock = k.ring(wr-a*.008, a, .052, .016)(p)
        return np.minimum.reduce([body_, clap, canon, sock])
    parts.append(Part('bell_fist', Fn(bell_fist), np.minimum(wr, b0+a*BLn)-.24, np.maximum(wr, b0+a*BLn)+.24, .0020, 800, METAL, rigid='hand_R'))
    regions['bell_hand'] = lambda p: np.where(p[:, 0] < -.1, (1.99-k.arm_t(p, -1)[0])*.25, 1.)
    # ================================================================== spares: folded arms on hooks at the waist rings, a brass hand bell on the hip
    sp = []; yh = ring_y[3]
    for s in (1, -1):
        hx_ = s*.226; hz_ = -.045; hook = V(hx_, yh-.012, hz_); top = V(hx_+s*.012, yh-.055, hz_)
        el = top+V(s*.010, -.215, -.010); tip = el+V(s*.004, .150, .040)
        sp += [k.ring(hook, V(0, 0, 1), .018, .0045), Ellipsoid(top, (.028, .028, .028)), Capsule(top, el, .026, .022), Ellipsoid(el, (.026, .026, .026)), Capsule(el, tip, .021, .018)]
        for c, r_, a_ in ((top+(el-top)*.35, .0285, nrm(el-top)), (top+(el-top)*.70, .0262, nrm(el-top)), (el+(tip-el)*.5, .0232, nrm(tip-el))):   # plate bands
            sp.append(k.cyl(c-a_*.022, c+a_*.022, r_, r_))
        if s > 0: sp.append(k.cyl(tip+V(-.050, .02, 0), tip+V(.050, .02, 0), .024, .024))          # the bell-hammer arm: a mallet head
        else: sp.append(RBox(tip+V(0, .065, .004), V(.040, .060, .0028), .002, k.frame(V(0, 0, 1), up=V(0, 1, 0))))   # the mason's trowel arm
    hb_c = V(.224, Y['crotch']-.10, .072); sp += [k.cyl(hb_c+V(0, .075, 0), hb_c+V(0, .015, 0), .011, .013), Capsule(hb_c+V(0, .075, 0), V(.215, yh-.012, .060), .003, .003)]
    def hand_bell(p):
        t = hb_c[1]+.015-p[:, 1]; rho = np.hypot(p[:, 0]-hb_c[0], p[:, 2]-hb_c[2]); u = np.clip(t/.095, 0, 1); rr = .020+.012*u+.018*u**3
        return smax(np.maximum((rho-rr)/1.2, np.maximum(-t, t-.095)), -np.maximum(rho-(rr-.004), .02-t), .002)
    sp.append(Fn(hand_bell, hb_c-.08, hb_c+.10))
    parts.append(Part('spares', Union(sp, k=.003), V(-.32, Y['crotch']-.30, -.14), V(.32, yh+.03, .16), .0016, 700, METAL, rigid='pelvis'))
    info = dict(k=k, faceless=True, hc0=hc0, hr=hr, hcn=hcn, HR=HR, RING=RING, zfr=zfr, prof=prof, win=(wv0, wv1, ww), ybot=ybot, ytop=ytop, yl=yl, ring_y=ring_y,
                neck_y=neck_y, BT=BT, BL=BL, ytb=ytb, yhem=yhem, TW=TW, b0=b0, a=a, pcen=pcen, plc=plc, hb_c=hb_c)
    return parts, regions, info


def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']; G = np.array([lin(c) for c in GLASS])
    def hsh(i): return ((i*2654435761) % 1000003)/1000003.
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1 = noise(mm, 2.2, 1); g2 = noise(mm, 14., 2)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1 = g1[m]; k2 = g2[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'head':
                qh = k.head_mm(p); X, Yh, Z = np.abs(qh[:, 0]), qh[:, 1], qh[:, 2]
                polish = np.clip(gs(np.hypot((X-48)/26, (Yh+38)/30), 1)*ss(30, 60, Z)+gs(np.hypot(X/40, (Yh-62)/22), 1)*ss(40, 70, Z), 0, 1)
                seam = gs(qh[:, 0]/1.4, 1)*ss(20, 40, Z)
                e = (qh-info['hc0'])/info['hr']; lat = np.arcsin(np.clip(e[:, 1]/np.maximum(length(e), 1e-6), -1, 1)); lon = np.arctan2(e[:, 0], e[:, 2])
                band = ss(.090, .075, np.abs(lat-.30)); crown = ss(.75, .85, lat)                     # bronze brow band and crown cap over the tin
                verd = np.clip(fbm(q, 6., 4)*1.4-.35, 0, 1)*(1-polish)
                c = C_['tin']*(.70+.10*k1[:, None]+.34*polish[:, None]); c = c*(1-.45*seam[:, None])
                bz_ = np.maximum(band, crown); bc = C_['bronze']*(1.1+.25*k1[:, None]); bc = bc*(1-verd[:, None]*.7)+C_['verd']*verd[:, None]*.7
                c = c*(1-bz_[:, None])+bc*bz_[:, None]
                ln = np.maximum(gs((lat-.05)/.010, 1), gs((np.abs(lon)-1.75)/.010, 1)*ss(.85, .6, lat)); c = c*(1-.55*ln[:, None])
                grime = ss(.4, .9, fbm(q, 3., 8))*.25*(1-polish); c = c*(1-grime[:, None])
                C[m] = c; H[m] = -.15e-3*ln; R[m] = np.where(bz_ > .5, .40+.2*verd, .42-.28*polish)
            elif nm == 'halo':
                qq = (p-info['hcn'])@info['HR']; face = np.abs(Nm@info['HR'][:, 2]) > .6; rub = (k2 > .35) | ~face
                c = np.where(rub[:, None], C_['bronze']*(1+.25*k1[:, None]), C_['gilt']*(1+.15*k1[:, None]))
                C[m] = c; H[m] = 0; R[m] = np.where(rub, .45, .28)
            elif nm == 'bell':
                a_, b_, c_, s_ = info['prof'](y); e = np.hypot(x/a_, (z-c_)/b_)
                th = np.arctan2(x, z-c_); band = np.abs(y-(info['ytop']-.055)) < .016
                glyph = band & (np.sin(th*60)*np.sin((y-(info['ytop']-.055))*2*np.pi/.022+np.floor(th*9.55)) > .2)
                cell = np.floor(th*6/np.pi)+np.floor((y-info['ybot'])/.11)*17; ena = (np.abs(np.sin(th*6))*np.abs(np.sin((y-info['ybot'])*np.pi/.11)) > .22) & ~band & (y < info['ytop']-.02)
                worn = (k2 > .15) | (gs(np.hypot(x/.10, (y-1.55)/.10), 1)*(z > 0) > .45)                   # the belly where people touched it for luck
                c = C_['bronze']*(1+.22*k1[:, None]); c = np.where((ena & ~worn)[:, None], C_['enamel']*(.85+.2*k1[:, None]), c)
                goldline = (np.abs(np.sin(th*6)) * np.abs(np.sin((y-info['ybot'])*np.pi/.11)) > .17) & (np.abs(np.sin(th*6))*np.abs(np.sin((y-info['ybot'])*np.pi/.11)) < .22)
                c = np.where((goldline & ~worn)[:, None], C_['gold'], c); c = np.where(glyph[:, None], C_['bronze']*.55, c)
                hollow = (Nm[:, 1] < -.5) | band | (np.abs(x) < .09) & (np.abs(y-np.mean(info['win'][:2])) < .2) & (z < info['zfr'](y)-.004)
                verd = hollow & (k1 > -.1); c = np.where(verd[:, None], C_['verd']*(.9+.2*k2[:, None]), c)
                C[m] = c; H[m] = 0; R[m] = np.where(ena & ~worn, .35, np.where(verd, .8, .4))
            elif nm == 'window':
                wv0, wv1, ww = info['win']; u = x/ww; v = (y-wv0)/(wv1-wv0)
                cu = np.floor(u*2.5+v*3); cv = np.floor(v*7-u*1.5); idx = (hsh((cu*31+cv*17).astype(np.int64)+999)*len(G)).astype(int) % len(G)
                fu = u*2.5+v*3-cu; fv = v*7-u*1.5-cv; lead = (np.minimum(fu, 1-fu) < .07) | (np.minimum(fv, 1-fv) < .07) | (np.abs(x) < .006)
                strand = np.abs(x-.012*np.sin(v*9.0)) < .006
                c = G[idx]*1.5; c = np.where(strand[:, None], V(1., .78, .35), c); c = np.where(lead[:, None], C_['lead'], c)
                C[m] = c; H[m] = 0; R[m] = .3
            elif nm == 'bellows':
                v = info['BT']-y; board = Nm[:, 2] < -.6; nozzle = v > info['BL']-.01
                c = np.where(board[:, None], C_['wood']*(1+.2*k1[:, None]), C_['leather']*(.8+.3*np.abs(np.sin(z*2*np.pi/.014))[:, None]))
                c = np.where(nozzle[:, None], C_['brass']*(1+.2*k1[:, None]), c)
                C[m] = c; H[m] = 0; R[m] = np.where(nozzle, .3, .7)
            elif nm == 'rings':
                C[m] = C_['tin']*(.72+.12*k1[:, None]+.12*np.clip(Nm[:, 1], 0, 1)[:, None]); H[m] = 0; R[m] = .35
            elif nm == 'tabards':
                c, h, r = paint_material(FABRIC, C_['crimson'], p, Nm, seed=4); ax_ = np.abs(x); TW = info['TW']
                border = (np.abs(ax_-(TW-.022)) < .005) | (np.abs(y-(info['ytb']-.040)) < .005) & (ax_ < TW-.022) | (np.abs(y-(info['yhem']+.070)) < .005) & (ax_ < TW-.022)
                yc = (y-info['yhem'])/.10; dia = (np.abs(ax_*1.6+np.abs((yc % 1.)-.5)*.10-.04) < .006) & (y > info['yhem']+.09) & (y < info['ytb']-.06)
                thread = (border | dia) & (k2 > -.3); fray = y < info['yhem']+.035
                wax = (noise(q, 7., 66) > .78) & (z > 0)
                c = np.where(thread[:, None], C_['gold']*(1+.3*k1[:, None]), c); c = np.where(fray[:, None], c*.75, c); c = np.where(wax[:, None], C_['wax'], c)
                C[m] = c; H[m] = h+.10e-3*thread; R[m] = np.where(thread, .45, np.where(wax, .35, r))
            elif nm == 'undersuit':
                c, h, r = paint_material(METAL, C_['iron']*1.6, p, Nm, wear=.5, seed=13); band = np.sin(y*2*np.pi/.045) > .7
                C[m] = c*(1-.25*band[:, None]); H[m] = h+.1e-3*band; R[m] = np.clip(r, .45, .7)
            elif nm == 'gauntlets':
                c, h, r = paint_material(METAL, C_['tin'], p, Nm, wear=.4, seed=12); C[m] = c*(.85+.15*k1[:, None]); H[m] = h; R[m] = np.clip(r, .3, .6)
            elif nm in ('arm_plates', 'leg_plates'):
                if nm == 'arm_plates':
                    t = np.where(x > 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); idx = np.floor(np.where(t < 1, t/.92*4, 10+(t-1.04)/.96*5)); fr = np.where(t < 1, t/.92*4, (t-1.04)/.96*5) % 1.
                    palm = length(p-info['pcen']) < .055
                else:
                    t = np.where(x > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); idx = np.floor(np.where(t < 1, t/.92*5, 10+(t-1.04)/.91*4)); fr = np.where(t < 1, t/.92*5, (t-1.04)/.91*4) % 1.
                    palm = np.zeros(len(p), bool)
                bronze = (idx % 2 == 1) | palm; ang = np.arctan2(x-np.sign(x)*.1, z)
                rivet = (fr > .10) & (fr < .22) & (np.abs(np.sin(ang*4)) < .12)
                c = np.where(bronze[:, None], C_['bronze']*(1+.2*k1[:, None]), C_['tin']*(.78+.12*k1[:, None])); c = np.where(rivet[:, None], c*1.35, c)
                C[m] = c; H[m] = .12e-3*rivet; R[m] = np.where(bronze, .42, .36)
            elif nm == 'plinths':
                top = Nm[:, 1] > .6; bolt = np.zeros(len(p), bool); vent = np.zeros(len(p), bool)
                for c0, half in info['plc']:
                    qq = p-c0; bolt |= ((np.abs(np.abs(qq[:, 0])-(half[0]-.026)) < .012) & (np.abs(np.abs(qq[:, 2])-(half[2]-.030)) < .012) & (qq[:, 1] > half[1]-.006))
                    bolt |= (length(np.c_[np.abs(qq[:, 0])-(half[0]-.032), qq[:, 1]+.012, qq[:, 2]-half[2]]) < .012)
                    vent |= (np.abs(qq[:, 0]) < .042) & (np.abs(qq[:, 1]+.005) < .024) & (qq[:, 2] < -half[2]+.012)
                c, h, r = paint_material(STONE, C_['stone']*.62, p, Nm, seed=8); c = c*(1-.15*ss(.02, .0, y)[:, None])
                c = np.where(bolt[:, None], C_['iron']*(1+.4*k2[:, None]), c); c = np.where(vent[:, None], C_['brass'], c)
                C[m] = c; H[m] = np.where(bolt | vent, 0, h); R[m] = np.where(vent, .3, np.where(bolt, .6, r))
            elif nm == 'bell_fist':
                t = (p-info['b0'])@info['a']; inside = (t > .07) & (length(np.cross(p-info['b0'], info['a'][None])) < .078+.030*np.clip(t/.4, 0, 1)+.072*np.clip(t/.4, 0, 1)**3.2-.009)
                sock = t < .02; clap = (t > .06) & (length(np.cross(p-info['b0'], info['a'][None])) < .036) & (t < .38)
                c = C_['bronze']*(1+.25*k1[:, None]); c = np.where(((k2 > .2) | inside)[:, None], C_['verd']*(.8+.2*k1[:, None]), c)
                c = np.where(sock[:, None], C_['tin']*.85, c); c = np.where(clap[:, None], C_['iron'], c)
                C[m] = c; H[m] = 0; R[m] = np.where(sock, .35, .45)
            elif nm == 'spares':
                hb = length(p-info['hb_c']) < .11; ang = np.floor(y/.07)
                c = np.where((ang % 2 == 0)[:, None], C_['tin']*(.78+.1*k1[:, None]), C_['bronze']*(1+.2*k1[:, None])); c = np.where(hb[:, None], C_['brass']*(1+.2*k1[:, None]), c)
                C[m] = c; H[m] = 0; R[m] = .4
            else:
                C[m] = C_['tin']; H[m] = 0; R[m] = .4
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
