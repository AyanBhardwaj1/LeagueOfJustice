"""Velvet Hammer (slot 16, the thunder fighter): Dolores Quinn's signature costume "One More Round".

A knee-length claret velvet ring robe, wrapped and tied, with a satin shawl collar rolling from the back of the neck down
to the waist, a satin sash knotted on her left hip with two hanging ends, VELVET HAMMER stitched in faded gold across
the back; a thick white towel round her neck; a black vest top in the robe's V; knee supports under the hem; old
high-laced boxing boots with rolled white socks; boxer's hand wraps; reading glasses pushed up on her silver curls; and
her father's pile maul: a 110 cm oak haft wrapped in old boxing tape with an iron butt cap, and a brass steam-piston
head set across it (a ribbed cylinder 45 x 21 cm with three flange rings, a piston rod and striking face at one end, a
pressure gauge and a steam valve). Never a short square hammer, no cape, no helmet.

Palette (docs/art/fighters/velvet_hammer.md): velvet #5c1426, black #141214, brass #b08a3c, tape #3a0e18, wraps and
towel #e8e2d6, boots #c8c2b8, signal #a0505f. Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, CLOTH, RUBBER, HAIRVOL, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, Fn, Union, Capsule, Cut, RBox, Sphere
from limbs import Torso
from facepaint import noise, fbm

PAL = dict(velvet='#5c1426', satin='#6e1a30', black='#141214', brass='#b08a3c', tape='#3a0e18', wrap='#e8e2d6', towel='#e8e2d6',
           boot='#c8c2b8', sock='#e6e2da', gold='#b89a4e', oak='#8a5a32', iron='#2e2c2a', glasses='#6a5a4a', knee='#2a2a2c')

def drape(f, y0, y1, zc, NT=120, NY=48):
    """Radius table of cloth hanging round the body between y0 (hem) and y1 (top): rays marched in to the body, then the
    running maximum from the top down (cloth falls straight below the widest point) and hollows bridged round the curve."""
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

GLYPH = {'V': [(0, 1, .5, 0), (.5, 0, 1, 1)], 'E': [(0, 0, 0, 1), (0, 1, 1, 1), (0, .5, .8, .5), (0, 0, 1, 0)], 'L': [(0, 1, 0, 0), (0, 0, 1, 0)],
         'T': [(0, 1, 1, 1), (.5, 1, .5, 0)], 'H': [(0, 0, 0, 1), (1, 0, 1, 1), (0, .5, 1, .5)], 'A': [(0, 0, .5, 1), (.5, 1, 1, 0), (.22, .42, .78, .42)],
         'M': [(0, 0, 0, 1), (0, 1, .5, .45), (.5, .45, 1, 1), (1, 1, 1, 0)],
         'R': [(0, 0, 0, 1), (0, 1, .7, 1), (.7, 1, 1, .82), (1, .82, .7, .55), (.7, .55, 0, .55), (.45, .55, 1, 0)]}
def letters(u, v, h=.048, w=.032, gap=.044, lead=.066):
    """Distance (metres) to the strokes of VELVET over HAMMER, centred on u = 0, the first line's base at v = 0."""
    d = np.full(len(u), 9.)
    for line, v0 in (('VELVET', 0.), ('HAMMER', -lead)):
        u0 = -(len(line)*gap-(gap-w))/2
        for i, ch in enumerate(line):
            ox = u0+i*gap
            for x0, y0, x1, y1 in GLYPH[ch]:
                ax, ay, bx, by = ox+x0*w, v0+y0*h, ox+x1*w, v0+y1*h; dx, dy = bx-ax, by-ay
                t = np.clip(((u-ax)*dx+(v-ay)*dy)/max(dx*dx+dy*dy, 1e-12), 0, 1); d = np.minimum(d, np.hypot(u-ax-t*dx, v-ay-t*dy))
    return d

