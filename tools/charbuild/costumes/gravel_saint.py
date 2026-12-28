"""Gravel Saint, costume A "Foreman": collarless linen shirt rolled to the biceps and torn over the right shoulder, waxed
leather waistcoat closed with brass pins, leather trousers with knee patches, a wide belt with a square brass buckle,
a short split quarryman's apron, steel-toe boots, a brass whistle on a cord; slate: six sheets fanning up and back off
the right shoulder, plates over the shoulder and both forearms (thicker on the right) and the backs of the hands.
Body metres, +x = the fighter's LEFT (his right shoulder is x < 0). See ../COSTUMES.md."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, STONE, ROPE
from sdf import V, nrm, length, ss, gs, Fn, Union, Capsule, RBox, frame_from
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


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; J = k.J; s = k.H/1.82
    shR = k.bone('upperarm_R'); shL = k.bone('upperarm_L')
    # ---------------------------------------------------------------- slate where the skin is turning: right shoulder and both forearms
    tear_c = shR+V(.025, .035, .005)*s                                  # the shirt is torn open round the right shoulder top
    def tear(p):                                                      # inside (< 0) where the shirt is gone
        q = p-tear_c; e = length(q*V(1/.095, 1/.085, 1/.11)/s)-1+.18*noise(p*1000, 9., 3)+.10*noise(p*1000, 3., 4); return e*.06
    def slate_shoulder_reg(p): return np.maximum(tear(p)+.004, -(p[:, 0]+.02))   # under the tear, his right side only
    def forearm_reg(side):
        def r(p):
            t, d = k.arm_t(p, side); hand_back = (t > 1.97) & (t < 2.25)
            return np.where((p[:, 0]*side > .1) & (d < .12), np.maximum(1.04-t, t-(2.22 if side < 0 else 2.15))*.2, 1.)
        return r
    def slate_th(p, base, step_=.0016):
        cid, edge = _cells(p, .026*s); step = step_*np.floor(cid*3)          # plates stand at different heights: overlapping sheets
        return base+step+.0014*ss(.0, .004, edge)
    def arm_th(p, side):                                              # silhouette key 3: forearms and fists, plated, bigger than his head
        t, _ = k.arm_t(p, side); return .012+.026*ss(1.15, 1.85, t)-.010*ss(2.02, 2.20, t)
    slateR = Fn(lambda p: np.minimum(np.maximum(f(p)-slate_th(p, arm_th(p, -1), .0045), forearm_reg(-1)(p)), np.maximum(f(p)-slate_th(p, .0040), slate_shoulder_reg(p))))
    slateL = Fn(lambda p: np.maximum(f(p)-slate_th(p, arm_th(p, 1)*.85, .0040), forearm_reg(1)(p)))
    # ---------------------------------------------------------------- shirt: collarless, rolled to the biceps, torn at the right shoulder
    torso = k.torso(neck_mm=-172., armhole=1.0, bottom=y['waist']-.04); sl = k.sleeves(0., .66)
    shirt_reg = lambda p: np.maximum(np.minimum(torso(p), sl(p)), -tear(p))
    def shirt_th(p):
        fold = .0012*noise(p*1000, 22., 1)+.0006*noise(p*1000, 9., 2); return .0034+np.maximum(fold, -.0008)
    shirt = k.layer(shirt_reg, shirt_th)
    def roll_f(p):                                                    # the rolled cuffs: a fat soft ring round each upper arm
        out = np.full(len(p), 1.)
        for sd in (1, -1):
            t, d = k.arm_t(p, sd); r = length(np.stack([(t-.66)*.30, np.maximum(f(p)-.006, 0), np.maximum(d-.10, 0), np.maximum(.05-p[:, 0]*sd, 0)], 1))-.016; out = np.minimum(out, np.maximum(r, -(f(p)-.002)))
        return out
    rolls = Fn(roll_f)
    shirt_out = lambda p: f(p)-shirt_th(p)                            # the shirt's outer surface, for what lies over it
    # ---------------------------------------------------------------- waistcoat: over the shirt, a deep V to the breastbone, closed with pins
    yv = y['chest']-.10*s; yb = y['waist']-.035
    vest_t = k.torso(neck_mm=-150., armhole=.90, bottom=-10.)
    def vest_reg(p):
        x = np.abs(p[:, 0]); front = p[:, 2] > 0
        vee = np.where(front & (p[:, 1] > yv), (.012+(p[:, 1]-yv)*.62)-x, -1.)        # the V neckline, open above the breastbone
        bottom = yb-np.where(front, .035*ss(.02, .09, x), 0.)                         # the front points dip below the waist
        return np.maximum.reduce([vest_t(p), vee, bottom-p[:, 1]])
    vest = Fn(lambda p: np.maximum(shirt_out(p)-.0060-.0008*noise(p*1000, 30., 5), vest_reg(p)))
    vest_out = lambda p: shirt_out(p)-.0060
    pins = []
    for yy in np.linspace(yv-.025, yb+.035, 4):                       # brass pins across the closed front
        c = k.on(V(0, yy, k.front_z(0, yy)+.03), .0060, field=Fn(vest_out))[0]
        pins.append(Capsule(c+V(-.017, 0, -.001), c+V(.017, 0, -.001), .0020, .0020)); pins.append(Capsule(c+V(.017, 0, 0), c+V(.017, 0, 0), .0042, .0042))
    # ---------------------------------------------------------------- trousers, belt, buckle, apron, boots
    legs_reg = k.legs(top=y['waist']+.005, bottom=y['boot']-.010)
    kn = J['knee']
    def tr_th(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; patch = ss(1.0, .9, length((q-(kn+V(0, .01, .06)*s))*V(1/.07, 1/.085, 1/.06)/s))*(q[:, 2] > kn[2]-.02)
        return .0045+.0018*patch+.0009*noise(p*1000, 28., 6)
    trousers = k.layer(legs_reg, tr_th)
    belt = k.band(y['waist']-.010, .030*s, .003, .0125, x_max=min(k.side_x(y['waist']-.010)+.03, .40*s))
    bz = k.front_z(0, y['waist']-.010)
    buckle = RBox(V(0, y['waist']-.010, bz+.014), (.042*s, .036*s, .0055), .002, np.eye(3))
    # apron: a flat leather sheet hanging from the belt in front of the thighs to the knee, split up the middle
    ys_ = np.linspace(y['knee']+.02, y['waist'], 12); zfront = np.array([max(k.front_z(xx, yy) for xx in (-.11*s, -.07*s, 0., .07*s, .11*s)) for yy in ys_])+.018
    def apron_w(v):                                            # each half rides its own thigh from a hand below the belt (a stiff leather flap, not a skirt):
        S_ = k.S; W = np.zeros((len(v), len(S_.names))); t = np.clip((y['waist']-v[:, 1])/max(y['waist']-y['knee'], .05), 0, 1.3)
        a = .92*ss(.02, .42, t); side = v[:, 0] > 0; W[np.arange(len(v)), np.where(side, S_['thigh_L'], S_['thigh_R'])] = a; W[:, S_['pelvis']] += 1-a
        return W                                               # at .65 the thigh outran it in deep stances and the flap tore into a long shard
    def apron_f(p):
        zc = np.interp(p[:, 1], ys_, zfront)+.010*((np.abs(p[:, 0])/(.20*s))**2); sheet = np.abs(p[:, 2]-zc)-.0028
        hem = (y['knee']+.035)-p[:, 1]+.012*np.cos(p[:, 0]*40); return np.maximum.reduce([sheet, np.abs(p[:, 0])-.205*s, p[:, 1]-(y['waist']-.012), hem, .006-np.abs(p[:, 0])])
    apron = Fn(apron_f)
    boots_reg = k.feet(top=y['boot']+.03)
    def boot_f(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; toe = ss(1.2, .5, length((q-(J['toe']+V(0, .02, -.01)))*V(1/.07, 1/.05, 1/.08)))
        shell = np.maximum(f(p)-.0065-.006*toe, boots_reg(p))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(p[:, 1], .025), p[:, 2]])-.011, p[:, 1]-.024, -p[:, 1]-.0005])
        return np.minimum(shell, sole)
    boots = Fn(boot_f)
    # ---------------------------------------------------------------- whistle on a cord round the neck
    wc = V(.035*s, yv+.03, 0); wc[2] = k.front_z(wc[0], wc[1])+.045
    ang = np.linspace(0, 2*np.pi, 13); loop = np.array([k.from_head_mm(V(58*np.sin(a_), -170-6*np.cos(a_), -18+52*np.cos(a_))) for a_ in ang])
    front = loop[0]; drop = np.array([front, front+V(.010, -.04, .012), wc+V(-.002, .018, -.004), wc+V(-.004, -.004, 0)])
    from costume import _seg_dist, _poly
    loopP = k.path(loop, 70, off=.004, field=Fn(shirt_out)); dropP = _poly(drop, 30)
    cord = Fn(lambda p: np.minimum(_seg_dist(p, loopP)[0], _seg_dist(p, dropP)[0])-.0016)
    whistle = Union([k.cyl(wc+V(-.004, -.010, 0), wc+V(.010, -.052, .004), .0075), k.cyl(wc+V(.006, -.030, 0), wc+V(.006, -.030, .016), .0060), k.ring(wc+V(-.004, -.004, 0), (0, 0, 1), .006, .0016)], k=.002)
    # ---------------------------------------------------------------- slate sheets: six flat plates fanning up and back off the right shoulder
    root = shR+V(.07, .03, -.07)*s; sheets = []; info_sheets = []
    rng = np.random.default_rng(31)
    for i in range(6):                                                # cards fanned from upright (by the neck) to out over the shoulder
        a = i/5.; th = np.radians(8+58*a)
        up = nrm(V(-np.sin(th), np.cos(th), -.42+.10*a)); n0 = V(0, .30, -1.); n_ = nrm(n0-up*(n0@up))
        base = root+V(-.040*i, -.010*i*i*.5, -.016*i)*s
        L = .21*s*(.80+.20*rng.random())*(1-.18*a); c = base+up*L*.80
        Rm = frame_from(n_, up)
        half = (.072*s*(.85+.15*rng.random()), L, .011)
        sheets.append(RBox(c, half, .003, Rm)); info_sheets.append((c, Rm, half))
    sheets_f = Union(sheets, k=.004)
    lo3 = lambda c, r: (np.asarray(c)-r, np.asarray(c)+r)
    torso_lo, torso_hi = (-.9, y['waist']-.10, -.35), (.9, k.from_head_mm(V(0, -120, 0))[1], .4)
    parts = [
        k.part('shirt', shirt, torso_lo, torso_hi, .0024, 2600, FABRIC),
        k.part('rolls', rolls, (-.9, y['shoulder']-.5, -.25), (.9, y['shoulder']+.05, .25), .0018, 700, FABRIC),
        k.part('waistcoat', vest, (-.45, yb-.07, -.35), torso_hi, .0024, 2300, LEATHER),
        k.part('trousers', trousers, (-.45, y['boot']-.05, -.35), (.45, y['waist']+.03, .35), .0026, 2300, LEATHER),
        k.part('belt', Union([belt, buckle], k=.001), (-.5, y['waist']-.06, -.4), (.5, y['waist']+.04, .4), .0013, 900, LEATHER),
        k.part('apron', apron, (-.3, y['knee']-.03, -.1), (.3, y['waist'], .45), .0020, 900, LEATHER, weights=apron_w, keep_out=False),
        k.part('boots', boots, (-.35, -.005, -.2), (.35, y['boot']+.07, .45), .0024, 1500, LEATHER),
        k.part('slateR', slateR, (-.95, y['pelvis']-.3, -.3), (.05, y['shoulder']+.18, .3), .0018, 1800, STONE),
        k.part('slateL', slateL, (.05, y['pelvis']-.3, -.3), (.95, y['shoulder']+.05, .3), .0018, 1100, STONE),
        k.part('sheets', sheets_f, np.minimum(root, root)-.55*s, root+.55*s, .0030, 800, STONE, rigid='spine3', keep_out=False),
        k.part('brass', Union([buckle, whistle]+pins, k=.001), (-.2, yb-.06, -.1), (.2, y['chest']+.05, .45), .0009, 900, METAL, keep_out=False),
        k.part('cord', cord, (-.3, yv-.04, -.3), (.3, k.from_head_mm(V(0, -140, 0))[1], .45), .0010, 500, ROPE, keep_out=False),
    ]
    parts[-2].rigid = 'spine3'; parts[-1].rigid = None
    regions = dict(shirt=shirt_reg, trousers=legs_reg, boots=boots_reg, slateR=lambda p: np.minimum(forearm_reg(-1)(p), slate_shoulder_reg(p))+.003, slateL=lambda p: forearm_reg(1)(p)+.002)
    info = dict(k=k, yv=yv, yb=yb, knee=kn, s=s, tear=tear, sheets=info_sheets, whistle=wc, hides=dict(shirt=vest_reg))
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; s = info['s']; kn = info['knee']
    linen, leather, pants, boot, brass, slate, sheen = lin('#d8cdb6'), lin('#5a3a22'), lin('#4a3020'), lin('#3a2a1e'), lin('#b08a3c'), lin('#4a5560'), lin('#6e8ea8')
    dust = lin('#cfc8bc')
    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n); mm = P*1000.
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; nn = N[m]
            if nm in ('shirt', 'rolls'):
                c, h, r = paint_material(FABRIC, linen, p, nn, seed=1); dirt = np.clip(.5*fbm(q, 40.)+.6*ss(.1, -.6, nn[:, 1]), 0, 1)
                frayed = ss(.010, .0, -info['tear'](p)) if nm == 'shirt' else 0*h          # torn edge: threads and grime
                c = c*(1-.25*dirt[:, None]*V(1, 1.05, 1.15))*(1-.35*frayed[:, None]); h = h+frayed*.08e-3*noise(q, .5, 7)
                C[m], H[m], R[m] = c, h, r
            elif nm == 'waistcoat':
                belly = ss(.05, .0, np.abs(p[:, 1]-(info['yb']+.08)))*ss(0, .06, p[:, 2])
                c, h, r = paint_material(LEATHER, leather, p, nn, wear=.25+.6*belly, seed=2)
                crz = gs(fbm(q, 3.)/.05, 1); c = c*(1+.45*crz[:, None]*belly[:, None]); h = h-crz*.02e-3; edge = ss(.012, .004, np.abs(np.abs(p[:, 0])-.012))*(p[:, 2] > 0)
                c = c*(1+.3*edge[:, None]); h -= .04e-3*gs(np.sin(p[:, 1]*1300)*3, 1)*ss(.008, .004, np.abs(np.abs(p[:, 0])-.02))*(p[:, 2] > 0)   # stitching along the front
                C[m], H[m], R[m] = c, h, r
            elif nm in ('trousers', 'apron', 'belt'):
                col = pants if nm != 'belt' else leather*.8
                c, h, r = paint_material(LEATHER, col, p, nn, wear=.3, seed=3 if nm == 'trousers' else 4)
                if nm == 'trousers':
                    q2 = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; d = length((q2-(kn+V(0, .01, .06)*s))*V(1/.07, 1/.085, 1/.06)/s)
                    st = gs((d-.92)/.012, 1)*(np.sin(np.arctan2(q2[:, 1]-kn[1], q2[:, 0]-kn[0])*90) > 0)*(q2[:, 2] > kn[2]); h -= st*.05e-3; c = c*(1+.15*ss(1., .9, d)[:, None])
                    low = ss(.25, .05, p[:, 1]); c = c*(1-low[:, None]*.3)+lin('#9c9386')*low[:, None]*.3*np.clip(.5+fbm(q, 20.), 0, 1)[:, None]
                if nm == 'apron':
                    sc = np.clip(.4+fbm(q, 10.)+.5*ss(.6, 1., noise(q, .08, 9)), 0, 1); c = c*(1+.35*sc[:, None]*V(1, .9, .8)); h = h-.03e-3*gs(noise(q, .3, 8)/.05, 1)
                C[m], H[m], R[m] = c, h, r
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, boot, p, nn, wear=.4, seed=5); d = np.clip(.1+.6*ss(.08, .0, p[:, 1])+.4*fbm(q, 15.), 0, 1)
                d = d*.32; c = c*(1-d[:, None])+lin('#9c9386')*d[:, None];      # dark boots #3a2a1e with quarry dust low down, never pale
                lace = np.zeros(len(p))                                            # laced with wire up the front of the shaft
                for sd in ('L', 'R'):
                    fb = k.bone('foot_'+sd); u = p[:, 0]-fb[0]; v = p[:, 1]
                    on_ = (np.abs(u) < .020*s)&(p[:, 2] > fb[2]+.015)&(v > .07)&(v < k.y['boot']+.02)
                    d1 = np.abs(((v-.75*u)*1000.) % 15.-7.5); d2 = np.abs(((v+.75*u)*1000.) % 15.-7.5); lace = np.maximum(lace, ss(1.3, .5, np.minimum(d1, d2))*on_)
                c = c*(1-lace[:, None])+lin('#6b6e70')*lace[:, None]; h = h+.25e-3*lace; r = r*(1-lace)+.38*lace
                r = r+.25*d; sole = ss(.026, .022, p[:, 1]); c = c*(1-sole[:, None])+lin('#2a2420')*sole[:, None]
                C[m], H[m], R[m] = c, h, np.clip(r, 0, .95)
            elif nm in ('slateR', 'slateL', 'sheets'):
                c, h, r = paint_material(STONE, slate, p, nn, seed=6); edge = 0*h
                if nm != 'sheets':
                    from costumes.gravel_saint import _cells
                    cid, e = _cells(p, .026*s); edge = ss(.0012, .0, e)*.8; c = c*(.90+.14*cid[:, None])
                else:
                    lay = np.sin((q@V(.2, .9, .3))*.9+noise(q, 3., 3)*2.); h = h+.06e-3*lay; edge = ss(.93, 1., np.abs(lay))*.25
                c = c*(1-edge[:, None])+lin('#7f8a94')*edge[:, None]; c = c+sheen*.03*ss(.3, .9, nn[:, 1])[:, None]
                C[m], H[m], R[m] = c, h, r-.1*edge
            elif nm == 'brass':
                c, h, r = paint_material(METAL, brass, p, nn, wear=.3, seed=7); C[m], H[m], R[m] = c, h, r
            elif nm == 'cord':
                c, h, r = paint_material(ROPE, lin('#3a2c20'), p, nn, seed=8); C[m], H[m], R[m] = c, h*.3, r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
