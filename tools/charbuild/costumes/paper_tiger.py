"""Paper Tiger (Wen Liu), costume A "Counterfeit": a sharp ivory suit in paper-weight cotton, the jacket with peaked folded
points on the shoulders, narrow lapels over a black high-collared shirt and a crisp network of fold lines; the coat-tails
folded into a stiff accordion fan of pleats behind the hips with sharp alternating points; wide trousers with a knife
crease, cropped on the angle above the ankle; black flat shoes; an open handcuff dangling from the left wrist on a short
chain; paper cranes in the breast pocket and tucked into the hair over the right ear; a razor-straight black chin-length
bob with a heavy blunt fringe; and the gag accordion springing out of her right fist with a folded paper fist on the end.
Sheet: docs/art/fighters/paper_tiger.md. Body metres, +x is her LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, HAIRVOL, _seg_dist
from sdf import V, nrm, ss, gs, smin, smax, length, Fn, Union, Capsule, Ellipsoid, RBox, frame_from
from limbs import Limb
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.68; hs = k.hd.s/1000.
    hy = lambda p: k.head_mm(p)[:, 1]
    side_t = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
    def arm_reg(p, t0, t1, dmax=.16):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .03) & (d < dmax), np.maximum(t0-t, t-t1)*.25, 1.))
        return o
    # ---------------------------------------------------------------- jacket: V front over the shirt, narrow lapels, folded shoulder points
    y_hem = y['pelvis']-.06; y_btn = y['waist']+.02; y_v = y['shoulder']-.02
    jtor = k.torso(bottom=y_hem, neck_mm=-150., armhole=1.0)
    jreg = lambda p: np.minimum(jtor(p), arm_reg(p, -.2, 1.93))
    def wv(yy): return .006+.072*sc*np.clip((yy-y_btn)/(y_v-y_btn), 0, 1)                 # half-width of the V opening
    def vgap(p): return np.maximum.reduce([np.abs(p[:, 0])-wv(p[:, 1]), .02-p[:, 2], y_btn-p[:, 1]])
    def lapel(p):
        ax_ = np.abs(p[:, 0]); w = wv(p[:, 1])
        return np.maximum.reduce([w-ax_, ax_-(w+.030*sc), y_btn-p[:, 1], p[:, 1]-(y['chest']+.11*sc), .02-p[:, 2]])
    jth = lambda p: .0052+.0010*ss(1.80, 1.88, side_t(p))
    points = []
    for s_, sd in ((1, 'L'), (-1, 'R')):                                                     # folded points standing up off each shoulder
        sh = k.bone('upperarm_'+sd); top = V(sh[0]*1.02, y['shoulder']+.035*sc, sh[2]-.004)
        for (off, ln, wd, tilt) in ((V(s_*.008, -.006, 0), .062, .022, .70), (V(-s_*.022, .000, .006), .052, .019, .38), (V(-s_*.050, -.010, .010), .036, .016, .14)):
            c = top+off; ax = nrm(V(s_*tilt, 1., .05)); R_ = frame_from(V(0, 0, 1.), ax)
            def pt(p, c=c, R_=R_, ln=ln, wd=wd):                                                # a folded paper point: diamond section, a crisp ridge up the middle
                q = (p-c)@R_; u = np.clip(q[:, 1]/ln, 0, 1); w = wd*(1-u)+.0012
                ridge = .0075*(1-u)*np.clip(1-np.abs(q[:, 0])/w, 0, 1)+.0016
                return np.maximum.reduce([np.abs(q[:, 0])-w, np.abs(q[:, 2])-ridge, -q[:, 1]-.014, q[:, 1]-ln])
            points.append(Fn(pt, c-.07, c+.07))
    def jacket_f(p):
        fb = f(p); th = jth(p); rg = jreg(p)
        lo_ = p[:, 1] < y['waist']+.03                                                             # below the waist the skirts ride over the wide trousers
        if lo_.any(): fb = fb.copy(); fb[lo_] = np.minimum(fb[lo_], trous_f(p[lo_])+th[lo_]-.0050)
        u = np.maximum(fb-th, rg)
        u = np.minimum(u, np.maximum.reduce([fb-th-.0030, rg, lapel(p)]))
        return np.maximum(u, np.minimum(-vgap(p), fb+.004))                                   # the V is carved only down to the skin: a closed shell
    jacket = Union([Fn(jacket_f)]+points, k=.004)
    # ---------------------------------------------------------------- coat-tail fan of stiff accordion pleats behind the hips (rigid to the pelvis)
    yf = y['waist']-.015; zf0 = k.back_z(0, yf)-.012; R_f = .270*sc; NP = 9
    yb_ = np.linspace(yf-R_f*1.15, yf, 60); zb_ = np.array([min(k.back_z(xx, yy) for xx in np.linspace(-.15, .15, 7)*sc) for yy in yb_])
    zb_ = np.array([zb_[max(0, i-6):i+7].min() for i in range(len(zb_))])                    # the seat's furthest point, a little either way
    def fan_f(p):
        dx, dy = p[:, 0], p[:, 1]-yf; r = np.hypot(dx, dy); th = np.arctan2(dx, -dy)
        tri = np.abs(((th/np.pi*NP*1.6) % 2.)-1.)                                                # 0 at a valley, 1 at a ridge
        amp = .016*ss(.0, .10, r); zs = np.minimum(zf0-.012-.30*r, np.interp(p[:, 1], yb_, zb_)-.028)-amp*tri   # fans out behind, clear of the seat
        slope = np.sqrt(1.+.30**2+(amp*NP*1.6*2/np.pi/np.maximum(r, .02))**2)                     # |grad| of the height field, for a true distance
        d = np.abs(p[:, 2]-zs)/slope-.0022
        rim = R_f*(1.+.10*tri)                                                                   # sharp alternating points at the edge
        return np.maximum.reduce([d, r-rim, np.abs(th)-1.18, dy])                                  # hangs below the waist seam
    fan = Fn(fan_f)
    # ---------------------------------------------------------------- black shirt (high band collar in the V)
    stor = k.torso(bottom=y_btn-.03, neck_mm=-135., armhole=.9)
    shirt_reg = lambda p: np.maximum(stor(p), np.minimum(vgap(p)-.025, (-158.-hy(p))*hs))       # only where it shows: the V and the band collar
    shirt0 = k.layer(shirt_reg, lambda p: .0030+.0030*gs((hy(p)+142.)/8., 1))
    wings = []
    for s_ in (1, -1):                                                                         # the shirt collar's two points, lying open over the jacket's V
        a = k.from_head_mm(V(s_*42., -150., 0.)); a[2] = k.front_z(a[0], a[1])+.004
        b = V(s_*.050*sc, y_v-.035*sc, 0.); b[2] = k.front_z(b[0], b[1])+.010
        c = k.from_head_mm(V(s_*14., -160., 0.)); c[2] = k.front_z(c[0], c[1])+.006
        n_ = nrm(np.cross(b-a, c-a)); n_ = n_ if n_[2] > 0 else -n_
        def wing(p, a=a, b=b, c=c, n_=n_):
            d = np.full(len(p), -1e9)
            for p0, p1 in ((a, b), (b, c), (c, a)):
                e = nrm(p1-p0); o = np.cross(n_, e); ctr = (a+b+c)/3; o = o if (ctr-p0)@o < 0 else -o; d = np.maximum(d, (p-p0)@o)
            return smax(d, np.abs((p-a)@n_)-.0016, .001)
        wings.append(Fn(wing, np.minimum(np.minimum(a, b), c)-.03, np.maximum(np.maximum(a, b), c)+.03))
    shirt = Union([shirt0]+wings, k=.002)
    # ---------------------------------------------------------------- wide cropped trousers with a knife crease
    tubes = []; legc = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        hp, kn, an = k.bone('thigh_'+sd), k.bone('calf_'+sd), k.bone('foot_'+sd)
        tubes.append(Limb([hp+V(0, .03, 0), kn, an+V(0, .01, 0)], V(0, 0, 1), [(0, .088*sc, .092*sc), (.45, .080*sc, .084*sc), (1, .082*sc, .086*sc)], cap0='flat', cap1='flat'))
        legc.append((hp, kn, an))
    y_cr = y['ankle']+.075*sc
    def trous_f(p):
        fb = f(p); seat = np.maximum(fb-.0042, np.maximum(p[:, 1]-(y['waist']+.01), y['crotch']-.03-p[:, 1]))
        tt = np.minimum(tubes[0](p), tubes[1](p)); u = smin(seat, tt, .02)
        zl = np.where(p[:, 0] > 0, legc[0][2][2], legc[1][2][2])
        cut = (y_cr+.040*np.clip((p[:, 2]-zl)/.08, -1, 1)+.012*np.clip(np.abs(p[:, 0])/.15, 0, 1))-p[:, 1]   # hem on the angle: higher at the front
        return np.maximum.reduce([u, p[:, 1]-(y['waist']+.01), cut])   # hollow near the hem, then cut
    trousers = Fn(trous_f)
    # ---------------------------------------------------------------- black flats, low-cut over the instep
    def shoe_f(p):
        yy = p[:, 1]; fb = f(p); zl = np.where(p[:, 0] > 0, legc[0][2][2], legc[1][2][2])
        top = .046-.014*ss(zl-.01, zl+.05, p[:, 2])
        shell = np.maximum(fb-.0040, np.maximum(yy-top, np.abs(p[:, 0])-.30))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(yy, .012), p[:, 2]])-.0048, yy-.010); sole = np.maximum(sole, -yy)
        return smin(shell, sole, .002)
    shoes = Fn(shoe_f)
    # ---------------------------------------------------------------- the bob (head millimetres): rounded top, straight sides, blunt cut, heavy fringe
    Fc = B['face']; base = Fc.base if hasattr(Fc, 'base') else Fc.field
    def sup(q, ax, az, zc=-8., n=2.6): return ((np.abs(q[:, 0])/ax)**n+(np.abs(q[:, 2]-zc)/az)**n)**(1/n)-1.
    def bob_mm(q):
        """A blunt bob: the crown follows the skull 8-9 mm out, the sides fall dead straight from the temples to a flat cut
        at the jaw, a heavy fringe ends in a straight line at the brow. Solid to the scalp, hollow inside the curtain."""
        b = base(q); yy = q[:, 1]; zz = q[:, 2]
        qc = q.copy(); qc[:, 1] = np.maximum(yy, 36.); bc = base(qc)                          # the skull's widest section, run straight down
        full = 3.0*ss(20., 60., zz)*ss(30., 60., yy)                                             # a little fuller over the forehead
        outer = bc-7.5-full-2.0*ss(36., -90., yy)                                               # the curtain swings out a touch toward the cut
        cav = np.maximum(bc-2.0-4.5*ss(-78., -98., yy), yy-16.)                                                         # hollow inside the curtain: 7 mm of hair
        hair = np.maximum(outer, -np.minimum(b-1.0, cav))
        cut = (-98.-6.*ss(-60., 30., zz))-yy                                                      # jaw length, a touch longer in front, dead flat
        hair = smax(hair, cut, 4.5)
        zf = 18.+10.*ss(30., -60., yy)                                                            # the face opening: the curtain's front edge
        hair = smax(hair, -smax(zf-zz, yy-25., 2.5), 2.5)                                        # nothing in front of zf below the fringe line
        return hair
    bob = Fn(lambda p: bob_mm(k.head_mm(p))*hs)
    # ---------------------------------------------------------------- open handcuff on a short chain from the left wrist (rigid to the forearm)
    elL, wrL = k.bone('forearm_L'), k.bone('hand_L'); fdL = nrm(wrL-elL); LfL = float(length((wrL-elL)[None])[0])
    c1 = elL+fdL*LfL*.965; dn = nrm(V(0, -1., 0)-fdL*(fdL@V(0, -1., 0)))
    cuff_parts = [k.ring(c1, fdL, .036*sc, .0048)]
    lp = c1+dn*.033*sc
    for i in range(3):
        cuff_parts.append(k.ring(lp+V(0, -(.008+.013*i), 0), V(1., 0, 0) if i % 2 else V(0, 0, 1.), .0068, .0017))
    c2 = lp+V(0, -(.008+.013*3+.026), 0)
    ring2 = k.ring(c2, V(1., 0, 0), .032*sc, .0048)
    openc = Fn(lambda p: np.maximum(ring2(p), -np.maximum(p[:, 2]-c2[2]-.004, (c2[1]-.004)-p[:, 1])))    # a quarter swung open
    arm2 = Capsule(c2+V(0, -.004, .029*sc), c2+V(0, -.030, .045), .0034, .0030)
    cuff = Union(cuff_parts+[openc, arm2], k=.0012)
    # ---------------------------------------------------------------- paper cranes: one in the breast pocket, one tucked into the hair over the right ear
    def crane(c, R_, s, u=1.):                                                              # s: size scale, u: units (1 metres, 1000 mm)
        bodyc = Ellipsoid(c, (.020*s, .010*s, .009*s), R_)
        wings = []
        for w_ in (1, -1):
            a = np.radians(32.)*w_; Rw = R_@np.array([[1, 0, 0], [0, np.cos(a), -np.sin(a)], [0, np.sin(a), np.cos(a)]])
            wings.append(RBox(c+R_@V(-.004, .004, w_*.024)*s, (.014*s, .0011*u, .026*s), .0006*u, Rw))
        neck = Capsule(c+R_@V(.012, .004, 0)*s, c+R_@V(.040, .034, 0)*s, .0040*s, .0014*u)
        head = Capsule(c+R_@V(.040, .034, 0)*s, c+R_@V(.050, .028, 0)*s, .0015*u, .0009*u)
        tail = Capsule(c+R_@V(-.012, .004, 0)*s, c+R_@V(-.044, .032, 0)*s, .0040*s, .0012*u)
        return Union([bodyc, neck, head, tail]+wings, k=.002*u)
    pk_c = V(.088*sc, y['chest']+.020, 0.); pk_c[2] = k.front_z(pk_c[0], pk_c[1])+.020
    crane1 = crane(pk_c, frame_from(V(0, 0, 1.), V(0, 1., 0)), .95)
    ear_q = V(-90., 30., -24.)
    crane2_mm = crane(ear_q, frame_from(nrm(V(-1., .25, .15)), V(0, 1., .3)), 680., 1000.)
    cranes = Union([crane1, Fn(lambda p: crane2_mm(k.head_mm(p))*hs, k.from_head_mm(ear_q)-.07, k.from_head_mm(ear_q)+.07)], k=.0)
    def crane_w(v):
        W = np.zeros((len(v), len(S.names))); hd_ = length(v-k.from_head_mm(ear_q)) < .09
        W[:, S['spine3']] = 1.; W[hd_] = 0.; W[hd_, S['head']] = 1.; return W
    # ---------------------------------------------------------------- the gag accordion, retracted: a concertina of paper folds at the right cuff
    # (per the turnaround; the sprung accordion and its paper fist are the attack's own effect, not part of the standing model)
    elR, wrR = k.bone('forearm_R'), k.bone('hand_R'); fdR = nrm(wrR-elR); LfR = float(length((wrR-elR)[None])[0])
    Rh = B['hand'][3]; mir = V(-1., 1., 1.); upa = nrm(Rh[:, 1]*mir); upa = nrm(upa-fdR*(upa@fdR)); sda = np.cross(fdR, upa)
    Ra = np.stack([fdR, upa, sda], 1); a0 = elR+fdR*LfR*.600; La, NF = .120*sc, 8
    def acc_f(p):
        q = (p-a0)@Ra; t = q[:, 0]; tri = np.abs(((t/(La/NF)) % 1.)*2.-1.)                         # 1 at a fold peak, 0 at a valley
        w = .038*sc+.014*sc*tri
        sq = (np.abs(q[:, 1])**4+np.abs(q[:, 2])**4)**.25                                            # a rounded square section
        return np.maximum(sq-w, np.maximum(-t, t-La))
    acc = Fn(acc_f)
    acc_lo = np.minimum(a0, a0+fdR*La)-.07; acc_hi = np.maximum(a0, a0+fdR*La)+.07
    # ---------------------------------------------------------------- parts (9)
    keep_out = lambda p: f(p) > -.002
    parts = [
        Part('jacket', jacket, (-.62, y_hem-.03, -.22), (.62, k.from_head_mm(V(0, -140, 0))[1]+.06, .22), .0017, 4800, FABRIC, keep=None),
        Part('fan', fan, (-.36, yf-R_f*1.15, zf0-.17), (.36, yf+.01, zf0+.01), .0014, 1900, FABRIC, rigid='pelvis', keep=None),
        Part('shirt', shirt, (-.22, y_btn-.06, -.16), (.22, k.from_head_mm(V(0, -125, 0))[1], .20), .0013, 1100, FABRIC, keep=None),
        Part('trousers', trousers, (-.32, y_cr-.06, -.22), (.32, y['waist']+.03, .22), .0018, 2600, FABRIC, keep=None),
        Part('shoes', shoes, (-.25, -.005, -.14), (.25, .07, .30), .0014, 700, LEATHER, keep=None),
        Part('bob', bob, k.from_head_mm(V(-120, -115, -140)), k.from_head_mm(V(120, 150, 130)), .0011, 3400, HAIRVOL, rigid='head', keep=None),
        Part('cuff', cuff, np.minimum(c1, c2)-.07, np.maximum(c1, c2)+.07, .0007, 700, METAL, rigid='forearmTw_L', keep=None),
        Part('cranes', cranes, np.minimum(pk_c, k.from_head_mm(ear_q))-.08, np.maximum(pk_c, k.from_head_mm(ear_q))+.08, .0007, 420, FABRIC, keep=None, weights=crane_w),
        Part('accordion', acc, acc_lo, acc_hi, .0008, 800, FABRIC, rigid='forearmTw_R', keep=None),
    ]
    regions = dict(jacket=jreg, shirt=stor, legs=k.legs(top=y['waist'], bottom=y_cr+.050), shoes=k.feet(top=.030))
    info = dict(k=k, sc=sc, y_btn=y_btn, wv=wv, yf=yf, zf0=zf0, R_f=R_f, NP=NP, legc=legc, y_cr=y_cr, pk_c=pk_c, ear_q=ear_q,
                acc=(a0, Ra, La, NF), c1=c1, hides={'shirt': lambda p: np.maximum(jreg(p), -vgap(p)-.004)})   # keep the shirt that shows in the V
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    ivory = lin(cov.get('suit jacket', {}).get('color', '#ece4d2'))*.72; blk = lin('#151416'); paper = lin(prp.get('gag accordion', {}).get('color', '#f4efe2'))
    steel = lin(prp.get('open handcuff on chain', {}).get('color', '#9aa0a4')); ink = lin('#5038ff'); hairc = lin(spec.get('hair', {}).get('color', '#0e0b0a'))
    rng = np.random.default_rng(31)
    planes = [(nrm(rng.normal(size=3)*V(1, 1, .3)), rng.uniform(-.3, .3), V(rng.uniform(-.25, .25), rng.uniform(.25, 1.45), 0.)) for _ in range(52)]

    def creases(p, hmax=.30e-3, reach=.16):
        """A network of crisp straight fold lines: a ridge on each, light on one side, shadow on the other."""
        h = np.zeros(len(p)); sh = np.zeros(len(p))
        for n_, d_, c_ in planes:
            s = p@n_-(c_@n_+d_*.2); m = gs(length((p-c_)*V(1, 1, .5))/reach, 1)
            h += hmax*np.exp(-np.abs(s)/.0022)*m; sh += np.sign(s)*np.exp(-np.abs(s)/.006)*m
        return h, np.clip(sh, -1, 1)

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]; idx = np.where(m)[0]
            if nm in ('jacket', 'trousers', 'fan'):
                c, h, r = paint_material(FABRIC, ivory, p, nn, seed=3); r = r+.05
                hc, shd = creases(p, .42e-3); c = c*(1+.13*shd[:, None]); h = h+hc; AO[idx] *= 1-.10*np.clip(-shd, 0, 1)
                if nm == 'jacket':
                    w = info['wv'](yy); lap = (np.abs(x) > w) & (np.abs(x) < w+.030*sc) & (yy > info['y_btn']) & (z > .02)
                    h = h+.12e-3*gs((np.abs(x)-(w+.029*sc))/.0010, 1)*lap; AO[idx] *= 1-.3*gs((np.abs(x)-(w+.031*sc))/.002, 1)*(z > .02)*(yy > info['y_btn'])
                    btn = gs(np.hypot(x, yy-(info['y_btn']+.006))/.006, 1)*(z > .02); c = c*(1-btn[:, None])+blk*btn[:, None]
                    pkt = (np.abs(x-info['pk_c'][0]) < .045*sc)*gs((yy-(info['pk_c'][1]-.004))/.0012, 1)*(z > .02); h = h-.2e-3*pkt
                if nm == 'trousers':
                    for hp, kn, an in info['legc']:
                        xc = np.interp(yy, [an[1], kn[1], hp[1]], [an[0], kn[0], hp[0]]); zc = np.interp(yy, [an[1], kn[1], hp[1]], [an[2], kn[2], hp[2]])
                        ridge = np.exp(-np.abs(x-xc)/.0018)*(z > zc+.03)*(np.abs(x-xc) < .03); h = h+.45e-3*ridge
                if nm == 'fan':
                    dx, dy = x, yy-info['yf']; th = np.arctan2(dx, -dy); tri = ((th/np.pi*info['NP']*1.6) % 2.)
                    facet = np.where(tri < 1., 1., -1.); c = c*(1+.06*facet[:, None]); h = h+.25e-3*np.exp(-np.abs(np.abs(tri-1.)-1.)*40.)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'shirt':
                c, h, r = paint_material(FABRIC, blk*2.6, p, nn, seed=5); hc_, sh_ = creases(p, .25e-3, .10); c = c*(1+.25*sh_[:, None]); h = h+hc_
                plk = gs(x/.0012, 1)*(z > .02); btn = gs(np.hypot(x, ((yy-info['y_btn']) % .028)-.014)/.0030, 1)*(z > .02)   # placket seam and small jet buttons
                c = c*(1-.4*plk[:, None]); c = c*(1-btn[:, None])+lin('#2a2a30')*btn[:, None]
                C[m] = c; H[m] = h-.05e-3*plk+.25e-3*btn; R[m] = np.where(btn > .5, .25, .66)
            elif nm == 'shoes':
                c, h, r = paint_material(LEATHER, blk, p, nn, wear=.2, seed=7); sole = ss(.010, .006, yy); c = c*(1-.4*sole[:, None])
                C[m] = c; H[m] = h; R[m] = r-.05
            elif nm == 'bob':
                c, h, r = paint_material(HAIRVOL, hairc, p, nn, wear=V(0, -1., 0))
                qh = k.head_mm(p); ang = np.arctan2(qh[:, 0], qh[:, 2]+10.)                          # strands combed straight down from the crown
                st = np.sin(ang*170.+noise(q, 1.5, 4)*3.)*.5+np.sin(ang*61.+1.3)*.5
                c = c*(1+.35*st[:, None]); sheen = ss(.55, .95, np.abs(nn[:, 1]))*0+gs((qh[:, 1]-55.)/18., 1)*(nn[:, 2] > -.3)   # a band of shine on the crown
                c = c+lin('#4a4248')*.35*sheen[:, None]; h = h+.05e-3*st; C[m] = c; H[m] = h; R[m] = np.clip(r+.12, .5, .8)     # a soft sheen, poker straight
            elif nm == 'cuff':
                C[m] = steel*(1+.10*g2[:, None]); H[m] = .004e-3*g3; R[m] = .24+.10*np.clip(g2, 0, 1)
            elif nm == 'cranes':
                c = paper*(1+.04*g2[:, None]); hc, shd = creases(p, .15e-3, .05); C[m] = c*(1+.10*shd[:, None]); H[m] = hc; R[m] = .78
            elif nm == 'accordion':
                a0, Ra, La, NF = info['acc']; lq = (p-a0)@Ra; t = lq[:, 0]
                fr = (t/(La/NF)) % 1.; fold = np.exp(-np.minimum(np.abs(fr), np.abs(1-fr))*La/NF/.0016)+np.exp(-np.abs(fr-.5)*La/NF/.0016)
                c = paper*(1+.04*g2[:, None])*(1+.07*(np.sign(fr-.5)*(t < La))[:, None])
                seam = np.exp(-np.abs(fr-.5)*La/NF/.0012)*(t < La)
                c = c*(1-.4*seam[:, None])+ink*.4*seam[:, None]
                C[m] = c; H[m] = .25e-3*fold*(t < La); R[m] = .80
            else:
                c, h, r = paint_material(FABRIC, ivory, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
