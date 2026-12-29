"""Drydock (slot 10, the hellfire rider): Hanne Solberg's signature costume "Gantry".

Faded oxide-red bib overalls of heavy cotton duck (wide legs, knee patches, a bib pocket with her work gloves tucked in,
straps crossed at the back) over a grey waffle thermal with the sleeves pushed up; steel-toe boots; a leather shoulder
yoke strapping a riveted steel lattice crane mast to her back from the hips to above her head; a triangular lattice
luffing jib angled up and forward over her right shoulder, a sheave wheel and green lamps at its tip; her yellow hard
hat, covered in her girls' stickers, hanging on a hook on the mast; and the forged cargo hook (chipped yellow-and-black
paint) on a stub of chain in her right fist. The full chain from the sheave to the hook is the game's pendulum chain.

Palette (docs/art/fighters/drydock.md): overalls #8f3a26, thermal #6e6a66, steel #6f7377, chain #55595c, hook and
stripes #e8c21a, yoke #4a3324, boots #2e2622; the green #2ecc40 is the fire (effects) and the jib-tip lamps.
Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, CLOTH, LEATHER, METAL, RUBBER, GLOW, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, smin, Fn, Union, Capsule, RBox, Ellipsoid, Sphere
from facepaint import noise, fbm

PAL = dict(over='#7e3322', thermal='#6e6a66', steel='#6f7377', chain='#55595c', yellow='#e8c21a', black='#1a1a1a', yoke='#4a3324', boot='#2e2622',
           glove='#6e5634', green='#2ecc40', brass='#a88a4a')
STICK = ['#e84a8a', '#3aa0e8', '#f2f2f2', '#6ad04a', '#f28a2a', '#9a5ae0']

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

def lattice(base, axis, u, w, length_, chords, bays, r_ch, r_lace, taper=0.):
    """A riveted lattice: chords at offsets (in the u, w plane, shrinking by taper toward the far end), joined every bay by
    struts round the section and one diagonal per face. Returns a list of capsules."""
    out = []; n = len(chords)
    def at(i, s): c = chords[i]*(1-taper*s); return base+axis*(s*length_)+u*c[0]+w*c[1]
    for i in range(n): out.append(Capsule(at(i, 0.), at(i, 1.), r_ch, r_ch*(1-.4*taper)))
    for b in range(bays):
        s0, s1 = b/bays, (b+1)/bays
        for i in range(n):
            j = (i+1) % n; out.append(Capsule(at(i, s1), at(j, s1), r_lace, r_lace))
            out.append(Capsule(at(i, s0), at(j, s1), r_lace, r_lace) if b % 2 == 0 else Capsule(at(j, s0), at(i, s1), r_lace, r_lace))
    return out

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82
    parts = []; regions = {}
    fz = lambda x, y: k.front_z(x, y); bz = lambda x, y: k.back_z(x, y)
    xarm = abs(k.bone('upperarm_L')[0])-.01
    # ================================================================== grey waffle thermal, sleeves pushed up below the elbow
    th_reg = (lambda a, b: (lambda p: np.minimum(a(p), b(p))))(k.torso(bottom=Y['waist']-.07, neck_mm=-162., armhole=1.0), k.sleeves(0., 1.26))
    def th_t(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > xarm
        bunch = .0060*ss(1.04, 1.12, t)*(1+.5*np.sin(t*60+3*noise(p*1000., 25., 5)))
        delt = gs((t-.10)/.22, 1)*arm
        return .0045+.0030*delt+arm*bunch
    th_out = lambda p: f(p)-th_t(p)
    parts.append(k.part('thermal', k.layer(th_reg, th_t), (-.85, Y['waist']-.10, -.28), (.85, Y['neck']+.10, .28), .0021, 1400, CLOTH, keep_out=False))
    regions['thermal'] = th_reg
    # ================================================================== bib overalls: wide legs, the bib, the back panel, straps crossed behind
    ybib = Y['chest']+.070; yback = Y['waist']+.10; yhem = Y['ankle']+.070
    ov_base = lambda p: f(p)-.0030*ss(Y['waist']-.09, Y['waist']-.05, p[:, 1])
    def bib_reg(p):
        y = p[:, 1]; bw = .150-.020*ss(Y['waist'], ybib, y)
        return np.maximum.reduce([np.abs(p[:, 0])-bw, y-ybib, (Y['waist']-.03)-y, .02-p[:, 2]])
    back_reg = lambda p: np.maximum.reduce([p[:, 1]-(yback-.06*ss(.0, .14, np.abs(p[:, 0]))), (Y['waist']-.03)-p[:, 1], p[:, 2]+.02])
    leg_reg = k.legs(top=Y['waist']+.005, bottom=yhem)
    ov_reg = lambda p: np.minimum.reduce([bib_reg(p), back_reg(p), leg_reg(p)])
    zpk = float(k.bone('calf_L')[2])
    def ov_t(p):
        """Heavy duck: wide straight legs (more on the outside, front and back than between the legs), sewn-on knee patches
        and a bib pocket as raised, double-stitched panels, a few long soft folds, no rings."""
        ax, t = leg_axis(k, p); q = p-ax; side = np.sign(p[:, 0]+1e-9); leg = p[:, 1] < Y['crotch']+.05
        inner = ss(.0, -.045, q[:, 0]*side)                                       # toward the other leg
        wide = (.010*ss(.2, .9, t)+.026*ss(.85, 1.70, t))*(1-.70*inner)
        ang = np.arctan2(q[:, 0]*side, q[:, 2]); fold = .0026*np.sin(ang*3+t*2.2+2.5*noise(p*1000., 90., 9))*ss(.3, 1.1, t)
        brk = .0030*ss(1.70, 1.90, t)*(.5+.5*np.sin(ang*5+noise(p*1000., 40., 3)*3))      # where the hem breaks over the boot
        ptc = ss(.006, -.002, np.abs(t-1.02)-.16)*ss(-.01, .03, q[:, 2])*ss(.058, .044, np.abs(q[:, 0]))   # knee patches, front of the knee
        pk_ = ss(.004, -.002, np.maximum(np.abs(p[:, 0])-.080, np.abs(p[:, 1]-(Y['chest']-.035))-.060))*(p[:, 2] > .02)
        hp = ss(.004, -.002, np.maximum(np.abs(p[:, 1]-(Y['hip']-.10))-.075, np.abs(q[:, 2]+.005)-.055))*ss(.01, .04, q[:, 0]*side)*leg   # thigh tool pockets
        return .0078+leg*(wide+fold+brk)+.0030*ptc*leg+.0028*pk_+.0026*hp
    def leg_tube(p):                                            # wide straight duck legs: a tube round each leg's axis from mid-thigh down, cuffed at the hem
        ax, t = leg_axis(k, p); q = p-ax; d = np.hypot(q[:, 0], q[:, 2])
        ang = np.arctan2(q[:, 0]*np.sign(p[:, 0]+1e-9), q[:, 2])
        Rw = .094+.006*np.sin(ang*3+t*1.7+2.*noise(p*1000., 110., 13))+.0075*gs((p[:, 1]-(yhem+.028))/.014, 1)
        return np.where((t > .25) & (p[:, 1] < Y['crotch']), d-Rw*ss(.25, .75, t)-(1-ss(.25, .75, t))*.0, 1.)
    ov_out = lambda p: smin(ov_base(p)-ov_t(p), leg_tube(p), .030)
    ov_solid = lambda p: np.maximum(ov_out(p), ov_reg(p))
    # straps: from the bib's top corners over the shoulders, crossing to the back panel
    straps = []; SPs = []
    for s in (1, -1):
        pts = [(s*.115, ybib-.02, fz(s*.115, ybib-.02)), (s*.13, Y['shoulder']-.02, fz(s*.13, Y['shoulder']-.02)*.7), (s*.12, Y['shoulder']+.035, .0),
               (s*.10, Y['shoulder']-.04, bz(s*.10, Y['shoulder']-.04)), (-s*.02, Y['chest']-.07, bz(-s*.02, Y['chest']-.07)), (-s*.10, yback-.02, bz(-s*.10, yback-.02))]
        SP = k.path(pts, 80, .002, field=th_out); SPs.append(SP)
        straps.append(Fn((lambda P_: lambda p: smax(np.abs(th_out(p)-.0042)-.0036, _seg_dist(p, P_)[0]-.021, .002))(SP), SP.min(0)-.04, SP.max(0)+.04))
        bk = project(ov_solid, np.array([[s*.115, ybib-.035, k.front_z(s*.115, ybib-.035)+.03]]), .003)[0]; straps.append(k.plate(bk, (.026, .022, .0055), k.frame(grad(ov_solid, bk)), .004)); straps.append(k.cyl(bk-grad(ov_solid, bk)*.002, bk+grad(ov_solid, bk)*.010, .0085, .0085))
    # bib pocket and the knee patches, sewn on
    pc = project(ov_solid, np.array([[0., Y['chest']-.030, k.front_z(0., Y['chest']-.030)+.03]]), .0)[0]; pR = k.frame(grad(ov_solid, pc))
    overalls = Union([Fn(lambda p: np.maximum(ov_out(p), ov_reg(p)))]+straps, k=.0020)
    parts.append(k.part('overalls', overalls, (-.40, yhem-.04, -.32), (.40, Y['shoulder']+.08, .32), .0022, 3700, FABRIC, keep_out=False))
    regions['overalls'] = lambda p: np.minimum(leg_reg(p), np.maximum(bib_reg(p), -p[:, 1]+Y['waist']))
    # work gloves tucked in the bib pocket, cuffs down, fingers over the edge
    gc = pc+pR[:, 1]*.060+pR[:, 2]*.010
    gloves = [Ellipsoid(gc+pR[:, 0]*.010, (.040, .030, .012), pR)]+[Capsule(gc+pR@V(-.03+i*.018, .010, .006), gc+pR@V(-.035+i*.020, .070-.008*abs(i-1.5), .010+.004*i), .0085, .0075) for i in range(4)]
    parts.append(Part('gloves', Union(gloves, k=.006), gc-.12, gc+.12, .0012, 260, LEATHER, rigid='spine3'))
    # ================================================================== the leather yoke: over the shoulders, round the ribs, a saddle on the back for the mast
    ymast0 = Y['hip']-.020; ymast1 = max(ymast0+1.00, k.H+.10)
    zback = min(bz(0., y_) for y_ in np.linspace(ymast0, Y['shoulder'], 9)); zm = zback-.020-.055
    yoke = []; YPs = []
    for s in (1, -1):
        pts = [(s*.035, Y['shoulder']-.08, zback-.01), (s*.060, Y['shoulder']+.035, bz(s*.06, Y['shoulder']+.035)), (s*.068, Y['shoulder']+.060, -.005),
               (s*.075, Y['shoulder']+.010, fz(s*.075, Y['shoulder']+.010)), (s*.085, Y['chest']-.02, fz(s*.085, Y['chest']-.02)), (s*.17, Y['chest']-.075, fz(s*.17, Y['chest']-.075)*.8),
               (s*.21, Y['chest']-.085, .0), (s*.13, Y['chest']-.085, bz(s*.13, Y['chest']-.085)), (s*.04, Y['chest']-.085, zback-.005)]
        YPs.append(k.path(pts, 90, .004, field=lambda p: np.minimum(th_out(p), ov_solid(p))))
    ywb = Y['waist']-.015; YPs.append(k.path([(x_, ywb, bz(x_, ywb)) for x_ in np.linspace(-.16, .16, 9)], 40, .004, field=ov_solid))
    for P_ in YPs: yoke.append(Fn((lambda P_: lambda p: smax(np.abs(np.minimum(th_out(p), ov_solid(p))-.0135)-.0048, _seg_dist(p, P_)[0]-.026, .003))(P_), P_.min(0)-.04, P_.max(0)+.04))
    yoke.append(RBox(V(0, Y['chest']-.02, zback-.012), (.080, .140, .012), .010))                     # the saddle plate the mast bolts to
    yoke.append(RBox(V(0, ywb, zback-.018), (.070, .040, .014), .008))
    for P_ in YPs[:2]:
        yoke.append(Sphere(P_[len(P_)//2], .010))                                                  # a buckle on each front strap
    parts.append(Part('yoke', Union(yoke, k=.004), V(-.30, ywb-.08, zback-.10), V(.30, Y['shoulder']+.10, .28), .0018, 1300, LEATHER, keep=lambda p: f(p) > -.002))
    # ================================================================== the lattice mast on her back, the jib over her right shoulder, the sheave, the lamps
    mb = V(0., ymast0, zm); L_m = ymast1-ymast0
    mast = lattice(mb, V(0, 1, 0), V(1, 0, 0), V(0, 0, 1), L_m, [V(.052, .042), V(-.052, .042), V(-.052, -.042), V(.052, -.042)], 10, .0105, .0055)
    mast += [RBox(V(0, ymast1+.006, zm), (.068, .010, .058), .004), RBox(V(0, ymast0-.006, zm), (.068, .010, .058), .004)]   # end plates
    hk = V(.068, Y['shoulder']+.200, zm-.020); mast.append(Capsule(hk-V(.012, 0, 0), hk+V(.052, .010, 0), .0055, .0050))      # the hat hook, high on her left
    parts.append(Part('mast', Union(mast, k=.003), mb-V(.15, .06, .12), V(.15, ymast1+.06, zm+.12), .0013, 1900, METAL, rigid='spine2'))
    d = nrm(V(-.38, .45, .80)); sx = nrm(np.cross(d, V(0, 1, 0))); ux = np.cross(sx, d)
    root = V(0., ymast1-.045, zm+.030); L_j = 1.00
    jib = lattice(root, d, sx, ux, L_j, [V(.050, -.030), V(-.050, -.030), V(0., .050)], 9, .0090, .0048, taper=.45)
    tip = root+d*L_j; jib += [Capsule(root+sx*.06, root-sx*.06, .016, .016)]                                            # the pivot pin
    cheeks = [k.plate(tip+sx*s*.028+d*.010, (.012, .055, .050), np.stack([sx, d, ux], 1)*V(1, 1, 1), .006) for s in (1, -1)]
    sheave = k.cyl(tip-sx*.020+d*.030-ux*.010, tip+sx*.020+d*.030-ux*.010, .058, .058)
    jib += cheeks+[sheave, k.cyl(tip-sx*.034+d*.030-ux*.010, tip+sx*.034+d*.030-ux*.010, .010, .010)]
    jb = np.array([root, tip]); parts.append(Part('jib', Union(jib, k=.003), jb.min(0)-.12, jb.max(0)+.12, .0013, 1300, METAL, rigid='spine2'))
    lamps = Union([Sphere(tip+sx*s*.040+ux*.040, .0125) for s in (1, -1)], k=0)
    parts.append(Part('lamps', lamps, tip-.10, tip+.10, .0007, 80, GLOW, rigid='spine2'))
    # ================================================================== her yellow hard hat, hung by the brim on the mast's hook, crown out
    hc = hk+V(.046, -.050, 0)                                 # crown out to her left, long axis upright, beside and behind her head
    dome = Fn(lambda p: smax(Ellipsoid(hc, (.115, .140, .118))(p), -(p[:, 0]-hc[0]), .004), hc-.16, hc+.16)
    brim = Fn(lambda p: smax(Ellipsoid(hc+V(.004, .0, .0), (.012, .165, .138))(p), np.abs(p[:, 0]-hc[0]-.004)-.004, .002), hc-.18, hc+.18)
    ridge = Capsule(hc+V(.100, -.08, 0), hc+V(.108, .07, 0), .010, .010)
    parts.append(Part('hardhat', Union([dome, brim, ridge], k=.006), hc-.18, hc+.18, .0016, 450, RUBBER, rigid='spine2'))
    # ================================================================== steel-toe boots
    yboot = Y['ankle']+.130; boot_reg = k.feet(top=yboot); fx = abs(k.bone('foot_L')[0]); zb, zt = float(J['ball'][2]), float(J['toe'][2])
    def boot_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p); toe = ss(zb-.03, zt-.01, z)*ss(.085, .04, y)
        shell = np.maximum(b-.0048-.0060*toe-.0020*ss(yboot-.014, yboot-.004, y), boot_reg(p))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .019), z])-.0080, y-.019, -y-.0004])
        q = np.c_[np.abs(p[:, 0]), y, z]; lace = np.full(len(p), 1.)
        for i in range(6):
            yl = Y['ankle']-.010+i*.022; lace = np.minimum(lace, np.maximum.reduce([np.abs(b-.0066)-.0016, np.abs(q[:, 1]-yl-.36*np.abs(q[:, 0]-fx))-.0018, np.abs(q[:, 0]-fx)-.021, -z+float(J['ankle'][2])]))
        return np.minimum.reduce([shell, sole, lace])
    parts.append(k.part('boots', Fn(boot_f), (-.27, -.02, -.15), (.27, yboot+.03, .34), .0015, 950, LEATHER, keep_out=False))
    regions['boots'] = boot_reg
    # ================================================================== a claw hammer in the loop on her right thigh, a tape on her left
    def half_w(yy, z=0., sd=1.):
        xs = np.linspace(.0, .40, 200)*sd; v = f(np.c_[xs, np.full(200, yy), np.full(200, z)]); out = np.where(v > 0)[0]
        out = out[out > 5]; return float(abs(xs[out[0]])) if len(out) else .18
    def thigh_x(yy, sd):                                       # the outer side of the thigh, not the hand hanging beside it
        a = k.bone('thigh_'+('L' if sd > 0 else 'R')); xs = a[0]+np.linspace(0, .25, 250)*sd; v = f(np.c_[xs, np.full(250, yy), np.full(250, float(a[2]))])
        out = np.where(v > 0)[0]; return float(abs(xs[out[0]])) if len(out) else .17
    yh = Y['hip']-.06; xo = -thigh_x(yh, -1)-.012
    hm_top = V(xo-.004, yh+.035, .005); hm_bot = hm_top+V(.010, -.30, -.006)
    hammer = [k.cyl(hm_top, hm_bot, .0125, .0145), k.cyl(hm_top+V(0, .004, -.055), hm_top+V(0, .004, .050), .0135, .0115),
              Capsule(hm_top+V(0, .004, -.055), hm_top+V(-.004, -.012, -.085), .0085, .0045), Capsule(hm_top+V(.003, .004, -.055), hm_top+V(.006, -.012, -.086), .0085, .0045),
              k.cyl(hm_top+V(0, .004, .050), hm_top+V(0, .004, .062), .0150, .0150)]
    loop = k.ring(hm_top+V(.004, -.050, .0), V(.03, 1, .0), .019, .0042)
    hb = np.array([hm_top, hm_bot]); parts.append(Part('hammer', Union(hammer+[loop], k=.002), hb.min(0)-.11, hb.max(0)+.11, .0011, 520, METAL, rigid='thigh_R'))
    xt = thigh_x(yh+.02, 1)+.010; tc_ = V(xt+.012, yh+.02, .0)
    tape = [k.cyl(tc_-V(.014, 0, 0), tc_+V(.014, 0, 0), .036, .036), k.plate(tc_+V(-.019, .0, .0), (.004, .030, .010), None, .002)]
    parts.append(Part('tape', Union(tape, k=.003), tc_-.07, tc_+.07, .0011, 260, RUBBER, rigid='thigh_L'))
    # ================================================================== the cargo hook on a stub of chain in her right fist
    fing, back, thumb = hand_frame_R(B); fing = nrm(fing); back = nrm(back-fing*(back@fing)); up = nrm(np.cross(fing, back)); up = up if up@thumb > 0 else -up
    grip = k.bone('hand_R')+fing*.050*sc-back*.022*sc; hx = nrm(fing-up*(fing@up)); vv = nrm(np.cross(hx, up))
    links = []
    for i in range(-3, 6):                                     # oval links through the fist, alternating planes, the last one through the hook's eye
        c = grip+up*(i*.038); ax_ = hx if i % 2 == 0 else vv
        links.append(Fn((lambda c, ax_: lambda p: (lambda q: np.hypot(np.hypot(q[:, 0], np.maximum(np.abs(q[:, 1])-.012, 0))-.014, q[:, 2])-.0058)((p-c)@np.stack([np.cross(up, ax_), up, ax_], 1)))(c, ax_), c-.05, c+.05))
    eye = grip-up*(3*.038+.040); hb = eye-up*.035                # the hook's eye, shank and bowl
    hook = [k.ring(eye, hx, .022, .0090), Capsule(eye-up*.020, hb-up*.120, .021, .024)]
    bc = hb-up*.120-hx*.085                                      # centre of the bowl
    def bowl(p):                                             # the J: lower half of a ring from the shank round to the point, rising a little on the far side
        q = p-bc; a = q@hx; b = q@up; c = q@vv; r = np.hypot(a, b)
        tube = np.hypot(r-.085, c)-(.027-.009*ss(.02, -.08, a))
        return np.maximum(tube, np.where(a < -.02, b-.03, b))
    hook.append(Fn(bowl, bc-.13, bc+.13))
    tipp = bc-hx*.085+up*.020; hook.append(Capsule(tipp, tipp+up*.030+hx*.012, .015, .006))
    hl = np.array([eye, hb, bc+hx*.12, bc-hx*.12, bc-up*.12]); parts.append(Part('prop_hook', Union(hook, k=.004), hl.min(0)-.06, hl.max(0)+.06, .0014, 650, METAL, rigid='hand_R'))
    cl = np.array([grip-up*.16, grip+up*.24]); parts.append(Part('prop_chain', Union(links, k=0), cl.min(0)-.06, cl.max(0)+.06, .0009, 700, METAL, rigid='hand_R'))
    info = dict(hm_top=hm_top, tc_=tc_, k=k, SPs=SPs, YPs=YPs, pc=pc, pR=pR, zm=zm, ymast0=ymast0, ymast1=ymast1, root=root, d=d, tip=tip, hc=hc, eye=eye, up=up, hx=hx, bc=bc, yhem=yhem, yboot=yboot,
                ybib=ybib)
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; k = info['k']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .5, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1, k2, k3 = g1[m], g2[m], g3[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'thermal':
                waf = np.sin(x*2*np.pi/.006)*np.sin(y*2*np.pi/.006); c, h, r = paint_material(CLOTH, C_['thermal'], p, Nm, seed=3)
                C[m] = c*(1+.06*waf[:, None]); H[m] = h+.05e-3*waf; R[m] = .9
            elif nm == 'overalls':
                c, h, r = paint_material(FABRIC, C_['over'], p, Nm, seed=5)
                fade = np.clip(fbm(q, 9., 2)*.7+.25+.35*ss(.2, .9, Nm[:, 1]), 0, 1)                      # sun-faded on top of every fold
                c = c*(1-.30*fade[:, None])+lin('#b0705a')*.30*fade[:, None]
                grease = np.clip(fbm(q, 5., 3)*1.6-.75, 0, 1)+.45*ss(info['yhem']+.22, info['yhem'], y)
                ax, t = leg_axis(k, p); ql = p-ax; side = np.sign(x+1e-9); leg = y < k.y['crotch']+.05
                knee = (np.abs(t-1.02)-.16 < 0)&(np.abs(ql[:, 0]) < .050)&(ql[:, 2] > .0)&leg; kd = np.minimum(np.abs(np.abs(t-1.02)-.16)*.35, np.abs(np.abs(ql[:, 0])-.050))
                c = np.where(knee[:, None], c*V(.80, .78, .80), c); grease = grease+.5*knee*np.clip(fbm(q, 14., 6)+.3, 0, 1)
                c = c*(1-.55*np.clip(grease, 0, 1)[:, None]*V(1, 1.05, 1.1))
                st = np.min([_seg_dist(p, P_)[0] for P_ in info['SPs']], 0); seam = (np.abs(st-.017) < .0010)
                pkd = np.abs(np.maximum(np.abs(x)-.080, np.abs(y-(k.y['chest']-.035))-.060)); pk = (pkd < .0011) | (np.abs(pkd-.004) < .0008)
                hpd = np.abs(np.maximum(np.abs(y-(k.y['hip']-.10))-.075, np.abs(ql[:, 2]+.005)-.055))*(ql[:, 0]*side > .02)*leg + (1-(ql[:, 0]*side > .02)*leg)
                ks = (kd < .0011)&(np.abs(t-1.02) < .18)&(np.abs(ql[:, 0]) < .055)&(ql[:, 2] > 0)&leg
                inseam = (np.abs(np.abs(ql[:, 0])-.0)+0 < 0)                                                    # placeholder: none
                outseam = leg & (np.abs(np.arctan2(ql[:, 0]*side, ql[:, 2])-np.pi/2) < .025)
                st_all = seam | pk | (hpd < .0011) | ks | outseam
                dash = np.sin((x+y+z)*1400) > -.2
                c = c*(1-.40*(st_all & dash)[:, None])*(1+.10*(st_all & ~dash)[:, None])
                rivet = np.zeros(len(p), bool)
                for P_ in info['SPs']:
                    rivet |= length(p-P_[2]) < .0055
                c = np.where(rivet[:, None], lin('#8a7a5a'), c)
                C[m] = c; H[m] = h-.06e-3*st_all+.08e-3*rivet; R[m] = np.where(rivet, .35, .88)
            elif nm == 'gloves':
                C[m], H[m], R[m] = paint_material(LEATHER, C_['glove'], p, Nm, wear=.8, seed=8)
            elif nm == 'yoke':
                c, h, r = paint_material(LEATHER, C_['yoke'], p, Nm, wear=.7, seed=9)
                st = np.min([_seg_dist(p, P_)[0] for P_ in info['YPs']], 0); stitch = (np.abs(st-.021) < .0010)*(np.sin((x+y+z)*900) > 0)
                C[m] = c*(1-.4*stitch[:, None]); H[m] = h-.03e-3*stitch; R[m] = r
            elif nm in ('mast', 'jib'):
                c, h, r = paint_material(METAL, C_['steel'], p, Nm, wear=.5, seed=10); rust = np.clip(fbm(q, 4., 3)*1.5-.55, 0, 1)
                c = c*(1-rust[:, None])+lin('#6a3a22')*rust[:, None]
                if nm == 'mast':
                    t = (y-info['ymast0'])/(info['ymast1']-info['ymast0']); band = (t < .10) | (t > .90)
                    stripe = band & (np.sin((y+x+z)*2*np.pi/.08) > 0); c = np.where(band[:, None], np.where(stripe[:, None], C_['yellow'], C_['black']), c)
                else:
                    t = (p-info['root'])@info['d']; band = t > .86; stripe = band & (np.sin((t+x)*2*np.pi/.07) > 0)
                    c = np.where(band[:, None], np.where(stripe[:, None], C_['yellow'], C_['black']), c)
                chip = band & (noise(q, 3., 12) > .45); c = np.where(chip[:, None], C_['steel']*.8, c)
                C[m] = c; H[m] = h; R[m] = np.where(band & ~chip, .5, r+.2*rust)
            elif nm == 'lamps':
                C[m] = C_['green']; H[m] = 0; R[m] = .2
            elif nm == 'hardhat':
                c = C_['yellow']*(.85+.2*np.clip(Nm[:, 0], 0, 1)[:, None]); ql = p-info['hc']
                for i, col in enumerate(STICK):                     # stickers from her girls: rounded squares and blobs over the crown
                    cc = V(.10, -.07+.055*(i % 3), -.035+.07*(i//3)); dd = np.max(np.abs((ql-cc)[:, 1:])-.016+.004*(i % 2), 1)
                    c = np.where((dd < 0)[:, None] & (ql[:, 0] > .05)[:, None], lin(col), c)
                scuff = np.clip(fbm(q, 3., 2)*1.3-.5, 0, 1); C[m] = c*(1-.3*scuff[:, None]); H[m] = 0; R[m] = .35+.3*scuff
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, C_['boot'], p, Nm, wear=.8, seed=13); sole = ss(.021, .017, y)
                toe = ss(float(k.J['ball'][2])-.02, float(k.J['toe'][2]), z)*ss(.08, .04, y); scuff = toe*np.clip(fbm(q, 4., 2)*1.4-.3, 0, 1)
                c = c*(1-scuff[:, None])+C_['steel']*scuff[:, None]; c = c*(1-sole[:, None])+lin('#141210')*sole[:, None]
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'prop_hook':
                c = np.where((np.sin(((p-info['eye'])@info['up'])*2*np.pi/.10+((p-info['eye'])@info['hx'])*20) > 0)[:, None], C_['yellow'], C_['black'])
                chip = np.clip(noise(q, 4., 14)*1.4-.2, 0, 1); c = c*(1-chip[:, None])+C_['chain']*.8*chip[:, None]
                C[m] = c; H[m] = -.05e-3*chip; R[m] = .45-.15*chip
            elif nm == 'hammer':
                hd_ = y > info['hm_top'][1]-.012; c, h, r = paint_material(METAL, lin('#3c3e40'), p, Nm, wear=.6, seed=21)
                wood = paint_material(FABRIC, lin('#8a5a32'), p, Nm, seed=22)[0]*(1+.15*np.sin(y*900+k1*4))[:, None]
                lp = length(p-(info['hm_top']+V(.004, -.050, 0))) < .026
                c = np.where(hd_[:, None], c, wood); c = np.where(lp[:, None], C_['yoke'], c)
                C[m] = c; H[m] = h; R[m] = np.where(hd_, r, .6)
            elif nm == 'tape':
                c = np.where((np.abs(x-info['tc_'][0]) < .012)[:, None], C_['yellow'], C_['black']*1.6); C[m] = c*(1-.25*np.clip(fbm(q, 6., 4), 0, 1))[:, None]; H[m] = 0; R[m] = .45
            elif nm == 'prop_chain':
                c, h, r = paint_material(METAL, C_['chain'], p, Nm, wear=.6, seed=15); C[m] = c; H[m] = h; R[m] = r
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
