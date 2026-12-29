"""Understory (Ngaire Cole), costume A "Ranger": a heavy wool cloak grown through with moss, a shaggy mantle over the
shoulders with a thick rolled collar (her plait tucked into it), open at the throat over a greenstone drop pendant, and
a long back panel falling to the ankles with a ragged, stranded hem; five pale bracket-fungus shelves stepping down her
spine through the cloak, faintly lit underneath; a faded olive ranger shirt with the sleeves pushed up; olive trousers
with patched knees; a canvas belt with a knife and seed pouches; high-laced muddy boots; a battered bush hat with a soft
drooping brim and moss on the crown; a carved staff slung across her back under the cloak.
Sheet: docs/art/fighters/understory.md. Body metres, +x is her LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, STONE, GLOW, HAIRVOL, _seg_dist, back_z as _bz
from sdf import V, nrm, ss, gs, smin, smax, length, Fn, Union, Capsule, Ellipsoid, RBox, frame_from
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.74; hs = k.hd.s/1000.
    hy = lambda p: k.head_mm(p)[:, 1]
    side_t = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])
    side_d = lambda p: np.where(p[:, 0] >= 0, k.arm_t(p, 1)[1], k.arm_t(p, -1)[1])
    def arm_reg(p, t0, t1, dmax=.16):
        o = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); o = np.minimum(o, np.where((p[:, 0]*s_ > .03) & (d < dmax), np.maximum(t0-t, t-t1)*.25, 1.))
        return o
    moss = lambda p: .0026*fbm(p*1000., 22.)+.0012*noise(p*1000., .25, 5)                 # lumpy moss over the wool
    # ---------------------------------------------------------------- staff slung across the back (under the cloak), rigid to the spine
    st_a = V(-.20*sc, y['shoulder']+.24*sc, 0.); st_b = V(.335*sc, y['hip']-.40*sc, 0.)          # the foot pokes out past the cloak's edge, as on the turnaround
    st_a[2] = k.back_z(-.10*sc, y['shoulder']-.02)-.045; st_b[2] = k.back_z(.10*sc, y['hip'])-.045
    tt = np.linspace(.15, .85, 12); line = st_a[None]+np.outer(tt, st_b-st_a)
    zb_line = _bz(f, line[:, 0], line[:, 1]); push = max(0., float(np.max(line[:, 2]-(np.where(zb_line < -.01, zb_line, 0.)-.034))))
    st_a[2] -= push; st_b[2] -= push; sd_ = nrm(st_b-st_a)
    pod = st_a-sd_*.05*sc
    staff = Union([k.cyl(st_a, st_b, .016*sc, .014*sc), Ellipsoid(pod, (.030, .045, .030), frame_from(sd_)), k.ring(st_a+sd_*.02, sd_, .018, .004),
                   k.ring(st_a+sd_*.12, sd_, .0165, .0035)], k=.006)
    # ---------------------------------------------------------------- cloak: mantle on the body + long back panel hanging behind
    y_top = y['shoulder']+.01; y_hem = y['ankle']+.050*sc
    ys = np.linspace(y_hem-.06, y_top+.06, 70); xs = np.linspace(-.15, .15, 13)
    X, Y = np.meshgrid(xs, ys); zb = _bz(f, X.ravel(), Y.ravel()).reshape(X.shape); zb = np.where(zb < -.005, zb, 0.).min(1)
    w_y = lambda yy: np.interp(yy, [y_hem, y['knee'], y['hip'], y_top-.08, y_top], [.33*sc, .30*sc, .25*sc, .19*sc, .16*sc])
    wr_y = lambda yy: np.interp(yy, [y_hem, y['knee'], y['hip'], y_top], [.13, .11, .08, .02])
    ts_ = np.clip((ys-st_a[1])/(st_b[1]-st_a[1]), 0, 1); xs_st = st_a[0]+ts_*(st_b[0]-st_a[0]); zs_st = st_a[2]+ts_*(st_b[2]-st_a[2])
    zst = zs_st-.026-wr_y(ys)*np.clip(xs_st/w_y(ys), -1, 1)**2                              # the panel clears the staff where it crosses
    zst = np.where((ys > min(st_a[1], st_b[1])) & (ys < max(st_a[1], st_b[1])), zst, 0.)
    gap = .016+.020*ss(y_top, y_top-.14, ys)
    zr = np.minimum(zb-gap, zst)
    z_env = np.minimum.accumulate(zr[::-1])[::-1]                                             # hangs straight from whatever sticks out above
    z_env = z_env-.045*ss(y['knee']+.10, y_hem, ys)                                            # flares out a little toward the hem
    def hem_y(x): return y_hem+.016*np.sin(x*61.+1.3)+.010*np.sin(x*137.)-.040*np.maximum(np.sin(x*2*np.pi/.043+.7), 0)**6
    t_cl = .0060
    def panel(p):
        yy = p[:, 1]; x = p[:, 0]; ze = np.interp(yy, ys, z_env); w = w_y(yy); wr = wr_y(yy)
        fold = (.006+.012*ss(y['hip'], y_hem, yy))*np.sin(x*2*np.pi/.085+.4)
        zc = ze+wr*(x/w)**2+fold; slope = 2*wr*x/w**2+(.006+.012*ss(y['hip'], y_hem, yy))*2*np.pi/.085*np.cos(x*2*np.pi/.085+.4)
        d = np.abs(p[:, 2]-zc)/np.sqrt(1+slope**2)-t_cl
        return np.maximum.reduce([d, np.abs(x)-w, yy-y_top, hem_y(x)-yy])
    gapf = lambda p: np.maximum.reduce([np.abs(p[:, 0])-(.030+.060*ss(-190., -260., hy(p)))*sc, .02-p[:, 2], hy(p)-(-185.)])   # front opening of the mantle
    mtor = k.torso(bottom=y['chest']-.06, neck_mm=-130., armhole=1.0)
    mreg = lambda p: np.minimum(mtor(p), arm_reg(p, -.2, .48))
    def mth(p):
        hq = hy(p); roll = .022*gs((hq+170.)/20., 1)                                            # rolled collar at the base of the neck
        return .012+roll+.004*ss(.40, .20, side_t(p))*(side_d(p) < .16)
    def mantle(p):
        fb = f(p); u = np.maximum(fb-mth(p)-moss(p), mreg(p)); u = np.maximum(u, (hy(p)-(-128.))*hs); return np.maximum(u, -gapf(p))
    def cloak_f(p):
        pan = panel(p)-moss(p)*.6; return smin(mantle(p), pan, .02)
    cloak = Fn(cloak_f)
    def cloak_w(v):
        Wr, _ = rig.weights(S, B, v); W = np.zeros_like(Wr); yy = v[:, 1]
        a = ss(y['hip'], y_top-.06, yy); W[:, S['spine3']] = a; W[:, S['pelvis']] = 1-a
        Ws = k.skirt_weights(v, .30); low = ss(y['hip'], y['hip']-.12, yy)
        W = W*(1-low[:, None])+Ws*low[:, None]
        onb = ss(.030, .016, f(v))*(yy > y['chest']-.12)                                       # the mantle follows the shoulders and upper arms
        return W*(1-onb[:, None])+Wr*onb[:, None]
    # ---------------------------------------------------------------- bracket fungi stepping down the spine, gills faintly lit
    shelves = []; gills = []; sh_info = []
    def bracket(c, r, low=.45):                                                                # half-moon shelf: domed top, flatter underside
        r = np.asarray(r, float)
        def fn(p):
            q = p-c; rr = np.c_[np.full(len(q), r[0]), np.where(q[:, 1] > 0, r[1], r[1]*low), np.full(len(q), r[2])]
            k0 = length(q/rr); k1 = length(q/rr**2); return k0*(k0-1.)/np.maximum(k1, 1e-9)
        return fn
    for i in range(5):                                                                         # per the turnaround: 37 cm wide at the top down to 25, 19 cm out to 12
        yi = y['shoulder']-.070*sc-i*.130*sc; xi = (.028 if i % 2 else -.022)*sc
        zo = float(np.interp(yi, ys, z_env))+float(wr_y(yi))*(xi/float(w_y(yi)))**2-t_cl
        rx, ry, rz = (.175-.016*i)*sc, (.050-.004*i)*sc, (.125-.012*i)*sc; c = V(xi, yi, zo+.008)   # rooted in the cloak, standing out behind it
        b1 = bracket(c, (rx, ry*.62, rz)); b2 = bracket(c+V(0, ry*.35, rz*.35), (rx*.68, ry*1.05, rz*.55)); b3 = bracket(c+V(0, -ry*.45, rz*.15), (rx*.82, ry*.45, rz*.78))
        def top(p, b1=b1, b2=b2, b3=b3, c=c):                                                     # tiers of growth: thick at the root, thin lobed lip
            q = p-c; lob = .006*np.sin(np.arctan2(q[:, 0], -q[:, 2])*7.+i)+.0015*noise(p*1000., 9., 5+i)
            return smin(smin(b1(p)+lob, b2(p), .012), b3(p)+lob, .008)
        shelves.append(Fn(lambda p, top=top, zo=zo: np.maximum(top(p), p[:, 2]-(zo+.010)), c-V(rx, ry, rz)-.02, c+V(rx, ry, .03)))
        gl = bracket(c-V(0, ry*.45-.0015, .004), (rx*.90, .0035, rz*.88), 1.)
        gills.append(Fn(lambda p, gl=gl, zo=zo: np.maximum(gl(p), p[:, 2]-(zo-.002)), c-V(rx, ry, rz)-.02, c+V(rx, ry, .03)))
        sh_info.append((c, rx, rz))
    fungi = Union(shelves, k=.004); gillf = Union(gills, k=.002)
    fg_lo = np.min([s_[0] for s_ in sh_info], 0)-V(.22, .08, .22); fg_hi = np.max([s_[0] for s_ in sh_info], 0)+V(.22, .08, .04)
    # ---------------------------------------------------------------- ranger shirt (sleeves pushed up), trousers with patched knees
    t_sl = 1.30
    stor = k.torso(bottom=y['waist']-.07, neck_mm=-175., armhole=1.0)
    sreg = lambda p: np.minimum(stor(p), arm_reg(p, -.2, t_sl))
    yc_ = y['chest']
    def pocket(p):                                                                             # two flapped chest pockets, a button placket, a rolled collar
        ax_ = np.abs(p[:, 0]); fr = p[:, 2] > .02
        box = np.maximum(np.abs(ax_-.080*sc)-.040*sc, np.abs(p[:, 1]-(yc_+.000))-.050*sc)
        flap = np.maximum(np.abs(ax_-.080*sc)-.043*sc, np.abs(p[:, 1]-(yc_+.046*sc))-.013*sc)
        plk = np.maximum(ax_-.014, (y['waist']-.07)-p[:, 1])
        return fr*(.0026*ss(.002, -.002, box)+.0022*ss(.002, -.002, flap)+.0012*ss(.002, -.002, plk))
    sth = lambda p: .0060+.0045*ss(t_sl-.16, t_sl-.06, side_t(p))*(side_d(p) < .16)+.0034*gs((hy(p)+180.)/9., 1)+pocket(p)
    shirt = k.layer(sreg, sth)
    boot_top = y['ankle']+.140*sc
    knees = [k.bone('calf_'+sd)+V(0, .012, .052) for sd in 'LR']
    def tth(p):
        pad = np.maximum(*[ss(1.05, .9, length((p-c)/V(.050, .060, .045))) for c in knees])
        cargo = ss(.004, -.004, np.maximum(np.abs(np.abs(p[:, 0])-.115*sc)-.045*sc, np.abs(p[:, 1]-(y['knee']+.17))-.060*sc))*(np.abs(p[:, 0]) > .07)   # cargo pockets on the outer thighs
        return .0085+.0016*pad+.0050*cargo+.0012*np.sin(p[:, 1]*2*np.pi/.07)*ss(y['knee']+.1, y['knee']-.1, p[:, 1])
    treg = k.legs(top=y['waist']+.02, bottom=boot_top-.015)
    trousers = k.layer(treg, tth)
    # ---------------------------------------------------------------- canvas belt, knife in a sheath on the right hip, seed pouches on the left
    yb = y['waist']-.005; bh = .019*sc
    belt = Fn(lambda p: np.maximum.reduce([np.abs(f(p)-.0125)-.0030, np.abs(p[:, 1]-yb)-bh, np.abs(p[:, 0])-.40]))
    def gradn(c):
        e = 4e-4; return nrm(np.array([f(c[None]+e*np.eye(3)[j])[0]-f(c[None]-e*np.eye(3)[j])[0] for j in range(3)]))
    kn_c = k.on(V(-.150*sc, yb-.065*sc, .030)[None], .015)[0]; kn_n = gradn(kn_c); kn_R = frame_from(kn_n, V(0, 1, 0))
    sheath = RBox(kn_c, (.020*sc, .070*sc, .010), .006, kn_R)
    handle = k.cyl(kn_c+kn_R[:, 1]*.068*sc, kn_c+kn_R[:, 1]*.150*sc, .0115, .0105)
    pouches = []
    for xx, sz in ((.120, 1.), (.165, .85)):
        c0 = k.on(V(xx*sc, yb-.050*sc, .060)[None], .026*sz)[0]
        pouches += [Ellipsoid(c0, (.030*sz, .036*sz, .024*sz)), Capsule(c0+V(0, .030*sz, 0), c0+V(0, .050*sz, -.004), .010*sz, .007)]
    leather = Union([belt, sheath, handle]+pouches, k=.003)
    # ---------------------------------------------------------------- high-laced boots
    def boot_f(p):
        yy = p[:, 1]; fb = f(p)
        shell = np.maximum(fb-.0064-.0020*ss(boot_top-.04, boot_top, yy), np.maximum(yy-boot_top, np.abs(p[:, 0])-.30))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(yy, .026), p[:, 2]])-.0070, yy-.024); sole = np.maximum(sole, -yy)
        return smin(shell, sole, .003)
    boots = Fn(boot_f)
    # ---------------------------------------------------------------- battered bush hat (head millimetres): pinched crown, soft drooping brim, moss on top
    Fc = B['face']; base = Fc.base if hasattr(Fc, 'base') else Fc.field
    hc = V(0., 46., -16.); Eo = Ellipsoid(hc, (92., 86., 114.)); Ei = Ellipsoid(hc, (85., 79., 107.))
    y_rim = lambda q: 44.-8.*ss(40., -100., q[:, 2])
    def hat_mm(q):
        yr = y_rim(q); pinch = 5.*gs(q[:, 0]/16., 1)*ss(90., 125., q[:, 1])                       # a crease along the top of the crown
        crown = np.maximum(np.maximum(Eo(q)+pinch, -(Ei(q)+pinch)), (yr-2.)-q[:, 1])
        bump = np.where(q[:, 1] > 100., -2.0*np.clip(fbm(q*.9, 10.), -1, 1), 0.)                # moss growing on the crown
        crown = crown+bump*ss(100., 120., q[:, 1])
        ex = q[:, 0]/92.; ez = (q[:, 2]+16.)/114.; rr = np.sqrt(ex**2+ez**2); s_ = np.clip((rr-1.)/.72, 0, 1.2)
        th = np.arctan2(ex, ez); droop = 24.*s_**1.6+6.*np.sin(4.*th+.6)*s_-6.*ss(.3, -.5, np.cos(th))*s_
        yb_ = yr-2.-droop
        brim = smax(smax(np.abs(q[:, 1]-yb_)-4.0, (rr-1.72)*60., 2.), -(Ei(q)), 1.5)
        band = np.maximum(np.maximum(Eo(q)-2.4, -Ei(q)), np.abs(q[:, 1]-(yr+8.))-7.)
        return smin(np.minimum(crown, band), brim, 3.)
    hat = Fn(lambda p: hat_mm(k.head_mm(p))*hs)
    # ---------------------------------------------------------------- plait from the nape down into the cloak collar
    def onto(q, off):
        q = np.array(q, float)
        for _ in range(8):
            e = .5; g = np.stack([(base(q+e*np.eye(3)[j])-base(q-e*np.eye(3)[j]))/(2*e) for j in range(3)], 1)
            q = q-((base(q)-off)/np.maximum((g*g).sum(1), 1e-6))[:, None]*g
        return q
    q0 = onto([[0., -22., -92.]], 10.)[0]; p0 = k.from_head_mm(q0)
    pl = [p0]
    for dy in (.035, .070, .105):
        yy_ = p0[1]-dy*sc; pl.append(V(0., yy_, min(k.back_z(0., yy_)-.011, p0[2]-.004)))
    from costume import _poly
    plp = _poly(pl, 30); Lp = np.r_[0, np.cumsum(length(np.diff(plp, axis=0)))]
    def plait_f(p):
        d, t = _seg_dist(p, plp); u = t*Lp[-1]                                                    # three-strand lobes
        r = (.0105-.0025*t)*sc*(1.+.16*np.cos(u*2*np.pi/.022))
        return d-r
    plait = Fn(plait_f)
    def plait_w(v):
        W = np.zeros((len(v), len(S.names))); a = ss(y['neck']+.01, p0[1]-.01, v[:, 1]); W[:, S['head']] = a; W[:, S['neck']] = 1-a; return W
    # ---------------------------------------------------------------- greenstone drop on a cord at the throat
    yp = y['shoulder']-.030*sc; pc = V(0, yp, k.front_z(0, yp)+.009); ptop = pc+V(0, .022, -.002)
    drop = Union([Ellipsoid(pc, (.0095, .013, .0055)), Capsule(pc+V(0, .006, 0), ptop, .0065, .0030)], k=.004)
    cord = []
    for s_ in (1, -1):
        cord.append(k.path([ptop+V(0, .004, 0), V(s_*.018, yp+.040, k.front_z(s_*.018, yp+.04)+.003), V(s_*.036, yp+.060, k.front_z(s_*.036, yp+.06)+.002)], 16, .0018))
    def cord_f(p):
        o = np.full(len(p), 1.)
        for P in cord: d, _ = _seg_dist(p, P); o = np.minimum(o, d-.0013)
        return o
    pendant = Union([drop, Fn(cord_f, pc-.08, pc+.08)], k=.0015)
    # ---------------------------------------------------------------- parts (11)
    keep_out = lambda p: f(p) > -.002
    parts = [
        Part('cloak', cloak, (-.42, y_hem-.08, -.40), (.42, k.from_head_mm(V(0, -125, 0))[1], .25), .0021, 3700, FABRIC, keep=keep_out, weights=cloak_w),
        Part('fungi', fungi, fg_lo, fg_hi, .0014, 1800, STONE, keep=None, weights=cloak_w),
        Part('gills', gillf, fg_lo, fg_hi, .0013, 220, GLOW, keep=None, weights=cloak_w),
        Part('shirt', shirt, (-.60, y['waist']-.10, -.20), (.60, k.from_head_mm(V(0, -170, 0))[1], .20), .0018, 2800, FABRIC, keep=keep_out),
        Part('trousers', trousers, (-.30, boot_top-.04, -.20), (.30, y['waist']+.05, .20), .0022, 1300, FABRIC, keep=None),
        Part('leather', leather, (-.30, yb-.12, -.22), (.30, yb+.18, .22), .0011, 900, LEATHER, keep=None),
        Part('boots', boots, (-.25, -.005, -.14), (.25, boot_top+.02, .32), .0018, 1100, LEATHER, keep=None),
        Part('hat', hat, k.from_head_mm(V(-185, -10, -215)), k.from_head_mm(V(185, 150, 200)), .0012, 2600, FABRIC, rigid='head', keep=None),
        Part('plait', plait, plp.min(0)-.03, plp.max(0)+.03, .0011, 450, HAIRVOL, keep=None, weights=plait_w),
        Part('pendant', pendant, pc-.09, pc+.09, .0006, 260, STONE, rigid='neck', keep=None),
        Part('staff', staff, np.minimum(st_a, st_b)-.07, np.maximum(st_a, st_b)+.07, .0013, 600, LEATHER, rigid='spine2', keep=None),
    ]
    regions = dict(cloak=lambda p: np.maximum(mreg(p), (hy(p)-(-128.))*hs), shirt=sreg, legs=k.legs(top=y['waist'], bottom=boot_top-.015), boots=k.feet(top=boot_top))
    info = dict(k=k, sc=sc, y_hem=y_hem, y_top=y_top, sh_info=sh_info, yb=yb, bh=bh, kn=(kn_c, kn_R), knees=knees, boot_top=boot_top, hc=hc,
                y_rim=y_rim, plp=plp, staff=(st_a, st_b, pod), hides={'shirt': treg}, t_sl=t_sl)
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    moss1, moss2 = lin('#4f6a2e'), lin('#7f9a3c'); wool = lin('#3a3a2a'); olive = lin(cov.get('ranger shirt', {}).get('color', '#5b5a3e'))
    hatc = lin(cov.get('bush hat', {}).get('color', '#6a6448')); bootc = lin(cov.get('boots', {}).get('color', '#3a2a1e')); mud = lin('#4a3a28')
    cream = lin(prp.get('bracket fungi x5', {}).get('color', '#e8dfc8')); tanr = lin('#b89a6a'); lime = lin('#b8f04a'); canvas = lin('#7a7254')
    lea = lin(prp.get('knife + seed pouches', {}).get('color', '#4a3a28')); woodc = lin(prp.get('carved staff with seed-pod rattle', {}).get('color', '#6a4a2e'))
    green = lin('#3f6a4a'); cordc = lin('#2a2420'); hairc = lin(spec.get('hair', {}).get('color', '#140e0c')); grey = lin('#8a8680')

    def stitch(d, along, w=.0006, gap=.004): return gs(d/w, 1.)*(np.sin(along*2*np.pi/gap) > -.2)

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]; idx = np.where(m)[0]
            if nm == 'cloak':
                mix = np.clip(.4+.6*fbm(q, 9.)+.2*g1, 0, 1); c = moss1*(1-mix[:, None])+moss2*mix[:, None]
                tufts = np.clip(fbm(q, 2.2)*1.6+.4*noise(q, 1.1, 11), -1, 1); c = c*(.80+.25*tufts[:, None])
                bare = np.clip(fbm(q, 4.)*1.6-.9, 0, 1)*ss(info['y_hem']+.30, info['y_hem'], yy)        # worn wool showing at the hem
                c = c*(1-bare[:, None])+wool*bare[:, None]
                inside = nn[:, 2] > .4; c = np.where((inside & (z < -.05))[:, None], wool*(1+.1*g2[:, None]), c)
                fern = (yy < info['y_hem']+.12)*(np.clip(noise(q, .08, 13), 0, 1) > .55)                 # small ferns at the hem
                c = np.where(fern[:, None], lin('#5a8a34')*(1+.2*g1[:, None]), c)
                C[m] = c*.85; H[m] = .55e-3*tufts+.05e-3*g3; R[m] = .95; AO[idx] *= .85+.15*np.clip(tufts+.5, 0, 1)
            elif nm == 'fungi':
                c = cream*(1+.05*g2[:, None]); r = np.full(len(p), .85)
                for (cc, rx, rz) in info['sh_info']:
                    near = length((p-cc)/V(rx+.01, .05, rz+.01)) < 1.2
                    rad = length(((p-cc)*V(1, 0, 1))/V(rx, 1, rz)); ring = gs(np.sin(rad*2*np.pi*9.), .35)*near
                    c = c*(1-.35*ring[:, None])+tanr*.35*ring[:, None]; edge = ss(.85, .98, rad)*near; c = c*(1+.10*edge[:, None])
                    under = near & (nn[:, 1] < -.3); c = np.where(under[:, None], lin('#8a7658')*(1+.08*g1[:, None]), c)
                C[m] = c; H[m] = .03e-3*g3; R[m] = r
            elif nm == 'gills':
                C[m] = lin('#6a5a40')*(1+.15*g2[:, None]); R[m] = .9
            elif nm == 'shirt':
                c, h, r = paint_material(FABRIC, olive, p, nn, seed=3); fade = np.clip(.5+fbm(q, 5.), 0, 1); c = c*(1+.12*fade[:, None])
                ta = np.where(x >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); roll = (ta > info['t_sl']-.18) & (ta < info['t_sl']+.05)
                h = h-.30e-3*roll*gs(np.cos((ta-info['t_sl'])*np.pi/.05)/.35, 1)
                btn = (z > .03)*gs(np.abs(x)/.0035, 1)*gs(np.sin(yy*2*np.pi/.080)/.25, 1); c = c*(1-.35*btn[:, None]); h = h+.3e-3*btn
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, olive, p, nn, seed=5)
                for kc in info['knees']:
                    e = length((p-kc)/V(.050, .060, .045)); patch = ss(1.0, .92, e); c = c*(1-patch[:, None])+olive*.78*patch[:, None]
                    h = h+.12e-3*stitch((e-.93)*.05, x+yy)
                mudm = ss(.30, .16, yy)*np.clip(.5+fbm(q, 5.), 0, 1); c = c*(1-.4*mudm[:, None])+mud*.4*mudm[:, None]
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'leather':
                c, h, r = paint_material(LEATHER, lea, p, nn, wear=.5, seed=7)
                onb = np.abs(yy-info['yb']) < info['bh']+.002
                cb, hb, rb = paint_material(FABRIC, canvas, p, nn, seed=8); c = np.where(onb[:, None], cb, c); r = np.where(onb, .85, r)
                kc, kR = info['kn']; lq = (p-kc)@kR; hdl = lq[:, 1] > .066; c = np.where(hdl[:, None], woodc*(1+.15*g1[:, None]), c)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, bootc, p, nn, wear=.6, seed=9)
                sole = ss(.026, .020, yy); c = c*(1-sole[:, None])+lin('#1e1a16')*sole[:, None]
                fr = (z > .02) & (yy > .05) & (yy < info['boot_top']); ax_ = np.abs(np.abs(x)-np.abs(k.bone('foot_L')[0]))
                lace = gs(np.abs((yy*120) % 1-.5)/.12, 1)*ss(.012, .006, ax_)*fr; h = h+.30e-3*lace; c = c*(1-.35*lace[:, None])
                mudm = ss(.11, .05, yy)*np.clip(.6+fbm(q, 6.), 0, 1); c = c*(1-.6*mudm[:, None])+mud*.6*mudm[:, None]; r = r+.2*mudm
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'hat':
                qh = k.head_mm(p); c, h, r = paint_material(FABRIC, hatc, p, nn, seed=11)
                stain = np.clip(fbm(q, 4.)*1.2, 0, 1); c = c*(1-.25*stain[:, None])
                band = np.abs(qh[:, 1]-(info['y_rim'](qh)+8.)) < 7.5; c = np.where(band[:, None], lin('#3a3428'), c)
                mossm = ss(100., 112., qh[:, 1])*np.clip(.4+fbm(q*.9, 10.)*1.4, 0, 1); c = c*(1-mossm[:, None])+moss1*(1+.2*g1[:, None])*mossm[:, None]
                rr_ = np.sqrt((qh[:, 0]/92.)**2+((qh[:, 2]+16.)/114.)**2); edge = ss(1.62, 1.70, rr_); c = c*(1-.25*edge[:, None])
                h = h+.12e-3*stitch((rr_-1.64)*.06, qh[:, 0]+qh[:, 2])
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'plait':
                plp = info['plp']; d, t = _seg_dist(p, plp); tang = nrm(plp[min(len(plp)-1, 2)]-plp[0])
                c, h, r = paint_material(HAIRVOL, hairc, p, nn, wear=tang); gm = np.clip(noise(q, .9, 17)*1.5-.3, 0, 1)*.7
                C[m] = c*(1-gm[:, None])+grey*gm[:, None]; H[m] = h; R[m] = r
            elif nm == 'pendant':
                near = (p[:, 1] < k.y['shoulder']-.005)
                c = np.where(near[:, None], green*(1+.25*fbm(q, 6.)[:, None]), cordc); C[m] = np.clip(c, 0, 1); R[m] = np.where(near, .14, .7)
            elif nm == 'staff':
                a_, b_, pod = info['staff']; d = b_-a_; t = ((p-a_)@d)/(d@d)
                c = woodc*(1+.12*g1[:, None]); carve = gs(np.sin(t*2*np.pi*22.), .30)*(t < .30); c = c*(1-.35*carve[:, None])
                podm = length(p-pod) < .05; c = np.where(podm[:, None], lin('#8a6a3a')*(1+.15*g2[:, None]), c)
                C[m] = c; H[m] = .20e-3*carve; R[m] = .7
            else:
                c, h, r = paint_material(FABRIC, olive, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
