"""Costume as fields over the body: cloth is the body's own surface pushed out by a thickness and cut by a region; straps are
thin layers over the cloth limited to a ribbon round a path; hard props (tank, plate, buckles, rings, bracer) are solids.
Every part also says its material and how it is painted (paint()). Body metres. The pieces are those of the fighter sheet."""
import json
import numpy as np
from sdf import V, length, nrm, ss, gs, Fn, Union, Capsule, Ellipsoid, RBox, Sphere, frame_from
from facepaint import noise, fbm

# materials (vertex 'mat' byte, see FORMAT.md). CLOTH is stretch cloth (neoprene, spandex: soft sheen), FABRIC woven cloth
# (linen, canvas, wool, denim: matte with a faint sheen), STONE matte mineral, GLOW self-lit (albedo is the emitted colour).
SKIN, EYE, MOUTH, HAIRCAP, STRAND, TEAR, CLOTH, LEATHER, METAL, NACRE, ROPE, RUBBER, STONE, FABRIC, GLOW, HAIRVOL = range(16)
# HAIRVOL: a solid hair shape (bun, plait, ponytail, bob, puffs, long hair): matte with a soft highlight along the strands
GEAR_MATS = dict(cloth=CLOTH, neoprene=CLOTH, spandex=CLOTH, lycra=CLOTH, leather=LEATHER, metal=METAL, brass=METAL, steel=METAL, iron=METAL, gold=METAL,
                 silver=METAL, chrome=METAL, nacre=NACRE, pearl=NACRE, shell=NACRE, rope=ROPE, cord=ROPE, rubber=RUBBER, plastic=RUBBER, stone=STONE, slate=STONE,
                 ceramic=STONE, bone=STONE, fabric=FABRIC, linen=FABRIC, canvas=FABRIC, wool=FABRIC, denim=FABRIC, cotton=FABRIC, silk=FABRIC, glow=GLOW, light=GLOW, neon=GLOW)
def material_of(text, default=None):
    """Sheet material words -> material id: 'metal brass' -> METAL, 'cloth' with linen notes -> FABRIC."""
    t = str(text).lower(); found = [GEAR_MATS[k] for k in GEAR_MATS if k in t.split() or k in t]
    if not found: return default if default is not None else FABRIC
    if CLOTH in found and FABRIC in found: return FABRIC
    return found[0]

def lin(h):
    h = h.lstrip('#'); c = np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)]); return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)

class Part:
    """weights: optional fn(v (n,3)) -> dense (n, n_bones) skin weights, used instead of the body's (skirts, coat tails)."""
    def __init__(s, name, field, lo, hi, h, tris, mat, rigid=None, paint=None, keep=None, weights=None):
        s.name, s.field, s.lo, s.hi, s.h, s.tris, s.mat, s.rigid, s.paint, s.keep, s.weights = name, field, np.asarray(lo, float), np.asarray(hi, float), h, tris, mat, rigid, paint, keep, weights

def _poly(pts, n=60):
    pts = np.asarray(pts, float); d = np.r_[0, np.cumsum(length(np.diff(pts, axis=0)))]; s = np.linspace(0, d[-1], n); return np.stack([np.interp(s, d, pts[:, i]) for i in range(3)], 1)

def _seg_dist(p, P):
    best = np.full(len(p), np.inf); tt = np.zeros(len(p)); acc = 0.; L = length(np.diff(P, axis=0)); tot = L.sum()
    for i in range(len(P)-1):
        a, b = P[i], P[i+1]; d = b-a; t = np.clip(((p-a)@d)/max(d@d, 1e-12), 0, 1); q = length(p-a-t[:, None]*d); m = q < best; best[m] = q[m]; tt[m] = (acc+t[m]*L[i])/tot; acc += L[i]
    return best, tt

def project(f, P, off, it=12):
    P = np.array(P, float)
    for _ in range(it):
        e = 4e-4; g = np.stack([f(P+e*np.eye(3)[i])-f(P-e*np.eye(3)[i]) for i in range(3)], -1); g = g/np.maximum(length(g)[:, None], 1e-9); P = P-g*np.clip(f(P)-off, -.02, .02)[:, None]
    return P

def back_z(f, x, y, z0=-.45):
    z = np.full(np.shape(x), z0, float); p = lambda: np.stack([np.broadcast_to(x, z.shape), np.broadcast_to(y, z.shape), z], -1).reshape(-1, 3)
    for _ in range(120): d = f(p()).reshape(z.shape); z = np.minimum(z+np.where(d > .0002, np.clip(d, .0002, .03)*.9, 0), .0)
    return z
def front_z(f, x, y, z0=.45):
    z = np.full(np.shape(x), z0, float); p = lambda: np.stack([np.broadcast_to(x, z.shape), np.broadcast_to(y, z.shape), z], -1).reshape(-1, 3)
    for _ in range(120): d = f(p()).reshape(z.shape); z = np.maximum(z-np.where(d > .0002, np.clip(d, .0002, .03)*.9, 0), .0)
    return z

def build(B, S, spec):
    """Returns (parts, regions, info). regions: dict of functions p -> signed distance into the region (negative inside),
    used to cut the skin away under cloth. A module tools/charbuild/costumes/<id>.py, if there is one, builds the costume;
    else Meridian's own below; else a plain costume from the sheet's 'covers' lists (generic()). See COSTUMES.md."""
    mod = costume_module(spec.get('id'))
    if mod is not None: out = mod.build(B, S, spec); out[2].setdefault('_module', mod)
    elif spec.get('id') == 'meridian': out = build_meridian(B, S, spec)
    else: out = generic(B, S, spec)
    parts, regions, info = out
    if not info.get('no_jewellery') and not any(P_.name.startswith('jewel_') for P_ in parts):
        jw, cols = jewellery(B, spec); parts = list(parts)+jw; info['_jewels'] = cols
    return parts, regions, info

