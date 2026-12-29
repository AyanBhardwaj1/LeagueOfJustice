"""Tangent (slot 14, the sorcerer): Noor Haddad's signature costume "Elevation".

A structured white hijab wrapped close round the face and smooth to the shoulders and the top of the chest, a technical
pencil tucked at its edge; a faceted white coat in bonded cotton with hard angular shoulders standing past the deltoid,
flat triangular panels like folded card (printed faintly with drafting lines), drafting pencils in the breast pocket,
and a hem cut on the diagonal, knee at the front and calf at the back; slate trousers; grey leather ankle boots; a
brass-and-black drafting pen in her right hand; and the set square (a 50 x 38 cm right triangle of white enamelled
metal with brass edges and a triangular cut-out) hanging behind her left shoulder, where the game turns it round her.

Palette (docs/art/fighters/tangent.md): coat #f2f1ec, hijab #eceae4, slate #4a4f55, boots #55595e, brass #b8954a;
the cyan #18c8ff is the drawn lines (effects only). Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, smin, Fn, Union, Capsule, RBox, Ellipsoid
from facepaint import noise, fbm

PAL = dict(coat='#f2f1ec', seam='#c8c8c4', line='#d6d8dc', hijab='#eceae4', slate='#4a4f55', boot='#55595e', brass='#b8954a', black='#141416', enamel='#f0f0ec',
           pencil='#3a3e44')

def drape(f, y0, y1, zc, NT=120, NY=48):
    th_ = np.linspace(-np.pi, np.pi, NT, endpoint=False); yy = np.linspace(y0, y1, NY); TH, YY = np.meshgrid(th_, yy, indexing='ij')
    dx, dz = np.sin(TH).ravel(), np.cos(TH).ravel(); r = np.full(TH.size, .42); Yr = YY.ravel()
    for _ in range(160):
        d = f(np.stack([r*dx, Yr, zc+r*dz], 1)); r = np.where(d > .0006, np.maximum(r-np.clip(d, .0006, .03)*.9, 0.), r)
    R = r.reshape(NT, NY); R = np.maximum.accumulate(R[:, ::-1], axis=1)[:, ::-1]
    for _ in range(3): R = np.maximum(R, (np.roll(R, 1, 0)+np.roll(R, -1, 0))/2-.002)
    return R, yy, th_

def hand_frame_R(B):
    Rh = B['hand'][3]; M = np.diag([-1., 1., 1.]); return M@Rh[:, 0], M@Rh[:, 1], M@Rh[:, 2]

def coat_weights(k, S, B, yw, stiff=.5):
    """Weights for a coat whose skirt hangs below the waist: the body's own weights above, blending to skirt weights
    (pelvis and the nearer thigh, never the calves) over the ten centimetres below the waist."""
    import rig
    def w(v):
        a = ss(yw, yw-.10, v[:, 1])
        for s_ in (1, -1):                                                                   # the sleeves hang below the waist in the bind pose: they stay on the arm
            t_, d_ = k.arm_t(v, s_); a = np.where((v[:, 0]*s_ > .05) & (t_ > .2) & (d_ < .13), 0., a)
        a = a[:, None]; return (1-a)*rig.weights(S, B, v)[0]+a*k.skirt_weights(v, stiff=stiff)
    return w

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82; hs = k.hd.s/1000.
    parts = []; regions = {}
    Fc = B['face']; hbase = Fc.base if hasattr(Fc, 'base') else Fc.field
    xarm = abs(k.bone('upperarm_L')[0])-.01
    # ================================================================== coat: upper body and long sleeves, closed to the waist
    ctor = k.torso(bottom=Y['waist']-.03, neck_mm=-168., armhole=1.0); cslv = k.sleeves(0., 1.92)
    creg = lambda p: np.minimum(ctor(p), cslv(p))
    def ct(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > xarm
        return .0065+arm*(.0040*ss(.2, 1.0, t)+.0030*ss(1.4, 1.9, t))
    upper = k.layer(creg, ct)
    # the skirt: faceted panels from the waist, the hem on the diagonal (knee in front, calf behind), open at the front
    yw = Y['waist']-.010; ykn = Y['knee']+.02; ycalf = Y['knee']-.20; zc = float(J['hip'][2])
    def f_noarm(p):                                                                        # the skirt hangs from the hips, not round the hands
        o = f(p)
        for s_ in (1, -1):
            t_, d_ = k.arm_t(p, s_); o = np.where((p[:, 0]*s_ > xarm-.04) & (t_ > .35) & (d_ < np.where(t_ > 1.8, .26, .10)), np.maximum(o, .05), o)
        return o
    R, yy, th_ = drape(f_noarm, ycalf-.05, yw+.04, zc); R = R+(.0065+.016*ss(yw, ykn, yy)+.020*ss(Y['hip'], ycalf, yy)**2)[None, :]
    NF = 14; fa = np.linspace(-np.pi, np.pi, NF, endpoint=False)+np.pi/NF                       # facet corners
    RF = np.stack([np.interp(fa, th_, R[:, j], period=2*np.pi) for j in range(len(yy))], 1)
    def Rk(th, y):
        j = np.clip((y-yy[0])/(yy[1]-yy[0]), 0, len(yy)-1.001); j0 = np.floor(j).astype(int); b = j-j0
        u = (th-fa[0])/(2*np.pi/NF) % NF; i0 = np.floor(u).astype(int) % NF; i1 = (i0+1) % NF; a = u-np.floor(u)
        r0 = RF[i0, j0]*(1-b)+RF[i0, j0+1]*b; r1 = RF[i1, j0]*(1-b)+RF[i1, j0+1]*b
        ang = 2*np.pi/NF; c0 = np.cos(a*ang-ang/2)/np.cos(ang/2)                            # flat chord between the corners
        return (r0*(1-a)+r1*a)/np.maximum(c0, .5)
    def skirt_f(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z); rr = np.hypot(x, z)
        hem = ykn+(ycalf-ykn)*(1-np.cos(th))/2
        gapw = .025+.11*ss(yw, ykn, y)                                                      # radians either side of the front
        return np.maximum.reduce([np.abs(rr-Rk(th, y)-.0036)-.0036, hem-y, y-(yw+.02), gapw-np.abs(th)])
    shoulders = []
    for s in (1, -1):                                                                        # hard folded-card shoulders standing past the deltoid, sewn into the coat
        sd = 'L' if s > 0 else 'R'; sh = k.bone('upperarm_'+sd); c = V(sh[0]+s*.022, Y['shoulder']+.030, sh[2]-.004)
        Rs = k.frame(V(0, 0, 1), up=V(-s*.10, 1, 0))
        def shp(p, c=c, Rs=Rs, s=s):
            q = (p-c)@Rs; xo = q[:, 0]*s                                                       # xo out along the shoulder
            top = q[:, 1]-.010+.10*np.maximum(-xo, 0)*0                                         # flat top plane
            bevel = (q[:, 1]-.010)+(xo-.055)*.9                                                 # the outer corner cut on a 45
            return np.maximum.reduce([top, -q[:, 1]-.030, bevel, np.abs(q[:, 2])-.070, -xo-.080, xo-.090])
        shoulders.append(Fn(lambda p, g=shp: smax(g(p), -(f(p)-.004), .002), c-.16, c+.16))
    coat = Union([upper, Fn(skirt_f)]+shoulders, k=.006)
    parts.append(k.part('coat', coat, (-.85, ycalf-.04, -.34), (.85, Y['neck']+.08, .34), .0018, 6200, FABRIC, keep_out=False, weights=coat_weights(k, S, B, yw, .55)))
    regions['coat'] = creg
    # ================================================================== slate trousers, grey ankle boots
    yboot = Y['ankle']+.085; ytr = Y['waist']+.010
    def tr_t(p):
        t = np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); return .0032+.0030*ss(.4, 1.3, t)
    parts.append(k.part('trousers', k.layer(k.legs(top=ytr, bottom=yboot-.010), tr_t), (-.32, yboot-.04, -.22), (.32, ytr+.02, .22), .0021, 1500, CLOTH, keep_out=False))
    regions['trousers'] = k.legs(top=ytr, bottom=yboot-.005)
    boot_reg = k.feet(top=yboot); zh = float(J['heel'][2])
    def boot_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p); shell = np.maximum(b-.0040-.0025*ss(yboot-.03, yboot, y), boot_reg(p))
        heel = ss(zh+.070, zh+.055, z); sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .010+.020*heel), z])-.0050, y-.010-.020*heel, -y-.0004])
        return np.minimum(shell, sole)
    parts.append(k.part('boots', Fn(boot_f), (-.25, -.005, -.13), (.25, yboot+.03, .30), .0015, 800, LEATHER, keep_out=False))
    regions['boots'] = boot_reg
    # ================================================================== hijab: close round the face, smooth over the neck to the shoulders and top of the chest
    def face_open(q):                                                                          # the oval the face shows through
        return 1.-np.sqrt((q[:, 0]/57.)**2+((q[:, 1]+27.)/(77.))**2)
    def hij_mm(q):
        b = hbase(q); th = 8.+3.*ss(40., 110., q[:, 1])
        fold = 2.5*gs((np.abs(q[:, 0])-58.)/5., 1)*ss(-10., 20., q[:, 1])*ss(80., 30., q[:, 1])*(q[:, 2] > -10.)   # a crisp fold at each temple
        head = np.maximum(b-th-fold, -(b-1.5))                                                # a shell over the head, hollow inside
        return smax(head, np.where(q[:, 2] > 20., face_open(q)*40., -1.), 4.)
    neck_c = V(0., Y['neck']+.015, float(k.bone('neck')[2]))
    def hij(p):
        q = k.head_mm(p); h = hij_mm(q)*hs
        cone_y = np.clip((neck_c[1]+.06-p[:, 1])/.13, 0, 1)                                  # a smooth drape from under the chin to the shoulders
        rx = .060+.110*cone_y**.8; rz = .065+.060*cone_y**.8
        dd = np.hypot(p[:, 0]/rx, (p[:, 2]-neck_c[2]-.010*cone_y)/rz)-1.; drape_ = dd*np.minimum(rx, rz)
        drape_ = np.maximum.reduce([drape_, (Y['shoulder']-.075)-p[:, 1], p[:, 1]-(neck_c[1]+.10)])
        neckw = np.maximum.reduce([f(p)-.0105, (Y['shoulder']-.06)-p[:, 1], (k.head_mm(p)[:, 1]+60.)*hs])   # wrapped snug round the throat and nape
        shell = smin(smin(h, drape_, .025), neckw, .015)
        open_ = np.where(k.head_mm(p)[:, 2] > 20., face_open(q)*40.*hs, -1.)
        return smax(np.maximum(shell, -(f(p)-.0035)), open_, .004)
    hlo = np.minimum(k.from_head_mm(V(-125, -260, -130)), V(-.22, Y['shoulder']-.10, -.20)); hhi = np.maximum(k.from_head_mm(V(125, 160, 130)), V(.22, Y['neck'], .20))
    def hij_w(v):
        yh = k.head_mm(v)[:, 1]; a = ss(-120., -175., yh); b = ss(Y['neck']+.02, Y['shoulder']-.03, v[:, 1])
        return {'head': (1-a), 'neck2': a*(1-b)*.5, 'neck': a*(1-b)*.5, 'spine3': a*b}
    parts.append(Part('hijab', Fn(hij), hlo, hhi, .0015, 3000, CLOTH, keep=lambda p: f(p) > -.002, weights=hij_w))
    pc0 = k.from_head_mm(V(-70., 30., 20.)); pc1 = k.from_head_mm(V(-62., -30., 58.))       # a technical pencil tucked at the hijab's edge, by her right temple
    parts.append(Part('pencil', k.cyl(pc0, pc1, .0042, .0040), np.minimum(pc0, pc1)-.03, np.maximum(pc0, pc1)+.03, .0006, 80, METAL, rigid='head'))
    # pencils in the coat's breast pocket
    pp = project(lambda p: f(p)-ct(p), np.array([[.085, Y['chest']-.010, k.front_z(.085, Y['chest']-.010)+.03]]), .004)[0]
    pens = Union([k.cyl(pp+V(dx, -.020, 0), pp+V(dx, .030+.006*i, 0), .0038, .0036) for i, dx in enumerate((-.008, .004))], k=0)
    parts.append(Part('pencils', pens, pp-.06, pp+.06, .0006, 100, METAL, rigid='spine3'))
    # ================================================================== the drafting pen in her right hand
    fing, back, thumb = hand_frame_R(B); fing = nrm(fing); back = nrm(back-fing*(back@fing)); up = nrm(np.cross(fing, back)); up = up if up@thumb > 0 else -up
    grip = k.bone('hand_R')+fing*.050*sc-back*.022*sc; pa = grip-up*.06; pb = grip+up*.09
    pen = Union([k.cyl(pa, pb, .0062, .0058), k.cyl(pb, pb+up*.012, .0040, .0010), k.cyl(pa-up*.006, pa+up*.020, .0068, .0068)], k=.001)
    parts.append(Part('prop_pen', pen, np.minimum(pa, pb)-.04, np.maximum(pa, pb)+.04, .0007, 160, METAL, rigid='hand_R'))
    # ================================================================== the set square, floating behind her right shoulder (the game turns it round her)
    sq_c = V(-.70, Y['shoulder']+.04, k.back_z(-.15, Y['shoulder'])-.10)                      # the right-angle corner, out past her right shoulder
    nq = nrm(V(.25, 0., 1.)); ux = nrm(np.cross(V(0, 1, 0), nq)); uy = np.cross(nq, ux); Rq = np.stack([ux, uy, nq], 1)
    A, Bv, Cv = V(0., 0., 0.), V(.50, 0., 0.), V(0., .38, 0.)                                  # legs 50 cm (toward her) and 38 cm (up)
    def tri_sd(q, a, b, c):
        d = np.full(len(q), -1e9)
        for p0, p1 in ((a, b), (b, c), (c, a)):
            e = p1-p0; n_ = nrm(V(e[1], -e[0], 0)); d = np.maximum(d, (q-p0)@n_)
        return d
    cen = (A+Bv+Cv)/3; inner = [cen+(v-cen)*.45 for v in (A, Bv, Cv)]
    def square(p):
        q = (p-sq_c)@Rq; outer = tri_sd(q, A, Cv, Bv) if tri_sd(cen[None], A, Cv, Bv)[0] < 0 else tri_sd(q, A, Bv, Cv)
        hole = tri_sd(q, inner[0], inner[2], inner[1]) if tri_sd(cen[None], inner[0], inner[2], inner[1])[0] < 0 else tri_sd(q, *inner)
        return smax(smax(outer, -hole, .003), np.abs(q[:, 2])-.004, .0015)
    wv = np.array([sq_c+Rq@v for v in (A, Bv, Cv)]); slo, shi = wv.min(0)-.03, wv.max(0)+.03
    parts.append(Part('prop_set_square', Fn(square, slo, shi), slo, shi, .0016, 420, METAL, rigid='spine3'))
    info = dict(k=k, sq_c=sq_c, Rq=Rq, tri=(A, Bv, Cv), inner=inner, pa=pa, up=up, yw=yw, ykn=ykn, ycalf=ycalf)
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1 = noise(mm, 2.2, 1)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1 = g1[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'coat':
                c, h, r = paint_material(FABRIC, C_['coat'], p, Nm, seed=3)
                a = np.stack([x, x*.5+y*.866, -x*.5+y*.866], 1)/.13; fr = np.abs(a-np.round(a))                # a triangular panel lattice
                seam = (fr.min(1) < .020); cell = np.floor(a).astype(int)@np.array([7, 13, 29]); shade = ((cell*2654435761) % 997)/997.
                grid = (np.abs(np.sin(x*2*np.pi/.025)) < .05) | (np.abs(np.sin(y*2*np.pi/.025)) < .05)          # faint drafting lines
                c = c*(.90+.10*shade[:, None])*(1-.05*np.clip(-Nm[:, 1], 0, 1)[:, None]); c = np.where(grid[:, None], c*.97+C_['line']*.03, c); c = np.where(seam[:, None], C_['seam'], c)
                C[m] = c; H[m] = h-.16e-3*seam+.05e-3*shade; R[m] = .75
            elif nm == 'hijab':
                c, h, r = paint_material(CLOTH, C_['hijab'], p, Nm, seed=5); C[m] = c; H[m] = h; R[m] = .8
            elif nm == 'trousers':
                C[m], H[m], R[m] = paint_material(CLOTH, C_['slate'], p, Nm, seed=6)
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, C_['boot'], p, Nm, wear=.4, seed=7); sole = ss(.012, .008, y); C[m] = c*(1-.4*sole[:, None]); H[m] = h; R[m] = r
            elif nm in ('pencil', 'pencils'):
                C[m] = C_['pencil']*(1+.2*k1[:, None]); H[m] = 0; R[m] = .4
            elif nm == 'prop_pen':
                t = (p-info['pa'])@info['up']; C[m] = np.where((t < .02)[:, None] | (t > .15)[:, None], C_['brass'], C_['black']); H[m] = 0; R[m] = .2
            elif nm == 'prop_set_square':
                ql = (p-info['sq_c'])@info['Rq']; edge = np.abs(np.abs(ql[:, 2])-.004) > .0012     # the rim faces are brass, the flat faces enamel
                ticks = (np.abs(ql[:, 2]) > .0035) & (np.abs(np.sin(ql[:, 0]*2*np.pi/.010)) < .12) & (ql[:, 1] < .022)
                c = np.where(edge[:, None], C_['brass'], C_['enamel']); c = np.where(ticks[:, None], C_['black'], c)
                C[m] = c; H[m] = 0; R[m] = np.where(edge, .25, .15)
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
