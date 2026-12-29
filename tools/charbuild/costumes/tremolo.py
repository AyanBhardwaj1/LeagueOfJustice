"""Tremolo (slot 17, the flying powerhouse): Kaito Mori's signature costume "Inspection".

A charcoal knit cap with chunky hi-vis orange ear defenders over it; a navy fleece with a stand collar; an orange hi-vis
vest with silver reflective bands, a League inspector's badge on a lanyard, and its gear: a clear-sleeved notebook, a
torch, carabiners, a coil of cord and a chalk bag; navy work trousers with black rubber knee pads; steel-toe boots; a
sounding hammer in the trousers' hammer loop; and the 210 cm forged tuning fork of blued steel in his right hand (a long
handle with a rubber grip in the middle, a U yoke, two tines, a stamped frequency). No cape, no chest emblem.

Palette (docs/art/fighters/tremolo.md): navy #26324a, hi-vis #e8641e, steel #a8b0b4, blued fork #4a5a74, cap #3a3c40,
boots #2a2420, signal #d8ffc0 (the hum rings are effects, never painted on him). Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, RUBBER, ROPE, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, Fn, Union, Capsule, RBox, Ellipsoid
from facepaint import noise, fbm

PAL = dict(navy='#26324a', hivis='#e8641e', silver='#c4c8cc', steel='#a8b0b4', blued='#4a5a74', cap='#3a3c40', band='#161618', boot='#2a2420',
           pad='#1a1a1c', cord='#d0a838', chalk='#e6e2d8', torch='#24262a', note='#d8d0b0', card='#e8e6e0', lanyard='#24346a', bag='#3a3a3c')

def hand_frame_R(B):
    """Right-hand frame: fingers, back of the hand, true thumb side."""
    Rh = B['hand'][3]; M = np.diag([-1., 1., 1.]); return M@Rh[:, 0], M@Rh[:, 1], M@Rh[:, 2]

def march(field, o, d, r0=.25, n=140):
    """Distance along d from o+d*r0 inward to the surface of field (single ray)."""
    r = r0
    for _ in range(n):
        dd = float(field((o+d*r)[None])[0])
        if dd < .0003: break
        r -= min(max(dd, .0003), .02)*.9
    return o+d*r

def grad(field, c, e=8e-4):
    c = np.asarray(c, float); return nrm(np.array([float(field((c+d)[None])[0]-field((c-d)[None])[0]) for d in np.eye(3)*e]))

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82; hs = k.hd.s/1000.
    parts = []; regions = {}
    Fc = B['face']; hbase = Fc.base if hasattr(Fc, 'base') else Fc.field          # the bare head (no hair, no ears) in head millimetres
    # ================================================================== fleece: stand collar, long sleeves with cuffs
    tor = k.torso(bottom=Y['waist']-.06, neck_mm=-126., armhole=1.0); slv = k.sleeves(0., 1.95)
    fl_reg = lambda p: np.minimum(tor(p), slv(p))
    xarm = abs(k.bone('upperarm_L')[0])-.01
    def fl_t(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > xarm; hy = k.head_mm(p)[:, 1]
        return .0045+arm*(.003*ss(.3, 1.2, t)+.0035*ss(1.84, 1.88, t))+(~arm)*.0035*ss(-150., -132., hy)
    fleece_out = lambda p: f(p)-fl_t(p)
    parts.append(k.part('fleece', k.layer(fl_reg, fl_t), (-.80, Y['waist']-.10, -.26), (.80, Y['neck']+.10, .26), .0021, 1800, CLOTH, keep_out=False))
    regions['fleece'] = fl_reg
    # ================================================================== hi-vis vest over it: hip length, V neck, cut in at the arms
    vtor = k.torso(bottom=Y['waist']-.040, neck_mm=-156., armhole=.90)
    def vest_reg(p):
        vw = .055*ss(Y['chest']-.06, Y['neck']-.03, p[:, 1]); return np.maximum(vtor(p), np.where(p[:, 2] > 0, vw-np.abs(p[:, 0]), -1.))
    vest_t = lambda p: .0065+.0012*noise(p*1000., 70., 21)
    vest_out = lambda p: fleece_out(p)-vest_t(p)
    vest_solid = lambda p: np.maximum(vest_out(p), vest_reg(p))
    parts.append(k.part('vest', k.layer(vest_reg, vest_t, under=fleece_out), (-.32, Y['waist']-.08, -.26), (.32, Y['neck']+.06, .26), .0020, 1600, FABRIC, keep_out=False))
    regions['vest'] = vest_reg
    info = dict(hides={'fleece': vest_reg})
    # ================================================================== the vest's gear on the chest: badge on a lanyard, notebook in a sleeve, torch
    on_v = lambda x, y, off: project(vest_solid, np.array([[x, y, k.front_z(x, y)+.03]]), off)[0]
    over = lambda p: np.minimum(fleece_out(p), vest_solid(p))
    clip = on_v(.050, Y['chest']+.010, .004)
    lpts = [clip, on_v(.062, Y['chest']+.08, .003), (.072, Y['neck']-.012, k.front_z(.072, Y['neck']-.03)*.6), (.05, Y['neck']+.004, k.back_z(.05, Y['neck']+.004)),
            (0, Y['neck']+.008, k.back_z(0, Y['neck']+.008)), (-.05, Y['neck']+.004, k.back_z(-.05, Y['neck']+.004)), (-.072, Y['neck']-.012, k.front_z(-.072, Y['neck']-.03)*.6),
            on_v(-.040, Y['chest']+.08, .003), clip]
    LP = k.path(lpts, 70, .0035, field=over)
    bc = on_v(.050, Y['chest']-.040, .0035); bn = grad(vest_solid, bc); bR = k.frame(bn)
    card = k.plate(bc, (.027, .042, .0016), bR, .002)
    nc = on_v(-.085, Y['chest']-.050, .0070); nR = k.frame(grad(vest_solid, nc)); note = k.plate(nc, (.042, .058, .0060), nR, .003)
    tc0 = on_v(.105, Y['chest']+.010, .016); tc1 = on_v(.112, Y['chest']+.120, .016)
    torch = Union([k.cyl(tc0, tc1, .0135, .0135), k.cyl(tc1-nrm(tc1-tc0)*.012, tc1+nrm(tc1-tc0)*.022, .0175, .0175)], k=.003)
    lany = Fn(lambda p: _seg_dist(p, LP)[0]-.0028, LP.min(0)-.01, LP.max(0)+.01)
    chest_gear = Union([lany, card, note, torch, Capsule(clip, bc+bR[:, 1]*.040, .0030, .0030)], k=.002)
    gl = np.array([LP.min(0), LP.max(0), nc, tc1, bc]); parts.append(Part('gear_chest', chest_gear, gl.min(0)-.07, gl.max(0)+.07, .0010, 700, METAL, rigid='spine3'))
    # ================================================================== gear at the hips: carabiners, a coil of cord, a chalk bag
    yv = Y['waist']-.030; hip_gear = []; cara = []
    for i, x in enumerate((.115, .140, .165)):
        c = on_v(x, yv-.005*i, .006); n_ = grad(vest_solid, c); c = c+V(0, -.024, 0)+n_*.004; cara.append(c)
        hip_gear.append(k.ring(c, n_, .019, .0040)); hip_gear.append(k.cyl(c+V(0, .014, 0)-n_*.0, c+V(0, .022, 0), .0050, .0050))
    xs_ = k.side_x(Y['waist']-.02, -.02); coil_c = V(xs_+.032, Y['waist']-.035, -.025)
    hip_gear.append(k.ring(coil_c, V(1, 0, 0), .048, .0150))
    hip_gear.append(k.ring(coil_c+V(0, .048, 0), V(0, 1, 0), .019, .0055))     # the wrap that ties the coil
    bz0 = k.back_z(-.075, Y['waist']-.03); bag_c = V(-.075, Y['waist']-.035, bz0-.054)
    hip_gear.append(k.cyl(bag_c+V(0, -.050, 0), bag_c+V(0, .040, 0), .040, .036)); hip_gear.append(k.ring(bag_c+V(0, .040, 0), V(0, 1, 0), .036, .0050))
    hg = np.array(cara+[coil_c, bag_c])
    parts.append(Part('gear_hip', Union(hip_gear, k=.003), hg.min(0)-.09, hg.max(0)+.09, .0012, 750, METAL, rigid='pelvis'))
    # ================================================================== work trousers, knee pads
    ytrou = Y['waist']+.010; yboot = Y['ankle']+.125; yhem = Y['ankle']+.055
    tr_reg = k.legs(top=ytrou, bottom=yhem)
    def leg_side_t(p): return np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0])
    def tr_t(p):
        t = leg_side_t(p); return .0042+.0035*ss(.3, 1.0, t)+.0060*ss(1.55, 1.95, t)+.0012*np.sin(p[:, 1]*95+2.*noise(p*1000., 50., 23))*ss(1.3, 1.9, t)
    tr_out = lambda p: f(p)-tr_t(p)
    parts.append(k.part('trousers', k.layer(tr_reg, tr_t), (-.34, yhem-.03, -.22), (.34, ytrou+.02, .22), .0021, 1600, CLOTH, keep_out=False))
    regions['trousers'] = lambda p: np.maximum.reduce([p[:, 1]-ytrou, (yhem+.01)-p[:, 1], np.abs(p[:, 0])-.32])
    pads = []
    for s in (1, -1):
        sd = 'L' if s > 0 else 'R'; kc = k.bone('calf_'+sd); kf = project(tr_out, (kc+V(0, .01, .09))[None], 0.)[0]
        ell = Ellipsoid(kf-V(0, 0, .022), (.056, .078, .040))
        pads.append(Fn((lambda e: lambda p: smax(e(p), -(tr_out(p)-.0012), .002))(ell), kf-.10, kf+.10))
        for ts_ in (.80, 1.22):
            pads.append(Fn((lambda s_, t0: lambda p: np.maximum.reduce([np.abs(tr_out(p)-.0022)-.0022, np.abs(k.leg_t(p, s_)[0]-t0)-.020, .02-p[:, 0]*s_]))(s, ts_), kf-.16, kf+.16))
    parts.append(Part('kneepads', Union(pads, k=.002), (-.30, Y['knee']-.13, -.16), (.30, Y['knee']+.13, .22), .0016, 450, RUBBER))
    # ================================================================== steel-toe boots
    boot_reg = k.feet(top=yboot); fx = abs(k.bone('foot_L')[0]); zb, zt = float(J['ball'][2]), float(J['toe'][2])
    def boot_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p); toe = ss(zb-.03, zt-.01, z)*ss(.085, .04, y)
        shell = np.maximum(b-.0045-.0055*toe-.0020*ss(yboot-.014, yboot-.004, y), boot_reg(p))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .018), z])-.0075, y-.018, -y-.0004])
        q = np.c_[np.abs(p[:, 0]), y, z]; lace = np.full(len(p), 1.)
        for i in range(6):
            yl = Y['ankle']-.010+i*.022; lace = np.minimum(lace, np.maximum.reduce([np.abs(b-.0062)-.0016, np.abs(q[:, 1]-yl-.36*np.abs(q[:, 0]-fx))-.0018, np.abs(q[:, 0]-fx)-.020, -z+float(J['ankle'][2])]))
        return np.minimum.reduce([shell, sole, lace])
    parts.append(k.part('boots', Fn(boot_f), (-.25, -.02, -.14), (.25, yboot+.03, .40), .0015, 1000, LEATHER, keep_out=False))
    regions['boots'] = boot_reg
    # ================================================================== the sounding hammer in the hammer loop on the right thigh
    h0, h1 = k.bone('thigh_R'), k.bone('calf_R'); ax_ = nrm(h1-h0); out = nrm(V(-1, 0, 0)-ax_*(ax_@V(-1, 0, 0)))
    sp = lambda t: march(tr_out, h0+(h1-h0)*t, out, .22)
    hA, hB = sp(.16)+out*.011, sp(.80)+out*.011; fw = nrm(np.cross(out, ax_)); fw = fw if fw[2] > 0 else -fw
    hammer = Union([k.cyl(hA, hB, .0062, .0058), k.cyl(hA-ax_*.012, hA+fw*.055-ax_*.012, .011, .010), k.cyl(hA-ax_*.012, hA-fw*.048-ax_*.012, .011, .005),
                    k.cyl(hB-ax_*.07, hB+ax_*.006, .0088, .0085)], k=.003)
    loop = Fn(lambda p: np.maximum.reduce([np.abs(tr_out(p)-.0022)-.0022, np.abs((p-hA)@ax_-.045)-.012, length(np.cross(p-hA, ax_))-.020]), hA-.08, hA+.08)
    parts.append(Part('hammer', Union([hammer, loop], k=.002), np.minimum(hA, hB)-.09, np.maximum(hA, hB)+.09, .0011, 320, METAL, rigid='thigh_R'))
    # ================================================================== knit cap (over the short hair cap) and the ear defenders over it
    def cap_th(q):
        c = np.cos(np.arctan2(q[:, 0], q[:, 2])); yr = 10.+32.*ss(-.3, .9, c)-25.*ss(-.2, -.9, c); h = q[:, 1]-yr
        rib = .9*np.sin(np.arctan2(q[:, 0], q[:, 2])*60.)*ss(36., 31., h)                                         # the turned-up ribbed cuff
        return 9.+5.*ss(20., 100., q[:, 1])+7.5*ss(37., 32., h)+rib+1.0*noise(q, 14., 31), h
    def cap_mm(q):
        b = hbase(q); th, h = cap_th(q); return smax(np.abs(b-(th+3.2)/2)-(th-3.2)/2, -h, 2.)    # 3.2 mm clear of the scalp: the thin hair cap sits under it
    cap = Fn(lambda p: cap_mm(k.head_mm(p))*hs)
    clo, chi = k.from_head_mm(V(-125, -40, -135)), k.from_head_mm(V(125, 190, 125))
    parts.append(Part('cap', cap, np.minimum(clo, chi), np.maximum(clo, chi), .0012, 1200, FABRIC, rigid='head'))
    cups = []; ends = []; cupc = []
    for s in (1, -1):
        e0 = k.from_head_mm(V(0., -6., -16.)); a = V(s, 0, 0)
        head_x = march(lambda p: hbase(k.head_mm(p))*hs, e0, a, .20); ear_x = march(f, e0, a, .20)
        ci = head_x-a*.004; co = ci+a*max(float((ear_x-ci)@a)+.016, .040); cupc.append((ci+co)/2)
        cups += [k.cyl(ci+a*.012, co, 54*hs, 48*hs), k.cyl(ci-a*.004, ci+a*.016, 49*hs, 47*hs)]   # the cup shell, the cushion against the head
        ends.append(co-a*.010+V(0, 44*hs, 0))
    qc = V(0., 30., -16.); bp = []                                                           # the band: 9 mm over the cap, across the crown
    for ph in np.linspace(-1.12, 1.12, 13):
        d = V(np.sin(ph), np.cos(ph), 0.); r = 160.
        for _ in range(80):
            q = (qc+d*r)[None]; th, _ = cap_th(q); g = float(hbase(q)[0])-th[0]-9.
            if g < .2: break
            r -= max(g, .2)*.8
        bp.append(k.from_head_mm(qc+d*r))
    bpts = _poly([ends[1]]+bp+[ends[0]], 50)
    band = Fn(lambda p: _seg_dist(p, bpts)[0]-6.5*hs, bpts.min(0)-.02, bpts.max(0)+.02)
    dlo = np.minimum(bpts.min(0), np.min(cupc, 0))-.07; dhi = np.maximum(bpts.max(0), np.max(cupc, 0))+.07
    parts.append(Part('defenders', Union(cups+[band], k=.004), dlo, dhi, .0012, 800, RUBBER, rigid='head'))
    # ================================================================== the tuning fork, 210 cm, in his right hand
    fing, back, thumb = hand_frame_R(B); fing = nrm(fing); back = nrm(back-fing*(back@fing)); up = nrm(np.cross(fing, back)); up = up if up@thumb > 0 else -up
    grip = k.bone('hand_R')+fing*.050*sc-back*.022*sc; hx = nrm(fing-up*(fing@up)); vv = nrm(np.cross(hx, up))
    up = nrm(up*np.cos(np.radians(16))+back*np.sin(np.radians(16)))                          # leaned out past the back of the hand: hanging at her side it clears her face
    hx = nrm(fing-up*(fing@up)); vv = nrm(np.cross(hx, up))
    butt = grip-up*.45; yoke_c = butt+up*1.26; tip = butt+up*2.10; RY = .110
    handle = [k.cyl(butt+up*.01, yoke_c-up*RY+up*.01, .0165, .0150), k.cyl(butt-up*.012, butt+up*.030, .0215, .020),     # the forged handle and its butt knob
              k.cyl(grip-up*.15, grip+up*.15, .0205, .0205), k.cyl(grip-up*.162, grip-up*.146, .0235, .0235), k.cyl(grip+up*.146, grip+up*.162, .0235, .0235)]
    Ry = np.stack([hx, up, vv], 1)
    yoke = Fn(lambda p: smax(Union([k.ring(yoke_c, vv, RY, .0190)])(p), (p-yoke_c)@up, .004), yoke_c-.15, yoke_c+.15)   # the U: the lower half of a ring
    LT = float((tip-yoke_c)@up); tines = [RBox(yoke_c+s*hx*RY+up*(LT/2), (.0195, LT/2, .0160), .006, Ry) for s in (1, -1)]
    collar = k.cyl(yoke_c-up*(RY+.03), yoke_c-up*(RY-.012), .0215, .0190)
    fb = np.array([butt, tip, yoke_c+hx*.15, yoke_c-hx*.15])
    parts.append(Part('prop_fork', Union(handle+[yoke, collar]+tines, k=.004), fb.min(0)-.12, fb.max(0)+.12, .0018, 1300, METAL, rigid='hand_R'))
    info.update(butt=butt, up=up, hx=hx, vv=vv, grip=grip, yoke_c=yoke_c, RY=RY, LP=LP, bc=bc, bR=bR, nc=nc, nR=nR, tc0=tc0, tc1=tc1, cara=cara, coil_c=coil_c,
                bag_c=bag_c, hA=hA, hB=hB, ax=ax_, fw=fw, cupc=cupc, yboot=yboot, yhem=yhem, ychest=Y['chest'], ywaist=Y['waist'], yshoulder=Y['shoulder'], k=k)
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .5, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1, k2, k3 = g1[m], g2[m], g3[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'fleece':
                c, h, r = paint_material(CLOTH, C_['navy'], p, Nm, seed=3); fuzz = noise(q, .8, 7)
                zip_ = (np.abs(x) < .0035)*(z > 0)*(k.head_mm(p)[:, 1] > -150.)
                C[m] = c*(1+.06*fuzz[:, None])*(1-.6*zip_[:, None]); H[m] = h+.03e-3*fuzz; R[m] = .92
            elif nm == 'vest':
                c, h, r = paint_material(FABRIC, C_['hivis'], p, Nm, seed=5)
                yc, yw = info['ychest'], info['ywaist']; h1 = ss(.026, .022, np.abs(y-(yc-.075))); h2 = ss(.026, .022, np.abs(y-(yw+.055)))
                vert = ss(.024, .020, np.abs(np.abs(x)-.090))*(y > yc-.075)
                band = np.clip(h1+h2+vert, 0, 1); edge = np.clip(ss(.030, .026, np.abs(y-(yc-.075)))+ss(.030, .026, np.abs(y-(yw+.055))), 0, 1)-np.clip(h1+h2, 0, 1)
                zip_ = (np.abs(x) < .004)*(z > 0); grime = np.clip(fbm(q, 8., 2)*.8-.1, 0, 1)*.35+.25*ss(yw+.02, yw-.04, y)
                c = c*(1-band[:, None])+C_['silver']*(.85+.2*k2[:, None])*band[:, None]
                c = c*(1-.35*np.clip(edge, 0, 1)[:, None])*(1-.55*zip_[:, None])*(1-grime[:, None]*V(.45, .5, .6))
                C[m] = c; H[m] = h+band*.05e-3; R[m] = np.where(band > .5, .30, .75)
            elif nm == 'gear_chest':
                d, t = _seg_dist(p, info['LP']); lany = d < .0045
                lc = (p-info['bc'])@info['bR']; card = (np.abs(lc[:, 0]) < .029)*(np.abs(lc[:, 1]) < .044)*(np.abs(lc[:, 2]) < .0030)
                stripe = card*(lc[:, 1] > .026); photo = card*(np.abs(lc[:, 0]+.008) < .011)*(np.abs(lc[:, 1]-.002) < .014)
                nl = (p-info['nc'])@info['nR']; note = (np.abs(nl[:, 0]) < .045)*(np.abs(nl[:, 1]) < .061)*(np.abs(nl[:, 2]) < .0080)
                lines = note*(np.sin(nl[:, 1]*2*np.pi/.0065) > .82)*(np.abs(nl[:, 0]) < .036)
                c = np.where(lany[:, None], C_['lanyard']*(1+.1*k1[:, None]), C_['torch']*(1+.15*k1[:, None]))
                c = np.where(card[:, None], C_['card'], c); c = np.where(stripe[:, None], C_['navy'], c); c = np.where(photo[:, None], lin('#8a7a6a'), c)
                c = np.where(note[:, None], C_['note']*(1-.6*lines[:, None]), c)
                tl = (p-info['tc1'])@nrm(info['tc1']-info['tc0']); lens = (tl > .018)*(length(np.cross(p-info['tc1'], nrm(info['tc1']-info['tc0'])[None])) < .013)
                c = np.where(lens[:, None], lin('#f2f0e0'), c); c = np.where(((tl > .006) & (tl < .014))[:, None] & ~note[:, None] & ~card[:, None] & ~lany[:, None], C_['steel'], c)
                C[m] = c; H[m] = .01e-3*k3; R[m] = np.where(note | card, .12, np.where(lany, .85, .4))
            elif nm == 'gear_hip':
                dc = length(p-info['coil_c']); coil = dc < .068; bag = length((p-info['bag_c'])*V(1, .5, 1)) < .05
                tw = np.sin(np.arctan2(p[:, 1]-info['coil_c'][1], p[:, 2]-info['coil_c'][2])*90+(x-info['coil_c'][0])*900)
                c = np.where(coil[:, None], C_['cord']*(.8+.2*tw[:, None])*(1+.1*k2[:, None]), C_['steel']*(.85+.3*k1[:, None]))
                chalk = np.clip(fbm(q, 6., 2)*1.2-.2, 0, 1)*ss(.0, .03, y-info['bag_c'][1])
                c = np.where(bag[:, None], C_['bag']*(1-chalk[:, None])+C_['chalk']*chalk[:, None], c)
                C[m] = c; H[m] = coil*.08e-3*tw; R[m] = np.where(coil | bag, .85, .25)
            elif nm == 'trousers':
                c, h, r = paint_material(CLOTH, C_['navy'], p, Nm, seed=7); knee = ss(.07, .02, np.abs(y-k.y['knee']))
                dust = np.clip(.3*k2+.6*ss(info['yhem']+.20, info['yhem'], y), 0, 1)
                side = np.abs(Nm[:, 0]) > .80; flap = side*(np.abs(y-(k.y['crotch']-.10)) < .07)*(np.abs(x) > .06)
                seam = ss(.955, .985, np.abs(Nm[:, 0]))*(y < k.y['hip'])*(np.abs(x) > .06)
                c = c*(1-.18*knee[:, None])*(1-.35*dust[:, None]*V(.2, .3, .5))*(1-.35*seam[:, None]); c = c*(1-.08*flap[:, None])
                C[m] = c; H[m] = h+.05e-3*seam; R[m] = r
            elif nm == 'kneepads':
                rib = np.sin(y*2*np.pi/.012); C[m] = C_['pad']*(1+.12*k2[:, None]+.08*rib[:, None]); H[m] = .08e-3*rib+.02e-3*k3; R[m] = .55
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, C_['boot'], p, Nm, wear=.7, seed=9); yy = y
                sole = ss(.020, .016, yy); toe = ss(float(k.J['ball'][2])-.02, float(k.J['toe'][2]), z)*ss(.08, .04, yy)
                scuff = toe*np.clip(fbm(q, 4., 2)*1.4-.3, 0, 1); lace = (body(p) > .0058)*(yy > .03)*(yy < info['yboot']-.02)
                tread = sole*(np.sin(z*2*np.pi/.012) > .2)
                c = c*(1-scuff[:, None])+C_['steel']*.7*scuff[:, None]; c = c*(1-sole[:, None])+lin('#1a1816')*sole[:, None]
                c = c*(1-lace[:, None])+lin('#6a5a3a')*lace[:, None]; c = c*(1-.3*np.clip(.4*k2+.6*ss(.06, .0, yy), 0, 1)[:, None]*V(.3, .2, .1))
                C[m] = c; H[m] = h+tread*.4e-3; R[m] = np.where(scuff > .5, .35, r)
            elif nm == 'hammer':
                t = (p-info['hA'])@info['ax']; head = t < .006; grip_ = t > ((info['hB']-info['hA'])@info['ax'])-.075
                rad = length(np.cross(p-info['hA'], info['ax'][None])); loop = (t > .02)*(t < .07)*(rad > .010)
                c = np.where(grip_[:, None], C_['pad'], C_['steel']*(.8+.3*k1[:, None])); c = np.where(loop[:, None], C_['navy']*.8, c)
                C[m] = c*(1-.25*np.clip(fbm(q, 2., 2), 0, 1)[:, None]*head[:, None]); H[m] = .01e-3*k3; R[m] = np.where(grip_ | loop, .8, .3)
            elif nm == 'cap':
                qh = k.head_mm(p); c_ = np.cos(np.arctan2(qh[:, 0], qh[:, 2])); yr = 10.+32.*ss(-.3, .9, c_)-25.*ss(-.2, -.9, c_); hh = qh[:, 1]-yr
                th_ = np.arctan2(qh[:, 0], qh[:, 2]); rib = np.sin(th_*90)*(hh < 34.); knit = np.sin(th_*160)*np.sin(qh[:, 1]*1.5)*(hh >= 34.)
                fleck = ss(.55, .8, noise(q, .9, 33))*.25; cuff = (hh < 34.)
                C[m] = C_['cap']*1.25*(.82+.12*rib[:, None]+.10*knit[:, None]+.05*k2[:, None])*(1+fleck[:, None])*(1-.25*gs((hh-34.)/1.5, 1))[:, None]
                H[m] = .30e-3*rib+.18e-3*knit-.3e-3*gs((hh-34.)/1.5, 1); R[m] = .97
            elif nm == 'defenders':
                cupd = np.min([length(p-c) for c in info['cupc']], 0); cup = cupd < .062; side_ = np.min([np.abs((p-c)[:, 0]) for c in info['cupc']], 0)
                cushion = cup & (np.abs(x) < np.min([np.abs(c[0]) for c in info['cupc']]))
                c = np.where(cup[:, None], C_['hivis']*(.88+.18*np.clip(Nm[:, 1], 0, 1)[:, None]), C_['band'])
                c = np.where(cushion[:, None], C_['band']*1.3, c); scuff = cup*np.clip(fbm(q, 3., 2)*1.2-.5, 0, 1)
                C[m] = c*(1-.3*scuff[:, None]); H[m] = .01e-3*k3; R[m] = np.where(cup & ~cushion, .32, .7)
            elif nm == 'prop_fork':
                t = (p-info['butt'])@info['up']; s_ = (p-info['yoke_c'])@info['hx']; grip_ = np.abs(t-.45) < .15
                hammer_ = .5+.5*noise(q, 6., 41); temper = ss(1.5, 2.1, t)
                c = C_['blued']*(.72+.35*hammer_[:, None]); c = c*(1-.25*temper[:, None])+lin('#5a4a7a')*.25*temper[:, None]
                hi = np.clip(.5+.6*k1, 0, 1)*(1-grip_); c = c*(1+.15*hi[:, None])
                stamp = (np.abs(t-1.04) < .030)*(np.sin(t*2*np.pi/.010) > .3)*(np.abs((p-info['butt'])@info['vv']) > .010)*(np.abs(np.sin(((p-info['butt'])@info['hx'])*900)) > .5)
                ridge = np.sin(t*2*np.pi/.011)
                c = np.where(grip_[:, None], C_['pad']*(1+.15*ridge[:, None]), c*(1-.55*stamp[:, None]))
                C[m] = c; H[m] = np.where(grip_, .12e-3*ridge, -.06e-3*stamp+.02e-3*hammer_); R[m] = np.where(grip_, .75, .28+.12*hammer_)
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
