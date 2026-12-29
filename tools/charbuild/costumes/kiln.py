"""Kiln (Marisol Vega), costume A "Furnace": a thick tan leather bib apron from the chest to the shins, scorched, with fused
glass shards like scales and a jagged glittering shard hem; a charcoal work shirt with the sleeves rolled above the elbows;
dark canvas trousers; leather spats over steel-toe boots; one leather gauntlet on the right hand; a red bandana knotted at
the back with two tails, welding goggles pushed up on it, curls escaping; a 150 cm blowpipe slung across the back with a
glowing glass gather. Sheet: docs/art/fighters/kiln.md. Body metres, +x is her LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, NACRE, GLOW, HAIRVOL, _seg_dist
from sdf import V, nrm, ss, gs, smin, length, Fn, Union, Capsule, Ellipsoid, RBox
from limbs import Torso
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.65; hs = k.hd.s/1000.
    rng = np.random.default_rng(23)
    side_t = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
    side_d = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[1], k.arm_t(p, -1)[1])
    def arm_reg(p, t0, t1, dmax=.17):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .03) & (d < dmax), np.maximum(t0-t, t-t1)*.25, 1.))
        return o
    # ---------------------------------------------------------------- work shirt, sleeves rolled above the elbow
    t_roll = .80
    tor = k.torso(bottom=y['pelvis']-.03, neck_mm=-188., armhole=1.0)
    def sreg(p): return np.minimum(tor(p), arm_reg(p, -.2, t_roll))
    def sth(p):
        ta = side_t(p); arm = side_d(p) < .16
        roll = ss(t_roll-.18, t_roll-.13, ta)*arm; rib = .0065*np.cos((ta-t_roll)*np.pi/.050)**2*roll
        lump = .0030*np.clip(noise(p*1000., 18., 7), -1, 1)*roll                              # bunched, uneven turns of cloth
        return .0038+.0110*roll+rib+lump
    def collar(p):                                                                         # a soft collar standing at the back of the neck
        q = k.head_mm(p); r = np.maximum.reduce([q[:, 1]-(-176.), -200.-q[:, 1], q[:, 2]-(-10.)])*hs; return np.maximum(f(p)-.0060, r)
    shirt = Fn(lambda p: np.minimum(np.maximum(f(p)-sth(p), sreg(p)), collar(p)))
    # ---------------------------------------------------------------- bib apron: body-following bib, stiff A-line skirt to the shins
    y_top = y['shoulder']-.090*sc; hem = y['knee']-.235*sc; y_hip = y['hip']
    def _inc(L):                                                                           # levels strictly rising whatever the proportions (min 1.5 cm apart)
        L = sorted(L, key=lambda l: l[0]); o = [L[0]]
        for l in L[1:]: o.append((max(l[0], o[-1][0]+.015),)+tuple(l[1:]))
        return o
    hull = Torso(_inc([(y['pelvis']-.02, .150*sc, .092*sc, -.10*sc, 2.3), (y['waist'], .150*sc, .090*sc, -.10*sc, 2.3), (y['chest']-.04, .160*sc, .104*sc, -.10*sc, 2.4),
                  (y['chest']+.03, .178*sc, .108*sc, -.10*sc, 2.6), (y_top+.03, .180*sc, .090*sc, -.10*sc, 2.6)]))
    def _clear(L, gap_z=.030, gap_x=.034):                                                 # every level clear of the hips and thighs (front and sides)
        out = []
        for (yy, hw, zf, zb, n) in L:
            xs = np.linspace(0, .24*sc, 13); zf_b = max(k.front_z(xx, yy) for xx in xs)
            sx = np.linspace(.40, 0, 161); zz = np.linspace(-.16, .16, 17)
            ins = [bool((f(np.c_[np.full(17, x_), np.full(17, yy), zz]) < 0).any()) for x_ in sx]; hw_b = float(sx[int(np.argmax(ins))]) if any(ins) else 0.
            out.append((yy, max(hw, hw_b+gap_x), max(zf, zf_b+gap_z), zb, n))
        return out
    skirt = Torso(_clear(_inc([(hem, .262*sc, .150*sc, -.10*sc, 2.0), (.50*sc, .246*sc, .142*sc, -.10*sc, 2.05), (.70*sc, .228*sc, .132*sc, -.10*sc, 2.1),
                   (y['crotch'], .214*sc, .122*sc, -.10*sc, 2.2), (y_hip+.04, .198*sc, .114*sc, -.10*sc, 2.25), (y['waist']-.035, .160*sc, .098*sc, -.10*sc, 2.3)])), y0=hem)
    ys_ = [hem, y_hip, y['waist'], y['chest'], y_top]
    def ap_reg(p):                                                                         # the front panel's outline
        yy = p[:, 1]; w = np.interp(yy, ys_, [.250*sc, .205*sc, .165*sc, .118*sc, .108*sc]); zcut = np.interp(yy, ys_, [-.035, -.025, -.012, .02, .03])
        return np.maximum.reduce([np.abs(p[:, 0])-w, zcut-p[:, 2], hem-yy, yy-y_top])
    t_ap = .0085; y_join = y['waist']-.06
    def apron_solid(p, fb=None):
        fb = f(p) if fb is None else fb
        u = smin(fb-.0115, hull(p)-.009, .012); u = np.where(p[:, 1] > y_join, u, 1.)
        return smin(u, skirt(p), .022)
    ap_s = Fn(lambda p: apron_solid(p))
    def apron_f(p):
        s_ = apron_solid(p); s_ = np.maximum(s_, -(s_+t_ap)); return np.maximum(s_, ap_reg(p))
    # neck strap and waist ties round the back, with a bow
    ns = []
    for s_ in (1, -1):
        ns.append(k.path([V(s_*.098*sc, y_top-.006, k.front_z(s_*.098*sc, y_top)+.01), V(s_*.085*sc, y['neck']-.005, .02), V(s_*.070*sc, y['neck']+.030, -.010),
                          V(s_*.040*sc, y['neck']+.040, -.055), V(0, y['neck']+.040, -.068)], 30, .0055))
    yt = y['waist']-.01
    for s_ in (1, -1):                                                                     # cross-back straps from the neck loop down to the waist tie
        ns.append(k.path([V(s_*.040*sc, y['neck']+.040, -.055), V(-s_*.06*sc, y['chest']+.02, k.back_z(-s_*.06*sc, y['chest']+.02)-.004),
                          V(-s_*.13*sc, yt+.01, k.back_z(-s_*.13*sc, yt+.01)-.006)], 30, .0055))
    tie = k.path([V(.165*sc, yt, -.02), V(.12*sc, yt, k.back_z(.12*sc, yt)-.01), V(0, yt, k.back_z(0, yt)-.01), V(-.12*sc, yt, k.back_z(-.12*sc, yt)-.01), V(-.165*sc, yt, -.02)], 40, .0050)
    knot_c = k.on(V(0, yt, k.back_z(0, yt))[None], .012)[0]
    kb = knot_c+V(0, 0, -.006); bow = Union([Ellipsoid(kb, (.018, .014, .011)), Ellipsoid(kb+V(.028, .004, -.002), (.026, .013, .008)), Ellipsoid(kb+V(-.028, .004, -.002), (.026, .013, .008)),
                 Capsule(kb, kb+V(.03, -.12, -.010), .010, .008), Capsule(kb, kb+V(-.022, -.14, -.008), .010, .008)], k=.005)
    def straps(p):
        fb = f(p); o = np.full(len(p), 1.)
        for P in ns: d, _ = _seg_dist(p, P); o = np.minimum(o, np.maximum(d-.0105, np.abs(fb-.0085)-.0032))
        d, _ = _seg_dist(p, tie); o = np.minimum(o, np.maximum(d-.0130, np.abs(fb-.0085)-.0032))
        return np.minimum(o, bow(p))
    # sling: a leather strap from the pipe over the right shoulder and across the chest (computed with the pipe below)
    # ---------------------------------------------------------------- blowpipe across the back, gather up behind the left shoulder
    bz = lambda x, yy: k.back_z(x, yy)-.042
    p_top = V(.30*sc, y['shoulder']+.30*sc, 0.); p_bot = V(-.27*sc, y['hip']-.33*sc, 0.)
    p_top[2] = bz(.12*sc, y['shoulder'])-.020; p_bot[2] = bz(-.10*sc, y['hip'])-.01
    pd = nrm(p_top-p_bot); mid = (p_top+p_bot)/2; Lp = 1.50*sc; a_ = mid-pd*Lp/2; b_ = mid+pd*Lp/2
    pipe = Union([k.cyl(a_, b_, .0135*sc, .0118*sc), k.cyl(b_-pd*.02, b_-pd*.10, .0170*sc, .0150*sc), k.cyl(b_-pd*.32, b_-pd*.62, .0185*sc, .0165*sc),
                  Capsule(b_+pd*.006, b_-pd*.03, .0105, .0075)], k=.003)
    gc = b_+pd*.070*sc; gx = nrm(np.cross(pd, V(0, 0, 1))); gR = np.stack([gx, pd, np.cross(gx, pd)], 1)
    gc = a_-pd*.045*sc; gather = Union([Ellipsoid(gc, (.052*sc, .046*sc, .048*sc), gR), Capsule(a_+pd*.02, gc, .016, .030)], k=.015)
    sl = k.path([a_+pd*.40, V(-.14*sc, y['chest'], k.back_z(-.14*sc, y['chest'])-.006), V(-.12*sc, y['shoulder']+.03, -.03), V(-.10*sc, y['shoulder']-.02, .05),
                 V(-.02*sc, y['chest']-.02, k.front_z(-.02*sc, y['chest']-.02)+.012), V(.10*sc, y['waist']+.06, k.front_z(.10*sc, y['waist']+.06)+.014), a_+pd*1.12], 60, .0130)
    def sling(p):
        d, _ = _seg_dist(p, sl); return np.maximum(d-.014, np.abs(np.minimum(f(p), apron_solid(p))-.0145)-.0028)
    apron = Fn(lambda p: np.minimum.reduce([apron_f(p), straps(p), sling(p)]))
    def ap_w(v):
        W = k.skirt_weights(v, .72); Wr, _ = rig.weights(S, B, v); a = ss(y['waist']-.02, y['crotch']+.02, v[:, 1])
        return Wr*(1-a[:, None])+W*a[:, None]
    # ---------------------------------------------------------------- the jagged glass hem
    shards = []; shard_info = []
    xs = np.linspace(-.24*sc, .24*sc, 17)+rng.normal(0, .006, 17)
    for i, x0 in enumerate(xs):
        zz = float(np.interp(abs(x0), [0, .12, .20, .25], [.150, .136, .095, .030]))*sc; c = V(x0, hem+.012, zz)
        L = (.050+.040*rng.random())*sc; W_ = (.018+.016*rng.random())*sc; tilt = rng.normal(0, .35); out = .25+.15*rng.random()
        no = nrm(V(x0*1.6, 0, max(zz, .02)*4.))                                              # out from the skirt
        dn = nrm(V(np.sin(tilt)*.6, -1., 0)+no*out); sd = nrm(np.cross(dn, no)); nz = np.cross(sd, dn); R = np.stack([sd, dn, nz], 1)
        cc = c+dn*L*.45; box = RBox(cc, (W_, L*.5, .0022), .0010, R)
        shards.append(Fn(lambda p, cc=cc, R=R, L=L, W_=W_, box=box: np.maximum(box(p), np.abs(((p-cc)@R)[:, 0])-W_*(.55-((p-cc)@R)[:, 1]/L)), cc-L, cc+L))   # tapers to a point
        shard_info.append((cc, R, L, W_, i % 4))
    # fused glass scales over the front of the apron: thin pointed lozenges lying on the leather, lifted at the lower tip,
    # overlapping like scales and densest toward the hem
    scales = []
    nrow = 13; row_y = np.linspace(y_top-.05, hem+.05, nrow)
    for ri, yy in enumerate(row_y):                                                       # regular overlapping rows, brick-offset, over the whole front
        w_ = float(np.interp(yy, ys_, [.250*sc, .205*sc, .165*sc, .118*sc, .108*sc]))*1.12
        dy_ = (row_y[0]-row_y[-1])/(nrow-1); L = dy_*1.55*(.72+.50*ss(y['chest'], hem, yy)); pitch = L*.70; ncol = max(3, int(2*w_/pitch))
        for ci in range(ncol):
            x0 = -w_+(ci+.5+.5*(ri % 2))*(2*w_/ncol)+rng.normal(0, .003)
            if abs(x0) > w_*.97 or (yy > y['chest']-.04 and rng.random() < .40): continue   # leather shows between the scales on the bib
            c0 = k.on(V(x0, yy, .30)[None], .0016, field=ap_s)[0]
            if c0[2] < .0 or abs(c0[1]-yy) > .03: continue
            e = 3e-4; g = nrm(np.array([ap_s((c0+e*np.eye(3)[j])[None])[0]-ap_s((c0-e*np.eye(3)[j])[None])[0] for j in range(3)]))
            tilt = rng.normal(0, .12); dv = V(np.sin(tilt), -1., 0); dn = nrm(dv-g*(dv@g)); no = nrm(g-dn*.30); sd = nrm(np.cross(dn, no)); nz = np.cross(sd, dn)
            R_ = np.stack([sd, dn, nz], 1); Ls = L*(.92+.16*rng.random()); W_ = Ls*.46
            cc = c0+dn*Ls*.20+no*(.0020+.0026*(ri % 2)); box = RBox(cc, (W_, Ls*.5, .0034), .0014, R_)
            scales.append(Fn(lambda p, cc=cc, R_=R_, L=Ls, W_=W_, box=box: np.maximum(box(p), np.abs(((p-cc)@R_)[:, 0])-W_*(.70-((p-cc)@R_)[:, 1]/L*.95)), cc-Ls, cc+Ls))
            shard_info.append((cc, R_, Ls, W_, int(rng.integers(0, 6))))
    glass = Union(shards+scales, k=.0006)
    gl_lo = np.min([s[0] for s in shard_info], 0)-.09; gl_hi = np.max([s[0] for s in shard_info], 0)+.09
    # ---------------------------------------------------------------- trousers, spats and steel-toe boots
    trousers = k.layer(k.legs(top=y['waist']+.01, bottom=y['boot']-.03), .0036)
    boot_top = y['ankle']+.060; spat_top = y['ankle']+.215*sc
    toes = [Ellipsoid(k.bone('toe_'+sd)+V(0, .008, .030), (.050*sc, .034*sc, .052*sc)) for sd in 'LR']
    def boot_f(p):
        yy = p[:, 1]; fb = f(p); xx = np.abs(p[:, 0])
        shell = np.maximum(fb-.0058-.0022*ss(boot_top-.03, boot_top, yy), np.maximum(yy-boot_top, xx-.30))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(yy, .026), p[:, 2]])-.0080, yy-.024); sole = np.maximum(sole, -yy)
        toe = np.maximum(np.minimum(toes[0](p), toes[1](p)), .005-yy)
        spat = np.maximum.reduce([fb-.0098, yy-spat_top, (y['ankle']-.020)-yy, xx-.30])
        return smin(np.minimum.reduce([shell, sole, spat]), toe, .006)
    boots = Fn(boot_f)
    # ---------------------------------------------------------------- welding gauntlet on the right hand (x < 0)
    def glove_reg(p):
        t, d = k.arm_t(p, -1); return np.where((p[:, 0] < -.25) & (d < np.where(t > 1.98, .26, .13)), (1.42-t)*.25, 1.)
    glove = k.layer(glove_reg, lambda p: .0020+.0085*ss(1.80, 1.45, k.arm_t(p, -1)[0]))
    # ---------------------------------------------------------------- bandana over the tied-up hair, knot and tails at the back (head mm)
    Fc = B['face']; base = Fc.base if hasattr(Fc, 'base') else Fc.field
    band_edge = lambda q: np.interp(q[:, 2], [-120., -70., -20., 30., 70., 110.], [-52., -30., 8., 36., 50., 54.])
    hairmass = Ellipsoid(V(0, 58., -62.), (70., 54., 58.), (0.35, 0, 0))                        # hair tied up at the back of the crown
    knot_q = V(0., -16., -112.)
    kn_ = Ellipsoid(knot_q, (16., 13., 11.)); t1_ = Capsule(knot_q+V(4, -4, -4), knot_q+V(26., -62., -14.), 7.5, 4.); t2_ = Capsule(knot_q+V(-4, -4, -4), knot_q+V(-14., -74., -16.), 7.5, 4.)
    tail_n = nrm(V(0, .15, -1.))
    def bandana_mm(q):
        cap = smin(base(q)-7.5, hairmass(q)-3., 14.); cap = np.maximum(cap, band_edge(q)-q[:, 1])
        tails = np.maximum(np.minimum(t1_(q), t2_(q)), np.abs((q-knot_q)@tail_n)-3.2)        # flattened ribbons
        return smin(smin(cap, kn_(q), 5.), tails, 3.)
    bandana = Fn(lambda p: bandana_mm(k.head_mm(p))*hs)
    # goggles pushed up on the bandana: two round cups, a bridge and a strap round the head
    gz = [V(s_*30., 66., 86.) for s_ in (1, -1)]; bridge = Capsule(gz[0]+V(-14, 0, 4), gz[1]+V(14, 0, 4), 3.5, 3.5)
    def goggles_mm(q):
        o = np.full(len(q), 1e3)
        for c in gz:
            ax = nrm(V(c[0]*.004, .55, 1.)); qq = q-c; h = qq@ax; rr = length(qq-h[:, None]*ax[None])
            a1, a2 = rr-20., np.abs(h-4.)-7.; o = np.minimum(o, np.hypot(np.maximum(a1, 0), np.maximum(a2, 0))+np.minimum(np.maximum(a1, a2), 0)-1.)
        o = np.minimum(o, bridge(q))
        cap = smin(base(q)-7.5, hairmass(q)-3., 14.); strap = np.maximum(np.abs(cap-1.6)-1.6, np.abs(q[:, 1]-(64.+.30*q[:, 2]))-8.5)
        return np.minimum(o, strap)
    goggles = Fn(lambda p: goggles_mm(k.head_mm(p))*hs)
    # escaping curls at the nape and the temples
    curls = []
    for (x0, y0, z0, L, ph) in [(26., -46., -86., 34., 0.), (-18., -50., -90., 40., 1.4), (4., -54., -92., 30., 2.6), (-36., -40., -80., 28., .7),
                                 (68., 20., 22., 26., 1.9), (-68., 20., 22., 28., .3)]:
        tt = np.linspace(0, 1, 12); curls.append(np.stack([x0+5.*np.cos(tt*9.+ph), y0-L*tt, z0+5.*np.sin(tt*9.+ph)-(4.*tt if z0 < 0 else -3.*tt)], 1))
    def curls_mm(q):
        o = np.full(len(q), 1e3)
        for P in curls: d, t = _seg_dist(q, P); o = np.minimum(o, d-(3.2-1.6*t))
        return o
    curlf = Fn(lambda p: curls_mm(k.head_mm(p))*hs)
    # ---------------------------------------------------------------- parts
    keep_out = lambda p: f(p) > -.002
    parts = [
        Part('shirt', shirt, (-.55, y['pelvis']-.06, -.20), (.55, k.from_head_mm(V(0, -170, 0))[1], .20), .0020, 2700, FABRIC, keep=lambda p: (f(p) > -.002) & ((apron_solid(p) > -.002) | (ap_reg(p) > -.012))),
        Part('apron', apron, (-.32, hem-.01, -.26), (.32, y['shoulder']+.09, .24), .0016, 5000, LEATHER, keep=keep_out, weights=ap_w),
        Part("glass", glass, gl_lo, gl_hi, .0008, 7000, NACRE, keep=None, weights=ap_w),
        Part('trousers', trousers, (-.30, y['boot']-.06, -.20), (.30, y['waist']+.04, .20), .0024, 1100, FABRIC, keep=lambda p: (f(p) > -.002) & ((apron_solid(p) > -.001) | (ap_reg(p) > -.012))),
        Part('boots', boots, (-.25, -.005, -.14), (.25, spat_top+.02, .32), .0017, 1600, LEATHER, keep=keep_out),
        Part('glove', glove, (-.75, .60, -.20), (-.25, 1.15, .30), .0010, 900, LEATHER, keep=keep_out),
        Part('bandana', bandana, k.from_head_mm(V(-100, -110, -150)), k.from_head_mm(V(100, 140, 120)), .0013, 1300, FABRIC, rigid='head', keep=None),
        Part('goggles', goggles, k.from_head_mm(V(-110, 20, -150)), k.from_head_mm(V(110, 110, 120)), .0010, 700, METAL, rigid='head', keep=None),
        Part('curls', curlf, k.from_head_mm(V(-90, -110, -110)), k.from_head_mm(V(90, 40, 40)), .0008, 450, HAIRVOL, rigid='head', keep=None),
        Part('pipe', pipe, np.minimum(a_, b_)-.04, np.maximum(a_, b_)+.04, .0012, 650, METAL, rigid='spine2', keep=None),
        Part('gather', gather, gc-.12, gc+.12, .0016, 380, GLOW, rigid='spine2', keep=None),
    ]
    regions = dict(shirt=sreg, legs=k.legs(top=y['waist'], bottom=y['boot']-.03), boots=k.feet(top=boot_top), glove=glove_reg)
    info = dict(k=k, hem=hem, y_top=y_top, shards=shard_info, pipe=(a_, b_, pd), gc=gc, gz=gz, knot_q=knot_q, t_roll=t_roll, spat_top=spat_top, boot_top=boot_top)
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props
    leather = lin(cov.get('bib heat apron', {}).get('color', '#8a5a32')); shirtc = lin(cov.get('work shirt', {}).get('color', '#2e2c2b')); trous = lin(cov.get('trousers', {}).get('color', '#2e2c2b'))
    bootc = lin(cov.get('spats + boots', {}).get('color', '#3a2a1e')); red = lin(cov.get('bandana', {}).get('color', '#c0392b')); glovec = lin(cov.get('glove', {}).get('color', '#a07a52'))
    steel = lin(prp.get('blowpipe', {}).get('color', '#b8c0c4')); brass = lin('#b08a3c'); gogc = lin(prp.get('goggles', {}).get('color', '#6a5a3a')); gold = lin('#ff8a2a')
    wood = lin('#7a5232'); hairc = lin(spec.get('hair', {}).get('color', '#120c0a'))
    glass_cols = np.stack([lin('#c8801e'), lin('#3f8a3a'), lin('#2a4aa8'), lin('#c8d4d0'), lin('#d09a30'), lin('#5a4c44')])   # amber, bottle green, cobalt, clear
    hem, y_top = info['hem'], info['y_top']

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'apron':
                c, h, r = paint_material(LEATHER, leather, p, nn, wear=.45, seed=12)
                front = (z > .02) & (np.abs(x) < .27)
                scorch = np.clip(fbm(q, 5.)*1.4+.15, 0, 1)*front*np.clip(.4+.9*noise(q, .15, 9), 0, 1)
                c = c*(1-.70*scorch[:, None])+lin('#1a120c')*.5*scorch[:, None]; r = r+.10*scorch
                # glass scales: overlapping lozenges over the front, densest toward the hem
                u = x/.032; v = (yy-hem)/.040; row = np.floor(v); col = np.floor(u+.5*(row % 2)); fu = u+.5*(row % 2)-col-.5; fv = v-row
                cell = (np.abs(fu)*1.25+fv*.8) < .62; seed = (np.sin(row*12.9898+col*78.233)*43758.5453) % 1
                dens = ss(y_top-.05, hem+.12, yy)*.9+.1; on = cell & (seed < dens) & front
                gc = glass_cols[np.floor(seed*6).astype(int) % 6]
                grit = on & (seed < dens*.25); c = np.where(grit[:, None], c*.6+gc*.25, c); r = np.where(grit, .25, r)   # melted glass grit and burns, not printed scales
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'glass':
                from scipy.spatial import cKDTree
                cs_ = np.array([s_[0] for s_ in info['shards']]); gi_ = np.array([s_[4] for s_ in info['shards']])
                dd, ii = cKDTree(cs_).query(p, 1); col = glass_cols[np.array([0, 3, 5, 4, 1, 2])[gi_[ii]]]; col = col*.7+(col@V(.3, .6, .1))[:, None]*.3   # mostly amber and clear, some green, a little cobalt
                fac = np.clip(.5+.5*nn@nrm(V(.3, .8, .5)), 0, 1)                           # thick fused glass: deep in the body, bright on the facets
                c = col*(.30+.22*fac[:, None])*(1+.12*g1[:, None])
                edge = ss(.35, .05, np.abs(nn[:, 2]))
                c = c+lin('#f0e0b8')*.12*edge[:, None]
                c = c+lin('#fff4dc')*.30*ss(.5, .15, np.abs(nn[:, 2]))[:, None]*ss(.08, .30, np.abs(nn[:, 1]))[:, None]
                C[m] = c; H[m] = .02e-3*g3; R[m] = .07+.05*edge
            elif nm == 'shirt':
                c, h, r = paint_material(FABRIC, shirtc, p, nn, seed=14)
                ta = np.where(x >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); roll = (ta > info['t_roll']-.16) & (ta < 1.0)
                h = h-.35e-3*roll*gs(np.cos((ta-info['t_roll'])*np.pi/.045)/.35, 1); c = c*(1-.15*roll[:, None]*np.clip(g2+.5, 0, 1)[:, None])
                btn = (z > .04)*gs(np.abs(x)/.0035, 1)*gs(np.sin(yy*2*np.pi/.085)/.25, 1); c = c*(1-.4*btn[:, None]); h = h+.3e-3*btn
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, trous, p, nn, seed=16); C[m] = c; H[m] = h; R[m] = r
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, bootc, p, nn, wear=.5, seed=18)
                sole = ss(.026, .020, yy); c = c*(1-sole[:, None])+lin('#221a14')*sole[:, None]; r = np.where(sole > .5, .85, r)
                spat = (yy > info['boot_top']+.005) & (yy < info['spat_top']); c = np.where(spat[:, None], c*1.25, c)
                for yb_ in (info['spat_top']-.04, info['boot_top']+.04):                    # side straps and buckles on the spats
                    st = gs((yy-yb_)/.006, 1)*(np.abs(x) > .10); c = c*(1-.35*st[:, None]); h = h+.25e-3*st
                    bk = st*gs((np.abs(x)-(np.abs(k.bone('foot_L')[0])+.045))/.006, 1); c = c*(1-bk[:, None])+brass*bk[:, None]; r = np.where(bk > .5, .3, r)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'glove':
                c, h, r = paint_material(LEATHER, glovec, p, nn, wear=.55, seed=20)
                burn = np.clip(fbm(q, 9.)*1.6-.3, 0, 1); c = c*(1-.55*burn[:, None]); C[m] = c; H[m] = h; R[m] = r+.1*burn
            elif nm == 'bandana':
                c, h, r = paint_material(FABRIC, red, p, nn, seed=22)
                qh = k.head_mm(p); fold = gs(np.sin(qh[:, 1]*.21+qh[:, 2]*.07+fbm(q, 50.)*2.), .45); h = h-.20e-3*fold
                dots = gs(np.hypot(((qh[:, 0]+200)/11.) % 1-.5, ((qh[:, 1]+qh[:, 2]*.3+200)/11.) % 1-.5)/.16, 1)          # small printed dots
                c = c*(1-.12*fold[:, None])+(lin('#e8dcc8')-c)*.85*dots[:, None]
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'goggles':
                qh = k.head_mm(p); lens = np.zeros(len(p), bool)
                for cc in info['gz']:
                    ax = nrm(V(cc[0]*.004, .55, 1.)); dd = qh-cc; hh = dd@ax; rr = length(dd-hh[:, None]*ax[None]); lens |= (hh > 9.5) & (rr < 15.)
                strap = np.min([length(qh-cc) for cc in info['gz']], 0) > 24.
                c = np.where(lens[:, None], lin('#1f2a26'), gogc*(1+.15*g2[:, None])); c = np.where(strap[:, None], lin('#2a2420')*(1+.1*g1[:, None]), c)
                C[m] = c; R[m] = np.where(lens, .05, np.where(strap, .7, .32)); H[m] = 0
            elif nm == 'curls':
                c, h, r = paint_material(HAIRVOL, hairc, p, nn, wear=V(0, 1., 0)); C[m] = c; H[m] = h; R[m] = r
            elif nm == 'pipe':
                a_, b_, pd = info['pipe']; t = (p-a_)@pd/length((b_-a_)[None])[0]
                c = steel*(1+.05*g2[:, None]); r = .22+.08*np.clip(g2, 0, 1)
                grip = (t > .21) & (t < .42); c = np.where(grip[:, None], wood*(1+.15*g1[:, None]), c); r = np.where(grip, .7, r)
                mouth = t < .075; c = np.where(mouth[:, None], brass*(1+.1*g2[:, None]), c); r = np.where(mouth, .3, r)
                heat = ss(.20, .0, t); c = c*(1-heat[:, None]*.55)+heat[:, None]*lin('#4a3a5a')*.35          # heat tint toward the gather
                C[m] = c; H[m] = .003e-3*g3; R[m] = r
            elif nm == 'gather':
                core = np.clip(.6+.6*fbm(q, 18.), 0, 1); C[m] = gold*(.55+.30*core[:, None])+lin('#ffd890')*.25*ss(.7, 1., core)[:, None]; R[m] = .1
            else:
                c, h, r = paint_material(FABRIC, shirtc, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