def jewellery(B, spec):
    """Ear studs and hoops from the sheet's face.jewellery, e.g. {"what": "two gold studs", "where": "left earlobe"} or
    {"what": "small hoops", "where": "both ears, 3 each"}. Rigid on the head, metal, painted gold or silver."""
    import re
    from fig import rot_m
    F = B.get('face'); hd = B['head']; parts = []; cols = {}
    if F is None: return parts, cols
    c = F.c; e = c['ear']*.94; M = rot_m((-.20, .50+c['earout'], -.06)); o = V(73.*c['width'], -5, -15.5)
    sites = [V(4.2, -25., .5), V(4.2, -20.5, -3.0), V(8.4, -8., -15.5), V(9.0, 4., -18.0)]   # ear-local mm: lobe, lobe, helix, helix
    words = dict(one=1, two=2, three=3, four=4, pair=2, double=2, triple=3)
    for j in (spec.get('face') or {}).get('jewellery') or []:
        what = str(j.get('what', '')).lower(); where = str(j.get('where', '')).lower()
        if 'ear' not in where: continue
        hoop = 'hoop' in what or 'ring' in what
        if not hoop and 'stud' not in what and 'earring' not in what: continue
        num = re.findall(r'\d+', what+' '+where); n = int(num[0]) if num else next((v for k_, v in words.items() if k_ in what), 1); n = max(1, min(n, len(sites)))
        sides = [1, -1] if ('both' in where or 'ears' in where) else ([-1] if 'right' in where else [1])
        col = '#c9ccd1' if ('silver' in what or 'steel' in what) else '#d6a548'
        sph, tor = [], []
        for sd in sides:
            for q in sites[:n]:
                ph = ((q*e)@M.T+o)*V(sd, 1, 1); pm = hd.o+ph*hd.s/1000.
                if hoop:
                    ax = (V(0, 0, 1.)@M.T)*V(sd, 1, 1); ax = ax/np.linalg.norm(ax); R = .0042 if 'small' in what else .0065
                    tor.append((pm-V(0, R-.0008, 0), ax, R))
                else:
                    out_ = (V(1., 0, 0)@M.T)*V(sd, 1, 1); out_ = out_/np.linalg.norm(out_); sph.append(pm+out_*.0026)
        def field(p, sph=sph, tor=tor):
            d = np.full(p.shape[:-1], 1.)
            for cc in sph: d = np.minimum(d, length(p-cc)-.0016)
            for cc, ax, R in tor:
                q = p-cc; h = q@ax; rad = length(q-h[..., None]*ax); d = np.minimum(d, np.sqrt((rad-R)**2+h*h)-.00065)
            return d
        pts = np.array(sph+[t[0] for t in tor]); lo = pts.min(0)-.009; hi = pts.max(0)+.009
        name = f'jewel_{len(parts)}'; parts.append(Part(name, field, lo, hi, .0003, 90*len(pts), METAL, rigid='head')); cols[name] = col
    return parts, cols

def costume_module(fid):
    import importlib, os
    if not fid or not os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'costumes', f'{fid}.py')): return None
    return importlib.import_module(f'costumes.{fid}')

def painter(spec, info, f):
    """Returns paint(P, N, mat, part_names) -> dict(albedo (n,3) linear, height (n,) metres, rough (n,), ao (n,))."""
    mod = info.get('_module')
    if mod is not None: inner = mod.painter(spec, info, f)
    elif info.get('_generic'): inner = generic_painter(spec, info, f)
    else: inner = painter_meridian(spec, info, f)
    jw = info.get('_jewels') or {}
    if not jw: return inner
    def paint(P, N, mat, names):                                # jewellery parts are painted here, the rest by the costume
        names = np.asarray(names); m = np.isin(names, list(jw))
        if not m.any(): return inner(P, N, mat, names)
        out = {}; n = len(P)
        if (~m).any():
            r = inner(P[~m], N[~m], mat, names[~m])
            for k_, v_ in r.items(): a = np.zeros((n,)+np.shape(v_)[1:]); a[~m] = v_; out[k_] = a
        out.setdefault('albedo', np.zeros((n, 3))); out.setdefault('height', np.zeros(n)); out.setdefault('rough', np.full(n, .5)); out.setdefault('ao', np.ones(n))
        for nm, col in jw.items():
            mm = names == nm
            if not mm.any(): continue
            a, h, r = paint_material(METAL, lin(col), P[mm], N[mm], wear=.15, seed=7)
            out['albedo'][mm] = a; out['height'][mm] = h; out['rough'][mm] = np.minimum(r, .32); out['ao'][mm] = 1.
        return out
    return paint