def rint(a, b, r):
    """Intersection of two distance fields, the edge rounded to radius r."""
    qa, qb = a+r, b+r
    return np.hypot(np.maximum(qa, 0), np.maximum(qb, 0))+np.minimum(np.maximum(qa, qb), 0)-r

def hand_frame_R(B):
    """Right-hand frame: fingers, back of the hand, true thumb side (columns)."""
    Rh = B['hand'][3]; M = np.diag([-1., 1., 1.]); return M@Rh[:, 0], M@Rh[:, 1], M@Rh[:, 2]

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82
    parts = []; regions = {}
    def hands_far(p):                                         # negative near the forearms and hands: the skirt region never takes them
        o = np.full(len(p), 1.)
        for sd in ('L', 'R'):
            el, wr = k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el); d, _ = _seg_dist(p, np.array([el, wr+fd*.20])); o = np.minimum(o, d-.07)
        return o
    ys = Y['shoulder']; yw = Y['waist']-.010; yknee = Y['knee']; zc = float(J['hip'][2])
    fz = lambda x, y: k.front_z(x, y); bz = lambda x, y: k.back_z(x, y)
    # ================================================================== robe, top half: wrapped bodice and long sleeves, open in a V at the front
    T_VEST, T_ROBE = .0018, .0058
    vw = lambda y: .018+.070*ss(yw, Y['chest']+.06, y)
    def vgap(p):                                              # > 0 inside the V opening between the collar's edges (front only)
        y = p[:, 1]; return np.where(p[:, 2] > 0, vw(y)-np.abs(p[:, 0]+.010*ss(Y['chest'], yw, y)), -1.)
    tor = k.torso(bottom=yw-.04, neck_mm=-128., armhole=1.04); slv = k.sleeves(0., 1.78)
    robe_reg = lambda p: np.minimum(np.maximum(tor(p), vgap(p)), slv(p))
    def robe_t(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); arm = np.abs(p[:, 0]) > abs(k.bone('upperarm_L')[0])-.01
        loose = arm*(.004*ss(.2, 1.0, t)+.008*ss(1.2, 1.75, t)); cuff = arm*.0035*ss(1.58, 1.62, t)
        fold = .0012*np.sin(p[:, 1]*70+3*noise(p*1000, 40., 2))*(~arm)*ss(Y['chest'], yw, p[:, 1])
        return T_ROBE+loose+cuff+fold
    robe = k.layer(robe_reg, robe_t)
    parts.append(k.part('robe', robe, (-.70, yw-.06, -.26), (.70, Y['neck']+.10, .26), .0021, 2300, CLOTH, keep_out=False))
    regions['robe'] = robe_reg
    robe_out = lambda p: np.maximum(f(p)-robe_t(p), robe_reg(p))
    vest_t = k.torso(bottom=yw-.06, neck_mm=-190., armhole=.95)         # the vest top: only the strip that shows in the V, a little wider than it
    vest_reg = lambda p: np.maximum(vest_t(p), np.where(p[:, 2] > 0, -(vgap(p)+.015), 1.))
    parts.append(k.part('vest', k.layer(vest_reg, T_VEST), (-.25, yw-.06, -.05), (.25, Y['neck']+.04, .26), .0018, 400, CLOTH, keep_out=False))
    regions['vest'] = vest_reg
    # ================================================================== robe skirt: waist to knee, wrapped right over left, parting a little at the hem
    y0 = yknee-.005
    def half_w(yy):                                           # the body's half width at height yy, walking out from the middle (never the arm)
        xs = np.linspace(0, .40, 200); v = f(np.c_[xs, np.full(200, yy), np.full(200, zc)]); i = np.argmax(v > 0); return float(xs[max(i, 1)])
    yh = Y['hip']; yc_ = Y['crotch']
    lv = [(y0-.03, half_w(yc_)+.070, fz(0, yh)+.070, bz(0, yh)-.075, 2.1), (yc_-.04, half_w(yc_)+.045, fz(0, yh)+.045, bz(0, yh)-.050, 2.2),
          (yh, half_w(yh)+.020, fz(0, yh)+.022, bz(0, yh)-.024, 2.3), (yw+.04, half_w(yw+.04)+.012, fz(0, yw+.04)+.014, bz(0, yw+.04)-.014, 2.3)]
    for i in (2, 1, 0):                                       # never narrower going down
        a_, b_ = list(lv[i]), lv[i+1]; a_[1] = max(a_[1], b_[1]+.006); a_[2] = max(a_[2], b_[2]+.006); a_[3] = min(a_[3], b_[3]-.006); lv[i] = tuple(a_)
    bell = Torso(lv)
    OV = .28                                                  # the overlapping front edge, on her left of centre
    def skirt_geo(p):
        x, y, z = p[:, 0], np.clip(p[:, 1], lv[0][0], lv[-1][0]), p[:, 2]; Rk, zc_ = bell.R(y, np.arctan2(x, p[:, 2]-bell.sec(y)[1:3].mean(0)))
        th = np.arctan2(x, z-zc_); rr = np.hypot(x, z-zc_)
        return th, rr, Rk+.005*ss(OV+.03, OV-.03, th)*ss(-1.2, -1.0, th)     # the outer panel stands a little proud
    TS = .0060
    def skirt_f(p):                                           # solid: a filled bell round the thighs, heavy soft folds, the wrap's edge a raised step
        th, rr, Rk = skirt_geo(p); y = p[:, 1]; dn = ss(yw, y0, y)
        fold = dn*(.007*np.sin(th*8.+1.1+.7*np.sin(y*9.))+.0025*np.sin(th*19.+y*7.))
        u = rr-Rk-TS-fold
        hem = y0+.010*np.sin(th*3+.5)+.006*np.sin(th*8.+1.1)*dn
        u = rint(u, hem-y, .008)
        return np.maximum(u, y-yw-.01)
    parts.append(k.part('skirt', Fn(skirt_f), (-.52, y0-.03, -.46), (.52, yw+.02, .46), .0024, 1900, CLOTH, keep_out=False, weights=lambda v: k.skirt_weights(v, stiff=.5)))
    regions['skirt'] = lambda p: np.maximum.reduce([p[:, 1]-yw, (y0+.03)-p[:, 1], np.abs(p[:, 0])-.40, -hands_far(p)])
    # ================================================================== shawl collar: a thick satin roll along the V and round the back of the neck
    yv = yw+.02
    def vx(y, s): return s*(vw(y)+.010)-.010*ss(Y['chest'], yw, y)
    side_pts = lambda s: [(vx(y, s), y, fz(vx(y, s), y)) for y in np.linspace(yv, Y['chest']+.07, 7)]
    neck_back = [(.075, Y['neck']-.005, fz(.075, Y['neck']-.01)*.4), (.05, Y['neck']+.005, bz(.05, Y['neck']+.005)), (0, Y['neck']+.008, bz(0, Y['neck']+.008)),
                 (-.05, Y['neck']+.005, bz(-.05, Y['neck']+.005)), (-.075, Y['neck']-.005, fz(-.075, Y['neck']-.01)*.4)]
    CP = k.path(side_pts(1)+neck_back+side_pts(-1)[::-1], 120, .004, field=Fn(robe_out))
    def collar_f(p):
        d, t = _seg_dist(p, CP); e = np.minimum(t, 1-t); w = .020+.030*ss(.05, .30, e); b = robe_out(p)
        roll = .0060*np.sqrt(np.clip(1-(d/np.maximum(w, 1e-4))**2, 0, 1)); return rint(b-.0040-roll-.004*ss(.2, .45, e), d-w, .004)
    parts.append(Part('collar', Fn(collar_f), CP.min(0)-.07, CP.max(0)+.07, .0016, 800, CLOTH, keep=None))
    # ================================================================== sash: satin, round the waist, knotted on her left hip, two ends hanging
    yb = yw-.012
    def sash_f(p):
        th, rr, Rk = skirt_geo(np.c_[p[:, 0], np.maximum(p[:, 1], yw-.03), p[:, 2]]); b = np.minimum(rr-Rk-TS, np.maximum(f(p)-robe_t(p), np.abs(p[:, 0])-.21))      # the waist only, never the hanging hands
        return rint(b-.0085, np.abs(p[:, 1]-yb)-.026, .005)
    kc = project(Fn(robe_out), np.array([[.13, yb, fz(.13, yb)]]), .016)[0]
    knot = Union([Sphere(kc, .021), Capsule(kc+V(-.030, .004, -.01), kc+V(.030, -.004, .004), .014, .012)], k=.008)
    ends = []
    for dx_, ln, sw in ((-.008, .30, -.02), (.020, .24, .025)):
        a_ = kc+V(dx_, -.010, .004); b_ = a_+V(sw, -ln, .02); ends.append(_poly([a_, (a_+b_)/2+V(0, 0, .012), b_], 20))
    def ends_f(p):
        out = np.full(len(p), 1.)
        for P_ in ends:
            d, t = _seg_dist(p, P_); w = .024+.010*t; q = p-P_[np.clip((t*(len(P_)-1)).astype(int), 0, len(P_)-1)]
            out = np.minimum(out, rint(np.abs(q[:, 2])-.0050, np.hypot(q[:, 0], q[:, 1])-w, .004))
        return out
    parts.append(Part('sash', Union([Fn(sash_f), knot, Fn(ends_f)], k=.004), (-.52, yb-.36, -.46), (.52, yb+.05, .46), .0017, 900, CLOTH, keep=None))
    # ================================================================== towel round the neck, ends hanging inside the collar
    TP = k.path([(.085, Y['chest']-.02, fz(.085, Y['chest']-.02)), (.095, ys-.02, fz(.095, ys-.02)), (.10, ys+.040, .0), (.06, Y['neck']+.02, bz(.06, Y['neck']+.02)),
                 (0, Y['neck']+.025, bz(0, Y['neck']+.025)), (-.06, Y['neck']+.02, bz(-.06, Y['neck']+.02)), (-.10, ys+.040, .0), (-.095, ys-.02, fz(-.095, ys-.02)),
                 (-.085, Y['chest']-.05, fz(-.085, Y['chest']-.05))], 120, .022, field=Fn(lambda p: np.minimum(robe_out(p), collar_f(p))))
    def towel_f(p):
        d, t = _seg_dist(p, TP); fl = .0025*np.sin(t*160.)                                       # a thick soft roll, a little squashed
        return d-(.024-.006*ss(.15, 0., t)-.006*ss(.85, 1., t))+fl
    parts.append(Part('towel', Fn(towel_f), TP.min(0)-.05, TP.max(0)+.05, .0018, 1100, FABRIC, keep=lambda p: f(p) > -.002))
    # ================================================================== knee supports, boxing boots with rolled socks
    def knee_reg(p):
        out = np.full(len(p), 1.)
        for s in (1, -1):
            t = k.leg_t(p, s)[0]; out = np.minimum(out, np.where(p[:, 0]*s > 0, np.maximum(.93-t, t-1.10)*.3, 1.))
        return out
    parts.append(k.part('knees', k.layer(knee_reg, .0040), (-.30, yknee-.12, -.18), (.30, yknee+.12, .20), .0019, 400, CLOTH, keep_out=False))
    regions['knees'] = knee_reg
    yboot = Y['ankle']+.150; boot_reg = k.feet(top=yboot); fx = abs(k.bone('foot_L')[0])
    def boot_f(p):
        y = p[:, 1]; b = f(p); shell = np.maximum(b-.0040-.0010*ss(yboot-.02, yboot, y), boot_reg(p))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .014), p[:, 2]])-.0060, y-.014, -y-.0004])
        q = np.c_[np.abs(p[:, 0]), y, p[:, 2]]; lace = np.full(len(p), 1.)
        for i in range(8):
            yl = Y['ankle']+.006+i*.018; lace = np.minimum(lace, np.maximum.reduce([np.abs(b-.0056)-.0015, np.abs(q[:, 1]-yl-.38*np.abs(q[:, 0]-fx))-.0016, np.abs(q[:, 0]-fx)-.018, -p[:, 2]+J['ankle'][2]]))
        sock = np.maximum(np.abs(b-.0060-.0030*gs((y-yboot-.010)/.008, 1))-.0030, np.abs(y-yboot-.012)-.014)
        return np.minimum.reduce([shell, sole, lace, sock])
    parts.append(k.part('boots', Fn(boot_f), (-.25, -.005, -.13), (.25, yboot+.04, .27), .0015, 900, LEATHER, keep_out=False))
    regions['boots'] = boot_reg
    # ================================================================== hand wraps: over the knuckles, the palm and the wrist; the fingers free
    def wrap_side(p, s):
        sd = 'L' if s > 0 else 'R'; Rh = B['hand'][3]; Mx = np.diag([s, 1., 1.]); hx = Mx@Rh[:, 0]; w0 = k.bone('hand_'+sd)
        kn = np.mean([Mx@(Rh@B['hand'][1][g][0]) for g in ('index', 'middle', 'ring', 'pinky')], 0); xh = (p-w0)@hx
        t, d = k.arm_t(p, s); onside = p[:, 0]*s > .1
        r = np.maximum(-.060-xh, xh-(kn@hx+.016)); return np.where(onside & (d < .14), r*.5, 1.)
    wrap_reg = lambda p: np.minimum(wrap_side(p, 1), wrap_side(p, -1))
    def wrap_t(p): return .0024+.0010*(np.sin((p[:, 0]+p[:, 1]*1.4+p[:, 2])*2*np.pi/.022) > .55)    # the edge of each turn
    parts.append(k.part('wraps', k.layer(wrap_reg, wrap_t), (-.80, Y['crotch']-.25, -.15), (.80, Y['chest'], .35), .0011, 900, FABRIC, keep_out=False))
    regions['wraps'] = wrap_reg
    # ================================================================== short tight set curls, silver, over the sheet's scalp cap
    Fc = B['face']; hbase = Fc.base if hasattr(Fc, 'base') else Fc.field; hs = k.hd.s/1000.
    def curls_mm(q):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        line = np.interp(z, [-120., -60., 0., 50., 90.], [-62., -40., -8., 22., 34.])                   # the hairline: nape, behind the ears, temples, forehead
        th = 6.+3.*ss(0., 80., y)
        cell = 1.8*(np.sin(x*.62+1.3*np.sin(y*.21))*np.sin(y*.62+1.1*np.sin(z*.23))*np.sin(z*.62+1.2*np.sin(x*.19)))
        sh = hbase(q)-th-cell
        return rint(sh, line-y, 5.)
    curls = Fn(lambda p: curls_mm(k.head_mm(p))*hs)
    clo, chi = k.from_head_mm(V(-120, -80, -140)), k.from_head_mm(V(120, 150, 130))
    parts.append(Part('curls', curls, np.minimum(clo, chi), np.maximum(clo, chi), .0013, 1700, HAIRVOL, rigid='head'))
    # ================================================================== reading glasses pushed up on her curls, the arms going back into the hair
    hfield = Fn(lambda p: (hbase(k.head_mm(p))-14.)*hs)
    g = []; lens = []; lc = []
    for sx in (1, -1):
        c0 = project(hfield, k.from_head_mm(V(sx*31, 74, 120))[None], .0045)[0]; n0 = k.from_head_mm(V(sx*31, 74, 120))-k.from_head_mm(V(sx*20, 40, 0)); n0 = nrm(n0)
        e = 2e-4; gr = np.array([float(hfield((c0+d)[None])[0]-hfield((c0-d)[None])[0]) for d in np.eye(3)*e]); n0 = nrm(gr)
        g.append(k.ring(c0, n0, .0185, .0021)); lens.append(k.cyl(c0-n0*.0009, c0+n0*.0009, .0175, .0175)); lc.append((c0, n0))
        arm = k.path([k.from_head_mm(V(sx*52, 72, 108)), k.from_head_mm(V(sx*70, 56, 60)), k.from_head_mm(V(sx*80, 36, 0)), k.from_head_mm(V(sx*80, 22, -40))], 20, .0005, field=hfield)
        g.append(Fn((lambda P_: lambda p: _seg_dist(p, P_)[0]-.0016)(arm), arm.min(0)-.01, arm.max(0)+.01))
    br = k.path([lc[1][0]+nrm(lc[0][0]-lc[1][0])*.0185, (lc[0][0]+lc[1][0])/2+(lc[0][1]+lc[1][1])*.002, lc[0][0]-nrm(lc[0][0]-lc[1][0])*.0185], 8, .002, field=hfield)
    g.append(Fn(lambda p: _seg_dist(p, br)[0]-.0018))
    glo = k.from_head_mm(V(-110, 0, -60)); ghi = k.from_head_mm(V(110, 140, 150))
    parts.append(Part('glasses', Union(g+lens, k=.001), np.minimum(glo, ghi)-.03, np.maximum(glo, ghi)+.03, .0006, 500, METAL, rigid='head'))
    # ================================================================== the pile maul in her right hand
    fing, back, thumb = hand_frame_R(B); fing = nrm(fing); back = nrm(back-fing*(back@fing)); up = nrm(np.cross(fing, back)); up = up if up@thumb > 0 else -up
    grip = k.bone('hand_R')+fing*.050*sc-back*.022*sc
    up = nrm(up+V(-.12, 0, .03)); butt = grip-up*.26; top = butt+up*1.10   # the haft: 110 cm, her fist 36 cm up it, leaning out from her shoulder
    hx_ = nrm(fing-up*(fing@up)); vv = nrm(np.cross(hx_, up)); head_c = top+up*.062
    haft = Union([k.cyl(butt+up*.012, top+up*.03, .0170, .0160), k.cyl(butt-up*.004, butt+up*.045, .0205, .0190)], k=.002)   # oak haft, iron butt cap
    L2 = .185; RH = .086; a_ = head_c-hx_*L2; b_ = head_c+hx_*L2
    head = [k.cyl(a_+hx_*.03, b_-hx_*.06, RH*.86, RH*.80)]                                     # the cylinder body
    for e in (.10, .50, .86): head.append(k.cyl(a_+hx_*(2*L2*e-.012), a_+hx_*(2*L2*e+.012), RH, RH-.008))   # three flange rings
    for i in range(14):                                          # ribs along the body between the flanges
        u = i*2*np.pi/14; dvec = up*np.cos(u)+vv*np.sin(u); head.append(Capsule(a_+hx_*.07+dvec*RH*.86, b_-hx_*.10+dvec*RH*.86, .0062, .0062))
    head.append(k.cyl(a_-hx_*.012, a_+hx_*.035, RH*.92, RH*.86))                              # back cap
    head.append(k.cyl(b_-hx_*.07, b_+hx_*.05, .034, .032))                                    # piston rod
    head.append(k.cyl(b_+hx_*.045, b_+hx_*.085, .078, .072))                                  # striking face
    socket = k.cyl(head_c-up*.10, head_c-up*.040, .030, .028)                                 # the socket the haft goes into
    gauge_c = head_c+vv*(RH*.86+.022)-hx_*.07
    gauge = Union([k.cyl(gauge_c-vv*.022, gauge_c+vv*.010, .030, .027), k.cyl(head_c+vv*RH*.80-hx_*.07, gauge_c, .008, .008)], k=.003)
    valve = Union([k.cyl(head_c+up*RH*.80+hx_*.06, head_c+up*(RH+.035)+hx_*.06, .010, .010), k.ring(head_c+up*(RH+.040)+hx_*.06, up, .020, .0045)], k=.003)
    parts.append(Part('prop_maul_haft', haft, np.minimum(butt, top)-.06, np.maximum(butt, top)+.06, .0016, 250, LEATHER, rigid='hand_R'))
    hb = np.array([a_, b_, head_c+up*(RH+.06), head_c-up*.12, gauge_c+vv*.04])
    parts.append(Part('prop_maul_head', Union(head+[socket, gauge, valve], k=.003), hb.min(0)-.12, hb.max(0)+.12, .0018, 1800, METAL, rigid='hand_R'))
    info = dict(lens=lc, yw=yw, y0=y0, zc=zc, CP=CP, TP=TP, yboot=yboot, butt=butt, up=up, hx=hx_, vv=vv, gauge_c=gauge_c, ychest=Y['chest'])
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}
    def velvet(base, q):
        """Velvet albedo: deep pile, pressed darker where worn (the shader adds the bright grazing edge)."""
        k2 = fbm(q, 25.); crush = ss(.2, .8, fbm(q, 9., 2)*.5+.5)*.35
        return base*(.82+.10*k2[:, None])*(1-crush[:, None]*.4), .006e-3*noise(q, .6, 3), .78-.12*crush
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .5, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1, k2, k3 = g1[m], g2[m], g3[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm in ('robe', 'skirt'):
                c, h, r = velvet(C_['velvet'], q)
                if nm == 'robe':                                  # VELVET HAMMER couched in faded gold thread across the back, two lines
                    back = (z < -.03)*(Nm[:, 2] < -.2); d = letters(-x, y-(info['ychest']+.005))
                    strokes = ss(.0040, .0028, d)*back*(1-.6*ss(.6, .85, fbm(q, 5.)*.5+.5))              # worn letters
                    c = c*(1-strokes[:, None])+C_['gold']*.85*strokes[:, None]; h = h+strokes*.18e-3; r = np.where(strokes > .5, .45, r)
                else:
                    c = c*(1-.2*ss(info['y0']+.012, info['y0']+.002, y)[:, None])
                C[m] = c; H[m] = h; R[m] = r
            elif nm in ('collar', 'sash'):
                sheen = .5+.5*np.abs(Nm[:, 1]); C[m] = C_['satin']*(.75+.35*sheen[:, None])*(1+.06*k2[:, None])
                H[m] = .004e-3*k3+.05e-3*np.sin((x+y)*600)*(nm == 'sash'); R[m] = .28+.06*k2
            elif nm == 'vest':
                C[m], H[m], R[m] = paint_material(CLOTH, C_['black'], p, Nm, seed=2)
            elif nm == 'towel':
                loop = np.sin(q[:, 0]*2.2)*np.sin(q[:, 1]*2.2)*np.sin(q[:, 2]*2.2)
                C[m] = C_['towel']*(.85+.10*loop[:, None]+.08*k2[:, None]); H[m] = .08e-3*loop+.04e-3*k3; R[m] = .95
            elif nm == 'knees':
                c, h, r = paint_material(CLOTH, C_['knee'], p, Nm, seed=4); C[m] = c; H[m] = h+.04e-3*np.sin(y*1100); R[m] = r
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, C_['boot'], p, Nm, wear=.6, seed=5); grime = np.clip(.4*k2+.5*ss(.06, .0, y), 0, 1)
                sole = ss(.016, .011, y); sock = ss(info['yboot']-.004, info['yboot']+.002, y); lace = (body(p) > .0052).astype(float)*(y > .02)*(1-sock)
                c = c*(1-.35*grime[:, None])*V(1, .98, .95); c = c*(1-sole[:, None])+lin('#5a5652')*sole[:, None]; c = c*(1-sock[:, None])+C_['sock']*sock[:, None]
                c = c*(1-lace[:, None])+C_['wrap']*.75*lace[:, None]
                C[m] = c; H[m] = h+sock*.06e-3*np.sin(np.arctan2(x, z)*90); R[m] = r+.2*sock
            elif nm == 'wraps':
                turn = np.sin((x+y*1.4+z)*2*np.pi/.022); grey = np.clip(.3+.5*k2+.3*ss(.5, .9, noise(q, 6., 5)), 0, 1)
                C[m] = C_['wrap']*(.80+.08*turn[:, None])*(1-.28*grey[:, None]); H[m] = .03e-3*turn+.02e-3*k3; R[m] = .9
            elif nm == 'glasses':
                ln_ = np.zeros(len(p), bool)
                for c0, n0 in info['lens']: ln_ |= (length(np.cross(p-c0, n0[None])) < .0168) & (np.abs((p-c0)@n0) < .0012)
                C[m] = np.where(ln_[:, None], lin('#9aa6aa'), C_['glasses']*(1+.2*k1[:, None])); H[m] = 0; R[m] = np.where(ln_, .03, .3)
            elif nm == 'curls':
                c, h, r = paint_material(HAIRVOL, lin('#9a9a9e'), p, Nm, wear=nrm(V(0, -.3, -1.)))
                cell = np.sin(q[:, 0]*.62)*np.sin(q[:, 1]*.62)*np.sin(q[:, 2]*.62)
                C[m] = c*(.80+.22*cell[:, None]+.08*k2[:, None]); H[m] = h+.2e-3*cell; R[m] = r
            elif nm == 'prop_maul_haft':
                t = (p-info['butt'])@info['up']; cap = ss(.050, .042, t); wrapz = ss(.06, .07, t)*ss(1.10, 1.0, t)
                tape = np.sin(t*2*np.pi/.028+np.arctan2(x, z)); tc = C_['tape']*(.80+.15*tape[:, None])*(1+.15*k2[:, None])
                grain = np.sin(t*60+fbm(q, 4.)*6)*.5+.5; oak = C_['oak']*(.75+.2*grain[:, None])
                c = oak*(1-wrapz[:, None])+tc*wrapz[:, None]; c = c*(1-cap[:, None])+C_['iron']*(.9+.3*k1[:, None])*cap[:, None]
                C[m] = c; H[m] = wrapz*.05e-3*(tape > .7)+.02e-3*k3; R[m] = np.where(cap > .5, .45, .65-.1*wrapz)
            elif nm == 'prop_maul_head':
                hi = np.clip(.55+.5*k1+.4*np.abs(Nm@info['up']), 0, 1); tarn = np.clip(fbm(q, 3.)*1.3-.45, 0, 1)*(1-.6*hi)
                c = C_['brass']*(.78+.35*hi[:, None]); c = c*(1-tarn[:, None])+lin('#4a3a22')*tarn[:, None]
                g_ = p-info['gauge_c']; gd = length(np.cross(g_, info['vv'][None])); face = ss(.026, .024, gd)*ss(.004, .008, g_@info['vv'])   # the gauge's pale dial
                nd = nrm(info['up']+info['hx']*.6); side_ = nrm(np.cross(info['vv'], nd)); needle = face*gs(np.abs(g_@side_)/.0012, 1)*(g_@nd > 0)*ss(.022, .0, gd)
                tick = face*ss(.019, .021, gd)*(np.sin(np.arctan2(g_@info['up'], g_@info['hx'])*16) > .6); dk = np.maximum(needle, tick)
                c = c*(1-face[:, None])+lin('#e6dcc4')*face[:, None]; c = c*(1-dk[:, None])+lin('#1a1412')*dk[:, None]
                C[m] = c; H[m] = .01e-3*k3+.02e-3*tarn; R[m] = np.where(face > .5, .08, .22+.35*tarn)
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
