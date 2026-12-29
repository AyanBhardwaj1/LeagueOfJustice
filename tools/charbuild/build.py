"""League of Justice fighter build: fighter sheet -> assets/fighters/<id>/model.bin + model.json + textures.

    nice -n 10 python3 tools/charbuild/build.py meridian [--fast]

Steps: read the JSON block of docs/art/fighters/<id>.md; sculpt the body (anatomy.py) and face (face.py); mesh the head finely
and the body coarser, cut the skin away under cloth; mouth, teeth, eyes, lashes, brows, hair; costume (costume.py);
skeleton and weights (rig.py); UV charts and bakes (uv.py, bake.py); two LODs; pack (pack.py)."""
import json, os, re, sys, time
import numpy as np
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); sys.path.insert(0, HERE)
import anatomy, rig, qem, uv as UV, bake as BK, pack, costume as CO, headparts as HP, hairgrow as HG, facepaint as FP
from sdf import V, length, nrm, ss, gs, Fn
from mesher import band_mesh, keep_big, vnormals, compact
from bodypaint import Painter, lin
from costume import SKIN, EYE, MOUTH, HAIRCAP, STRAND, TEAR, CLOTH, LEATHER, METAL, NACRE, ROPE, RUBBER, STONE, FABRIC, GLOW, HAIRVOL
from PIL import Image

T0 = time.time()
def log(*a): print(f'[{time.time()-T0:6.1f}s]', *a, flush=True)

def load_spec(fid):
    md = open(os.path.join(ROOT, 'docs', 'art', 'fighters', fid+'.md')).read(); m = re.findall(r'```json\s*(\{.*?\})\s*```', md, re.S)
    spec = clean_spec(json.loads(m[-1])); spec['_id'] = fid; return spec

def tune(spec, what):
    """tools/charbuild/tune.json: chartech's per-fighter corrections from art's render reviews, on top of what the sheet
    maps to ({"meridian": {"face": {"chin": 8}, "hair": {...}}}). Face values are added to face.py parameters; hair values replace."""
    try: T = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tune.json')))
    except (OSError, ValueError): return {}
    return (T.get(spec.get('_id', ''), {}) or {}).get(what, {}) or {}

def clean_spec(spec):
    """Sheets may say null or a word where the builder wants a block or a number (a featureless tin face, ears 'covered'):
    blocks become {}, the numbers the builder reads become their defaults. The original sheet values are kept under '_raw'."""
    import copy
    raw = copy.deepcopy(spec)
    for k in ('face', 'hair', 'skin', 'build', 'costume'):
        if not isinstance(spec.get(k), dict): spec[k] = {}
    fc = spec['face']
    for k in ('nose', 'lips', 'eyes', 'brows'):
        if not isinstance(fc.get(k), dict): fc[k] = {}
    nums = dict(cheekbones=.5, jaw=0., chin=0., brow_ridge=0., ears=1.)
    for k, d in nums.items():
        if k in fc: fc[k] = _num(fc[k], d)
    for blk, keys in ((fc['nose'], dict(width=1., length=1., bridge=.5, tip=1.)), (fc['lips'], dict(full=1., width=1.)), (fc['eyes'], dict(size=1., tilt_deg=1.8, depth=.5)),
                      (fc['brows'], dict(thickness=.5, arch=.4)), (spec['build'], dict(muscle=.5, fat=.3))):
        for k, d in keys.items():
            if k in blk: blk[k] = _num(blk[k], d)
    for k, v in list(spec['build'].items()):
        if k not in ('posture', 'asymmetry', 'parts') and not isinstance(v, (int, float)): spec['build'][k] = _num(v, 1.)
    if spec.get('age') is None or not isinstance(spec.get('age'), (int, float)): spec['age'] = _num(spec.get('age'), 28.)
    spec['_raw'] = raw
    return spec

def face_params(spec):
    """Fighter sheet face block -> face.py parameters."""
    fc = spec.get('face', {}); n = fc.get('nose', {}); l = fc.get('lips', {}); e = fc.get('eyes', {}); fem = spec.get('sex') == 'female'
    shape = fc.get('shape', 'oval'); long_ = 'long' in shape; sq = 'square' in shape or 'block' in shape; rnd = 'round' in shape; age = float(spec.get('age', 28))
    p = dict(width=.95 if long_ else 1.07 if sq else 1.04 if rnd else 1., height=1.05 if long_ else .98 if sq else .98 if rnd else 1., cheekout=6.*fc.get('cheekbones', .5)-.8, cheek=3.*fc.get('cheekbones', .5)-.8, jaw=6.*fc.get('jaw', 0)-.5+(1.5 if sq else 0.), chin=3.*fc.get('chin', 0),
             brow=3.*fc.get('brow_ridge', 0), orbit=2.*e.get('depth', .5)-.2, full=-.6-2.5*(fc.get('cheekbones', .5)-.5)+(1.2 if rnd else 0.), nose=1.0+.10*(_num(n.get('bridge'), .5)-.5)+.06*(_num(n.get('length'), 1.)-1), nosew=1+1.2*(_num(n.get('width'), 1.)-1), flare=1+.8*(_num(n.get('width'), 1.)-1), nosel=5*(_num(n.get('length'), 1.)-1),
             bridge=-4.5*(.5-_num(n.get('bridge'), .5)), bridgew=1+.8*(_num(n.get('width'), 1.)-1), tipr=_num(n.get('tip'), 1.)*(1-.25*_num(n.get('pointed'), 0.)), mouthw=25.6*l.get('width', 1.), upper=1.0+1.6*(l.get('full', 1.)-1)+.08, lower=1.0+1.9*(l.get('full', 1.)-1)+.10,
             lipz=1+.9*(l.get('full', 1.)-1), eyew=1.02*e.get('size', 1.), eyeh=1.03*e.get('size', 1.), lid=-.5, tilt=e.get('tilt_deg', 1.8), crease=1. if e.get('lids', 'crease') == 'crease' else .5, ear=_num(fc.get('ears'), 1.) if isinstance(((spec.get('_raw') or {}).get('face') or {}).get('ears', 1.), (int, float, dict)) else .55,
             neck=1.0*spec.get('build', {}).get('neck', 1.)**.5, scm=1.1, adam=0. if fem else 1.5)
    lids = str(e.get('lids', '')).lower()
    if 'hood' in lids: p.update(hood=1.0, lid=.1, crease=.5)
    if 'heavy' in lids: p.update(lid=.35)
    if 'mono' in lids or 'epicanth' in lids: p.update(epi=1.0, crease=.2)
    if not fem: p.update(brow=p['brow']+1.6, jaw=p['jaw']+1.0, chinw=.9)
    if age > 40: p.update(bag=min((age-40)/20, 1.)*.8, fold=min((age-40)/20, 1.)*.8, soft=1.+min((age-40)/40, .5))
    bend = str(n.get('bend', '')).lower()
    if bend: p['_nosebend'] = 1. if 'left' in bend else -1.
    if _num(n.get('bump'), 0.): p['hump'] = 4.*_num(n.get('bump'), 0.)       # a small dorsal hump, in mm
    for k_, d_ in tune(spec, 'face').items():
        if not k_.startswith('_'): p[k_] = p.get(k_, 0.)+float(d_)
    return p

def _num(v, d=1.):
    """A sheet value that should be a number: words ('covered'), dicts ({'left': 'cauliflower', 'right': 1.0}) give the
    first number inside, else the default."""
    if isinstance(v, (int, float)) and not isinstance(v, bool): return float(v)
    if isinstance(v, dict):
        for x in v.values():
            if isinstance(x, (int, float)) and not isinstance(x, bool): return float(x)
    return d

def paint_params(spec, F):
    sk = spec.get('skin', {}); tone = lin(sk.get('tone', '#6b4330')); lum = tone@V(.3, .6, .1)
    t = tone*1.0                                               # the sheet's cheek colour is the albedo
    br = spec.get('face', {}).get('brows', {}); lp = spec.get('face', {}).get('lips', {}) or {}
    th = sk.get('tone', '#6b4330').lstrip('#'); ts = np.array([int(th[i:i+2], 16)/255 for i in (0, 2, 4)])
    hx = lambda c: '#'+''.join(f'{int(np.clip(v, 0, 1)*255):02x}' for v in c)
    dk_ = float(np.clip((.55-ts@V(.3, .6, .1))/.35, 0, 1))          # lips are the skin's own colour, darker and redder (never blue): rose-brown on
    lip_e = lp.get('color') or hx(ts*(V(.80, .58, .57)*(1-dk_)+V(.74, .56, .57)*dk_))   # light skin, deep brown-mauve edges on dark skin
    lip_c = lp.get('centre') or lp.get('center') or hx(ts*(V(.90, .64, .62)*(1-dk_)+V(.96, .70, .69)*dk_))
    star_ = any('star' in str(m_.get('what', '') if isinstance(m_, dict) else m_).lower() for m_ in (sk.get('marks') or []))
    return dict(tone=tuple(t), freckle=0. if star_ else float(_num(sk.get('freckles'), 0.)), red=.45 if sk.get('undertone') == 'warm' else .3, age=sk.get('age_lines', .15), lip=tuple(lin(lip_e)), lipc=tuple(lin(lip_c)), lipa=.9,
                brow=dict(th=4.2+3.0*br.get('thickness', .5), arch=1.0+6*br.get('arch', .4), y=.3, slope=.6, drop=2.0), liner=.45, gloss=.62 if sk.get('spec') == 'high' else .45,
                moles=(), stubble=hair_look(spec)['stubble'], hair=tuple(lin(hair_look(spec)['facial_color'])),
                frown=1. if any('frown' in str(m_.get('what', '') if isinstance(m_, dict) else m_).lower() for m_ in (sk.get('marks') or [])) else 0.)

