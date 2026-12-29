"""Staccato (Jun Park), costume A "Session": a cropped, oversized copper-satin bomber with puffy sleeves, black rib collar,
cuffs and hem, worn open over a black ribbed tank; wide-leg black cargo trousers that flare at the ankle; chunky white
high-tops; taped hands; copper headphones round the neck; a tiny brass metronome on a chain; two chrome drumsticks held in
the fists; a bleached top knot on a shaved head. Sheet: docs/art/fighters/staccato.md. Body metres, +x is his LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, RUBBER, HAIRVOL, _seg_dist
from sdf import V, nrm, ss, gs, smin, smax, length, Fn, Union, Capsule, Ellipsoid, RBox, Sphere
from limbs import Torso, Limb
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.71; hs = k.hd.s/1000.
    hy = lambda p: k.head_mm(p)[:, 1]
    side_t = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
    side_d = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[1], k.arm_t(p, -1)[1])
    # ---------------------------------------------------------------- bomber: cropped, oversized, open front
    hem0 = y['navel']-.020; hem1 = hem0+.055                                               # rib hem band
    def arm_reg(p, t0, t1, dmax=.17):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .03) & (d < dmax), np.maximum(t0-t, t-t1)*.25, 1.))
        return o
    tor = k.torso(bottom=hem0, neck_mm=-160., armhole=1.0)
    def jreg(p): return np.minimum(tor(p), arm_reg(p, -.2, 1.965))
    def jth(p):
        ta = side_t(p); arm = (side_d(p) < .16) & (ta > .15)
        puff = .012+.010*ss(.2, 1.3, ta)+.0045*np.sin(np.clip(ta, 0, 2)*np.pi*3.2)**2         # sleeves balloon toward the forearm, soft bunches
        cuff = ss(1.80, 1.85, ta); sl = puff*(1-cuff)+.0055*cuff
        body = .0130-.0070*ss(hem1, hem1-.012, p[:, 1])                                         # bloused body over a tight hem band
        col = ss(-200., -185., hy(p))*.0005
        return np.where(arm, sl, body)+col
    hull = Torso([(hem0-.01, .136*sc, .085*sc, -.098*sc, 2.3), (1.16*sc, .142*sc, .092*sc, -.103*sc, 2.4), (1.25*sc, .158*sc, .100*sc, -.106*sc, 2.6),
                  (1.31*sc, .168*sc, .098*sc, -.108*sc, 2.7), (1.37*sc, .170*sc, .085*sc, -.102*sc, 2.6)])
    def gap(p):                                                                              # the open front: wider at the chest, zipped at the hem
        yy = p[:, 1]; w = .012+.030*ss(hem1, hem1+.14, yy)+.012*ss(1.25*sc, 1.36*sc, yy)
        return np.maximum.reduce([np.abs(p[:, 0])-w, .03-p[:, 2], hem1+.02-yy])
    def collar(p):                                                                           # rib collar round the neck
        q = k.head_mm(p); r = np.maximum(f(p)-.0085, np.maximum(q[:, 1]-(-168.), -212.-q[:, 1])); return r
    def jacket_f(p):
        fb = f(p); u = smin(fb-jth(p), hull(p)-.012, .016); u = np.maximum(u, jreg(p))
        u = np.minimum(u, collar(p)); u = np.maximum(u, -gap(p)); return u
    jacket = Fn(jacket_f)
    # ---------------------------------------------------------------- tank top (seen in the open front)
    tank = k.layer(k.torso(bottom=y['waist']-.04, neck_mm=-205., armhole=.92), .0016)
    # ---------------------------------------------------------------- wide-leg cargo trousers (a tube per leg, joined at the seat)
    tubes = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        hp, kn, an = k.bone('thigh_'+sd), k.bone('calf_'+sd), k.bone('foot_'+sd); fl = an.copy(); fl[1] = .030
        Ltot = length((kn-hp)[None])[0]+length((an-kn)[None])[0]+length((fl-an)[None])[0]; sk = length((kn-hp)[None])[0]/Ltot; sa = sk+length((an-kn)[None])[0]/Ltot
        axis = [hp+V(0, .03, 0), kn, an, fl]; st = []
        from costumes.gravel_saint import _ray_radius
        for sf, a0, b0 in [(0, .100, .100), (.10, .096, .094), (.22, .092, .090), (.62*sk, .088, .088), (.82*sk, .086, .086), (sk, .083, .085), ((sk+sa)/2, .090, .089), (sa, .108, .104), (1, .118, .112)]:
            if sf <= sk+1e-6:                                            # the hips and thighs: as wide as the body there, plus ease (no step under the seat)
                c = axis[0]+(axis[1]-axis[0])*(sf/sk); r = _ray_radius(f, c, np.array([[s_, 0, 0], [-s_, 0, 0], [0, 0, 1], [0, 0, -1.]]), .26); r[1] = min(r[1], abs(c[0])-.003)
                a = max(a0*sc, (r[0]+r[1])/2+.014); b = max(b0*sc, (r[2]+r[3])/2+.014); st.append((sf, a, b, -s_*(r[0]-r[1])/2, (r[2]-r[3])/2))
            else: st.append((sf, a0*sc, b0*sc, 0., 0.))
        tubes.append(Limb(axis, V(0, 0, 1), st, cap0='flat', cap1='flat'))
    waist_t = y['waist']-.01; hemT = .046
    pk = []                                                                                  # cargo pockets on the outer thighs
    for s_, sd in ((1, 'L'), (-1, 'R')):
        hp, kn = k.bone('thigh_'+sd), k.bone('calf_'+sd); c = hp+(kn-hp)*.58; pk.append((c, s_))
    def trous_f(p):
        fb = f(p); seat = np.maximum(fb-.0055, np.maximum(p[:, 1]-waist_t, y['crotch']-.06-p[:, 1]))
        yy = p[:, 1]; dz = .0
        def folded(T, sx):
            hp = k.bone('thigh_'+('L' if sx > 0 else 'R')); an_ = np.arctan2((p[:, 0]-hp[0])*sx, p[:, 2]-hp[2])
            depth = .0020+.0060*ss(y['knee']+.10, .10, yy)                          # deep vertical folds, deepest at the flare
            fold = np.abs(np.sin(an_*3.5+.6*noise(p*1000, 90., 7)+sx))*2.-1.
            return T(p)+depth*fold*ss(y['crotch'], y['crotch']-.10, yy)
        tt = np.minimum(folded(tubes[0], 1), folded(tubes[1], -1)); u = smin(seat, tt, .05)
        for c, s_ in pk:                                                                    # bellows pocket: a raised box on the outside of the thigh
            q = p-c; box = np.maximum.reduce([np.abs(q[:, 1])-.085*sc, np.abs(q[:, 2])-.055*sc, .060*sc-q[:, 0]*s_])
            u = np.minimum(u, np.maximum(tt-.010, box))
        hemy = hemT+.040*ss(-.02, .10, p[:, 2]-k.bone('foot_L')[2])                         # the hem breaks over the shoe: higher over the instep, low at the heel
        return np.maximum(u, np.maximum(p[:, 1]-waist_t, hemy-p[:, 1]))
    trousers = Fn(trous_f)
    # ---------------------------------------------------------------- chunky white high-tops
    top = y['ankle']+.085
    def shoe_f(p):
        yy = p[:, 1]; fb = f(p); xx = np.abs(p[:, 0])
        upper = np.maximum(fb-.0085-.004*ss(top-.03, top, yy), np.maximum(yy-top, xx-.30))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(yy, .036), p[:, 2]])-.0115, yy-.034); sole = np.maximum(sole, -yy)
        return smin(upper, sole, .004)
    shoes = Fn(shoe_f)
    # ---------------------------------------------------------------- tape on the hands: palm, back and the first two finger bones
    tips = [S.tips[s+fn] for s in 'LR' for fn in ('thumb', 'index', 'middle', 'ring', 'pinky')]
    def tape_reg(p):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .25) & (d < .26), (1.93-t)*.25, 1.))
        dt = np.min(np.stack([length(p-tp) for tp in tips], 1), 1); return np.maximum(o, .021-dt)
    tape = k.layer(tape_reg, .0017)
    # ---------------------------------------------------------------- drumsticks in the fists (hand space: +x fingers, +y back, +z thumb)
    Rh = B['hand'][3]; hk = B['hand'][1]
    def stick_pts(sx):
        wr = k.bone('hand_L'); g = wr+Rh@V(.080, -.024, .002); ax = nrm(.64*Rh[:, 2]+.77*Rh[:, 0])
        a, b = g-ax*.075*sc, g+ax*.335*sc
        if sx < 0: a = a*V(-1, 1, 1); b = b*V(-1, 1, 1)
        return a, b
    sticks = []
    for sx in (1, -1):
        a, b = stick_pts(sx); d = nrm(b-a)
        sticks.append(Union([Capsule(a, b-d*.012, .0095*sc, .0068*sc), Ellipsoid(b-d*.008, (.0080, .0080, .0080)), Capsule(a, a+d*.012, .0098*sc, .0096*sc)], k=.003))
    # ---------------------------------------------------------------- headphones round the neck
    yn = y['neck']+.012; nz = k.bone('neck')[2]
    cups = []; ends = []; cupc = []; cupax = []
    for s_ in (1, -1):                                                                   # cups rest on the collarbones at the front of the neck
        x_ = s_*.080*sc; yc_ = y['neck']-.008; c = V(x_, yc_, k.front_z(x_, yc_)+.031); ax = nrm(V(s_*.62, .50, .80))   # turned out: reads as a cup, not a button
        cups.append(k.cyl(c-ax*.004, c+ax*.024, .038*sc, .033*sc))                      # shell, facing out
        cups.append(k.cyl(c-ax*.017, c-ax*.002, .035*sc, .028*sc))                      # pad, facing the body
        up = nrm(V(0, 1, 0)-ax*ax[1]); ends.append(c+up*.030*sc-ax*.004); cupc.append(c); cupax.append(ax)
    hb = [ends[0], V(.078*sc, y['neck']+.030, nz+.020), V(.060*sc, y['neck']+.040, k.back_z(.06*sc, y['neck']+.04)-.014), V(0, y['neck']+.044, k.back_z(0, y['neck']+.044)-.016),
          V(-.060*sc, y['neck']+.040, k.back_z(-.06*sc, y['neck']+.04)-.014), V(-.078*sc, y['neck']+.030, nz+.020), ends[1]]
    from costume import _poly
    hbp = _poly(hb, 50)
    def hband(p): d, _ = _seg_dist(p, hbp); return d-.0070
    phones = Union(cups+[Fn(hband, hbp.min(0)-.02, hbp.max(0)+.02)], k=.004)
    ph_lo, ph_hi = np.minimum(hbp.min(0), np.min(cupc, 0))-.06, np.maximum(hbp.max(0), np.max(cupc, 0))+.06
    # ---------------------------------------------------------------- metronome on a chain
    yc = y['shoulder']-.125*sc; zc = k.front_z(0, yc)+.006
    ch = [V(.045, y['neck']+.02, -.035), V(.060, y['neck']-.005, .010), V(.038, yc+.06, zc-.004), V(0, yc+.026, zc+.004), V(-.038, yc+.06, zc-.004), V(-.060, y['neck']-.005, .010),
          V(-.045, y['neck']+.02, -.035), V(0, y['neck']+.03, -.075), V(.045, y['neck']+.02, -.035)]
    chp = k.path(ch, 70, .0035)
    def chain(p): d, _ = _seg_dist(p, chp); return d-.0017
    mc = V(0, yc, zc+.006); mR = k.frame(V(0, 0, 1))
    body_box = RBox(mc, (.015, .025, .009), .002, mR)
    pyr = Fn(lambda p: np.maximum(body_box(p), np.abs(p[:, 0]-mc[0])-(.016-(p[:, 1]-mc[1]+.025)*.22)), mc-.04, mc+.04)   # tapers to the top
    metro = Union([Fn(chain, chp.min(0)-.01, chp.max(0)+.01), pyr, Capsule(mc+V(0, .025, 0), mc+V(0, .031, 0), .0035, .0035)], k=.0015)
    # ---------------------------------------------------------------- bleached top knot (head millimetres): a combed-up crown and the knot
    Fc = B['face']; base = Fc.base if hasattr(Fc, 'base') else Fc.field
    kc = V(0., 142., -28.)                                                                  # knot centre: on the crown, a little back
    def hair_mm(q):
        b = base(q); lv = q[:, 1]+.22*q[:, 2]            # the bleached crown: a clean border all round
        th = 3.2+4.0*ss(85., 112., q[:, 1]); crown = np.maximum(b-th, -(b+1.5)); crown = smax(crown, (84.-lv)*.6, 1.2)
        qq = q-kc; knot = Ellipsoid(V(0, 0, 0), (29., 23., 27.), (0., 0., .18))(qq)
        tie = Capsule(V(0, -24, 0), V(0, -10, 0), 9.5, 10.5)(qq)
        rise = Capsule(V(0, -34, 2), V(0, -16, 0), 14., 10.)(qq)                     # hair gathered up into the knot
        knot = smin(knot, rise, 5.)
        return smin(smin(crown, knot, 6.), tie, 3.)
    hair = Fn(lambda p: hair_mm(k.head_mm(p))*hs)
    hr_lo, hr_hi = k.from_head_mm(V(-80, 30, -110)), k.from_head_mm(V(80, 180, 80))
    # ---------------------------------------------------------------- silver ring through the left lower lip (the ear hoops come from the sheet's jewellery)
    xl = 11.; yl = .5*(Fc.mouthline(np.array([xl]))[0]+Fc.lipdn(np.array([xl]))[0])-1.5
    zs_ = np.arange(130., 60., -.25); fz_ = Fc.field(np.c_[np.full(len(zs_), xl), np.full(len(zs_), yl), zs_]); zl = zs_[np.argmax(fz_ < 0)]
    lr_c = V(xl, yl+1.0, zl-2.2); lr_ring = k.ring(lr_c, V(1., 0, 0), 4.6, .75)
    lipring = Fn(lambda p: lr_ring(k.head_mm(p))*hs)
    lr_lo, lr_hi = k.from_head_mm(lr_c-12.), k.from_head_mm(lr_c+12.)
    # ---------------------------------------------------------------- parts
    keep_out = lambda p: f(p) > -.002
    jb = jacket
    parts = [
        Part('bomber', jacket, (-.62, hem0-.02, -.22), (.62, k.from_head_mm(V(0, -160, 0))[1], .22), .0018, 6000, CLOTH, keep=keep_out),
        Part('tank', tank, (-.25, y['waist']-.06, -.16), (.25, y['shoulder']+.06, .16), .0022, 450, FABRIC, keep=lambda p: (f(p) > -.002) & (jacket(p) > -.001)),
        Part('trousers', trousers, (-.32, hemT-.01, -.22), (.32, waist_t+.02, .22), .0020, 4200, FABRIC, keep=keep_out),
        Part('shoes', shoes, (-.25, -.004, -.14), (.25, top+.02, .32), .0018, 1500, LEATHER, keep=None),
        Part('tape', tape, (-.75, .70, -.20), (.75, 1.12, .30), .0010, 1000, FABRIC, keep=None),
        Part('stickL', sticks[0], np.minimum(*stick_pts(1))-.02, np.maximum(*stick_pts(1))+.02, .0009, 300, METAL, rigid='hand_L', keep=None),
        Part('stickR', sticks[1], np.minimum(*stick_pts(-1))-.02, np.maximum(*stick_pts(-1))+.02, .0009, 300, METAL, rigid='hand_R', keep=None),
        Part('phones', phones, ph_lo, ph_hi, .0011, 1250, METAL, rigid='neck', keep=keep_out),
        Part('metronome', metro, chp.min(0)-.05, chp.max(0)+.05, .0008, 600, METAL, rigid='spine3', keep=keep_out),
        Part('topknot', hair, hr_lo, hr_hi, .0011, 900, HAIRVOL, rigid='head', keep=None),
        Part('lipring', lipring, np.minimum(lr_lo, lr_hi), np.maximum(lr_lo, lr_hi), .0004, 160, METAL, rigid='lipL', keep=None),
    ]
    regions = dict(bomber=jreg, legs=k.legs(top=waist_t-.01, bottom=top-.01), shoes=k.feet(top=top))
    info = dict(cupc=cupc, cupax=cupax, k=k, hem0=hem0, hem1=hem1, gap=gap, pk=pk, top=top, sticks=[stick_pts(1), stick_pts(-1)], mc=mc, hbp=hbp, kc=kc, tubes=tubes)
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props
    satin = lin(cov.get('cropped bomber', {}).get('color', '#b8663a')); black = lin('#1b1b1e'); rib = lin('#5a2e16'); white = lin(cov.get('high-tops', {}).get('color', '#ecebe6'))
    tapec = lin(cov.get('hand tape', {}).get('color', '#e6e2d8')); chrome = lin(prp.get('drumsticks x2', {}).get('color', '#d8dde0')); copper = lin('#b8663a')
    brass = lin(prp.get('metronome on chain', {}).get('color', '#b08a3c')); hairc = lin(spec.get('hair', {}).get('color', '#e6d3a0')); roots = lin(spec.get('hair', {}).get('roots', '#1a120c'))
    hem0, hem1 = info['hem0'], info['hem1']

    def stitch(d, along, w=.0006, gap=.004): return gs(d/w, 1.)*(np.sin(along*2*np.pi/gap) > -.2)

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'bomber':
                c, h, r = paint_material(CLOTH, satin, p, nn, seed=2)
                slide = np.clip(.5+.9*fbm(q, 7.), 0, 1); c = c*(.88+.20*slide[:, None]); r = .30+.12*(1-slide)              # satin: smooth, sliding sheen
                ta = np.where(x >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); dd = np.where(x >= 0, k.arm_t(p, 1)[1], k.arm_t(p, -1)[1])
                hq = k.head_mm(p)[:, 1]
                ribm = np.clip(ss(hem1+.004, hem1-.002, yy)*(dd > .15)+ss(1.80, 1.84, ta)*(dd < .16)*(ta < 2.3)+ss(-190., -186., hq), 0, 1)
                ribg = np.sin(np.arctan2(x, z+.01)*.15*2*np.pi/.0028)                        # ribs: vertical round the body,
                for s_, sd in ((1, 'L'), (-1, 'R')):                                           # along the arm at the cuffs
                    el, wr = k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el); r0 = nrm(np.cross(fd, V(0, 0, 1))); r1 = np.cross(fd, r0)
                    qa = p-el; ca = np.arctan2(qa@r1, qa@r0); sel = (x*s_ > .2)
                    ribg = np.where(sel, np.sin(ca*.045*2*np.pi/.0028), ribg)
                c = c*(1-ribm[:, None])+rib*(1+.10*g2[:, None])*ribm[:, None]; r = r*(1-ribm)+.78*ribm; h = .02e-3*g3*(1-ribm)+ribm*.25e-3*ribg
                # zip teeth along both front edges, a welt pocket on each front, a utility pocket on the left sleeve, seam lines
                gp = info['gap'](p); edge = gs((gp+.004)/.003, 1)*(z > .03)*(yy > hem1)
                teeth = edge*(np.sin(yy*2*np.pi/.003) > 0); c = c*(1-.85*edge[:, None])+V(.03, .03, .032)*edge[:, None]+teeth[:, None]*V(.25, .18, .12)
                h = h+.25e-3*teeth; r = np.where(edge > .5, .35, r)
                for s_ in (1, -1):
                    wl = np.abs((x-s_*.095)+(yy-(hem1+.075))*s_*.35)-.0012; pw = (np.abs(yy-(hem1+.075)) < .055)*(z > .03)*(x*s_ > .05)
                    h = h-.25e-3*gs(wl/.0012, 1)*pw
                up = (x > 0)*(dd < .16)*(np.abs(ta-.38) < .10)*(z > -.02); h = h-.18e-3*gs((np.abs(ta-.38)-.09)/.002, 1)*up
                h = h-.15e-3*gs((ta-.06)/.004, 1)*(dd < .17)                                   # dropped shoulder seam
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'tank':
                c, h, r = paint_material(FABRIC, black, p, nn, seed=4); h = h+.12e-3*np.sin(x*2*np.pi/.0025); C[m] = c; H[m] = h; R[m] = .75
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, black, p, nn, seed=6)
                for cc, s_ in info['pk']:
                    qq = p-cc; e = np.maximum(np.abs(qq[:, 1])-.085, np.abs(qq[:, 2])-.065); on = (qq[:, 0]*s_ > 0)
                    h = h+.12e-3*stitch(e+.006, yy+z)*on-.30e-3*gs((qq[:, 1]-.060)/.0015, 1)*on*(np.abs(qq[:, 2]) < .068)
                    AO[np.where(m)[0]] *= 1-.3*gs((e-.001)/.004, 1)*on
                fold = gs(np.sin(yy*55.+fbm(q, 40.)*2.)*1., .35)*ss(.30, .06, yy)*.5; h = h-.25e-3*fold     # stacked folds at the flare
                c = c*(1-.10*ss(.10, .03, yy)[:, None]*np.clip(.6+g2, 0, 1)[:, None])
                C[m] = c*1.05; H[m] = h; R[m] = r
            elif nm == 'shoes':
                c, h, r = paint_material(LEATHER, white, p, nn, wear=.15, seed=8)
                sole = ss(.036, .030, yy); stripe = gs((yy-.019)/.003, 1)
                c = c*(1-sole[:, None])+lin('#e4e0d4')*sole[:, None]*(1+.05*g1[:, None]); c = c*(1-.55*stripe[:, None]*sole[:, None]); r = np.where(sole > .5, .70, .45+.1*g2)
                lace = (z > .03)*(yy > .055)*(yy < info['top'])*gs(np.abs((yy*110) % 1-.5)/.13, 1)*ss(.014, .007, np.abs(np.abs(x)-np.abs(k.bone('foot_L')[0])))
                c = c*(1-.25*lace[:, None]); h = h+.35e-3*lace
                scuff = np.clip(fbm(q, 6.)*1.3-.35, 0, 1)*ss(.08, .02, yy); c = c*(1-.25*scuff[:, None])
                C[m] = c; H[m] = h-.12e-3*gs((yy-.036)/.0012, 1); R[m] = r
            elif nm == 'tape':
                # strips about 19 mm wide wound diagonally round the hand and knuckles: a shadowed edge where each turn overlaps the last
                sd_ = np.sign(x); u_ = (np.abs(x)*.70+yy*.55+z*sd_*.45)/.019; fr_ = u_ % 1.
                edge = gs((fr_-.0)/.06, 1)+gs((fr_-1.)/.06, 1); lip = ss(.10, .0, fr_)
                c = tapec*(.97+.04*g2[:, None])*(1-.28*edge[:, None]); c = c*(1-.06*np.clip(fbm(q, 6.), 0, 1)[:, None])
                h = .30e-3*lip-.10e-3*edge+.01e-3*g3; AO[np.where(m)[0]] *= 1-.35*edge
                C[m] = c; H[m] = h; R[m] = .80
            elif nm in ('stickL', 'stickR'):
                a, b = info['sticks'][0 if nm == 'stickL' else 1]; d = b-a; t = np.clip(((p-a)@d)/(d@d), 0, 1)
                c = chrome*(1+.04*g2[:, None]); dent = np.clip(fbm(q, 3.)*1.6-.4, 0, 1)*ss(.80, .97, t); c = c*(1-.35*dent[:, None])
                grip = ss(.30, .26, t); c = c*(1-.15*grip[:, None])
                C[m] = c; H[m] = -.05e-3*dent+.02e-3*grip*np.sin(t*900); R[m] = .10+.25*dent+.18*grip
            elif nm == 'phones':
                hbp = info['hbp']; db, _ = _seg_dist(p, hbp); bandm = db < .009
                pad = np.zeros(len(p), bool)
                for c0, ax in zip(info['cupc'], info['cupax']):
                    pad |= ((p-c0)@ax < -.0015) & (length(p-c0) < .06)
                c = np.where(pad[:, None], lin('#121214')*(1+.10*g2[:, None]), copper*(1+.10*g2[:, None])); c = np.where(bandm[:, None], lin('#161618'), c)
                face = np.zeros(len(p)); ringm = np.zeros(len(p)); grv = np.zeros(len(p))
                for c0, ax in zip(info['cupc'], info['cupax']):                                   # outer face: gunmetal cap inside a polished ring
                    q_ = p-c0; a_ = q_@ax; rr = length(q_-a_[:, None]*ax[None]); on_ = (a_ > .014) & (length(q_) < .06)
                    face = np.maximum(face, ss(.0215, .0195, rr)*on_); ringm = np.maximum(ringm, gs((rr-.0245)/.0022, 1)*on_); grv = np.maximum(grv, gs((rr-.0205)/.0012, 1)*on_)
                c = c*(1-face[:, None])+lin('#2c2d31')*face[:, None]; c = c*(1+.9*ringm[:, None])
                C[m] = c; H[m] = .02e-3*g3*pad-.15e-3*grv; R[m] = np.where(pad | bandm, .62, np.where(face > .5, .45, .28-.12*ringm))
            elif nm == 'metronome':
                mc = info['mc']; near = length(p-mc) < .035; c = np.where(near[:, None], brass*(1+.12*g2[:, None]), lin('#a08a5a')*(1+.15*g1[:, None]))
                arm = near & (np.abs(p[:, 0]-mc[0]) < .0012) & (p[:, 2] > mc[2]+.005); c = np.where(arm[:, None], lin('#2a2420'), c)
                C[m] = c; R[m] = .30
            elif nm == 'lipring':
                C[m] = chrome*(1.02+.04*g2[:, None]); H[m] = 0; R[m] = .12
            elif nm == 'topknot':
                qh = k.head_mm(p); kc = info['kc']; toward = nrm(kc[None]-qh)                                      # strands run up into the knot
                c, h, r = paint_material(HAIRVOL, hairc, p, nn, wear=toward)
                dark = ss(84., 80., qh[:, 1]+.22*qh[:, 2])*.6; c = c*(1-dark[:, None])+roots*dark[:, None]
                C[m] = c; H[m] = h; R[m] = r
            else:
                c, h, r = paint_material(FABRIC, black, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
