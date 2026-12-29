"""The Curfew (Ilse Brandt), costume A "Lockdown": a long slate-teal oilskin coat to mid-shin with a stand collar to the jaw,
belted, a deep split back vent and flap pockets; a smoke bandolier (four steel cans, flare-orange caps) from the right shoulder
to the left hip; a grapple launcher drum on the right forearm with a folded brass grapple at the muzzle; a closed shutter
shield housing on the left forearm; black leather gloves and lace-up boots, dark trousers; round steel spectacles; a key
ring at the belt. Sheet: docs/art/fighters/the_curfew.md. Body metres, +x is her LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, RUBBER, HAIRVOL
from sdf import V, nrm, ss, gs, smin, smax, length, Fn, Union, Capsule, Ellipsoid, RBox, Sphere
from limbs import Torso
from facepaint import noise, fbm


def _col(k, piece, key, default):
    d = (k.covers.get(piece) or k.props.get(piece) or {}); return d.get(key, default)


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.76; hs = k.hd.s/1000.
    hy = lambda p: k.head_mm(p)[:, 1]; hz = lambda p: k.head_mm(p)[:, 2]
    # ---------------------------------------------------------------- coat: upper (the body pushed out) + collar + skirt column
    sh_L, sh_R = k.bone('upperarm_L'), k.bone('upperarm_R')
    def coat_th(p, fb=None):
        ta = np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]
        pad = gs(length((q-(sh_L+V(.01, .045, -.004)*sc))*V(1/.055, 1/.035, 1/.06)), 1.)          # squared shoulders
        col = ss(-200., -125., hy(p))                                                     # collar stands off at the top
        cuff = ss(1.70, 1.78, ta)*(ta < 2.2)                                               # turned-back cuff
        arm = ss(.10, .40, ta)*(np.minimum(k.arm_t(p, 1)[1], k.arm_t(p, -1)[1]) < .13)
        elb = arm*gs(ta-1.0, .18)*(.5+.5*np.sin(ta*38.+np.arctan2(p[:, 2], p[:, 1])*2.))         # bunched folds in the crook of the elbow
        return .0080+.0080*pad+.0070*col+.0030*cuff+.0040*arm+.0030*elb
    top_line = lambda p: -70.-30.*ss(-30., 60., hz(p))                                     # collar top: up to the jaw at the sides, a little lower at the nape
    tor = k.torso(bottom=y['pelvis']-.01, neck_mm=-60., armhole=1.0)
    def slv(p):                                                                             # long sleeves, wide enough to meet the torso cut
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .03) & (d < .16), np.maximum(-.2-t, t-1.93)*.25, 1.))
        return o
    def up_reg(p):
        r = np.minimum(tor(p), slv(p)); return np.maximum(r, (hy(p)-top_line(p))*hs)
    col_base = -168.
    def body_reg(p):                                                                        # the coat body ends at the collar base
        r = np.minimum(tor(p), slv(p)); return np.maximum(r, (hy(p)-(col_base+12.))*hs)
    def collar_f(p, fb):
        q = k.head_mm(p); hq = q[:, 1]; tl = top_line(p)
        ci = .0105+.0075*ss(-160., -112., hq)+.0060*ss(-110., -70., hq)                                               # inner face flares a little toward the top
        sh_ = np.abs(fb-(ci+.0030))-.0030                                                   # 6 mm wall
        vert = np.maximum(col_base-hq, hq-tl)*hs
        w = 9.+15.*ss(-150., -100., hq); notch = np.maximum(np.abs(q[:, 0])-w, -q[:, 2])*hs  # front notch: the turtleneck shows
        return np.maximum.reduce([sh_, vert, -notch])
    # bust and lower back bridged by a smooth hull (a coat does not follow the sternum valley)
    hull = Torso([(y['waist']-.02, .132*sc, .083*sc, -.096*sc, 2.3), (1.20*sc, .136*sc, .094*sc, -.101*sc, 2.4), (1.27*sc, .150*sc, .100*sc, -.104*sc, 2.5),
                  (1.33*sc, .160*sc, .096*sc, -.104*sc, 2.6), (1.38*sc, .150*sc, .080*sc, -.098*sc, 2.4)])
    # skirt column: belt line to mid-shin, straight, hanging from the seat at the back
    hem = y['knee']-.52*(y['knee']-y['ankle'])
    col_lv = [(1.045*sc, .150*sc, .092*sc, -.108*sc, 2.3), (.98*sc, .181*sc, .101*sc, -.134*sc, 2.3), (.91*sc, .200*sc, .114*sc, -.163*sc, 2.3),   # room behind the seat
              (.85*sc, .208*sc, .122*sc, -.170*sc, 2.25), (.70*sc, .220*sc, .132*sc, -.175*sc, 2.2), (.50*sc, .232*sc, .141*sc, -.176*sc, 2.2), (hem, .252*sc, .150*sc, -.188*sc, 2.15)]
    column = Torso(col_lv[::-1], y0=hem, y1=1.045*sc)
    y_cut = y['crotch']+.005; t_sk = .0068
    y_slit, y_vent = y['crotch']-.01, y['crotch']-.07
    y_fs = y['crotch']+.030
    def slit(p):                                                                            # the deep back vent, and the front opening below the buttons (room to stride)
        yy = p[:, 1]; fz = p[:, 2]-(-.018*sc); wb = .0022+.0080*ss(y_vent, hem, yy)
        back = np.maximum.reduce([np.abs(p[:, 0])-wb, yy-y_vent, fz])
        wf = .0025+.0075*ss(y_fs, hem, yy); front = np.maximum.reduce([np.abs(p[:, 0])-wf, yy-y_fs, .018*sc-p[:, 2]])
        return np.minimum(back, front)
    # flap pockets on the hips and a chest welt (raised patches merged into the coat)
    pk = [(s*.112*sc, .862*sc, .050*sc, .046*sc) for s in (1, -1)]                    # patch pockets (x, y, half w, half h); flap on top
    def coat_solid(p, fb=None):
        fb = f(p) if fb is None else fb
        u = smin(fb-coat_th(p), hull(p)-.0180, .022)+.0060*gs((p[:, 1]-yb)/.035, 1); u = np.maximum(u, body_reg(p))
        an = np.arctan2(p[:, 0], p[:, 2]+.02); yy = p[:, 1]
        drape = (.0055*np.sin(an*7.+1.3+.8*noise(p*1000, 120., 4))+.0025*np.sin(an*15.+.5))*ss(y['crotch']+.05, hem+.05, yy)   # heavy oilskin hangs in long folds
        c = column(p)-np.maximum(drape, -.002); s = smin(u, c, .018*sc)
        return s
    # pockets evaluated once per point (cheaper than calling coat_solid twice)
    def coat_full(p):
        fb = f(p); cs = coat_solid(p, fb)
        hol = np.maximum(column(p)+t_sk, p[:, 1]-y_cut); s = np.maximum(cs, -hol); s = np.maximum(s, -slit(p)); s = np.maximum(s, hem-p[:, 1])
        for (xc, yc, hw, hh) in pk:                                                          # pocket flaps: a soft raised pad, no hard creases
            rf = np.maximum(np.abs(p[:, 0]-xc)-(hw+.004), np.abs(p[:, 1]-(yc+hh-.010))-.017)
            s = s-.0030*ss(.004, -.004, rf)*(p[:, 2] > .03)
        return smin(s, collar_f(p, fb), .005)
    coat = Fn(coat_full)
    cs_only = Fn(lambda p: coat_solid(p))
    def skirt_w(v):                                                                         # each half of the skirt follows its thigh closely from the crotch down
        W = np.zeros((len(v), len(S.names))); yy = v[:, 1]; ax_ = np.abs(v[:, 0])
        t = np.clip((y_cut+.10-yy)/max(y_cut+.10-hem, .05), 0, 1); a = .90*ss(0., .6, t)
        seam = (v[:, 2] < 0) & (yy > y_vent); a = np.where(seam, a*np.clip(ss(0., .05, ax_), .3, 1), a)     # the joined seat, above the vent
        side = v[:, 0] > 0; W[np.arange(len(v)), np.where(side, S['thigh_L'], S['thigh_R'])] = a; W[:, S['pelvis']] += 1-a
        sp = ss(.0, -.10, y['waist']-yy); W[:, S['spine1']] += sp*.5; W[:, S['pelvis']] -= sp*.5
        return W
    def coat_w(v):
        W = skirt_w(v); Wr, _ = __import__('rig').weights(S, B, v)
        a = ss(y['waist']-.03, y['crotch']-.02, v[:, 1])*(np.minimum(k.arm_t(v, 1)[1], k.arm_t(v, -1)[1]) > .09)   # 0 above the belt, 1 on the skirt
        return Wr*(1-a[:, None])+W*a[:, None]
    # ---------------------------------------------------------------- belt, bandolier strap, can loops, pencils (leather part)
    yb = y['waist']-.005
    belt = Fn(lambda p: np.maximum.reduce([np.abs(cs_only(p)-.0020)-.0040, np.abs(p[:, 1]-yb)-.021*sc, np.abs(p[:, 0])-.40]))
    # bandolier: right shoulder (x < 0) over the chest to the left hip, and back round behind
    zf = lambda x, yy: k.front_z(x, yy)+.02; zbk = lambda x, yy: k.back_z(x, yy)-.02
    fr = [(-.095, 1.452), (-.075, 1.39), (-.035, 1.31), (.020, 1.225), (.075, 1.140), (.125, 1.065), (.158, 1.005)]
    bk = [(.150, 1.00), (.100, 1.08), (.030, 1.20), (-.040, 1.32), (-.085, 1.42), (-.095, 1.452)]
    Pf = k.path([(x*sc, yy*sc, zf(x*sc, yy*sc)) for x, yy in fr], 50, .0035, field=cs_only)
    Pb = k.path([(x*sc, yy*sc, zbk(x*sc, yy*sc)) for x, yy in bk], 40, .0035, field=cs_only)
    Pt = k.path([(-.095*sc, 1.452*sc, .03), (-.11*sc, 1.468*sc, -.01), (-.095*sc, 1.452*sc, -.05)], 12, .0035, field=cs_only)
    Pall = np.concatenate([Pf, Pt, Pb])
    strap = k.strap(Pall, .029*sc, -.0010, .0056, under=cs_only)
    # cans hang upright from the chest run of the strap
    cans = []
    from costume import _seg_dist
    L_f = np.r_[0, np.cumsum(length(np.diff(Pf, axis=0)))]
    for s_ in (.14, .32, .50, .68):
        i = int(np.searchsorted(L_f, s_*L_f[-1])); c0 = Pf[i]
        e = 4e-4; g = np.array([cs_only(c0[None]+e*np.eye(3)[j])[0]-cs_only(c0[None]-e*np.eye(3)[j])[0] for j in range(3)]); nn = nrm(g)
        ax = nrm(V(0, 1, 0)-nn*nn[1]); c = c0+nn*(.0060+.025*sc); cans.append((c, ax, nn))
    can_r, can_h = .025*sc, .045*sc
    loops = [Fn(lambda p, c=c, ax=ax: np.maximum(np.abs(length(p-c-((p-c)@ax)[:, None]*ax[None])-can_r-.0018)-.0018, np.abs((p-c)@ax+.004)-.011)) for c, ax, nn in cans]
    # pencils and chalk in the left chest welt pocket
    wc = np.array([.085*sc, 1.300*sc, 0.]); wc[2] = k.front_z(wc[0], wc[1])
    wc = k.on(wc[None], .010, field=cs_only)[0]
    pen = [Capsule(wc+V(-.012, -.025, -.004), wc+V(-.016, .052, .002), .0038, .0034), Capsule(wc+V(.004, -.025, -.004), wc+V(.006, .040, .000), .0040, .0036),
           Capsule(wc+V(.018, -.020, -.004), wc+V(.020, .022, -.002), .0055, .0055)]
    leather = Union([belt, strap]+loops+pen, k=.0015)
    lea_lo = np.array([-.25, y['waist']-.07, -.25])*V(1, 1, 1); lea_hi = np.array([.25, 1.50*sc, .25])
    # ---------------------------------------------------------------- cans (steel, orange caps) and the strap buckle
    can_f = [k.cyl(c-ax*can_h, c+ax*can_h, can_r, can_r-.004) for c, ax, nn in cans]
    caps = [k.cyl(c+ax*(can_h-.002), c+ax*(can_h+.012), can_r*.93, can_r*.93-.003) for c, ax, nn in cans]
    i_b = max(2, int(np.searchsorted(L_f, .05*L_f[-1]))); bc = Pf[i_b]
    g = np.array([cs_only(bc[None]+4e-4*np.eye(3)[j])[0]-cs_only(bc[None]-4e-4*np.eye(3)[j])[0] for j in range(3)]); bn = nrm(g)
    bd = nrm(Pf[i_b+1]-Pf[i_b-1]); bR = k.frame(bn, bd)
    buckle = Fn(lambda p: np.maximum(RBox(bc+bn*.0075, (.024, .034, .0028), .0012, bR)(p), -RBox(bc+bn*.0075, (.015, .025, .006), .001, bR)(p)))
    canpart = Union(can_f+caps+[buckle], k=.0015)
    # ---------------------------------------------------------------- grapple launcher on the right forearm (x < 0)
    def arm_frame(sd, sx):
        el, wr = k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el); Lf = float(length((wr-el)[None])[0])
        dors = B['hand'][3][:, 1].copy(); dors[0] *= sx; dors = nrm(dors-fd*(dors@fd)); side = nrm(np.cross(fd, dors))
        if side@V(sx, 0, 0) < 0: side = -side                                               # 'side' points away from the body
        return el, wr, fd, Lf, dors, side
    el, wr, fd, Lf, dors, side = arm_frame('R', -1)
    out = dors
    d0, d1 = el+fd*Lf*.10, el+fd*Lf*.86; dr = .044*sc; off = .056*sc
    drum = k.cyl(d0+out*off, d1+out*off, dr, dr-.006)
    nose = Capsule(d1+out*off, el+fd*Lf*.94+out*(off-.004), dr*.86, .021*sc)
    muz_a, muz_b = el+fd*Lf*.93+out*(off-.004), el+fd*Lf*1.03+out*(off-.004)
    muzzle = Union([k.cyl(muz_a, muz_b, .0175*sc, .0145*sc), k.ring(muz_b-fd*.004, fd, .0165*sc, .0030)], k=.002)
    boss_c = (d0+d1)/2+out*off+nrm(side-out*(side@out))*0.
    bside = nrm(np.cross(fd, out)); bside = bside if bside@V(-1, 0, 0) > 0 else -bside
    crank = Union([k.cyl(boss_c+out*(dr-.004), boss_c+out*(dr+.010), .020, .016), Capsule(boss_c+out*(dr+.008), boss_c+out*(dr+.012)+fd*.040, .0045, .0045),
                   Capsule(boss_c+out*(dr+.012)+fd*.040, boss_c+out*(dr+.030)+fd*.040, .0055, .0055)], k=.003)
    # clamp bands round the sleeve at two places
    def band_at(tt, half=.011):
        return Fn(lambda p: np.maximum.reduce([np.abs(cs_only(p)-.0025)-.0030, np.abs((p-el)@fd-tt*Lf)-half,
                                                length((p-el)-((p-el)@fd)[:, None]*fd[None])-.09]))
    clamps = [band_at(.28), band_at(.74)]
    # the folded grapple: shank out of the muzzle, three prongs folded back along the barrel, hooked tips
    prong = []
    u0 = nrm(np.cross(fd, out)); u1 = np.cross(fd, u0)
    for a_ in (0., 2.094, 4.189):
        rd = u0*np.cos(a_)+u1*np.sin(a_); tip = muz_b+fd*.022; back = muz_b-fd*.040+rd*.0245*sc
        prong += [Capsule(tip+rd*.006, back, .0042, .0036), Capsule(back, back+rd*.010-fd*.002, .0036, .0026)]
    shank = Union([Capsule(muz_b-fd*.01, muz_b+fd*.026, .0058, .0058), k.ring(muz_b+fd*.032, u0, .0085, .0026)], k=.002)
    launcher = Union([drum, nose, muzzle, crank]+clamps+prong+[shank], k=.003)
    la_lo = np.minimum(el, wr)-.13; la_hi = np.maximum(el, wr)+.13
    # ---------------------------------------------------------------- shutter shield housing on the left forearm (x > 0)
    elL, wrL, fdL, LfL, dorsL, sideL = arm_frame('L', 1)
    outL = dorsL; hc = elL+fdL*LfL*.50+outL*.062*sc
    hR = np.stack([fdL, nrm(np.cross(outL, fdL)), outL], 1)
    housing = RBox(hc, (.138*sc, .062*sc, .026*sc), .007, hR)
    rails = [Capsule(hc+hR[:, 1]*s_*.066*sc-fdL*.135*sc+outL*.004, hc+hR[:, 1]*s_*.066*sc+fdL*.135*sc+outL*.004, .0062, .0062) for s_ in (1, -1)]
    lip = RBox(hc+fdL*.128*sc+outL*.006, (.012, .070*sc, .022*sc), .004, hR)
    def band_atL(tt, half=.011):
        return Fn(lambda p: np.maximum.reduce([np.abs(cs_only(p)-.0025)-.0030, np.abs((p-elL)@fdL-tt*LfL)-half,
                                                length((p-elL)-((p-elL)@fdL)[:, None]*fdL[None])-.09]))
    shield = Union([housing, lip]+rails+[band_atL(.22), band_atL(.78)], k=.003)
    sh_lo = np.minimum(elL, wrL)-.14; sh_hi = np.maximum(elL, wrL)+.14
    # ---------------------------------------------------------------- gloves, trousers, boots
    def glove_reg(p):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .25) & (d < np.where(t > 1.98, .26, .12)), (1.84-t)*.25, 1.))
        return o
    gth = lambda p: .0011+.0011*ss(1.96, 1.86, np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]))   # a thicker cuff
    gloves = k.layer(glove_reg, gth)
    leg_reg = k.legs(top=y['crotch']+.06, bottom=y['boot']-.015)
    trousers = k.layer(leg_reg, .0034)
    boot_top = y['boot']+.012
    def boot_f(p):
        yy = p[:, 1]; fb = f(p)
        shell = np.maximum(fb-.0036-.0014*ss(boot_top-.03, boot_top, yy), np.maximum(yy-boot_top, np.abs(p[:, 0])-.30))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(yy, .024), p[:, 2]])-.0060, yy-.022); sole = np.maximum(sole, -yy-.0005)
        return np.minimum(shell, sole)
    boots = Fn(boot_f)
    # ---------------------------------------------------------------- spectacles (head millimetres), rigid to the head
    Fc = B['face']; ex = float(Fc.E[0])
    # the spectacle cord: from each temple tip it drapes back and down to the collar behind the neck (head mm)
    from costume import _poly
    cord_mm = []
    for s_ in (1, -1):
        raw = np.array([[s_*68.6, -12., -40.], [s_*64., -42., -60.], [s_*48., -78., -90.], [s_*24., -100., -108.], [0., -106., -113.]])
        Pw = k.from_head_mm(raw)                                                                   # kept clear of the collar
        Pw = np.array([p_ if f(p_[None])[0] > .032 else k.on(p_[None], .032)[0] for p_ in Pw])
        cord_mm.append(_poly(k.head_mm(Pw), 40))
    def spec_mm(q):
        out_ = np.full(len(q), 1e3)
        for s_ in (1, -1):
            c = V(s_*ex, 1.5, 84.5); a_ = nrm(V(-s_*.06, -.13, 1.)); qq = q-c; h_ = qq@a_; rr = length(qq-h_[:, None]*a_[None])
            out_ = np.minimum(out_, np.hypot(rr-19.8, h_)-1.25)
            # temple: from the outer rim back over the ear
            P = np.array([[s_*(ex+19.3), 3.5, 82.], [s_*66., 6., 62.], [s_*71.5, 11., 25.], [s_*72.8, 18., 0.], [s_*74.5, 28., -20.],     # over the top of the ear
                          [s_*72.2, 18., -38.], [s_*70.6, 2., -42.], [s_*68.6, -12., -40.]])                                          # ...and hooked down behind it
            d_, _ = __import__('costume')._seg_dist(q, P); out_ = np.minimum(out_, d_-1.05)
            d_, _ = __import__('costume')._seg_dist(q, cord_mm[0 if s_ > 0 else 1]); out_ = np.minimum(out_, d_-.75)
        br = np.array([[ex-19., 5.5, 85.5], [8., 8.5, 90.5], [0, 9., 92.], [-8., 8.5, 90.5], [-(ex-19.), 5.5, 85.5]]); d_, _ = __import__('costume')._seg_dist(q, br)
        return np.minimum(out_, d_-1.1)
    glasses = Fn(lambda p: spec_mm(k.head_mm(p))*hs)
    gl_lo = np.minimum(k.from_head_mm(V(-90, -35, -50)), k.from_head_mm(np.concatenate(cord_mm)).min(0))-.004
    gl_hi = np.maximum(k.from_head_mm(V(90, 35, 100)), k.from_head_mm(np.concatenate(cord_mm)).max(0))+.004
    # ---------------------------------------------------------------- belt buckle and key ring (brass and steel, rigid to the pelvis)
    bz = k.front_z(0, yb); bkc = k.on(np.array([[0., yb, bz]]), .0085, field=cs_only)[0]
    bkl = Fn(lambda p: np.maximum(RBox(bkc, (.030*sc, .027*sc, .0035), .0014)(p), -RBox(bkc, (.020*sc, .017*sc, .008), .001)(p)))
    tongue = Capsule(bkc+V(-.018, 0, .002), bkc+V(.012, 0, .003), .0024, .0024)
    kc = np.array([-.150*sc, yb-.035, .0]); kc[2] = k.front_z(kc[0], kc[1])*.55
    kc = k.on(kc[None], .016, field=cs_only)[0]
    keyring = k.ring(kc, V(.15, 0, -1.), .016, .0022)
    keys = [RBox(kc+V(-.004+.008*i, -.032-.006*i, .003*i), (.0065, .022, .0016), .0012, k.frame(V(.15, 0, -1.), V(.08*(i-1), 1, 0))) for i in range(3)]
    hw = Union([bkl, tongue, keyring]+keys, k=.001)
    hw_lo = np.minimum(bkc, kc)-.08; hw_hi = np.maximum(bkc, kc)+.08
    # ---------------------------------------------------------------- turtleneck showing inside the stand collar
    def reg_t(p):
        hq = hy(p); return np.maximum((hq-(top_line(p)-5.))*hs, (-205.-hq)*hs)
    turtle = Fn(lambda p: np.maximum(f(p)-(.0030+.0022*ss(top_line(p)-16., top_line(p)-6., hy(p))), reg_t(p)))
    # ---------------------------------------------------------------- a few short hairs escaping at the nape (head millimetres)
    base = Fc.base if hasattr(Fc, 'base') else Fc.field
    def onto(q, off):                                                                       # push head-mm points onto base = off
        q = np.array(q, float)
        for _ in range(8):
            e = .5; g = np.stack([(base(q+e*np.eye(3)[j])-base(q-e*np.eye(3)[j]))/(2*e) for j in range(3)], 1)
            q = q-((base(q)-off)/np.maximum((g*g).sum(1), 1e-6))[:, None]*g
        return q
    starts = onto([[14., -50., -86.], [-12., -53., -86.], [31., -44., -82.], [-29., -46., -82.], [2., -56., -88.]], 1.2)
    wisp_p = []
    for i, q0 in enumerate(starts):
        tt = np.linspace(0, 1, 10); nq = nrm(V(q0[0]*.6, -.25, -1.))
        P = q0[None]+np.outer(tt, V(q0[0]*.10+2.*np.sin(i*2.1), -21.-3.*(i % 3), -1.5))+np.outer(np.sin(tt*np.pi)*2.+tt*2.5, nq)
        wisp_p.append(P)
    def wisps_mm(q):
        o = np.full(len(q), 1e3)
        for P in wisp_p: d_, t_ = __import__('costume')._seg_dist(q, P); o = np.minimum(o, d_-(1.6-.8*t_))
        return o
    wisps = Fn(lambda p: wisps_mm(k.head_mm(p))*hs)
    ws_lo = k.from_head_mm(np.min(np.concatenate(wisp_p), 0)-8.); ws_hi = k.from_head_mm(np.max(np.concatenate(wisp_p), 0)+8.)
    # ---------------------------------------------------------------- a sleek low bun: a coil of hair at the nape, wound in a spiral, two steel pins
    bun_c = V(0., -48., -117.)
    def bun_mm(q):
        qq = (q-bun_c)/V(1., 1., 1.); e = Ellipsoid(V(0, 0, 0), (36., 29., 22.), (.25, 0., 0.))(qq)
        r = np.hypot(qq[:, 0], qq[:, 1]*1.2); ph = np.arctan2(qq[:, 1], qq[:, 0])
        coil = 1.6*np.cos(2*np.pi*(r/6.5-ph/(2*np.pi)))*ss(2., 8., r)
        return smin(e+coil, np.maximum(base(q)-3.0, np.maximum(length((q-bun_c-V(0, 8., 12.))/V(1.5, 1.2, 1.))-28., -base(q)-1.)), 4.)
    bunf = Fn(lambda p: bun_mm(k.head_mm(p))*hs)
    bn_lo, bn_hi = k.from_head_mm(bun_c-V(55, 50, 40)), k.from_head_mm(bun_c+V(55, 50, 40))
    pins_mm = [(bun_c+V(-44., 12., -8.), bun_c+V(26., 4., -14.)), (bun_c+V(-30., -8., -12.), bun_c+V(42., -16., -6.))]
    def pins_f(p):
        q = k.head_mm(p); o = np.full(len(p), 1e3)
        for a_, b_ in pins_mm: o = np.minimum(o, Capsule(a_, b_, .9, .9)(q))
        return o*hs
    # ---------------------------------------------------------------- parts (12 max, 15k triangles)
    keep_out = lambda p: f(p) > -.002
    parts = [
        Part('coat', coat, (-.62, hem-.01, -.27), (.62, k.from_head_mm(V(0, -55, 0))[1], .25), .0018, 8000, FABRIC, keep=keep_out, weights=coat_w),
        Part('leather', leather, lea_lo, lea_hi, .0011, 2000, LEATHER, keep=None),
        Part('cans', canpart, np.min([c for c, _, _ in cans], 0)-.08, np.max([c for c, _, _ in cans], 0)+.08, .0010, 1050, METAL, keep=None),
        Part('launcher', launcher, la_lo, la_hi, .0011, 1650, METAL, rigid='forearmTw_R', keep=None),
        Part('shield', shield, sh_lo, sh_hi, .0012, 950, METAL, rigid='forearmTw_L', keep=None),
        Part('gloves', gloves, (-.75, .70, -.20), (.75, 1.12, .30), .0010, 1400, LEATHER, keep=None, weights=lambda v: __import__('rig').weights(S, B, v)[0]),
        Part('trousers', trousers, (-.30, y['boot']-.04, -.20), (.30, y['crotch']+.08, .20), .0024, 650, FABRIC, keep=None),
        Part('boots', boots, (-.25, -.005, -.14), (.25, boot_top+.02, .32), .0018, 1100, LEATHER, keep=None),
        Part('glasses', Union([glasses, Fn(pins_f)], k=.0003), np.minimum(gl_lo, bn_lo), np.maximum(gl_hi, bn_hi), .00045, 1350, METAL, rigid='head', keep=None),
        Part('hardware', hw, hw_lo, hw_hi, .0008, 420, METAL, rigid='pelvis', keep=None),
        Part('turtleneck', turtle, k.from_head_mm(V(-95, -215, -95))-V(0, .01, 0), k.from_head_mm(V(95, -90, 95)), .0012, 450, FABRIC, keep=None),
        Part('wisps', Union([wisps, bunf], k=.0008), np.minimum(ws_lo, bn_lo), np.maximum(ws_hi, bn_hi), .0007, 900, HAIRVOL, rigid='head', keep=None),
    ]
    # skin is hidden under the coat (torso, sleeves, collar), the gloves, the trousers and boots
    regions = dict(coat=up_reg, turtleneck=reg_t, gloves=glove_reg, legs=k.legs(top=y['waist'], bottom=y['boot']-.015), boots=k.feet(top=boot_top))
    info = dict(k=k, yb=yb, hem=hem, y_slit=y_slit, y_vent=y_vent, pk=pk, cans=cans, can_h=can_h, can_r=can_r, wc=wc, pen=[(c.a, c.b) for c in pen],
                launcher=(el, fd, Lf, out, off, dr, muz_a, muz_b, boss_c), cord_mm=cord_mm, shieldf=(hc, hR), bkc=bkc, kc=kc, top_line=top_line, cs=cs_only,
                strap=Pall, buckle=(bc, bn, bR), boot_top=boot_top, sc=sc, no_bun=True, bun_c=bun_c)
    return parts, regions, info


# ---------------------------------------------------------------- paint
def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props
    coatc = lin(cov.get('long coat', {}).get('color', '#2e3a3f')); knit = lin('#2b2e31'); glove = lin(cov.get('gloves', {}).get('color', '#1c1d1f'))
    bootc = lin(cov.get('boots', {}).get('color', '#1c1d1f')); steel = lin(prp.get('grapple launcher', {}).get('color', '#9aa1a6')); slat = lin(prp.get('shutter shield', {}).get('color', '#b5bcc1'))
    strapc = lin(prp.get('smoke bandolier', {}).get('color', '#2b2e31')); orange = lin('#ff6a14'); brass = lin('#c8b48a'); horn = lin('#4e5254'); trous = lin('#25282b')
    keyc = lin(prp.get('key ring on lanyard', {}).get('color', '#8a8f93')); wood = lin('#c9a46a'); chalk = lin('#e8e4da'); graphite = lin('#2a2a2c')
    hem, yb = info['hem'], info['yb']

    def stitch(d, along, w=.0006, gap=.004):
        """A row of stitches on the line d = 0 (d in metres), dashes along 'along' (metres)."""
        on = gs(d/w, 1.); dash = (np.sin(along*2*np.pi/gap) > -.2).astype(float); return on*dash

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'coat':
                c, h, r = paint_material(FABRIC, coatc, p, nn, seed=3)
                # oilskin: wax sheen, lighter wax bloom on edges and high points, darker in folds
                wax = np.clip(.55+.9*fbm(q, 9.)+.4*g1, 0, 1); bloom = np.clip(.5+1.2*g3, 0, 1)*ss(.2, .9, nn[:, 1]*.5+.5)
                c = c*(.84+.08*wax[:, None])+V(.022, .025, .024)*bloom[:, None]*.6
                r = .84+.08*wax-.04*bloom                                                  # waxed cotton: a dull, low sheen
                shoulder = ss(info['yb'], k.y['shoulder'], yy)*ss(-.2, .6, nn[:, 1]*.7-nn[:, 2]*.3)   # oilskin catches the light across the back and shoulders
                c = c*(1+.18*shoulder[:, None]); r = r-.16*shoulder
                crease = gs(np.sin(q[:, 1]*.09+fbm(q, 60.)*3.)*1., .25)*ss(hem+.30, hem, yy)*.6   # soft hanging folds toward the hem
                h = h-.12e-3*crease
                # centre-front placket with dark horn buttons (above the belt and down the skirt)
                front = z > .02; ax_ = np.abs(x)
                h = h-.25e-3*gs((ax_-.0)/.0016, 1)*front*(yy < 1.6)
                h = h+.10e-3*stitch(ax_-.014, yy)*front
                ytop_ = k.y['neck']-.005; by = np.r_[np.arange(yb+.075, 1.40*info['sc'], .075), ytop_-.040, ytop_]   # double-breasted rows, closing up to the collar
                bd = np.min(np.abs(yy[:, None]-by[None]), 1); xo = .048*info['sc']-.026*ss(1.36*info['sc'], ytop_, yy); bx = np.abs(ax_-xo); br_ = np.hypot(bx, bd); btn = ss(.0102, .0082, br_)*front*(yy > yb+.03)
                rim_ = gs((br_-.0080)/.0012, 1)*btn                                                       # a lighter rim so the rows read at fight distance
                c = c*(1-btn[:, None])+horn*btn[:, None]*(1+.2*g1[:, None]+.6*rim_[:, None]); h = h+.7e-3*btn*np.sqrt(np.clip(1-(br_/.0102)**2, 0, 1)); r = np.where(btn > .5, .30, r)
                # hem, cuff and collar-top topstitching
                h = h+.12e-3*stitch(yy-(hem+.018), x+z)
                hq_ = k.head_mm(p); tl = info['top_line'](p); h = h+.12e-3*stitch((hq_[:, 1]-(tl-7.))*k.hd.s/1000., x+z)
                ta = np.where(x >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); cuffm = (ta > 1.6) & (ta < 2.1)
                h = h-.25e-3*gs((ta-1.76)/.008, 1)*cuffm+.1e-3*stitch((ta-1.80)*.25, x+yy)*cuffm
                # pocket flap outlines
                for (xc, yc, hw_, hh_) in info['pk']:
                    e = np.maximum(np.abs(x-xc)-hw_, np.abs(yy-yc)-hh_); inside = e < 0; fy = yc+hh_-.010
                    ef = np.maximum(np.abs(x-xc)-(hw_+.004), np.abs(yy-fy)-.017)
                    h = h+.10e-3*stitch(e+.005, x+yy)*inside*(z > .02)+.10e-3*stitch(ef+.004, x+yy)*(ef < 0)*(z > .02)
                    ol = (gs((e+.0008)/.0016, 1)+.8*gs((yy-(fy-.019))/.0022, 1)*(np.abs(x-xc) < hw_+.004))*(z > .02)      # seam and flap shadow in the colour too
                    c = c*(1-.45*np.clip(ol, 0, 1)[:, None]); c = c*(1+.10*((ef < 0)*(z > .02))[:, None])
                    AO_ = 1-.35*gs((e-.0005)/.0025, 1)*(z > .02)-.40*gs((yy-(fy-.019))/.004, 1)*(np.abs(x-xc) < hw_)*(z > .02)
                    AO[np.where(m)[0]] *= np.clip(AO_, .3, 1)
                # a contact shadow either side of the bandolier, so the strap reads against the coat
                dsb, _ = __import__('costume')._seg_dist(p, info['strap']); wsb = .029*info['sc']
                shb = gs((dsb-(wsb+.002))/.0045, 1)*(dsb > wsb); c = c*(1-.40*shb[:, None]); AO[np.where(m)[0]] *= 1-.35*shb
                # back vent and slit edges darker; hem dirt; wear on the shoulders
                dirt = ss(hem+.10, hem, yy)*np.clip(.5+.5*g2, 0, 1); c = c*(1-.08*dirt[:, None])+lin('#4a4438')*.05*dirt[:, None]
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'leather':
                c, h, r = paint_material(LEATHER, strapc, p, nn, wear=.35, seed=5)
                onb = np.abs(yy-yb) < .03; h = h+.10e-3*stitch(np.abs(yy-yb)-.016, x+z)*onb
                ds_, ts_ = __import__('costume')._seg_dist(p, info['strap']); w_ = .029*info['sc']; ons = (ds_ < w_+.003) & ~onb
                st_ = stitch(np.abs(ds_-(w_-.0050)), ts_*.5)*ons; edge = ss(w_-.0055, w_-.0010, ds_)*ons      # light thread and worn, lighter edges
                c = c*(1-.85*st_[:, None])+lin('#9a9c96')*.85*st_[:, None]; c = c*(1+1.1*edge[:, None]); h = h+.12e-3*st_-.15e-3*edge
                r = np.where(ons, r-.12, r)                                                                      # oiled leather: a touch glossier than the coat
                # pencils / chalk
                for i, (a_, b_) in enumerate(info['pen']):
                    d = b_-a_; t = np.clip(((p-a_)@d)/(d@d), 0, 1); dd = length(p-a_-t[:, None]*d); sel = dd < .007
                    if i < 2:
                        col_ = np.where((t > .93)[:, None], graphite, np.where((t > .84)[:, None], wood, lin('#b84a2a' if i == 0 else '#3a5a7a')))
                    else: col_ = np.tile(chalk, (len(p), 1))*(1+.08*g2[:, None])
                    c = np.where(sel[:, None], col_, c); r = np.where(sel, .7, r)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'cans':
                c = steel*(1+.10*g2[:, None]); r = .34+.12*np.clip(g2, 0, 1)
                brush = np.sin(q[:, 1]*7.+g1*.6)*.5+.5; h = .004e-3*brush
                for (cc, ax, _) in info['cans']:
                    t = (p-cc)@ax; rr = length(p-cc-t[:, None]*ax[None]); near = rr < info['can_r']+.004
                    cap = near & (t > info['can_h']-.003); c = np.where(cap[:, None], orange*(1+.08*g2[:, None]), c); r = np.where(cap, .42, r)
                    lab = near & (np.abs(t+.006) < .014) & ~cap; c = np.where(lab[:, None], lin('#d8d2c2')*(1+.06*g1[:, None]), c); r = np.where(lab, .65, r)
                    h = h-.25e-3*gs((t-(info['can_h']-.004))/.0008, 1)*near
                bc, bn, bR = info['buckle']; bm = length(p-bc) < .05; c = np.where(bm[:, None], brass*(1+.12*g2[:, None]), c); r = np.where(bm, .28, r)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'launcher':
                el, fd, Lf, out, off, dr, muz_a, muz_b, boss_c = info['launcher']; t = (p-el)@fd/Lf
                c = steel*(.95+.10*g2[:, None]); brush = np.sin(t*Lf*2400.+g1)*.5+.5; r = .30+.10*brush+.08*np.clip(g3, 0, 1); h = .003e-3*brush
                # rivet rows along both ends of the drum
                ang = np.arctan2(((p-el)@nrm(np.cross(fd, out))), ((p-el)@out)-off)
                for tr in (.14, .82):
                    rv = gs((t-tr)*Lf/.0022, 1)*(np.cos(ang*14) > .80); h = h+.45e-3*rv
                    h = h-.18e-3*gs((t-tr-.03)*Lf/.0008, 1)
                grap = (t > 1.0) | (length(p-muz_b) < .045) & ((p-muz_b)@fd > -.045) & (length((p-muz_b)-((p-muz_b)@fd)[:, None]*fd[None]) > .0185)
                c = np.where(grap[:, None], brass*(1+.15*g2[:, None]), c); r = np.where(grap, .26, r)
                muz = (np.abs((p-muz_b)@fd) < .006) & ~grap; c = np.where(muz[:, None], orange*(.8+.1*g1[:, None]), c)
                grime = ss(.4, 1., g3)*.25; c = c*(1-grime[:, None])
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'shield':
                hc, hR = info['shieldf']; lq = (p-hc)@hR
                c = slat*(.95+.08*g2[:, None]); r = .26+.10*np.clip(g2, 0, 1)
                sl = np.abs(((lq[:, 0]+.2)/.012) % 1-.5); h = -.22e-3*ss(.12, .02, sl)*(np.abs(lq[:, 1]) < .058)      # folded slat edges
                rail = np.abs(lq[:, 1]) > .060; c = np.where(rail[:, None], steel*.75, c); r = np.where(rail, .38, r)
                band = np.abs(lq[:, 2]) > .03; c = np.where(band[:, None], lin('#3a3d40'), c); r = np.where(band, .5, r)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'gloves':
                c, h, r = paint_material(LEATHER, glove, p, nn, wear=.25, seed=7); C[m] = c*1.0; H[m] = h; R[m] = r-.05
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, trous, p, nn, seed=9); C[m] = c; H[m] = h; R[m] = r
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, bootc, p, nn, wear=.4, seed=11)
                sole = ss(.024, .019, yy); c = c*(1-sole[:, None])+lin('#2a2928')*sole[:, None]; r = np.where(sole > .5, .8, r)
                # laces: crosses up the front of the shin and instep
                fr = (z > .02) & (yy > .05) & (yy < info['boot_top']); ax_ = np.abs(np.abs(x)-np.abs(k.bone('foot_L')[0]))
                lace = gs(np.abs((yy*120) % 1-.5)/.12, 1)*ss(.012, .006, ax_)*fr; h = h+.35e-3*lace; c = c*(1-.4*lace[:, None])+lin('#3a3a3a')*.4*lace[:, None]
                C[m] = c; H[m] = h-.15e-3*gs((yy-.024)/.0012, 1); R[m] = r
            elif nm == 'turtleneck':
                c, h, r = paint_material(FABRIC, knit, p, nn, seed=13); nz = k.bone('neck')[2]
                rib = np.sin(np.arctan2(x, z-nz)*44.); h = h+.18e-3*rib; c = c*(1+.06*rib[:, None]); C[m] = c; H[m] = h; R[m] = .82
            elif nm == 'wisps':
                hc_ = lin(spec.get('hair', {}).get('color', '#8a8a88')); qh = k.head_mm(p)-info['bun_c']; onb = length(qh) < 34.
                c, h, r = paint_material(HAIRVOL, hc_, p, nn, wear=V(0, -1., 0))
                c2, h2, r2 = paint_material(HAIRVOL, hc_*1.05, p, nn, wear=V(0, 0, 1.))        # the coil: strands wound round the bun
                ang = np.arctan2(qh[:, 1], qh[:, 0]); rr_ = np.hypot(qh[:, 0], qh[:, 1]); grv = .5+.5*np.cos(2*np.pi*(rr_/6.5-ang/(2*np.pi)))
                st = np.sin((ang*rr_)*1.9+noise(qh, .6, 5)*3.); c2 = c2*(.80+.25*grv[:, None])*(.92+.1*st[:, None]); h2 = .05e-3*st
                C[m] = np.where(onb[:, None], c2, c); H[m] = np.where(onb, h2, h); R[m] = np.where(onb, .5, r)
            elif nm == 'glasses':
                qm = k.head_mm(p); dc = np.min(np.stack([__import__('costume')._seg_dist(qm, Cm)[0] for Cm in info['cord_mm']], 1), 1)
                cord = (dc < 1.6) & (qm[:, 1] < -10.)
                C[m] = np.where(cord[:, None], lin('#1a1a1c')*(1+.1*g2[:, None]), steel*(1.05+.05*g2[:, None])); H[m] = 0; R[m] = np.where(cord, .75, .16)
            elif nm == 'hardware':
                kk = length(p-info['kc']) < .07; c = np.where(kk[:, None], keyc*(1+.12*g2[:, None]), brass*(1+.12*g2[:, None])); C[m] = c; R[m] = .27+.1*np.clip(g2, 0, 1)
            else:
                c, h, r = paint_material(FABRIC, knit, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