def hair_look(spec):
    """Sheet hair block -> how the cap is built. Coils (4C, afro) stand off the head; straight or wavy short hair lies down."""
    h = spec.get('hair') or {}; st = (str(h.get('style', ''))+' '+str(h.get('texture', ''))).lower(); L = 10.*float(h.get('length_cm', 3.) or 0.)
    coils = any(w in st for w in ('4c', 'coil', 'afro', 'kink', 'tight curl')); rec = 'reced' in st
    fac = h.get('facial') or {}; fst = str(fac.get('style', '') if isinstance(fac, dict) else fac).lower()
    look = dict(coils=coils, front=-7. if rec else -2., recede=10. if rec else 1.5, grey=float(h.get('grey', 0.)), color=h.get('color', '#140e0c'),
                moustache=('moustache' in fst or 'mustache' in fst), walrus='walrus' in fst, beard='beard' in fst and 'no beard' not in fst,
                stubble=.75 if 'stubble' in fst else 0., facial_color=(fac.get('color') if isinstance(fac, dict) else None) or h.get('color', '#140e0c'),
                facial_len=10.*float(fac.get('length_cm', 1.5)) if isinstance(fac, dict) else 15.)
    look['bald'] = any(w in st for w in ('bald', 'shaved head', 'shaven head', 'clean-shaven head')) and 'balding' not in st
    look['bun'] = 'bun' in st and 'top' not in st; look['bun_low'] = look['bun'] and ('low' in st or 'nape' in st)
    look['sleek'] = not coils and any(w in st for w in ('pulled back', 'pulled hard back', 'slicked', 'scraped', 'bun', 'ponytail'))   # flat to the skull, comb lines, clean hairline
    look['cap_color'] = h.get('roots') or look['color']           # a shaved head shows the roots, not the bleached knot
    look.update(ramp=(40., 74.), front_soft=24.)
    if coils:                                                  # coils shrink to about 3/4 of their length; the sides take side_cm
        sd = 10.*_num(h.get('side_cm'), .9); tp = min(max(L*.75, sd+4.), 32.)      # never fuller than the old 32 mm cap (bigger volumes are HAIRVOL parts)
        look.update(top=tp-sd, side=sd-2.2, base=2.2, ramp=(12., 96.), front_soft=40.)
    elif any(w in st for w in ('shaved', 'shaven', 'buzz')): look.update(top=.3, side=.1, base=.7)
    elif look['bun'] or any(w in st for w in ('pulled back', 'pulled hard back', 'slicked', 'scraped', 'ponytail', 'plait', 'braid', 'bob', 'long', 'puff', 'knot', 'bandana', 'tied', 'cap', 'hat', 'beanie', 'hood')):
        look.update(top=2.4, side=.8, base=1.4)                 # a thin cap under the costume module's hair shapes (HAIRVOL parts) or headwear
    else:
        top = float(np.clip(L*.30, 2.5, 13.)); side = 2.2 if any(w in st for w in ('crop', 'fade', 'short', 'buzz', 'clipped')) else top*.7
        look.update(top=top-side, side=side-1.2, base=1.2)
    look.update(tune(spec, 'hair'))
    return look

def posture(spec):
    """Sheet build.posture ('stooped 18 deg') -> what the game's retarget adds on top of the puppet's pose."""
    import re
    t = str((spec.get('build') or {}).get('posture', '') or '').lower(); m = re.search(r'(-?\d+(?:\.\d+)?)\s*(?:deg|°)', t)
    st = float(m.group(1)) if m and ('stoop' in t or 'hunch' in t or 'lean' in t) else 0.
    return dict(stoop_deg=st)

def to_head(hd, p): return hd.to_head(p)
def to_body(hd, q): return hd.o+np.asarray(q)*hd.s/1000.

def strip_mesh(Sd, place):
    """hair.py strips -> triangles (two vertices across, k along). Returns v (metres), t, n (facing), tangent, uv, shade."""
    P, w = Sd['p'], Sd['w']; n, K, _ = P.shape; T = np.gradient(P, axis=1); T /= np.maximum(length(T)[..., None], 1e-9); s = np.cross(T, Sd['up']); s /= np.maximum(length(s)[..., None], 1e-9); nn = np.cross(s, T)
    q = np.stack([P-s*w[..., None], P+s*w[..., None]], 2).reshape(-1, 3); tt = np.linspace(0, 1, K)
    uvv = np.stack([np.tile([0., 1.], n*K), np.repeat(np.broadcast_to(tt, (n, K)).reshape(-1), 2)], 1)
    i = (np.arange(n)[:, None]*K+np.arange(K-1)).reshape(-1)*2; tr = np.concatenate([np.stack([i, i+1, i+3], 1), np.stack([i, i+3, i+2], 1)])
    sh = np.repeat(np.clip(Sd['shade']*.5, 0, 1), K*2)
    return place(q), tr, np.repeat(nn.reshape(-1, 3), 2, 0), np.repeat(T.reshape(-1, 3), 2, 0), uvv, sh, np.repeat(P.reshape(-1, 3), 2, 0)

