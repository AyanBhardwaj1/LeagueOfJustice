"""Bramble (of Bramble & Burr), costume A "On the road": an adult's patchwork raincoat far too big for her, mostly yellow
with grey, green and red patches, baggy dropped shoulders, sleeves rolled three times, hem below the knees, no hood, a
big turned-down collar and patch pockets with tools sticking out; a bike-chain belt cinching it; a striped jumper at
the neck; mismatched socks over the rims of big black rubber boots two sizes too big; knit fingerless gloves; two big
bumpy puffs of curly hair with mismatched elastics; a canvas rucksack with a rolled bedroll on top, a bicycle-pump quiver
of spoke arrows with junk heads and a giant adjustable wrench strapped either side; and the bicycle compound bow in her
left hand (handlebar grip, bent seat-stay limbs, sprocket cams, brake-cable string). Burr the hawk is kitfx's companion,
not part of this model. Sheet: docs/art/fighters/bramble_and_burr.md. Body metres, +x is her LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, METAL, RUBBER, HAIRVOL, _seg_dist, _poly
from sdf import V, nrm, ss, gs, smin, length, Fn, Union, Capsule, Ellipsoid, RBox, frame_from
from limbs import Limb, Torso
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.40; hs = k.hd.s/1000.
    hy = lambda p: k.head_mm(p)[:, 1]
    def half_w(yy, z=0.):
        xs = np.linspace(0, .35, 180); v = f(np.c_[xs, np.full(180, yy), np.full(180, z)]); i = np.argmax(v > 0); return float(xs[max(i, 1)])
    def side_arm(p):
        tL, dL = k.arm_t(p, 1); tR, dR = k.arm_t(p, -1); L = p[:, 0] >= 0; return np.where(L, tL, tR), np.where(L, dL, dR)
    def torso_r(bottom, neck_mm=-150., armhole=1.0, dmax=.080*sc):
        # Kit.torso with the armhole cut held to a kid's arm: the stock 13 cm reach takes her upper chest away
        tc = (armhole-1.)*.5
        def r(p):
            cut = np.full(len(p), -1.)
            for s_ in (1, -1):
                t, d = k.arm_t(p, s_); cut = np.maximum(cut, np.where((p[:, 0]*s_ > .03) & (d < dmax), (t-tc)*.25, -1.))
            return np.maximum.reduce([bottom-p[:, 1], (k.head_mm(p)[:, 1]-neck_mm)*hs, cut])
        return r
    # ---------------------------------------------------------------- the oversized raincoat: baggy body, dropped-shoulder sleeves rolled three times
    ctor = torso_r(bottom=y['waist']-.04, neck_mm=-160., armhole=1.0)
    cth = lambda p: .013+.005*ss(y['chest'], y['shoulder'], p[:, 1])+.004*gs((p[:, 1]-y['waist'])/.05, 1)     # a little fuller where it rides over the belt
    body_c = Fn(lambda p: np.maximum(f(p)-cth(p), ctor(p)))
    sleeves_ = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        sh, el, wr = k.bone('upperarm_'+sd), k.bone('forearm_'+sd), k.bone('hand_'+sd)
        sleeves_.append(Limb([sh+V(s_*.010, -.020*sc, 0), el, wr], V(0, 0, 1), [(0, .064*sc, .068*sc), (.5, .058*sc, .060*sc), (1, .052*sc, .054*sc)], cap0='flat', cap1='flat'))
    t_roll = 1.50
    # worn OPEN: a front opening from the collar to the hem, widening downward; jumper, bib, shorts and belt show in it
    zc0 = k.bone('pelvis')[2]; y_hem = y['knee']-.060*sc; yw = y['waist']; yh = y['pelvis']-.04*sc
    w_o = lambda yy: np.interp(yy, [y_hem, yh, yw, y['chest'], y['shoulder']+.05], [.118*sc, .088*sc, .072*sc, .060*sc, .036*sc])
    def og(p): return np.maximum(np.abs(p[:, 0])-w_o(p[:, 1]), -.02-p[:, 2])            # < 0 inside the opening (front only)
    def coat_top_f(p):
        u = smin(body_c(p), np.minimum(sleeves_[0](p), sleeves_[1](p)), .022)
        t, d = side_arm(p); arm = (d < .13) & (np.abs(p[:, 0]) > .10)
        roll = (.008+.004*np.abs(np.sin((t-(t_roll-.15))/.15*3*np.pi)))*ss(t_roll-.17, t_roll-.14, t)        # three fat rolls at the cuff
        u = np.where(arm, u-roll, u)
        u = np.maximum(u, np.minimum(-og(p), f(p)+.0005))                                    # carved only down to the skin: the layers under it show
        return np.maximum(u, np.where(arm, (t-t_roll)*.22, -1.))
    lv = [(y_hem, .255*sc, zc0+.175*sc, zc0-.195*sc, 2.0), (yh, half_w(yh)+.032, k.front_z(0, yh)+.036, k.back_z(0, yh)-.030, 2.2),
          (yw, half_w(yw)+.020, k.front_z(0, yw)+.020, k.back_z(0, yw)-.018, 2.2)]
    for i in (1, 0):
        a, b = list(lv[i]), lv[i+1]; a[1] = max(a[1], b[1]+.01); a[2] = max(a[2], b[2]+.008); a[3] = min(a[3], b[3]-.008); lv[i] = tuple(a)
    skirt0 = Torso(lv)
    class _Sk:                                                                                    # long soft folds hanging from the belt to the hem
        @staticmethod
        def f(p):
            a_ = np.arctan2(p[:, 0], p[:, 2]-zc0); dn = ss(yw-.02, y_hem, p[:, 1])
            return skirt0.f(p)-.0055*dn*(.5+.5*np.sin(a_*7.+1.3*noise(p*1000., 120., 3)))-.002*dn*noise(p*1000., 45., 8)
    skirt = _Sk()
    pk = [(s_*.138*sc, yh-.030*sc) for s_ in (1, -1)]                                          # on the coat's front panels, clear of the opening
    def skirt_f(p):
        u = skirt.f(p)
        for xc, yc in pk:                                                                         # big patch pockets
            u = np.minimum(u, np.maximum(u-.0045, np.maximum.reduce([np.abs(p[:, 0]-xc)-.044*sc, np.abs(p[:, 1]-yc)-.062*sc, -p[:, 2]])))
        u = np.maximum(u, -(u+.0055))                                                             # hollow, then cut: the hem is open
        return np.maximum.reduce([u, p[:, 1]-(yw+.030), (y_hem+.012*np.sin(p[:, 0]*37.))-p[:, 1], -og(p)])
    def collar_f(p):
        fb = f(p); hyy = hy(p); return np.maximum.reduce([np.abs(fb-.024)-.0065, hyy+147., -186.-hyy, -og(p)])
    coat = Fn(lambda p: np.minimum(smin(coat_top_f(p), skirt_f(p), .012), collar_f(p)))
    coat_out = Fn(lambda p: smin(np.maximum(f(p)-cth(p), ctor(p)), skirt.f(p), .012))           # the coat's outside, for things laid over it
    def coat_w(v):                                                                                # the skirt swings with the thighs; the sleeves stay on the arms
        W, _ = rig.weights(S, B, v); Wk = k.skirt_weights(v, .55); t, d = side_arm(v); arm = (d < .12) & (np.abs(v[:, 0]) > .10)
        a = (ss(yw+.03, yw-.03, v[:, 1])*~arm)[:, None]; return W*(1-a)+Wk*a
    # ---------------------------------------------------------------- striped jumper, short dungarees, the bike-chain belt on them; tools in the coat pockets
    jtor = torso_r(bottom=yw-.03, neck_mm=-152., armhole=.9)
    jumper = k.layer(jtor, .0055)
    y_sh = y['crotch']-.105*sc
    bib = lambda p: np.maximum.reduce([np.abs(p[:, 0])-.078*sc, p[:, 1]-(y['chest']+.030*sc), (yw-.05)-p[:, 1], -.01-p[:, 2]])
    shorts_reg = k.legs(top=yw+.012, bottom=y_sh)
    dung_reg = lambda p: np.minimum(bib(p), shorts_reg(p))
    dth = lambda p: .0080+.0030*gs((p[:, 1]-(y_sh+.012))/.010, 1)                                # a turned-up hem on the shorts
    dung = k.layer(dung_reg, dth)
    dung_out = Fn(lambda p: k.f(p)-.0080)
    _ch = k.band(yw-.004, .0085, t0=.0005, t1=.0042, under=dung_out)
    chain = Fn(lambda p: np.maximum(_ch(p), np.maximum(np.abs(p[:, 0])-.115*sc, -.005-p[:, 2])))
    tools = []
    for (xc, yc), s_ in zip(pk, (1, -1)):
        top = k.on(V(xc, yc+.062*sc, .25)[None], .012, coat_out)[0]
        if s_ > 0:                                                                                # pliers, handles up
            tools += [Capsule(top+V(-.012, -.05, -.004), top+V(-.020, .060, .004), .0058, .0050), Capsule(top+V(.010, -.05, -.004), top+V(.022, .058, .004), .0058, .0050)]
        else:                                                                                     # a screwdriver and a spoke key
            tools += [k.cyl(top+V(.008, -.04, -.004), top+V(.014, .055, .002), .0110, .0095), Capsule(top+V(-.016, -.03, -.004), top+V(-.026, .040, .004), .0045, .0040)]
    belt = Union([chain]+tools, k=.002)
    # ---------------------------------------------------------------- striped jumper at the neck, mismatched socks over the boot rims
    boot_top = y['ankle']+.205*sc
    socks = k.shell(lambda p: np.maximum(np.maximum(boot_top-.020-p[:, 1], p[:, 1]-(boot_top+.032)), np.abs(p[:, 0])-.30), .0005, .0048)
    knit = Union([jumper, socks], k=0.)
    # ---------------------------------------------------------------- big black rubber boots two sizes too big
    def boot_f(p):
        yy = p[:, 1]; fb = f(p); loose = .009+.016*ss(y['ankle']+.04, boot_top, yy)
        toe = np.min(np.stack([Ellipsoid(k.bone('toe_'+sd)+V(0, .010, .040*sc), (.052*sc, .040*sc, .075*sc))(p) for sd in ('L', 'R')], 1), 1)
        u = smin(fb-loose, toe, .02)
        sole = np.maximum(smin(f(np.c_[p[:, 0], np.maximum(yy, .018), p[:, 2]])-.013, toe+.002, .01), yy-.016); sole = np.maximum(sole, -yy)
        u = np.minimum(u, sole)                                                     # solid: the hollow shaft shredded   # hollow in the loose shaft only: open at the top
        return np.maximum.reduce([u, yy-boot_top, np.abs(p[:, 0])-.30])
    boots = Fn(boot_f)
    # ---------------------------------------------------------------- knit fingerless gloves
    Rh = B['hand'][3]; wrL = k.bone('hand_L')
    def hand_q(p):
        pm = p*np.c_[np.where(p[:, 0] >= 0, 1., -1.), np.ones(len(p)), np.ones(len(p))]; return (pm-wrL)@Rh
    def glove_reg(p):
        q = hand_q(p); near = (np.abs(p[:, 0]) > .10) & (length(q) < .15); thumb = (q[:, 2] > .040) & (q[:, 0] > .036)
        return np.where(near, np.maximum(-.030-q[:, 0], q[:, 0]-np.where(thumb, .052, .104)), 1.)
    gloves = k.layer(glove_reg, lambda p: .0026+.0030*ss(-.005, -.022, hand_q(p)[:, 0]))
    # ---------------------------------------------------------------- two big bumpy puffs (head mm)
    pc = [V(s_*64., 122., -22.) for s_ in (1, -1)]
    def puffs_mm(q):
        o = np.full(len(q), 1e3)
        for c in pc:
            r = np.array([54., 50., 52.]); e = length((q-c)/r); lump = .045*noise(q, 22., 7)+.050*np.abs(noise(q, 9., 9))+.022*np.abs(noise(q, 4.5, 11))   # clustered curls, not rocks
            o = np.minimum(o, (e-1.-lump)*46.)
        return o
    puffs = Fn(lambda p: puffs_mm(k.head_mm(p))*hs, k.from_head_mm(V(-130, 55, -90)), k.from_head_mm(V(130, 185, 50)))
    # ---------------------------------------------------------------- rucksack with a bedroll, the pump quiver of spoke arrows, the giant wrench
    yp = y['chest']-.030*sc; zb = k.back_z(0, yp)-cth(np.array([[0, yp, 0.]]))[0]
    hp = np.array([.160, .200, .090])*sc; cp = V(0, yp, zb-hp[2]-.004)
    sack = RBox(cp, tuple(hp), .034*sc)
    flap = RBox(cp+V(0, hp[1]-.035*sc, -.006), (hp[0]+.004, .045*sc, hp[2]+.006), .016*sc)
    fpk = RBox(cp+V(0, -.050*sc, -hp[2]-.010*sc), (.100*sc, .080*sc, .022*sc), .014*sc)
    cbr = V(0, cp[1]+hp[1]+.058*sc, cp[2]-.010); rbr = .062*sc
    bedroll = Union([k.cyl(cbr-V(.230*sc, 0, 0), cbr+V(.230*sc, 0, 0), rbr, rbr)]+[k.ring(cbr+V(s_*.140*sc, 0, 0), V(1., 0, 0), rbr+.003, .0045) for s_ in (1, -1)], k=.003)
    straps = []
    for s_ in (1, -1):
        P = k.path([V(s_*.075*sc, cp[1]+hp[1]-.04, cp[2]+hp[2]), V(s_*.095*sc, y['shoulder']+.025, -.02), V(s_*.098*sc, y['shoulder']-.02, .15),
                    V(s_*.110*sc, y['chest'], .20), V(s_*.150*sc, y['chest']-.10*sc, .15)], 40, .0035, coat_out)
        straps.append(k.strap(P, .0165*sc, .0005, .0052, under=coat_out))
    pack = Union([sack, flap, fpk, bedroll]+straps, k=.006)
    qb = V(-.165*sc, cp[1]-.150*sc, cp[2]+.010); qt = V(-.205*sc, y['shoulder']+.120*sc, cp[2]-.030); qa = nrm(qt-qb)
    quiver = [k.cyl(qb, qt, .0300*sc, .0300*sc), k.ring(qt-qa*.010, qa, .0305*sc, .0040), k.ring(qb+qa*.10*sc, qa, .0305*sc, .0035), k.cyl(qb-qa*.012, qb+qa*.01, .022*sc, .022*sc)]
    arrows = []; heads = []
    rng = np.random.default_rng(17)
    for i in range(6):
        a_ = 2*np.pi*i/6+.3; off = (np.cos(a_)*V(1, 0, 0)+np.sin(a_)*V(0, 0, 1))*.014*sc
        a0 = qt-qa*.20*sc+off; dirn = nrm(qa+off*2.5); a1 = qt+off*1.6+dirn*(.15+.03*rng.random())*sc
        arrows.append(Capsule(a0, a1, .0022, .0022)); kind = i % 4
        if kind == 0: heads.append(k.cyl(a1-dirn*.004, a1+dirn*.006, .0105, .0105))                        # a hex nut
        elif kind == 1: heads.append(Ellipsoid(a1+dirn*.004, (.016, .016, .011), frame_from(dirn)))           # a bell cap
        elif kind == 2: heads.append(RBox(a1+dirn*.009, (.012, .006, .014), .002, frame_from(dirn)))          # a magnet
        else: heads.append(k.cyl(a1-dirn*.002, a1+dirn*.022, .0045, .0040))                                    # a tyre valve
    wb = V(.118*sc, cp[1]-.020*sc, cp[2]-hp[2]-.012); wt = V(.096*sc, k.H+.066*sc, cp[2]-hp[2]+.010); wa = nrm(wt-wb); Lw = float(length((wt-wb)[None])[0])
    Rw = frame_from(V(0, 0, 1.), wa)
    wrench = [RBox((wb+wt)/2-wa*.03, (.016*sc, Lw/2-.03, .0062), .003, Rw),
              Fn(lambda p: np.maximum(RBox(wt, (.047*sc, .036*sc, .0085), .006, Rw)(p), -RBox(wt+wa*.030*sc, (.017*sc, .030*sc, .02), .002, Rw)(p)), wt-.08, wt+.08),
              k.cyl(wt-wa*.040*sc-Rw[:, 0]*.022*sc, wt-wa*.040*sc+Rw[:, 0]*.022*sc, .009*sc, .009*sc)]
    wrench += [Fn(lambda p, c_=wb+wa*Lw*f_: np.maximum(np.abs(length(p-c_-np.outer((p-c_)@wa, wa))-.019*sc)-.0022, np.abs((p-c_)@wa)-.011), wb+wa*Lw*f_-.05, wb+wa*Lw*f_+.05)
               for f_ in (.18, .52)]                                                               # two webbing straps hold it to the pack
    gear = Union(quiver+arrows+heads+wrench, k=.0015)
    # ---------------------------------------------------------------- the bicycle compound bow in her left hand
    X, Y, Z = Rh[:, 0], Rh[:, 1], Rh[:, 2]
    g = wrL+Rh@V(.080, -.024, .002); ax = nrm(.64*Z+.77*X)
    D0 = -X+ax*(ax@X); D = nrm(.8*nrm(D0)+.6*(-Y)); D = nrm(D-ax*(ax@D)); Nn = np.cross(ax, D)
    bp = lambda a, d, n=0.: g+ax*a*sc+D*d*sc+Nn*n*sc
    bow_parts = [k.cyl(bp(0, 0)-ax*.058*sc, bp(0, 0)+ax*.058*sc, .0158*sc, .0158*sc)]                       # the handlebar grip
    for s_ in (1, -1):
        riser = _poly([bp(s_*.050, 0), bp(s_*.120, -.030), bp(s_*.200, -.045)], 12); limb = _poly([bp(s_*.200, -.045), bp(s_*.330, -.010), bp(s_*.465, .055), bp(s_*.505, .085)], 16)
        bow_parts.append(Fn(lambda p, R_=riser: _seg_dist(p, R_)[0]-.0115*sc, riser.min(0)-.03, riser.max(0)+.03))
        bow_parts.append(Fn(lambda p, L_=limb: _seg_dist(p, L_)[0]-.0090*sc, limb.min(0)-.03, limb.max(0)+.03))
        cc = bp(s_*.515, .095)
        def cam(p, cc=cc):
            q = p-cc; a_ = q@Nn; r = length(q-np.outer(a_, Nn)); th = np.arctan2(q@D, q@ax)
            rr = .040*sc+.0030*(np.sin(th*28.) > 0)
            return np.maximum(r-rr, np.abs(a_)-.0030)
        bow_parts += [Fn(cam, cc-.06, cc+.06), k.cyl(cc-Nn*.009, cc+Nn*.009, .0070, .0070)]
    s_top, s_bot = bp(.515, .135), bp(-.515, .135)
    bow_parts.append(Capsule(s_top, s_bot, .0016, .0016))
    bow = Union(bow_parts, k=.003)
    bow_lo = np.min([bp(a_, d_) for a_ in (-.6, .6) for d_ in (-.08, .18)], 0)-.05; bow_hi = np.max([bp(a_, d_) for a_ in (-.6, .6) for d_ in (-.08, .18)], 0)+.05
    # ---------------------------------------------------------------- parts (10)
    sreg = lambda p: np.where((side_arm(p)[1] < .10) & (np.abs(p[:, 0]) > .10), (side_arm(p)[0]-(t_roll-.03))*.22, 1.)
    parts = [
        Part('coat', coat, (-.62, y_hem-.04, -.30), (.62, k.from_head_mm(V(0, -140, 0))[1], .30), .0020, 3900, RUBBER, keep=None, weights=coat_w),
        Part('belt', belt, (-.30, yh-.12, -.25), (.30, yw+.04, .30), .0010, 520, METAL, keep=None, weights=lambda v: k.skirt_weights(v, .55)),
        Part('knit', knit, (-.30, .10, -.22), (.30, k.from_head_mm(V(0, -140, 0))[1], .22), .0016, 900, FABRIC, keep=None),
        Part('dungarees', dung, (-.30, y_sh-.02, -.22), (.30, y['chest']+.06, .24), .0016, 800, FABRIC, keep=None),
        Part('boots', boots, (-.28, -.005, -.16), (.28, boot_top+.02, .30), .0018, 1200, RUBBER, keep=None),
        Part('gloves', gloves, (-.70, .40, -.25), (.70, 1.05, .30), .0010, 700, FABRIC, keep=None),
        Part('puffs', puffs, k.from_head_mm(V(-130, 55, -90)), k.from_head_mm(V(130, 185, 50)), .0011, 1800, HAIRVOL, rigid='head', keep=None),
        Part('pack', pack, (-.30, y['chest']-.30, -.40), (.30, cbr[1]+.09, .25), .0018, 1400, FABRIC, rigid='spine2', keep=None),
        Part('gear', gear, np.minimum(qb, wb)-V(.08, .08, .10), np.maximum(qt+qa*.25, wt)+V(.09, .09, .06), .0010, 1100, METAL, rigid='spine2', keep=None),
        Part('prop_bow', bow, bow_lo, bow_hi, .0012, 1200, METAL, rigid='hand_L', keep=None),
    ]
    regions = dict(coat=lambda p: np.minimum(ctor(p), sreg(p)), gloves=glove_reg, boots=k.feet(top=boot_top-.01), knit=jtor, dungarees=dung_reg)
    info = dict(k=k, sc=sc, pk=pk, yw=yw, y_hem=y_hem, boot_top=boot_top, pc=pc, cp=cp, hp=hp, cbr=cbr, qb=qb, qt=qt, wb=wb, wt=wt,
                bow=(g, ax, D, Nn), hand_q=hand_q, jtor=jtor, w_o=w_o, y_sh=y_sh, bib=bib,
                hides={'knit': lambda p: np.maximum.reduce([jtor(p), (hy(p)+175.)*hs, -og(p)-.012])})      # only the jumper under the coat goes
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    yel = lin(cov.get('oversized patchwork raincoat', {}).get('color', '#d8b02a')); patches = [lin('#767670'), lin('#56663e'), lin('#8e3a2c'), lin('#b89a3a'), lin('#5e6a70')]
    blue = lin(cov.get('striped jumper', {}).get('color', '#4a5a8a')); rub = lin(cov.get('rubber boots', {}).get('color', '#3a3a3c'))
    glv = lin(cov.get('fingerless gloves', {}).get('color', '#4a3a30')); steel = lin(cov.get('bike-chain belt', {}).get('color', '#55585a'))
    teal = lin(prp.get('bicycle compound bow', {}).get('color', '#2f7a7a')); chrome = lin('#b8bcc0'); canvas = lin(prp.get('pack', {}).get('color', '#6a5a3e'))
    roll = lin('#8a3a2a'); hairc = lin(spec.get('hair', {}).get('color', '#3a2416'))

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]; idx = np.where(m)[0]
            if nm == 'coat':
                c, h, r = paint_material(RUBBER, yel, p, nn, seed=3)
                inpatch = np.zeros(len(p), bool); seam = np.zeros(len(p), bool); pcol = c.copy()
                for L_, (sx_, sy_), off in ((0, (.13, .15), V(.5, .02, .5)), (1, (.085, .10), V(.31, .37, .23))):     # two staggered grids of patches, sewn on at slight angles
                    a_ = .18*(L_*2-1); u_ = p[:, 0]*np.cos(a_)-p[:, 1]*np.sin(a_)+p[:, 2]*.6; v_ = p[:, 0]*np.sin(a_)+p[:, 1]*np.cos(a_)
                    cu, cv = np.floor((u_+off[0])/sx_), np.floor((v_+off[1])/sy_); hsh = (np.sin(cu*12.9898+cv*78.233+L_*37.7)*43758.5453) % 1
                    fu, fv = ((u_+off[0])/sx_) % 1., ((v_+off[1])/sy_) % 1.; wu, wv = .30+.12*((hsh*13) % 1), .28+.14*((hsh*29) % 1)
                    e_ = np.maximum(np.abs(fu-.5)/wu, np.abs(fv-.5)/wv)
                    inp = (hsh > (.62 if L_ == 0 else .78)) & (e_ < 1.); col = np.array(patches)[(hsh*11).astype(int) % len(patches)]
                    pcol = np.where(inp[:, None], col*(1+.06*g1[:, None]), pcol); seam |= inp & (e_ > .90); inpatch |= inp
                c = np.where(inpatch[:, None], c*.15+pcol*.85, c)
                dash = np.sin((x+yy+z)*1500) > 0; c = c*(1-.30*(seam & dash)[:, None]); h = h+.10e-3*seam+.05e-3*inpatch
                crz = gs(fbm(q, 3.)/.06, 1)*.15; c = c*(1+crz[:, None])                                     # cracked, creased rubber
                bx_ = np.abs(x-(info['w_o'](yy)+.020*sc)); btn = (bx_ < .007)*(np.abs(((yy-info['y_hem'])/.11) % 1.-.5) < .07)*(z > 0)*(yy > info['y_hem']+.06)*(x > 0)
                c = np.where(btn[:, None], lin('#2a2a2a'), c)
                hole = (np.abs(-x-(info['w_o'](yy)+.020*sc)) < .007)*(np.abs(((yy-info['y_hem'])/.11) % 1.-.5) < .02)*(z > 0)*(x < 0); c = c*(1-.5*hole[:, None])
                grime = ss(info['y_hem']+.25, info['y_hem'], yy)*np.clip(fbm(q, 6.)+.4, 0, 1)*.4; c = c*(1-grime[:, None])
                C[m] = c; H[m] = h; R[m] = np.where(inpatch, .55, .38)+.1*g2
            elif nm == 'belt':
                c = steel*(1+.12*g2[:, None]); lk = gs(np.sin((np.arctan2(x, z)*.25)*2*np.pi/.0127), .5)
                band = np.abs(yy-(info['yw']-.004)) < .012
                hue = np.where((x > 0)[:, None], lin('#b02a22'), lin('#d8b02a')); c = np.where((~band)[:, None], hue*(1+.06*g2[:, None]), c)
                C[m] = c; H[m] = .15e-3*lk*band; R[m] = np.where(band, .38, .5)
            elif nm == 'knit':
                c, h, r = paint_material(FABRIC, blue, p, nn, seed=5)
                jump = yy > y['knee']
                stripe = (np.sin(yy*2*np.pi/.018) > 0); c = np.where((jump & stripe)[:, None], lin('#d8d0b8'), c)
                sock = ~jump; sk = np.where((x > 0)[:, None], lin('#a8382a'), lin('#4f7a3a')); skst = (np.sin(yy*2*np.pi/.012) > .3)&(x > 0)
                c = np.where(sock[:, None], np.where(skst[:, None], lin('#e8e0d0'), sk), c)
                C[m] = c; H[m] = h+.08e-3*np.sin(x*2*np.pi/.004); R[m] = .9
            elif nm == 'dungarees':
                denim = lin(cov.get('short dungarees', {}).get('color', '#3a4a6a')); c, h, r = paint_material(FABRIC, denim, p, nn, seed=13)
                twill = np.sin((x*.7+yy)*2*np.pi/.0016); c = c*(1+.05*twill[:, None]); h = h+.03e-3*twill
                st = lambda d: gs(np.abs(d)/.0007, 1)*(np.abs(((x+yy+z)/.004) % 1.-.5) < .3)                    # tan topstitching
                bibm = info['bib'](p) < .002; e = np.maximum(np.abs(x)-.078*sc, yy-(y['chest']+.030*sc))
                s_ = st(e+.004)*bibm+st(yy-(info['y_sh']+.016))+st(np.abs(x)-.040*sc)*bibm*(yy > y['chest']-.06)*(yy < y['chest']+.025)
                c = c*(1-.8*np.clip(s_, 0, 1)[:, None])+lin('#c89a4a')*.8*np.clip(s_, 0, 1)[:, None]
                bt = np.zeros(len(p))
                for s2 in (1, -1): bt = np.maximum(bt, ss(.0075, .0055, length(p-V(s2*.058*sc, y['chest']+.016*sc, k.front_z(s2*.058*sc, y['chest']+.016*sc)+.008))))
                c = c*(1-bt[:, None])+lin('#b8bcc0')*bt[:, None]; c = c*(1-.25*ss(info['y_sh']+.03, info['y_sh'], yy)[:, None]*np.clip(g2+.5, 0, 1)[:, None])   # worn hem
                C[m] = c; H[m] = h+.10e-3*s_+.25e-3*bt; R[m] = np.where(bt > .5, .3, .85)
            elif nm == 'boots':
                c, h, r = paint_material(RUBBER, rub, p, nn, seed=7); mud = ss(.06, .0, yy)*np.clip(fbm(q, 5.)+.5, 0, 1); c = c*(1-mud[:, None])+lin('#4a3a28')*mud[:, None]
                C[m] = c; H[m] = h; R[m] = .35+.4*mud
            elif nm == 'gloves':
                c, h, r = paint_material(FABRIC, glv, p, nn, seed=9); qh = info['hand_q'](p); rib = (qh[:, 0] < -.006)*np.sin(np.arctan2(qh[:, 1], qh[:, 2])*30)
                C[m] = c; H[m] = h+.12e-3*rib; R[m] = .9
            elif nm == 'puffs':
                c, h, r = paint_material(HAIRVOL, hairc, p, nn); qm = k.head_mm(p)
                coil = np.abs(noise(q, 3.0, 21))+.5*np.abs(noise(q, 1.6, 22)); c = c*(.70+.55*np.clip(coil, 0, 1)[:, None]); h = h+.35e-3*coil; r = np.clip(r+.15-.2*coil, .3, .95)   # tight coils
                for c0, col in zip(info['pc'], (lin('#c0302a'), lin('#2a5ab0'))):
                    d0 = length(qm-c0); ax0 = nrm(c0-V(0., 40., -10.)); al = (qm-c0)@ax0; base = (np.sign(qm[:, 0]) == np.sign(c0[0]))*(al < -34.)*(al > -46.)
                    c = np.where(base[:, None], col, c)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'pack':
                c, h, r = paint_material(FABRIC, canvas, p, nn, seed=11)
                br = length((p-info['cbr'])*V(0, 1, 1)) < .075*sc; c = np.where(br[:, None], roll*(1+.08*g2[:, None]), c)
                C[m] = c; H[m] = h; R[m] = .85
            elif nm == 'gear':
                c = chrome*(1+.08*g2[:, None]); qv = _seg_dist(p, np.array([info['qb'], info['qt']]))[0] < .034*sc
                c = np.where(qv[:, None], lin('#5a5c5e')*(1+.1*g2[:, None]), c)
                C[m] = c; H[m] = .01e-3*g3; R[m] = np.where(qv, .45, .28)
            elif nm == 'prop_bow':
                g, ax, D, Nn = info['bow']; a_ = (p-g)@ax; d_ = (p-g)@D
                grip = np.abs(a_) < .060*sc; cam = np.abs(a_) > .47*sc; string = d_ > .125*sc
                c = teal*(1+.08*g2[:, None]); chip = np.clip(noise(q, .6, 5)*2.2-1.4, 0, 1); c = c*(1-chip[:, None])+chrome*chip[:, None]
                c = np.where(grip[:, None], lin('#1e1e20'), c); c = np.where((cam | string)[:, None], chrome, c)
                C[m] = c; H[m] = np.where(grip, .2e-3*np.sin(a_*2*np.pi/.004), 0.); R[m] = np.where(grip, .8, np.where(cam | string, .25, .45))
            else:
                c, h, r = paint_material(FABRIC, yel, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
