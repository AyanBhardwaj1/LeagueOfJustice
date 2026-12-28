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
from sdf import V, nrm, ss, gs, smin, length, Fn, Union, Capsule, Ellipsoid, RBox, frame_from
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
        u = smin(seat, np.minimum(tubes[0](p), tubes[1](p)), .02)
        u = np.maximum.reduce([u, p[:, 1]-(yr+.01), y_cuff-.012-p[:, 1]])
        cuff = np.maximum(np.minimum(tubes[0](p), tubes[1](p))-.0105*gs((p[:, 1]-y_cuff)/.016, 1)*1.0, np.abs(p[:, 1]-y_cuff)-.022)   # rolled cuffs
        u = np.minimum(u, cuff); u = np.maximum(u, (y_cuff-.030)-p[:, 1])
        return np.maximum(u, -(u+.0040))                                                       # hollow: open at the cuff
    def roll_f(p):                                                                              # the suit's top rolled down into a thick band at the hips
        fb = f(p); return np.maximum(fb-(.008+.026*gs((p[:, 1]-yr)/.030, 1)), np.abs(p[:, 1]-yr)-.045)
    knot = V(-.035*sc, yr+.050*sc, 0.); knot[2] = k.front_z(knot[0], knot[1])+.034
    slv = []
    for s_ in (1, -1):
        pts = [V(s_*.11*sc, yr+.02, k.back_z(s_*.11*sc, yr+.02)-.026), V(s_*.19*sc, yr+.035, -.02), V(s_*.15*sc, yr+.045, k.front_z(s_*.15*sc, yr+.045)+.028), knot+V(s_*.022, 0, 0),
               knot+V(s_*.030-.008, -.070, .008), knot+V(s_*.040-.012, -.175*sc, .004)]
        slv.append(_poly(pts, 50))
    def sleeves_f(p):
        o = np.full(len(p), 1.)
        for P in slv:
            d, t = _seg_dist(p, P); r = .026*sc*(1.-.12*np.sin(t*np.pi*5.)**2)+.004*ss(.85, 1., t)   # empty, creased, a cuff at the end
            o = np.minimum(o, d-r)
        return smin(o, Ellipsoid(knot, (.042*sc, .034*sc, .030))(p), .012)
    suit = Fn(lambda p: smin(smin(legs_f(p), roll_f(p), .012), sleeves_f(p), .010))
    # ---------------------------------------------------------------- sleeveless knit vest
    vreg = k.torso(bottom=yr-.02, neck_mm=-172., armhole=.86)
    vest = k.layer(vreg, .0026)
    # ---------------------------------------------------------------- brass corselet: yoke, rim bead, wing-nut studs, threaded neck ring (rigid to the chest)
    zn = k.bone('neck')[2]; ax_, az_ = .212*sc, .170*sc
    def yoke_r(p): return ((np.abs(p[:, 0])/ax_)**2.4+(np.abs(p[:, 2]-zn)/az_)**2.4)**(1/2.4)-1.
    y_low = y['shoulder']-.10*sc
    def collar_f(p):
        fb = f(p); er = yoke_r(p)*.18
        plate = np.maximum.reduce([np.abs(fb-.0175)-.0035, er, y_low-p[:, 1]])
        bead = np.maximum(np.hypot(er, fb-.0190)-.0068, y_low-.006-p[:, 1])
        ring_c = V(0, y['neck']-.012*sc, zn+.004); q = p-ring_c; rr = np.hypot(q[:, 0], q[:, 2]-q[:, 1]*.18)
        neckring = np.maximum.reduce([np.abs(rr-.092*sc)-.0075, q[:, 1]-.042*sc, -q[:, 1]-.025])
        return np.minimum(smin(plate, bead, .004), neckring)
    studs = []; stud_c = []
    for i in range(12):
        a = 2*np.pi*(i+.5)/12; cx, cz = np.cos(a), np.sin(a); s0 = (np.abs(cx)**2.4+np.abs(cz)**2.4)**(1/2.4)
        x0, z0 = ax_*cx/s0*.93, zn+az_*cz/s0*.93
        yy0 = y['shoulder']+.06; c = k.on(V(x0, yy0, z0)[None], .022)[0]
        if c[1] < y_low+.01: c = k.on(V(x0*.97, y_low+.025, z0*.97 if z0 > 0 else z0)[None], .022)[0]
        e = 4e-4; g = nrm(np.array([f(c[None]+e*np.eye(3)[j])[0]-f(c[None]-e*np.eye(3)[j])[0] for j in range(3)])); R_ = frame_from(g, V(0, 1, 0))
        studs += [k.cyl(c-g*.004, c+g*.010, .0085, .0075), RBox(c+g*.012, (.016, .0045, .0022), .0012, R_)]
        stud_c.append((c, g))
    collar = Union([Fn(collar_f)]+studs, k=.002)
    # ---------------------------------------------------------------- hooked bone blades along the outside of the forearms (rigid to each forearm)
    Rh = B['hand'][3]
    def blade(sd, sx):
        el, wr = k.bone('forearm_'+sd), k.bone('hand_'+sd); fd = nrm(wr-el); Lf = float(length((wr-el)[None])[0])
        mir = V(sx, 1., 1.); pinky = nrm(-(Rh[:, 2]*mir)); pinky = nrm(pinky-fd*(pinky@fd)); dors = nrm(np.cross(fd, pinky))
        L = .64*sc; s = np.linspace(0, 1, 40)
        off = np.interp(s*L, [0, Lf*.5, Lf, Lf+.10, L], [.030, .040, .046, .060, .050])*sc            # out from the ulnar edge
        bend = -.085*sc*ss(Lf+.14*sc, L, s*L)**1.8                                                      # the hook curls back in front of the fist
        P = el[None]+np.outer(s*L, fd)+np.outer(off+bend, pinky)
        w = np.interp(s*L, [0, .06, Lf, Lf+.16, L-.05, L], [.006, .016, .040, .038, .016, .002])*sc
        th = np.interp(s*L, [0, Lf, L], [.008, .015, .004])*sc
        return P, w, th, pinky, dors
    blades = []; binfo = []
    for sd, sx in (('L', 1.), ('R', -1.)):
        P, w, th, pk, dr = blade(sd, sx); cum = np.r_[0, np.cumsum(length(np.diff(P, axis=0)))]; cum /= cum[-1]
        tan = np.gradient(P, axis=0); tan /= length(tan)[:, None]
        def bl(p, P=P, w=w, th=th, dr=dr, cum=cum, tan=tan):
            d, t = _seg_dist(p, P); c = np.stack([np.interp(t, cum, P[:, j]) for j in range(3)], 1); tg = np.stack([np.interp(t, cum, tan[:, j]) for j in range(3)], 1)
            o = p-c; b = o@dr; nrm_ = np.cross(tg, dr); n_ = (o*nrm_).sum(1); a = (o*tg).sum(1)
            wt, tt = np.interp(t, cum, np.linspace(0, 1, len(P))*0+w), np.interp(t, cum, th)
            lens = np.maximum(np.abs(n_)-wt, np.abs(b)-tt*np.clip(1-(n_/np.maximum(wt, 1e-4))**2, .08, 1))   # a lens section: sharp edges
            return np.maximum(lens, np.abs(a)-.003)
        blades.append(Fn(bl, P.min(0)-.06, P.max(0)+.06)); binfo.append((P, pk, dr))
    # ---------------------------------------------------------------- parts (5)
    keep_out = lambda p: f(p) > -.002
    parts = [
        Part('suit', suit, (-.34, y_cuff-.05, -.24), (.34, yr+.12, .26), .0021, 3800, FABRIC, keep=None),
        Part('vest', vest, (-.26, yr-.05, -.18), (.26, k.from_head_mm(V(0, -165, 0))[1], .18), .0020, 1200, FABRIC, keep=keep_out),
        Part('collar', collar, V(-.30, y_low-.04, zn-.24), V(.30, y['neck']+.07, zn+.24), .0014, 2600, METAL, rigid='spine3', keep=None),
        Part('bladeL', blades[0], binfo[0][0].min(0)-.07, binfo[0][0].max(0)+.07, .0011, 900, STONE, rigid='forearm_L', keep=None),
        Part('bladeR', blades[1], binfo[1][0].min(0)-.07, binfo[1][0].max(0)+.07, .0011, 900, STONE, rigid='forearm_R', keep=None),
    ]
    regions = dict(vest=vreg, legs=k.legs(top=y['waist'], bottom=y_cuff-.02))
    info = dict(k=k, sc=sc, yr=yr, y_cuff=y_cuff, knot=knot, slv=slv, legc=legc, yoke_r=yoke_r, y_low=y_low, studs=stud_c, binfo=binfo, zn=zn,
                hides={'vest': lambda p: np.abs(p[:, 1]-yr)-.04})
    return parts, regions, info


