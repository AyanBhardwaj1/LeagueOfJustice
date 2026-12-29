"""Carillon (id glasswing, slot 15, the line-swinging wall-crawler): Yara Monteiro's signature costume "Steeplejack".

A fitted dark climbing suit (seen at the collar, the midriff and the forearms), a cropped patched sea-green canvas
steeplejack's jacket with its sleeves shoved up and bunched below the elbow, a worn leather work harness (waist belt,
leg loops, shoulder straps, a chest strap, a brass belay ring), high-waisted canvas trousers with knee pads, soft
climbing boots laced to mid-calf, thick resin-dark climbing gloves cuffed to mid-forearm, brass goggles with green
lenses pushed up into her curls, and the two spoked brass reels on her hips wound with waxed bell-rope, each line
ending in a small brass hand bell. Lines are thrown by hand: nothing on the wrists. No mask, no web pattern, no spider
anything, nothing red-and-blue.

Palette (docs/art/fighters/glasswing.md): jacket #3d6e72, trousers #c9b68a, brass #b08a3c, gloves and harness
#3a2a20, rope #d8c8a0, signal #c6f5dc. Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, ROPE, CLOTH, RUBBER, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, Fn, Union, Capsule, Cut, RBox, Sphere
from facepaint import noise, fbm

PAL = dict(jacket='#3d6e72', trousers='#c9b68a', brass='#b08a3c', harness='#3a2a20', glove='#3a2a20', rope='#d8c8a0', suit='#2b302f',
           boot='#5a3e2a', pad='#4a3a2c', lens='#2f5a3a', patch1='#7a9a7e', patch2='#24434a', thread='#d8cfb0')

def _along(x, a, b): return np.maximum(a-x, x-b)

class _Rev(Fn):
    """A thin surface of revolution about axis a -> b: radius r(h) for h = 0 (at a) .. 1 (at b), wall thickness w."""
    def __init__(s, a, b, hs, rs, w):
        s.a, s.b = np.asarray(a, float), np.asarray(b, float); s.L = np.linalg.norm(s.b-s.a); s.d = (s.b-s.a)/s.L; s.hs, s.rs, s.w = np.asarray(hs), np.asarray(rs), w
        m = max(rs)+w+.004; s.lo, s.hi = np.minimum(s.a, s.b)-m, np.maximum(s.a, s.b)+m
    def f(s, p):
        q = p-s.a; h = q@s.d; rho = length(q-h[:, None]*s.d[None]); u = h/s.L; r = np.interp(np.clip(u, 0, 1), s.hs, s.rs)
        wall = np.abs(rho-r)-s.w/2; ends = np.maximum(-h, h-s.L); return np.maximum(wall, ends)
    def __call__(s, p): return s.f(p)

def hands_only(k, t0=1.97):
    """Both hands past the wrist crease, kept near the arm's line (Kit.hands also reaches the legs below the hands)."""
    def r(p):
        out = np.full(len(p), 1.)
        for s in (1, -1):
            t, d = k.arm_t(p, s); out = np.minimum(out, np.where((p[:, 0]*s > .1) & (d < .13) & (t < 2.9), (t0-t)*.25, 1.))
        return out
    return r

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y
    parts = []; regions = {}
    T_SUIT, T_TROU, T_JACK, T_GLOVE = .0016, .0032, .0046, .0028
    # ------------------------------------------------------------------ regions of the cloth layers
    yjhem = Y['navel']+.125; ytrou = Y['navel']+.015; yboot = Y['ankle']+.165
    suit_reg = (lambda a, b: (lambda p: np.minimum(a(p), b(p))))(k.torso(bottom=Y['navel']-.05, neck_mm=-136., armhole=1.0), k.sleeves(0., 1.97))
    jack_reg = (lambda a, b: (lambda p: np.minimum(a(p), b(p))))(k.torso(bottom=yjhem, neck_mm=-152., armhole=1.03), k.sleeves(0., .84))
    trou_reg = k.legs(top=ytrou, bottom=yboot-.015)
    glove_reg = (lambda a, b: (lambda p: np.minimum(a(p), b(p))))(hands_only(k), k.sleeves(1.40, 1.985))
    boot_reg = k.feet(top=yboot)
    # ------------------------------------------------------------------ jacket: cropped canvas, sleeves shoved up and bunched, front placket, collar
    def jack_t(p):
        t, d = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]), 0; arm = (np.abs(p[:, 0]) > abs(k.bone('upperarm_L')[0])-.01)
        bunch = arm*ss(.56, .74, t)*(.0030+.0016*np.sin(t*95)+.0010*noise(p*1000, 7., 2))
        plk = gs(p[:, 0]/.011, 1)*(p[:, 2] > 0)*.0012; hem = .0012*gs((p[:, 1]-yjhem-.012)/.010, 1)*(~arm)
        return T_JACK+bunch+plk+hem
    jacket = k.layer(jack_reg, jack_t)
    def collar_f(p):
        hy_ = k.head_mm(p)[:, 1]; b = f(p); fold = ss(-168, -150, hy_)
        return np.maximum.reduce([b-T_JACK-.0068-.0040*fold, np.abs(hy_+158.)-16., -p[:, 1]+Y['shoulder']-.06])
    parts.append(k.part('jacket', Union([jacket, Fn(collar_f)], k=.002), (-.60, yjhem-.03, -.25), (.60, Y['neck']+.10, .25), .0019, 2200, FABRIC, keep_out=False))
    regions['jacket'] = jack_reg
    # ------------------------------------------------------------------ climbing suit: only the bands that show (collar, midriff, forearms between sleeve and glove), each
    # overlapping the layers over it by a couple of centimetres, so the mesh stays closed and nothing under the jacket is spent
    collar_b = (lambda a: (lambda p: np.maximum(a(p), (Y['shoulder']-.03)-p[:, 1])))(k.torso(bottom=Y['navel'], neck_mm=-136., armhole=.9))
    mid_b = (lambda a: (lambda p: np.maximum(a(p), p[:, 1]-(yjhem+.03))))(k.torso(bottom=ytrou-.03, neck_mm=-136., armhole=.9))
    fore_b = k.sleeves(.74, 1.50)
    suit_reg = lambda p: np.minimum.reduce([collar_b(p), mid_b(p), fore_b(p)])
    parts.append(k.part('suit', k.layer(suit_reg, T_SUIT), (-.60, ytrou-.06, -.25), (.60, Y['neck']+.12, .25), .0017, 650, CLOTH, keep_out=False))
    regions['suit'] = suit_reg
    # ------------------------------------------------------------------ trousers, knee pads
    def trou_t(p):
        t = np.minimum(k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); loose = .0026*ss(.10, .55, t)*ss(1.75, 1.35, t)
        crease = .0009*np.sin(t*60+noise(p*1000, 11., 4)*2)*ss(.3, .8, t)*ss(1.7, 1.2, t)
        return T_TROU+loose+crease
    trousers = k.layer(trou_reg, trou_t)
    kn = k.bone('calf_L')
    def pad_f(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; c = kn+V(0, .010, .040); e = length((q-c)*V(1/.055, 1/.070, 1/.06))
        b = f(p); return np.maximum.reduce([b-T_TROU-.0100, e-1., -(q[:, 2]-kn[2]+.005)])
    parts.append(k.part('trousers', Union([trousers, Fn(pad_f)], k=.002), (-.32, yboot-.05, -.20), (.32, ytrou+.02, .20), .0019, 1800, FABRIC, keep_out=False))
    regions['trousers'] = trou_reg
    # ------------------------------------------------------------------ boots: soft, laced to mid-calf, thin rubber sole
    def boot_f(p):
        y = p[:, 1]; b = f(p); shell = np.maximum(b-.0036-.0012*ss(yboot-.025, yboot, y), boot_reg(p))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .012), p[:, 2]])-.0050, y-.012, -y-.0004])
        q = np.c_[np.abs(p[:, 0]), y, p[:, 2]]; lace = np.full(len(p), 1.); fx = abs(k.bone('foot_L')[0])
        for i in range(7):                                    # crossed laces up the front, from the instep to the cuff
            yl = Y['ankle']+.010+i*.022; lace = np.minimum(lace, np.maximum.reduce([np.abs(b-.0052)-.0016, np.abs(q[:, 1]-yl-.35*(q[:, 0]-fx))-.0018, np.abs(q[:, 0]-fx)-.020, -p[:, 2]+J['ankle'][2]]))
        return np.minimum.reduce([shell, sole, lace])
    parts.append(k.part('boots', Fn(boot_f), (-.25, -.005, -.12), (.25, yboot+.02, .26), .0015, 950, LEATHER, keep_out=False))
    regions['boots'] = boot_reg
    # ------------------------------------------------------------------ resin climbing gloves cuffed to mid-forearm
    def glove_t(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); cuff = .0022*ss(1.52, 1.44, t)
        return T_GLOVE+cuff
    gloves = k.layer(glove_reg, glove_t)
    parts.append(k.part('gloves', gloves, (-.80, Y['crotch']-.40, -.25), (.80, Y['shoulder'], .38), .0011, 1300, LEATHER, keep_out=False))
    regions['gloves'] = glove_reg
    # ------------------------------------------------------------------ harness: waist belt, leg loops, shoulder straps, chest strap, belay ring
    trou_out = lambda p: f(p)-trou_t(p)-.0002
    jack_out = lambda p: f(p)-jack_t(p)-.0002
    ybelt = Y['navel']+.004
    def belt_f(p):
        b = np.where(p[:, 1] > ytrou+.004, f(p)-T_SUIT, trou_out(p)); b = np.minimum(b, trou_out(p))
        return np.maximum.reduce([b-.0062, np.abs(p[:, 1]-ybelt)-.021, np.abs(p[:, 0])-.30])
    def legloop_f(p):
        out = np.full(len(p), 1.)
        for s in (1, -1):
            t, d = k.leg_t(p, s); side = p[:, 0]*s > .0
            out = np.minimum(out, np.where(side, np.maximum.reduce([trou_out(p)-.0058, np.abs(t-.17)*.40-.012, d-.12]), 1.))
        return out
    fz = lambda x, y: k.front_z(x, y); bz = lambda x, y: k.back_z(x, y); ysh = Y['shoulder']
    straps = []
    for sx in (1, -1):
        pts = [(sx*.075, ybelt+.01, fz(sx*.075, ybelt+.01)), (sx*.080, Y['chest']-.04, fz(sx*.08, Y['chest']-.04)), (sx*.085, ysh-.02, fz(sx*.085, ysh-.02)), (sx*.090, ysh+.035, 0.),
               (sx*.080, ysh-.03, bz(sx*.08, ysh-.03)), (sx*.050, Y['chest']-.10, bz(sx*.05, Y['chest']-.10)), (sx*.065, ybelt+.01, bz(sx*.065, ybelt+.01))]
        straps.append(k.path(pts, 80, .006, field=Fn(jack_out)))
    chest = k.path([(-.09, Y['chest']-.035, fz(-.09, Y['chest']-.035)), (0, Y['chest']-.035, fz(0, Y['chest']-.035)), (.09, Y['chest']-.035, fz(.09, Y['chest']-.035))], 30, .006, field=Fn(jack_out))
    def straps_f(p):
        b = np.minimum(jack_out(p), trou_out(p)); out = np.full(len(p), 1.)
        for P_ in straps+[chest]:
            d, _ = _seg_dist(p, P_); out = np.minimum(out, np.maximum(b-.0056, d-.0115))
        return out
    belay_c = project(Fn(trou_out), np.array([[0., ybelt-.045, fz(0., ybelt-.045)]]), .010)[0]
    belay = k.ring(belay_c, V(1, 0, .2), .016, .0032)
    parts.append(Part('harness', Union([Fn(belt_f), Fn(legloop_f), Fn(straps_f)], k=.0015), (-.40, Y['crotch']-.12, -.20), (.40, ysh+.07, .22), .0013, 1500, LEATHER,
                      keep=None))
    # ------------------------------------------------------------------ the two spoked brass reels on the hips, wound with bell-rope; a bell on each line end
    yr = Y['hip']-.015; metal = []; rope = []; bells = []
    for sx in (1, -1):
        xs = k.side_x(yr, 0.); ax = nrm(V(sx, 0, .18*sx*0+.12)); c = V(sx*(xs+.030+.004), yr, .012)+ax*.035
        for e in (-.031, .031):                                # two flanges: a rim, five spokes, a hub
            fc = c+ax*e; metal.append(k.ring(fc, ax, .084, .0048))
            u = nrm(np.cross(ax, V(0, 1, 0))); v = np.cross(ax, u)
            for i in range(5):
                a = i*2*np.pi/5+.3; dvec = u*np.cos(a)+v*np.sin(a); metal.append(Capsule(fc+dvec*.018, fc+dvec*.082, .0042, .0034))
        metal.append(k.cyl(c-ax*.040, c+ax*.046, .019, .016))     # hub and axle
        metal.append(Capsule(c+ax*.046+V(0, .050, 0), c+ax*.060+V(0, .050, 0), .0065, .0060))   # crank knob on the outer flange
        metal.append(Capsule(c+ax*.040, c+ax*.046+V(0, .050, 0), .0040, .0040))
        metal.append(RBox(c-ax*.040+V(0, .02, 0), (.006, .045, .020), .003, k.frame(ax)))           # bracket to the belt
        rope.append(k.cyl(c-ax*.027, c+ax*.027, .058, .054))                                      # the wound rope
        # the free end: a short loop of line down from the drum to the bell's handle, the bell hanging mouth down
        bt = c+ax*.012+V(0, -.062, .010); bh = bt+V(0, -.050, .004)
        rope.append(Capsule(bt, bh+V(0, .004, 0), .0058, .0058))
        top = bh+V(0, -.004, 0); a_ = top+V(0, -.090, 0)
        bells.append(_Rev(a_, top, [0., .06, .20, .45, .70, .88, 1.], [.041, .040, .032, .026, .024, .020, .008], .0036))
        bells.append(Capsule(top, top+V(0, -.015, 0), .0075, .0065))                             # handle stub where the line ties on
        bells.append(Sphere(a_+V(0, .016, 0), .0085)); bells.append(Capsule(a_+V(0, .016, 0), a_+V(0, .07, 0), .0022, .0022))   # clapper
        bells.append(k.ring(a_+V(0, .004, 0), V(0, 1, 0), .0405, .0038))                          # thick sound bow at the lip
    regions_lo = np.array([-.42, Y['crotch']-.30, -.20]); regions_hi = np.array([.42, yr+.12, .25])
    parts.append(Part('reels', Union(metal, k=.002), regions_lo, regions_hi, .0011, 1200, METAL, rigid='pelvis'))
    parts.append(Part('rope', Union(rope, k=.002), regions_lo, regions_hi, .0014, 350, ROPE, rigid='pelvis'))
    parts.append(Part('bells', Union(bells+[belay], k=.0015), regions_lo, regions_hi, .0010, 700, METAL, rigid='pelvis'))
    # ------------------------------------------------------------------ goggles pushed up into the curls
    hc = k.from_head_mm(V(0, 64, 96)); hn = nrm(k.from_head_mm(V(0, 64, 96))-k.from_head_mm(V(0, 30, 0)))
    up_ = nrm(np.cross(hn, V(1, 0, 0))*-1); gg = []; gl_ = []
    for sx in (1, -1):
        c0 = k.from_head_mm(V(sx*33, 66, 86)); n0 = nrm(c0-k.from_head_mm(V(sx*10, 20, 0))); c0 = c0+n0*.012
        gg.append(k.cyl(c0-n0*.007, c0+n0*.009, .022, .019)); gg.append(k.ring(c0+n0*.009, n0, .0200, .0030)); gl_.append((c0, n0))
    bridge = Capsule(k.from_head_mm(V(-14, 67, 98))+hn*.012, k.from_head_mm(V(14, 67, 98))+hn*.012, .0040, .0040)
    def strap_f(p):
        q = k.head_mm(p); yy = q[:, 1]-(64-.30*np.clip(-q[:, 2], 0, None)); b = f(p)
        return np.maximum.reduce([b-.0195, np.abs(yy)-11., -q[:, 2]-40., np.abs(q[:, 0])-95.])
    glo = k.from_head_mm(V(-110, -10, -60)); ghi = k.from_head_mm(V(110, 120, 140))
    parts.append(Part('goggles', Union(gg+[bridge, Fn(strap_f)], k=.0015), np.minimum(glo, ghi), np.maximum(glo, ghi), .0009, 1300, METAL, rigid='head'))
    info = dict(ybelt=ybelt, yjhem=yjhem, ytrou=ytrou, yboot=yboot, straps=straps+[chest], kn=kn, gog=gl_)
    def hair_press(q):                                                                       # the strap presses the curls to 15 mm, back to full height 6 mm past its edges
        yy = q[:, 1]-(64-.30*np.clip(-q[:, 2], 0, None))
        band = ss(17., 11., np.abs(yy))*ss(-46., -40., q[:, 2])*ss(101., 95., np.abs(q[:, 0]))
        return np.where(band > 0, 15.+(1-band)*40., np.inf)
    info['hair_press'] = hair_press
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .5, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1, k2, k3 = g1[m], g2[m], g3[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'jacket':
                c, h, r = paint_material(FABRIC, C_['jacket'], p, Nm, seed=1)
                # patches: a few darker and lighter canvas squares sewn on, with running stitches round them
                ph = np.zeros(len(p)); pc = np.zeros((len(p), 3)); st = np.zeros(len(p))
                for (cx, cy_, cz, hw, hh, col) in ((-.10, info['yjhem']+.10, 1, .045, .035, 'patch1'), (.12, info['yjhem']+.16, -1, .05, .04, 'patch2'),
                                                   (.30, info['yjhem']+.22, 0, .035, .03, 'patch1'), (-.05, info['yjhem']+.26, -1, .04, .05, 'patch2')):
                    side = (np.sign(z) == cz) if cz != 0 else (x > .2)
                    d = np.maximum(np.abs(x-cx)/hw, np.abs(y-cy_)/hh); inside = ss(1.02, .98, d)*side; ph = np.maximum(ph, inside); pc[inside > .5] = C_[col]
                    st = np.maximum(st, gs((d-.93)/.015, 1)*side*(np.sin((x+y)*1300) > .3))
                c = c*(1-ph[:, None])+pc*(.85+.1*k2[:, None])*ph[:, None]; c = c*(1-st[:, None])+C_['thread']*st[:, None]
                # chest pockets with flaps, the placket, wear on the elbows and cuffs
                pk = ss(1.02, .97, np.maximum(np.abs(np.abs(x)-.075)/.035, np.abs(y-(info['yjhem']+.235))/.030))*(z > 0)
                flap = gs((y-(info['yjhem']+.262))/.004, 1)*ss(.115, .110, np.abs(np.abs(x)-.075)+.075)*(z > 0)
                plk = gs(x/.010, 1)*(z > 0); btn = (gs(x/.004, 1)*(np.sin(y*2*np.pi/.055) > .93))*(z > 0)
                wear = np.clip(.4*k2+.6*ss(.2, .8, k1)*0, 0, 1)
                c = c*(1-.15*pk[:, None])*(1-.25*flap[:, None]); c = c*(1-btn[:, None])+C_['brass']*btn[:, None]
                C[m] = c; H[m] = h+ph*.15e-3-st*.08e-3+pk*.10e-3-flap*.15e-3+plk*.05e-3+btn*.3e-3; R[m] = r-.25*btn
            elif nm == 'suit':
                c, h, r = paint_material(CLOTH, C_['suit'], p, Nm, seed=2); C[m] = c; H[m] = h+.02e-3*np.sin(y*900); R[m] = r
            elif nm == 'trousers':
                c, h, r = paint_material(FABRIC, C_['trousers'], p, Nm, seed=3)
                pad = (body(p) > .0075).astype(float); pc, ph, pr = paint_material(LEATHER, C_['pad'], p, Nm, wear=.5, seed=4)
                seam = gs((np.abs(x)-.0)/.003, 1)*.0+gs(np.abs(np.abs(x)-np.abs(info['kn'][0]))-.0, 1)*0
                dirt = (ss(.4, .8, k2)*.25+ss(info['yboot']+.12, info['yboot'], y)*.3)
                c = c*.80*(1-.3*dirt[:, None])
                oseam = ss(.93, .98, np.abs(Nm[:, 0]))*(y < info['ytrou'])                                 # outer leg seams, double stitched
                st2 = oseam*(np.sin(y*1400.) > .2); c = c*(1-.35*oseam[:, None])*(1-.25*st2[:, None])
                fold = .5+.5*np.sin(y*120.+3.*noise(q, 30., 12)); c = c*(.92+.08*fold[:, None])
                h = h-.12e-3*oseam+.08e-3*fold
                C[m] = c*(1-pad[:, None])+pc*pad[:, None]; H[m] = h*(1-pad)+ph*pad; R[m] = r*(1-pad)+pr*pad
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, C_['boot'], p, Nm, wear=.5, seed=5); sole = ss(.014, .010, y)
                lace = (body(p) > .0048).astype(float)*(y > .02)*(Nm[:, 2] > .3); c = c*(1-sole[:, None])+lin('#2a2624')*sole[:, None]; c = c*(1-lace[:, None])+C_['rope']*.8*lace[:, None]
                C[m] = c; H[m] = h; R[m] = r+.2*sole
            elif nm == 'gloves':
                c, h, r = paint_material(LEATHER, C_['glove'], p, Nm, wear=.2, seed=6)
                tack = np.clip(.5+.7*fbm(q, 3.), 0, 1); burn = ss(.3, .7, noise(q, 8., 9))*.25
                C[m] = c*(.85+.2*tack[:, None])*(1+burn[:, None]*V(.4, .25, .1)); H[m] = h+.02e-3*tack; R[m] = .30-.12*tack+.2*burn     # resin: tacky, darker, shinier
            elif nm == 'harness':
                c, h, r = paint_material(LEATHER, C_['harness'], p, Nm, wear=.55, seed=7)
                st = 0*y
                for P_ in info['straps']:
                    d, _ = _seg_dist(p, P_); st = np.maximum(st, gs((d-.0085)/.0008, 1))
                stitch = st*(np.sin((x+y+z)*1500) > .2); C[m] = c*(1-.4*stitch[:, None]); H[m] = h-stitch*.08e-3; R[m] = r
            elif nm in ('reels', 'bells'):
                hi = np.clip(.55+.5*k1+.3*Nm[:, 1], 0, 1); verd = np.clip(fbm(q, 3.)*1.3-.55, 0, 1)*(1-hi*.6)
                c = C_['brass']*(.80+.35*hi[:, None]); c = c*(1-verd[:, None])+lin('#5e8a74')*verd[:, None]
                C[m] = c; H[m] = .01e-3*k3; R[m] = .22+.30*verd+.12*(1-hi)
            elif nm == 'rope':
                tw = np.sin((q[:, 0]*1.3+q[:, 1]*.2+q[:, 2]*.2)*1.6+np.arctan2(q[:, 1], q[:, 2])*3)
                C[m] = C_['rope']*(.82+.18*tw[:, None])*(1+.08*k2[:, None]); H[m] = .20e-3*np.abs(tw); R[m] = .55-.1*tw     # waxed: a little shine
            elif nm == 'goggles':
                lens = np.zeros(len(p))
                for c0, n0 in info['gog']: lens = np.maximum(lens, ss(.0170, .0155, length(np.cross(p-c0, n0[None])))*((p-c0)@n0 > .006))
                strap = (body(p) < .0205).astype(float)*(1-lens)
                hi = np.clip(.5+.5*k1, 0, 1); c = C_['brass']*(.8+.3*hi[:, None])
                c = c*(1-lens[:, None])+C_['lens']*lens[:, None]; c = c*(1-strap[:, None])+lin('#4a3424')*strap[:, None]
                C[m] = c; H[m] = .005e-3*k3; R[m] = np.where(lens > .5, .05, np.where(strap > .5, .6, .25))
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
