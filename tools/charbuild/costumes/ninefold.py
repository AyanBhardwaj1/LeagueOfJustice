"""Ninefold (slot 9, the psychic): Ravi Sethi's signature costume "Tenure".

A charcoal dastar with a defined front peak and layered folds, covering the ears, a lighter patka edge at the forehead;
round tortoiseshell glasses; a tailored grey single-breasted suit with a hip-length jacket (notched lapels, two buttons,
flap pockets, a fountain pen in the breast pocket); a white shirt and a deep teal tie; slim trousers; black brogues; and
nine different old watch faces stitched in a line along the top of the left sleeve, shoulder to wrist, each at its own
time. No helmet, no headset, no clock on the chest, no scarf, no bowler.

Palette (docs/art/fighters/ninefold.md): suit #7d8187, dastar #2f3236, watch cases #c8a454 (mixed brass, gold, steel),
tie #1f5c63, shirt #f2f0ea, brogues #1a1614; the lilac signal #d8c8ff is the echo and the shimmer (effects only).
Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, smin, Fn, Union, Capsule, RBox, Ellipsoid
from facepaint import noise, fbm

PAL = dict(suit='#4c5057', dastar='#2f3236', patka='#5a5e66', shirt='#f2f0ea', tie='#1f5c63', shoe='#1a1614', tort='#4a2a14', tort2='#a8682a',
           brass='#c8a454', gold='#d8b45a', steel='#b4b8bc', dial='#ece4d0', dial2='#1c1c1e', pen='#141418')
CASES = ['brass', 'steel', 'gold', 'steel', 'brass', 'gold', 'steel', 'brass', 'gold']
DIALS = ['dial', 'dial2', 'dial', 'dial', 'dial2', 'dial', 'dial2', 'dial', 'dial']
SQUARE = [False, True, False, False, True, False, False, True, False]
TIMES = [(10, 9), (3, 41), (7, 22), (12, 5), (5, 53), (1, 30), (8, 47), (11, 16), (4, 2)]   # hour, minute: nine different times
RIM = ([0., .55, .95, 1.55, 2.2, np.pi], [44., 38., 22., -46., -48., -40.])           # the dastar's lower edge (head-mm y) by angle from the front

def drape(f, y0, y1, zc, NT=120, NY=40):
    """Radius table of cloth hanging round the body between y0 and y1 (rays marched in, then the running maximum down)."""
    th_ = np.linspace(-np.pi, np.pi, NT, endpoint=False); yy = np.linspace(y0, y1, NY); TH, YY = np.meshgrid(th_, yy, indexing='ij')
    dx, dz = np.sin(TH).ravel(), np.cos(TH).ravel(); r = np.full(TH.size, .42); Yr = YY.ravel()
    for _ in range(160):
        d = f(np.stack([r*dx, Yr, zc+r*dz], 1)); r = np.where(d > .0006, np.maximum(r-np.clip(d, .0006, .03)*.9, 0.), r)
    R = r.reshape(NT, NY); R = np.maximum.accumulate(R[:, ::-1], axis=1)[:, ::-1]
    for _ in range(3): R = np.maximum(R, (np.roll(R, 1, 0)+np.roll(R, -1, 0))/2-.002)
    def tab(T, th, y):
        i = (th+np.pi)/(2*np.pi)*NT; j = np.clip((y-yy[0])/(yy[1]-yy[0]), 0, NY-1.001); i0 = np.floor(i).astype(int); j0 = np.floor(j).astype(int); a = i-i0; b = j-j0
        i0 = i0 % NT; i1 = (i0+1) % NT
        return T[i0, j0]*(1-a)*(1-b)+T[i1, j0]*a*(1-b)+T[i0, j0+1]*(1-a)*b+T[i1, j0+1]*a*b
    return R, yy, tab

def march(field, o, d, r0=.25, n=140):
    r = r0
    for _ in range(n):
        dd = float(field((o+d*r)[None])[0])
        if dd < .0003: break
        r -= min(max(dd, .0003), .02)*.9
    return o+d*r

def grad(field, c, e=8e-4):
    c = np.asarray(c, float); return nrm(np.array([float(field((c+d)[None])[0]-field((c-d)[None])[0]) for d in np.eye(3)*e]))

def coat_weights(k, S, B, yw, stiff=.5):
    """Weights for a coat whose skirt hangs below the waist: the body's own weights above, blending to skirt weights
    (pelvis and the nearer thigh, never the calves) over the ten centimetres below the waist."""
    import rig
    def w(v):
        a = ss(yw, yw-.10, v[:, 1])[:, None]; return (1-a)*rig.weights(S, B, v)[0]+a*k.skirt_weights(v, stiff=stiff)
    return w

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; hs = k.hd.s/1000.
    parts = []; regions = {}
    xarm = abs(k.bone('upperarm_L')[0])-.01
    # ================================================================== the dastar (head millimetres), rigid on the head
    def dastar_mm(q):
        full = f(k.from_head_mm(q))/hs                                    # the whole head with its ears, so the cloth goes over them
        front = ss(-30., 50., q[:, 2]); u = (q[:, 1]+.70*np.abs(q[:, 0])*front-12.*ss(-40., -110., q[:, 2]))/24.   # layer lines: crossing in a peak over the brow, sloping down to the back
        fr_ = u-np.floor(u); saw = ss(.0, .85, fr_)*ss(1., .9, fr_)                           # each wrap: thin at its top, a rolled edge at its bottom
        th = 10.+5.5*saw+8.*ss(30., 110., q[:, 1])
        crown = Ellipsoid(V(0., 104., -14.), (84., 82., 106.))(q)
        prow = q[:, 2]-(98.-.42*np.abs(q[:, 0])-.20*np.maximum(q[:, 1]-60., 0))             # the front narrows to a defined peak
        crown = smax(crown, prow, 10.)
        peak = Capsule(V(0., 58., 92.), V(0., 168., 62.), 9., 13.)(q)
        d = smin(smin(full-th, crown, 20.), peak, 14.)
        rim = np.interp(np.abs(np.arctan2(q[:, 0], q[:, 2])), *RIM)
        return smax(d, rim-q[:, 1], 3.)
    dastar = Fn(lambda p: dastar_mm(k.head_mm(p))*hs)
    dlo, dhi = k.from_head_mm(V(-135, -80, -145)), k.from_head_mm(V(135, 215, 150))
    parts.append(Part('dastar', dastar, np.minimum(dlo, dhi), np.maximum(dlo, dhi), .0011, 3200, FABRIC, rigid='head'))
    # ================================================================== round tortoiseshell glasses, 12 mm in front of the eyes
    gl = []; lc = []
    for s in (1, -1):
        e = march(f, k.from_head_mm(V(s*31.5, 1., 0.)), V(0, 0, 1), .20); c = k.head_mm(e[None])[0]
        lc.append(k.from_head_mm(V(s*32., 1., c[2]+12.)))
    nb = march(f, k.from_head_mm(V(0., 6., 0.)), V(0, 0, 1), .20); nbz = k.head_mm(nb[None])[0][2]
    for s, c in zip((1, -1), lc):
        gl.append(k.ring(c, V(0, 0, 1), 21.*hs, 1.9*hs))
        gl.append(Capsule(c+V(s*22., 2., -2.)*hs, k.from_head_mm(V(s*76., 6., -12.)), 1.5*hs, 1.4*hs))
    bridge = _poly([lc[0]+V(-20.5, 3., 0)*hs, k.from_head_mm(V(0., 8., nbz+3.)), lc[1]+V(20.5, 3., 0)*hs], 12)
    gl.append(Fn(lambda p: _seg_dist(p, bridge)[0]-1.7*hs, bridge.min(0)-.01, bridge.max(0)+.01))
    glo, ghi = k.from_head_mm(V(-90, -40, -40)), k.from_head_mm(V(90, 40, 140))
    parts.append(Part('glasses', Union(gl, k=.0008), np.minimum(glo, ghi), np.maximum(glo, ghi), .0007, 260, METAL, rigid='head'))
    # ================================================================== shirt: only the bits that show (collar, the V, the cuffs), each running under the jacket
    yb1 = Y['waist']+.035; yb2 = yb1-.100                       # the jacket's two buttons
    sh_t = k.torso(bottom=yb1-.06, neck_mm=-134., armhole=.95)
    collar_b = lambda p: np.maximum(sh_t(p), (Y['shoulder']-.06)-p[:, 1])
    v_b = lambda p: np.maximum.reduce([sh_t(p), np.abs(p[:, 0])-.11, -p[:, 2]])
    cuff_b = k.sleeves(1.80, 1.975)
    sh_reg = lambda p: np.minimum.reduce([collar_b(p), v_b(p), cuff_b(p)])
    def shirt_t(p): return .0020+.0022*ss(-160., -140., k.head_mm(p)[:, 1])
    shirt_out = lambda p: f(p)-shirt_t(p)
    parts.append(k.part('shirt', k.layer(sh_reg, shirt_t), (-.90, Y['crotch']-.40, -.24), (.90, Y['neck']+.14, .26), .0018, 800, CLOTH, keep_out=False))
    regions['shirt'] = sh_reg
    # ================================================================== tie: knot under the collar, blade down the V
    kc = project(shirt_out, k.from_head_mm(V(0., -158., 60.))[None]+V(0, 0, .03), .008)[0]
    TP = k.path([kc+V(0, -.012, 0), (0, (kc[1]+yb1)/2, k.front_z(0, (kc[1]+yb1)/2)+.02), (0, yb1-.04, k.front_z(0, yb1-.04)+.02)], 30, .0035, field=shirt_out)
    def tie_f(p):
        d, t = _seg_dist(p, TP); w = .021+.016*t
        return np.maximum.reduce([np.abs(shirt_out(p)-.0036)-.0016, d-w, TP[-1, 1]-.004-p[:, 1]])
    knot = Ellipsoid(kc+V(0, -.002, .002), (.015, .018, .010))
    parts.append(Part('tie', Union([Fn(tie_f), knot], k=.004), np.minimum(TP.min(0), kc)-.06, np.maximum(TP.max(0), kc)+.06, .0013, 420, CLOTH, keep=lambda p: f(p) > -.002))
    # ================================================================== jacket: fitted above the waist, the skirt hanging straight to the hip; V, lapels, cutaway
    def gap(y): return np.where(y > yb1, .010+.090*ss(yb1, Y['neck']-.03, y), np.where(y < yb2, (yb2-y)*.62, -.01))
    def opening(p): return np.where(p[:, 2] > 0, gap(p[:, 1])-np.abs(p[:, 0]+.002), -1.)
    jtor = k.torso(bottom=Y['waist']-.03, neck_mm=-150., armhole=1.0); jslv = k.sleeves(0., 1.90)
    jreg_up = lambda p: np.maximum(np.minimum(jtor(p), jslv(p)), opening(p))
    def jt(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > xarm
        pad = .0030*gs((t-.05)/.18, 1)*(np.abs(p[:, 0]) > xarm-.06)
        return .0068+arm*(.0030*ss(.15, 1.0, t)+.0012*np.sin(t*30+2*noise(p*1000., 30., 8))*ss(.85, 1.1, t))+pad
    upper = k.layer(jreg_up, jt)
    def f_noarm(p):                                          # the body without its arms and hands: the skirt must not wrap the hands
        near = np.zeros(len(p), bool)
        for sd_ in (1, -1):
            t_, d_ = k.arm_t(p, sd_); near |= ((d_ < .078) | ((t_ > 1.6) & (d_ < .15))) & (p[:, 0]*sd_ > .05)
        return np.where(near, .03, f(p))
    yhem = Y['crotch']+.020; zc = float(J['hip'][2]); R, yy, tab = drape(f_noarm, yhem-.04, Y['waist']+.02, zc)
    R = R+(.0068+.010*ss(Y['waist'], yhem, yy))[None, :]
    def skirt_f(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z); rr = np.hypot(x, z); Rk = tab(R, th, y)
        vent = np.where((z < 0) & (y < yhem+.17), .006-np.abs(x), -1.)                       # a centre vent at the back
        return np.maximum.reduce([np.abs(rr-Rk-.0050)-.0050, yhem-y, y-(Y['waist']-.010), opening(p), vent])
    jout = lambda p: f(p)-jt(p)
    jsolid = lambda p: np.minimum(np.maximum(jout(p), jreg_up(p)), skirt_f(p)+.0050)
    def lapel_f(p):                                             # lapels: a second layer folded back along the V above the top button, notched under the collar
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; g = gap(y); w = .060*ss(yb1-.005, yb1+.10, y)*ss(Y['neck']+.01, Y['chest']+.05, y)
        notch = gs((y-(Y['chest']+.075))/.010, 1)*.030
        inside = np.maximum.reduce([g-np.abs(x+.002), np.abs(x+.002)-(g+w-notch), yb1-y, -z, y-(Y['neck']-.005)])
        return smax(np.abs(jout(p)-.0030)-.0030, inside, .0015)
    y_ = Y['neck']-.012; g_ = float(gap(np.array([y_]))[0])
    CP = k.path([(.02+g_, y_, k.front_z(.06, y_)), (.065, Y['neck']+.010, -.01), (0, Y['neck']+.018, k.back_z(0, Y['neck']+.018)), (-.065, Y['neck']+.010, -.01),
                 (-.02-g_, y_, k.front_z(-.06, y_))], 60, .004, field=jout)
    def collar_f(p):
        d, t = _seg_dist(p, CP); return smax(np.abs(jout(p)-.0036)-.0036, d-.026, .002)
    btns = [project(jsolid, np.array([[-.002, yy_, k.front_z(-.002, yy_)+.03]]), .0020)[0] for yy_ in (yb1, yb2)]
    buttons = [Ellipsoid(c, (.0095, .0095, .0035), k.frame(grad(jsolid, c))) for c in btns]
    pkt = [project(jsolid, np.array([[s*.105, Y['waist']-.075, k.front_z(s*.105, Y['waist']-.075)+.03]]), .0)[0] for s in (1, -1)]
    flaps = [k.plate(c+grad(jsolid, c)*.0028, (.074, .026, .0028), k.frame(grad(jsolid, c)), .0025) for c in pkt]
    bp = project(jsolid, np.array([[.100, Y['chest']-.005, k.front_z(.100, Y['chest']-.005)+.03]]), .0)[0]; bn = grad(jsolid, bp); bR = k.frame(bn)
    welt = k.plate(bp+bn*.0016, (.050, .0085, .0016), bR, .0012)
    jacket = Union([upper, Fn(skirt_f), Fn(lapel_f), Fn(collar_f, CP.min(0)-.05, CP.max(0)+.05)]+buttons+flaps+[welt], k=.0015)
    parts.append(k.part('jacket', jacket, (-.85, yhem-.05, -.30), (.85, Y['neck']+.16, .32), .0020, 3900, FABRIC, keep_out=False, weights=coat_weights(k, S, B, Y['waist']-.01, .4)))
    regions['jacket'] = lambda p: np.maximum(np.minimum(jtor(p), jslv(p)), opening(p)+.02)
    info = dict(hides={'shirt': regions['jacket']})
    pen_a = bp+bR[:, 1]*.004+bn*.006; pen_b = pen_a+bR[:, 1]*.034             # the fountain pen clipped in the breast pocket
    pen = Union([k.cyl(pen_a-bR[:, 1]*.010, pen_b, .0062, .0058), RBox(pen_a+bR[:, 1]*.018+bn*.0068, (.0018, .016, .0012), .0008, bR)], k=.001)
    parts.append(Part('pen', pen, pen_a-.06, pen_a+.06, .0006, 120, METAL, rigid='spine3'))
    # ================================================================== nine watch faces along the top of the left sleeve
    a0, a1, a2 = k.bone('upperarm_L'), k.bone('forearm_L'), k.bone('hand_L')
    def armpt(t): return a0+(a1-a0)*t if t <= 1 else a1+(a2-a1)*(t-1)
    ts_ = [.14, .35, .56, .77, 1.12, 1.30, 1.48, 1.66, 1.83]; wl = []
    for i, t in enumerate(ts_):
        ax = nrm(a1-a0) if t <= 1 else nrm(a2-a1); top = nrm(V(0, 1, 0)-ax*ax[1]); o = armpt(t)
        c = march(jout, o, top, .16); n_ = grad(jout, c); r_ = .0160+.0025*((i*7) % 3)/2.
        side = nrm(np.cross(n_, ax)); ax2 = np.cross(side, n_); Rw = np.stack([ax2, side, n_], 1)
        case = (RBox(c+n_*.0035, (r_*.92, r_*.92, .0040), .0055, Rw) if SQUARE[i] else k.cyl(c-n_*.0010, c+n_*.0072, r_, r_-.0008))
        crys = Ellipsoid(c+n_*.0070, (r_*.82, r_*.82, .0022), Rw)
        crown = k.cyl(c+ax2*(r_+.0005)+n_*.0035, c+ax2*(r_+.0040)+n_*.0035, .0022, .0022)
        lugs = [k.plate(c+side*s1*(r_*.55)+ax2*s2*(r_+.0030)+n_*.0020, (.0035, .0022, .0018), Rw, .0008) for s1 in (1, -1) for s2 in (1, -1)]
        wl.append(dict(c=c, n=n_, ax=ax2, side=side, r=r_, t=t, shape=Union([case, crys, crown]+lugs, k=.0010)))
    for nm, ws, bone in (('watches_up', [w for w in wl if w['t'] < 1], 'upperarm_L'), ('watches_fore', [w for w in wl if w['t'] > 1], 'forearmTw_L')):
        cc = np.array([w['c'] for w in ws]); parts.append(Part(nm, Union([w['shape'] for w in ws], k=.001), cc.min(0)-.04, cc.max(0)+.04, .00075, 650, METAL, rigid=bone))
    # ================================================================== slim trousers, brogues
    yshoe = Y['ankle']-.010; ytr = Y['waist']+.012
    def tr_t(p):
        t = np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); return .0036+.0022*ss(.4, 1.2, t)+.0035*ss(1.82, 1.98, t)
    parts.append(k.part('trousers', k.layer(k.legs(top=ytr, bottom=yshoe-.004), tr_t), (-.34, yshoe-.03, -.22), (.34, ytr+.02, .22), .0021, 1800, FABRIC, keep_out=False))
    regions['trousers'] = lambda p: np.maximum.reduce([p[:, 1]-ytr, yshoe-p[:, 1], np.abs(p[:, 0])-.32])
    shoe_reg = k.feet(top=yshoe+.004); fx = abs(k.bone('foot_L')[0]); zh = float(J['heel'][2])
    def shoe_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p); shell = np.maximum(b-.0042, shoe_reg(p))
        heel = ss(zh+.075, zh+.060, z); sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .011+.012*heel), z])-.0058, y-.011-.012*heel, -y-.0004])
        q = np.c_[np.abs(p[:, 0]), y, z]; lace = np.full(len(p), 1.)
        for i in range(4):
            zl = float(J['ankle'][2])+.032+i*.015; lace = np.minimum(lace, np.maximum.reduce([np.abs(b-.0054)-.0012, np.abs(q[:, 2]-zl)-.0016, np.abs(q[:, 0]-fx)-.012]))
        return np.minimum.reduce([shell, sole, lace])
    parts.append(k.part('brogues', Fn(shoe_f), (-.25, -.005, -.14), (.25, yshoe+.03, .32), .0014, 950, LEATHER, keep_out=False))
    regions['brogues'] = shoe_reg
    info.update(k=k, wl=[{kk: vv for kk, vv in w.items() if kk != 'shape'} for w in wl], btns=btns, bp=bp, bR=bR, TP=TP)
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .5, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1, k2, k3 = g1[m], g2[m], g3[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'dastar':
                qh = k.head_mm(p); front = ss(-30., 50., qh[:, 2]); u = (qh[:, 1]+.70*np.abs(qh[:, 0])*front-12.*ss(-40., -110., qh[:, 2]))/24.; fr = u-np.floor(u)
                c, h, r = paint_material(FABRIC, C_['dastar'], p, Nm, seed=11)
                c = c*(1-.22*ss(.12, .0, fr)[:, None]-.10*ss(.85, 1., fr)[:, None])                     # shadow under each layer's edge
                ry = np.interp(np.abs(np.arctan2(qh[:, 0], qh[:, 2])), *RIM); patka = ss(14., 9., qh[:, 1]-ry)*ss(1.0, .7, np.abs(np.arctan2(qh[:, 0], qh[:, 2])))
                C[m] = c*(1-patka[:, None])+C_['patka']*patka[:, None]; H[m] = h+.04e-3*np.sin(qh[:, 1]*1.2); R[m] = .9
            elif nm == 'glasses':
                t = np.clip(noise(q*V(1., 3., 1.), 2.5, 13)*.5+.5, 0, 1); C[m] = C_['tort']*(1-t[:, None])+C_['tort2']*t[:, None]; H[m] = 0; R[m] = .22
            elif nm == 'shirt':
                c, h, r = paint_material(CLOTH, C_['shirt'], p, Nm, seed=2); C[m] = c*(1-.06*(fbm(q, 10., 2)[:, None]*.5+.5)); H[m] = h; R[m] = .7
            elif nm == 'tie':
                diag = np.sin((x+y)*2*np.pi/.009) > .55
                C[m] = C_['tie']*(.80+.15*np.abs(Nm[:, 1:2]))*(1-.12*diag[:, None]); H[m] = .03e-3*diag; R[m] = .58
            elif nm == 'jacket':
                c, h, r = paint_material(FABRIC, C_['suit'], p, Nm, seed=4)
                bd = np.min([length(p-b) for b in info['btns']], 0); but = bd < .0100; c = np.where(but[:, None], lin('#2a2624')*(1+.3*k1[:, None]), c)
                C[m] = c; H[m] = h; R[m] = np.where(but, .3, r)
            elif nm == 'pen':
                clip = ((p-info['bp'])@info['bR'][:, 2]) > .010; C[m] = np.where(clip[:, None], C_['gold'], C_['pen']); R[m] = np.where(clip, .2, .15); H[m] = 0
            elif nm in ('watches_up', 'watches_fore'):
                c = np.zeros((len(p), 3)); r = np.full(len(p), .25); h = np.zeros(len(p))
                wi = np.argmin([length(p-w['c']) for w in info['wl']], 0)
                for i, w in enumerate(info['wl']):
                    s = wi == i
                    if not s.any(): continue
                    l = p[s]-w['c']; lx, ly, lz = l@w['ax'], l@w['side'], l@w['n']; rr = np.hypot(lx, ly); ang = np.arctan2(ly, lx)
                    face = (lz > .0050) & (rr < w['r']*.80); cm = C_[CASES[i]]*(.85+.3*np.clip(k1[s], -1, 1)[:, None])
                    dc = C_[DIALS[i]]; ink = C_['dial2'] if DIALS[i] == 'dial' else C_['dial']
                    hh, mn = TIMES[i]; ah = np.pi/2-(hh+mn/60.)/12.*2*np.pi; am = np.pi/2-mn/60.*2*np.pi
                    def hand(a, L, wd): ux, uy = np.cos(a), np.sin(a); al = lx*ux+ly*uy; return (al > -.001) & (al < L) & (np.abs(-lx*uy+ly*ux) < wd)
                    hand_ = face & (hand(ah, w['r']*.45, .0010) | hand(am, w['r']*.68, .0007)); ticks = face & (rr > w['r']*.62) & (np.cos(ang*12) > .93)
                    cs = np.where(face[:, None], dc, cm); cs = np.where((hand_ | ticks)[:, None], ink, cs)
                    c[s] = cs; r[s] = np.where(face, .10, .22); h[s] = np.where(ticks, .01e-3, 0.)
                C[m] = c; R[m] = r; H[m] = h
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, C_['suit'], p, Nm, seed=6); C[m] = c*.96; H[m] = h; R[m] = r
            elif nm == 'brogues':
                sole = ss(.013, .009, y)+ss(.022, .018, y)*ss(float(k.J['heel'][2])+.07, float(k.J['heel'][2])+.06, z)
                zb = float(k.J['ball'][2]); fx = abs(float(k.bone('foot_L')[0]))
                wing = np.abs(z-(zb-.004)+.6*np.abs(np.abs(x)-fx)) < .0022; cap = np.abs(z-(zb-.012)) < .0018
                holes = (np.sin(x*2*np.pi/.004)*np.sin(z*2*np.pi/.004) > .5) & (wing | cap)
                c, h, r = paint_material(LEATHER, C_['shoe'], p, Nm, wear=.3, seed=7); c = np.where(np.clip(sole, 0, 1)[:, None] > .5, lin('#241a14'), c)
                c = c*(1-.6*holes[:, None]); C[m] = c; H[m] = h-.08e-3*holes; R[m] = np.where(sole > .5, .7, .28)
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
