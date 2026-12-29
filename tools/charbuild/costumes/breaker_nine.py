"""Breaker Nine (Dev Raman), costume A "Live line": a full-brim signal-yellow hard hat with a flipped-up visor and a
headlamp clip; a black insulated jacket with a high collar, yellow yoke and lower sleeves and silver reflective tape;
matching bib trousers with knee pads; orange rubber lineman's gauntlets to mid-forearm under leather protectors; a
climbing belt with D-rings and hip pouches, and a harness holding a mast stub on his back that carries a galvanised
steel crossarm behind the neck, a string of four glazed insulator discs hanging from each end; lace-up boots with
climbing gaffs strapped inside; and the field scrap held in a ring around him (manhole cover, rail spikes, hex bolts,
a girder stub), kept 45 cm clear of his body axis. Sheet: docs/art/fighters/breaker_nine.md. Body metres, +x is his LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, RUBBER, STONE, _seg_dist
from sdf import V, nrm, ss, gs, smin, smax, length, Fn, Union, Capsule, Ellipsoid, RBox, frame_from
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.88; hs = k.hd.s/1000.
    hy = lambda p: k.head_mm(p)[:, 1]; hz = lambda p: k.head_mm(p)[:, 2]
    side_t = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
    side_d = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[1], k.arm_t(p, -1)[1])
    t_slv = 1.60                                                                             # sleeves end inside the gauntlet cuffs
    # ---------------------------------------------------------------- insulated jacket, high collar
    top_line = lambda p: -118.-16.*ss(-30., 40., hz(p))
    tor = k.torso(bottom=y['pelvis']-.05, neck_mm=-100., armhole=1.0)
    def slv(p):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .03) & (d < .17), np.maximum(-.2-t, t-t_slv)*.25, 1.))
        return o
    def jreg(p): return np.maximum(np.minimum(tor(p), slv(p)), (hy(p)-top_line(p))*hs)
    def jth(p):
        ta = side_t(p); arm = (side_d(p) < .16) & (ta > .12)
        qn = noise(p*1000., 70., 4)
        sl = .0105+.0030*np.sin(np.clip(ta, 0, 2)*np.pi*3.4+qn*1.5)**2*ss(.15, .45, ta)+.0030*ss(.80, 1.0, ta)*ss(1.20, 1.0, ta)   # insulated sleeves: bunched at the elbow
        quilt = .0016*gs(np.sin(p[:, 1]*2*np.pi/.085), .5)
        body = .0120-quilt+.0045*ss(y['pelvis']+.07, y['pelvis']+.03, p[:, 1])+.0012*qn                # quilted, stands over the bib at the hem
        return np.where(arm, sl, body)+.0060*ss(-152., -124., hy(p))
    js = Fn(lambda p: np.maximum(f(p)-jth(p), jreg(p)))                                       # the plain jacket (straps and belt sit on it)
    pkt = [(s_*.088*sc, y['chest']+.035) for s_ in (1, -1)]                                  # chest pocket flaps
    def jacket_f(p):
        fb = f(p); th = jth(p); rg = jreg(p); u = np.maximum(fb-th, rg)
        flap = np.maximum.reduce([fb-th-.0028, rg, np.abs(p[:, 0])-.017*sc, .03-p[:, 2], p[:, 1]-(y['neck']+.02)])   # zip storm flap
        u = np.minimum(u, flap)
        for (xc, yc) in pkt:
            u = np.minimum(u, np.maximum.reduce([fb-th-.0034, rg, np.abs(p[:, 0]-xc)-.046*sc, np.abs(p[:, 1]-yc)-.020*sc, .03-p[:, 2]]))
        return u
    jacket = Fn(jacket_f)
    # ---------------------------------------------------------------- bib trousers with knee pads
    boot_top = y['ankle']+.175*sc
    knees = [k.bone('calf_'+sd)+V(0, .01, .055) for sd in 'LR']
    def tth(p):
        pad = np.maximum(*[np.exp(-(((p-c)/V(.055, .065, .045))**2).sum(1)) for c in knees])
        ax_t = np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); qn = noise(p*1000., 80., 6)
        sd_ = np.sign(p[:, 0]+1e-9); kb = np.where(p[:, 0] > 0, 0, 1); ax0 = np.where((ax_t < 1)[:, None], 0, 0)
        inner = ss(.0, -.05, (p[:, 0]-sd_*np.abs(k.bone('calf_L')[0]))*sd_)
        return .0095+.0045*pad+(.0060*ss(.3, 1.0, ax_t)+.0080*ss(1.0, 1.8, ax_t))*(1-.7*inner)+.0028*np.sin(ax_t*9+qn*2.5)*ss(.3, .9, ax_t)
    leg_reg = k.legs(top=y['waist']+.04, bottom=boot_top-.015)
    trousers = k.layer(leg_reg, tth)
    # ---------------------------------------------------------------- lace-up boots (gaffs are in the hardware)
    def boot_f(p):
        yy = p[:, 1]; fb = f(p)
        shell = np.maximum(fb-.0082-.0028*ss(boot_top-.05, boot_top, yy), np.maximum(yy-boot_top, np.abs(p[:, 0])-.30))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(yy, .032), p[:, 2]])-.0090, yy-.030); sole = np.maximum(sole, -yy)
        return smin(shell, sole, .004)
    boots = Fn(boot_f)
    # ---------------------------------------------------------------- rubber gauntlets with flared cuffs, leather protectors over the hands
    def g_reg(p):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .25) & (d < np.where(t > 1.98, .26, .15)), (1.40-t)*.25, 1.))
        return o
    def g_f(p):
        ta = side_t(p); fb = f(p)
        inner = -.0015+.0140*ss(1.71, 1.60, ta)+.0092*ss(1.58, 1.40, ta)                      # tight on the hand, flaring over the sleeve
        th = .0030+.0014*ss(1.86, 1.92, ta)
        return np.maximum(np.maximum(inner-fb, fb-(inner+th)), g_reg(p))
    gaunt = Fn(g_f)
    # ---------------------------------------------------------------- climbing belt, D-rings, hip pouches, harness
    under = Fn(lambda p: np.minimum(js(p), f(p)-.0045))
    yb = y['pelvis']+.005; bh = .030*sc
    belt = Fn(lambda p: np.maximum.reduce([np.abs(js(p)-.0040)-.0035, np.abs(p[:, 1]-yb)-bh, np.abs(p[:, 0])-.40]))
    def gradn(fld, c):
        e = 4e-4; return nrm(np.array([fld(c[None]+e*np.eye(3)[j])[0]-fld(c[None]-e*np.eye(3)[j])[0] for j in range(3)]))
    pouches = []; pinfo = []; drings = []
    for s_ in (1, -1):
        c0 = k.on(V(s_*.168*sc, yb-.075*sc, .040)[None], .026, field=under)[0]; n_ = gradn(under, c0); R_ = frame_from(n_, V(0, 1, 0))
        pouches += [RBox(c0, (.042*sc, .058*sc, .022), .008, R_), RBox(c0+n_*.004+R_[:, 1]*.046*sc, (.045*sc, .020*sc, .025), .006, R_),
                    RBox(c0+R_[:, 1]*.066*sc-n_*.012, (.010, .030, .006), .003, R_)]             # bag, flap, belt loop
        pinfo.append((c0, R_))
        d0 = k.on(V(s_*.20*sc, yb, -.010)[None], .0075, field=belt)[0]; nd = gradn(js, d0)
        drings.append((d0+nd*.004, nd))
    # harness: two shoulder straps from the mast plate over the shoulders to the belt, and a chest strap
    hpts = []
    for s_ in (1, -1):
        pts = [(s_*.050, y['chest']+.02, k.back_z(s_*.05, y['chest']+.02)-.01), (s_*.090, y['shoulder']-.035, k.back_z(s_*.09, y['shoulder']-.035)-.01),
               (s_*.112, y['shoulder']+.030, -.012), (s_*.118, y['shoulder']-.030, k.front_z(s_*.118, y['shoulder']-.03)+.01),
               (s_*.108, y['chest']-.02, k.front_z(s_*.108, y['chest']-.02)+.01), (s_*.098, yb+bh+.010, k.front_z(s_*.098, yb+bh+.01)+.01)]
        hpts.append(k.path([V(*q) for q in pts], 50, .003, field=js))
    cst = k.path([V(-.11*sc, y['chest']-.035, k.front_z(-.11*sc, y['chest']-.035)+.01), V(0, y['chest']-.035, k.front_z(0, y['chest']-.035)+.01),
                  V(.11*sc, y['chest']-.035, k.front_z(.11*sc, y['chest']-.035)+.01)], 20, .003, field=js)
    straps = [k.strap(P, .021*sc, .0005, .0058, under=js) for P in hpts]+[k.strap(cst, .014*sc, .0005, .0050, under=js)]
    leather = Union([belt]+pouches+straps, k=.002)
    def lea_w(v):
        W, _ = rig.weights(S, B, v); hip = (v[:, 1] < yb+bh+.01) & (v[:, 1] > y['crotch']-.04)
        W[hip] = 0.; W[hip, S['pelvis']] = 1.; return W
    # ---------------------------------------------------------------- hardware: D-rings, buckles, climbing gaffs
    hwl = [k.ring(c, V(0, 0, 1.), .026*sc, .0045) for c, nd in drings]
    bkc = k.on(V(0, yb, k.front_z(0, yb))[None], .0085, field=belt)[0]
    bk_o, bk_i = RBox(bkc, (.034*sc, .032*sc, .0035), .002), RBox(bkc, (.022*sc, .020*sc, .008), .001)
    hwl += [Fn(lambda p: np.maximum(bk_o(p), -bk_i(p)))]
    csc = cst[len(cst)//2]; hwl += [RBox(csc+V(0, 0, .004), (.020, .014, .003), .0015)]
    gaffs = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        kn, an = k.bone('calf_'+sd), k.bone('foot_'+sd); ax = nrm(kn-an)
        inner = V(-s_, 0, 0); top_ = an+ax*(boot_top-.03-an[1])/ax[1]; bot = V(an[0], .050, an[2]+.010)
        top_ = top_+inner*.052*sc; bot = bot+inner*.044*sc
        d_ = nrm(top_-bot)
        gaffs += [RBox((top_+bot)/2, (.011, float(length((top_-bot)[None])[0])/2, .0035), .0015, frame_from(inner, d_)),
                  Capsule(bot+V(0, .006, 0), bot+V(0, -.030, .028), .0060, .0012)]                  # shank and the spike below the instep
    hw = Union(hwl+gaffs, k=.0015)
    def hw_w(v):
        W, _ = rig.weights(S, B, v); hip = v[:, 1] > y['crotch']-.05
        W[hip] = 0.; W[hip, S['pelvis']] = 1.; return W
    # ---------------------------------------------------------------- full-brim hard hat (head millimetres), visor flipped up, headlamp clip
    Fc = B['face']; base = Fc.base if hasattr(Fc, 'base') else Fc.field
    hc = V(0., 40., -18.); Eo = Ellipsoid(hc, (101., 97., 127.)); Ei = Ellipsoid(hc, (96.5, 92.5, 122.5))
    Ev0, Ev1 = Ellipsoid(hc, (108., 104., 134.)), Ellipsoid(hc, (113., 109., 139.))
    y_rim = lambda q: 42.-10.*ss(40., -100., q[:, 2])
    def arc(xx, a0, a1, n=24):
        a = np.linspace(a0, a1, n); fct = np.sqrt(max(1-(xx/101.)**2, .05))
        return np.stack([np.full(n, xx), hc[1]+97.*fct*np.sin(a), hc[2]+127.*fct*np.cos(a)], 1)
    ridge, ribs = arc(0., .12*np.pi, .88*np.pi), [arc(42., .16*np.pi, .84*np.pi), arc(-42., .16*np.pi, .84*np.pi)]
    lamp_u = nrm(V(.40, .42, .81)); lamp_p = hc+V(101., 97., 127.)*lamp_u; lamp_n = nrm(lamp_u/V(101., 97., 127.)); lamp_R = frame_from(lamp_n, V(0, 1, 0))
    clip0 = RBox(V(0, 0, 0), (13., 10., 5.), 2.)
    pivots = [V(s_*110., 52., 20.) for s_ in (1, -1)]
    def hat_mm(q):
        yr = y_rim(q); ei = Ei(q)
        dome = smax(Eo(q), (yr-2.)-q[:, 1], 2.)                                           # solid: no inner shell to fold
        d_, _ = _seg_dist(q, ridge); dome = smin(dome, d_-6.0, 3.)
        for rb in ribs: d_, _ = _seg_dist(q, rb); dome = smin(dome, d_-3.6, 2.)
        ex = q[:, 0]/139.; ez = (q[:, 2]+18.)/179.; e = (np.sqrt(ex**2+ez**2)-1.)*139.
        yb_ = yr-3.+14.*np.clip(ex, -1, 1)**2
        brim = np.maximum(np.abs(q[:, 1]-yb_)-3.2, e)
        lip = np.hypot(q[:, 1]-yb_, e+3.4)-4.2                                # rolled outer edge
        hat = smin(dome, np.minimum(brim, lip), 4.)
        # visor flipped up over the dome front, its arms running back to two side pivots
        th_ = np.arctan2(q[:, 1]-52., q[:, 2]-20.); ax_ = np.abs(q[:, 0]); w = ss(64., 78., ax_)
        a0 = .38+.32*w; a1 = 1.19-.30*w
        vis = smax(smax(np.maximum(Ev1(q), -Ev0(q)), np.maximum((a0-th_)*95., (th_-a1)*95.), 2.), ax_-113., 2.)
        piv = np.minimum(*[np.maximum(np.hypot(q[:, 1]-c[1], q[:, 2]-c[2])-9., np.abs(q[:, 0]-c[0])-5.) for c in pivots])
        ql = (q-lamp_p)@lamp_R; lamp = np.minimum(clip0(ql), np.maximum(np.hypot(ql[:, 0], ql[:, 1])-8., np.abs(ql[:, 2]-8.)-6.))
        return np.minimum.reduce([hat, vis, piv, lamp])
    hat = Fn(lambda p: hat_mm(k.head_mm(p))*hs)
    # ---------------------------------------------------------------- mast stub and crossarm behind the neck, braces, bolts (rigid to the upper spine)
    y_bar = y['neck']+.035*sc; z_bar = k.back_z(0, y_bar)-.058
    bar = RBox(V(0, y_bar, z_bar), (.35*sc, .030, .030), .006)
    y_m0 = y['chest']-.14*sc; ys_ = np.linspace(y_m0, y_bar, 9); zb_ = np.array([k.back_z(0, yy_) for yy_ in ys_])
    z_m0 = k.back_z(0, y_m0)-.042; z_m1 = z_bar
    lin_z = np.interp(ys_, [y_m0, y_bar], [z_m0, z_m1]); push = max(0., float(np.max(lin_z-(zb_-.042))))
    z_m0 -= push
    m0, m1 = V(0, y_m0, z_m0), V(0, y_bar+.05*sc, z_m1-.002); md = nrm(m1-m0); Lm = float(length((m1-m0)[None])[0])
    mast = RBox((m0+m1)/2, (.025, Lm/2, .025), .004, frame_from(V(0, 0, 1.), md))
    brk = RBox(V(0, y_bar, z_bar), (.060*sc, .066, .036), .004)
    braces = []
    for s_ in (1, -1):
        a_ = V(s_*.21*sc, y_bar-.028, z_bar); b_ = m0+md*(.35*Lm); d_ = nrm(b_-a_)
        braces.append(RBox((a_+b_)/2, (.004, float(length((b_-a_)[None])[0])/2, .017), .0015, frame_from(V(0, 0, 1.), d_)))
    bolts = [k.cyl(V(xx*sc, y_bar, z_bar-.028), V(xx*sc, y_bar, z_bar-.040), .011, .010) for xx in (-.30, -.10, .10, .30)]
    cross = Union([bar, mast, brk]+braces+bolts, k=.003)
    # ---------------------------------------------------------------- insulator strings: four glazed bell discs each, a steel ring at the end
    arm_back = min(S.P('upperarm_L')[2], S.P('upperarm_R')[2])-.068
    z_s = min(z_bar-.012, arm_back-.072); xs_ = .32*sc
    ins = []; disc_c = []
    for s_ in (1, -1):
        x_ = s_*xs_; top = y_bar-.030
        ins.append(RBox(V(x_, top-.017, (z_bar+z_s)/2), (.009, .019, abs(z_bar-z_s)/2+.010), .003))       # clevis from the bar
        yc = top-.036-.016
        for i in range(4):
            c = V(x_, yc); c = V(x_, yc, z_s)
            e1, e2 = Ellipsoid(c, (.062, .016, .062)), Ellipsoid(c-V(0, .012, 0), (.050, .013, .050))
            ins += [Fn(lambda p, e1=e1, e2=e2: np.maximum(e1(p), -e2(p)), c-.07, c+.07), k.cyl(c+V(0, .008, 0), c+V(0, .024, 0), .017, .015),
                    k.cyl(c-V(0, .010, 0), c-V(0, .040, 0), .0065)]
            disc_c.append(c); yc -= .064
        ring_c = V(x_, yc+.064-.040-.026, z_s); ins.append(k.ring(ring_c, V(0, 0, 1.), .026, .0055))
    insul = Union(ins, k=.002)
    # ---------------------------------------------------------------- field scrap, held in a ring at least 45 cm from his axis (rigid to the root)
    rng = np.random.default_rng(9)
    def ring_pt(r, a_deg, yy): a = np.radians(a_deg); return V(r*np.sin(a)*sc, yy*sc, r*np.cos(a)*sc)
    def tumble(): return frame_from(nrm(rng.normal(size=3)), nrm(rng.normal(size=3)))
    mh_c = V(0, k.H+.30*sc, -.64*sc); mh_ax = nrm(V(0, 1., .35))
    manhole = Union([k.cyl(mh_c-mh_ax*.013, mh_c+mh_ax*.013, .170*sc, .170*sc), k.ring(mh_c+mh_ax*.012, mh_ax, .156*sc, .0065)], k=.003)
    scrap = []; sinfo = []
    gc_ = ring_pt(.74, 215., 1.22); gax = nrm(V(-.819, .35, .574)); gw = nrm(np.cross(gax, V(0, 1, 0))); gd = nrm(np.cross(gw, gax))
    gR = np.stack([gax, gd, gw], 1)                                                           # columns: length, depth (web), flange width
    scrap += [RBox(gc_, (.20*sc, .075*sc, .0045), .0015, gR), RBox(gc_+gd*.069*sc, (.20*sc, .006, .050*sc), .0015, gR),
              RBox(gc_-gd*.069*sc, (.20*sc, .006, .050*sc), .0015, gR)]
    sinfo.append(('girder', gc_, .23))
    head0 = RBox(V(.010, .084, 0), (.021, .006, .012), .002)
    for (r, a, yy) in ((.66, 40., 1.42), (.70, 145., .95), (.62, 320., 1.25)):                       # rail spikes
        c = ring_pt(r, a, yy); R_ = tumble()
        def spike(p, c=c, R_=R_):
            q = (p-c)@R_; w = .008*np.clip((q[:, 1]+.080)/.030, .15, 1.)
            shank = np.maximum.reduce([np.abs(q[:, 0])-w, np.abs(q[:, 2])-.008, np.abs(q[:, 1])-.080])
            return np.minimum(shank, head0(q))
        scrap.append(Fn(spike, c-.12, c+.12)); sinfo.append(('spike', c, .12))
    nh = [V(np.cos(a), np.sin(a), 0) for a in (0., np.pi/3, 2*np.pi/3)]
    def hexp(q, af, hh): return np.maximum(np.max(np.stack([np.abs(q@n) for n in nh], 1), 1)-af, np.abs(q[:, 2])-hh)
    for (r, a, yy) in ((.62, 95., 1.70), (.64, 265., 1.62), (.70, 10., 1.05), (.66, 180., 1.48), (.68, 60., .70)):    # hex bolts with nuts
        c = ring_pt(r, a, yy); R_ = tumble()
        def bolt(p, c=c, R_=R_):
            q = (p-c)@R_
            head = hexp(q, .018, .007); shank = np.maximum(np.hypot(q[:, 0], q[:, 1])-.012, np.abs(q[:, 2]+.055)-.050)
            return np.minimum.reduce([head, shank, hexp(q+V(0, 0, .072), .019, .008)])
        scrap.append(Fn(bolt, c-.12, c+.12)); sinfo.append(('bolt', c, .12))
    scrapf = Union(scrap, k=.001)
    sc_pts = np.array([s_[1] for s_ in sinfo]); sc_lo = sc_pts.min(0)-.25; sc_hi = sc_pts.max(0)+.25
    # ---------------------------------------------------------------- parts (11)
    keep_out = lambda p: f(p) > -.002
    hat_lo, hat_hi = k.from_head_mm(V(-150, -30, -210)), k.from_head_mm(V(150, 160, 180))
    parts = [
        Part('jacket', jacket, (-.68, y['pelvis']-.08, -.26), (.68, k.from_head_mm(V(0, -100, 0))[1], .26), .0020, 3800, FABRIC, keep=keep_out),
        Part('trousers', trousers, (-.34, boot_top-.05, -.24), (.34, y['waist']+.06, .24), .0024, 1700, FABRIC, keep=None),
        Part('gauntlets', gaunt, (-.85, .70, -.25), (.85, 1.30, .35), .0011, 1250, RUBBER, keep=None),
        Part('boots', boots, (-.26, -.005, -.15), (.26, boot_top+.02, .34), .0019, 1100, LEATHER, keep=None),
        Part('leather', leather, (-.30, yb-.17, -.22), (.30, y['shoulder']+.07, .22), .0013, 1150, LEATHER, keep=None, weights=lea_w),
        Part('hardware', hw, (-.30, -.01, -.22), (.30, yb+.06, .26), .0010, 650, METAL, keep=None, weights=hw_w),
        Part('hardhat', hat, hat_lo, hat_hi, .0012, 2300, RUBBER, rigid='head', keep=None),
        Part('crossarm', cross, V(-.40, y_m0-.05, z_bar-.10), V(.40, y_bar+.12, z_bar+.06), .0016, 650, METAL, rigid='spine3', keep=None),
        Part('insulators', insul, V(-.42, y_bar-.42, z_s-.09), V(.42, y_bar, z_bar+.05), .0013, 950, STONE, rigid='spine3', keep=None),
    ]
    regions = dict(jacket=jreg, gauntlets=g_reg, legs=k.legs(top=y['waist'], bottom=boot_top-.015), boots=k.feet(top=boot_top))
    info = dict(k=k, sc=sc, yb=yb, bh=bh, pkt=pkt, boot_top=boot_top, knees=knees, pinfo=pinfo, hpts=hpts, cst=cst, drings=drings, bkc=bkc,
                hc=hc, y_rim=y_rim, pivots=pivots, lamp=(lamp_p, lamp_R), y_bar=y_bar, z_bar=z_bar, disc_c=disc_c, z_s=z_s,
                mh=(mh_c, mh_ax), sinfo=sinfo, hides={'trousers': jreg})
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    black = lin(cov.get('insulated jacket', {}).get('color', '#1d1d1f')); yel = lin('#f2c200'); silver = lin('#b9bdc0')
    trous = lin(cov.get('bib trousers', {}).get('color', '#1d1d1f')); orange = lin(cov.get("lineman's gauntlets", {}).get('color', '#d9541e'))
    tan = lin('#5e4028'); beltc = lin(cov.get('tool belt', {}).get('color', '#3a2a1e')); bootc = lin('#2a2420'); hatc = lin(cov.get('hard hat', {}).get('color', '#f2c200'))
    galv = lin(prp.get('crossarm', {}).get('color', '#8e9497')); glaze = lin(prp.get('insulator strings x2', {}).get('color', '#7a3b1e'))
    rust = lin(prp.get('field scrap', {}).get('color', '#5a5550')); steel = lin('#8a8f93')

    def stitch(d, along, w=.0006, gap=.004): return gs(d/w, 1.)*(np.sin(along*2*np.pi/gap) > -.2)

    def tape_band(v, c0, half=.025): return ss(half+.002, half-.001, np.abs(v-c0))           # reflective tape, a soft-edged band

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]; idx = np.where(m)[0]
            if nm == 'jacket':
                c, h, r = paint_material(FABRIC, black, p, nn, seed=3); r = r-.08
                ta = np.where(x >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); dd = np.where(x >= 0, k.arm_t(p, 1)[1], k.arm_t(p, -1)[1]); arm = dd < .16
                hq = k.head_mm(p)[:, 1]; col = hq > -150.
                yoke = (~arm & (yy > y['chest']+.045) | arm & (ta < .30) & (yy > y['chest']+.02)) & ~col
                pan = (yoke | (arm & (ta > 1.00))).astype(float)
                c = c*(1-pan[:, None])+yel*(1+.06*g2[:, None])*pan[:, None]; r = np.where(pan > .5, .62, r)
                tp = np.maximum.reduce([tape_band(yy, y['chest']-.090*sc)*~arm, tape_band(yy, y['waist']+.045*sc)*~arm,
                                        ss(.065, .055, np.abs(ta-.60))*arm, ss(.045, .035, np.abs(ta-1.24))*arm])
                beads = .9+.2*np.clip(noise(q, 4., 7), -1, 1)
                c = c*(1-tp[:, None])+silver*beads[:, None]*tp[:, None]; r = r*(1-tp)+.24*tp; h = h+.06e-3*tp
                seam = gs((yy-(y['chest']+.045))/.0015, 1)*~arm+gs((ta-1.00)/.004, 1)*arm; h = h-.20e-3*seam
                fz = (z > .03)*gs((np.abs(x)-.017*sc)/.0012, 1); h = h-.25e-3*fz; c = c*(1-.25*fz[:, None])
                for (xc, yc) in info['pkt']:
                    e = np.maximum(np.abs(x-xc)-.046*sc, np.abs(yy-yc)-.020*sc); h = h+.10e-3*stitch(e+.004, x+yy)*(e < 0)*(z > .03)
                    AO[idx] *= 1-.35*gs((yy-(yc-.022*sc))/.004, 1)*(np.abs(x-xc) < .046*sc)*(z > .03)
                quilt = gs(np.sin(yy*2*np.pi/.085), .18)*~arm*~col*(pan < .5)*(tp < .5); h = h-.18e-3*quilt
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, trous, p, nn, seed=5)
                tp = np.maximum(tape_band(yy, y['knee']-.17*sc), tape_band(yy, y['knee']-.25*sc, .012))
                c = c*(1-tp[:, None])+silver*tp[:, None]; r = r*(1-tp)+.26*tp
                for kc in info['knees']:
                    e = length((p-kc)*V(1/.055, 1/.065, 1/.045)); pad = ss(1.05, .95, e); c = c*(1-.15*pad[:, None]); h = h+.10e-3*stitch((e-.95)*.05, x+yy)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'gauntlets':
                ta = np.where(x >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
                c, h, r = paint_material(RUBBER, orange, p, nn, seed=7)
                prot = ss(1.86, 1.90, ta); lc, lh, lr = paint_material(LEATHER, tan, p, nn, wear=.5, seed=8)
                c = c*(1-prot[:, None])+lc*prot[:, None]; h = h*(1-prot)+lh*prot+.12e-3*stitch(ta-1.92, x+yy)*prot; r = r*(1-prot)+lr*prot
                AO[idx] *= 1-.3*gs((ta-1.88)/.01, 1)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, bootc, p, nn, wear=.5, seed=11)
                sole = ss(.032, .026, yy); c = c*(1-sole[:, None])+lin('#1a1816')*sole[:, None]; r = np.where(sole > .5, .85, r)
                fr = (z > .02) & (yy > .06) & (yy < info['boot_top']); ax_ = np.abs(np.abs(x)-np.abs(k.bone('foot_L')[0]))
                lace = gs(np.abs((yy*110) % 1-.5)/.12, 1)*ss(.013, .007, ax_)*fr; h = h+.35e-3*lace; c = c*(1-.35*lace[:, None])
                for yb_ in (info['boot_top']-.03, y['ankle']+.03):                          # gaff straps
                    st = ss(.012, .009, np.abs(yy-yb_)); c = c*(1-.35*st[:, None])+lin('#3a2a1e')*.35*st[:, None]; h = h+.25e-3*st
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'leather':
                c, h, r = paint_material(LEATHER, beltc, p, nn, wear=.45, seed=13)
                onb = np.abs(yy-info['yb']) < info['bh']+.003; h = h+.12e-3*stitch(np.abs(yy-info['yb'])-(info['bh']-.006), x+z)*onb
                for c0, R_ in info['pinfo']:
                    lq = (p-c0)@R_; inp = (np.abs(lq[:, 0]) < .05) & (np.abs(lq[:, 1]) < .085)
                    h = h+.12e-3*stitch(np.abs(lq[:, 0])-.036, lq[:, 1])*inp; AO[idx] *= 1-.35*gs((lq[:, 1]-.025)/.005, 1)*inp
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'hardware':
                c = steel*(1+.10*g2[:, None]); c = np.where((yy < .06)[:, None], c*1.15, c)
                C[m] = c; H[m] = .004e-3*g3; R[m] = .30+.10*np.clip(g2, 0, 1)
            elif nm == 'hardhat':
                qh = k.head_mm(p); c, h, r = paint_material(RUBBER, hatc, p, nn, seed=15); r = .38+.08*g2
                scuff = np.clip(np.clip(noise(qh*V(1, 3., 1), .25, 17)*1.6-.8, 0, 1)+np.clip(fbm(q, 4.)*1.2-.6, 0, 1)*.6, 0, 1)
                c = c*(1-.35*scuff[:, None]); r = r+.2*scuff
                under_ = (nn[:, 1] < -.3) & (qh[:, 1] < info['y_rim'](qh)+4.); c = np.where(under_[:, None], c*.55, c)
                lp, lR = info['lamp']; ql = (qh-lp)@lR; lampm = (np.abs(ql[:, 0]) < 15.) & (np.abs(ql[:, 1]) < 12.) & (ql[:, 2] > -1.)
                lens = lampm & (ql[:, 2] > 12.5) & (np.hypot(ql[:, 0], ql[:, 1]) < 6.)
                pv = np.min([np.hypot(qh[:, 1]-c_[1], qh[:, 2]-c_[2])+np.maximum(np.abs(qh[:, 0])-106., 0)*100. for c_ in info['pivots']], 0) < 10.
                dv = length((qh-info['hc'])/V(108., 104., 134.)); th_v = np.arctan2(qh[:, 1]-52., qh[:, 2]-20.); wv = ss(64., 78., np.abs(qh[:, 0]))
                visor = (dv > .985) & (dv < 1.06) & (th_v > .36+.32*wv) & (th_v < 1.21-.30*wv) & (np.abs(qh[:, 0]) < 103.)
                c = np.where(visor[:, None], lin('#6f7f80')*(1+.05*g2[:, None]), c); r = np.where(visor, .08, r)
                c = np.where((lampm | pv)[:, None], lin('#222224'), c); r = np.where(lampm | pv, .45, r)
                c = np.where(lens[:, None], lin('#e8e2c8'), c); r = np.where(lens, .1, r)
                C[m] = c; H[m] = h+.02e-3*g3; R[m] = r
            elif nm == 'crossarm':
                spang = np.clip(noise(q, .12, 19), -1, 1)                                     # galvanised spangle
                c = galv*(.92+.16*np.clip(fbm(q, 14.), -1, 1)[:, None])*(1+.06*spang[:, None]); r = .38+.12*np.abs(spang)
                grime = np.clip(fbm(q, 5.)*1.3-.3, 0, 1); c = c*(1-.25*grime[:, None])
                holes = (np.abs(yy-info['y_bar']) < .012) & (gs(np.sin(x*2*np.pi/.10), .15) > .5) & (np.abs(x) > .05)
                c = np.where(holes[:, None], c*.3, c)
                C[m] = c; H[m] = .004e-3*g3; R[m] = r
            elif nm == 'insulators':
                c = glaze*(1+.10*g2[:, None]); r = np.full(len(p), .10)
                dn = np.min(np.stack([length((p-dc)*V(1, 3.2, 1)) for dc in info['disc_c']], 1), 1)
                rr = np.min(np.stack([np.hypot(p[:, 0]-dc[0], p[:, 2]-dc[2])+np.abs(p[:, 1]-dc[1])*3. for dc in info['disc_c']], 1), 1)
                steelm = (rr < .019) | (dn > .075)
                pool = ss(.02, .045, rr)*ss(.064, .05, rr); c = c*(1-.25*pool[:, None])                # glaze pooled darker toward the cap
                chip = (rr > .055) & (rr < .066) & (noise(q, .35, 23) > .45); c = np.where(chip[:, None], lin('#e8e2d6'), c); r = np.where(chip, .6, r)
                c = np.where(steelm[:, None], steel*(1+.1*g2[:, None]), c); r = np.where(steelm, .32, r)
                C[m] = c; H[m] = .01e-3*g3; R[m] = r
            elif nm == 'prop_manhole':
                mc, ax = info['mh']; d = p-mc; t = d@ax; e1 = nrm(np.cross(ax, V(1, 0, 0))); e2 = np.cross(ax, e1)
                u, v = d@e1, d@e2; rad = np.hypot(u, v)
                c = rust*(1+.15*g2[:, None]); r = .55+.15*np.clip(g2, 0, 1); top = t > .010
                grid = (gs(np.sin(u*2*np.pi/.030), .30)+gs(np.sin(v*2*np.pi/.030), .30))*(rad < .13)*top     # raised grid inside, rings outside
                rings = gs(np.sin(rad*2*np.pi/.045), .25)*top*(rad > .13); hi = np.clip(grid+rings, 0, 1)
                h = .35e-3*hi; slot = top & (np.abs(rad-.115) < .004) & (np.abs(np.arctan2(v, u)) < .25)
                c = np.where(slot[:, None], c*.25, c); c = c*(1+.25*hi[:, None])
                rs = np.clip(fbm(q, 5.)*1.4-.2, 0, 1); c = c*(1-rs[:, None])+lin('#7a4a2a')*rs[:, None]*(.8+.3*g1[:, None])
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'prop_scrap':
                c = rust*(1+.15*g2[:, None]); r = .55+.15*np.clip(g2, 0, 1)
                rs = np.clip(fbm(q, 6.)*1.5-.15, 0, 1); c = c*(1-rs[:, None])+lin('#7a4a2a')*rs[:, None]*(.8+.3*g1[:, None])
                for kind, c0, rad in info['sinfo']:
                    near = length(p-c0) < (.3 if kind == 'girder' else .1)
                    if kind == 'girder': c = np.where((near & (fbm(q, 4.) > -.1))[:, None], lin('#6a6e6a')*(1+.1*g2[:, None]), c)   # chipped grey primer
                    if kind == 'bolt': c = np.where(near[:, None], c*.85+steel*.15, c)
                C[m] = c; H[m] = .02e-3*g3; R[m] = r
            else:
                c, h, r = paint_material(FABRIC, black, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