def build_meridian(B, S, spec):
    body = B['field']; J = B['J']; hd = B['head']; f = lambda p: body.f(p) if hasattr(body, 'f') else body(p)
    yp = J['pelvis'][1]; ys = J['shoulder'][1]; ya = J['ankle'][1]
    hy = lambda p: hd.to_head(p)[:, 1]; hz = lambda p: hd.to_head(p)[:, 2]
    # ---------------------------------------------------------------- vest: high neck, American armholes, down to the hips
    xl_y = ys+np.array([-.24, -.12, -.085, -.055, -.025, 0., .03, .06, .10]); xl_v = np.array([.26, .21, .158, .128, .108, .097, .086, .077, .071])
    vest_bot = yp+.005
    def vest_reg(p):
        x, y = np.abs(p[:, 0]), p[:, 1]; top = hy(p)-(-131.-16*ss(35, -40, hz(p)))
        return np.maximum.reduce([(vest_bot-y), top*hd.s/1000., x-np.interp(y, xl_y, xl_v)])
    zipx = lambda p: np.abs(p[:, 0])
    def vest_t(p):
        y = p[:, 1]; t = .0032+.0030*ss(J['neck'][1]-.01, J['neck2'][1]+.03, y)
        return t
    vest = Fn(lambda p: np.maximum(f(p)-vest_t(p), vest_reg(p)))
    # ---------------------------------------------------------------- leggings and boots
    waist = yp+.115; boot = ya+.095
    kn = J['knee']
    def leg_reg(p): x, y = np.abs(p[:, 0]), p[:, 1]; return np.maximum.reduce([y-waist, boot-.012-y, x-.30])
    def leg_t(p):
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; k = q-(kn+V(0, .005, .05)); pad = ss(1.0, .80, length(k*V(1/.062, 1/.075, 1/.05)))*(q[:, 2] > kn[2]-.01)
        return .0016+.0042*pad
    legs = Fn(lambda p: np.maximum(f(p)-leg_t(p), leg_reg(p)))
    def boot_reg(p): x, y = np.abs(p[:, 0]), p[:, 1]; return np.maximum(y-boot, x-.30)
    def boot_f(p):
        y = p[:, 1]; shell = np.maximum(f(p)-.0034-.0016*ss(boot-.03, boot, y), boot_reg(p))
        sole = np.maximum(f(np.c_[p[:, 0], np.maximum(p[:, 1], .02), p[:, 2]]*V(1, 1, 1))-.0055, p[:, 1]-.016)
        sole = np.maximum(sole, -p[:, 1]-.0005)
        # split toe: a groove between the big toe and the rest
        q = np.c_[np.abs(p[:, 0]), p[:, 1], p[:, 2]]; tx = J['toe'][0]-.012; gro = np.maximum.reduce([.0035-np.abs(q[:, 0]-tx-.004*(q[:, 2]-J['toe'][2])), q[:, 2]-(J['toe'][2]+.08), (J['ball'][2]+.015)-q[:, 2]])
        return np.minimum(shell, sole)
    boots = Fn(boot_f)
    regions = dict(vest=vest_reg, legs=leg_reg, boots=boot_reg)
    # ---------------------------------------------------------------- harness
    cloth = Fn(lambda p: f(p)-np.where(p[:, 1] > waist-.02, vest_t(p), leg_t(p)))
    zf = lambda x, y: float(front_z(f, np.array([x]), np.array([y]))[0]); zb = lambda x, y: float(back_z(f, np.array([x]), np.array([y]))[0])
    y_plate = ys-.150; yb = yp+.070; yl = J['knee'][1]+.20; hyb = yb
    paths = []
    for sx in (1, -1):
        P = [(sx*.032, y_plate+.030, zf(sx*.032, y_plate+.03)), (sx*.060, ys-.07, zf(sx*.06, ys-.07)), (sx*.080, ys+.005, zf(sx*.08, ys+.005)-.01), (sx*.085, ys+.035, -.005),
             (sx*.080, ys+.005, zb(sx*.08, ys+.005)+.01), (sx*.075, ys-.10, zb(sx*.075, ys-.10)), (sx*.070, yb+.02, zb(sx*.07, yb+.02))]
        paths.append(('shoulder', _poly(P, 90), .0205))
        P = [(sx*.150, yb-.02, zf(sx*.15, yb-.02)*.2), (sx*.150, (yb+yl)/2, zf(sx*.15, (yb+yl)/2)*.2), (sx*.140, yl+.02, zf(sx*.14, yl+.02)*.2)]
        paths.append(('thighstrap', _poly(P, 40), .0175))
    paths.append(('center', _poly([(0, y_plate-.035, zf(0, y_plate-.035)), (0, yb, zf(0, yb))], 30), .020))
    lay0, lay1 = .0004, .0040
    proj = []
    for nm, P, w in paths: proj.append((nm, project(cloth, P, (lay0+lay1)/2), w))
    def harness_f(p):
        c = cloth(p); layer = np.abs(c-(lay0+lay1)/2)-(lay1-lay0)/2; out = np.full(len(p), 1.)
        for nm, P, w in proj: d, _ = _seg_dist(p, P); out = np.minimum(out, np.maximum(layer, d-w))
        belt = np.maximum(c-.0058, -(c-.0005)); belt = np.maximum(belt, np.abs(p[:, 1]-yb)-.026); belt = np.maximum(belt, np.abs(p[:, 0])-.40)
        loops = np.maximum(np.abs(c-.0025)-.0018, np.abs(p[:, 1]-yl)-.018); loops = np.maximum(loops, .02-np.abs(p[:, 0]))
        return np.minimum.reduce([out, belt, loops])
    harness = Fn(harness_f)
    # chest plate: a shell oval on the sternum, on a leather back
    pc = project(cloth, np.array([[0, y_plate, zf(0, y_plate)]]), .010)[0]
    e = 4e-4; g = np.array([cloth(pc[None]+e*np.eye(3)[i])[0]-cloth(pc[None]-e*np.eye(3)[i])[0] for i in range(3)]); n0 = nrm(g)
    Rp = frame_from(n0, V(0, 1, 0)); Rp = np.stack([Rp[:, 0], Rp[:, 1], Rp[:, 2]], 1)
    plate = Ellipsoid(pc+n0*.000, (.055, .040, .0075), Rp); back = Ellipsoid(pc-n0*.003, (.061, .046, .006), Rp)
    def bezel_f(p, pc=pc, Rp=Rp):
        q = (p-pc)@Rp; e = np.hypot(q[:, 0]/.0565, q[:, 1]/.0415); return np.hypot((e-1.)*.048, q[:, 2]-.0012)-.0028
    bezel = Fn(bezel_f, pc-.08, pc+.08)
    # buckles on the front shoulder straps and beside the belt front; D-rings at the belt sides
    metal = []
    for nm, P, w in proj:
        if nm == 'shoulder':
            i = 12; c0 = P[i]; d0 = nrm(P[i+1]-P[i-1]); nn = nrm(np.cross(d0, V(1, 0, 0)) if abs(d0[0]) < .9 else V(0, 0, 1)); nn = nn if nn[2] > 0 else -nn
            metal.append(('buckle', RBox(c0+nn*.004, (.016, .026, .0032), .0012, _fr(d0, nn))))
    for sx in (1, -1):
        c0 = np.array([sx*(_side_x(f, yb-.030, .0)+.011), yb-.030, 0.]); c0 = project(cloth, c0[None], .011)[0]
        metal.append(('dring', _Torus(c0, nrm(V(sx, 0, 0)), .016, .0032)))
    bz = zf(0, yb)
    metal.append(('buckle', RBox(project(cloth, np.array([[0, yb, bz]]), .0085)[0], (.034, .030, .0040), .0015, np.eye(3))))
    # tank: valve up behind the right shoulder (-x), down across the back toward the left hip
    top = np.array([-.115, ys+.045, 0.]); bot = np.array([.115, yp+.06, 0.])
    sl = nrm(top-bot)*.145; top, bot = top-sl, bot-sl          # art: slid 14.5 cm down its own axis, bottom cap on the left hip, wheel ~10 cm over the right shoulder
    top[2] = zb(top[0]*.7, top[1]-.04)-.092; bot[2] = zb(bot[0]*.7, bot[1]+.03)-.094
    ax = nrm(top-bot); L = .55; mid = (top+bot)/2; a = mid-ax*(L/2-.075); b = mid+ax*(L/2-.075)
    tank = _Cyl(a, b, .084, .072)
    valve = Union([Capsule(b+ax*.06, b+ax*.105, .016, .016), Capsule(b+ax*.098-nrm(np.cross(ax, V(0, 0, 1)))*.03, b+ax*.098+nrm(np.cross(ax, V(0, 0, 1)))*.03, .011, .011),
                   _Torus(b+ax*.13, ax, .022, .0045), Capsule(b+ax*.10, b+ax*.135, .006, .006)], k=.004)
    # rescue line: a coil of rope on the left hip, clipped to the D-ring
    rope_side = -1. if 'right hip' in json.dumps(spec.get('props', [])).lower() else 1.
    hipc = np.array([.0, yb-.115, 0.]); hipc[0] = rope_side*(float(_side_x(f, hipc[1], .0))+.040); hipc[2] = .010
    coil = []
    rng = np.random.default_rng(7)
    rs = V(rope_side, 1, 1)
    # the sheet: 22 cm across with a 6.4 cm hole, so the turns fill radii 4-10 cm in two layers; a 30 cm tail hangs off the bottom
    cax = nrm(V(rope_side, .04, .25*rope_side))
    for lay in (-1, 1):
        for i, R_ in enumerate(np.linspace(.0405, .1015, 5)):
            coil.append(_Torus(hipc+cax*(.0075*lay+.002*rng.normal())+rng.normal(0, .002, 3), nrm(cax+rng.normal(0, .03, 3)), R_+.002*rng.normal(), .0085))
    t0 = hipc+V(.020, -.100, .035)*rs; t1 = hipc+V(.026, -.25, .055)*rs; t2 = hipc+V(.018, -.40, .040)*rs
    coil.append(Capsule(t0, t1, .0085, .0085)); coil.append(Capsule(t1, t2, .0085, .0080))
    rope = Union(coil, k=.003)
    # bracer on the right forearm: a brass sleeve, a dive computer on the back of the wrist, a small line reel on the side
    el = S.P('forearm_R'); wr = S.P('hand_R'); fa = wr-el; Lf = length(fa[None])[0]; fd = fa/Lf
    dors = _dorsal(B, -1)
    def bracer_f(p):
        q = p-el; t = q@fd; r = length(q-t[:, None]*fd[None]); band = np.maximum(np.abs(t-Lf*.63)-Lf*.21, 0)
        return np.maximum(f(p)-.0085, np.maximum(-(f(p)-.0035), (np.abs(t-Lf*.63)-Lf*.21)))
    comp_c = el+fd*Lf*.74; comp_c = project(Fn(lambda p: f(p)-.0085), (comp_c+dors*.05)[None], .0085)[0]
    comp = _Cyl(comp_c-dors*.002, comp_c+dors*.010, .019, .017)
    side = nrm(np.cross(fd, dors)); reel_c = project(Fn(lambda p: f(p)-.0085), (el+fd*Lf*.55+side*.06)[None], .0085)[0]
    reel = _Cyl(reel_c-side*.001, reel_c+side*.014, .017, .015)
    bracer = Union([Fn(bracer_f), comp, reel], k=.003)
    kn_side = -1. if 'right thigh' in json.dumps(spec.get('props', [])).lower() else 1.
    kn_s = 'L' if kn_side > 0 else 'R'
    knife, kc0, kRk = _dive_knife(cloth, S.P('thigh_'+kn_s), S.P('calf_'+kn_s), yl-.02, kn_side)   # through the thigh loop at yl
    lo3 = lambda c, r: (np.asarray(c)-r, np.asarray(c)+r)
    parts = [
        Part('vest', vest, (-.30, yp-.04, -.20), (.30, hd.o[1]-.10, .20), .0020, 3600, CLOTH, keep=lambda p: f(p) > -.002),
        Part('legs', legs, (-.30, boot-.05, -.20), (.30, waist+.03, .20), .0022, 2500, CLOTH, keep=lambda p: f(p) > -.002),
        Part('boots', boots, (-.25, -.005, -.12), (.25, boot+.03, .30), .0018, 1600, RUBBER, keep=lambda p: f(p) > -.002),
        Part('harness', harness, (-.42, yl-.06, -.20), (.42, ys+.07, .22), .0012, 3200, LEATHER, keep=lambda p: cloth(p) > -.0002),
        Part('plate', Union([plate, back], k=.002), pc-.08, pc+.08, .0012, 450, NACRE, rigid='spine3'),
        Part('bezel', bezel, pc-.08, pc+.08, .0008, 400, METAL, rigid='spine3'),
        Part('metal', Union([m for _, m in metal], k=.001), (-.30, yb-.08, -.25), (.30, ys+.06, .25), .0008, 450, METAL),
        Part('tank', Union([tank, valve], k=.006), np.minimum(a, b)-.15, np.maximum(a, b)+.20, .0030, 1200, METAL, rigid='spine2'),
        Part('rope', rope, hipc-.16+V(0, -.26, 0), hipc+.16, .0016, 1700, ROPE, rigid='pelvis'),
        Part('bracer', bracer, np.minimum(el, wr)-.09, np.maximum(el, wr)+.09, .0013, 1100, METAL, rigid='forearmTw_R'),
        Part('knife', knife, kc0-.19, kc0+.19, .0012, 650, RUBBER, rigid='thigh_'+kn_s),
    ]
    info = dict(y_plate=y_plate, yb=yb, yl=yl, waist=waist, boot=boot, tank=(a, b, ax), hipc=hipc, knife=(kc0, kRk), plate=(pc, n0, Rp), comp=(comp_c, dors), metal=[(k, m) for k, m in metal],
                zip=lambda p: np.abs(p[:, 0]), vest_reg=vest_reg, hides=dict(legs=vest_reg))    # the leggings' top under the vest can't flicker through
    return parts, regions, info