def main(fid, fast=False):
    spec = load_spec(fid); spec['id'] = fid; log('spec', fid, spec.get('height_cm'))
    spec['_face'] = face_params(spec); rng = np.random.default_rng(sum(map(ord, fid)))
    B = anatomy.build(spec); F = B['face']; hd = B['head']; body = B['field']; J = B['J']
    S = rig.build_skeleton(B); log('skeleton', len(S.names), 'bones')
    hm = lambda q: to_body(hd, q); hq = lambda p: to_head(hd, p); mm2m = hd.s/1000.
    fh = lambda q: body(hm(q))/mm2m
    out_dir = os.path.join(ROOT, 'assets', 'fighters', fid); os.makedirs(out_dir, exist_ok=True)
    NECK = -190.                                               # head mesh / body mesh seam, under the collar
    # ------------------------------------------------------------ costume fields first: they say where skin is hidden
    parts, regions, info = CO.build(B, S, spec); log('costume fields')
    hidden = lambda p, m: np.minimum.reduce([r(p) for r in regions.values()]) < -m
    # ------------------------------------------------------------ head
    HL = hair_look(spec); hairc = dict(hairline=dict(front=HL['front'], recede=HL['recede']))
    if info.get('faceless'): HL.update(bald=True, moustache=False, beard=False, stubble=0.)   # a costume head shell covers it all (tin_prophet)
    line = HG.scalp(hairc, **hairc['hairline'])
    if HL['bald']: line = lambda p: np.zeros(np.shape(p)[:-1])
    v, t = band_mesh(Fn(fh), (-104, -240, -122), (104, 128, 122), 1.3 if fast else 1.1); log('head mc', len(t))
    X = np.abs(v[:, 0]); y, z = v[:, 1], v[:, 2]; sc = line(v)
    fine = np.clip(gs(np.hypot((X-F.E[0]-1)/22, (y+1)/14), 1)*1.25+gs(np.hypot(X/31, (y+64)/13), 1)*1.2, 0, 1)*ss(38, 55, z); mid = np.clip(gs(np.hypot(X/22, (y+34)/16), 1)*ss(60, 75, z)+ss(67, 73, X)*gs((y+8)/40, 1)*ss(16, 4, z)*ss(-48, -36, z), 0, 1); face = ss(5, 45, z)*ss(-128, -105, y)
    size = 9-5.2*face; size = np.where(sc > .5, 10.+0*size, size); size = size+(2.2-size)*mid; size = size+(1.5-size)*fine
    w = (size.min()/size)**2*40+1; v, t, _ = qem.simplify(v, t, 9000 if fast else 10500, weight=w, klen=1e-3)
    from sculpt_compat import fit_to, grad as sgrad
    v = fit_to(fh, v, .5); keep = v[t][:, :, 1].min(1) > NECK; t = t[keep]; used = np.unique(t); m = np.zeros(len(v), int); m[used] = np.arange(len(used)); v, t = v[used], m[t]
    v, t, side, loop = HP.cut_mouth(F, v, t); w_ = F.c['mouthw']; dy = np.abs(v[:, 1]-F.mouthline(v[:, 0])); a = np.clip(1-(np.abs(v[:, 0])/(w_+.5))**4, 0, 1); near = (dy < 2.4) & (v[:, 2] > 60) & (np.abs(v[:, 0]) < w_+.5)
    roll = np.where(near, 1.0*a*(1-np.sqrt(np.clip(1-(1-dy/2.4)**2, 0, 1))), 0)
    q = v.copy(); q[:, 1] += np.where(side != 0, side*.5, 0); n = sgrad(fh, q, .55); nm = vnormals(v-V(0, 0, 1)*roll[:, None], t); fl = (n*nm).sum(1) < 0; n[fl] = nm[fl]; k = ss(3.4, 1.6, dy)*near; n = nrm(n*(1-k[:, None])+nm*k[:, None]); hv = v-V(0, 0, 1)*roll[:, None]
    head = dict(v=hm(hv), t=t, n=n, side=side, q=hv); log('head', len(t), 'tris')
    if info.get('faceless'):                                   # drop what the shell hides (triangles only: vertex ids stay valid for the lips)
        hh_ = hidden(head['v'], .003); head['t'] = head['t'][~hh_[head['t']].all(1)]; log('head under the shell: kept', len(head['t']))
    # inside of the lips
    lp = loop; up_ = np.concatenate([loop[:1], loop[1:-1], loop[-1:]]); lo_ = up_.copy(); nl = len(loop)-2; lo_[1:-1] = np.arange(len(v)-nl, len(v)); inner = []
    for ids, s_ in ((up_, 1), (lo_, -1)):
        e = hv[ids]; rows = [e, e+V(0, s_*1.6, -3.0), e+V(0, s_*5, -5.5), e+V(0, s_*10, -8)]; g = np.concatenate(rows); mm_ = len(e); I = np.arange(3*mm_).reshape(3, mm_)[:, :-1].reshape(-1); T = np.concatenate([np.stack([I, I+1, I+mm_+1], 1), np.stack([I, I+mm_+1, I+mm_], 1)]); N = vnormals(g, T)
        if N[:, 2].mean() < 0: T = T[:, ::-1]; N = -N
        inner.append(dict(q=g, t=T, n=N, jawq=np.tile(hv[ids], (4, 1)), shade=.10))
    mouth = HP.mouth_parts(F); log('mouth parts', sum(len(p['t']) for p in mouth))
    # ------------------------------------------------------------ body skin
    hb = (-.75, -.01, -.25), (.75, float(hm(V(0, NECK+12, 0))[1]), .25)
    v, t = band_mesh(body, hb[0], hb[1], .0026 if fast else .0021); log('body mc', len(t))
    tri_y = hq(v)[:, 1][t].max(1); t = t[tri_y < NECK+8]
    hid = hidden(v, .010); t = t[~hid[t].all(1)]; used = np.unique(t); m = np.zeros(len(v), int); m[used] = np.arange(len(used)); v, t = v[used], m[t]
    v, t = keep_big(v, t, 200); log('body visible', len(t))
    Wd, seg = rig.weights(S, B, v); hand = seg['arm'] & (np.abs(v[:, 0]) > np.abs(S.P('hand_L')[0])-.03)
    wq = 1+14*hand+3*seg['arm']; v2, t2, mp = qem.simplify(v, t, 8000 if fast else 9600, weight=wq, klen=1e-3)
    from sdf import project as sproject
    v2 = v2-BK.gradf(body, v2)*body(v2)[:, None]; bodyskin = dict(v=v2, t=t2, n=BK.gradf(body, v2)); log('body skin', len(t2))
    # ------------------------------------------------------------ eyes, tear lines, lashes, brows
    eyes = []
    for s_ in (1, -1):
        a_, b_, d_ = HP.ball(F.E*V(s_, 1, 1), F_EYER(F)); eyes.append(dict(q=a_, t=b_, d=d_, side=s_))
    strands = []
    br = paint_params(spec, F)['brow']
    for s_ in ((1, -1) if not info.get('faceless') else ()):
        qb = HG.brows(F, dict(br, x0=13, len=41), rng, 430); qb['w'] = qb['w']*1.45; gap = None
        if s_ > 0 and 'scar' in json.dumps(spec.get('face', {}).get('brows', {})).lower() or 'left tail' in str(spec.get('face', {}).get('brows', {}).get('gap', '')):
            if s_ > 0: keepb = ~((qb['p'][:, 0, 0] > 41) & (qb['p'][:, 0, 0] < 45.5)); qb = {k_: (v_[keepb] if isinstance(v_, np.ndarray) and len(v_) == len(keepb) else v_) for k_, v_ in qb.items()}
        qb = {**qb, 'p': qb['p']*V(s_, 1, 1), 'up': qb['up']*V(s_, 1, 1)}; strands.append(('brow', s_, qb))
        for u_ in (True, False):
            ql = HG.lashes(F, rng, u_, L=(6.8 if u_ else 3.4)); ql = {**ql, 'p': ql['p']*V(s_, 1, 1), 'up': ql['up']*V(s_, 1, 1), 'shade': ql['shade']*.02}; strands.append(('lashU' if u_ else 'lashL', s_, ql))
    # ------------------------------------------------------------ hair: a cap of tight coils, faded at the sides and back, fuzz at the hairline
    sc6 = HG.scalp(hairc, **hairc['hairline'], soft=(-1., 8.)); deep6 = HG.scalp(hairc, **hairc['hairline'], soft=(1., HL['front_soft']))
    r0, r1 = HL['ramp']; press_ = info.get('hair_press')       # costume hook: head-mm points (n, 3) -> max hair thickness in mm (inf where free)
    def hair_h(p):                                             # full on top, thin at the sides and back; the ramp between sets the shape (wide = follows the skull)
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; top = ss(r0, r1, y+.15*z); side = ss(-12, 26, y+.10*z)
        th = HL['base']+(HL['side']*side+HL['top']*top)*deep6(p); c = sc6(p)                 # thin at the hairline, full 2 cm in
        bump = (.9*FP.noise(p, 2.6)+.6*FP.noise(p, 1.3, 2)) if HL['coils'] else (.35*FP.noise(p*V(1, 1, .35), 2.0)+.15*FP.noise(p, 1.0, 2))*(.35 if HL['sleek'] else 1.)
        if press_ is not None:                                 # headwear pressing the hair flat (a goggle strap): at most press_(q) mm there
            lim = press_(p.reshape(-1, 3)).reshape(th.shape); k_ = np.clip(lim/np.maximum(th, 1e-6), 0, 1); th = th*k_; bump = bump*k_
        return np.maximum(th+bump*(.35+.65*top), 1.6)*c-.9                 # never thinner than 0.7 mm inside the hairline: no holes in the cap
    if HL['bun'] and not info.get('no_bun'):                                            # a tight low bun at the back of the head
        from sdf import Ellipsoid as _El
        _bun = _El(V(0, -45, -110), (42., 38., 32.), np.eye(3)) if HL['bun_low'] else _El(V(0, 2, -98), (27., 23., 21.), np.eye(3))   # low: an 8.5 cm knot at the nape
        capf = lambda p: np.minimum(F.base(p)-hair_h(p), _bun(p.reshape(-1, 3)).reshape(p.shape[:-1]))
    else: capf = lambda p: F.base(p)-hair_h(p)
    _ears = [F.ear(1), F.ear(-1)]; _capf0 = capf
    def capf(p):                                               # the cap stops 2.5 mm short of the ears: they come out through a clean cut, never poke through
        d = _capf0(p); q = p.reshape(-1, 3); dd = d.reshape(-1).copy()
        m = (np.abs(q[:, 0]) > 50) & (q[:, 1] > -55) & (q[:, 1] < 40) & (q[:, 2] > -52) & (q[:, 2] < 16)
        if m.any():
            qm = q[m]; e = np.where(qm[:, 0] > 0, _ears[0](qm), _ears[1](qm)); dd[m] = np.maximum(dd[m], 2.5-e)
        return dd.reshape(d.shape)
    if HL['bald']: capf = lambda p: F.base(p)+1.5                # nothing: the cap below comes out empty
    if HL['bald']: hair = None; log('hair cap: bald')
    else:
        hv_, ht_ = band_mesh(Fn(capf), (-104, -96, -150), (104, 158, 112), 1.6 if fast else 1.3); keepc = F.base(hv_)[ht_].max(1) > -.6; ht_ = ht_[keepc]
        hv_, ht_ = compact(hv_, ht_); hv_, ht_, _ = qem.simplify(hv_, ht_, 2600, klen=1e-3); hv_ = fit_to(capf, hv_, 1.); hairn = sgrad(capf, hv_, 1.2)
        # headwear (hats, hijabs, bandanas, hoods): the cap goes wherever it is inside a costume part or within 4 mm of one,
        # so it can't come through the crown in shards. info['hides_hair'] = field adds a region of the costume's own.
        hlo, hhi = hm(V(-110, -120, -160)), hm(V(110, 170, 125)); wear_ = [P_.field for P_ in parts if P_.mat != HAIRVOL and (np.asarray(P_.lo) < hhi).all() and (np.asarray(P_.hi) > hlo).all()]
        if info.get('hides_hair') is not None: wear_.append(info['hides_hair'])
        if wear_:                                              # only real headwear: a part over at least 8% of the cap (not glasses or an earring)
            pb_ = hm(hv_); wear_ = [w_ for w_ in wear_ if (np.asarray(w_(pb_)).reshape(-1) < .004).mean() > .08 or w_ is info.get('hides_hair')]
        def worn(qh):
            if not wear_: return np.zeros(len(qh), bool)
            pb = hm(qh); return np.minimum.reduce([np.asarray(w_(pb)).reshape(-1) for w_ in wear_]) < .004
        if wear_:
            wv = worn(hv_); kc = ~wv[ht_].any(1); n0_ = len(ht_)
            if (~kc).any(): ht_ = ht_[kc]; used_ = np.unique(ht_); mp_ = np.full(len(hv_), -1); mp_[used_] = np.arange(len(used_)); hv_, hairn, ht_ = hv_[used_], hairn[used_], mp_[ht_]; log('hair cap under headwear: kept', len(ht_), 'of', n0_)
        edge = ss(-.1, .75, F.base(hv_)); hair = dict(q=hv_, t=ht_, n=hairn, edge=edge); log('hair cap', len(ht_))
        if not len(ht_): hair = None
        if not HL['sleek']:                                    # sleek hair has a clean hairline: no fuzz
            fz = HG.fringe_fuzz(F, rng, line, 520, up=.6 if HL['coils'] else .25, L=(2.5, 5.) if HL['coils'] else (3., 7.))
            if wear_:
                kf = ~worn(fz['p'][:, 0]) & ~worn(fz['p'][:, -1]); fz = {k_: (v_[kf] if isinstance(v_, np.ndarray) and len(v_) == len(kf) else v_) for k_, v_ in fz.items()}
            if len(fz['p']): strands.append(('fuzz', 0, fz))
    if HL['moustache']:
        mo = HG.moustache(F, rng, 720 if HL['walrus'] else 420, L=(.75*HL['facial_len'], 1.05*HL['facial_len']) if HL['walrus'] else (6, 10), walrus=HL['walrus']); strands.append(('moustache', 0, mo))
    if HL['beard']:                                            # strands for the first 6 cm; a longer beard's bulk is a HAIRVOL costume part
        bl = min(HL['facial_len'], 32.); strands.append(('beard', 0, HG.beard(F, rng, 1400, L=(.45*bl, bl))))   # short, dense and close to the skin
    # ------------------------------------------------------------ costume meshes
    used = len(head['t'])+sum(len(p_['t']) for p_ in inner)+sum(len(p_['t']) for p_ in mouth)+len(bodyskin['t'])+sum(len(e['t']) for e in eyes)+(len(hair['t']) if hair else 0)
    used += sum(2*Sd['p'].shape[0]*(Sd['p'].shape[1]-1) for _, _, Sd in strands); want = sum(P_.tris for P_ in parts)
    cscale = min(1., (44800-used)/max(want, 1)); log('triangles without costume', used, '; costume asks', want, '; scale', round(cscale, 3))   # LOD0 budget 45k
    cmesh = []
    for P_ in parts:
        tt = time.time(); fld = P_.field
        # thin hard shells (hat crowns, gauntlets, visors) fold when a few big triangles span both faces: dark and white shards.
        # A part that still has many folded faces after the guard is rebuilt thicker (1.5 mm, then 3 mm round its own surface).
        for inflate in (0., .0015, .003):
            if inflate: fld = (lambda f0, e: Fn(lambda p: f0(p)-e, np.asarray(P_.lo, float), np.asarray(P_.hi, float)))(P_.field, inflate)
            v, t = band_mesh(fld, P_.lo, P_.hi, P_.h*(1.25 if fast else 1.))
            if len(t) == 0: break
            if P_.keep is not None: kk = P_.keep(v); t = t[kk[t].any(1)]
            hid_ = info.get('hides', {}).get(P_.name)                 # a layer under another (a shirt under a waistcoat): drop what can't show
            if hid_ is not None: inn = hid_(v) < -.010; t = t[~inn[t].all(1)]
            v, t = compact(v, t); v, t = keep_big(v, t, 60)
            tgt = max(int(P_.tris*cscale), 40)
            if len(t) > tgt: v, t, _ = qem.simplify(v, t, tgt, klen=1e-3)
            v, t, g = snap_to_field(fld, v, t, P_.name); nf_ = _FOLDS[0]
            if nf_ <= max(20, .015*len(t)) or inflate >= .003: break
            log(f'  !! {P_.name}: {nf_} folded faces ({100*nf_/max(len(t), 1):.1f}%): a shell too thin for {len(t)} triangles; rebuilding {1000*(inflate+.0015):.1f} mm thicker')
        if len(t) == 0: log('  empty', P_.name); continue
        if _FOLDS[0] > max(20, .015*len(t)): log(f'  !! WARNING {P_.name}: still {_FOLDS[0]} folded faces: make the shell thicker (8-10 mm) with rounded edges, or give it more triangles')
        cmesh.append(dict(name=P_.name, v=v, t=t, n=g, mat=P_.mat, rigid=P_.rigid, field=fld, weights=getattr(P_, 'weights', None))); log(' ', P_.name, len(t), f'{time.time()-tt:.1f}s')
    tot = used+sum(len(c['t']) for c in cmesh)                 # qem can stop short of a target: trim the big parts to fit
    if tot > 44900:
        big = [c for c in cmesh if len(c['t']) > 600]; cut_ = (tot-44900)/max(sum(len(c['t']) for c in big), 1)
        for c in big:
            v, t, _ = qem.simplify(c['v'], c['t'], int(len(c['t'])*(1-cut_*1.05)), klen=1e-3); c['v'], c['t'], c['n'] = snap_to_field(c['field'], v, t, c['name'])
        tot = used+sum(len(c['t']) for c in cmesh); log('trimmed costume to', tot)
    if tot > 44900:                                            # parts that will not reduce further (open edges): take it from the hidden-most skin
        tb = max(len(bodyskin['t'])-(tot-44900)-60, 5000); bv = bodyskin['v']
        dh = np.minimum(length(bv-S.P('hand_L')), length(bv-S.P('hand_R'))); v2, t2, _ = qem.simplify(bv, bodyskin['t'], tb, weight=1+14*(dh < .12), klen=1e-3)
        v2 = v2-BK.gradf(body, v2)*body(v2)[:, None]; used += len(t2)-len(bodyskin['t']); bodyskin = dict(v=v2, t=t2, n=BK.gradf(body, v2))
        log('body skin cut to', len(t2), 'to fit: LOD0 about', used+sum(len(c['t']) for c in cmesh))
    # ------------------------------------------------------------ weights
    Wb, _ = rig.weights(S, B, bodyskin['v']); Wb = rig.smooth_weights(Wb, bodyskin['t'], 3, .5)
    Wh, _ = rig.weights(S, B, head['v']); Wh = rig.smooth_weights(Wh, head['t'], 1, .3)
    allsk = np.concatenate([bodyskin['v'], head['v']]); allW = np.concatenate([Wb, Wh]); kd = cKDTree(allsk)
    def transfer(v, k=6):
        d, i = kd.query(v, k); w = 1/np.maximum(d, 1e-4)**2; W = (allW[i]*w[..., None]).sum(1)/w.sum(1)[:, None]; return W
    def rigid(name, v): W = np.zeros((len(v), len(S.names))); W[:, S[name]] = 1; return W
    nb = len(S.names)
    def onehot(i, k): W = np.zeros((k, nb)); W[:, i] = 1; return W
    # ------------------------------------------------------------ UV charts and bakes: skin
    log('uv skin')
    sk_v = np.concatenate([bodyskin['v'], head['v']]); sk_t = np.concatenate([bodyskin['t'], head['t']+len(bodyskin['v'])]); sk_n = np.concatenate([bodyskin['n'], head['n']]); sk_W = np.concatenate([Wb, Wh])
    nbv = len(bodyskin['v']); is_head_v = np.arange(len(sk_v)) >= nbv
    dom = np.argmax(sk_W, 1); tri_dom = dom[sk_t[:, 0]]; tri_head = is_head_v[sk_t[:, 0]]
    # regions: per dominant bone (frames from the skeleton), head split front/back with the face projection
    frames = {}; dens = {}; reg = np.zeros(len(sk_t), int); BODYD = 1.0
    for bi in np.unique(tri_dom):
        frames[bi] = S.rot[bi]; dens[bi] = BODYD*(1.5 if any(k_ in S.names[bi] for k_ in ('thumb', 'index', 'middle', 'ring', 'pinky', 'hand')) else 1.)
    reg[:] = tri_dom
    HF, HB = 1000, 1001; cen_q = hq(sk_v[sk_t].mean(1)); front_tri = cen_q[:, 2] > -15
    tn = np.cross(sk_v[sk_t[:, 1]]-sk_v[sk_t[:, 0]], sk_v[sk_t[:, 2]]-sk_v[sk_t[:, 0]]); tn = nrm(tn); rad = nrm(np.c_[cen_q[:, 0], cen_q[:, 1]*0, cen_q[:, 2]+12.])
    radial = (tn*rad).sum(1) > .35; ear = (np.abs(cen_q[:, 0]) > 60) & (cen_q[:, 1] > -55) & (cen_q[:, 1] < 30) & (cen_q[:, 2] < 30) & (cen_q[:, 2] > -45)
    wrap = tri_head & radial & ~ear
    for sd_, fm_ in ((1, front_tri), (-1, ~front_tri)):           # the wrap folds where the surface turns under (chin, jaw, nostrils):
        sel = np.where(wrap & fm_)[0]                             # triangles whose wrap is flipped or squashed would share texels with the
        if not len(sel): continue                                 # front of the chin (dark patches); they get ordinary charts instead
        w3 = np.stack([_headwrap(hq(sk_v[sk_t[sel, k_]]), sd_) for k_ in range(3)], 1); e1_, e2_ = w3[:, 1]-w3[:, 0], w3[:, 2]-w3[:, 0]
        a2 = e1_[:, 0]*e2_[:, 1]-e1_[:, 1]*e2_[:, 0]; a3 = np.linalg.norm(np.cross(sk_v[sk_t[sel, 1]]-sk_v[sk_t[sel, 0]], sk_v[sk_t[sel, 2]]-sk_v[sk_t[sel, 0]]), axis=1)/mm2m**2
        sg = np.sign(np.median(a2)); r_ = a2*sg/np.maximum(a3, 1e-9); bad_ = r_ < .30*np.median(r_)
        # a surface hidden behind another one at the same wrap position (the front of the neck under the chin) would share
        # its texels with the chin: per 3 mm cell of the wrap, only the outermost layer stays in the wrap
        cq = hq(sk_v[sk_t[sel]].mean(1)); cw = _headwrap(cq, sd_); rr_ = np.hypot(cq[:, 0], cq[:, 2]+12.)
        key_ = np.floor(cw[:, 0]/3.).astype(np.int64)*100003+np.floor(cw[:, 1]/3.).astype(np.int64); uk_, inv_ = np.unique(key_, return_inverse=True)
        mx_ = np.full(len(uk_), -1e9); np.maximum.at(mx_, inv_, rr_); bad_ |= rr_ < mx_[inv_]-4.
        wrap[sel[bad_]] = False
    reg[wrap & front_tri] = HF; reg[wrap & ~front_tri] = HB
    HS = 1002; under_hair = tri_head & (line(cen_q) > .75); reg[under_hair] = HS; frames[HS] = np.eye(3); dens[HS] = .30; frames[HF] = frames[HB] = np.eye(3); dens[HF] = 3.6; dens[HB] = 1.2
    ch, charts = UV.make_charts(sk_v, sk_t, reg, frames, dens, min_tris=30)
    # head charts: replace by the face's own wrap so the face is one piece
    for c in charts:
        if c['region'] == HF: c['proj'] = lambda p: _headwrap(hq(p), 1)*mm2m
        if c['region'] == HB: c['proj'] = lambda p: _headwrap(hq(p), -1)*mm2m
    merge_head(ch, charts, reg, HF, HB)
    SKW, SKH = (1024, 512) if fast else (2048, 1024)
    src, uvs, nt, scale, chv = UV.unwrap(sk_v, sk_t, ch, charts, (SKW, SKH), pad=4); log('skin charts', len(charts), 'texels/m', round(scale))
    V_ = sk_v[src]; N_ = sk_n[src]; W_ = sk_W[src]; tan, sgn = BK.tangents(V_, N_, uvs, nt)
    painter = Painter(B, S, dict(spec, _paint=paint_params(spec, F), _scalp=(lambda p: np.zeros(np.shape(p)[:-1])) if HL['bald'] else HG.scalp(hairc, **hairc['hairline'], soft=(-6, 9))))
    A, Bm, M = BK.bake(body, V_, N_, tan, sgn, uvs, nt, (SKW, SKH), painter, chunk=60000)
    Image.fromarray(A, 'RGBA').save(os.path.join(out_dir, 'skin_a.png')); Image.fromarray(Bm, 'RGBA').save(os.path.join(out_dir, 'skin_b.png'))
    skin_lod0 = dict(v=V_, t=nt, n=N_, W=W_, uv=uvs, tan=tan, sgn=sgn)
    # ------------------------------------------------------------ costume charts and bake
    log('uv costume'); cv = []; ct = []; cn = []; cmat = []; cpart = []; o = 0
    for i, c in enumerate(cmesh): cv.append(c['v']); ct.append(c['t']+o); cn.append(c['n']); cmat.append(np.full(len(c['v']), c['mat'])); cpart.append(np.full(len(c['t']), i)); o += len(c['v'])
    cv, ct, cn, cmat, cpart = np.concatenate(cv), np.concatenate(ct), np.concatenate(cn), np.concatenate(cmat), np.concatenate(cpart)
    cfr = {i: np.eye(3) for i in range(len(cmesh))}; cdn = {i: 1. for i in range(len(cmesh))}
    cch, ccharts = UV.make_charts(cv, ct, cpart, cfr, cdn, min_tris=20)
    CW = 512 if fast else 1024; csrc, cuv, cnt, cscale, _ = UV.unwrap(cv, ct, cch, ccharts, (CW, CW), pad=4); log('costume charts', len(ccharts), 'texels/m', round(cscale))
    CV = cv[csrc]; CN = cn[csrc]; ctan, csgn = BK.tangents(CV, CN, cuv, cnt); tri_part = cpart
    names = np.array([c['name'] for c in cmesh]); cpaint = CO.painter(spec, info, body)
    cfield = lambda p: np.minimum.reduce([c['field'](p) for c in cmesh])
    def cpainter(P, N, tri): return cpaint(P, N, None, names[tri_part[tri]])
    CA, CB, _ = BK.bake(Fn(cfield), CV, CN, ctan, csgn, cuv, cnt, (CW, CW), cpainter, chunk=60000, tri_field=[(tri_part == i, c['field']) for i, c in enumerate(cmesh)])
    Image.fromarray(CA, 'RGBA').save(os.path.join(out_dir, 'gear_a.png')); Image.fromarray(CB, 'RGBA').save(os.path.join(out_dir, 'gear_b.png'))
    CM = np.concatenate([np.full(len(c['v']), c['mat']) for c in cmesh])[csrc]; CPv = np.concatenate([np.full(len(c['v']), i) for i, c in enumerate(cmesh)])[csrc]
    CW_ = np.zeros((len(CV), nb))
    for i, c in enumerate(cmesh):
        m = CPv == i
        if c['rigid']: CW_[np.where(m)[0], S[c['rigid']]] = 1
        elif c.get('weights') is not None:                    # a part's own weights: dense (n, bones) or {bone name: (n,)}
            Wc = c['weights'](CV[m])
            if isinstance(Wc, dict):
                D = np.zeros((m.sum(), nb))
                for bn_, w_ in Wc.items(): D[:, S[bn_]] += np.broadcast_to(np.asarray(w_, float), m.sum())
                Wc = D
            CW_[m] = Wc/np.maximum(Wc.sum(1, keepdims=True), 1e-9)
        else:
            Wc, _ = rig.weights(S, B, CV[m]); CW_[m] = Wc
    # ------------------------------------------------------------ hair cap texture (coils)
    if hair is None:
        for nm_ in ('hair_a', 'hair_b'): Image.fromarray(np.full((4, 4, 4), 128, np.uint8), 'RGBA').save(os.path.join(out_dir, nm_+'.png'))
    else:
        log('hair'); HV = hm(hair['q']); hch, hcharts = UV.make_charts(HV, hair['t'], np.zeros(len(hair['t']), int), {0: np.eye(3)}, {0: 1.}, min_tris=20)
        HWsz = 256 if fast else 512; hsrc, huv, hnt, hscale, _ = UV.unwrap(HV, hair['t'], hch, hcharts, (HWsz, HWsz), pad=3)
        HVv = HV[hsrc]; HN = hair['n'][hsrc]; htan, hsgn = BK.tangents(HVv, HN, huv, hnt); hcol = lin(HL['cap_color'])
        capm = Fn(lambda p: capf(hq(p))*mm2m)
        def hpaint(P, N, tri):
            q = hq(P); dep = ss(0., 1., HG.scalp(hairc, **hairc['hairline'], soft=(-1, 10))(q))
            if HL['coils']: c1 = FP.noise(q, .95, 1); c2 = FP.noise(q, .5, 2); c3 = FP.fbm(q, 6.)
            else:                                                   # lying hair: streaks combed back on top, down at the sides
                fl = q*V(1.0, 1.0, .22)*(q[:, 1:2] > 30)+q*V(.6, .25, 1.0)*(q[:, 1:2] <= 30); c1 = FP.noise(fl, .55, 1); c2 = FP.noise(fl, .30, 2); c3 = FP.fbm(q*V(1, 1, .3), 6.)
            if HL['sleek']:                                         # pulled back: everything combed toward the back, with comb lines
                fl = q*V(1.0, 1.0, .15); c1 = FP.noise(fl, .55, 1); c2 = FP.noise(fl, .30, 2); c3 = FP.fbm(q*V(1, 1, .2), 6.)
            coil = np.clip(.5+.5*c1+.35*c2, 0, 1)
            if HL['sleek']: comb = .5+.5*np.sin(q[:, 0]*2*np.pi/2.4+3.*c2); coil = coil*.6+comb*.4
            col = hcol*(.75+.6*coil[:, None])*(1+.25*c3[:, None]); col = col*dep[:, None]+(1-dep[:, None])*col*.85
            if HL['grey'] > 0:                                      # grey hair is white hairs among the dark ones: the dark ones show as flecks
                dk = ss(.45, .75, FP.noise(q, .22, 5))*(1-HL['grey']*.75); col = col*(1-dk[:, None])+lin('#2a2420')*dk[:, None]
            return dict(albedo=np.clip(col, 0, 1), height=(coil*.7e-3+.2e-3*c2)*mm2m, rough=.82-.30*np.clip(c3-.3, 0, 1)*(spec.get('hair') or {}).get('wet', .5), ao=.45+.55*coil)
        HA, HB_, _ = BK.bake(capm, HVv, HN, htan, hsgn, huv, hnt, (HWsz, HWsz), hpaint, chunk=60000)
        Image.fromarray(HA, 'RGBA').save(os.path.join(out_dir, 'hair_a.png')); Image.fromarray(HB_, 'RGBA').save(os.path.join(out_dir, 'hair_b.png'))
        HWt = transfer(HVv)*0; HWt[:, S['head']] = 1
    # ------------------------------------------------------------ assemble LOD0
    log('assemble')
    L0 = pack.Mesh(); tp = lambda W: rig.top4(W)
    bi, bw = tp(skin_lod0['W'])
    vb_ = [S[b_] for b_ in ('neck', 'neck2', 'forearm_L', 'forearm_R', 'forearmTw_L', 'forearmTw_R', 'hand_L', 'hand_R', 'upperarm_L', 'upperarm_R') if b_ in S.idx]
    vy_ = to_head(B['head'], skin_lod0['v'])[:, 1]; vm_ = np.clip(skin_lod0['W'][:, vb_].sum(1), 0, 1)*ss(-40, -80, vy_)   # extra.x: where veins can show (neck, arms, backs of hands)
    L0.add(SKIN, skin_lod0['v'], skin_lod0['t'], skin_lod0['n'], bi, bw, skin_lod0['uv'], skin_lod0['tan'], skin_lod0['sgn'], extra=np.c_[vm_, np.zeros((len(vm_), 3))])
    bi, bw = tp(CW_); L0.add_mat = None
    for mt in np.unique(CM):                                     # one part per material keeps submeshes per shader
        vm = CM == mt; tm = vm[cnt].all(1); idx = np.where(vm)[0]; remap = np.full(len(CV), -1); remap[idx] = np.arange(len(idx))
        L0.add(int(mt), CV[idx], remap[cnt[tm]], CN[idx], bi[idx], bw[idx], cuv[idx], ctan[idx], csgn[idx])
    if hair is not None: bi, bw = tp(HWt); L0.add(HAIRCAP, HVv, hnt, HN, bi, bw, huv, htan, hsgn, extra=np.c_[ss(-.1, .75, F.base(hq(HVv))), np.zeros((len(HVv), 3))])
    # eyes: uv = direction from the eye centre, extra.x = side
    for e in eyes:
        bidx = S['eye_L' if e['side'] > 0 else 'eye_R']; p = hm(e['q']); k = len(p); L0.add(EYE, p, e['t'], nrm(e['d']), np.full((k, 1), bidx), np.ones((k, 1)), e['d'][:, :2]*.5+.5, extra=np.c_[np.full(k, e['side'] > 0), np.zeros((k, 3))])
    # mouth: teeth, tongue, bag, inner lips; extra.x = shade (how much light reaches), extra.y = kind
    jb = S['jaw']; hb_ = S['head']
    for p_ in mouth:
        q = p_['v']; k = len(q); jw = p_['jaw']; bi = np.c_[np.full(k, jb), np.full(k, hb_)]; bw = np.c_[np.full(k, jw), np.full(k, 1-jw)]
        kind = {'teeth': .2, 'tongue': .5, 'mouthbag': .8}[p_['kind']]; shade = {'teeth': .95, 'tongue': .45, 'mouthbag': .03}[p_['kind']]*np.ones(k)
        if p_['kind'] == 'teeth': shade = np.where(p_['gum'] > .5, .32, .95)
        L0.add(MOUTH, hm(q), p_['t'], p_['n'], bi, bw, np.zeros((k, 2)), extra=np.c_[shade, np.full(k, kind), p_.get('gum', np.zeros(k)), np.zeros(k)])
    for p_ in inner:
        q = p_['q']; k = len(q); jw = rig.jaw_weight(F, p_['jawq']); bi = np.c_[np.full(k, jb), np.full(k, hb_)]; bw = np.c_[jw, 1-jw]
        L0.add(MOUTH, hm(q), p_['t'], p_['n'], bi, bw, np.zeros((k, 2)), extra=np.c_[np.full(k, .25), np.full(k, .9), np.zeros(k), np.zeros(k)])
    # strands: brows (brow bones), lashes (lids), fuzz (head)
    for kind, s_, Sd in strands:
        v_, t_, n_, T_, uv_, sh_, P0 = strip_mesh(Sd, hm); k = len(v_); sd = 'L' if s_ > 0 else 'R'
        if kind == 'brow':
            x_ = np.abs(P0[:, 0]); wi = ss(40, 20, x_); bi = np.c_[np.full(k, S['browIn_'+sd]), np.full(k, S['browOut_'+sd])]; bw = np.c_[wi, 1-wi]; kk = .1
        elif kind.startswith('lash'):
            L_ = np.abs(np.clip(rig.lid_weight(F, P0), -1, 1)); lid = S[('lidU_' if kind == 'lashU' else 'lidL_')+sd]
            wl = np.clip(L_ if kind == 'lashU' else L_*4, 0, 1); wl = np.maximum(wl, .85); bi = np.c_[np.full(k, lid), np.full(k, hb_)]; bw = np.c_[wl, 1-wl]; kk = .3
        elif kind in ('moustache', 'beard'):
            jw = rig.jaw_weight(F, P0/mm2m*0+hq(P0)) if kind == 'beard' else np.zeros(k); lu = .55*(1-jw) if kind == 'moustache' else 0*jw
            bi = np.c_[np.full(k, S['jaw']), np.full(k, S['lipU']), np.full(k, hb_)]; bw = np.c_[jw, lu, 1-jw-lu]; kk = .45
            L0.add(STRAND, v_, t_, n_, bi, bw, uv_, T_, np.ones(k), extra=np.c_[sh_, np.full(k, kk), np.ones(k), np.zeros(k)]); continue
        else: bi = np.full((k, 1), hb_); bw = np.ones((k, 1)); kk = .6
        L0.add(STRAND, v_, t_, n_, bi, bw, uv_, T_, np.ones(k), extra=np.c_[sh_, np.full(k, kk), np.full(k, 2. if kk < .4 else 0.), np.zeros(k)])   # z: 0 head hair, 1 facial, 2 brows and lashes
    log('LOD0 triangles', L0.tris())
    # ------------------------------------------------------------ LOD1: decimate the big parts, drop the small ones
    L1 = pack.Mesh()
    MT1 = {SKIN: 5200, HAIRCAP: 700, EYE: 160, MOUTH: 120, CLOTH: 1600, LEATHER: 900, METAL: 900, NACRE: 120, ROPE: 400, RUBBER: 500, STONE: 700, FABRIC: 1600, GLOW: 300, HAIRVOL: 900}
    keep1 = [p_ for p_ in L0.parts if p_['mat'] not in (STRAND, TEAR) and not (p_['mat'] == MOUTH and len(p_['t']) < 300)]
    per_mat = {}
    for p_ in keep1: per_mat[p_['mat']] = per_mat.get(p_['mat'], 0)+len(p_['t'])
    # a material's LOD1 budget is shared by all its parts (a costume has many leather parts), then everything is scaled to 11.9k
    own1 = (SKIN, EYE, MOUTH, HAIRCAP, HAIRVOL)    # body parts keep their own budget each (head and body skin are separate parts)
    want1 = [min(len(p_['t']), MT1[p_['mat']] if p_['mat'] in own1 else int(MT1.get(p_['mat'], per_mat[p_['mat']]//4)*len(p_['t'])/per_mat[p_['mat']])+1) for p_ in keep1]
    s1 = min(1., 11900/max(sum(want1), 1))
    for p_, w1 in zip(keep1, want1):
        mt = p_['mat']; k = len(p_['t']); target = max(int(w1*s1), 40 if mt != EYE else 120)
        if k <= target: L1.parts.append(p_); continue
        v_, t_, mp = qem.simplify(p_['v'], p_['t'], target, klen=1e-3)
        L1.add(mt, v_, t_, nrm(p_['n'][mp]), p_['bi'][mp], p_['bw'][mp], p_['uv'][mp], p_['tan'][mp], p_['ts'][mp], p_['x'][mp])
    for _ in range(3):                                         # qem stops short on open parts: take the excess from the biggest parts
        over = L1.tris()-11950
        if over <= 0: break
        big = sorted(range(len(L1.parts)), key=lambda i: -len(L1.parts[i]['t']))[:6]; tb = sum(len(L1.parts[i]['t']) for i in big)
        for i in big:
            p_ = L1.parts[i]; k = len(p_['t']); tg = max(int(k-over*1.15*k/tb), 60)
            v_, t_, mp = qem.simplify(p_['v'], p_['t'], tg, klen=1e-3)
            L1.parts[i] = dict(p_, v=v_, t=t_, n=nrm(p_['n'][mp]), bi=p_['bi'][mp], bw=p_['bw'][mp], uv=p_['uv'][mp], tan=p_['tan'][mp], ts=p_['ts'][mp], x=p_['x'][mp])
    log('LOD1 triangles', L1.tris(), '(scale', round(s1, 3), ')')
    # ------------------------------------------------------------ textures -> webp and pack
    tex = {}
    for nm in ('skin_a', 'skin_b', 'gear_a', 'gear_b', 'hair_a', 'hair_b'):
        im = Image.open(os.path.join(out_dir, nm+'.png')); im.save(os.path.join(out_dir, nm+'.webp'), 'WEBP', quality=90 if nm.endswith('_a') else 92, method=4, exact=True)
        os.remove(os.path.join(out_dir, nm+'.png')); tex[nm] = dict(file=nm+'.webp', width=im.size[0], height=im.size[1], srgb=nm.endswith('_a') and False)
    mats = [dict(id=SKIN, name='skin', shader='skin', maps=['skin_a', 'skin_b']), dict(id=EYE, name='eye', shader='eye', iris=spec['face']['eyes'].get('color', '#3b2416'), ring=spec['face']['eyes'].get('ring', '#8a5a24')),
            dict(id=MOUTH, name='mouth', shader='mouth'), dict(id=HAIRCAP, name='hair', shader='haircap', maps=['hair_a', 'hair_b'], color=HL['cap_color']),
            dict(id=STRAND, name='strand', shader='strand', color=HL['cap_color'], color2=HL['facial_color'], color3=(spec.get('face') or {}).get('brows', {}).get('color') or HL['cap_color'], blend=True),
            dict(id=CLOTH, name='neoprene', shader='gear', maps=['gear_a', 'gear_b'], sheen=.35), dict(id=LEATHER, name='leather', shader='gear', maps=['gear_a', 'gear_b']),
            dict(id=METAL, name='metal', shader='gear', maps=['gear_a', 'gear_b'], metal=1), dict(id=NACRE, name='nacre', shader='gear', maps=['gear_a', 'gear_b'], iridescent=1),
            dict(id=ROPE, name='rope', shader='gear', maps=['gear_a', 'gear_b']), dict(id=RUBBER, name='rubber', shader='gear', maps=['gear_a', 'gear_b']),
            dict(id=STONE, name='stone', shader='gear', maps=['gear_a', 'gear_b']), dict(id=FABRIC, name='fabric', shader='gear', maps=['gear_a', 'gear_b']),
            dict(id=GLOW, name='glow', shader='gear', maps=['gear_a', 'gear_b'], emissive=1), dict(id=HAIRVOL, name='hairvol', shader='gear', maps=['gear_a', 'gear_b'])]
    expr = expressions(S)
    meta = dict(name=spec.get('name', fid), height=spec.get('height_cm', 175)/100, eyes=dict(L=S.P('eye_L').tolist(), R=S.P('eye_R').tolist(), radius=F_EYER(F)*mm2m),
                expressions=expr, poses=poses(S, posture(spec)['stoop_deg']), slots=dict(head=S['head'], handL=S['hand_L'], handR=S['hand_R'], jaw=S['jaw']), skin=dict(tone=spec.get('skin', {}).get('tone')),
                posture=posture(spec), memory=None)
    js = pack.write(out_dir, fid, [L0, L1], S, mats, tex, meta)
    gpu = sum(t_['width']*t_['height']*4*4/3 for t_ in tex.values()); vb = sum(l['vertexCount']*32+l['indexCount']*(4 if l['indexType'] == 'uint32' else 2) for l in js['lods'])
    js['memory'] = dict(textures_bytes=int(gpu), buffers_bytes=int(vb)); json.dump(js, open(os.path.join(out_dir, 'model.json'), 'w'), indent=1)
    disk = sum(os.path.getsize(os.path.join(out_dir, f_)) for f_ in os.listdir(out_dir))
    log('done', [l['triangles'] for l in js['lods']], 'tris; GPU textures', round(gpu/2**20, 1), 'MB; buffers', round(vb/2**20, 2), 'MB; disk', round(disk/2**20, 2), 'MB')

def F_EYER(F): return HP_EYER
_FOLDS = [0]
def snap_to_field(field, v, t, name=''):
    """Projects a simplified shell back onto its field without folding it. On thin shells a vertex that qem left nearer
    the far face would snap onto it and flip its triangles (dark glossy shards): those vertices keep their unprojected
    position, faces still flipped after that are dropped (few, and covered by their neighbours), and where the field
    normal disagrees with the mesh's own normal the mesh normal is used. Returns v, t, n."""
    v0 = v; g = BK.gradf(field, v0, 2e-4); d0 = field(v0); d0 = np.where(np.isfinite(d0), d0, 0.)
    far_ = np.abs(d0) > .006                                   # a vertex qem left far off the surface, or a field that lies there: leave it be
    if far_.any(): log(f'  {name}: {int(far_.sum())} vertices more than 6 mm off the field, not projected')
    v = v0-g*np.where(far_, 0., d0)[:, None]
    def flipped(v):
        fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); gc = BK.gradf(field, v[t].mean(1), 2e-4)
        return (fn*gc).sum(1) < 0
    fl = flipped(v); n0 = int(fl.sum())
    for _ in range(3):
        if not fl.any(): break
        bv = np.unique(t[fl]); v[bv] = v0[bv]; fl = flipped(v)
    n1 = int(fl.sum()); _FOLDS[0] = n1
    if n1 and n1 < .03*len(t): t = t[~fl]; v, t = compact(v, t)
    n = BK.gradf(field, v, 2e-4)
    fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); vn = np.zeros_like(v)
    for k in range(3): np.add.at(vn, t[:, k], fn)
    vn = vn/np.maximum(length(vn)[:, None], 1e-12); bad = (n*vn).sum(1) < .25; n[bad] = vn[bad]
    if n0 or bad.any(): log(f'  {name}: {n0} folded faces after projection, {n1} after the guard'+(' (dropped)' if n1 and n1 < .03*len(t) else '')+f', {int(bad.sum())} normals from the mesh')
    return v, t, n

import face as _face
HP_EYER = _face.EYER

def _headwrap(q, side):
    """The face painter's own wrap (front) or the same turned round (back). Head mm in, mm out."""
    if side > 0: t = np.arctan2(q[:, 0], q[:, 2]+12.)/np.pi; return np.stack([(1.42*t-.42*t**3)*150., q[:, 1]], 1)
    t = np.arctan2(-q[:, 0], -(q[:, 2]+12.))/np.pi; return np.stack([(1.42*t-.42*t**3)*150., q[:, 1]], 1)

def merge_head(ch, charts, reg, HF, HB):
    """All head-front charts become one chart, as do the head-back ones (the wrap is continuous over each)."""
    for R in (HF, HB):
        ids = [i for i, c in enumerate(charts) if c['region'] == R]
        if len(ids) < 2: continue
        k = ids[0]; ch[np.isin(ch, ids)] = k
    used = np.unique(ch); remap = np.full(len(charts), -1); remap[used] = np.arange(len(used)); ch[:] = remap[ch]; charts[:] = [charts[i] for i in used]

def expressions(S):
    """Face poses: per bone r = degrees about the bone's local x, y, z; t = metres in the model's own axes (x toward the
    fighter's left, y up, z forward), converted here to bone-local. Lids and jaw open with +z."""
    def sym(d):
        out = {}
        for k, v in d.items():
            if k.endswith('_L'):
                out[k] = v; m = dict(v)
                if 't' in m: m['t'] = (-m['t'][0], m['t'][1], m['t'][2])
                out.setdefault(k[:-2]+'_R', m)
            else: out[k] = v
        return out
    def loc(d):
        o = {}
        for k, v in d.items():
            e = {}
            if 'r' in v: e['r'] = [float(x) for x in v['r']]
            if 't' in v: e['t'] = [round(float(x), 6) for x in S.rot[S[k]].T@np.asarray(v['t'], float)]
            o[k] = e
        return o
    E = {}
    E['effort'] = sym(dict(browIn_L=dict(t=(-.0018, -.0035, .001)), browOut_L=dict(t=(0, -.0012, 0)), lidU_L=dict(r=(0, 0, 10)), lidL_L=dict(r=(0, 0, -8)), cheek_L=dict(t=(0, .0022, .001)),
                           corner_L=dict(t=(-.0008, -.0008, -.0012)), lipU=dict(t=(0, -.0008, 0)), lipL=dict(t=(0, .0012, .0006)), jaw=dict(r=(0, 0, 0))))
    E['pain'] = sym(dict(browIn_L=dict(t=(-.0015, .0028, .001)), browOut_L=dict(t=(0, -.0022, 0)), lidU_L=dict(r=(0, 0, 24)), lidL_L=dict(r=(0, 0, -12)), cheek_L=dict(t=(0, .003, .001)),
                         corner_L=dict(t=(.0025, -.0018, -.002)), lipU=dict(t=(0, .0022, .0008)), lipL=dict(t=(0, -.0022, .0008)), jaw=dict(r=(0, 0, 3.5))))
    E['contempt'] = dict(lidU_L=dict(r=(0, 0, 7)), lidU_R=dict(r=(0, 0, 7)), browOut_L=dict(t=(0, .0015, 0)), corner_L=dict(t=(.0018, .0022, -.0018)), cheek_L=dict(t=(0, .0012, 0)), lipU=dict(t=(.0008, .0004, 0)))
    E['triumph'] = sym(dict(browIn_L=dict(t=(0, .0022, 0)), browOut_L=dict(t=(0, .0018, 0)), lidL_L=dict(r=(0, 0, -9)), lidU_L=dict(r=(0, 0, 4)), cheek_L=dict(t=(.001, .0042, .002)),
                            corner_L=dict(t=(.0052, .0042, -.003)), lipU=dict(t=(0, .0026, .0005)), lipL=dict(t=(0, -.0016, 0)), jaw=dict(r=(0, 0, 10))))
    E['blink'] = sym(dict(lidU_L=dict(r=(0, 0, 46)), lidL_L=dict(r=(0, 0, -6))))
    return {k: loc(v) for k, v in E.items()}

def poses(S, stoop=0.):
    """A few body poses: degrees about bone-local x, y, z. Local z flexes (elbow, knee, finger, spine forward; thigh forward
    is -z); local y swings the upper arm in and out (left arm down = -y, right arm down = +y); pelvis/spine x twists.
    stoop (degrees, from the sheet's posture) bends spine1 and spine2 forward and lifts the head back level, as the game does."""
    P = {'bind': {}}
    if stoop:
        out = poses(S)
        for nm, T in out.items():
            if nm == 'bind': continue
            for b, d in (('spine1', .35*stoop), ('spine2', .65*stoop), ('neck2', -stoop)):
                e = dict(T.get(b, {})); r = list(e.get('r', (0, 0, 0))); r[2] = r[2]+d; e['r'] = tuple(r); T[b] = e
        return out
    curl = lambda a, b, c: {f'{f_}{i}_{sd}': dict(r=(0, 0, (a, b, c)[i-1])) for f_ in ('index', 'middle', 'ring', 'pinky') for i in (1, 2, 3) for sd in 'LR'}
    cascade = {}                                               # a resting hand: on top of the game's open hand (chardraw finishPose, which already cascades)
    for f_, (a, b, c) in dict(index=(3, 4, 2), middle=(4, 6, 3), ring=(5, 8, 3.5), pinky=(6, 9, 4.5)).items():
        for i, d in ((1, a), (2, b), (3, c)):
            for sd in 'LR': cascade[f'{f_}{i}_{sd}'] = dict(r=(0, 0, d))
    P['relaxed'] = dict(upperarm_L=dict(r=(0, -37, 6)), upperarm_R=dict(r=(0, 37, 6)), forearm_L=dict(r=(0, 0, 14)), forearm_R=dict(r=(0, 0, 14)), **cascade,
                        hand_L=dict(r=(0, 0, 6)), hand_R=dict(r=(0, 0, 6)), thumb1_L=dict(r=(0, 0, 10)), thumb1_R=dict(r=(0, 0, 10)), thumb2_L=dict(r=(0, 0, 8)), thumb2_R=dict(r=(0, 0, 8)))
    guard = dict(pelvis=dict(r=(14, 0, 0)), spine1=dict(r=(-4, 0, 6)), spine2=dict(r=(-6, 0, 6)), spine3=dict(r=(-2, 0, 2)), neck=dict(r=(-2, 0, -6)), head=dict(r=(0, 0, -6)),
                 clavicle_L=dict(r=(0, -6, 4)), clavicle_R=dict(r=(0, 6, 4)),
                 upperarm_L=dict(r=(0, -26, 62)), forearm_L=dict(r=(0, 0, 108)), hand_L=dict(r=(0, 0, 8)),
                 upperarm_R=dict(r=(0, 30, 46)), forearm_R=dict(r=(0, 0, 122)), hand_R=dict(r=(0, 0, 8)),
                 thigh_L=dict(r=(0, 0, -24)), calf_L=dict(r=(0, 0, 30)), foot_L=dict(r=(0, 0, -8)), thigh_R=dict(r=(0, 0, 10)), calf_R=dict(r=(0, 0, 26)), foot_R=dict(r=(0, 0, 6)))
    P['guard'] = guard
    P['punch'] = {**guard, 'pelvis': dict(r=(-6, 0, 0)), 'spine2': dict(r=(-22, 0, 8)), 'spine1': dict(r=(-10, 0, 4)), 'clavicle_R': dict(r=(0, -10, 8)),
                  'upperarm_R': dict(r=(0, -4, 88)), 'forearm_R': dict(r=(0, 0, 6)), 'hand_R': dict(r=(0, 0, 0))}
    return P

def write_manifest():
    """assets/fighters/index.json: the ids with both model.json and model.bin, so the game fetches only those (no 404s)."""
    d = os.path.join(ROOT, 'assets', 'fighters')
    ids = sorted(f for f in os.listdir(d) if os.path.isfile(os.path.join(d, f, 'model.json')) and os.path.isfile(os.path.join(d, f, 'model.bin')))
    js = {'_note': 'Fighters with a skinned model (assets/fighters/<id>/model.json + model.bin). The renderer fetches models only for these ids; '
                   'every other fighter uses the procedural puppet. Owner: chartech; tools/charbuild/build.py rewrites this after each build '
                   '(or run: python3 tools/charbuild/build.py --manifest).', 'models': ids}
    tmp = os.path.join(d, 'index.json.tmp'); json.dump(js, open(tmp, 'w'), indent=2); os.replace(tmp, os.path.join(d, 'index.json')); return ids

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('-')]
    if '--manifest' in sys.argv: print(write_manifest()); sys.exit(0)
    main(a[0] if a else 'meridian', fast='--fast' in sys.argv); print('manifest', write_manifest())
