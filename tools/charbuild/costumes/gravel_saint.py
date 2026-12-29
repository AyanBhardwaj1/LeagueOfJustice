"""Gravel Saint, costume A "Foreman": collarless linen shirt rolled to the biceps and torn over the right shoulder, waxed
leather waistcoat closed with brass pins, wide leather trousers with stitched knee patches, a wide belt with a square brass
buckle, a short split quarryman's apron, steel-toe boots like small boats, a brass whistle on a cord; slate: six sheets
fanning up and back off the right shoulder, shingled plates over the right shoulder, the right side of the neck, both
forearms (thicker on the right) and the backs of the hands.
Body metres, +x = the fighter's LEFT (his right shoulder is x < 0). See ../COSTUMES.md."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, STONE, ROPE, _seg_dist, _poly
from sdf import V, nrm, length, ss, gs, smin, Fn, Union, Capsule, RBox, frame_from
from limbs import Limb, Torso
from facepaint import noise, fbm


def _cells(p, size):
    """Distance to the nearest of a jittered grid of seeds (a cheap Voronoi): (cell id hash, distance to the edge)."""
    q = p/size; i = np.floor(q); best = np.full(len(p), 9.); second = np.full(len(p), 9.); cid = np.zeros(len(p))
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            for dz in (-1, 0, 1):
                c = i+np.array([dx, dy, dz]); h = np.sin(c@np.array([12.9898, 78.233, 37.719]))*43758.5453; j = np.stack([h % 1, (h*1.7) % 1, (h*2.3) % 1], 1)
                d = length(q-(c+.15+.7*j)); m = d < best; second = np.where(m, best, np.minimum(second, d)); cid = np.where(m, h % 1, cid); best = np.minimum(best, d)
    return cid, (second-best)*size*.5


def _ray_radius(f, c, dirs, rmax=.30, n=90):
    """Distance from c along each unit dir to where the body field first turns positive (the body's surface)."""
    r = np.linspace(.004, rmax, n); P = c[None, None]+dirs[:, None]*r[None, :, None]
    inside = f(P.reshape(-1, 3)).reshape(len(dirs), n) < 0
    first_out = np.argmax(~inside, 1); first_out[inside.all(1)] = n-1
    return r[first_out]


def arm_weights(k, S, B, v, reach=.17):
    """rig.weights, but anything round an arm goes by where it sits along the arm (rig.weights can put off-skin points
    on the spine, and a vertex left on the spine stays at the bind pose when the arm drops: a long blade)."""
    W, _ = rig.weights(S, B, v); W = W.copy()
    for sx, sd in ((1, 'L'), (-1, 'R')):
        t, d = k.arm_t(v, sx); sh = abs(k.bone('upperarm_'+sd)[0])
        on = (v[:, 0]*sx > sh*.80) & (d < reach) & (t > -.1)
        if not on.any(): continue
        tt = t[on]; A = np.zeros((on.sum(), W.shape[1]))
        b_elb = ss(.88, 1.12, tt); b_wr = ss(1.95, 2.05, tt); b_sh = ss(.25, -.05, tt)
        A[:, S['upperarm_'+sd]] += (1-b_elb)*(1-b_sh)*(1-.45*ss(.3, .9, tt)); A[:, S['upperarmTw_'+sd]] += (1-b_elb)*(1-b_sh)*.45*ss(.3, .9, tt)
        A[:, S['forearm_'+sd]] += b_elb*(1-b_wr)*(1-.6*ss(1.2, 1.9, tt)); A[:, S['forearmTw_'+sd]] += b_elb*(1-b_wr)*.6*ss(1.2, 1.9, tt)
        A[:, S['hand_'+sd]] += b_wr
        orig = W[on]; A = A+orig*b_sh[:, None]                    # at the shoulder: keep the rig's own blend (clavicle, chest)
        W[on] = A/np.maximum(A.sum(1, keepdims=True), 1e-9)
    return W


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; J = k.J; s = k.H/1.82; rng = np.random.default_rng(31)
    shR = k.bone('upperarm_R')
    # ---------------------------------------------------------------- the shirt's torn hole over the right shoulder
    tear_c = shR+V(.030, .040, .004)*s
    def tear(p):                                                      # inside (< 0) where the shirt is gone
        q = p-tear_c; e = length(q*V(1/.100, 1/.090, 1/.115)/s)-1+.18*noise(p*1000, 9., 3)+.10*noise(p*1000, 3., 4); return e*.06
    # ---------------------------------------------------------------- shirt: collarless (a band collar), rolled to the biceps, torn at the right shoulder
    torso = k.torso(neck_mm=-176., armhole=1.0, bottom=y['waist']-.05); sl = k.sleeves(0., .66)
    shirt_reg = lambda p: np.maximum(np.minimum(torso(p), sl(p)), -tear(p))
    def shirt_th(p):
        fold = .0016*noise(p*1000, 22., 1)+.0008*noise(p*1000, 9., 2)
        ta = np.where(p[:, 0] >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = ss(.05, .25, ta)
        return .0075+np.maximum(fold, -.0010)+.0030*arm                # the sleeves stand off: loose linen over big arms
    shirt = k.layer(shirt_reg, shirt_th)
    shirt_out = lambda p: f(p)-shirt_th(p)
    hy = lambda p: k.head_mm(p)[:, 1]; hs = k.hd.s/1000.
    nz = k.bone('neck')[2]
    def band_f(p):                                                    # a 2 cm band collar, open at the throat
        q = k.head_mm(p); vert = np.maximum(-197.-q[:, 1], q[:, 1]-(-174.))*hs
        sh_ = np.abs(f(p)-.0085)-.0030; cut = np.maximum(np.abs(p[:, 0])-.010, (nz+.03)-p[:, 2])
        return np.maximum.reduce([sh_, vert, -cut])
    def roll_f(p):                                                    # the rolled cuffs: a fat soft ring round each upper arm
        out = np.full(len(p), 1.)
        for sd in (1, -1):
            t, d = k.arm_t(p, sd); r = length(np.stack([(t-.66)*.30, np.maximum(f(p)-.010, 0), np.maximum(d-.12, 0), np.maximum(.05-p[:, 0]*sd, 0)], 1))-.019
            out = np.minimum(out, np.maximum(r, -(f(p)-.002)))
        return out
    shirt_all = Fn(lambda p: smin(shirt(p), band_f(p), .004))
    # ---------------------------------------------------------------- waistcoat: over the shirt, a deep V to the breastbone, closed with pins
    yv = y['chest']-.10*s; yb = y['waist']-.035
    vest_t = k.torso(neck_mm=-150., armhole=.90, bottom=-10.)
    def vest_reg(p):
        x = np.abs(p[:, 0]); front = p[:, 2] > 0
        vee = np.where(front & (p[:, 1] > yv), (.012+(p[:, 1]-yv)*.62)-x, -1.)        # the V neckline, open above the breastbone
        bottom = yb-np.where(front, .040*ss(.02, .10, x), 0.)                         # the front points dip below the waist
        return np.maximum.reduce([vest_t(p), vee, bottom-p[:, 1]])
    def vest_f(p):
        so = shirt_out(p); lapel = .0022*ss(.030, .008, -vest_reg(p))                 # edges rolled a little thicker
        return np.maximum(so-.0085-lapel-.0007*noise(p*1000, 30., 5), vest_reg(p))
    yst = yb+.075                                                     # the back strap and its little buckle, across the small of the back
    def vstrap(p):
        u = vest_f(p); return np.maximum.reduce([np.abs(u+.0030)-.0028, np.abs(p[:, 1]-yst)-.011, p[:, 2]+.02, np.abs(p[:, 0])-.13*s])
    vest = Fn(lambda p: np.minimum(vest_f(p), vstrap(p)))
    vest_out = lambda p: shirt_out(p)-.0085
    pins = []
    for yy in np.linspace(yv-.025, yb+.040, 4):                       # brass pins across the closed front
        c = k.on(V(0, yy, k.front_z(0, yy)+.03), .0012, field=Fn(vest_out))[0]
        pins.append(Capsule(c+V(-.019, 0, -.001), c+V(.019, 0, -.001), .0024, .0024)); pins.append(Capsule(c+V(.019, 0, 0), c+V(.019, 0, 0), .0050, .0050))
    # ---------------------------------------------------------------- wide leather trousers: a measured tube per leg, straight below the knee
    tubes = []; stn = []
    for sx, sd in ((1, 'L'), (-1, 'R')):
        hp, kn, an = k.bone('thigh_'+sd), k.bone('calf_'+sd), k.bone('foot_'+sd)
        bot = an+V(0, y['boot']-.03-an[1], 0)
        axis = [hp+V(0, .05, 0), hp, kn, bot]; seg = np.r_[0, np.cumsum(length(np.diff(np.array(axis), axis=0)))]; sk = seg[2]/seg[-1]
        rows = []
        for sf in (0., .10, .25, .45, sk, sk+.5*(1-sk), 1.):
            i = min(np.searchsorted(seg/seg[-1], sf, side='right')-1, 2); u = (sf*seg[-1]-seg[i])/max(seg[i+1]-seg[i], 1e-6); c = axis[i]+(axis[i+1]-axis[i])*u
            dirs = np.array([[sx, 0, 0], [-sx, 0, 0], [0, 0, 1], [0, 0, -1.]], float); r = _ray_radius(f, c, dirs, .26)
            r[1] = min(r[1], abs(c[0])-.004)                          # the inside of the thigh stops at the crotch line
            rows.append((sf, r))
        rk = rows[4][1]; st = []
        for sf, r in rows:
            if sf > sk: r = np.maximum(r, rk*np.array([1., 1., 1., 1.]))      # below the knee the leg hangs straight from the knee's width
            ease = .018+.016*ss(sk-.15, 1., sf)
            a = (r[0]+r[1])/2+ease; cu = -sx*(r[0]-r[1])/2
            b = (r[2]+r[3])/2+ease*.9; cv = (r[2]-r[3])/2
            st.append((sf, a, b, cu, cv))
        st = np.array(st); st[-2:, 1:3] = np.maximum(st[-2:, 1:3], st[4, 1:3]+.004)
        tubes.append(Limb(axis, V(0, 0, 1), st, cap0='flat', cap1='flat')); stn.append((axis, sk))
    waist_t = y['waist']+.004; hemT = y['boot']-.03
    kn = J['knee']
    def tr_f(p):
        fb = f(p); seat = np.maximum(fb-.0070, np.maximum(p[:, 1]-waist_t, y['crotch']-.04-p[:, 1]))
        tt = np.minimum(tubes[0](p), tubes[1](p))
        # folds: stacked creases above the boots, a few pulls behind the knee
        yy = p[:, 1]; nz_ = noise(p*1000, 40., 2); fold = .0022*np.sin(yy*150.+nz_*3.+p[:, 2]*40.)*ss(hemT+.16, hemT+.02, yy)*np.clip(.6+nz_, 0, 1)
        tt = tt+fold
        u = smin(seat, tt, .025)
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; pc = kn+V(0, .015, 0)*s   # stitched knee patches: a raised plate on the front of each knee
        patch = np.maximum(length(((q-pc)*V(1/.070, 1/.085, 1.)/s)[:, :2])-1., (pc[2]-.01)-q[:, 2])*.06
        u = np.minimum(u, np.maximum(u-.0030, patch))
        return np.maximum(u, np.maximum(p[:, 1]-waist_t, hemT-p[:, 1]))
    trousers = Fn(tr_f)
    legs_reg = k.legs(top=y['waist']+.002, bottom=y['boot']-.012)
    # ---------------------------------------------------------------- wide belt and a square brass buckle
    yB = y['waist']-.012
    def belt_f(p):
        u = trousers(p); return np.maximum.reduce([np.abs(u+.0045)-.0045, np.abs(p[:, 1]-yB)-.032*s, -u-.03])
    bz = k.on(V(0, yB, k.front_z(0, yB)+.05), .012, field=trousers)[0]
    buckle = Fn(lambda p: np.maximum(RBox(bz, (.046*s, .040*s, .0060), .0025)(p), -RBox(bz+V(0, 0, .004), (.030*s, .025*s, .006), .0015)(p)), bz-.07, bz+.07)
    tongue = Capsule(bz+V(-.028*s, 0, .003), bz+V(.012*s, 0, .004), .0030, .0030)
    # ---------------------------------------------------------------- the apron: two stiff leather flaps from the belt to the knee, one over each thigh
    ys_ = np.linspace(y['knee'], y['waist'], 14)
    zf = np.array([max(k.front_z(xx, yy) for xx in (-.13*s, -.09*s, -.05*s, .05*s, .09*s, .13*s)) for yy in ys_])+.022
    zf = .75*np.maximum.accumulate(zf[::-1])[::-1]+.25*zf                                # hangs from the belly, never sucked in toward the knee
    def apron_f(p):
        ax_ = np.abs(p[:, 0]); xc = .092*s
        zc = np.interp(p[:, 1], ys_, zf)-.9*(ax_-xc)**2/.10                              # each flap bows round its thigh
        sheet = np.abs(p[:, 2]-zc)-.0032
        hem = (y['knee']+.045)+.010*np.cos(p[:, 0]*55.)+.006*noise(p*1000, 25., 4)
        w = np.abs(ax_-xc)-.088*s; topc = p[:, 1]-(yB-.016); bot = hem-p[:, 1]; inner = .008-ax_
        rect = np.maximum.reduce([w, bot, topc]); rr = .010                               # rounded lower corners
        corner = length(np.stack([np.maximum(w+rr, 0), np.maximum(bot+rr, 0)], 1))-rr
        return np.maximum.reduce([sheet, np.where((w > -rr) & (bot > -rr), corner, rect), inner])
    apron = Fn(apron_f)
    def apron_w(v):                                                   # each half rides its own thigh from a hand below the belt
        W = np.zeros((len(v), len(S.names))); t = np.clip((y['waist']-v[:, 1])/max(y['waist']-y['knee'], .05), 0, 1.3)
        a = .92*ss(.02, .42, t); side = v[:, 0] > 0; W[np.arange(len(v)), np.where(side, S['thigh_L'], S['thigh_R'])] = a; W[:, S['pelvis']] += 1-a
        return W
    # ---------------------------------------------------------------- steel-toe boots like small boats: a deep welt and a big toe box
    boot_top = y['boot']+.015
    boots_reg = k.feet(top=boot_top)
    def boot_f(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; toe = gs(length((q-(J['toe']+V(0, .018, -.012)))*V(1/.075, 1/.055, 1/.085)), .8)
        shaft = ss(boot_top-.06, boot_top, p[:, 1])
        shell = np.maximum(f(p)-.0100-.0150*toe-.0040*shaft, np.maximum(p[:, 1]-boot_top, q[:, 0]-.34))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(p[:, 1], .036), p[:, 2]])-.0190, p[:, 1]-.036, -p[:, 1]-.0005])
        return smin(shell, sole, .004)
    boots = Fn(boot_f)
    # ---------------------------------------------------------------- whistle on a cord round the neck
    wc = V(.040*s, yv+.03, 0); wc[2] = k.front_z(wc[0], wc[1])+.05
    ang = np.linspace(0, 2*np.pi, 13); loop = np.array([k.from_head_mm(V(60*np.sin(a_), -172-6*np.cos(a_), -18+54*np.cos(a_))) for a_ in ang])
    front = loop[0]; drop = np.array([front, front+V(.010, -.04, .012), wc+V(-.002, .018, -.004), wc+V(-.004, -.004, 0)])
    loopP = k.path(loop, 70, off=.0125, field=Fn(shirt_out)); dropP = _poly(drop, 30)
    cord = Fn(lambda p: np.minimum(_seg_dist(p, loopP)[0], _seg_dist(p, dropP)[0])-.0018)
    whistle = Union([k.cyl(wc+V(-.004, -.010, 0), wc+V(.010, -.056, .004), .0085), k.cyl(wc+V(.006, -.032, 0), wc+V(.006, -.032, .018), .0068),
                     k.ring(wc+V(-.004, -.004, 0), (0, 0, 1), .0068, .0018)], k=.002)
    # ---------------------------------------------------------------- slate: shingled plates (closed boxes, so they mesh and reduce cleanly)
    plates = []; pinfo = []                                           # (centre, normal, bone group)
    def add_plate(c, n_, up, w, l, th, grp, spin=0.):
        up = nrm(up-n_*(up@n_)); R = frame_from(n_, up)
        if spin: ca, sa = np.cos(spin), np.sin(spin); R = R@np.array([[ca, -sa, 0], [sa, ca, 0], [0, 0, 1.]])
        plates.append(RBox(c, (w, l, th), min(.0035, th*.45), R)); pinfo.append((c, n_, grp))
    def arm_frame(sd, sx):
        el, wr = k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el); Lf = float(length((wr-el)[None])[0])
        dors = B['hand'][3][:, 1].copy(); dors[0] *= sx; dors = nrm(dors-fd*(dors@fd)); return el, wr, fd, Lf, dors, np.cross(fd, dors)
    for sx, sd in ((-1, 'R'), (1, 'L')):
        el, wr, fd, Lf, u0, u1 = arm_frame(sd, sx); big = 1. if sx < 0 else .82
        nrow = 7
        for i in range(nrow):
            tt = .06+.88*i/(nrow-1); a = el+fd*Lf*tt
            nang = 8; off = (i % 2)*.5
            angs = (np.arange(nang)+off)/nang*2*np.pi; dirs = np.outer(np.cos(angs), u0)+np.outer(np.sin(angs), u1)
            rr = _ray_radius(f, a, dirs, .20)
            for j in range(nang):
                if np.cos(angs[j]) < -.80: continue                   # the inside of the wrist stays bare
                th = big*(.0040+.0055*ss(.0, 1., tt))*(1+.25*rng.random())
                circ = 2*np.pi*rr[j]/nang
                n_ = nrm(dirs[j]+.22*fd); c = a+dirs[j]*(rr[j]+th*.55-.002)
                add_plate(c, n_, fd, circ*.62*(1+.15*rng.random()), Lf*.090*(1+.2*rng.random()), th, sd+'f', spin=(rng.random()-.5)*.35)
        # the back of the hand: two or three plates over the knuckles
        Rh = B['hand'][3].copy()
        fdir, back, thumb = Rh[:, 0].copy(), Rh[:, 1].copy(), Rh[:, 2].copy()
        if sx < 0: fdir[0] *= -1; back[0] *= -1; thumb[0] *= -1
        fdir, back = nrm(fdir), nrm(back)
        for j, (along, acr, w, l) in enumerate([(.030, .0, .030, .024), (.062, -.012, .022, .018), (.062, .014, .022, .018)][:3 if sx < 0 else 2]):
            c0 = wr+fdir*along*s+thumb*acr*s; th = big*.0095*(1+.2*rng.random())
            rb = _ray_radius(f, c0-back*.03, back[None], .12)[0]; c = c0-back*.03+back*(rb+th*.5-.002)
            add_plate(c, nrm(back+.15*fdir), fdir, w*s, l*s, th, sd+'h', spin=(rng.random()-.5)*.3)
    # right shoulder, through the tear, and the right side of the neck
    sh_n = nrm(tear_c-k.bone('clavicle_R')*V(1, 1, 1)+V(-.02, .06, 0))
    t0_ = nrm(np.cross(sh_n, V(0, 0, 1))); t1_ = np.cross(sh_n, t0_)
    for a_ in np.linspace(-1, 1, 5):
        for b_ in np.linspace(-1, 1, 5):
            if a_*a_+b_*b_ > 1.25: continue
            p0 = tear_c+(t0_*a_*.080+t1_*b_*.070)*s+sh_n*.10
            c = k.on(p0[None], .003)[0]; e = 3e-4; g = nrm(np.array([f((c+e*np.eye(3)[j])[None])[0]-f((c-e*np.eye(3)[j])[None])[0] for j in range(3)]))
            th = .0065*(1+.3*rng.random()); add_plate(c+g*th*.45, nrm(g+V(0, .2, 0)), V(0, 1, 0) if abs(g[1]) < .8 else V(1, 0, 0), .026*s, .030*s, th, 'sh', spin=rng.random()*1.2)
    for i, (hq_y, hq_z) in enumerate([(-150., -10.), (-128., 5.), (-150., 22.), (-108., -6.)]):
        p0 = k.from_head_mm(V(-80., hq_y, hq_z)); c = k.on(p0[None], .002)[0]; e = 3e-4
        g = nrm(np.array([f((c+e*np.eye(3)[j])[None])[0]-f((c-e*np.eye(3)[j])[None])[0] for j in range(3)])); th = .0045
        add_plate(c+g*th*.4, g, V(0, 1, 0), .018*s, .022*s, th, 'nk', spin=rng.random())
    # a thin grey base under the arm plates, so the gaps read as stone turning, not skin
    def fore_reg(sx):
        def r(p):
            t, d = k.arm_t(p, sx); return np.maximum.reduce([(1.05-t)*.2, (t-2.0)*.2, d-.14, .10-p[:, 0]*sx])
        return r
    base_th = lambda p: .0035
    base = Fn(lambda p: np.maximum(f(p)-base_th(p), np.minimum(fore_reg(-1)(p), fore_reg(1)(p))))
    slate = Union([base]+plates, k=.0018)
    groups = [g for _, _, g in pinfo]; cents = np.array([c for c, _, _ in pinfo])
    def slate_w(v):
        W = arm_weights(k, S, B, v, .20)
        for sx, sd in ((-1, 'R'), (1, 'L')):
            t, d = k.arm_t(v, sx); onf = (v[:, 0]*sx > .1) & (d < .16) & (t > .9)
            hand = onf & (t > 1.985)
            fa = onf & ~hand; a = np.clip((t-1.)/1., 0, 1)
            W[fa] = 0; W[fa, S['forearm_'+sd]] = 1-a[fa]*.6; W[fa, S['forearmTw_'+sd]] = a[fa]*.6
            W[hand] = 0; W[hand, S['hand_'+sd]] = 1.
        return W
    # ---------------------------------------------------------------- slate sheets: six flat square-cut plates fanning up and back off the right shoulder
    root = shR+V(.075, .035, -.080)*s; sheets = []; info_sheets = []
    for i in range(6):                                                # cards fanned from upright (by the neck) to out over the shoulder
        a = i/5.; th = np.radians(6+60*a)
        up = nrm(V(-np.sin(th), np.cos(th), -.40+.10*a)); n0 = V(0, .25, -1.)+V(-.15, 0, 0)*a; n_ = nrm(n0-up*(n0@up))
        base_c = root+V(-.034*i, -.012*i*i*.4, -.028*i)*s
        L = .21*s*(.84+.16*rng.random())*(1-.15*a); c = base_c+up*L*.78
        Rm = frame_from(n_, up); ca = (rng.random()-.5)*.12; Rm = Rm@np.array([[np.cos(ca), -np.sin(ca), 0], [np.sin(ca), np.cos(ca), 0], [0, 0, 1.]])
        half = (.075*s*(.88+.12*rng.random()), L, .0135)
        sheets.append(RBox(c, half, .0035, Rm)); info_sheets.append((c, Rm, half))
    sheets_f = Union(sheets, k=.0015)
    # ---------------------------------------------------------------- parts
    torso_lo, torso_hi = (-.9, y['waist']-.10, -.38), (.9, k.from_head_mm(V(0, -120, 0))[1], .42)
    sl_lo = cents.min(0)-.06; sl_hi = cents.max(0)+.06
    rw = lambda v: arm_weights(k, S, B, v)
    parts = [
        k.part('shirt', shirt_all, torso_lo, torso_hi, .0022, 2800, FABRIC, weights=rw),
        k.part('rolls', Fn(roll_f), (-.9, y['shoulder']-.5, -.25), (.9, y['shoulder']+.05, .25), .0018, 500, FABRIC, weights=rw),
        k.part('waistcoat', vest, (-.45, yb-.08, -.38), torso_hi, .0022, 1900, LEATHER, weights=rw),
        Part('trousers', trousers, (-.40, hemT-.01, -.30), (.40, waist_t+.02, .32), .0024, 2300, LEATHER, keep=lambda p: f(p) > -.002),
        Part('belt', Fn(belt_f), (-.5, yB-.06, -.4), (.5, yB+.06, .45), .0014, 750, LEATHER),
        Part('apron', apron, (-.30, y['knee']-.02, -.05), (.30, y['waist'], .45), .0020, 800, LEATHER, weights=apron_w),
        Part('boots', boots, (-.38, -.005, -.22), (.38, boot_top+.03, .45), .0022, 1400, LEATHER),
        Part('slate', slate, sl_lo, sl_hi, .0016, 2400, STONE, weights=slate_w),
        Part('sheets', sheets_f, root-.62*s, root+.62*s, .0022, 1100, STONE, rigid='spine3'),
        Part('brass', Union([whistle, buckle, tongue]+pins, k=.001), (-.2, yB-.06, -.1), (.2, y['chest']+.05, .45), .0009, 650, METAL, weights=rw),
        Part('cord', cord, (-.3, yv-.04, -.3), (.3, k.from_head_mm(V(0, -140, 0))[1], .45), .0011, 320, ROPE),
    ]
    regions = dict(shirt=lambda p: shirt_reg(p)-.010, trousers=legs_reg, boots=boots_reg,
                   slate=lambda p: np.minimum(fore_reg(-1)(p), fore_reg(1)(p))+.003)
    info = dict(k=k, yv=yv, yb=yb, yst=yst, yB=yB, knee=kn, s=s, tear=tear, sheets=info_sheets, whistle=wc, hides=dict(shirt=vest_reg), cents=cents, groups=groups,
                bz=bz, boot_top=boot_top, hemT=hemT, waist_t=waist_t)
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; s = info['s']; kn = info['knee']
    linen, leather, pants, boot, brass, slate, sheen = lin('#d8cdb6'), lin('#5a3a22'), lin('#4a3020'), lin('#3a2a1e'), lin('#b08a3c'), lin('#4a5560'), lin('#6e8ea8')
    dust = lin('#9c9386'); cents = info['cents']
    def stitch(d, along, w=.0007, gap=.0045): return gs(d/w, 1.)*(np.sin(along*2*np.pi/gap) > -.2)
    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n); mm = P*1000.
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; nn = N[m]; x, yy, z = p[:, 0], p[:, 1], p[:, 2]; idx = np.where(m)[0]
            if nm in ('shirt', 'rolls'):
                c, h, r = paint_material(FABRIC, linen, p, nn, seed=1); dirt = np.clip(.5*fbm(q, 40.)+.6*ss(.1, -.6, nn[:, 1]), 0, 1)
                frayed = ss(.012, .0, -info['tear'](p)) if nm == 'shirt' else 0*h          # torn edge: threads and grime
                c = c*(1-.22*dirt[:, None]*V(1, 1.05, 1.15))*(1-.40*frayed[:, None]); h = h+frayed*.10e-3*noise(q, .5, 7)
                if nm == 'shirt':                                                          # placket and three bone buttons at the throat
                    pl = (z > 0)*(np.abs(x) < .016)*(yy > info['yv']-.02); h = h+.08e-3*stitch(np.abs(x)-.013, yy)*pl
                    for by in np.arange(0, 3)*.055+k.y['chest']-.02:
                        d = np.hypot(x, yy-by); b = ss(.0065, .0050, d)*(z > 0); c = c*(1-b[:, None])+lin('#cfc4a8')*b[:, None]; h = h+.3e-3*b
                    hq = k.head_mm(p)[:, 1]; h = h+.10e-3*stitch((hq+176.)*k.hd.s/1000., x+z)+.10e-3*stitch((hq+195.)*k.hd.s/1000., x+z)
                    seam = gs((np.where(x >= 0, k.arm_t(p, 1)[0], k.arm_t(p, -1)[0])-.04)/.012, 1); h = h-.12e-3*seam
                else:
                    c = c*(1-.12*np.clip(fbm(q, 8.), 0, 1)[:, None]); h = h+.06e-3*np.sin(q[:, 1]*.9)
                C[m], H[m], R[m] = c, h, r
            elif nm == 'waistcoat':
                belly = ss(.06, .0, np.abs(yy-(info['yb']+.08)))*ss(0, .06, z)
                c, h, r = paint_material(LEATHER, leather, p, nn, wear=.25+.6*belly, seed=2)
                crz = gs(fbm(q, 3.)/.05, 1); c = c*(1+.45*crz[:, None]*belly[:, None]); h = h-crz*.02e-3
                c = c*(1.08-.18*np.clip(fbm(q, 2.5)+.2, 0, 1)[:, None])*V(1.05, .95, .85)                 # waxed: mottled, a warmer brown than the trousers
                edge = ss(.012, .004, np.abs(np.abs(x)-.012))*(z > 0); c = c*(1+.3*edge[:, None])
                h -= .05e-3*stitch(np.abs(np.abs(x)-.022), yy)*(z > 0)                         # stitching along the front
                for sx in (1, -1):                                                         # two welt pockets
                    pw = (np.abs(yy-(info['yb']+.075)) < .004)*(np.abs(x-sx*.105*s) < .045*s)*(z > 0); h = h-.25e-3*pw; c = c*(1-.4*pw[:, None])
                back = z < -.02; h = h-.20e-3*gs(x/.0018, 1)*back                            # centre-back seam and two darts
                for sx in (1, -1): h = h-.15e-3*gs((x-sx*.085*s)/.0016, 1)*back*ss(info['yb']+.25, info['yb']+.05, yy)
                st_ = back & (np.abs(yy-info['yst']) < .012); c = np.where(st_[:, None], c*.6, c)
                bk = back & (np.abs(yy-info['yst']) < .016) & (np.abs(x-.05*s) < .018); c = np.where(bk[:, None], lin('#b08a3c'), c); r = np.where(bk, .3, r)
                R[m] = np.clip(r-.08, .2, 1); C[m], H[m] = c, h
            elif nm in ('trousers', 'apron', 'belt'):
                col = pants*.50 if nm == 'trousers' else (lin('#6a4a30') if nm == 'apron' else lin('#1e1712'))
                c, h, r = paint_material(LEATHER, col, p, nn, wear=.12 if nm == 'trousers' else .3, seed=3 if nm == 'trousers' else 4)
                if nm == 'trousers':
                    q2 = np.c_[np.abs(x), yy, z]; d = length(((q2-(kn+V(0, .015, 0)*s))*V(1/.070, 1/.085, 1.)/s)[:, :2])
                    onp = (q2[:, 2] > kn[2]-.01)
                    st = stitch(d-.93, np.arctan2(q2[:, 1]-kn[1], q2[:, 0]-kn[0])*.05, w=.012)*onp; h += .06e-3*st; c = c*(1+.15*(ss(1., .9, d)*onp)[:, None]); c = c*(1-.3*st[:, None])
                    crease = np.clip(-fbm(q, 25.)*1.2, 0, 1)*ss(info['hemT']+.2, info['hemT'], yy); c = c*(1-.25*crease[:, None])
                    low = ss(.32, .06, yy); c = c*(1-low[:, None]*.25)+dust*low[:, None]*.25*np.clip(.5+fbm(q, 20.), 0, 1)[:, None]
                    knee_wear = ss(1., .6, d)*onp; c = c*(1+.25*knee_wear[:, None]*V(1, .9, .8))
                if nm == 'apron':
                    sc = np.clip(.4+fbm(q, 10.)+.5*ss(.6, 1., noise(q, .08, 9)), 0, 1); c = c*(1+.35*sc[:, None]*V(1, .9, .8)); h = h-.03e-3*gs(noise(q, .3, 8)/.05, 1)
                    xc = .092*s
                    h = h+.08e-3*stitch(np.abs(np.abs(x)-xc)-.080*s, yy)
                    chip = np.clip(fbm(q, 4.)*1.5-.3, 0, 1); c = c*(1-.2*chip[:, None])+dust*.2*chip[:, None]       # stone dust ground in
                if nm == 'belt':
                    h = h+.08e-3*stitch(np.abs(yy-info['yB'])-.026*s, x+z)
                C[m], H[m], R[m] = c, h, r
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, boot, p, nn, wear=.4, seed=5); d = np.clip(.1+.6*ss(.08, .0, yy)+.4*fbm(q, 15.), 0, 1)
                d = d*.16; c = c*(1-d[:, None])+dust*d[:, None]
                lace = np.zeros(len(p))                                            # laced with wire up the front of the shaft
                for sd in ('L', 'R'):
                    fb = k.bone('foot_'+sd); u = x-fb[0]; v = yy
                    on_ = (np.abs(u) < .022*s)&(z > fb[2]+.015)&(v > .08)&(v < info['boot_top']+.01)
                    d1 = np.abs(((v-.75*u)*1000.) % 15.-7.5); d2 = np.abs(((v+.75*u)*1000.) % 15.-7.5); lace = np.maximum(lace, ss(1.5, .5, np.minimum(d1, d2))*on_)
                c = c*(1-lace[:, None])+lin('#6b6e70')*lace[:, None]; h = h+.25e-3*lace; r = r*(1-lace)+.38*lace
                toe = ss(.07, .14, z-np.abs(x)*.2)*ss(.10, .05, yy); c = c*(1+.25*toe[:, None])   # scuffed steel toe caps
                r = r+.25*d; sole = ss(.036, .031, yy); c = c*(1-sole[:, None])+lin('#2a2420')*sole[:, None]; h = h-.2e-3*gs((yy-.034)/.0015, 1)
                welt = gs((yy-.030)/.002, 1); h = h+.06e-3*stitch(yy-.030, x+z)*welt
                C[m], H[m], R[m] = c, h, np.clip(r, 0, .95)
            elif nm in ('slate', 'sheets'):
                c, h, r = paint_material(STONE, slate, p, nn, seed=6); edge = 0*h
                if nm == 'slate':
                    from scipy.spatial import cKDTree
                    dd, ii = cKDTree(cents).query(p, 2); hh = (np.sin(ii[:, 0]*12.9898)*43758.5453) % 1
                    c = c*(.84+.22*hh[:, None]); gap = ss(.004, .0, dd[:, 1]-dd[:, 0]); edge = gap*.5
                    lay = np.sin((q@V(.3, .8, .2))*1.4+noise(q, 3., 3)*2.); h = h+.03e-3*lay
                else:                                                         # square-cut sheets: flat cleavage faces, paler split edges
                    best = np.full(len(p), 9.); edge = np.zeros(len(p)); face_id = np.zeros(len(p))
                    for j, (cc, Rm, half) in enumerate(info['sheets']):
                        lq = (p-cc)@Rm; ins = np.max(np.abs(lq)/np.array(half), 1); m_ = ins < best; best = np.where(m_, ins, best)
                        de = np.min(np.array(half)[:2]-np.abs(lq[:, :2]), 1); onface = np.abs(lq[:, 2]) > half[2]-.002
                        edge = np.where(m_, np.where(onface, ss(.010, .0, de), 1.), edge); face_id = np.where(m_, j, face_id)
                    c = np.tile(slate, (len(p), 1))*(.90+.10*np.clip(.5+fbm(q, 25.), 0, 1)[:, None])*(.92+.05*(face_id % 3))[:, None]
                    lay = np.sin((q@V(.15, .95, .1))*.55+noise(q, 6., 3)*1.2); c = c*(1+.04*lay[:, None]); h = .02e-3*lay; r = .62+0*h
                    edge = edge*.85
                c = c*(1-edge[:, None])+lin('#7f8a94')*edge[:, None]; c = c+sheen*.03*ss(.3, .9, nn[:, 1])[:, None]
                C[m], H[m], R[m] = c, h, r-.1*edge
            elif nm == 'brass':
                c, h, r = paint_material(METAL, brass, p, nn, wear=.3, seed=7); C[m], H[m], R[m] = c, h, r
            elif nm == 'cord':
                c, h, r = paint_material(ROPE, lin('#3a2c20'), p, nn, seed=8); C[m], H[m], R[m] = c, h*.3, r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