def _fr(d, n):
    x = nrm(d); z = nrm(n-x*(n@x)); y = np.cross(z, x); return np.stack([x, y, z], 1)

class _Torus(Fn):
    def __init__(s, c, ax, R, r):
        s.c, s.ax, s.R, s.r = np.asarray(c, float), nrm(np.asarray(ax, float)), R, r; s.lo, s.hi = s.c-(R+r)-1e-3, s.c+(R+r)+1e-3
    def f(s, p):
        q = p-s.c; h = q@s.ax; rr = length(q-h[:, None]*s.ax[None]); return np.hypot(rr-s.R, h)-s.r
    def __call__(s, p): return s.f(p)

class _Cyl(Fn):
    """Capped cylinder a->b, radius r, rounded edge of radius r-r2."""
    def __init__(s, a, b, r, r2):
        s.a, s.b, s.r, s.k = np.asarray(a, float), np.asarray(b, float), r, r-r2; L = s.b-s.a; s.L = np.linalg.norm(L); s.d = L/s.L; s.lo, s.hi = np.minimum(s.a, s.b)-r-1e-3, np.maximum(s.a, s.b)+r+1e-3
    def f(s, p):
        q = p-s.a; h = q@s.d-s.L/2; rr = length(q-(q@s.d)[:, None]*s.d[None]); k = s.k
        dx = rr-(s.r-k); dy = np.abs(h)-(s.L/2-k); return np.minimum(np.maximum(dx, dy), 0)+np.hypot(np.maximum(dx, 0), np.maximum(dy, 0))-k
    def __call__(s, p): return s.f(p)

