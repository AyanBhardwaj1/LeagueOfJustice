"""Mirrorjack (slot 19, the shape-shifter): the con man's signature costume "The Long Con".

A dark navy frock coat sewn all over with small overlapping polished steel scales (2 cm, like fish scales), cut away at
the front to show the waistcoat, its tails falling behind to the knee with a scalloped hem, the edges serrated where the
scales stand out; three rows of larger scales as an epaulette on each shoulder; a steel-grey waistcoat; a white shirt
open at the neck; white gloves; slim navy trousers with scales down the outer seam and on the shins; pointed black
boots; a big glossy pomaded quiff; and the double-headed silver coin spinning above his left palm.

Palette (docs/art/fighters/mirrorjack.md): navy #1a2238, steel scales #c8ced4, waistcoat #5a5e64, gold #d4a83a,
shirt #f0eee8, gloves #f2f0ea, boots #0f0f12, hair #1e1612; the mercury silver #dfe3e8 is his flash (effects).
Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, HAIRVOL, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, smin, Fn, Union, Capsule, Ellipsoid
from facepaint import noise, fbm
from limbs import Torso

def rint(a, b, r):
    qa, qb = a+r, b+r
    return np.hypot(np.maximum(qa, 0), np.maximum(qb, 0))+np.minimum(np.maximum(qa, qb), 0)-r

PAL = dict(navy='#1a2238', steel='#c8ced4', waist='#5a5e64', gold='#d4a83a', shirt='#f0eee8', glove='#f2f0ea', boot='#0f0f12', hair='#1e1612', coin='#dfe3e8')

def drape(f, y0, y1, zc, NT=120, NY=48):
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

def saw(u): return np.abs(u-np.floor(u)-.5)*2.                    # 0 at the tooth tips, 1 between them

def coat_weights(k, S, B, yw, stiff=.5):
    """Weights for a coat whose skirt hangs below the waist: the body's own weights above, blending to skirt weights
    (pelvis and the nearer thigh, never the calves) over the ten centimetres below the waist."""
    import rig
    def w(v):
        vin = k.f(v) < -.002; v = v.copy()
        if vin.any(): v[vin] = k.on(v[vin], .0)                         # cut faces buried in the body take the weights of the skin nearest them
        a = ss(yw, yw-.10, v[:, 1])[:, None]; return (1-a)*rig.weights(S, B, v)[0]+a*k.skirt_weights(v, stiff=stiff)
    return w

def hands_only(k, t0=1.97):
    """Both hands past the wrist crease, kept near the arm's line (Kit.hands also reaches the legs below the hands)."""
    def r(p):
        out = np.full(len(p), 1.)
        for s in (1, -1):
            t, d = k.arm_t(p, s); out = np.minimum(out, np.where((p[:, 0]*s > .1) & (d < .13) & (t < 2.9), (t0-t)*.25, 1.))
        return out
    return r

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82; hs = k.hd.s/1000.
    parts = []; regions = {}
    Fc = B['face']; hbase = Fc.base if hasattr(Fc, 'base') else Fc.field
    xarm = abs(k.bone('upperarm_L')[0])-.01
    # ================================================================== shirt (open neck) and waistcoat: only what the coat shows
    sh_reg = lambda p: np.maximum.reduce([k.torso(bottom=Y['waist']-.06, neck_mm=-150., armhole=.9)(p), np.abs(p[:, 0])-.17, -p[:, 2]+.01])
    def sh_open(p): return np.where(p[:, 2] > 0, (.018+.035*ss(Y['chest']+.02, Y['neck'], p[:, 1]))-np.abs(p[:, 0]), -1.)
    shirt_reg = lambda p: np.maximum(sh_reg(p), sh_open(p))
    shirt_out = lambda p: f(p)-.0022
    parts.append(k.part('shirt', k.layer(shirt_reg, .0022), (-.22, Y['waist']-.08, -.05), (.22, Y['neck']+.08, .26), .0016, 900, CLOTH, keep_out=False))
    regions['shirt'] = shirt_reg
    yvt = Y['chest']-.045
    wc_t = k.torso(bottom=Y['waist']-.075, neck_mm=-150., armhole=.9)
    def wc_reg(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; vw = .012+.075*ss(yvt, Y['neck']-.02, y)
        pts = (Y['waist']-.030-(z > 0)*.040*gs((np.abs(x)-.045)/.045, 1))-y
        return np.maximum.reduce([wc_t(p), pts, np.where(z > 0, vw-np.abs(x), -1.), -z+.0])
    parts.append(k.part('waistcoat', k.layer(wc_reg, .0050, under=shirt_out), (-.24, Y['waist']-.12, -.02), (.24, Y['neck']+.14, .26), .0018, 850, FABRIC, keep_out=False))
    regions['waistcoat'] = wc_reg
    # ================================================================== the frock coat: fitted to the waist, open in front, tails to the knee, serrated edges
    def gap(y): return .070+.060*ss(Y['chest']-.05, Y['neck'], y)
    def edge_saw(y): return .006*saw(y/.020)                       # the scale teeth along the open edges
    opening = lambda p: np.where(p[:, 2] > 0, gap(p[:, 1])+edge_saw(p[:, 1])-np.abs(p[:, 0]), -1.)
    ctor = k.torso(bottom=Y['waist']-.03, neck_mm=-152., armhole=1.0)
    def cslv(p):                                                       # sleeves held close to the arm: never a hand, hip or thigh beside the cuff
        out = np.full(len(p), 1.)
        for s_ in (1, -1):
            t, d = k.arm_t(p, s_); reach = np.where(t < 1, k.arm_reach, .085)
            out = np.minimum(out, np.where((p[:, 0]*s_ > .02*k.sw) & (d < reach), np.maximum(-t, t-1.88)*.25, 1.))
        return out
    creg = lambda p: np.maximum(np.minimum(ctor(p), cslv(p)), opening(p))
    def ct(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > xarm
        ridge = arm*.0030*saw(t*12)*ss(.6, .9, np.clip(p[:, 1]-k.bone('forearm_L')[1]+.5, 0, 1))
        return .0068+arm*.0030*ss(.2, 1.0, t)+.0016*(np.sin(p[:, 1]*2*np.pi/.016) > .3)
    upper = k.layer(creg, ct)
    yw = Y['waist']-.010; ytail = Y['knee']+.030; zc = float(J['hip'][2])
    def half_w(yy):
        xs = np.linspace(0, .40, 200); v = f(np.c_[xs, np.full(200, yy), np.full(200, zc)]); i = np.argmax(v > 0); return float(xs[max(i, 1)])
    fz_, bz_ = k.front_z, k.back_z; yh = Y['hip']; ycr = Y['crotch']
    lv = [(ytail-.05, half_w(ycr)+.060, fz_(0, yh)+.050, bz_(0, yh)-.070, 2.1), (ycr-.04, half_w(ycr)+.038, fz_(0, yh)+.032, bz_(0, yh)-.045, 2.2),
          (yh, half_w(yh)+.016, fz_(0, yh)+.016, bz_(0, yh)-.020, 2.3), (yw+.03, half_w(yw+.03)+.010, fz_(0, yw+.03)+.010, bz_(0, yw+.03)-.010, 2.3)]
    for i in (2, 1, 0):
        a_, b_ = list(lv[i]), lv[i+1]; a_[1] = max(a_[1], b_[1]+.006); a_[2] = max(a_[2], b_[2]+.006); a_[3] = min(a_[3], b_[3]-.006); lv[i] = tuple(a_)
    bell = Torso(lv)
    def tails_f(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z)
        cut = .55+.95*ss(yw, yw-.18, y)+.06*saw(y/.020)            # the cutaway: the fronts curve back from the waist
        hem = ytail+.030*(1-saw(th*8/np.pi))**.5                   # scalloped hem
        vent = np.where((z < 0) & (y < yw-.12), .006-np.abs(x), -1.)
        u = bell.f(p)-.0050*(1+.6*np.sin(th*6.)*ss(yw, ytail, y))
        sh_ = np.abs(u)-.0050
        return rint(sh_, np.maximum.reduce([hem-y, y-(yw+.02), cut-np.abs(th), vent]), .004)
    collar = []
    CP = k.path([(gap(Y['neck']-.01)+.01, Y['neck']-.010, k.front_z(.07, Y['neck']-.01)), (.07, Y['neck']+.012, -.01), (0, Y['neck']+.022, k.back_z(0, Y['neck']+.022)),
                 (-.07, Y['neck']+.012, -.01), (-gap(Y['neck']-.01)-.01, Y['neck']-.010, k.front_z(-.07, Y['neck']-.01))], 60, .006, field=lambda p: f(p)-ct(p))
    collar = Fn(lambda p: rint(f(p)-ct(p)-.0085, _seg_dist(p, CP)[0]-.030, .004), CP.min(0)-.05, CP.max(0)+.05)
    parts.append(k.part('coat', Union([upper, Fn(tails_f), collar], k=.003), (-.85, ytail-.05, -.34), (.85, Y['neck']+.16, .32), .0020, 3600, METAL, keep_out=False,
                        weights=coat_weights(k, S, B, yw, .45)))
    regions['coat'] = lambda p: np.maximum(np.minimum(ctor(p), cslv(p)), opening(p)+.02)
    info = dict(hides={'shirt': regions['coat'], 'waistcoat': regions['coat']})
    # ================================================================== scale epaulettes: three rows of larger scales on each shoulder
    for s, sd in ((1, 'L'), (-1, 'R')):
        sh = k.bone('upperarm_'+sd); top = sh+V(0, .060, 0); ep = []
        for r_ in range(3):
            for i in range(5):
                a = -.9+i*.45; c = top+V(s*(.035-.020*r_), -.012*r_, .055*np.sin(a))
                c = project(lambda p: f(p)-ct(p), c[None], .004+.004*(2-r_))[0]; n_ = nrm(V(s*.6, 1., .0)+V(0, 0, .3*np.sin(a)))
                ep.append(Ellipsoid(c+V(s*.012, -.008, 0), (.024, .0035, .020), k.frame(V(0, 0, 1), up=n_)))
        parts.append(Part('epaulette_'+sd, Union(ep, k=.002), top-.14, top+.12, .0011, 420, METAL, rigid='clavicle_'+sd))
    # ================================================================== slim trousers with a seam of scales; pointed boots; white gloves
    yboot = Y['ankle']+.060; ytr = Y['waist']+.010
    def tr_t(p):
        t = np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); out = np.abs(p[:, 0]) > np.abs(np.where(p[:, 0] > 0, k.bone('thigh_L')[0], k.bone('thigh_R')[0]))+.02
        shin = ss(1.15, 1.25, t)*(p[:, 2] > float(k.bone('calf_L')[2])+.02)
        return .0034+.0018*ss(.4, 1.2, t)+(.0016*(np.sin(p[:, 1]*2*np.pi/.018) > .2))*np.clip(out+shin, 0, 1)
    parts.append(k.part('trousers', k.layer(k.legs(top=ytr, bottom=yboot-.01), tr_t), (-.32, yboot-.04, -.22), (.32, ytr+.02, .22), .0021, 1500, FABRIC, keep_out=False))
    regions['trousers'] = k.legs(top=ytr, bottom=yboot-.005)
    boot_reg = k.feet(top=yboot); zt, zh = float(J['toe'][2]), float(J['heel'][2])
    def boot_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p); point = ss(zt-.03, zt+.03, z)
        q = np.c_[p[:, 0], y, z-.030*point]; bb = f(q)                                               # the toe drawn out to a point
        shell = np.maximum(np.minimum(b, bb)-.0040-.004*point*ss(.05, .02, y), boot_reg(p))
        heel = ss(zh+.060, zh+.048, z); sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .010+.022*heel), z])-.0045, y-.010-.022*heel, -y-.0004])
        return np.minimum(shell, sole)
    parts.append(k.part('boots', Fn(boot_f), (-.25, -.02, -.14), (.25, yboot+.03, .38), .0014, 900, LEATHER, keep_out=False))
    regions['boots'] = boot_reg
    parts.append(k.part('gloves', k.layer(hands_only(k), .0012), (-.80, Y['crotch']-.30, -.20), (.80, Y['chest'], .35), .0010, 1300, CLOTH, keep_out=False))
    regions['gloves'] = hands_only(k)
    # ================================================================== the quiff (head millimetres): swept up off the hairline and back over the crown
    def quiff_mm(q):
        b = hbase(q); front = Ellipsoid(V(0., 128., 84.), (50., 46., 44.), (-.75, 0, 0))(q); mid = Ellipsoid(V(0., 130., 28.), (58., 44., 60.))(q)
        back = Ellipsoid(V(0., 104., -34.), (64., 34., 58.))(q); sides = Ellipsoid(V(0., 70., -10.), (80., 40., 78.))(q)
        m = smin(smin(smin(front, mid, 18.), back, 18.), sides, 14.)
        m = m+1.6*np.sin(q[:, 0]*.35+q[:, 2]*.05)*ss(60., 120., q[:, 1])                      # combed ridges swept back
        return smax(m, -(b-7.), 4.)
    qf = Fn(lambda p: quiff_mm(k.head_mm(p))*hs); qlo, qhi = k.from_head_mm(V(-100, 10, -120)), k.from_head_mm(V(100, 185, 120))
    parts.append(Part('quiff', qf, np.minimum(qlo, qhi), np.maximum(qlo, qhi), .0013, 1600, HAIRVOL, rigid='head'))
    # ================================================================== the double-headed coin, spinning above his left palm
    Rh = B['hand'][3]; fing, back = nrm(Rh[:, 0]), nrm(Rh[:, 1]); cc = k.bone('hand_L')+fing*.055*sc-back*.070
    coin = k.cyl(cc-back*.0016, cc+back*.0016, .0225, .0225)
    parts.append(Part('prop_coin', coin, cc-.04, cc+.04, .0005, 140, METAL, rigid='hand_L'))
    # a silver cufflink, a folded paper bird, at the left cuff
    w = k.bone('hand_L'); e = k.bone('forearm_L'); a = nrm(w-e); cl = project(lambda p: f(p)-ct(p), (w-a*.03+V(0, .0, .03))[None], .003)[0]
    bird = Union([Capsule(cl+V(-.006, 0, 0), cl+V(.006, .002, 0), .0022, .0010), Capsule(cl, cl+V(.002, .007, .002), .0020, .0006), Capsule(cl, cl+V(-.002, .006, -.002), .0020, .0006)], k=.001)
    parts.append(Part('cufflink', bird, cl-.03, cl+.03, .0004, 160, METAL, rigid='forearmTw_L'))
    info.update(k=k, cc=cc, back=back, ytail=ytail, yw=yw, xarm=xarm)
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']
    def scales(p, Nm, size=.020):
        """Overlapping fish scales: rows offset by half a scale, each a rounded lower edge lapping the row below, domed in
        the middle. u runs across the surface (x on the front and back, z on the sides), v down it."""
        side = np.abs(Nm[:, 0]) > np.abs(Nm[:, 2]); u = np.where(side, p[:, 2]*np.sign(Nm[:, 0]), p[:, 0]*np.sign(Nm[:, 2]+1e-9))/size
        v = -p[:, 1]/(size*.62); row = np.floor(v); u2 = u+.5*(row % 2); fu = u2-np.floor(u2)-.5; fv = v-row
        edge = np.hypot(fu, (fv-.15)*.85)                              # each scale's rounded edge is at the bottom of its row
        inside = edge < .55; rim = (edge > .44) & inside
        return inside, rim, np.clip(1-edge/.55, 0, 1)
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1 = noise(mm, 2.2, 1)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1 = g1[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'coat':
                inside, rim, dome = scales(p, Nm, .034); steel = C_['steel']*(.62+.40*dome[:, None]+.10*k1[:, None])
                c = np.where(inside[:, None], steel, C_['navy']*.8); c = np.where(rim[:, None], steel*.45, c)
                C[m] = c; H[m] = (.45e-3*np.sqrt(dome)+.15e-3)*inside; R[m] = np.where(inside, .14+.08*(1-dome), .85); AO[m] = np.where(inside, 1., .6)
            elif nm in ('epaulette_L', 'epaulette_R'):
                C[m] = C_['steel']*(.80+.25*np.clip(Nm[:, 1], 0, 1)[:, None]); H[m] = 0; R[m] = .15
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, C_['navy'], p, Nm, seed=6); sc_ = np.zeros(len(p), bool)
                inside, rim, dome = scales(p, Nm, .024); c = np.where((sc_ & inside)[:, None], C_['steel']*(.7+.3*dome[:, None]), c)
                C[m] = c; H[m] = h; R[m] = np.where(sc_ & inside, .2, r)
            elif nm == 'waistcoat':
                c, h, r = paint_material(FABRIC, C_['waist'], p, Nm, seed=4); C[m] = c; H[m] = h; R[m] = r
            elif nm == 'shirt':
                C[m], H[m], R[m] = paint_material(CLOTH, C_['shirt'], p, Nm, seed=2)
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, C_['boot'], p, Nm, wear=.2, seed=7); C[m] = c; H[m] = h; R[m] = .15
            elif nm == 'gloves':
                C[m], H[m], R[m] = paint_material(CLOTH, C_['glove'], p, Nm, seed=8)
            elif nm == 'quiff':
                qh = k.head_mm(p); sd = nrm(np.c_[qh[:, 0]*.15, np.full(len(p), .4), -np.ones(len(p))])
                c, h, r = paint_material(HAIRVOL, C_['hair'], p, Nm, wear=sd); C[m] = c; H[m] = h; R[m] = r*.6          # pomaded: glossy
            elif nm == 'prop_coin':
                rr = length(np.cross(p-info['cc'], info['back'][None])); rim = rr > .0195
                C[m] = np.where(rim[:, None], C_['gold'], C_['coin']); H[m] = .02e-3*np.sin(rr*2000); R[m] = .12
            elif nm == 'cufflink':
                C[m] = C_['coin']; H[m] = 0; R[m] = .15
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
