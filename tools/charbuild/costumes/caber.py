"""Caber (slot 14, the rage giant): Fergus Muir's signature costume "The Games".

A heavy wool kilt in Cairnmoor's slate sett with a brick over-check, knife pleats at the back and a flat apron at the
front, its hem ragged; a broad leather belt with a big iron buckle; a tartan sash from the left shoulder across the bare
chest to the right hip, its end hanging in a long fringe; the oak-and-iron brace on the right forearm (two carved oak
splints, three blackened iron hoops, a leather lining, side lacing, an oak plate over the back of the hand to the
knuckles); thick knit hose to the knee with turned cuffs and brick flashes; heavy ghillie brogues; a leather strap on
the left wrist; and the plaited beard braid ending in his father's iron plough ring.

Palette (docs/art/fighters/caber.md, after the re-cast): slate #4a5560, brick over-check #8a2e22, leather #5c3a24,
iron #2a2826, oak #a06a3a, ember signal #a0300f. No green and no purple anywhere on him.
Body metres, +x is the fighter's LEFT (so his right arm and right hip are at x < 0)."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, ROPE, HAIRVOL, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, Fn, Union, Capsule, Cut, RBox, Ellipsoid, smax
from facepaint import noise, fbm

PAL = dict(slate='#4a5560', dark='#262b31', grey='#7a8086', brick='#8a2e22', light='#b9b6ac', leather='#5c3a24', iron='#2a2826',
           oak='#a06a3a', ember='#a0300f', hose='#d8cfbf', hair='#4d4a48', white='#cfccc6')

# Cairnmoor sett, half a repeat in mm (it mirrors at both ends): dark, slate, grey, brick over-check, a pale guard line
# bold enough to read at the costume texture's ~2.7 mm texels: no line under 6 mm
SETT = [('dark', 10), ('slate', 38), ('dark', 6), ('slate', 18), ('brick', 7), ('slate', 18), ('grey', 14), ('light', 6), ('grey', 14)]

def _sett(scale=1.):
    cols = np.array([lin(PAL[c]) for c, _ in SETT]); w = np.array([v for _, v in SETT])*scale/1000.; edges = np.r_[0, np.cumsum(w)]; half = edges[-1]
    def at(u):
        u = np.mod(u, 2*half); u = np.where(u > half, 2*half-u, u); i = np.clip(np.searchsorted(edges, u, side='right')-1, 0, len(SETT)-1); return cols[i]
    return at

def tartan(u, v, mm, scale=1.):
    """Woven sett colour at warp coordinate u and weft coordinate v (metres): a twill mix of the two thread colours."""
    at = _sett(scale); cw = at(u); cf = at(v); tw = np.sin((u+v)*2*np.pi/.0042); b = (.5+.05*tw)[:, None]
    c = cw*b+cf*(1-b); fz = fbm(mm, 20.); return c*(1+.05*fz[:, None]), tw

def _rect(y, z, hy, hz, rc):
    qy = np.abs(y)-(hy-rc); qz = np.abs(z)-(hz-rc); return np.hypot(np.maximum(qy, 0), np.maximum(qz, 0))+np.minimum(np.maximum(qy, qz), 0)-rc

def _along(x, a, b): return np.maximum(a-x, x-b)

def rmax(fs, k):
    """Intersection with rounded edges (radius about k): sharp creases stall the decimator and look machined."""
    d = fs[0]
    for e in fs[1:]: d = smax(d, e, k)
    return d

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y
    parts = []; regions = {}
    ys = Y['shoulder']; yknee = Y['knee']; yank = Y['ankle']
    cs = k.covers; hose_col = cs.get('wool hose', {}).get('color', PAL['hose'])
    # ================================================================== kilt: draped from the body, waist to the top of the knee
    ytop = Y['waist']+.005; yhem = yknee+.060; yseat = Y['hip']-.01; zc = float(J['hip'][2])
    NT, NY = 120, 56; th_ = np.linspace(-np.pi, np.pi, NT, endpoint=False); yy = np.linspace(yhem-.06, ytop+.04, NY)
    TH, YY = np.meshgrid(th_, yy, indexing='ij'); dx, dz = np.sin(TH).ravel(), np.cos(TH).ravel(); r = np.full(TH.size, .44); Yr = YY.ravel()
    for _ in range(160):                                      # march in from outside to the body along each ray
        d = f(np.stack([r*dx, Yr, zc+r*dz], 1)); go = d > .0006; r = np.where(go, np.maximum(r-np.clip(d, .0006, .03)*.9, 0.), r)
    R = r.reshape(NT, NY)
    R = np.maximum.accumulate(R[:, ::-1], axis=1)[:, ::-1]    # cloth hangs: below the widest point it falls straight
    for _ in range(3): R = np.maximum(R, (np.roll(R, 1, 0)+np.roll(R, -1, 0))/2-.002)    # bridges hollows round the curve
    ease = .006+.020*ss(ytop-.02, yhem, yy)+.012*ss(yseat, yhem, yy)**2      # fitted at the waist, swinging free at the hem
    R = R+ease[None, :]
    def tab(T, th, y):
        i = (th+np.pi)/(2*np.pi)*NT; j = np.clip((y-yy[0])/(yy[1]-yy[0]), 0, NY-1.001); i0 = np.floor(i).astype(int); j0 = np.floor(j).astype(int); a = i-i0; b = j-j0
        i0 = i0 % NT; i1 = (i0+1) % NT
        return T[i0, j0]*(1-a)*(1-b)+T[i1, j0]*a*(1-b)+T[i0, j0+1]*(1-a)*b+T[i1, j0+1]*a*b
    TH0 = .95; EDGE = -.62                                    # pleats behind |theta| > TH0; the apron's free edge on his right front
    def pleat(th, y, Rk):
        back = ss(TH0, TH0+.25, np.abs(th)); deep = .0170*ss(yseat+.06, yseat-.08, y); ph = th*Rk/.064
        s = ph-np.floor(ph); prof = ss(.0, .24, s)*ss(1., .76, s)                                 # box pleats: flat faces, rounded narrow folds between
        return back*deep*prof
    def hem_y(th):
        c = np.stack([np.cos(th)*80, np.sin(th)*80, np.zeros_like(th)], -1)
        rag = .003*noise(c, 9., 3)+.002*noise(c+V(0, 0, 20), 3., 5)
        tear = .018*gs((th-2.35)/.05, 1)+.012*gs((th+2.05)/.04, 1)
        return yhem+rag+tear
    TK = .0100                                                 # heavy wool, and thick enough that the two faces never cross when decimated
    def kilt_geo(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z); rr = np.hypot(x, z); Rk = tab(R, th, y)
        apron = .0035*ss(EDGE-.03, EDGE+.03, th)*ss(1.05, .95, th)
        return th, rr, Rk+pleat(th, y, Rk)+apron
    def kilt_f(p):
        th, rr, Rk = kilt_geo(p); y = p[:, 1]
        return np.maximum.reduce([rr-Rk-TK, Rk-.022-rr, hem_y(th)-y, y-ytop])    # a thick wall: no thin sheet for the decimator to fold through
    def kilt_solid(p):                                          # the kilt's outside as a solid (for things that sit on it)
        th, rr, Rk = kilt_geo(p); y = p[:, 1]; return np.maximum.reduce([rr-Rk-TK, hem_y(th)-y, y-ytop])
    fringe = []                                                # the fringed free edge of the front apron, down his right front
    for y_ in np.linspace(yhem+.015, ytop-.05, 22):
        th_e = np.array([EDGE]); r_e = float(tab(R, th_e, np.array([y_]))[0])+TK*.6
        p0 = V(r_e*np.sin(EDGE), y_, zc+r_e*np.cos(EDGE)); tg = V(np.cos(EDGE), 0, -np.sin(EDGE))
        fringe.append(Capsule(p0-tg*.002, p0-tg*.016+V(0, -.006, 0), .0024, .0018))
    parts.append(k.part('kilt', Union([Fn(kilt_f)]+fringe, k=.002), (-.46, yhem-.06, -.40), (.46, ytop+.01, .40), .0020, 4200, FABRIC, keep_out=False, weights=lambda v: k.skirt_weights(v, stiff=.6)))
    # skin under the kilt and belt: the hips, and the thighs down to a hand above the hem (they show when he kicks)
    regions['kilt'] = lambda p: np.maximum.reduce([p[:, 1]-ytop+.004, (yhem+.15)-p[:, 1], np.abs(p[:, 0])-.40])
    # ================================================================== belt, buckle, kilt pin
    yb = ytop-.026; BH = .033
    def belt_f(p):
        th, rr, Rk = kilt_geo(p); return np.maximum(np.abs(rr-Rk-TK-.0042)-.0040, np.abs(p[:, 1]-yb)-BH)
    rb = float(tab(R, np.array([0.]), np.array([yb]))[0]); bc = V(0, yb, zc+rb+TK+.0098)
    frame_o = RBox(bc, (.056, .046, .0055), .008); frame_i = RBox(bc, (.038, .028, .012), .005)
    buckle = Union([Cut(frame_o, frame_i, .002), Capsule(bc+V(-.036, 0, .001), bc+V(.012, .002, .006), .0042, .0040),
                    RBox(bc+V(.050, 0, -.002), (.010, .036, .004), .002)], k=.002)      # bar, prong, and the belt's keeper beside it
    pin_c = np.array([[np.sin(EDGE+.16)*.3, yhem+.12, zc+np.cos(EDGE+.16)*.3]]); pin_c = project(Fn(kilt_solid), pin_c, .004)[0]
    pin = Union([Capsule(pin_c+V(0, -.040, 0), pin_c+V(0, .040, 0), .0026, .0026), Capsule(pin_c+V(0, .040, 0), pin_c+V(.004, .048, .003), .0050, .0045),
                 Capsule(pin_c+V(0, -.040, 0), pin_c+V(-.004, -.052, .003), .0040, .0036)], k=.002)
    parts.append(k.part('belt', Fn(belt_f), (-.46, yb-BH-.01, -.40), (.46, yb+BH+.01, .40), .0014, 1200, LEATHER))
    parts.append(Part('irons', Union([buckle, pin], k=.001), np.minimum(bc, pin_c)-.08, np.maximum(bc, pin_c)+.08, .0009, 350, METAL))
    # ================================================================== sash: left shoulder, across the bare chest, to the right hip
    base = lambda p: np.minimum(f(p), np.minimum(kilt_solid(p), belt_f(p)))
    fz = lambda x, y: k.front_z(x, y); bz = lambda x, y: k.back_z(x, y)
    yh = yb-.05; xh = -(k.side_x(yh, 0.)+.012)
    pts = [(xh+.02, yh, .045), (-.17, yb+.05, fz(-.17, yb+.05)), (-.07, Y['navel']+.17, fz(-.07, Y['navel']+.17)), (.04, ys-.15, fz(.04, ys-.15)),
           (.115, ys-.05, fz(.115, ys-.05)), (.155, ys+.035, .00), (.12, ys-.06, bz(.12, ys-.06)), (.02, ys-.20, bz(.02, ys-.20)),
           (-.12, yb+.12, bz(-.12, yb+.12)), (xh+.02, yh, -.06)]
    SP = k.path(pts, 160, .003, field=base); SL = np.r_[0, np.cumsum(length(np.diff(SP, axis=0)))]
    def sash_f(p):
        d, t = _seg_dist(p, SP); w = .050+.016*ss(.40, .25, np.abs(t-.47))      # gathered narrow over the shoulder, spread on the chest and back
        b = base(p); qa = np.abs(b-.0060)-.0055+.003; qb = d-w+.003
        return length(np.c_[np.maximum(qa, 0), np.maximum(qb, 0)])+np.minimum(np.maximum(qa, qb), 0)-.003   # rounded edges: no hard creases
    parts.append(Part('sash', Fn(sash_f), SP.min(0)-.09, SP.max(0)+.09, .0016, 2200, FABRIC, keep=lambda p: f(p) > -.002))
    # the end hanging over the kilt at the right hip, finished in a long fringe
    e0 = V(xh+.006, yh+.035, .00); e1 = V(xh-.010, yhem+.17, .025); efr = yhem+.17
    kb_f = lambda p: np.minimum(kilt_solid(p), belt_f(p))
    hang = project(Fn(kb_f), _poly([e0, (e0+e1)/2, e1], 24), .0075)
    def end_f(p):
        d, t = _seg_dist(p, hang); kb = kb_f(p); y = p[:, 1]
        panel = smax(np.abs(kb-.0080)-.0024, d-.055, .004)
        # fringe: the panel carries on below its end as a comb of tassels, each its own length
        u = p[:, 2]/.011; tooth = (np.abs(u-np.floor(u)-.5)-.22)*.011; tip = efr-.125-.025*noise(np.c_[p[:, 2]*1000/11, np.zeros(len(p)), np.zeros(len(p))], 1., 2)
        fr = rmax([np.abs(kb-.0075)-.0022, np.abs(p[:, 2]-e1[2])-.052, tooth, tip-y, y-efr-.004, np.abs(p[:, 0]-e1[0])-.05], .0018)
        return np.minimum(np.where(y > efr, panel, smax(panel, y-efr+.003, .003)), fr)
    parts.append(Part('sash_end', Fn(end_f), np.minimum(hang.min(0), V(xh, efr-.16, -.09))-.08, hang.max(0)+.08, .0013, 500, FABRIC))
    # ================================================================== the oak-and-iron brace on the right forearm
    el = k.bone('forearm_R'); wr = k.bone('hand_R'); ax = wr-el; Lf = float(np.linalg.norm(ax)); ax = ax/Lf
    hf_, hj, nails, Rh = B['hand']; M = np.diag([-1., 1., 1.])
    dors = M@Rh[:, 1]; dors = nrm(dors-ax*(dors@ax)); thumb = np.cross(ax, dors); thumb = thumb if thumb@(M@Rh[:, 2]) > 0 else -thumb
    FR = np.stack([ax, dors, thumb], 1)                         # columns: along the forearm, back of the forearm, thumb side
    ts = np.linspace(0., Lf*1.02, 24); ext = np.zeros((len(ts), 4))
    for j, dvec in enumerate((dors, -dors, thumb, -thumb)):    # forearm extents along it, marched in from outside
        rr_ = np.full(len(ts), .16); c0 = el[None]+ts[:, None]*ax[None]
        for _ in range(90):
            d = f(c0+rr_[:, None]*dvec[None]); rr_ = np.where(d > .0004, rr_-np.clip(d, .0004, .02)*.9, rr_)
        ext[:, j] = rr_
    cy = (ext[:, 0]-ext[:, 1])/2; hy = (ext[:, 0]+ext[:, 1])/2; cz = (ext[:, 2]-ext[:, 3])/2; hz = (ext[:, 2]+ext[:, 3])/2
    hy = np.maximum.accumulate(hy[::-1])[::-1]*.5+hy*.5; hz = np.maximum.accumulate(hz[::-1])[::-1]*.4+hz*.6   # stays squared toward the wrist
    A0, A1 = Lf*.07, Lf*1.0
    def fl(p):
        q = (p-el)@FR; x = q[:, 0]; I = lambda a: np.interp(x, ts, a); return x, q[:, 1]-I(cy), q[:, 2]-I(cz), I(hy), I(hz)
    SPL, SIDE = .025, .0095                                    # oak thickness on the back and palm side; the sides stand off a little
    def splint_f(p):
        x, y, z, hy_, hz_ = fl(p); taper = .004*ss(A1-.03, A1, x)
        return rmax([_rect(y, z, hy_+SPL-taper, hz_+SIDE, .017), -(f(p)-.0040), np.abs(z)-(hz_+SIDE-.010), _along(x, A0+.006, A1-.004)], .004)
    hoops_x = [A0+.035, (A0+A1)/2+.01, A1-.030]
    def hoops_f(p):
        x, y, z, hy_, hz_ = fl(p); o = _rect(y, z, hy_+SPL, hz_+SIDE, .017); d = np.full(len(p), 1.)
        for i, xi in enumerate(hoops_x): d = np.minimum(d, smax(np.abs(o-.0018)-.0036, np.abs(x-xi)-(.015 if i == 1 else .012), .003))
        return d
    lining = Fn(lambda p: rmax([f(p)-.0042, _along(fl(p)[0], A0-.010, A1+.012), np.abs(fl(p)[1])+np.abs(fl(p)[2])-.25], .004))
    lace = []; xs = np.linspace(A0+.05, A1-.05, 7)               # side lacing on the thumb side: one thong zig-zagging between the splint edges
    def lp(xq, sq): hy_ = np.interp(xq, ts, hy); hz_ = np.interp(xq, ts, hz); return el+FR@V(xq, np.interp(xq, ts, cy)+sq*hy_, np.interp(xq, ts, cz)+hz_+.0060)
    for i in range(len(xs)-1): lace.append(Capsule(lp(xs[i], .62*(-1)**i), lp(xs[i+1], .62*(-1)**(i+1)), .0030, .0030))
    blo = np.minimum(el, wr)-.14; bhi = np.maximum(el, wr)+.14
    parts.append(Part('brace', Union([Fn(splint_f), Fn(hoops_f)], k=.0025), blo, bhi, .0014, 1600, LEATHER, rigid='forearmTw_R'))
    parts.append(Part('lining', Union([lining, Union(lace, k=.0015)], k=.0015), blo, bhi, .0016, 400, LEATHER, rigid='forearmTw_R'))
    regions['lining'] = lambda p: np.maximum(_along(fl(p)[0], A0, A1), np.abs(fl(p)[1])+np.abs(fl(p)[2])-.20)    # the forearm skin inside the brace
    # the brace goes on to the knuckles: an oak plate over the back of the hand, a strap round the palm
    hx = M@Rh[:, 0]; hd_ = M@Rh[:, 1]; kn = np.mean([M@(Rh@hj[g][0]) for g in ('index', 'middle', 'ring', 'pinky')], 0)
    hfr = np.stack([hx, hd_, np.cross(hx, hd_)], 1); cz_h = (kn@hfr)[2]; kx = kn@hx
    def handp_f(p):
        q = (p-wr)@hfr; b = f(p)
        plate = rmax([np.abs(b-.0105)-.0065, -q[:, 1]+.004, _along(q[:, 0], -.012, kx-.012), np.abs(q[:, 2]-cz_h)-.050], .004)
        strap = rmax([np.abs(b-.0025)-.0022, np.abs(q[:, 0]-kx*.62)-.013, np.abs(q[:, 2]-cz_h)-.054], .003)
        return np.minimum(plate, strap)
    hand_c = wr+hx*.08
    parts.append(Part('handplate', Fn(handp_f), hand_c-.13, hand_c+.13, .0011, 400, LEATHER, rigid='hand_R'))
    # ================================================================== knit hose with turned cuffs and brick flashes
    ytopH = yknee-.040; ycuf = ytopH-.070; yshoe = yank+.030
    hose_reg = lambda p: np.maximum.reduce([p[:, 1]-ycuf, (yshoe-.02)-p[:, 1], np.abs(p[:, 0])-.40])
    hose = k.layer(hose_reg, .0030)
    def cuff_f(p):
        b = f(p); y = p[:, 1]; roll = .0022*gs((y-ytopH+.004)/.006, 1)
        return np.maximum.reduce([b-.0076-roll*1.5, -b-.003, y-ytopH, ycuf-.004-y])
    flashes = []
    for sx in (1, -1):
        yf = ycuf+.010; c_ = project(f, np.array([[sx*(abs(k.bone('calf_L')[0])+.08), yf, .012]]), .0082)[0]; Rf = k.frame(nrm(V(sx, 0, .25)), (0, 1, 0))
        for dz_ in (-.014, .014): flashes.append(RBox(c_+V(0, -.030, dz_), (.0115, .036, .0018), .0012, Rf))
    parts.append(k.part('hose', Union([hose, Fn(cuff_f)], k=.002), (-.40, yshoe-.04, -.25), (.40, ytopH+.02, .25), .0018, 2400, FABRIC, keep_out=False))
    parts.append(Part('flashes', Union(flashes, k=.001), (-.40, ycuf-.10, -.12), (.40, ycuf+.04, .14), .0010, 100, FABRIC))
    regions['hose'] = lambda p: np.maximum(hose_reg(p), p[:, 1]-(ycuf-.015))
    # ================================================================== heavy ghillie brogues
    fx = abs(k.bone('foot_L')[0])
    def shoe_f(p):
        y = p[:, 1]; b = f(p); shell = np.maximum(b-.0050-.0010*ss(yshoe-.02, yshoe, y), y-yshoe)
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .022), p[:, 2]])-.0085, y-.021, -y-.0004])
        welt = np.maximum(f(np.c_[p[:, 0], np.full(len(p), .026), p[:, 2]])-.0105, np.abs(y-.024)-.0035)
        tongue = np.maximum.reduce([np.maximum(b-.0092, .0020-b), np.abs(np.abs(p[:, 0])-fx)-.030, p[:, 2]-(J['ankle'][2]+.075), (J['ankle'][2]+.01)-p[:, 2], y-(yshoe+.030), yank-.03-y])
        lx = np.abs(p[:, 0])-fx; lz = p[:, 2]-J['ankle'][2]; thong = np.full(len(p), 1.)   # crossed thongs round the ankle, over the hose
        for yl, sl in ((yshoe+.022, .55), (yshoe+.022, -.55), (yshoe+.055, .45), (yshoe+.055, -.45)):
            thong = np.minimum(thong, np.maximum(np.maximum(b-.0084, .0010-b), np.abs(y-yl-sl*lx*np.sign(lz+.04))-.0028))
        thong = np.maximum(thong, y-(yshoe+.075))
        return np.minimum.reduce([shell, sole, welt, tongue, thong])
    parts.append(k.part('brogues', Fn(shoe_f), (-.40, -.005, -.20), (.40, yshoe+.09, .40), .0014, 1800, LEATHER))
    regions['brogues'] = lambda p: np.maximum(p[:, 1]-yshoe+.002, np.abs(p[:, 0])-.40)
    # ================================================================== leather strap on the left wrist
    def wrist_f(p):
        t, dd = k.arm_t(p, 1); return np.maximum.reduce([np.abs(f(p)-.0030)-.0026, np.maximum(1.80-t, t-1.93)*.25, -p[:, 0]+.10, dd-.12])
    wl = k.bone('hand_L')
    parts.append(Part('wriststrap', Fn(wrist_f), wl-.12, wl+.08, .0012, 160, LEATHER, rigid='forearmTw_L'))
    # ================================================================== the beard: one soft mass from the jaw line to the upper chest
    F = B['face']; mm2m = k.hd.s/1000.; chin = k.from_head_mm(V(0, -132, 62)); ybeard = chin[1]-.215
    def jaw_f(p):
        q = k.head_mm(p); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
        ye = -84.+70.*ss(36, 66, x); ze = -12.-33.*ss(-110, -150, y)                         # the cheek line and the back edge under the ear
        w = ss(ye, ye-16., y)*ss(ze, ze+14., z)*ss(-172., -150., y)                              # thin at the edges, so the beard grows out of the face
        th = (1.4+(10.6+9.*ss(-40, -120, y)+2.*noise(q, 12., 11))*w)*mm2m
        return rmax([f(p)-th, (y-ye-1.)*mm2m, (ze-1.-z)*mm2m, (-174.-y)*mm2m], .006)      # rounded: no flat cut faces under the jaw     # jaw, chin and throat only: the blobs hang below
    blobs = []
    for i, (w_, d_) in enumerate(((.078, .038), (.090, .040), (.084, .036), (.062, .028))):      # a full but shorter beard; the braid carries the length
        y_ = chin[1]-.030-i*.036; z_ = k.front_z(0., y_)+d_*.45; blobs.append(Ellipsoid(V(0, y_, z_), (w_, .046, d_)))
    def beard_f(p):
        d = Union([Fn(jaw_f, chin-V(.18, .18, .22), chin+.18)]+blobs, k=.030)(p); q = p*1000.
        clump = (.0022*noise(np.c_[q[:, 0]*.8, q[:, 1]*.25, q[:, 2]*.8], 8., 12)+.0008*noise(q, 6., 13))*ss(-.004, -.012, d)   # soft clumps, none at the thin edges
        return d-clump
    def beard_w(v):
        q = k.head_mm(v); a = ss(chin[1]-.02, chin[1]-.20, v[:, 1]); cheek = ss(62, 40, np.abs(q[:, 0]))*ss(-40, -95, q[:, 1])
        return {'jaw': .5*(1-a)*cheek, 'head': (1-a)*(.3+.5*(1-cheek)), 'spine3': .2*(1-a)+a}
    blo = k.from_head_mm(V(-110, -60, -60)); bhi = k.from_head_mm(V(110, 30, 140))
    lo_ = np.minimum(np.minimum(blo, bhi), V(-.17, ybeard-.07, -.06)); hi_ = np.maximum(np.maximum(blo, bhi), V(.17, chin[1], .32))   # roomy: a box that clips the mass leaves a flat wall
    parts.append(Part('beard', Fn(beard_f), lo_, hi_, .0018, 2400, HAIRVOL, keep=lambda p: f(p) > -.002, weights=beard_w))
    # ================================================================== the braid from the beard's lower centre, ending in the iron plough ring
    ytip = Y['chest']-.170; y_b0 = chin[1]-.10
    zb0 = blobs[-2].c[2]+blobs[-2].r[2]*.55
    bp = [(0., y, k.front_z(0.004, y)+.026+(zb0-k.front_z(0.004, y_b0)-.014)*ss(ytip+.06, y_b0, y)) for y in np.linspace(y_b0, ytip, 12)]
    bp = _poly(bp, 60)
    tt = np.linspace(0, 1, len(bp)); tang = nrm(np.gradient(bp, axis=0)); side = -nrm(np.cross(tang, V(0, 0, 1))); fwd = nrm(np.cross(side, tang))
    wid = .025-.007*tt; strands = []; turns = 6.5
    for i in range(3):                                         # three-strand plait: figure-of-eight paths a third of a turn apart
        ph = tt*turns*2*np.pi+i*2*np.pi/3; c_ = bp+side*(np.sin(ph)*wid)[:, None]+fwd*(np.sin(2*ph)*.27*wid)[:, None]; rs = .0135-.0040*tt
        for j in range(len(c_)-1): strands.append(Capsule(c_[j], c_[j+1], rs[j], rs[j+1]))
    tie = bp[-1]
    wrap = Capsule(tie-tang[-1]*.012, tie+tang[-1]*.010, .0100, .0092)
    tail = [Capsule(tie, tie+V(.006*s_, -.034, .004), .0056, .0026) for s_ in (-1, 1, 0)]
    ring_c = tie+V(0, -.046, .006); ring = k.ring(ring_c, nrm(V(0, .10, 1)), .0330, .0068)
    parts.append(Part('braid', Union(strands+[wrap]+tail, k=.003), bp.min(0)-.05, bp.max(0)+.06, .0012, 1600, HAIRVOL, rigid='spine3', keep=lambda p: f(p) > -.002))
    parts.append(Part('ring', ring, ring_c-.05, ring_c+.05, .0008, 360, METAL, rigid='spine3'))
    info = dict(zc=zc, ytop=ytop, yhem=yhem, yb=yb, SP=SP, SL=SL, efr=efr, FR=FR, el=el, A0=A0, A1=A1, ts=ts, hy=hy, hoops_x=hoops_x,
                hfr=hfr, wr=wr, cz_h=cz_h, bp=bp, chin=chin, ycuf=ycuf, ytopH=ytopH, yshoe=yshoe, EDGE=EDGE, hose=hose_col)
    return parts, regions, info

# ====================================================================== paint
def _knot(u, w, P=.026):
    """A plaited knot band: two families of diagonal strands with over-under crossings. Returns (height 0..1, groove 0..1)."""
    a = (u+w)/P; b = (u-w)/P; fa = np.abs(a-np.round(a)); fb = np.abs(b-np.round(b)); sa = ss(.20, .12, fa); sb = ss(.20, .12, fb)
    cell = (np.floor(a+.5)+np.floor(b+.5)) % 2; top_a = np.where(cell > .5, 1., .55); top_b = np.where(cell > .5, .55, 1.)
    h = np.maximum(sa*top_a, sb*top_b); edge = np.maximum(ss(.26, .20, fa)*(1-sa), ss(.26, .20, fb)*(1-sb)); return h, edge

def _iron(C_, q, N, k1):
    hi = np.clip(.5+N[:, 2]*.4+.5*k1, 0, 1); rust = np.clip(fbm(q, 4.)*1.2-.35, 0, 1)
    c = C_['iron']*(.85+.35*hi[:, None]); c = c*(1-rust[:, None]*.6)+lin('#5a3420')*rust[:, None]*.6
    return c, .03e-3*noise(q, 1.8, 6)-.02e-3*rust, .42+.30*rust-.18*hi

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}; C_['hose'] = lin(info.get('hose', PAL['hose']))
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .5, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1, k2, k3 = g1[m], g2[m], g3[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'kilt':
                th = np.arctan2(x, z-info['zc']); c, tw = tartan(th*.30, y, q)
                dirt = ss(info['yhem']+.10, info['yhem'], y)*(.25+.25*k2); fray = ss(info['yhem']+.012, info['yhem']-.01, y)
                c = c*(1-.35*dirt[:, None])+C_['leather']*.2*dirt[:, None]; c = c*(1-fray[:, None]*.25)+C_['light']*fray[:, None]*.25
                edge = gs((th-info['EDGE'])/.012, 1)                                    # the apron's fringed selvedge
                C[m] = c; H[m] = .010e-3*tw+.03e-3*k1+.02e-3*k3-edge*.25e-3*(np.sin(y*1400) > 0); R[m] = .82+.06*k2; AO[m] = 1-.15*edge
            elif nm == 'belt':
                d = np.abs(y-info['yb']); stitch = gs((d-.026)/.0009, 1)*(np.sin(np.arctan2(x, z)*480) > .2)
                c, h, r = paint_material(LEATHER, C_['leather']*.85, p, Nm, wear=.35+.4*ss(.028, .033, d), seed=3)
                C[m] = c*(1-.35*stitch[:, None]); H[m] = h-stitch*.12e-3-gs((d-.032)/.0012, 1)*.08e-3; R[m] = r
            elif nm in ('irons', 'ring'):
                C[m], H[m], R[m] = _iron(C_, q, Nm, k1)
            elif nm == 'sash':
                SP = info['SP']; d, t = _seg_dist(p, SP); i = np.clip((t*(len(SP)-1)).astype(int), 0, len(SP)-2); dirv = nrm(SP[i+1]-SP[i])
                acr = (np.cross(dirv, Nm)*(p-SP[i])).sum(1); c, tw = tartan(acr, t*info['SL'][-1], q); fold = np.sin(acr*2*np.pi/.028+3*k2)
                c = c*(1-.18*ss(.042, .052, np.abs(acr))[:, None])
                C[m] = c; H[m] = .18e-3*fold+.01e-3*tw+.02e-3*k1; R[m] = .84+.05*k2; AO[m] = 1-.12*np.clip(-fold, 0, 1)
            elif nm == 'sash_end':
                c, tw = tartan(z+.3, y, q); fr = ss(info['efr']+.004, info['efr']-.006, y); tw2 = np.sin(y*2600+z*900)
                C[m] = c*(1+.12*fr[:, None]*tw2[:, None]); H[m] = .01e-3*tw+.02e-3*k1+fr*.06e-3*tw2; R[m] = .86
            elif nm == 'brace':
                qq = (p-info['el'])@info['FR']; xa = qq[:, 0]; w = qq[:, 2]; hoop = np.zeros(len(p))
                for i, xi in enumerate(info['hoops_x']): hoop = np.maximum(hoop, ss(.0165 if i == 1 else .0135, .0145 if i == 1 else .0115, np.abs(xa-xi)))
                # oak: grain along the arm, carved knotwork between the hoops on the back and palm faces, darker where it is gripped
                grain = np.sin(xa*90+w*1400+6*fbm(np.c_[xa*1000/9, w*1000/.9, qq[:, 1]*1000/4], 1.))*.5+.5; fl_ = fbm(np.c_[xa*1000/40, w*1000/2.5, qq[:, 1]*1000/6], 1.)
                oak = C_['oak']*(.70+.18*grain[:, None]+.16*fl_[:, None])*V(1, .93, .86)
                kh, ke = _knot(xa, w); gap = np.min(np.abs(xa[:, None]-np.array(info['hoops_x'])[None]), 1)
                inb = ss(.012, .016, gap)*ss(info['A0']+.014, info['A0']+.024, xa)*ss(info['A1']-.008, info['A1']-.018, xa)
                face = ss(.35, .65, np.abs(qq[:, 1])/np.maximum(np.interp(xa, info['ts'], info['hy'])+.02, 1e-3)); carve = inb*face; groove = carve*ke
                oak = oak*(1-.45*groove[:, None])*(1+.10*carve[:, None]*kh[:, None])*(1-.20*ss(.3, .9, k2)[:, None]*ss(info['A1']-.08, info['A1'], xa)[:, None])
                ic, ih, ir = _iron(C_, q, Nm, k1)
                C[m] = oak*(1-hoop[:, None])+ic*hoop[:, None]
                H[m] = (1-hoop)*(.06e-3*grain+.30e-3*carve*kh-.20e-3*groove)+hoop*ih; R[m] = (1-hoop)*(.62-.12*grain)+hoop*ir; AO[m] = 1-.35*groove
            elif nm == 'handplate':
                qq = (p-info['wr'])@info['hfr']; plate = (body(p) > .0055).astype(float)
                grain = np.sin(qq[:, 0]*120+qq[:, 2]*900+5*fbm(q, 6.))*.5+.5; kh, ke = _knot(qq[:, 0], qq[:, 2]-info['cz_h'], .022)
                oak = C_['oak']*(.70+.18*grain[:, None])*V(1, .93, .86)*(1-.40*ke[:, None])
                lc, lh, lr = paint_material(LEATHER, C_['leather'], p, Nm, wear=.5, seed=5)
                C[m] = oak*plate[:, None]+lc*(1-plate[:, None]); H[m] = plate*(.25e-3*kh-.15e-3*ke)+(1-plate)*lh; R[m] = plate*(.6-.1*grain)+(1-plate)*lr
            elif nm in ('lining', 'wriststrap'):
                C[m], H[m], R[m] = paint_material(LEATHER, C_['leather']*(.75 if nm == 'lining' else .9), p, Nm, wear=.45, seed=7)
            elif nm == 'hose':
                rib = np.sin(np.arctan2(np.abs(x)-.15, z)*64); top = ss(info['ytopH']-.010, info['ytopH']-.004, y)
                c = C_['hose']*(1+.08*k2[:, None])*(1+.06*rib[:, None]); band = gs((y-(info['ytopH']-.016))/.003, 1); c = c*(1-band[:, None])+C_['brick']*band[:, None]
                mud = ss(info['yshoe']+.09, info['yshoe'], y)*(.3+.3*k2); c = c*(1-.4*mud[:, None])
                C[m] = c; H[m] = .06e-3*rib*(1-top)+.02e-3*k1+.04e-3*fbm(q, 2.); R[m] = .90
            elif nm == 'flashes':
                C[m] = C_['brick']*(1+.1*k2[:, None]); H[m] = .02e-3*k1; R[m] = .85
            elif nm == 'brogues':
                c, h, r = paint_material(LEATHER, C_['leather']*.8, p, Nm, wear=.4, seed=9)
                sole = ss(.024, .018, y); c = c*(1-sole[:, None])+lin('#2a201a')*sole[:, None]
                ax_ = np.abs(x); seam = gs((z-(.14+.25*(ax_-.15)))/.004, 1)*ss(.022, .03, y)+gs((y-(.045+.08*(z-.10)))/.004, 1)*ss(.08, .14, z)   # brogue punching
                holes = seam*(np.sin(z*900+ax_*600)*np.sin(y*700) > .3); mud = ss(.05, .02, y)*(.3+.4*k2)
                c = c*(1-.5*holes[:, None])*(1-.3*mud[:, None])+lin('#3a2c20')*.3*mud[:, None]
                C[m] = c; H[m] = h-holes*.25e-3-seam*.05e-3; R[m] = r+.15*mud
            elif nm in ('braid', 'beard'):
                if nm == 'braid':
                    d, t = _seg_dist(p, info['bp']); i = np.clip((t*(len(info['bp'])-1)).astype(int), 0, len(info['bp'])-2); sd = nrm(info['bp'][i+1]-info['bp'][i])
                else:
                    t = np.zeros(len(p)); sd = nrm(np.c_[x*1.2, -np.ones(len(p)), (z-info['chin'][2])*.4])
                fl = q-sd*(q*sd).sum(1, keepdims=True)                                          # across the strands only: long streaks, sized for the 2.7 mm texel
                st = noise(fl, 6., 21)*.6+noise(fl, 14., 22)*.4; c = C_['hair']*(.80+.30*np.clip(.5+st, 0, 1))[:, None]
                streak = ss(.25, .65, noise(fl, 11., 4))*.35
                c = c*(1-streak[:, None])+C_["white"]*.85*streak[:, None]; h = .16e-3*st; r = .78+.08*np.clip(st, -1, 1)
                if nm == 'braid': c[t > .985] = C_['leather']*.7
                C[m] = c; H[m] = h; R[m] = r
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