def _side_x(f, y, z):
    x = np.array([.45])                                         # march in from the left; steps are clamped, so a field that is large
    for _ in range(160):                                        # (or not a distance) away from the body can't throw x out to +-72000
        d = f(np.array([[x[0], y, z]])); d = np.where(np.isfinite(d), d, .03)
        if d[0] <= .0002: break
        x = np.clip(x-np.clip(d, .0005, .03)*.9, 0., .45)
        if x[0] <= 0.: break
    return x[0]

def _dorsal(B, sx):
    Rh = B['hand'][3]; d = Rh[:, 1].copy(); d[0] *= sx; return nrm(d)

def _dive_knife(cloth, hip, knee, y, side):
    """A dive knife in a rubber sheath strapped to the outer front of a thigh, tip down, handle up, centred at height y.
    Returns (shape, c0, Rk): Rk columns are the blade axis (down), the width and the surface normal."""
    ax = nrm(knee-hip); s_ = (y-hip[1])/(knee[1]-hip[1]); o = hip+(knee-hip)*s_
    d = nrm(V(.62*side, 0, .78)); d = nrm(d-ax*(d@ax)); c0 = project(cloth, (o+d*.16)[None], .0105)[0]
    e = 4e-4; g = nrm(np.array([cloth(c0[None]+e*np.eye(3)[i])[0]-cloth(c0[None]-e*np.eye(3)[i])[0] for i in range(3)]))
    Rk = _fr(ax-g*(ax@g), g)
    def knife_f(p):
        q = (p-c0)@Rk; t = q[:, 0]
        w = .021-.010*ss(.03, .115, t)                                            # the sheath narrows to the tip
        a = np.stack([np.abs(t-.02)-(.095-.003), np.abs(q[:, 1])-(w-.003), np.abs(q[:, 2])-(.0062-.003)], -1)
        sheath = length(np.maximum(a, 0))+np.minimum(a.max(-1), 0)-.003
        ht = np.clip(t, -.170, -.082); grip = length(np.c_[t-ht, q[:, 1], q[:, 2]*1.25])-.0112
        guard = np.maximum(np.abs(t+.079)-.0035, length(np.c_[q[:, 1]*.85, q[:, 2]*1.35])-.0215)
        return np.minimum.reduce([sheath, grip, guard])
    return Fn(knife_f, c0-.20, c0+.20), c0, Rk

def _paint_knife(p, c0, Rk, sheath_c):
    """Albedo, height, roughness for _dive_knife: black rubber sheath, ribbed grip, steel guard and butt cap."""
    t = (p-c0)@Rk[:, 0]; grip = t < -.0755; steel = (np.abs(t+.079) < .0045) | (t < -.176)
    c = np.tile(sheath_c, (len(p), 1)); c[grip] = sheath_c*1.45; c[steel] = lin('#5d6266')
    rib = (np.sin(t*2*np.pi/.0095) > .2)*grip*(~steel)
    h = .12e-3*rib-.03e-3*ss(.004, .0, np.abs(t-.115))                            # grip ribs, a worn tip
    r = np.where(steel, .30, np.where(grip, .62, .55))
    return c, h, r

# ---------------------------------------------------------------- paint
def painter_meridian(spec, info, f):
    cs = {c['piece']: c for c in spec.get('costume', [])}; pr = {c['piece']: c for c in spec.get('props', [])}
    neo = lin(cs.get('sleeveless high-neck vest', {}).get('color', '#1c2a30')); leather = lin(cs.get('harness', {}).get('color', '#8c3b22')); pearl = lin(cs.get('sternum plate', {}).get('color', '#e8dccb'))
    rust = lin('#7a4a2a'); brass = lin('#b08040'); steel = lin(pr.get('tank', {}).get('color', '#9c5a3a')); ropec = lin(pr.get('rescue line coil', {}).get('color', '#d9a441')); boot = lin('#1a2024'); sole = lin('#4a4d4f'); pad = lin('#2a2a2a')
    a, b, ax = info['tank']
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .45, 3)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; k1, k2, k3 = g1[m], g2[m], g3[m]
            if nm in ('vest', 'legs'):
                c = np.tile(neo, (m.sum(), 1))*(1+.10*k2[:, None]); h = .010e-3*k3+.006e-3*k1; r = .62+.06*k2
                if nm == 'vest':                              # front zip with a rubber pull, side panels a shade darker
                    x = np.abs(p[:, 0]); zf = p[:, 2] > 0; zipm = ss(.0065, .004, x)*zf; teeth = zipm*(np.sin(p[:, 1]*2*np.pi/.0028) > 0)
                    h = h+zipm*.6e-3-ss(.0075, .0065, x)*zf*.5e-3; c = c*(1-zipm[:, None]*.35)+zipm[:, None]*teeth[:, None]*V(.06, .06, .065); r = np.where(zipm > .5, .35, r)
                    pan = gs((x-.105)/.002, 1); h -= pan*.35e-3; c *= (1-.25*ss(.105, .11, x)[:, None]*(1-zipm[:, None]))
                    col = ss(info['y_plate']+.27, info['y_plate']+.29, p[:, 1]); h -= gs((p[:, 1]-(info['y_plate']+.285))/.0015, 1)*.25e-3
                else:
                    knee = np.clip((f(p)-.0026)/.0025, 0, 1); c = c*(1-knee[:, None])+pad*knee[:, None]*(1+.15*k2[:, None]); h += knee*(.03e-3*np.sin(p[:, 1]*700)**8); r = np.where(knee > .5, .75, r)
                C[m] = c; H[m] = h; R[m] = r
            elif nm == 'boots':
                s_ = ss(.020, .014, p[:, 1]); c = boot*(1+.08*k2[:, None]); c = c*(1-s_[:, None])+sole*s_[:, None]*(1+.1*k1[:, None]); h = .01e-3*k3-s_*.15e-3*(np.sin(p[:, 2]*900)**6)
                C[m] = c; H[m] = h; R[m] = .7+.15*s_
            elif nm == 'harness':
                wear = np.clip(.5+.8*k2+ .6*ss(-.3, .8, N[m, 1])*ss(info['y_plate']+.08, info['y_plate']+.20, p[:, 1]), 0, 1.4)
                c = leather*.55*(1+.12*k1[:, None])*(1+.18*wear[:, None]*V(1.0, .80, .70)); c = c*.85+(c@V(.3, .6, .1))[:, None]*.15   # oxblood, sun-faded on top
                h = .02e-3*k3+.015e-3*noise(q, .9, 4)-gs(fbm(q, 4.)/.08, 1)*.01e-3
                C[m] = c; H[m] = h; R[m] = .70-.08*wear+.06*k1                 # matte enough that the key light doesn't turn it salmon
            elif nm == 'plate':
                pc, n0, Rp = info['plate']; behind = ss(-.0005, -.0025, (p-pc)@n0); grow = np.sin(length(q-pc*1000)*1.9+k2*2.5)
                c = pearl*(.62+.10*k2[:, None]+.08*grow[:, None]); c = np.minimum(c, lin('#c9bfb0'))+V(.035, -.018, .040)*(.5+.5*k1[:, None])   # clamped so it can't clip white; the pink-green is a thin tint
                c = c*(1-behind[:, None])+leather*.8*behind[:, None]
                C[m] = c; H[m] = .010e-3*grow*(1-behind); R[m] = .30+.35*behind
            elif nm in ('metal', 'bezel'):
                C[m] = brass*(1+.12*k2[:, None]); H[m] = .006e-3*k3; R[m] = .30+.12*np.clip(k2, 0, 1)
            elif nm == 'tank':
                t = ((p-a)@ax)/np.linalg.norm(b-a); band = ss(.30, .33, t)*ss(.72, .69, t); rr = np.clip(.5+.9*fbm(q, 25.)+.5*k1, 0, 1)
                c = steel*(1+.25*k1[:, None]); paint_ = band*(1-rr*.55); c = c*(1-paint_[:, None])+pearl*paint_[:, None]*(1+.05*k2[:, None])
                valve = t > .98; c[valve] = brass*(1+.15*k2[valve, None])
                C[m] = c; H[m] = .01e-3*k3-.02e-3*rr*(1-band); R[m] = np.where(valve, .28, .35+.4*rr*(1-band)+.1*band)
            elif nm == 'rope':
                tw = np.sin(np.arctan2(q[:, 1], q[:, 2])*0+(q[:, 0]+q[:, 1]+q[:, 2])*2*np.pi/4.0)
                C[m] = ropec*(1+.10*k2[:, None])*(.85+.15*tw[:, None]); H[m] = .25e-3*np.abs(tw)+.02e-3*k3; R[m] = .8
            elif nm == 'knife':
                kc0, kRk = info['knife']; C[m], H[m], R[m] = _paint_knife(p, kc0, kRk, lin(pr.get('dive knife', {}).get('color', '#16191c')))
            elif nm == 'bracer':
                cc, dors = info['comp']; on = ss(.020, .017, length(np.cross(p-cc, dors)[:, :])) * ss(.006, .009, (p-cc)@dors)
                c = brass*(1+.15*k2[:, None]); c = c*(1-on[:, None])+V(.015, .025, .025)*on[:, None]
                C[m] = c; H[m] = .008e-3*k3; R[m] = np.where(on > .5, .08, .30+.15*np.clip(k2, 0, 1))
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint


