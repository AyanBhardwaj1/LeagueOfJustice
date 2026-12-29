"""A whole person as one signed distance field, standing in the bind pose (an A pose: arms 45 degrees down, a little forward,
elbows and fingers soft, feet under the hips). Metres; floor at y = 0; +z is where she faces; +x is her left.

Proportions come from anthropometry (segment lengths as fractions of stature, Drillis and Contini; girths of athletic adults),
then the fighter's build numbers stretch them. The torso is measured sections, the limbs are generalised cylinders with muscle
bellies on top, shoulders and hips get the muscles that make their shape (deltoid, trapezius, pectoral and lat walls of the
armpit, glutes), and the head is face.py's landmark sculpt on its own neck.
"""
import numpy as np
from sdf import V, Shape, Union, Capsule, Ellipsoid, Sphere, RBox, Transformed, Local, Cut, Fn, nrm, length, ss, gs, smin, frame_from, rot_m
from limbs import Limb, Torso
import hand as H_
import face as F_

class Mirror(Shape):
    """Evaluates a left-side shape at (|x|, y, z): both sides at once, exactly symmetric."""
    def __init__(s, a): s.a = a; lo, hi = a.box(); s.lo, s.hi = V(-hi[0], lo[1], lo[2]), hi.copy()
    def f(s, p): q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return s.a(q)

class HeadShape(Shape):
    """face.py works in millimetres with its origin between the pupils; this puts it on the body."""
    def __init__(s, F, org, scale, cut_y=-168.):
        s.F, s.o, s.s, s.cut = F, V(*org), scale, cut_y; s.lo, s.hi = s.o+V(-.11, -.30, -.13)*scale, s.o+V(.11, .14, .13)*scale
    def to_head(s, p): return (p-s.o)/s.s*1000.
    def f(s, p):
        q = s.to_head(p); d = s.F.field(q)*s.s/1000.
        c = (s.cut-q[:, 1])*s.s/1000.; k = .012; h = np.maximum(k-np.abs(d-c), 0)/k
        return np.maximum(d, c)+h*h*k*.25                       # the head's own neck fades out above the collarbones; the torso takes over

class BodyFace(F_.Face):
    """face.py's head, with only the upper neck (column, the two sternomastoids, larynx): the body makes the shoulders."""
    def neckf(F):
        c = F.c; n = c['neck']; m = c['scm']; X = lambda f: (lambda p: f(np.stack([np.abs(p[..., 0]), p[..., 1], p[..., 2]], -1)))
        col = F_.union(F_.cone((0, -40, -26), (0, -125, -30), 52*n, 48*n), F_.cone((0, -125, -30), (0, -235, -48), 48*n, 56*n), k=10)
        sc = X(F_.union(F_.cone((60*n, -38, -30), (40*n, -110, -8), 9, 8.5*m), F_.cone((40*n, -110, -8), (11, -203, 8), 8.5*m, 6*m), k=8))
        lar = F_.union(F_.ellipsoid((0, -146, 14*n+c['adam']), (10, 13, 9)), F_.cone((0, -118, 8), (0, -200, -2), 14, 13), k=10)
        nape = X(F_.cone((22, -40, -66), (34*n, -170, -64), 16, 19))
        return F_.union(col, sc, lar, nape, k=12.)

def proportions(spec):
    H = spec.get('height_cm', spec.get('height', 175))/100.; fem = spec.get('sex', 'female') == 'female'; b = spec.get('build', {})
    g = lambda k, d=1.: float(b.get(k, d))
    if not fem:                                                         # a man's frame under the same sheet numbers: broader shoulders and lats,
        g0 = g; mf = dict(shoulders=1.07, hips=.92, waist=1.06, neck=1.12, arms=1.10)   # narrower hips, a straighter waist, thicker neck and arms
        g = lambda k, d=1., g0=g0, mf=mf: g0(k, d)*mf.get(k, 1.)
    return dict(H=H, fem=fem, muscle=g('muscle', .5), fat=g('fat', .3), shoulders=g('shoulders'), chest=g('chest'), waist=g('waist'), hips=g('hips'),
                arms=g('arms'), legs=g('legs'), neck=g('neck'), hands=g('hands'), leglen=g('leg_length'), mass=g('mass'), limbs=g('limbs'), armlen=g('arm_length'))