def painter(spec, info, body):
    k = info['k']; cov = k.covers; prp = k.props; y = k.y; sc = info['sc']
    canvas = lin(cov.get('canvas diving suit, rolled to the waist', {}).get('color', '#5e665a')); knit = lin(cov.get('sleeveless vest', {}).get('color', '#2a2826'))
    brass = lin(cov.get('brass helmet collar', {}).get('color', '#b08a3c')); verd = lin('#4f8a70'); bone = lin(prp.get('bone blades x2', {}).get('color', '#e4d8c0'))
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
                c = brass*(1+.12*g2[:, None]); r = .30+.15*np.clip(g2, 0, 1)
                tarn = np.clip(fbm(q, 6.)*1.3, 0, 1); c = c*(1-.35*tarn[:, None]); r = r+.15*tarn
                er = info['yoke_r'](p)
                seam = np.exp(-np.abs(er+.04)/.006)+np.exp(-np.abs(yy-(y['neck']-.012*sc))/.004)
                for c0, g in info['studs']: seam = seam+np.exp(-np.maximum(length(p-c0)-.010, 0)/.004)
                vg = np.clip(seam*(.6+.8*np.clip(fbm(q, 12.), 0, 1)), 0, 1); c = c*(1-vg[:, None])+verd*vg[:, None]; r = r*(1-vg)+.75*vg
                ringm = (np.abs(yy-(y['neck']+.004)) < .03) & (np.hypot(x, z-info['zn']) < .11*sc)
                thread = gs(np.sin(yy*2*np.pi/.004), .5)*ringm; H[m] = .25e-3*thread
                C[m] = c; R[m] = r
            elif nm in ('bladeL', 'bladeR'):
                Pb, pk, dr = info['binfo'][0 if nm == 'bladeL' else 1]; d, t = _seg_dist(p, Pb)
                c = bone*(1+.08*g2[:, None]); yel = ss(.4, 0., t)*.25+np.clip(fbm(q, 8.)*.6, 0, .3); c = c*(1-yel[:, None])+lin('#b8a070')*yel[:, None]
                pores = np.clip(noise(q, .5, 9)*2.-1.2, 0, 1)*ss(.35, .05, t); c = c*(1-.35*pores[:, None]); h = -.15e-3*pores
                edge = np.abs((p-Pb[np.clip((t*(len(Pb)-1)).astype(int), 0, len(Pb)-1)])@dr) < .002
                r = np.where(edge, .22, .62)-.2*ss(.3, .9, t)
                C[m] = c; H[m] = h+.02e-3*g3; R[m] = r
            else:
                c, h, r = paint_material(FABRIC, canvas, p, nn); C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
    return paint