# ================================================================ kit for costume modules (see COSTUMES.md)
class Kit:
    """Everything a costume module needs about the body, in body metres (feet at y = 0, +z forward, +x the fighter's left).
    k = Kit(B, S, spec); k.f(p) is the body's signed distance (negative inside); p is always an (n, 3) array."""
    def __init__(k, B, S, spec):
        k.B, k.S, k.spec = B, S, spec; body = B['field']; k.f = (lambda p: body.f(p)) if hasattr(body, 'f') else body
        k.J = B['J']; k.hd = B['head']; k.H = B['J']['head'][1]/.912
        J = k.J; k.y = dict(pelvis=J['pelvis'][1], hip=J['hip'][1], waist=J['pelvis'][1]+.115, navel=J['pelvis'][1]+.085, chest=J['spine3'][1], shoulder=J['shoulder'][1],
                            neck=J['neck'][1], knee=J['knee'][1], ankle=J['ankle'][1], boot=J['ankle'][1]+.095, crotch=J['hip'][1]-.06)
        k.covers = {c.get('piece'): c for c in spec.get('costume', [])}; k.props = {c.get('piece'): c for c in spec.get('props', [])}
        # how far from the arm axis torso, sleeves and hands claim the arm: one value so they meet with no gap (13 cm on
        # adults from 1.8 m up; narrow builds less, Bramble ~9 cm)
        k.sw = min(1., abs(float(S.P('upperarm_L')[0]))/.19); k.arm_reach = .13*k.sw
    # ---- where things are
    def bone(k, name): return k.S.P(name)                                  # bind position of a bone (rig.py names)
    def head_mm(k, p): return k.hd.to_head(p)                               # head mm: origin between the pupils, +y up, +z forward
    def from_head_mm(k, q): return k.hd.o+np.asarray(q, float)*k.hd.s/1000.
    def front_z(k, x, y): return float(front_z(k.f, np.array([x]), np.array([y]))[0])   # body surface z seen from the front at (x, y)
    def back_z(k, x, y): return float(back_z(k.f, np.array([x]), np.array([y]))[0])
    def side_x(k, y, z=0.): return float(_side_x(k.f, y, z))                 # body surface x seen from the fighter's left side
    def on(k, P, off=0., field=None): return project(field or k.f, np.atleast_2d(P), off)   # points pushed onto (field = off)
    def arm_t(k, p, side=1):
        """Where p is along the arm: 0 at the shoulder joint, 1 at the elbow, 2 at the wrist (side 1 = left, -1 = right), and
        the distance from the arm's axis."""
        sd = 'L' if side > 0 else 'R'; a, b, c = k.S.P('upperarm_'+sd), k.S.P('forearm_'+sd), k.S.P('hand_'+sd)
        t1, d1 = _along(p, a, b); t2, d2 = _along(p, b, c); use2 = t1 > 1
        return np.where(use2, 1+np.clip(t2, 0, None), t1), np.where(use2, d2, d1)
    def leg_t(k, p, side=1):
        """0 at the hip joint, 1 at the knee, 2 at the ankle, and the distance from the leg's axis."""
        sd = 'L' if side > 0 else 'R'; a, b, c = k.S.P('thigh_'+sd), k.S.P('calf_'+sd), k.S.P('foot_'+sd)
        t1, d1 = _along(p, a, b); t2, d2 = _along(p, b, c); use2 = t1 > 1
        return np.where(use2, 1+np.clip(t2, 0, None), t1), np.where(use2, d2, d1)
    # ---- regions: p -> signed distance into the region (negative inside), in metres
    def torso(k, bottom=None, neck_mm=-150., armhole=1.0):
        """Torso from y = bottom up to a neckline neck_mm (head-mm y; -131 is a high collar, -175 a crew neck, -200 a scoop),
        cut where the arms start: armhole 1 = at the shoulder joint, < 1 cut further in like a vest (.9 American armhole),
        > 1 a cap sleeve over the shoulder."""
        bottom = k.y['pelvis']-.02 if bottom is None else bottom; tc = (armhole-1.)*.5
        sw, reach = k.sw, k.arm_reach
        def r(p):
            cut = np.full(len(p), -1.)
            for s in (1, -1):
                t, d = k.arm_t(p, s); cut = np.maximum(cut, np.where((p[:, 0]*s > .03*sw) & (d < reach), (t-tc)*.25, -1.))
            top = (k.head_mm(p)[:, 1]-neck_mm)*k.hd.s/1000.
            return np.maximum.reduce([bottom-p[:, 1], top, cut])
        return r
    def sleeves(k, t0=0., t1=1.):
        """Both arms between arm_t t0 and t1 (0 shoulder, 1 elbow, 2 wrist): a short sleeve is (0, .45), rolled to the biceps
        (0, .7), long (0, 1.95). Open at the shoulder end: join it to a torso region with np.minimum."""
        def r(p):
            out = np.full(len(p), 1.)
            for s in (1, -1):
                t, d = k.arm_t(p, s); side = (p[:, 0]*s > .02*k.sw)
                out = np.minimum(out, np.where(side & (d < k.arm_reach), np.maximum(t0-t, t-t1)*.25, 1.))   # same reach as torso(): no armpit gap
            return out
        return r
    def legs(k, top=None, bottom=None):
        """Both legs from y = bottom up to y = top (default waist to boot top), including the crotch and the seat."""
        top = k.y['waist'] if top is None else top; bottom = k.y['boot']-.012 if bottom is None else bottom
        return lambda p: np.maximum.reduce([p[:, 1]-top, bottom-p[:, 1], np.abs(p[:, 0])-.32])
    def feet(k, top=None):
        top = k.y['boot'] if top is None else top
        return lambda p: np.maximum(p[:, 1]-top, np.abs(p[:, 0])-.32)
    def hands(k):
        """Both hands from the wrist crease (gloves)."""
        def r(p):
            out = np.full(len(p), 1.)
            for s in (1, -1):
                sd = 'L' if s > 0 else 'R'; Lf = float(length((k.S.P('hand_'+sd)-k.S.P('forearm_'+sd))[None])[0])
                t, d = k.arm_t(p, s); near = d < k.arm_reach+np.clip(t-2, 0, None)*Lf*1.05     # past the wrist d is to the wrist point: the reach grows with the fingers
                out = np.minimum(out, np.where((p[:, 0]*s > .1*k.sw) & near & (t < 3.3), (1.97-t)*.25, 1.))   # near the hand only, not the legs under it
            return out
        return r
    # ---- shapes
    def layer(k, region, thick=.003, under=None):
        """Cloth: the body surface pushed out by thick (metres, a number or a function of p), cut to region. under = a
        field to sit over instead of the body (a coat over a shirt: under = the shirt's own outer field)."""
        base = under or k.f; th = thick if callable(thick) else (lambda p, t=thick: t)
        return Fn(lambda p: np.maximum(base(p)-th(p), region(p)))
    def shell(k, region, t0=.0005, t1=.004, under=None):
        """A layer between offsets t0 and t1 over the body (or 'under'): straps, belts, patches, plates."""
        base = under or k.f
        return Fn(lambda p: np.maximum(np.abs(base(p)-(t0+t1)/2)-(t1-t0)/2, region(p)))
    def path(k, pts, n=60, off=.003, field=None):
        """A polyline through pts, resampled and pushed onto the surface at offset off: for straps, seams, cords."""
        return project(field or k.f, _poly(pts, n), off)
    def strap(k, P, width, t0=.0005, t1=.004, under=None):
        """A strap of half-width 'width' along the projected polyline P, a shell between t0 and t1 over the body."""
        base = under or k.f
        def f(p): d, _ = _seg_dist(p, P); return np.maximum(np.abs(base(p)-(t0+t1)/2)-(t1-t0)/2, d-width)
        return Fn(f)
    def band(k, y, half, t0=.0005, t1=.006, under=None, x_max=.45):
        """A horizontal band round the body at height y (belts, cuffs at the knee)."""
        base = under or k.f
        return Fn(lambda p: np.maximum.reduce([np.abs(base(p)-(t0+t1)/2)-(t1-t0)/2, np.abs(p[:, 1]-y)-half, np.abs(p[:, 0])-x_max]))
    def ring(k, c, axis, R, r): return _Torus(np.asarray(c, float), nrm(np.asarray(axis, float)), R, r)   # torus
    def cyl(k, a, b, r, r2=None): return _Cyl(np.asarray(a, float), np.asarray(b, float), r, r if r2 is None else r2)  # capped, rounded
    def plate(k, c, half, rot=None, r=.001): return RBox(np.asarray(c, float), half, r, np.eye(3) if rot is None else rot)   # rounded box
    def frame(k, z, up=(0, 1, 0)): return frame_from(np.asarray(z, float), np.asarray(up, float))       # columns x, y, z with z = the given axis
    def part(k, name, field, lo, hi, h=.002, tris=1500, mat=None, rigid=None, keep_out=True, weights=None):
        """A Part: field meshed in the box lo..hi at cell size h, reduced to tris triangles. rigid = a bone name for hard props
        (they move with that bone only); keep_out drops the bits buried in the body; weights = fn(v) -> (n, n_bones)."""
        return Part(name, field, lo, hi, h, tris, FABRIC if mat is None else mat, rigid=rigid, keep=(lambda p: k.f(p) > -.002) if keep_out else None, weights=weights)
    def skirt_weights(k, v, stiff=.6):
        """Weights for a skirt, kilt or coat tail: pelvis at the waist, blending down to 'stiff' of the nearer thigh at the
        hem (the rest stays on the pelvis); never the calves, so the hem swings with the thighs but does not wrap the shins."""
        S = k.S; W = np.zeros((len(v), len(S.names))); y = v[:, 1]; t = np.clip((k.y['waist']-y)/max(k.y['waist']-k.y['knee'], .05), 0, 1.4)
        a = stiff*ss(.05, 1.0, t)*np.clip(ss(-.02, .06, np.abs(v[:, 0])), .5, 1)
        side = v[:, 0] > 0; W[np.arange(len(v)), np.where(side, S['thigh_L'], S['thigh_R'])] = a; W[:, S['pelvis']] += 1-a
        sp = ss(.0, -.10, k.y['waist']-y); W[:, S['spine1']] += sp*.5; W[:, S['pelvis']] -= sp*.5   # above the waist: the belly bone
        return W

