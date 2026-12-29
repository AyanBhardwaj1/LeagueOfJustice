"""Ossuary (Rui Ferreira), costume A "Dredger": a patched grey-green rubberised canvas diving suit rolled down to the
waist in a thick band, its empty arms knotted round his middle with the cuffs hanging, wide legs with rolled cuffs at
the ankle; an old holed dark knit vest; the brass corselet of a diving dress still bolted round his neck with no helmet
on it (a broad flat yoke over the shoulders, twelve wing-nut studs round the rim, a threaded neck ring, verdigris in the
seams); barefoot; and one long hooked bone blade along the outside of each forearm, from the elbow to well past the
fist, curving forward into a hook. Never from the knuckles, never three. Sheet: docs/art/fighters/ossuary.md.
Body metres, +x is his LEFT."""
import numpy as np
import rig
from costume import Kit, Part, lin, paint_material, FABRIC, METAL, STONE, _seg_dist, _poly
from sdf import V, nrm, ss, gs, smin, smax, length, Fn, Union, Capsule, Ellipsoid, RBox, frame_from
from limbs import Limb
from facepaint import noise, fbm


def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; y = k.y; sc = k.H/1.86
    # ---------------------------------------------------------------- diving suit rolled to the waist: legs, the roll, the knotted sleeves
    yr = y['pelvis']+.030*sc
    tubes = []; legc = []
    for s_, sd in ((1, 'L'), (-1, 'R')):
        hp, kn, an = k.bone('thigh_'+sd), k.bone('calf_'+sd), k.bone('foot_'+sd)
        tubes.append(Limb([hp+V(0, .03, 0), kn, an+V(0, .02, 0)], V(0, 0, 1), [(0, .094*sc, .098*sc), (.45, .080*sc, .084*sc), (1, .074*sc, .078*sc)], cap0='flat', cap1='flat'))
        legc.append((hp, kn, an))
    y_cuff = y['ankle']+.065*sc
    def legs_f(p):
        fb = f(p); seat = np.maximum(fb-.0050, np.maximum(p[:, 1]-(yr+.01), y['crotch']-.03-p[:, 1]))
        tt = np.minimum(tubes[0](p), tubes[1](p))
        u = smin(seat, tt-.0105*gs((p[:, 1]-y_cuff)/.016, 1), .02)                             # a rolled cuff bulging round each ankle
        u = np.maximum(u, -np.maximum(u+.0040, p[:, 1]-(y_cuff+.12)))                          # hollow near the cuff only, then cut: open at the cuff
        return np.maximum.reduce([u, p[:, 1]-(yr+.01), (y_cuff-.026)-p[:, 1]])
    def roll_f(p):                                                                              # the suit's top rolled down into a thick band at the hips
        fb = f(p); return np.maximum(fb-(.008+.026*gs((p[:, 1]-yr)/.030, 1)), np.abs(p[:, 1]-yr)-.045)
    yk = yr+.034; Xs = k.side_x(yk, .0)+.020; Zf = k.front_z(.0, yk)+.022; Zb = k.back_z(.0, yk)-.022; Zm = .5*(Zf+Zb)
    knot = V(-.030*sc, yk+.012, Zf+.018)
    slv = []
    for s_ in (1, -1):                                                                          # from the armholes at the back, round the hips, knotted in front
        aa = np.linspace(0., np.pi*.97, 26)                                                     # 0 = middle of the back, pi = front
        ring_ = np.stack([s_*np.sin(aa)**.8*Xs, yk+.006*np.sin(aa*2), np.where(np.cos(aa) > 0, Zm+(Zb-Zm)*np.cos(aa), Zm-(Zf-Zm)*np.cos(aa))], 1)
        ring_ = ring_[(np.abs(ring_[:, 0]) > .02) | (aa < .5)]
        pts = list(ring_)+[knot+V(s_*.026, .004, .004), knot+V(s_*.020-.006, -.070, .016), knot+V(s_*.030-.008, -.190*sc, .014), knot+V(s_*.040-.010, -.330*sc, .006)]   # to mid-thigh
        slv.append(_poly(np.array(pts), 70))
    def sleeves_f(p):
        o = np.full(len(p), 1.)
        for P in slv:
            d, t = _seg_dist(p, P); r = .024*sc*(1.-.14*np.sin(t*np.pi*7.)**2)*(1-.25*ss(.55, .75, t))+.006*ss(.90, 1., t)   # empty, creased, a cuff at the end
            o = np.minimum(o, d-r)
        return smin(o, Ellipsoid(knot, (.042*sc, .034*sc, .030))(p), .012)
    suit = Fn(lambda p: smin(smin(legs_f(p), roll_f(p), .012), sleeves_f(p), .010))
    def suit_w(v):                                                                              # the knotted sleeves ride on the pelvis, the legs skin as usual
        W, _ = rig.weights(S, B, v); d = np.min(np.stack([_seg_dist(v, P)[0] for P in slv], 1), 1); t = ss(.062, .036, d)
        One = np.zeros_like(W); One[:, S['pelvis']] = 1.; return W*(1-t[:, None])+One*t[:, None]
    # ---------------------------------------------------------------- sleeveless knit vest
    vreg = k.torso(bottom=yr-.02, neck_mm=-172., armhole=.86)
    vest = k.layer(vreg, .0026)
    # ---------------------------------------------------------------- brass corselet: yoke, rim bead, wing-nut studs, threaded neck ring (rigid to the chest)
    zn = k.bone('neck')[2]; ax_, az_ = .215*sc, .190*sc                                       # out over the deltoids, as on the turnaround
    def yoke_r(p): return ((np.abs(p[:, 0])/ax_)**2.4+(np.abs(p[:, 2]-zn)/az_)**2.4)**(1/2.4)-1.
    ylo = lambda x: y['shoulder']-.170*sc+.135*sc*np.clip(np.abs(x)/ax_, 0, 1)**2          # the lower edge: deep at front and back, up over the arms
    y_low = y['shoulder']-.170*sc; R_hole = .088*sc
    # the plate is a rigid radial height field round a point in the upper chest: rays cast in from outside find the body,
    # the plate stands 20 mm off it, smoothed into one broad flat shape that never follows the arms
    Cc = V(0, y['shoulder']-.07*sc, zn); th_ = np.linspace(0, .75*np.pi, 46); ph_ = np.linspace(-np.pi, np.pi, 81)
    TH, PH = np.meshgrid(th_, ph_, indexing='ij'); Dg = np.stack([np.sin(TH)*np.sin(PH), np.cos(TH), np.sin(TH)*np.cos(PH)], -1)
    rs = np.linspace(.42, .03, 66); Pg = (Cc+Dg[:, :, None, :]*rs[None, None, :, None]).reshape(-1, 3)
    Fg = np.concatenate([f(Pg[i:i+40000]) for i in range(0, len(Pg), 40000)]).reshape(len(th_), len(ph_), len(rs))   # in chunks: memory is tight
    ins = Fg < 0; hi_ = np.clip(np.argmax(ins, -1), 1, len(rs)-1); has = ins.any(-1)
    f0 = np.take_along_axis(Fg, (hi_-1)[..., None], -1)[..., 0]; f1 = np.take_along_axis(Fg, hi_[..., None], -1)[..., 0]
    rh = np.where(has, rs[hi_-1]+(rs[hi_]-rs[hi_-1])*np.clip(f0/np.maximum(f0-f1, 1e-6), 0, 1), .03)
    Rg = rh+.024
    for _ in range(10):                                                                         # smooth (wraps round in azimuth), never closer than 13 mm
        Rp = np.pad(Rg, ((1, 1), (0, 0)), mode='edge'); Rg = (Rp[:-2]+2*Rp[1:-1]+Rp[2:]+np.roll(Rg, 1, 1)+np.roll(Rg, -1, 1))/6.
        Rg = np.maximum(Rg, rh+.017)
    dth = th_[1]-th_[0]; dph = ph_[1]-ph_[0]
    def _bil(G, th, ph):
        u = np.clip(th/dth, 0, len(th_)-1.001); v = np.clip((ph+np.pi)/dph, 0, len(ph_)-1.001); i = u.astype(int); j = v.astype(int); u -= i; v -= j
        return G[i, j]*(1-u)*(1-v)+G[i+1, j]*u*(1-v)+G[i, j+1]*(1-u)*v+G[i+1, j+1]*u*v
    gth, gph = np.gradient(Rg, dth, dph)
    def dmid(p):                                                                                # signed distance to the plate's mid surface (+ outward)
        q = p-Cc; r = np.maximum(length(q), 1e-4); th = np.arccos(np.clip(q[:, 1]/r, -1, 1)); ph = np.arctan2(q[:, 0], q[:, 2])
        Rr = _bil(Rg, th, ph); sl = np.hypot(_bil(gth, th, ph), _bil(gph, th, ph)/np.maximum(np.sin(th), .25))/r
        return (r-Rr)/np.sqrt(1.+sl**2)
    ring_c = V(0, y['neck']+.058*sc, zn+.004)
    def collar_f(p):
        dm = dmid(p); er = yoke_r(p)*.18; hole = R_hole-np.hypot(p[:, 0], p[:, 2]-zn)
        lo = ylo(p[:, 0])-p[:, 1]; edge = np.maximum.reduce([er, lo, hole])
        plate = smax(np.abs(dm)-.0048, edge, .002)
        bead = np.maximum(np.hypot(np.maximum(er, lo)+.004, dm)-.0075, -hole-.002)             # a rolled rim round the outer edge
        q = p-ring_c; rr = np.hypot(q[:, 0], q[:, 2]-q[:, 1]*.18)
        neckring = smin(np.maximum.reduce([np.abs(rr-(R_hole+.004))-.0095, q[:, 1]-.030*sc, -q[:, 1]-.095]), np.maximum(np.abs(rr-(R_hole+.016))-.0080, np.abs(q[:, 1]+.024)-.007), .003)   # a heavy threaded ring with a flange at its foot
        return np.minimum(smin(plate, bead, .003), neckring)
    studs = []; stud_c = []; yv = np.linspace(y['neck']+.04, y_low-.01, 140)
    for i in range(12):                                                                         # twelve wing-nut studs round the rim
        a = 2*np.pi*(i+.5)/12; cx, cz = np.sin(a), np.cos(a); s0 = (np.abs(cx)**2.4+np.abs(cz)**2.4)**(1/2.4); best = None
        for sf in np.linspace(.45, .90, 16):
            x0, z0 = ax_*cx/s0*sf, zn+az_*cz/s0*sf; dv = dmid(np.c_[np.full(len(yv), x0), yv, np.full(len(yv), z0)])
            j = np.argmax(dv < 0)
            if dv[0] > 0 and j > 0 and yv[j] > ylo(x0)+.022: best = V(x0, yv[j-1]+(yv[j]-yv[j-1])*dv[j-1]/(dv[j-1]-dv[j]), z0)
        if best is None: continue
        c = best; e = 5e-4; g = nrm(np.array([dmid((c+e*np.eye(3)[j])[None])[0]-dmid((c-e*np.eye(3)[j])[None])[0] for j in range(3)]))
        R_ = frame_from(g, V(0, 1, 0) if abs(g[1]) < .9 else V(0, 0, 1))
        studs += [k.cyl(c-g*.002, c+g*.012, .0085, .0072), RBox(c+g*.014, (.017, .0048, .0022), .0012, R_)]
        stud_c.append((c, g))
    collar = Union([Fn(collar_f)]+studs, k=.002)
    # ---------------------------------------------------------------- hooked bone blades along the outside of the forearms (rigid to each forearm)
    Rh = B['hand'][3]
    def blade(sd, sx):
        # per the turnaround: a broad fin standing out from the outer (back-of-hand) side of the forearm, its flat facing
        # forward, running past the fist and curving forward (thumb side) and outward at the tip into the hook
        el, wr = k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el); Lf = float(length((wr-el)[None])[0])
        mir = V(sx, 1., 1.); out = nrm(Rh[:, 1]*mir); out = nrm(out-fd*(out@fd)); fwd = nrm(Rh[:, 2]*mir); fwd = nrm(fwd-fd*(fwd@fd)-out*(fwd@out))
        L = .58*sc; s = np.linspace(0, 1, 44); a_ = s*L
        w = np.interp(a_, [0, .05*sc, Lf*.40, Lf, Lf+.10*sc, L-.06*sc, L], [.013, .020, .023, .020, .016, .009, .002])*sc   # half-widths: 9 cm at most
        lat = np.interp(a_, [0, Lf*.5, Lf, Lf+.12*sc, L], [.016, .020, .022, .034, .040])*sc+w*.85            # inner edge on the forearm, clear of the fist
        hook = ss(Lf+.06*sc, L, a_); fw = np.interp(a_, [0, Lf*.5, Lf], [-.012, 0., .012])*sc+.105*sc*hook**1.7
        lat = lat+.030*sc*hook**1.5
        P = el[None]+np.outer(a_, fd)+np.outer(lat, out)+np.outer(fw, fwd)
        th = np.interp(a_, [0, Lf*.3, Lf, L-.08*sc, L], [.013, .015, .014, .009, .003])*sc
        return P, w, th, out, fwd
    blades = []; binfo = []
    for sd, sx in (('L', 1.), ('R', -1.)):
        P, w, th, pk, fw_ = blade(sd, sx); cum = np.r_[0, np.cumsum(length(np.diff(P, axis=0)))]; cum /= cum[-1]
        tan = np.gradient(P, axis=0); tan /= length(tan)[:, None]
        Dt = fw_[None]-tan*(tan@fw_)[:, None]; Dt /= length(Dt)[:, None]; dr = fw_                  # thickness runs fore and aft: the flat faces forward
        def bl(p, P=P, w=w, th=th, Dt=Dt, cum=cum, tan=tan):
            d, t = _seg_dist(p, P); c = np.stack([np.interp(t, cum, P[:, j]) for j in range(3)], 1); tg = np.stack([np.interp(t, cum, tan[:, j]) for j in range(3)], 1)
            dt_ = np.stack([np.interp(t, cum, Dt[:, j]) for j in range(3)], 1)
            o = p-c; b = (o*dt_).sum(1); nrm_ = np.cross(tg, dt_); n_ = (o*nrm_).sum(1); a = (o*tg).sum(1)
            wt, tt = np.interp(t, cum, w), np.interp(t, cum, th)
            lens = (np.hypot(n_/np.maximum(wt, 1e-4), b/np.maximum(tt, 1e-4))-1.)*np.minimum(wt, tt)+.0015*ss(.7, 1., np.abs(n_)/np.maximum(wt, 1e-4))*0   # a thick oval section
            return np.maximum(lens, np.abs(a)-.003)
        blades.append(Fn(bl, P.min(0)-.06, P.max(0)+.06)); binfo.append((P, pk, dr))
    # ---------------------------------------------------------------- parts (5)
    keep_out = lambda p: f(p) > -.002
    parts = [
        Part('suit', suit, (-.36, y_cuff-.05, -.26), (.36, yr+.12, .28), .0020, 4600, FABRIC, keep=None, weights=suit_w),
        Part('vest', vest, (-.26, yr-.05, -.18), (.26, k.from_head_mm(V(0, -165, 0))[1], .18), .0020, 1200, FABRIC, keep=None),
        Part('collar', collar, V(-.33, y_low-.04, zn-.27), V(.33, y['neck']+.13, zn+.27), .0015, 4200, METAL, rigid='spine3', keep=None),
        Part('bladeL', blades[0], binfo[0][0].min(0)-.07, binfo[0][0].max(0)+.07, .0011, 1300, STONE, rigid='forearmTw_L', keep=None),
        Part('bladeR', blades[1], binfo[1][0].min(0)-.07, binfo[1][0].max(0)+.07, .0011, 1300, STONE, rigid='forearmTw_R', keep=None),
    ]
    regions = dict(vest=vreg, legs=k.legs(top=y['waist'], bottom=y_cuff-.02))
    info = dict(k=k, sc=sc, yr=yr, y_cuff=y_cuff, knot=knot, slv=slv, legc=legc, yoke_r=yoke_r, y_low=y_low, studs=stud_c, binfo=binfo, zn=zn, ring_c=ring_c, R_hole=R_hole,
                hides={'vest': lambda p: np.abs(p[:, 1]-yr)-.04})
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    canvas = lin(cov.get('canvas diving suit, rolled to the waist', {}).get('color', '#5e665a')); knit = lin(cov.get('sleeveless vest', {}).get('color', '#2a2826'))
    brass = lin('#8a6a34'); verd = lin('#4f8a70'); bone = lin('#d2c29c')
    patchc = lin('#6e7466'); rubber = lin('#3a3d38')

    def stitch(d, along, w=.0006, gap=.004): return gs(d/w, 1.)*(np.sin(along*2*np.pi/gap) > -.2)

    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; nn = N[m]; q = p*1000.; g1, g2, g3 = noise(q, 2.2, 1), fbm(q, 30.), noise(q, .45, 3)
            x, yy, z = p[:, 0], p[:, 1], p[:, 2]; idx = np.where(m)[0]
            if nm == 'suit':
                c, h, r = paint_material(FABRIC, canvas, p, nn, seed=3); r = r-.12                    # rubberised: a dull sheen
                cell = np.floor(p/V(.09, .11, .09)); hsh = (np.sin(cell@V(12.9898, 78.233, 37.719))*43758.5453) % 1
                fr = (p/V(.09, .11, .09)) % 1.; inpatch = (hsh > .80) & (np.max(np.abs(fr-.5), 1) < .36)
                c = np.where(inpatch[:, None], patchc*(1+.08*g1[:, None]), c)
                edge = inpatch & (np.max(np.abs(fr-.5), 1) > .33); h = h+.15e-3*edge
                rollm = np.abs(yy-info['yr']) < .045; creases = gs(np.sin((yy-info['yr'])*2*np.pi/.018+fbm(q, 40.)*1.5), .4)*rollm; h = h-.25e-3*creases
                c = np.where((rollm & (nn[:, 1] < -.4))[:, None], rubber, c)                          # the rubber lining shows under the roll
                cuffm = np.abs(yy-info['y_cuff']) < .024; h = h-.2e-3*gs(np.sin((yy-info['y_cuff'])*2*np.pi/.014), .4)*cuffm
                wet = ss(.30, .08, yy)*np.clip(.5+fbm(q, 5.), 0, 1); c = c*(1-.25*wet[:, None])
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'vest':
                c, h, r = paint_material(FABRIC, knit, p, nn, seed=5)
                rib = np.sin(x*2*np.pi/.004); h = h+.10e-3*rib
                hole = np.clip(noise(q, .09, 7)*2.2-1.5, 0, 1); c = c*(1-.65*hole[:, None]); h = h-.4e-3*hole
                C[m] = c; H[m] = h; R[m] = .85
            elif nm == 'collar':
                c = brass*V(.66, .58, .50)+brass*.10*g2[:, None]; r = .40+.15*np.clip(g2, 0, 1)
                tarn = np.clip(fbm(q, 6.)*1.3+.25, 0, 1); dent = gs(noise(q, .35, 11), .25); c = c*(1-.45*tarn[:, None])*(1-.15*dent[:, None]); r = r+.15*tarn
                er = info['yoke_r'](p)
                seam = np.exp(-np.abs(er+.012)/.004)+np.exp(-np.abs(np.hypot(x, z-info['zn'])-info['R_hole'])/.004)
                for c0, g in info['studs']: seam = seam+np.exp(-np.maximum(length(p-c0)-.010, 0)/.004)
                ringz = (yy > info['ring_c'][1]-.050) & (np.hypot(x, z-info['zn']) < info['R_hole']+.020)
                vg = np.clip(seam*(.6+.8*np.clip(fbm(q, 12.), 0, 1))*np.where(ringz, .25, 1.), 0, 1); c = c*(1-vg[:, None])+verd*vg[:, None]; r = r*(1-vg)+.75*vg
                ringm = (yy > info['ring_c'][1]-.030) & (np.hypot(x, z-info['zn']) < info['R_hole']+.016)
                thread = gs(np.sin(yy*2*np.pi/.004), .5)*ringm; H[m] = .25e-3*thread
                C[m] = c; R[m] = r
            elif nm in ('bladeL', 'bladeR'):
                Pb, pk, dr = info['binfo'][0 if nm == 'bladeL' else 1]; d, t = _seg_dist(p, Pb)
                c = bone*(.70+.08*g2[:, None]); yel = ss(.60, 0., t)*.50+np.clip(fbm(q, 8.)*.6+.2, 0, .5); c = c*(1-yel[:, None])+lin('#a88a58')*yel[:, None]
                grow = np.sin(t*260+fbm(q, 20.)*3.); c = c*(1-.06*grow[:, None]); root = ss(.10, .0, t); c = c*(1-root[:, None]*.35)+lin('#8a4a3a')*root[:, None]*.35
                pores = np.clip(noise(q, .5, 9)*2.-1.2, 0, 1)*ss(.35, .05, t); c = c*(1-.35*pores[:, None]); h = -.15e-3*pores
                edge = np.abs((p-Pb[np.clip((t*(len(Pb)-1)).astype(int), 0, len(Pb)-1)])@dr) < .002
                r = np.where(edge, .22, .62)-.2*ss(.3, .9, t)
                C[m] = c; H[m] = h+.02e-3*g3+.04e-3*grow; R[m] = r+.1
            else:
                c, h, r = paint_material(FABRIC, canvas, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
