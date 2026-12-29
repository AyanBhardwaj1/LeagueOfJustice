"""Redline (Bea Castellano), costume A "Start Line": one-piece scorched racing leathers in red with white livery panels
down the torso sides, the outer arms and the outer legs (never all red), shoulder, elbow, hip and back armour, a short
collar, perforations, a black 26 on the right hip and a grey slide scuff down the left side; a black aero hump behind
the neck carrying twin 30 cm chrome exhaust stacks, near vertical, mouths cut on the angle and heat-blued at the top,
clearing the top of her head; black knee-slider pucks on the outer knees; fingerless driving gloves with carbon
knuckles; low black racing boots with toe sliders; a temperature gauge strapped on the left forearm; a St Christopher
medal on a chain; a belt with her white helmet hanging on its strap at the left hip, visor up, never worn; and a high
curly ponytail with a red front streak. Sheet: docs/art/fighters/redline.md, turnaround docs/art/turnarounds/redline.png.
Body metres, +x is her LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, LEATHER, METAL, RUBBER, STONE, GLOW, HAIRVOL, _seg_dist, _poly
from sdf import V, nrm, ss, gs, smin, length, Fn, Union, Capsule, Ellipsoid, RBox, frame_from
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.66; hs = k.hd.s/1000.
    hy = lambda p: k.head_mm(p)[:, 1]
    def gradf(c, fld=None, e=4e-4):
        fld = fld or f; c = np.atleast_2d(c)
        return nrm(np.array([fld(c+e*np.eye(3)[j])[0]-fld(c-e*np.eye(3)[j])[0] for j in range(3)]))
    def arm_reg(p, t0, t1, dmax=.15):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .03) & (d < dmax), np.maximum(t0-t, t-t1)*.25, 1.))
        return o
    side_t = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
    # ---------------------------------------------------------------- one-piece leathers with armour under the hide
    boot_top = y['ankle']+.070*sc
    ltor = k.torso(bottom=y['waist']-.02, neck_mm=-158., armhole=1.0); llegs = k.legs(top=y['waist']+.01, bottom=boot_top-.028)
    lreg = lambda p: np.minimum.reduce([ltor(p), arm_reg(p, -.2, 1.965), llegs(p)])
    kn = {s_: k.bone('calf_'+sd) for s_, sd in ((1, 'L'), (-1, 'R'))}; el = {s_: k.bone('forearm_'+sd) for s_, sd in ((1, 'L'), (-1, 'R'))}
    def lth(p):
        x, yy, z = p[:, 0], p[:, 1], p[:, 2]; s_ = np.where(x >= 0, 1., -1.); t = side_t(p)
        th = .0040+.0022*gs((hy(p)+160.)/6., 1)                                                    # the collar's rolled edge
        th = th+.0095*ss(.42, .12, t)*(np.abs(x) > .10)*ss(y['chest'], y['shoulder'], yy)          # shoulder armour caps
        elz = np.where(s_ > 0, el[1][2], el[-1][2])
        th = th+.0075*gs((t-1.)/.13, 1)*ss(elz+.01, elz-.02, z)*(np.abs(x) > .12)                    # elbow armour behind the joint
        knp = np.where(s_[:, None] > 0, kn[1][None], kn[-1][None])
        th = th+.0090*gs(length(p-knp-V(0, .01, .03))/.065, 1)*(z > knp[:, 2]-.01)                  # knee armour under the pucks
        th = th+.0055*gs(np.hypot(np.abs(x)-.150*sc, (yy-y['pelvis'])*.7)/.060, 1)                 # hip pads
        th = th+.0060*gs(x/.055, 1)*(z < 0)*ss(y['waist']-.05, y['waist']+.05, yy)*ss(y['shoulder']+.02, y['shoulder']-.10, yy)   # back protector
        return th
    leathers = k.layer(lreg, lth)
    # ---------------------------------------------------------------- belt (the helmet hangs on it)
    y_belt = y['waist']-.006
    breg = lambda p: np.maximum(np.abs(p[:, 1]-y_belt)-.019, np.abs(p[:, 0])-.30)
    belt_band = k.layer(breg, lambda p: lth(p)+.0040)
    bk = k.on(V(0, y_belt, k.front_z(0, y_belt)), .0040+.0058)[0]
    buckle = RBox(bk, (.028*sc, .021, .0032), .002, frame_from(gradf(bk), V(0, 1, 0)))
    # ---------------------------------------------------------------- the helmet on its strap at the left hip, visor up, never worn
    up_h = nrm(V(.30, -1., .05)); fw_h = nrm(V(.10, 0., 1.)); Rhm = frame_from(fw_h, up_h)              # hangs crown down by the chin strap
    rad_h = np.array([.130, .140, .150])*min(1., sc*1.02)
    ch = V(.240*sc, y['pelvis']-.090*sc, -.035)
    rng = np.random.default_rng(5); u_ = rng.normal(size=(260, 3)); u_ /= length(u_)[:, None]; shellpts = u_*rad_h
    for _ in range(50):                                                                          # push out until it clears hip and thigh (not the hanging arm)
        P_ = ch+shellpts@Rhm.T; d_ = f(P_); t_, da = k.arm_t(P_, 1); arm = (t_ > .25) & (da < .085)
        if np.all(d_[~arm] > .012): break
        ch = ch+V(.006, 0, -.002)
    def helm_f(p):
        q = (p-ch)@Rhm; e = (length(q/rad_h)-1.)*rad_h.min()
        sh = np.maximum(e, -(e+.013))                                                             # a hollow shell
        sh = np.maximum(sh, -.088-q[:, 1])                                                         # neck opening
        port = RBox(V(0, .004, .13), (.090, .037, .09), .016)(q)                                   # the eye port
        sh = np.maximum(sh, -port)
        e2 = (length(q/(rad_h+.006))-1.)*rad_h.min()                                              # the visor, flipped up toward the crown
        vis = np.maximum.reduce([np.abs(e2)-.0024, .046-q[:, 1], q[:, 1]-.104, -.01-q[:, 2], np.abs(q[:, 0])-.120])
        piv = np.min(np.stack([Capsule(V(s_*.128, .030, .040), V(s_*.140, .030, .040), .012, .010)(q) for s_ in (1, -1)], 1), 1)
        return np.minimum(np.minimum(sh, vis), piv)
    helm = Fn(helm_f, ch-.17, ch+.17)
    anc = k.on(V(.130*sc, y_belt-.004, .02), .0040+.0058)[0]                                      # clip on the belt
    drs = [ch+Rhm@V(s_*.092, -.080, .030) for s_ in (1, -1)]                                       # D-rings either side of the chin
    straps = [Capsule(anc+V(0, -.012, 0), d_, .0055, .0050) for d_ in drs]
    clip = RBox(anc+V(0, -.006, .004), (.012, .016, .004), .002, frame_from(gradf(anc), V(0, 1, 0)))
    belt = Union([belt_band, buckle, clip]+straps, k=.0015)
    # ---------------------------------------------------------------- aero hump behind the neck, twin exhaust stacks rising from it
    bz = lambda yy: k.back_z(0, yy)
    yc1 = y['neck']-.050*sc; yc2 = y['shoulder']-.150*sc
    c1 = V(0, yc1, bz(yc1)-.008); c2 = V(0, yc2, bz(yc2)+.004)
    lea = Fn(lambda p: f(p)-.0044)
    hump0 = Union([Ellipsoid(c1, (.105*sc, .095*sc, .078*sc)), Ellipsoid(c2, (.080*sc, .120*sc, .048*sc))], k=.040)
    hump = Fn(lambda p: np.maximum(hump0(p), -lea(p)), np.minimum(c1, c2)-.2, np.maximum(c1, c2)+.2)
    oy = k.hd.o[1]; ys_ = np.linspace(oy+.04, oy+.22, 120); fz_ = f(np.c_[np.zeros(120), ys_, np.full(120, k.hd.o[2]-.02)])
    y_crown = ys_[np.where(fz_ < 0)[0].max()] if np.any(fz_ < 0) else oy+.12
    xs_ = .080*sc; z_head = min(k.back_z(xs_, oy+dy) for dy in (-.02, .02, .06))
    st_b = V(xs_, y['shoulder']-.040*sc, c1[2]-.040*sc); st_t = V(xs_+.010, y_crown+.045, min(z_head-.050, c1[2]-.055*sc))
    stacks_ = []; mouths = []; glows = []
    for s_ in (1, -1):
        a = st_b*V(s_, 1, 1); b = st_t*V(s_, 1, 1); ax = nrm(b-a); cn = nrm(V(0, 1., -.85))               # mouth cut faces up and back
        def stk(p, a=a, b=b, ax=ax, cn=cn):
            q = p-a; t = q@ax; r = length(q-np.outer(t, ax))
            tube = np.maximum(np.abs(r-.0255*sc)-.0030, -t)
            return np.maximum(tube, (p-b)@cn)
        stacks_.append(Fn(stk, np.minimum(a, b)-.06, np.maximum(a, b)+.06))
        ts_ = np.linspace(0, .25, 120); hv = hump(a[None]+np.outer(ts_, ax)); te = ts_[np.argmax(hv > 0)] if np.any(hv > 0) else .05
        stacks_.append(k.ring(a+ax*(te+.006), ax, .0285*sc, .0050))                                 # clamp collar where it leaves the hump
        mouths.append((a, b, ax))
        g0 = b-ax*.028
        glows.append(Fn(lambda p, g0=g0, ax=ax: np.maximum(length(p-g0-np.outer((p-g0)@ax, ax))-.0232*sc, np.abs((p-g0)@ax)-.0030), g0-.05, g0+.05))
    stacks = Union(stacks_, k=.0015)
    glow = Union(glows, k=0.)
    # ---------------------------------------------------------------- knee-slider pucks on the outer knees, ground flat on one side
    pucks = []
    for s_ in (1, -1):
        c0 = k.on(kn[s_]+V(s_*.055, .004, .030), .0130)[0]; n0 = gradf(c0)
        cut = nrm(n0+V(0, -.9, 0))
        def pk(p, c0=c0, n0=n0, cut=cut):
            body_ = k.cyl(c0-n0*.010, c0+n0*.008, .036*sc, .033*sc)(p)
            return np.maximum(body_, (p-c0)@cut-.026*sc)
        pucks.append(Fn(pk, c0-.07, c0+.07))
    sliders = Union(pucks, k=0.)
    def slider_w(v):
        W = np.zeros((len(v), len(S.names))); W[:, S['calf_L']] = v[:, 0] >= 0; W[:, S['calf_R']] = v[:, 0] < 0; return W
    def boots_w(v):                                                                               # boots on the rig, the knee pucks on the calves
        W, _ = rig.weights(S, B, v); pk = (v[:, 1] > boot_top+.05)[:, None]; return np.where(pk, slider_w(v), W)
    # ---------------------------------------------------------------- fingerless driving gloves (carbon knuckles) and the gauge strap
    Rh = B['hand'][3]; wrL = k.bone('hand_L')
    def hand_q(p):
        pm = p*np.c_[np.where(p[:, 0] >= 0, 1., -1.), np.ones(len(p)), np.ones(len(p))]
        return (pm-wrL)@Rh
    def glove_reg(p):
        q = hand_q(p); near = (np.abs(p[:, 0]) > .12) & (length(q) < .17)
        thumb = (q[:, 2] > .043) & (q[:, 0] > .040)
        r = np.maximum(-.020-q[:, 0], q[:, 0]-np.where(thumb, .058, .116))
        return np.where(near, r, 1.)
    elL = k.bone('forearm_L'); fdL = nrm(wrL-elL); out_ = nrm(Rh[:, 1]-fdL*(Rh[:, 1]@fdL))
    def strap_reg(p):
        t, d = k.arm_t(p, 1); return np.where((p[:, 0] > .10) & (d < .12), np.abs(t-1.56)-.055, 1.)
    def glove_th(p):
        q = hand_q(p); kn_ = .0042*gs((q[:, 0]-.090)/.014, 1)*ss(.0, .012, q[:, 1])                    # the carbon knuckle plate
        return np.where(strap_reg(p) < 0, lth(p)+.0026, .0021+.0040*ss(.008, -.016, q[:, 0])+kn_)
    gloves = k.layer(lambda p: np.minimum(glove_reg(p), strap_reg(p)), glove_th)
    # ---------------------------------------------------------------- temperature gauge on the strap
    gc0 = elL+(wrL-elL)*.56; gc = k.on(gc0+out_*.07, lth(gc0[None])[0]+.0026+.0035)[0]; gn = gradf(gc)
    gauge = Union([k.cyl(gc-gn*.004, gc+gn*.010, .033*sc, .031*sc), k.ring(gc+gn*.010, gn, .030*sc, .0035),
                   Ellipsoid(gc+gn*.009, (.028*sc, .028*sc, .006), frame_from(gn, V(0, 1., 0)))], k=.002)
    # ---------------------------------------------------------------- low racing boots with toe sliders
    def boot_f(p):
        yy = p[:, 1]; fb = f(p)
        shell = np.maximum(fb-.0058-.0025*ss(boot_top-.03, boot_top, yy), np.maximum(yy-boot_top, np.abs(p[:, 0])-.30))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(yy, .016), p[:, 2]])-.0085, yy-.014); sole = np.maximum(sole, -yy)
        return smin(shell, sole, .003)
    toes = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        tc = k.on(k.bone('toe_'+sd)+V(s_*.040, .010, .030), .0080)[0]
        toes.append(Ellipsoid(tc, (.015, .032, .0065), frame_from(gradf(tc), V(0, 0, 1.))))
    boots = Union([Fn(boot_f)]+toes, k=.004)
    # ---------------------------------------------------------------- high curly ponytail, arching back over the stacks and down between the shoulder blades
    cr = k.from_head_mm(V(0, 104, -72)); zb1 = c1[2]-.078*sc; zb2 = c2[2]-.048*sc
    pts = [cr, cr+V(0, .036, -.040), V(0, y_crown+.060, st_t[2]-.058), V(0, y_crown-.030, st_t[2]-.086),
           V(0, y['neck']+.040, zb1-.050), V(0, y['shoulder']-.100*sc, zb2-.046), V(0, y['shoulder']-.180*sc, zb2-.030)]
    PT = _poly(pts, 70)
    def pony_f(p):
        d, t = _seg_dist(p, PT); r = np.interp(t, [0, .04, .08, .30, .60, .85, 1.], [.019, .021, .032, .048, .044, .030, .010])*sc
        curl = .0022*noise(p*1000., 14., 4)+.0012*np.sin(np.arctan2(p[:, 0], p[:, 2]-PT[:, 2].mean())*7+p[:, 1]*260.)
        return d-r-curl
    pony = Fn(pony_f, PT.min(0)-.08, PT.max(0)+.08)
    def pony_w(v):
        d, t = _seg_dist(v, PT); a = ss(.40, .10, t)
        W = np.zeros((len(v), len(S.names))); W[:, S['head']] = a; W[:, S['neck2']] = (1-a)*.35; W[:, S['spine3']] = (1-a)*.65; return W
    # ---------------------------------------------------------------- St Christopher medal on a chain
    yc = k.from_head_mm(V(0, -158, 0))[1]; ym = y['shoulder']-.150*sc; zn = k.bone('neck')[2]
    raw = np.array([[0, yc-.004, k.back_z(0, yc-.004)], [.060, yc-.018, zn-.01], [.052, yc-.050, k.front_z(.052, yc-.050)], [.022, ym+.040, k.front_z(.022, ym+.040)],
                    [0, ym+.018, k.front_z(0, ym+.018)]])                                     # start on the skin: k.on cannot climb in from outside the field's box
    half = k.on(raw, .0040+.0026)
    chain_pts = np.r_[(half*V(-1, 1, 1))[::-1][:-1], half]; CH = _poly(chain_pts, 90)
    chain = Fn(lambda p: _seg_dist(p, CH)[0]-.0014, CH.min(0)-.02, CH.max(0)+.02)
    mc = k.on(V(0, ym, k.front_z(0, ym)), .0040+.0030)[0]; mn = gradf(mc)
    medal = Union([chain, k.cyl(mc-mn*.0013, mc+mn*.0015, .0115, .0110), k.ring(mc+V(0, .0135, 0), V(1., 0, 0), .0032, .0010)], k=.0008)
    # ---------------------------------------------------------------- parts (12)
    parts = [
        Part('leathers', leathers, (-.80, boot_top-.06, -.30), (.80, yc+.03, .30), .0018, 5200, LEATHER, keep=None),
        Part('hump', hump, np.minimum(c1, c2)-V(.13, .15, .12), np.maximum(c1, c2)+V(.13, .12, .03), .0016, 600, RUBBER, rigid='spine3', keep=None),
        Part('stacks', stacks, np.minimum(st_b*V(-1, 1, 1), st_t)-.06, np.maximum(st_b, st_t*V(-1, 1, 1))+.06, .0010, 1000, METAL, rigid='spine3', keep=None),
        Part('stackglow', glow, np.minimum(st_t*V(-1, 1, 1), st_t)-.08, np.maximum(st_t, st_t*V(-1, 1, 1))+.04, .0010, 90, GLOW, rigid='spine3', keep=None),
        Part('gloves', gloves, (-.80, .55, -.25), (.80, 1.30, .30), .0011, 1000, LEATHER, keep=None),
        Part('gauge', gauge, gc-.06, gc+.06, .0008, 360, METAL, rigid='forearmTw_L', keep=None),
        Part('boots', Union([boots, sliders], k=0.), (-.32, -.005, -.14), (.32, kn[1][1]+.12, .30), .0016, 1420, LEATHER, keep=None, weights=boots_w),   # knee pucks ride with the boots (12 parts)
        Part('ponytail', pony, PT.min(0)-.07, PT.max(0)+.07, .0016, 1500, HAIRVOL, keep=None, weights=pony_w),
        Part('helmet', helm, ch-.18, ch+.18, .0013, 2000, STONE, rigid='pelvis', keep=None),
        Part('belt', belt, np.minimum(V(-.30, y_belt-.03, -.25), np.min(drs, 0)-.03), np.maximum(V(.42, y_belt+.03, .25), np.max(drs, 0)+.03), .0013, 650, LEATHER, rigid='pelvis', keep=None),
        Part('medal', medal, CH.min(0)-.03, CH.max(0)+.03, .0007, 260, METAL, rigid='spine3', keep=None),
    ]
    regions = dict(leathers=lreg, gloves=glove_reg, boots=k.feet(top=boot_top-.006))
    info = dict(k=k, sc=sc, ch=ch, Rhm=Rhm, rad_h=rad_h, mouths=mouths, st_t=st_t, PT=PT, gc=gc, gn=gn, out=out_, fdL=fdL, hand_q=hand_q,
                y_belt=y_belt, bk=bk, boot_top=boot_top, kn=kn, strap_reg=strap_reg, hides={'leathers': glove_reg})
    return parts, regions, info


def _digits(u, v, w=.15):
    """Distance-ish mask for a black '26' (unit height 1.6 per digit, 1.25 apart), u to the right, v up."""
    two = np.array([[.05, 1.25], [.20, 1.50], [.50, 1.60], [.80, 1.50], [.95, 1.25], [.88, .98], [0., 0.], [1., 0.]])
    six = np.array([[.90, 1.45], [.60, 1.60], [.30, 1.55], [.08, 1.20], [0., .60], [.10, .15], [.50, 0.], [.90, .15], [1., .50], [.90, .85], [.50, .95], [.10, .75], [.02, .55]])
    best = np.full(len(u), 9.)
    for pts, ox in ((two, 0.), (six, 1.25)):
        for a, b in zip(pts[:-1], pts[1:]):
            a = a+[ox, 0]; b = b+[ox, 0]; d = b-a; t = np.clip(((u-a[0])*d[0]+(v-a[1])*d[1])/(d@d), 0, 1)
            best = np.minimum(best, np.hypot(u-a[0]-t*d[0], v-a[1]-t*d[1]))
    return ss(w+.03, w-.03, best)


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    red = lin(cov.get('race leathers', {}).get('color', '#c41a24')); white = lin(cov.get('race leathers', {}).get('trim', '#f2f2f0'))
    blk = lin('#141416'); chrome = lin(prp.get('exhaust stacks x2', {}).get('color', '#d0d4d8')); heat = lin('#ff2a3a')
    hairc = lin(spec.get('hair', {}).get('color', '#100c0a')); streak = lin(spec.get('hair', {}).get('streak', '#c41a24')); grey = lin('#8a8a88')
    n26 = nrm(V(-.55, 0., .84)); H26 = V(-.120*sc, y['pelvis']+.010, 0.); H26[2] = k.front_z(H26[0], H26[1])
    t1 = nrm(np.cross(V(0, 1., 0), n26)); dig_h = .088*sc/1.6

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]; idx = np.where(m)[0]; sx = np.where(x >= 0, 1., -1.)
            if nm == 'leathers':
                c, h, r = paint_material(LEATHER, red, p, nn, wear=.3, seed=3)
                side = ss(.50, .66, sx*nn[:, 0])*(np.abs(x) > .06)                                    # white livery: torso sides, outer arms, outer legs
                c = c*(1-side[:, None])+white*(1+.04*g2[:, None])*side[:, None]
                edge = gs((sx*nn[:, 0]-.58)/.018, 1); h = h+.12e-3*edge; AO[idx] *= 1-.18*edge
                perf = (np.sin(x*2*np.pi/.0065)*np.sin(yy*2*np.pi/.0065) > .82)*(np.abs(nn[:, 2]) > .6)*ss(y['knee']+.10, y['knee']+.16, yy)
                c = c*(1-.35*perf[:, None]); h = h-.08e-3*perf
                st = np.abs(np.abs(sx*nn[:, 0]-.58)-.035) < .006; c = c*(1-.25*st[:, None])                  # stitched panel seams
                u = ((p-H26)@t1)/dig_h+1.1; v = (yy-H26[1])/dig_h+.8; on = ((p-H26)@n26 > -.05)*(nn@n26 > .35)*(np.abs(u-1.1) < 1.6)*(np.abs(v-.8) < 1.2)
                dg = _digits(u, v)*on; c = c*(1-dg[:, None])+blk*dg[:, None]
                scuff = ss(.05, .35, nn[:, 0])*(x > 0)*np.clip(fbm(q, 9.)*1.6+.25*noise(q, 60., 8), 0, 1)
                c = c*(1-.75*scuff[:, None])+grey*.75*scuff[:, None]; r = r+.25*scuff
                scorch = np.clip(fbm(q, 5.)*1.8-.25, 0, 1)*.65*ss(.2, -.4, nn[:, 1]*0+np.sin(q[:, 1]*.004+q[:, 0]*.003))+ss(info['boot_top']+.15, info['boot_top'], yy)*.35
                c = c*(1-.55*scorch[:, None]); r = r+.1*scorch
                zip_ = gs(x/.0025, 1)*(z > 0)*(yy > y['crotch']+.02); c = c*(1-.6*zip_[:, None])+lin('#9aa0a6')*.6*zip_[:, None]
                acc = (z < 0)*(np.abs(x) < .10)*(np.abs(yy-y['waist']) < .06); h = h+.25e-3*acc*gs(np.sin(yy*2*np.pi/.011), .5)   # stretch panel
                C[m] = c; H[m] = h; R[m] = np.clip(r+.08, .45, 1)
            elif nm == 'hump':
                c, h, r = paint_material(RUBBER, blk, p, nn, seed=5); C[m] = c*(1+.05*g2[:, None]); H[m] = h; R[m] = .32
            elif nm == 'stacks':
                tt = np.zeros(len(p)); tip = np.zeros(len(p))
                for a, b, ax in info['mouths']:
                    near = np.abs(x-a[0]) < .05; L = length((b-a)[None])[0]; tl = np.clip(((p-a)@ax)/L, 0, 1); tt = np.where(near, tl, tt)
                gold = lin('#c8a050'); blue = lin('#3d4f96'); c = chrome*(1+.05*g2[:, None])
                g_ = ss(.62, .80, tt); b_ = ss(.80, .97, tt); c = c*(1-g_[:, None])+gold*g_[:, None]; c = c*(1-b_[:, None])+blue*b_[:, None]
                soot = ss(.94, 1., tt)*.6; c = c*(1-soot[:, None])
                C[m] = c; H[m] = .01e-3*g3; R[m] = .12+.10*ss(.6, 1., tt)
            elif nm == 'stackglow':
                C[m] = heat*.45; R[m] = .5
            elif nm == 'sliders':
                c, h, r = paint_material(RUBBER, blk, p, nn, seed=7); ground = np.clip(g2*2+.3, 0, 1)*.25; C[m] = c*(1+ground[:, None]); H[m] = h; R[m] = .55
            elif nm == 'gloves':
                c, h, r = paint_material(LEATHER, blk, p, nn, wear=.4, seed=9)
                q_ = info['hand_q'](p); kz = gs((q_[:, 0]-.090)/.014, 1)*(q_[:, 1] > .008)*(info['strap_reg'](p) > 0)
                weave = (np.sin((q_[:, 0]+q_[:, 2])*2*np.pi/.003) > 0) ^ (np.sin((q_[:, 0]-q_[:, 2])*2*np.pi/.003) > 0)
                c = c*(1-kz[:, None])+(lin('#2a2c30')*(1+.5*weave[:, None]))*kz[:, None]; r = np.where(kz > .5, .22, r)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'gauge':
                gc, gn = info['gc'], info['gn']; o = p-gc; a_ = (o@gn); rr = length(o-np.outer(a_, gn))
                ref = nrm(info['fdL']-gn*(info['fdL']@gn)); ref2 = np.cross(gn, ref); ang = np.arctan2(o@ref2, o@ref)
                face = (a_ > .006)*(rr < .026*sc)
                dial = lin('#e8e6e0'); c = chrome*(1+.05*g2[:, None])
                zone = (ang > .9)*(ang < 2.2)*(rr > .017*sc)*(rr < .024*sc); tick = (np.abs(np.sin(ang*9)) < .08)*(rr > .020*sc)*(rr < .025*sc)
                nd = np.abs(o@np.cross(gn, nrm(ref*np.cos(1.5)+ref2*np.sin(1.5)))) < .0011
                ndl = nd*((o@nrm(ref*np.cos(1.5)+ref2*np.sin(1.5))) > 0)*(rr < .022*sc)
                fc = dial*(1-.0*zone[:, None]); fc = np.where(zone[:, None], heat*.8, fc); fc = np.where(tick[:, None], blk, fc); fc = np.where(ndl[:, None], heat, fc)
                C[m] = np.where(face[:, None], fc, c); R[m] = np.where(face, .08, .2); H[m] = 0
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, blk, p, nn, wear=.3, seed=11); slid = np.zeros(len(p), bool)
                for sd in ('L', 'R'):
                    tb = k.bone('toe_'+sd); slid |= (length(p-tb-V(np.sign(tb[0])*.040, .010, .030)) < .035) & (np.sign(x) == np.sign(tb[0])) & (np.abs(x) > np.abs(tb[0])+.02)
                c = np.where(slid[:, None], grey*(1+.1*g2[:, None]), c); sole = ss(.014, .008, yy); c = c*(1-.3*sole[:, None])
                pk = yy > info['boot_top']+.05                                                         # the knee pucks: scuffed black rubber
                c2, h2, _ = paint_material(RUBBER, blk, p, nn, seed=7); ground = np.clip(g2*2+.3, 0, 1)*.25
                c = np.where(pk[:, None], c2*(1+ground[:, None]), c); h = np.where(pk, h2, h); r = np.where(pk, .55, np.where(slid, .45, r))
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'ponytail':
                PT = info['PT']; d, t = _seg_dist(p, PT); i_ = np.clip((t*(len(PT)-1)).astype(int), 0, len(PT)-2); tg = nrm(PT[i_+1]-PT[i_])
                c, h, r = paint_material(HAIRVOL, hairc, p, nn, wear=tg)
                st = ss(.35, .60, x/(.03*sc))*ss(.16, .08, t)                          # the red streak runs down her left side of the tail
                c = c*(1-st[:, None])+streak*(1+.1*g2[:, None])*st[:, None]
                tie = (t > .025)*(t < .055); c = np.where(tie[:, None], blk*1.4, c)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'helmet':
                q_ = (p-info['ch'])@info['Rhm']; rh = info['rad_h']; e = length(q_/rh)
                outer = e > .97; c = white*(1+.03*g2[:, None])
                stripe = (np.abs(np.abs(q_[:, 0])-.030) < .011)*(q_[:, 1] > -.03)*outer
                c = np.where(stripe[:, None], red, c); inner = (~outer)[:, None]; c = np.where(inner, blk*1.3, c)
                vis = (e > 1.0)*(q_[:, 1] > .044); c = np.where(vis[:, None], lin('#2a2e34'), c)
                scuff = np.clip(fbm(q, 10.)*1.4-.4, 0, 1)*.4; c = c*(1-scuff[:, None]*.5)
                C[m] = c; H[m] = .02e-3*g3; R[m] = np.where(vis, .06, np.where(outer, .18+.2*scuff, .8))
            elif nm == 'belt':
                c, h, r = paint_material(LEATHER, blk, p, nn, wear=.5, seed=13)
                bkm = length(p-info['bk']) < .034*sc; c = np.where(bkm[:, None], chrome*.9, c)
                C[m] = c; H[m] = h; R[m] = np.where(bkm, .2, r)
            elif nm == 'medal':
                C[m] = lin('#c8ccd0')*(1+.08*g2[:, None]); H[m] = .01e-3*g3; R[m] = .25
            else:
                c, h, r = paint_material(LEATHER, red, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