def _along(p, a, b):
    d = b-a; L2 = max(d@d, 1e-12); t = ((p-a)@d)/L2; q = p-a-np.clip(t, 0, 1)[:, None]*d; return t, length(q)

def kit(B, S, spec): return Kit(B, S, spec)

# ---------------------------------------------------------------- default look per material, for modules and the generic costume
def paint_material(mat, color, P, N, wear=0., seed=0):
    """A believable default surface for a material: returns (albedo, height, rough). color = linear RGB (lin('#hex'))."""
    mm = P*1000.+seed*37.; n = len(P); g1, g2, g3 = noise(mm, 2.2, 1), fbm(mm, 30.), noise(mm, .45, 3); c = np.tile(np.asarray(color, float), (n, 1))
    if mat == FABRIC:                                               # weave + slubs + soft folds
        weave = np.sin(mm[:, 0]*2.6+mm[:, 2]*.3)*np.sin(mm[:, 1]*2.6)
        return c*(1+.10*g2[:, None]+.04*weave[:, None]), .012e-3*weave+.03e-3*g1+.02e-3*g3, .78+.08*g2
    if mat == CLOTH: return c*(1+.08*g2[:, None]), .008e-3*g3+.006e-3*g1, .60+.06*g2
    if mat == LEATHER:
        crz = gs(fbm(mm, 4.)/.08, 1); w = np.clip(wear+.4*g2, 0, 1)
        return c*(1+.14*g1[:, None])*(1+.25*w[:, None]*V(1, .88, .78)), .02e-3*g3+.015e-3*noise(mm, .9, 4)-crz*.012e-3, .52-.12*w+.06*g1
    if mat == METAL: return c*(1+.10*g2[:, None]), .006e-3*g3, .30+.14*np.clip(g2+wear, 0, 1)
    if mat == RUBBER: return c*(1+.06*g2[:, None]), .01e-3*g3, .72+.08*g2
    if mat == ROPE:
        tw = np.sin((mm[:, 0]+mm[:, 1]+mm[:, 2])*2*np.pi/4.0); return c*(1+.10*g2[:, None])*(.85+.15*tw[:, None]), .25e-3*np.abs(tw)+.02e-3*g3, .82+0*g2
    if mat == STONE:
        cl = np.clip(.5+.8*fbm(mm, 12.), 0, 1); return c*(.85+.3*cl[:, None])*(1+.08*g1[:, None]), .05e-3*g1+.03e-3*g3+.02e-3*cl, .78-.10*cl
    if mat == NACRE: return c*(.9+.1*g2[:, None]), .006e-3*g3, .18+0*g2
    if mat == GLOW: return c, 0*g1, .5+0*g2
    if mat == HAIRVOL:                                              # strands: fine grooves; pass the strand direction as 'wear' to align them
        fl = mm if np.ndim(wear) == 0 else mm-np.asarray(wear)*((mm*np.asarray(wear)).sum(-1, keepdims=True))
        st = noise(fl, .35, 21)*.6+noise(fl, .9, 22)*.4; return c*(.75+.45*np.clip(.5+st, 0, 1)[:, None]), .06e-3*st, .55+.1*g2
    return c, 0*g1, .6+0*g2

