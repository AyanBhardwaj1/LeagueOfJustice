"""Ledger (slot 13, the super-soldier with a thrown shield): Cassius Roe's signature costume "The Terms", jacket off.

A white shirt with a high collar and the sleeves rolled above the elbow; a dark silk cravat at the throat; a burgundy
waistcoat with a deep V, two front points, five buttons, welt pockets and a satin back, a gold watch chain across it and
pince-nez on a ribbon; charcoal striped trousers with a knife crease; black patent shoes; and the Roe door in his right
hand: a rounded-square steel vault door 58 x 62 cm with a riveted edge, two hinge knuckles on one side, and one brass
combination dial with a four-spoke wheel as its boss. Never round, never concentric rings, never a star.
(The ebony cane with its pen-nib head is for intros and outros only and is not built into the fighting model.)

Palette (docs/art/fighters/ledger.md): burgundy #5e1a24, charcoal #2b2a2e, gold #c9a24a, steel #b8bec2, shirt #f2eee6,
shoes #0f0e10; the ink signal #5a1240 is on his skin and in the effects. Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, Fn, Union, Capsule, RBox, Ellipsoid, Sphere
from facepaint import noise, fbm

PAL = dict(burg='#5e1a24', satin='#4a1a22', char='#2b2a2e', stripe='#5a585e', gold='#c9a24a', steel='#b8bec2', shirt='#f2eee6', shoe='#0f0e10',
           button='#24100e', silk='#3a3440', ribbon='#141216', lens='#d8dcd8')

def hand_frame_R(B):
    Rh = B['hand'][3]; M = np.diag([-1., 1., 1.]); return M@Rh[:, 0], M@Rh[:, 1], M@Rh[:, 2]

def grad(field, c, e=8e-4):
    c = np.asarray(c, float); return nrm(np.array([float(field((c+d)[None])[0]-field((c-d)[None])[0]) for d in np.eye(3)*e]))

def leg_axis(k, p):
    """For each point: the nearest point on its own leg's axis (left leg for x > 0) and the leg parameter t."""
    out = np.zeros_like(p); T = np.zeros(len(p))
    for s, sd in ((1, 'L'), (-1, 'R')):
        m = (p[:, 0] > 0) if s > 0 else (p[:, 0] <= 0)
        if not m.any(): continue
        a, b, c = k.bone('thigh_'+sd), k.bone('calf_'+sd), k.bone('foot_'+sd); t = k.leg_t(p[m], s)[0]
        ax = np.where((t < 1)[:, None], a+(b-a)*np.clip(t, 0, 1)[:, None], b+(c-b)*np.clip(t-1, 0, 1)[:, None]); out[m] = ax; T[m] = t
    return out, T

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82
    parts = []; regions = {}
    fz = lambda x, y: k.front_z(x, y)
    xarm = abs(k.bone('upperarm_L')[0])-.01
    # ================================================================== shirt: high collar (lower in front, under the chin), sleeves rolled above the elbow
    def collar_top(p):
        q = k.head_mm(p); return q[:, 1]-(-146.+22.*ss(15., -45., q[:, 2]))
    def sh_tor(p):
        cut = np.full(len(p), -1.)
        for s in (1, -1):
            t, d = k.arm_t(p, s); cut = np.maximum(cut, np.where((p[:, 0]*s > .03) & (d < .13), t*.25, -1.))
        return np.maximum.reduce([(Y['waist']-.09)-p[:, 1], collar_top(p)*k.hd.s/1000., cut])
    slv = k.sleeves(0., .80); sh_reg = lambda p: np.minimum(sh_tor(p), slv(p))
    def sh_t(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > xarm; hy = k.head_mm(p)[:, 1]
        roll = (.0060+.0060*np.abs(np.sin((t-.62)/.22*3*np.pi)))*ss(.61, .64, t)*ss(.86, .83, t); blouse = .0035*ss(.15, .55, t)
        fold = .0010*np.sin(t*40+3*noise(p*1000., 35., 4))
        return .0022+arm*(roll+blouse+fold)+(~arm)*(.0026*ss(-165., -150., hy))
    shirt_out = lambda p: f(p)-sh_t(p)
    parts.append(k.part('shirt', k.layer(sh_reg, sh_t), (-.85, Y['waist']-.12, -.26), (.85, Y['neck']+.12, .26), .0021, 2100, CLOTH, keep_out=False))
    regions['shirt'] = sh_reg
    # ================================================================== waistcoat: deep V, two front points, cut in at the arms
    vtor = k.torso(bottom=Y['waist']-.15, neck_mm=-150., armhole=.80)
    def wc_bottom(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; yb = Y['waist']-.030-(z > 0)*.046*gs((np.abs(x)-.052)/.050, 1)-(z > 0)*.012*ss(.0, .03, np.abs(x)); return yb-y
    vtop = Y['chest']-.105
    def wc_reg(p):
        y = p[:, 1]; vw = .010+.090*ss(vtop, Y['neck']-.03, y)
        return np.maximum.reduce([vtor(p), wc_bottom(p), np.where(p[:, 2] > 0, vw-np.abs(p[:, 0]+.004), -1.)])
    wc_t = lambda p: .0042+.0012*ss(-.03, .03, p[:, 2])
    wc_out = lambda p: shirt_out(p)-wc_t(p)
    wc_solid = lambda p: np.maximum(wc_out(p), wc_reg(p))
    yb_ = np.linspace(vtop-.010, Y['waist']-.050, 5); btn = [project(wc_solid, np.array([[-.004, yy, k.front_z(-.004, yy)+.03]]), .0020)[0] for yy in yb_]
    buttons = [Ellipsoid(c, (.0078, .0078, .0036), k.frame(grad(wc_solid, c))) for c in btn]
    pk = [project(wc_solid, np.array([[s*.088, Y['waist']+.012, k.front_z(s*.088, Y['waist']+.012)+.03]]), .0)[0] for s in (1, -1)]
    welts = [Fn((lambda c: lambda p: np.maximum.reduce([np.abs(wc_out(p)-.0012)-.0012, np.abs(p[:, 1]-c[1]+.12*(p[:, 0]-c[0]))-.0045, np.abs(p[:, 0]-c[0])-.045]))(c), c-.07, c+.07) for c in pk]
    yc_ = Y['waist']+.020; cz_ = k.back_z(0., yc_)
    cinch = [Fn((lambda s_: lambda p: smax(np.abs(wc_out(p)-.0016)-.0018, np.maximum(np.abs(p[:, 1]-yc_)-.011, np.abs(p[:, 0]-s_*.055)-.050), .001))(s_), V(-.2, yc_-.05, cz_-.06), V(.2, yc_+.05, cz_+.06)) for s_ in (1, -1)]
    bkl = project(wc_solid, np.array([[.0, yc_, cz_-.03]]), .0030)[0]; cinch += [RBox(bkl, (.016, .014, .0030), .0012), k.cyl(bkl+V(-.006, 0, -.002), bkl+V(.006, 0, -.002), .0016, .0016)]
    info_cinch = (yc_, bkl)
    parts.append(k.part('waistcoat', Union([k.layer(wc_reg, wc_t, under=shirt_out)]+buttons+welts+cinch, k=.0015), (-.32, Y['waist']-.10, -.26), (.32, Y['neck']+.14, .26), .0019, 1900, FABRIC, keep_out=False))
    regions['waistcoat'] = wc_reg
    info = dict(hides={'shirt': lambda p: np.minimum(wc_reg(p), np.maximum(p[:, 1]-(Y['waist']+.005), np.abs(p[:, 0])-.32))})
    # ================================================================== cravat: a soft knot under the collar and a folded bib into the V
    cf = project(shirt_out, k.from_head_mm(V(0, -172., 60.))[None]+V(0, 0, .03), .010)[0]
    knot = Ellipsoid(cf+V(0, -.004, .004), (.024, .018, .013))
    bib = Ellipsoid(cf+V(.002, -.052, -.004), (.026, .050, .010), (.06, 0, .05))
    pin = Sphere(cf+V(0, -.040, .010), .0042)
    cav = Fn(lambda p: smax(Union([knot, bib], k=.012)(p), -(wc_solid(p)+.0005), .002), cf-.12, cf+.08)
    parts.append(Part('cravat', Union([cav, pin], k=.001), cf-.13, cf+.09, .0012, 650, CLOTH, keep=lambda p: f(p) > -.002))
    # ================================================================== the watch chain and the pince-nez on a ribbon
    over = lambda p: wc_solid(p)
    chain_pts = k.path([btn[2], (.030, btn[2][1]-.040, k.front_z(.030, btn[2][1]-.040)+.02), (.065, Y['waist']+.000, k.front_z(.065, Y['waist']+.000)+.02), pk[0]+V(-.010, .004, 0)], 50, .0030, field=over)
    tbar = Capsule(btn[2]+V(-.010, 0, .003), btn[2]+V(.010, 0, .003), .0022, .0022)
    pn_c = project(over, np.array([[.072, Y['chest']-.035, k.front_z(.072, Y['chest']-.035)+.03]]), .006)[0]; pn_n = grad(over, pn_c); pR = k.frame(pn_n); ex = pR[:, 0]
    lenses = [k.ring(pn_c+ex*s*.017, pn_n, .0150, .0016) for s in (1, -1)]
    bridge = Capsule(pn_c-ex*.004+pR[:, 1]*.006, pn_c+ex*.004+pR[:, 1]*.006, .0018, .0018)
    rib_pts = k.path([pn_c-ex*.030, (.09, Y['chest']+.02, k.front_z(.09, Y['chest']+.02)+.02), (.060, Y['chest']+.055, k.front_z(.060, Y['chest']+.055)+.02)], 24, .0020, field=over)
    fob = Union([Fn(lambda p: _seg_dist(p, chain_pts)[0]-.0029, chain_pts.min(0)-.01, chain_pts.max(0)+.01), tbar, bridge]+lenses
                + [Fn(lambda p: _seg_dist(p, rib_pts)[0]-.0012, rib_pts.min(0)-.01, rib_pts.max(0)+.01)], k=.0008)
    fl = np.array([chain_pts.min(0), chain_pts.max(0), rib_pts.min(0), rib_pts.max(0), pn_c])
    parts.append(Part('fobs', fob, fl.min(0)-.05, fl.max(0)+.05, .0007, 600, METAL, rigid='spine2'))
    # ================================================================== striped trousers with a knife crease, patent shoes
    yshoe = Y['ankle']-.012; ytr = Y['waist']+.015
    tr_reg = k.legs(top=ytr, bottom=yshoe-.006)
    def tr_t(p):
        ax, t = leg_axis(k, p); q = p-ax; front = (q[:, 2] > 0)
        crease = .0020*gs(q[:, 0]/.0040, 1)*ss(.25, .55, t)*(front+.6*(~front))
        return .0040+.0012*ss(Y['waist']-.06, Y['waist'], p[:, 1])+.0040*ss(.4, 1.2, t)+.0040*ss(1.80, 1.98, t)+crease+.0012*np.sin(t*14+noise(p*1000., 60., 5)*2)*ss(.9, 1.3, t)*ss(1.9, 1.6, t)
    parts.append(k.part('trousers', k.layer(tr_reg, tr_t), (-.34, yshoe-.03, -.22), (.34, ytr+.02, .22), .0021, 1900, FABRIC, keep_out=False))
    regions['trousers'] = lambda p: np.maximum.reduce([p[:, 1]-ytr, yshoe-p[:, 1], np.abs(p[:, 0])-.32])
    shoe_reg = k.feet(top=yshoe+.004); fx = abs(k.bone('foot_L')[0]); zh = float(J['heel'][2])
    def shoe_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p)
        shell = np.maximum(b-.0040, shoe_reg(p))
        heel = ss(zh+.075, zh+.060, z); sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .012+.014*heel), z])-.0055, y-.012-.014*heel, -y-.0004])
        q = np.c_[np.abs(p[:, 0]), y, z]; lace = np.full(len(p), 1.)
        for i in range(4):
            zl = float(J['ankle'][2])+.030+i*.016; lace = np.minimum(lace, np.maximum.reduce([np.abs(b-.0052)-.0012, np.abs(q[:, 2]-zl)-.0016, np.abs(q[:, 0]-fx)-.012]))
        return np.minimum.reduce([shell, sole, lace])
    parts.append(k.part('shoes', Fn(shoe_f), (-.25, -.005, -.14), (.25, yshoe+.07, .34), .0014, 900, LEATHER, keep_out=False))
    regions['shoes'] = shoe_reg
    # ================================================================== the Roe door, gripped by its back handle in the right hand
    fing, back, thumb = hand_frame_R(B); fing = nrm(fing); back = nrm(back-fing*(back@fing)); up = nrm(np.cross(fing, back)); up = up if up@thumb > 0 else -up
    hx = nrm(fing-up*(fing@up)); nb = -nrm(np.cross(hx, up)); nb = nb if nb@back < 0 else -nb     # nb: out of the palm, toward the door
    grip = k.bone('hand_R')+fing*.050*sc-back*.022*sc
    TH = .044; dc = grip+nb*(.032+TH/2)+hx*.010; Rd = np.stack([hx, up, nb], 1)
    W2, H2, RC = .29, .31, .09
    def door_f(p):
        q = (p-dc)@Rd; ax_, ay_ = np.abs(q[:, 0])-(W2-RC), np.abs(q[:, 1])-(H2-RC)
        d2 = np.hypot(np.maximum(ax_, 0), np.maximum(ay_, 0))+np.minimum(np.maximum(ax_, ay_), 0)-RC     # rounded square in its plane
        rim = ss(-.045, -.040, d2); th = TH/2-.006+.006*rim                                              # a raised band round the edge
        return smax(d2, np.abs(q[:, 2]-.003*rim)-th, .004)
    door = Fn(door_f, dc-.40, dc+.40)
    face = dc+nb*(TH/2)                                         # the outside face, away from his hand
    rivets = []
    for i in range(32):                                         # rivets round the edge, on the rim band, following the rounded corners
        u = i/32*2*np.pi; d_ = V(np.cos(u), np.sin(u), 0); s_ = 1./max(abs(d_[0])/(W2-.022), abs(d_[1])/(H2-.022)); loc = d_*s_
        cc = V(np.sign(loc[0])*(W2-RC), np.sign(loc[1])*(H2-RC), 0)
        if abs(loc[0]) > W2-RC and abs(loc[1]) > H2-RC: loc = cc+nrm(loc-cc)*(RC-.022)
        rivets.append(Sphere(dc+Rd@loc+nb*(TH/2+.0015), .0068))
    hinges = [k.cyl(dc+Rd@V(-W2-.004, yy-.055, 0), dc+Rd@V(-W2-.004, yy+.055, 0), .0215, .0215) for yy in (-.175, .175)]
    leaves = [k.plate(dc+Rd@V(-W2+.030, yy, 0), (.040, .050, TH/2+.002), Rd, .004) for yy in (-.175, .175)]
    dial = k.cyl(face-nb*.012, face+nb*.020, .072, .068)
    hub = k.cyl(face+nb*.018, face+nb*.052, .022, .019)
    spokes = []
    for j in range(4):
        u = j*np.pi/2+np.pi/4; d_ = Rd@V(np.cos(u), np.sin(u), 0); a_ = face+nb*.042
        spokes += [Capsule(a_, a_+d_*.105, .0085, .0075), Sphere(a_+d_*.110, .0135)]
    handle = [k.cyl(grip-up*.065, grip+up*.065, .0125, .0125)]+[Capsule(grip+up*s*.060, grip+up*s*.060+nb*(.034), .0105, .0105) for s in (1, -1)]
    db = np.array([dc+Rd@V(sx*W2, sy*H2, 0) for sx in (-1, 1) for sy in (-1, 1)]+[face+nb*.07, grip])
    parts.append(Part('prop_door', Union([door]+rivets+hinges+leaves+[dial, hub]+spokes+handle, k=.002), db.min(0)-.06, db.max(0)+.06, .0022, 2300, METAL, rigid='hand_R'))
    info.update(cinch=info_cinch, dc=dc, Rd=Rd, W2=W2, H2=H2, RC=RC, TH=TH, face=face, nb=nb, btn=btn, pk=pk, chain=chain_pts, rib=rib_pts, pn_c=pn_c, cf=cf, k=k, yshoe=yshoe,
                vtop=vtop, ywaist=Y['waist'])
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .5, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1, k2, k3 = g1[m], g2[m], g3[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'shirt':
                c, h, r = paint_material(CLOTH, C_['shirt'], p, Nm, seed=2); shade = np.clip(fbm(q, 12., 2)*.5+.5, 0, 1)
                C[m] = c*(1-.10*shade[:, None]*V(1., .98, .94)); H[m] = h; R[m] = .7
            elif nm == 'waistcoat':
                c, h, r = paint_material(FABRIC, C_['burg'], p, Nm, seed=4); bk = z < -.01
                c = np.where(bk[:, None], C_['satin']*(.8+.3*np.abs(Nm[:, 1:2])), c); r = np.where(bk, .30, r)
                yc_, bkl = info['cinch']; strap = bk & (np.abs(y-yc_) < .012) & (np.abs(x) < .105); c = np.where(strap[:, None], C_['satin']*.8, c)
                bkm = length(p-bkl) < .022; c = np.where(bkm[:, None], C_['gold']*.9, c); r = np.where(bkm, .2, r)
                bd = np.min([length(p-b) for b in info['btn']], 0); but = bd < .0085; c = np.where(but[:, None], C_['button']*(1+.4*k1[:, None]), c); r = np.where(but, .25, r)
                hole = np.min([np.abs(length(p-b)-.0055) for b in info['btn']], 0) < .0008; c = np.where((hole & but)[:, None], C_['button']*.5, c)
                wd = np.min([np.maximum(np.abs(y-b[1]+.12*(x-b[0]))-.003, np.abs(x-b[0])-.044) for b in info['pk']], 0); welt = wd < .0008
                edge = ss(.0016, .0006, np.abs(np.abs(x+.004)-(.010+.090*ss(info['vtop'], k.y['neck']-.03, y))))*(z > 0)
                c = c*(1-.45*welt[:, None])*(1-.30*edge[:, None]); C[m] = c; H[m] = h; R[m] = r
            elif nm == 'cravat':
                pin = length(p-(info['cf']+V(0, -.040, .010))) < .0050; sheen = .6+.4*np.abs(Nm[:, 1])
                c = C_['silk']*(.7+.5*sheen[:, None])*(1+.05*k2[:, None]); c = np.where(pin[:, None], C_['gold'], c)
                C[m] = c; H[m] = .02e-3*np.sin((x*3+y)*700); R[m] = np.where(pin, .2, .30)
            elif nm == 'fobs':
                rib = _seg_dist(p, info['rib'])[0] < .0016; lens = (length(p-info['pn_c']) < .040) & ~rib
                link = np.sin(_seg_dist(p, info['chain'])[1]*900)
                c = np.where(rib[:, None], C_['ribbon'], C_['gold']*(.85+.25*link[:, None])); C[m] = c; H[m] = .02e-3*link; R[m] = np.where(rib, .7, .18)
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, C_['char'], p, Nm, seed=6)
                ax, t = leg_axis(k, p); qv = p-ax; arc = np.arctan2(qv[:, 0], qv[:, 2])*.075
                arc = np.where(y > k.y['crotch']+.02, x, arc)                  # over the seat and waist, stripes run straight down
                st = ss(.0032, .0020, np.abs(np.mod(arc, .022)-.011)); c = c*(1-st[:, None])+C_['stripe']*st[:, None]
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'shoes':
                yy = y; sole = ss(.014, .010, yy)+ss(.024, .020, yy)*ss(float(k.J['heel'][2])+.07, float(k.J['heel'][2])+.06, z)
                cap = np.abs(z-(float(k.J['ball'][2])-.005)) < .0016; lace = (body(p) > .0050)*(yy > .03)
                spec_ = np.clip(Nm[:, 1]*.5+.5, 0, 1); c = C_['shoe']*(1+.4*spec_[:, None]); c = np.where(np.clip(sole, 0, 1)[:, None] > .5, lin('#1c1410'), c)
                c = c*(1-.5*cap[:, None]); C[m] = c; H[m] = -.05e-3*cap; R[m] = np.where(sole > .5, .7, np.where(lace, .6, .07))
            elif nm == 'prop_door':
                ql = (p-info['dc'])@info['Rd']; dd = length(p-info['face']); dial = (dd < .075) & (ql[:, 2] > info['TH']/2-.006)
                spoke = (ql[:, 2] > info['TH']/2+.016)
                brush = np.sin(ql[:, 0]*3000+fbm(q, 8., 2)*2)*.5+.5; scr = ss(.85, .95, noise(np.c_[q[:, 0]*.1, q[:, 1]*3, q[:, 2]], 2., 5))
                ax_, ay_ = np.abs(ql[:, 0])-(info['W2']-info['RC']), np.abs(ql[:, 1])-(info['H2']-info['RC'])
                d2 = np.hypot(np.maximum(ax_, 0), np.maximum(ay_, 0))+np.minimum(np.maximum(ax_, ay_), 0)-info['RC']; rim = d2 > -.040
                c = C_['steel']*(.78+.12*brush[:, None]+.08*k2[:, None]); c = c*(1-.12*rim[:, None]); c = c*(1+.25*scr[:, None])
                ang = np.arctan2(ql[:, 1], ql[:, 0]); rr = np.hypot(ql[:, 0], ql[:, 1]); tick = dial & (rr > .056) & (rr < .068) & (np.sin(ang*50) > .7)
                cb = C_['gold']*(.80+.30*np.clip(k1, -1, 1)[:, None]); c = np.where((dial | spoke)[:, None], cb, c); c = np.where(tick[:, None], lin('#3a2a10'), c)
                C[m] = c; H[m] = -.03e-3*tick+.01e-3*brush; R[m] = np.where(dial | spoke, .22, .30-.08*brush)
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
