"""Svalla (slot 18, the frost elemental): the glacier scientist's signature costume "Field season".

A puffy rust-orange quilted parka (down-filled ripstop, horizontal baffles, hip length, open at the front) with the
hood pushed back and a thick grey-brown fur ruff standing round the neck; a heavy cream-and-grey knitted jumper with a
yoke pattern in the opening; charcoal softshell trousers with reinforced knees; insulated boots with steel crampons
strapped on, front points sticking out; the ice axe (steel pick and adze, blue rubber grip, a wrist leash) in her right
hand; a brass field instrument (a sextant's arc crossed with a stethoscope) on a strap across her body; thick knit
mittens hanging on cords from the cuffs; a sampling-tube holster on the hip; her one long two-strand rope braid down the
back; and the ice armour grown over all of it: faceted crystal pauldrons, a gauntlet on the left forearm, shin plates.

Palette (docs/art/fighters/svalla.md): parka #b0482a, trousers and boots #2e3134, ruff #8a7a68, steel #b8c0c6,
jumper #ddd6c8 with #6a6e72, ice #c8f2ff, hair #8a3a1e; the signal #a0eaff is the floor ice and frost (effects).
Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, RUBBER, NACRE, HAIRVOL, ROPE, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, smin, Fn, Union, Capsule, RBox, Ellipsoid
from facepaint import noise, fbm

PAL = dict(parka='#b0482a', char='#2e3134', ruff='#8a7a68', steel='#b8c0c6', jumper='#ddd6c8', yoke='#6a6e72', ice='#c8f2ff', hair='#8a3a1e', blue='#2a5aa0',
           brass='#b08a3c', mitten='#d8d0c4', strap='#2e3134')

def drape(f, y0, y1, zc, NT=120, NY=40):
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

def hand_frame_R(B):
    Rh = B['hand'][3]; M = np.diag([-1., 1., 1.]); return M@Rh[:, 0], M@Rh[:, 1], M@Rh[:, 2]

def march(field, o, d, r0=.25, n=140):
    r = r0
    for _ in range(n):
        dd = float(field((o+d*r)[None])[0])
        if dd < .0003: break
        r -= min(max(dd, .0003), .02)*.9
    return o+d*r

def crystal(c, ax, L, r0, roll=0.):
    """A hexagonal ice prism from c along ax, tapering to a point over its last half."""
    ax = nrm(ax); u = nrm(np.cross(ax, V(.3, .9, .2) if abs(ax[1]) < .9 else V(1, 0, 0))); v = np.cross(ax, u)
    u, v = u*np.cos(roll)+v*np.sin(roll), -u*np.sin(roll)+v*np.cos(roll)
    def fn(p):
        q = p-c; w = q@ax; a = np.abs(q@u); b = np.abs(q@v); r = r0*(1-ss(.45*L, L, w))+.0008
        return np.maximum.reduce([np.maximum(a*.866+b*.5, b)-r, -w, w-L])
    return Fn(fn, c-L-r0, c+L+r0)

def gem(c, rad, n=16, seed=0, flat=None):
    """A faceted crystal lump: the intersection of n random half-spaces round c (radii rad (3,)), optionally squashed along 'flat'."""
    rng = np.random.default_rng(seed); N_ = rng.normal(size=(n, 3)); N_ /= length(N_)[:, None]; rad = np.asarray(rad, float)
    D = (np.abs(N_)*rad).sum(1)/np.sqrt((N_**2).sum(1))*(.80+.25*rng.random(n))
    def fn(p):
        q = p-c; return np.max(q@N_.T-D[None], 1)
    return Fn(fn, c-rad.max()*1.3, c+rad.max()*1.3)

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
    xarm = abs(k.bone('upperarm_L')[0])-.01
    # ================================================================== jumper (only what the open parka shows) and the parka over it
    jt = k.torso(bottom=Y['waist']-.10, neck_mm=-150., armhole=.9)
    j_reg = lambda p: np.maximum.reduce([jt(p), np.abs(p[:, 0])-.12, -p[:, 2]+.01])
    parts.append(k.part('jumper', k.layer(j_reg, .0060), (-.20, Y['waist']-.12, -.05), (.20, Y['neck']+.08, .26), .0020, 450, CLOTH, keep_out=False))
    regions['jumper'] = j_reg
    def gap(y): return .045+.010*ss(Y['chest'], Y['waist'], y)
    opening = lambda p: np.where(p[:, 2] > 0, gap(p[:, 1])-np.abs(p[:, 0]), -1.)
    ptor = k.torso(bottom=Y['waist']-.03, neck_mm=-150., armhole=1.0); pslv = k.sleeves(0., 1.93)
    p_reg = lambda p: np.maximum(np.minimum(ptor(p), pslv(p)), opening(p))
    def baffle(y): return .0070*np.abs(np.sin(y*2*np.pi/.150))                               # down puffing between the stitched lines (7.5 cm apart)
    def pk_t(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > xarm
        along = np.where(arm, t*.30, p[:, 1])
        return .0200+baffle(along)+arm*(.0040*ss(.3, 1.2, t)-.0120*ss(1.84, 1.92, t))
    upper = k.layer(p_reg, pk_t)
    yhem = Y['crotch']+.030; zc = float(J['hip'][2])
    def f_noarm(p):                                                                        # the body without its arms: the coat skirt hangs from the hips, not round the hands
        o = f(p)
        for s_ in (1, -1):
            t_, d_ = k.arm_t(p, s_); o = np.where((p[:, 0]*s_ > xarm-.04) & (t_ > .35) & (d_ < np.where(t_ > 1.8, .26, .10)), np.maximum(o, .05), o)
        return o
    R, yy, tab = drape(f_noarm, yhem-.04, Y['waist']+.02, zc)
    R = R+(.0280+.010*ss(Y["waist"], yhem, yy))[None, :]
    def skirt_f(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z); rr = np.hypot(x, z); Rk = tab(R, th, y)+baffle(y)
        return np.maximum.reduce([np.abs(rr-Rk+.008)-.008, yhem-y, y-(Y['waist']-.010), opening(p)])
    hood_c = V(0., Y['neck']-.005, k.back_z(0., Y['neck']-.01)-.050)                       # the hood pushed back, bunched on the shoulders
    hood = Fn(lambda p: smax(Ellipsoid(hood_c, (.120, .075, .070))(p), -(f(p)-.010), .006), hood_c-.15, hood_c+.15)
    parts.append(k.part('parka', Union([upper, Fn(skirt_f), hood], k=.008), (-.85, yhem-.05, -.35), (.85, Y['neck']+.12, .32), .0021, 4600, FABRIC, keep_out=False, weights=coat_weights(k, S, B, Y['waist']-.01, .4)))
    regions['parka'] = lambda p: np.maximum(np.minimum(ptor(p), pslv(p)), opening(p)+.02)
    # the fur ruff standing round the neck and the hood's edge
    rp = []
    for a in np.linspace(-np.pi, np.pi, 25):
        x_, z_ = np.sin(a)*.110, np.cos(a)*.098; rp.append((x_, Y['neck']+.020-.012*np.cos(a), z_+float(k.bone('neck')[2])))
    RP = _poly(rp, 90)
    def ruff_f(p):
        d, t = _seg_dist(p, RP); q = p*1000.; fl = .0045*noise(np.c_[q[:, 0]*.6, q[:, 1]*.15, q[:, 2]*.6], 5., 31)
        return np.maximum(d-.044-fl*1.6, -(f(p)-.006))
    parts.append(Part('ruff', Fn(ruff_f), RP.min(0)-.08, RP.max(0)+.08, .0020, 1200, HAIRVOL, keep=lambda p: f(p) > -.002))
    # ================================================================== softshell trousers with reinforced knees; insulated boots with crampons
    yboot = Y['ankle']+.150; ytr = Y['waist']+.010
    def tr_t(p):
        t = np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); kz = float(k.bone('calf_L')[2])
        return .0120+.0060*ss(.2, .9, t)-.0030*ss(1.4, 1.9, t)+.0030*gs((t-1.0)/.12, 1)*(p[:, 2] > kz)+.0015*np.sin(p[:, 1]*2*np.pi/.09)*ss(1.1, 1.7, t)
    parts.append(k.part('trousers', k.layer(k.legs(top=ytr, bottom=yboot-.02), tr_t), (-.33, yboot-.05, -.22), (.33, ytr+.02, .22), .0021, 1300, CLOTH, keep_out=False))
    regions['trousers'] = k.legs(top=ytr, bottom=yboot-.012)
    boot_reg = k.feet(top=yboot); zb, zt, zh = float(J['ball'][2]), float(J['toe'][2]), float(J['heel'][2]); fx = abs(k.bone('foot_L')[0])
    def boot_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p)
        shell = np.maximum(b-.0110-.0030*ss(yboot-.03, yboot-.005, y), boot_reg(p))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .026), z])-.0120, y-.026, -y+.010])
        q = np.c_[np.abs(p[:, 0])-fx, y, z]
        frame = np.maximum.reduce([np.abs(np.abs(q[:, 0])-.040)-.004, np.abs(y-.009)-.004, z-(zt+.005), zh-.01-z])     # the crampon's side rails
        pts = np.full(len(p), 1.)
        for zz in np.linspace(zh+.005, zt-.010, 5):                                              # points down, along both rails
            for sx in (1, -1): pts = np.minimum(pts, Capsule(V(0, .009, 0), V(0, -.012, 0), .0040, .0006)(np.c_[q[:, 0]-sx*.040, y, z-zz]))
        front = np.minimum(Capsule(V(0, .012, 0), V(0, .004, .034), .0045, .0010)(np.c_[q[:, 0]-.018, y, z-zt]), Capsule(V(0, .012, 0), V(0, .004, .034), .0045, .0010)(np.c_[q[:, 0]+.018, y, z-zt]))
        strap = np.maximum.reduce([np.abs(b-.0130)-.0018, np.abs(y-.075-.30*(z-float(J['ankle'][2])))-.010, z-zb])
        return np.minimum.reduce([shell, sole, frame, pts, front, strap])
    parts.append(k.part('boots', Fn(boot_f), (-.27, -.02, -.15), (.27, yboot+.03, .36), .0015, 1200, RUBBER, keep_out=False))
    regions['boots'] = boot_reg
    # ================================================================== the ice armour: crystal pauldrons, a gauntlet on the left forearm, shin plates
    for s, sd in ((1, 'L'), (-1, 'R')):
        sh = k.bone('upperarm_'+sd); top = march(lambda p: f(p)-pk_t(p), sh, V(0, 1, 0), .20)
        po = lambda p: f(p)-pk_t(p)
        cr = [Fn(lambda p, g=gem(top+V(s*.012, -.010, 0), (.080, .032, .070), 11, 7+s): smax(g(p), -(po(p)-.003), .002), top-.15, top+.15),   # a clear slab grown over the shoulder
              gem(top+V(s*.060, -.048, .010), (.034, .044, .044), 9, 11+s)]
        rng = np.random.default_rng(3+s)
        for i in range(3):
            ang = -.7+i*.70; ax = nrm(V(s*(.45+.30*np.cos(ang*2)), .80, .55*np.sin(ang))); L = .055+.035*rng.random()
            cr.append(crystal(top+V(s*(.010+.02*rng.random()), .010, .045*np.sin(ang)), ax, L, .020+.010*rng.random(), roll=rng.random()))
        parts.append(Part('pauldron_'+sd, Union(cr, k=.006), top-.22, top+.22, .0013, 650, NACRE, rigid='clavicle_'+sd))
    el, wr = k.bone('forearm_L'), k.bone('hand_L'); fa = nrm(wr-el); ice = []
    po = lambda p: f(p)-pk_t(p)
    for i in range(5):                                                                    # the gauntlet: faceted clear plates round the forearm, spikes off the outside
        t = .22+.16*i; c0 = el+(wr-el)*t
        for j, ang in enumerate((0., 2.1, 4.2)):
            o = nrm(np.cos(ang+i*.6)*nrm(V(0, 1, .4)-fa*(fa@V(0, 1, .4)))+np.sin(ang+i*.6)*nrm(np.cross(fa, V(0, 1, .4))))
            c = march(po, c0, o, .15); g = gem(c+o*.002, (.022, .016, .022), 10, 50+i*3+j)
            ice.append(Fn(lambda p, g=g: smax(g(p), -(po(p)-.002), .002), c-.06, c+.06))
        c = march(po, c0, nrm(V(0, 1, .4)-fa*(fa@V(0, 1, .4))), .15)
        if i in (1, 3): ice.append(crystal(c-fa*.01, nrm(nrm(V(0, 1, .4))*.5-fa*.85), .040, .012))
    for s in (1, -1):
        sd = 'L' if s > 0 else 'R'; kn, an = k.bone('calf_'+sd), k.bone('foot_'+sd); la = nrm(an-kn)
        for i in range(3):
            c = kn+(an-kn)*(.22+.22*i); c = march(lambda p: f(p)-tr_t(p), c, V(0, 0, 1), .15)
            ice.append(RBox(c+V(0, 0, .002), (.024-.003*i, .030, .005), .002, k.frame(V(0, 0, 1), up=-la)))
    def ice_w(v):                                                                            # rigid pieces: the gauntlet on the forearm, each shin plate on its calf
        arm = v[:, 1] > Y['knee']+.25
        return {'forearmTw_L': arm*1., 'calf_L': (~arm)*(v[:, 0] > 0)*1., 'calf_R': (~arm)*(v[:, 0] <= 0)*1.}
    parts.append(Part('ice', Union(ice, k=.004), V(-.80, -.02, -.20), V(.80, Y['chest'], .40), .0013, 1100, NACRE, keep=lambda p: f(p) > -.002, weights=ice_w))
    # ================================================================== the ice axe in her right hand, leash round the wrist
    fing, back, thumb = hand_frame_R(B); fing = nrm(fing); back = nrm(back-fing*(back@fing)); up = nrm(np.cross(fing, back)); up = up if up@thumb > 0 else -up
    grip = k.bone('hand_R')+fing*.050*sc-back*.022*sc; hx = nrm(fing-up*(fing@up)); vv = nrm(np.cross(hx, up))
    head = grip; spike = head+hx*.60                                                        # carried by the head: the head in the fist, the shaft hanging from it
    axe = [k.cyl(head+hx*.012, spike, .0130, .0115), k.cyl(head+hx*.38, head+hx*.52, .0158, .0150),
           Fn(lambda p: (lambda t, r: np.maximum(r-.012*np.clip(1-t/.06, 0, 1), np.maximum(-t, t-.06)))((p-spike)@hx, length(np.cross(p-spike, hx[None]))), spike-.08, spike+.08)]
    def pick(p):                                                                           # the pick curves down toward the shaft; the adze is a flat blade the other way
        q = p-head; a = q@up; b = q@hx; c = q@vv; u_ = np.clip(a/.17, 0, 1)
        pk = np.maximum.reduce([np.abs(c)-.0045, np.abs(b-.028*u_**2)-(.012-.009*u_), -a, a-.17])
        ad = np.maximum.reduce([np.abs(b+.004*np.clip(-a/.11, 0, 1))-.0035, np.abs(c)-(.016+.010*np.clip(-a/.11, 0, 1)), a, -a-.11])
        return np.minimum(pk, ad)
    axe.append(Fn(pick, head-.20, head+.20)); axe.append(RBox(head, (.020, .025, .010), .003, np.stack([hx, up, vv], 1)))
    wrist = k.bone('hand_R'); leash = k.ring(wrist-fing*.010, fing, .040, .0035)
    axe += [leash, Capsule(wrist-fing*.010+back*.03, head+hx*.30+vv*.014, .0030, .0030)]
    parts.append(Part('prop_axe', Union(axe, k=.002), np.minimum(spike, head)-.22, np.maximum(spike, head)+.22, .0012, 650, METAL, rigid='hand_R'))
    # ================================================================== gear: the field instrument on its strap, the sample holster
    pko = lambda p: np.minimum(f(p)-pk_t(p), skirt_f(p)+.016)
    SP = k.path([(-.13, Y['shoulder']-.01, .0), (-.06, Y['chest']+.03, k.front_z(-.06, Y['chest']+.03)+.02), (.10, Y['waist']+.01, k.front_z(.10, Y['waist']+.01)+.03),
                 (.18, Y['waist']-.03, .0), (.10, Y['chest']-.04, k.back_z(.10, Y['chest']-.04)-.02), (-.10, Y['shoulder']-.04, k.back_z(-.10, Y['shoulder']-.04)-.02),
                 (-.13, Y['shoulder']-.01, .0)], 120, .004, field=pko)
    strap = Fn(lambda p: np.maximum(_seg_dist(p, SP)[0]-.016, np.abs(pko(p)-.004)-.0025), SP.min(0)-.03, SP.max(0)+.03)
    ic = project(pko, np.array([[.15, Y['waist']-.060, k.front_z(.15, Y['waist']-.06)+.05]]), .040)[0]; inn = nrm(ic-V(0, ic[1], zc)); iR = k.frame(inn)
    def instrument(p):
        q = (p-ic)@iR; r = np.hypot(q[:, 0], q[:, 1]+.06); ang = np.arctan2(q[:, 0], q[:, 1]+.06)
        arc = np.maximum.reduce([np.abs(r-.090)-.006, np.abs(ang)-.55, np.abs(q[:, 2])-.004])                 # the graduated arc
        arms = np.minimum.reduce([np.maximum(Capsule(V(0, -.06, 0), V(np.sin(s_*.5)*.09, -.06+np.cos(s_*.5)*.09, 0), .0035, .0035)(q), -1.) for s_ in (-1, 0, 1)])
        bell = np.maximum(length(q-V(0, -.06, .010))-.022, -(q[:, 2]-.004))                                    # the stethoscope's chest-piece at the pivot
        return np.minimum.reduce([arc, arms, bell])
    tube = _poly([ic+iR@V(0, -.06, .02), ic+iR@V(.05, -.12, .05), ic+iR@V(.07, -.02, .07), ic+iR@V(.03, .06, .05)], 30)
    gear = [strap, Fn(instrument, ic-.13, ic+.13), Fn(lambda p: _seg_dist(p, tube)[0]-.0040, tube.min(0)-.02, tube.max(0)+.02)]
    hc = project(pko, np.array([[-.19, Y['waist']-.07, .0]]), .028)[0]
    gear.append(k.cyl(hc-V(0, .15, 0), hc+V(0, .15, 0), .028, .026))
    parts.append(Part('gear', Union(gear, k=.003), np.minimum(SP.min(0), hc)-.18, np.maximum(SP.max(0), ic)+.18, .0015, 650, LEATHER, keep=lambda p: f(p) > -.002))
    # ================================================================== mittens on cords from the cuffs
    mit = []
    for s, sd in ((1, 'L'), (-1, 'R')):
        w = k.bone('hand_'+sd); e = k.bone('forearm_'+sd); a = nrm(w-e); c0 = w-a*.06+V(0, -.03, -.05)
        mc = c0+V(s*.02, -.14, -.03)
        mit += [Capsule(c0, mc+V(0, .040, 0), .0018, .0018), Ellipsoid(mc, (.026, .046, .017)), Ellipsoid(mc+V(s*.024, .014, 0), (.010, .019, .013))]
    def mit_w(v): return {'forearmTw_L': (v[:, 0] > 0)*1., 'forearmTw_R': (v[:, 0] <= 0)*1.}          # they hang from the cuffs
    parts.append(Part('mittens', Union(mit, k=.006), V(-.85, Y['crotch']-.4, -.25), V(.85, Y['chest'], .25), .0014, 700, CLOTH, keep=lambda p: f(p) > -.002, weights=mit_w))
    # ================================================================== the braid: one two-strand rope braid from the nape down the back, 70 cm
    nape = k.from_head_mm(V(0., -70., -80.)); yb = max(nape[1]-.70, Y['waist']+.05)            # down the back to the waist
    bpts = []
    for y_ in np.linspace(nape[1], yb, 16):
        zz = min(k.back_z(0., max(y_, Y['waist'])), hood_c[2]-.050 if y_ > hood_c[1]-.09 else 9.) if y_ < nape[1]-.03 else nape[2]
        bpts.append((0., y_, zz-.022))
    BP = _poly(bpts, 80); tt = np.linspace(0, 1, len(BP)); tang = nrm(np.gradient(BP, axis=0)); side = nrm(np.cross(tang, V(0, 0, 1)))
    strands = []; wid = .010-.003*tt
    for i in range(2):
        ph = tt*14*2*np.pi+i*np.pi; c_ = BP+side*(np.sin(ph)*wid)[:, None]+np.cross(side, tang)*(np.cos(ph)*wid)[:, None]; rs = .0135-.0045*tt
        for j in range(len(c_)-1): strands.append(Capsule(c_[j], c_[j+1], rs[j], rs[j+1]))
    strands.append(Capsule(BP[-1], BP[-1]+V(0, -.06, -.01), .010, .004))
    def braid_w(v):
        a = ss(nape[1], nape[1]-.10, v[:, 1]); b = ss(nape[1]-.10, Y['shoulder']-.15, v[:, 1]); c = ss(Y['shoulder']-.15, Y['waist'], v[:, 1])
        return {'head': 1-a, 'neck': a*(1-b), 'spine3': b*(1-c), 'spine2': c*.6, 'spine1': c*.4}
    parts.append(Part('braid', Union(strands, k=.003), BP.min(0)-.09, BP.max(0)+.06, .0016, 900, HAIRVOL, weights=braid_w))
    info = dict(k=k, BP=BP, SP=SP, ic=ic, iR=iR, grip=grip, up=up, hx=hx, head=head, ywaist=Y['waist'], yhem=yhem, xarm=xarm)
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1 = noise(mm, 2.2, 1)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1 = g1[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'parka':
                c, h, r = paint_material(FABRIC, C_['parka'], p, Nm, seed=3); arm = np.abs(x) > info['xarm']+.02
                along = np.where(arm, np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])*.30, y); seam = np.abs(np.sin(along*2*np.pi/.150)) < .08
                rip = (np.abs(np.sin(x*2*np.pi/.006)) < .08) | (np.abs(np.sin(y*2*np.pi/.006)) < .08)
                c = c*(1-.30*seam[:, None])*(1-.04*rip[:, None]); C[m] = c; H[m] = h; R[m] = .55
            elif nm == 'ruff':
                c, h, r = paint_material(HAIRVOL, C_['ruff'], p, Nm, wear=nrm(np.c_[x, np.full(len(p), .5), z])); C[m] = c; H[m] = h; R[m] = r
            elif nm == 'jumper':
                c, h, r = paint_material(CLOTH, C_['jumper'], p, Nm, seed=4); yy_ = (k.y['neck']-y)
                yoke = (yy_ < .14) & (np.sin(x*2*np.pi/.024)*np.sin(yy_*2*np.pi/.024) > .25) | (np.abs(yy_-.15) < .006)
                C[m] = np.where(yoke[:, None], C_['yoke'], c); H[m] = h; R[m] = .9
            elif nm == 'trousers':
                C[m], H[m], R[m] = paint_material(CLOTH, C_['char'], p, Nm, seed=6)
            elif nm == 'boots':
                steel = (y < .022) | (z > float(k.J['toe'][2])+.004); c = np.where(steel[:, None], C_['steel'], C_['char']*(1+.1*k1[:, None]))
                C[m] = c; H[m] = 0; R[m] = np.where(steel, .3, .7)
            elif nm in ('pauldron_L', 'pauldron_R', 'ice'):
                frac = np.clip(noise(q*V(1, 1, 1), 9., 41)*1.5-.8, 0, 1)*.6; bub = noise(q, 1.5, 42) > .7
                c = lin('#7fc8e8')*(.75+.30*np.clip(Nm[:, 1], 0, 1)[:, None]); c = c*(1-frac[:, None])+V(.95, .97, 1.)*frac[:, None]; c = np.where(bub[:, None], c*1.1, c)
                C[m] = c; H[m] = 0; R[m] = .06+.2*frac
            elif nm == 'prop_axe':
                t = (p-info['head'])@info['hx']; grip = (t > .37) & (t < .53); C[m] = np.where(grip[:, None], C_['blue'], C_['steel']*(.85+.2*k1[:, None])); R[m] = np.where(grip, .7, .28); H[m] = 0
            elif nm == 'gear':
                ql = (p-info['ic'])@info['iR']; inst = length(ql) < .12; c = np.where(inst[:, None], C_['brass']*(.85+.25*k1[:, None]), C_['strap'])
                C[m] = c; H[m] = 0; R[m] = np.where(inst, .25, .7)
            elif nm == 'mittens':
                kn = np.sin(y*2*np.pi/.008); C[m] = C_['mitten']*(.9+.06*kn[:, None]); H[m] = .05e-3*kn; R[m] = .95
            elif nm == 'braid':
                d, t = _seg_dist(p, info['BP']); i = np.clip((t*(len(info['BP'])-1)).astype(int), 0, len(info['BP'])-2); sd = nrm(info['BP'][i+1]-info['BP'][i])
                c, h, r = paint_material(HAIRVOL, C_['hair'], p, Nm, wear=sd); C[m] = c; H[m] = h; R[m] = r
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