# ---------------------------------------------------------------- generic costume from the sheet's covers lists
def generic(B, S, spec):
    """A plain costume from spec['costume']: each piece with 'covers' (torso, upper_arms, forearms, legs, feet, hands) becomes
    a layer, stacked in sheet order (later pieces sit over earlier ones); belts become bands. Props are left out. Good
    enough to see a fighter in the game; a costumes/<id>.py module replaces it."""
    k = Kit(B, S, spec); parts = []; regions = {}; info = dict(_generic=True, pieces={}); under = None; off = 0.
    for i, c in enumerate(spec.get('costume', [])):
        cov = set(c.get('covers', [])); nm = f"p{i}"; mat = material_of(c.get('material', '') + ' ' + c.get('notes', ''), FABRIC); col = c.get('color', '#555555')
        rs = []
        if 'torso' in cov: rs.append(k.torso(neck_mm=-150. if 'neck' not in str(c).lower() else -131., armhole=1.05))
        if 'upper_arms' in cov or 'arms' in cov: rs.append(k.sleeves(0., 1.95 if ('forearms' in cov or 'arms' in cov) else .75))
        elif 'forearms' in cov: rs.append(k.sleeves(1.05, 1.95))
        if 'legs' in cov: rs.append(k.legs())
        if 'feet' in cov: rs.append(k.feet())
        if 'hands' in cov: rs.append(k.hands())
        if not rs:
            if 'belt' in c.get('piece', '').lower():
                f_ = k.band(k.y['waist']-.02, .022, .0006, .0065+off); parts.append(k.part(nm, f_, (-.45, k.y['waist']-.08, -.3), (.45, k.y['waist']+.04, .3), .0012, 900, mat))
                info['pieces'][nm] = (mat, lin(col))
            continue
        reg = (lambda rs: (lambda p: np.minimum.reduce([r(p) for r in rs])))(rs)
        th = .0025+off+(.002 if mat in (LEATHER, RUBBER) else 0.); off += .0025
        lo = np.array([-.8, -.01, -.35]); hi = np.array([.8, k.y['neck']+.12, .35])
        if 'feet' in cov and len(cov) == 1: hi[1] = k.y['boot']+.04; th = .004
        parts.append(k.part(nm, k.layer(reg, th), lo, hi, .0022, 3000 if len(cov) > 1 else 1800, mat)); regions[nm] = reg; info['pieces'][nm] = (mat, lin(col))
    return parts, regions, info

def generic_painter(spec, info, f):
    def paint(P, N, mat, part):
        n = len(P); C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        for nm in np.unique(part):
            m = part == nm; mt, col = info['pieces'].get(nm, (FABRIC, V(.3, .3, .3))); c, h, r = paint_material(mt, col, P[m], N[m], seed=hash(nm) % 97)
            C[m] = c; H[m] = h; R[m] = r
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