def skeleton(P):
    """Joint centres of the bind pose (left side; the right is the mirror)."""
    H = P['H']; s = H/1.82; sw = P['shoulders']; hp = P['hips']; ll = P['leglen']
    J = {}
    yh = .5245*H*(1+.04*(ll-1)); yk = .2855*H*(1+.05*(ll-1)); ya = .0445*H
    J['root'] = V(0, 0, 0); J['pelvis'] = V(0, yh+.035*s, -.012*s)
    J['spine1'] = V(0, .585*H, -.040*s); J['spine2'] = V(0, .675*H, -.050*s); J['spine3'] = V(0, .755*H, -.048*s)
    J['neck'] = V(0, .818*H, -.040*s); J['neck2'] = V(0, .862*H, -.030*s); J['head'] = V(0, .912*H, -.012*s)
    J['hip'] = V(.088*s*hp, yh, .004*s); J['knee'] = V(.100*s*hp, yk, .014*s); J['ankle'] = V(.112*s*hp, ya, -.010*s)
    J['ball'] = J['ankle']+V(.012, -.058*s, .150*s); J['toe'] = J['ball']+V(.004, -.012*s, .060*s); J['heel'] = J['ankle']+V(-.002, -.065*s, -.058*s)
    J['clav'] = V(.020*s, .812*H, .034*s); J['shoulder'] = V(.170*s*sw**.7, .8045*H, -.006*s)
    al = P.get('armlen', 1.); up = .186*H*al; fo = .144*H*al; a = np.radians(45); fwd = np.radians(9)     # sheet build.arm_length scales the arm bones
    du = nrm(V(np.cos(a)*np.cos(fwd), -np.sin(a)*np.cos(fwd), np.sin(fwd)))
    df = nrm(du+V(0, 0, np.tan(np.radians(14)))-V(0, .03, 0)); J['elbow'] = J['shoulder']+du*up; J['wrist'] = J['elbow']+df*fo
    J['_du'], J['_df'] = du, df
    J['eyes'] = V(0, H-.1165*P.get('head', 1.)*s**.35, .025*s)
    return J

def hand_frame(J):
    """Columns: finger direction, back of the hand, thumb side (left hand)."""
    x = nrm(J['_df']+V(0, -.06, 0)); z = nrm(V(0, 0, 1)-x*x[2]); y = np.cross(z, x); return np.stack([x, y, z], 1)

def build(spec, head_face=None):
    P = proportions(spec); J = skeleton(P); H = P['H']; s = H/1.82; m = P['muscle']; fat = P['fat']; fem = P['fem']
    sw, ch, wa, hp, ar, lg, nk = P['shoulders'], P['chest'], P['waist'], P['hips'], P['arms'], P['legs'], P['neck']
    y = lambda f: f*H
    # ---- torso: y, half width, front z, back z, squareness (2 = ellipse). Runs from the crotch up into the base of the neck,
    # so the slope of the trapezius and the shoulder line are sections too.
    W = lambda w, k=1.: w*s*k; sq = sw**.8
    lev = [(y(.466), W(.120, hp), W(.040), W(-.080), 2.2),
           (y(.482), W(.158, hp), W(.066), W(-.112), 2.3),
           (y(.500), W(.176, hp), W(.078), W(-.130), 2.3),
           (y(.518), W(.183, hp), W(.084), W(-.137), 2.25),
           (y(.545), W(.178, hp), W(.089), W(-.128), 2.2),
           (y(.572), W(.163, (hp+wa)/2), W(.090), W(-.110), 2.2),
           (y(.605), W(.138, wa), W(.085), W(-.097), 2.15),
           (y(.640), W(.140, wa), W(.088), W(-.099), 2.2),
           (y(.680), W(.150, ch), W(.094), W(-.105), 2.35),
           (y(.715), W(.157, ch*(.6+.4*sq)), W(.099), W(-.109), 2.5),
           (y(.748), W(.162, sq), W(.098), W(-.109), 2.6),
           (y(.775), W(.163, sq), W(.088), W(-.104), 2.6),
           (y(.795), W(.166, sq), W(.072), W(-.094), 2.4),
           (y(.808), W(.168, sq), W(.056), W(-.086), 2.2),
           (y(.821), W(.156, sq), W(.044), W(-.080), 2.0),
           (y(.832), W(.124, sq), W(.040), W(-.076), 2.0),
           (y(.842), W(.088, nk), W(.036), W(-.072), 2.0),
           (y(.852), W(.056, nk), W(.034), W(-.066), 2.0),
           (y(.866), W(.044, nk), W(.030), W(-.058), 2.0)]
    bumps = [(y(.62), 0, y(.05), 18, -.004*m),                         # linea alba down the middle of the abdomen
             (y(.60), 25, y(.08), 16, .003*m), (y(.66), 28, y(.03), 18, .002*m),   # rectus abdominis, a little
             (y(.58), 80, y(.03), 14, .004), (y(.555), 55, y(.025), 16, -.003*(1-fat)),  # iliac crest roll and the groove inside it
             (y(.70), 180, y(.12), 9, -.004), (y(.62), 165, y(.06), 14, .004*m),   # spine groove and the muscles beside it
             (y(.70), 140, y(.06), 22, .008*m*(1. if fem else 1.4)), (y(.70), 110, y(.05), 20, .006*m*(1. if fem else 1.4)),       # lats (a man's V)
             (y(.760), 150, y(.035), 22, .006),                          # scapulae
             (y(.512), 150, y(.035), 35, .010*(1. if fem else .70)), (y(.495), 160, y(.025), 25, .008*(1. if fem else .70)),        # glutes (flatter on men)
             (y(.805), 0, y(.012), 12, -.004), (y(.818), 0, y(.010), 30, .002),           # sternal notch
             (y(.826), 150, y(.03), 25, .006*m)]                         # trapezius behind the neck
    if not fem:                                                         # a man's ribcage: deeper front to back with a big chest (barrel)
        cd = 1+.55*(ch-1); lev = [(a, b_, f_*(cd if y(.665) < a < y(.80) else 1.), k_*(cd**.6 if y(.665) < a < y(.80) else 1.), q_) for a, b_, f_, k_, q_ in lev]
    torso = Torso(lev, bumps)
    side = []
    # ---- breasts (or pectorals); under a wetsuit they sit high and compressed
    if fem:
        c = V(.080*s, y(.716), .078*s); bs = ch*spec.get('_bust', .86)
        side.append(Ellipsoid(c, (.056*s*bs, .052*s*bs, .036*s*bs), (-.12, .38, .08)))
        side.append(Ellipsoid(V(.072*s, y(.752), .070*s), (.068*s, .036*s, .022*s), (.0, .25, -.25)))       # upper pec shelf
    else:                                                               # pectorals: broad flat plates with a crisp lower edge, not mounds
        cd = 1+.55*(ch-1)
        side.append(Ellipsoid(V(.070*s, y(.733), .080*s*cd), (.082*s*ch**.7, .050*s, .018*s*(.6+.8*m)), (.05, .30, -.18)))
        if ch > 1.15:                                                   # a big man: one hard barrel from the pecs to the belly, no crease under the pecs
            bb = (ch-1.15)/.25
            side.append(Ellipsoid(V(.030*s, y(.690), .070*s*cd), (.090*s*ch**.5, .070*s, .022*s*min(bb, 1.5)), (0, .15, 0)))
    if fat > .3:                                                        # a belly: hard and round in front of the abdomen, more on men
        bk = (fat-.3)*(1.7 if not fem else .9); bc = V(0, y(.598), .060*s+.010*s*bk)
        side.append(Ellipsoid(bc, (.135*s*wa**.8, .115*s*(1+.2*bk), .060*s*bk*wa**.5), (0, 0, 0)))
    # ---- shoulder girdle
    sh, el, wr, cl = J['shoulder'], J['elbow'], J['wrist'], J['clav']; du = J['_du']
    acro = sh+V(.014*s, .030*s, -.002*s)
    side.append(Capsule(cl+V(0, .002, .000), acro+V(-.014, -.006, .010)*s, .0080*s, .0070*s))       # clavicle under the skin
    dr = sw**.4*(.88+.36*m)                                                                          # deltoid: a cap round the joint, long along the arm
    Rd = frame_from(du, up=(0, 0, 1)); dc = sh+du*.036*s+V(.006, -.004, .000)*s
    deltoid = [Ellipsoid(dc, (.050*s*dr, .052*s*dr, .072*s*dr), Rd)]
    deltoid.append(Ellipsoid(sh+du*.020*s+V(-.004, .010, .030)*s, (.032*s*dr, .034*s*dr, .060*s*dr), Rd))          # front head
    deltoid.append(Ellipsoid(sh+du*.020*s+V(-.006, .010, -.030)*s, (.032*s*dr, .034*s*dr, .058*s*dr), Rd))         # rear head
    # walls of the armpit: pectoral tendon in front, lat and teres behind
    side.append(Capsule(V(.060*s, y(.745), .066*s), sh+du*.080*s+V(0, -.006, .020)*s, .022*s*(.8+.4*m), .012*s))
    side.append(Capsule(V(.115*s, y(.705), -.066*s), sh+du*.075*s+V(0, -.010, -.022)*s, .025*s*(.8+.4*m), .013*s))
    G0 = len(side)
    # ---- arm: one axis through shoulder, elbow, wrist; sections in (s, half side width, half front depth)
    a = ar*(.90+.36*m)
    arm = Limb([sh-du*.050*s, (sh+el)/2+V(0, .0, .004), el, (el+wr)/2, wr+(wr-el)/np.linalg.norm(wr-el)*.004], V(0, 0, 1),
        [(0, .030*a, .032*a), (.06, .044*a, .047*a), (.14, .046*a, .049*a), (.30, .043*a, .047*a), (.44, .040*a, .044*a), (.53, .038*a, .038*a), (.58, .041*a, .036*a),
         (.64, .041*a, .040*a), (.72, .037*a, .036*a), (.84, .028*a, .029*a), (.94, .0205, .0275), (1, .0195, .0272)],
        bumps=[(.27, 0, .09, 48, .0075*m*a**.8), (.30, 180, .12, 45, .0060*m*a**.8), (.22, 140, .07, 30, .0045*m*a**.8),    # biceps, triceps long and lateral heads
               (.36, 95, .07, 22, -.0025*m*a**.8),                                                    # groove between biceps and triceps on the outside
               (.67, 60, .08, 32, .0055*m*a**.8), (.68, -40, .08, 40, .0042*m*a**.8), (.66, 160, .09, 40, .003*m*a**.8),   # brachioradialis, flexors, extensors
               (.57, 180, .015, 30, .004), (.56, 95, .018, 18, .0025), (.56, -90, .018, 18, .0030)],     # olecranon and the two epicondyles
        name='arm', cap0=.02, cap1='flat')
    side.append(arm)
    # ---- hand
    hf, hj, nails = H_.hand(L=.1043*H*P['hands'], width=1., girth=(.92 if fem else 1.0)*P['hands'])     # Meridian (hands 1.06) gets a 19.6 cm hand
    Rh = hand_frame(J); side.append(Transformed(hf, wr, Rh))
    G1 = len(side)
    # ---- leg
    hip, kn, an = J['hip'], J['knee'], J['ankle']; l = lg*(.92+.16*m)
    leg = Limb([hip+V(-.012, .005, -.004)*s, hip+V(0, -.02, 0)*s, (hip+kn)/2+V(.004, 0, .006), kn, (kn+an)/2+V(0, 0, -.006), an, an+V(0, -.03, 0)*s], V(0, 0, 1),
        [(0, .080, .085), (.08, .090*l, .094*l), (.13, .092*l, .095*l), (.20, .086*l, .088*l), (.33, .074*l, .076*l), (.44, .060*l, .060*l), (.49, .055, .057), (.53, .054*l, .055*l),
         (.62, .055*l, .060*l), (.70, .050*l, .052*l), (.82, .036*l, .040*l), (.92, .031, .036), (.97, .033, .037), (1, .033, .036)],
        bumps=[(.28, 20, .10, 40, .006*m), (.38, -40, .06, 30, .006*m), (.31, 60, .09, 35, .004*m),   # rectus femoris, vastus medialis (the teardrop), lateralis
               (.30, 180, .12, 40, .004*m), (.15, -100, .08, 30, .004*fat),                      # hamstrings, inner thigh
               (.62, 160, .06, 35, .008*m), (.62, -150, .06, 25, .007*m), (.66, 130, .05, 25, .004*m),   # calf: gastrocnemius heads
               (.65, 15, .12, 18, -.003), (.48, 0, .025, 30, .006), (.51, 0, .015, 40, -.002),   # shin crest, kneecap and the tendon under it
               (.97, 90, .03, 30, .006), (.96, -90, .03, 30, .005)],                              # ankle bones
        name='leg', cap0='flat', cap1='flat')
    side.append(leg)
    side.append(Ellipsoid(kn+V(0, .002, .042)*s, (.030*s, .034*s, .016*s)))                          # kneecap
    # ---- foot: heel, arch, ball and a toe block (boots cover the toes for now; sculpted toes come with barefoot fighters)
    fb, ft, fh = J['ball'], J['toe'], J['heel']
    foot = Union([Ellipsoid(fh+V(0, .030, .010)*s, (.032*s, .036*s, .040*s)), Capsule(an+V(0, -.01, .02)*s, fb+V(-.002, .014, -.01)*s, .034*s, .028*s),
                  Ellipsoid((fh+fb)/2+V(-.006, .010, .0)*s, (.040*s, .026*s, .090*s), (0, .10, 0)), Ellipsoid(fb+V(.004, .002, .0), (.046*s, .021*s, .030*s), (0, .12, 0)),
                  Ellipsoid(ft+V(-.004, .004, -.010)*s, (.040*s, .016*s, .034*s), (0, .15, 0)), Capsule(an+V(0, .02, 0), an+V(0, -.03, 0), .034*s, .036*s)], k=.020*s)
    side.append(Cut(foot, Fn(lambda p: p[:, 1], V(-1, -1, -1), V(1, 0., 1)), .004))
    # ---- head on its neck
    F = head_face or BodyFace(**spec.get('_face', {}))
    hs = spec.get('_head_scale', 1.)*s**.35; org = J['eyes']
    head = HeadShape(F, org, hs)
    girdle = Mirror(Union(side[:G0], k=.016*s, reach=.04)); armg = Mirror(Union(side[G0:G1], k=.010*s, reach=.03))
    legg = Mirror(Union(side[G1:], k=.012*s, reach=.03)); dl = Mirror(Union(deltoid, k=.020*s))
    upper = Union([torso, girdle], k=.020*s, reach=.05); upper = Union([upper, dl], k=.030*s, reach=.06); upper = Union([upper, armg], k=.028*s, reach=.06)
    body = Union([upper, legg], k=.040*s, reach=.08); body = Union([body, head], k=.024*s, reach=.06)
    asym = str(spec.get('build', {}).get('asymmetry', '') or '').lower()
    if 'arm' in asym and ('larger' in asym or 'bigger' in asym or 'heavier' in asym):   # one arm built up by work: thicker, not longer
        sd = -1. if 'right' in asym else 1.; pts = [V(abs(j_[0])*sd, j_[1], j_[2]) for j_ in (sh, el, wr)]; grow = .14*.044*a; base_ = body
        def f_asym(p, base_=base_, pts=pts, sd=sd, grow=grow):
            best = np.full(len(p), 9.); tt = np.zeros(len(p))
            for i in range(2):
                A_, B_ = pts[i], pts[i+1]; d_ = B_-A_; t_ = np.clip(((p-A_)@d_)/(d_@d_), 0, 1); q_ = length(p-A_-t_[:, None]*d_); m_ = q_ < best; best[m_] = q_[m_]; tt[m_] = i+t_[m_]
            w = ss(.13, .08, best)*ss(.05, .25, tt)*ss(2.0, 1.85, tt)*ss(.02, .10, p[:, 0]*sd)
            return base_(p)-grow*w
        body = Fn(f_asym, base_.box()[0], base_.box()[1])
    # the arms and legs join the torso with a larger blend than the parts among themselves
    return dict(field=body, J=J, P=P, face=F, head=head, hand=(hf, hj, nails, Rh), torso=torso, arm=arm, leg=leg)
