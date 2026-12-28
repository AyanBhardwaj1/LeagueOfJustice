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
from costume import SKIN, EYE, MOUTH, HAIRCAP, STRAND, TEAR, CLOTH, LEATHER, METAL, NACRE, ROPE, RUBBER, STONE, FABRIC, GLOW
from PIL import Image

T0 = time.time()
def log(*a): print(f'[{time.time()-T0:6.1f}s]', *a, flush=True)

def load_spec(fid):
    md = open(os.path.join(ROOT, 'docs', 'art', 'fighters', fid+'.md')).read(); m = re.findall(r'```json\s*(\{.*?\})\s*```', md, re.S); return json.loads(m[-1])

def face_params(spec):
    """Fighter sheet face block -> face.py parameters."""
    fc = spec.get('face', {}); n = fc.get('nose', {}); l = fc.get('lips', {}); e = fc.get('eyes', {}); fem = spec.get('sex') == 'female'
    shape = fc.get('shape', 'oval'); long_ = 'long' in shape; sq = 'square' in shape or 'block' in shape; rnd = 'round' in shape; age = float(spec.get('age', 28))
    p = dict(width=.96 if long_ else 1.05 if sq else 1.02 if rnd else 1., height=1.04 if long_ else .99 if sq else 1., cheekout=4.*fc.get('cheekbones', .5)-.2, cheek=2.*fc.get('cheekbones', .5)-.3, jaw=4.*fc.get('jaw', 0)-.5, chin=2.*fc.get('chin', 0),
             brow=3.*fc.get('brow_ridge', 0), orbit=2.*e.get('depth', .5)-.2, full=-.6, nose=.96, nosew=n.get('width', 1.), flare=1+.6*(n.get('width', 1.)-1), nosel=3*(n.get('length', 1.)-1),
             bridge=-3*(.5-n.get('bridge', .5)), bridgew=1+.6*(n.get('width', 1.)-1), tipr=n.get('tip', 1.), mouthw=25.6*l.get('width', 1.), upper=1.0+1.6*(l.get('full', 1.)-1)+.08, lower=1.0+1.9*(l.get('full', 1.)-1)+.10,
             lipz=1+.9*(l.get('full', 1.)-1), eyew=1.02*e.get('size', 1.), eyeh=1.03*e.get('size', 1.), lid=-.5, tilt=e.get('tilt_deg', 1.8), crease=1. if e.get('lids', 'crease') == 'crease' else .5, ear=fc.get('ears', 1.),
             neck=1.0*spec.get('build', {}).get('neck', 1.)**.5, scm=1.1, adam=0. if fem else 1.5)
    lids = str(e.get('lids', '')).lower()
    if 'hood' in lids: p.update(hood=1.0, lid=.1, crease=.5)
    if 'heavy' in lids: p.update(lid=.35)
    if 'mono' in lids or 'epicanth' in lids: p.update(epi=1.0, crease=.2)
    if not fem: p.update(brow=p['brow']+1.0, jaw=p['jaw']+.6, chinw=.6)
    if age > 40: p.update(bag=min((age-40)/20, 1.)*.8, fold=min((age-40)/20, 1.)*.8, soft=1.+min((age-40)/40, .5))
    bend = str(n.get('bend', '')).lower()
    if bend: p['_nosebend'] = 1. if 'left' in bend else -1.
    return p

def paint_params(spec, F):
    sk = spec.get('skin', {}); tone = lin(sk.get('tone', '#6b4330')); lum = tone@V(.3, .6, .1)
    t = tone*1.0                                               # the sheet's cheek colour is the albedo
    br = spec.get('face', {}).get('brows', {})
    return dict(tone=tuple(t), red=.45 if sk.get('undertone') == 'warm' else .3, age=sk.get('age_lines', .15), lip=tuple(lin('#4a2824')), lipa=.9,
                brow=dict(th=4.2+3.0*br.get('thickness', .5), arch=1.0+6*br.get('arch', .4), y=.3, slope=.6, drop=2.0), liner=.45, gloss=.62 if sk.get('spec') == 'high' else .45,
                moles=(), stubble=hair_look(spec)['stubble'], hair=tuple(lin(hair_look(spec)['facial_color'])))

def hair_look(spec):
    """Sheet hair block -> how the cap is built. Coils (4C, afro) stand off the head; straight or wavy short hair lies down."""
    h = spec.get('hair', {}); st = (str(h.get('style', ''))+' '+str(h.get('texture', ''))).lower(); L = 10.*float(h.get('length_cm', 3.))
    coils = any(w in st for w in ('4c', 'coil', 'afro', 'kink', 'tight curl')); rec = 'reced' in st
    fac = h.get('facial') or {}; fst = str(fac.get('style', '') if isinstance(fac, dict) else fac).lower()
    look = dict(coils=coils, front=-7. if rec else -2., recede=10. if rec else 1.5, grey=float(h.get('grey', 0.)), color=h.get('color', '#140e0c'),
                moustache=('moustache' in fst or 'mustache' in fst), walrus='walrus' in fst, beard='beard' in fst and 'no beard' not in fst,
                stubble=.75 if 'stubble' in fst else 0., facial_color=(fac.get('color') if isinstance(fac, dict) else None) or h.get('color', '#140e0c'),
                facial_len=10.*float(fac.get('length_cm', 1.5)) if isinstance(fac, dict) else 15.)
    if coils: look.update(top=23., side=6.8, base=2.2)
    else:
        top = float(np.clip(L*.30, 2.5, 13.)); side = 2.2 if any(w in st for w in ('crop', 'fade', 'short', 'buzz', 'clipped')) else top*.7
        look.update(top=top-side, side=side-1.2, base=1.2)
    return look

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
    line = HG.scalp(hairc, **hairc['hairline'])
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
    for s_ in (1, -1):
        qb = HG.brows(F, dict(br, x0=13, len=41), rng, 430); qb['w'] = qb['w']*1.45; gap = None
        if s_ > 0 and 'scar' in json.dumps(spec.get('face', {}).get('brows', {})).lower() or 'left tail' in str(spec.get('face', {}).get('brows', {}).get('gap', '')):
            if s_ > 0: keepb = ~((qb['p'][:, 0, 0] > 41) & (qb['p'][:, 0, 0] < 45.5)); qb = {k_: (v_[keepb] if isinstance(v_, np.ndarray) and len(v_) == len(keepb) else v_) for k_, v_ in qb.items()}
        qb = {**qb, 'p': qb['p']*V(s_, 1, 1), 'up': qb['up']*V(s_, 1, 1)}; strands.append(('brow', s_, qb))
        for u_ in (True, False):
            ql = HG.lashes(F, rng, u_, L=(6.8 if u_ else 3.4)); ql = {**ql, 'p': ql['p']*V(s_, 1, 1), 'up': ql['up']*V(s_, 1, 1), 'shade': ql['shade']*.02}; strands.append(('lashU' if u_ else 'lashL', s_, ql))
    # ------------------------------------------------------------ hair: a cap of tight coils, faded at the sides and back, fuzz at the hairline
    sc6 = HG.scalp(hairc, **hairc['hairline'], soft=(-1., 8.))
    def hair_h(p):                                             # 3-4 cm on top, 1 cm at the sides and back over a 3 cm fade, flat-ish top
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; top = ss(40, 74, y+.15*z); side = ss(-12, 26, y+.10*z)
        th = HL['base']+HL['side']*side+HL['top']*top; c = sc6(p)
        bump = (.9*FP.noise(p, 2.6)+.6*FP.noise(p, 1.3, 2)) if HL['coils'] else (.35*FP.noise(p*V(1, 1, .35), 2.0)+.15*FP.noise(p, 1.0, 2))
        return (th+bump*(.35+.65*top))*c-.9
    capf = lambda p: F.base(p)-hair_h(p)
    hv_, ht_ = band_mesh(Fn(capf), (-104, -96, -140), (104, 158, 112), 1.6 if fast else 1.3); keepc = F.base(hv_)[ht_].max(1) > -.6; ht_ = ht_[keepc]
    hv_, ht_ = compact(hv_, ht_); hv_, ht_, _ = qem.simplify(hv_, ht_, 2600, klen=1e-3); hv_ = fit_to(capf, hv_, 1.); hairn = sgrad(capf, hv_, 1.2)
    edge = ss(-.1, .75, F.base(hv_)); hair = dict(q=hv_, t=ht_, n=hairn, edge=edge); log('hair cap', len(ht_))
    fz = HG.fringe_fuzz(F, rng, line, 520, up=.6 if HL['coils'] else .25, L=(2.5, 5.) if HL['coils'] else (3., 7.)); strands.append(('fuzz', 0, fz))
    if HL['moustache']:
        mo = HG.moustache(F, rng, 1100 if HL['walrus'] else 600, L=(.75*HL['facial_len'], 1.05*HL['facial_len']) if HL['walrus'] else (6, 10), walrus=HL['walrus']); strands.append(('moustache', 0, mo))
    if HL['beard']: strands.append(('beard', 0, HG.beard(F, rng, 1900, L=(.5*HL['facial_len'], HL['facial_len']))))
    # ------------------------------------------------------------ costume meshes
    cmesh = []
    for P_ in parts:
        tt = time.time(); v, t = band_mesh(P_.field, P_.lo, P_.hi, P_.h*(1.25 if fast else 1.))
        if len(t) == 0: log('  empty', P_.name); continue
        if P_.keep is not None: kk = P_.keep(v); t = t[kk[t].any(1)]
        v, t = compact(v, t); v, t = keep_big(v, t, 60)
        if len(t) > P_.tris: v, t, _ = qem.simplify(v, t, P_.tris, klen=1e-3)
        g = BK.gradf(P_.field, v, 2e-4); v = v-g*P_.field(v)[:, None]; g = BK.gradf(P_.field, v, 2e-4)
        cmesh.append(dict(name=P_.name, v=v, t=t, n=g, mat=P_.mat, rigid=P_.rigid, field=P_.field)); log(' ', P_.name, len(t), f'{time.time()-tt:.1f}s')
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
    wrap = tri_head & radial & ~ear; reg[wrap & front_tri] = HF; reg[wrap & ~front_tri] = HB;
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
    painter = Painter(B, S, dict(spec, _paint=paint_params(spec, F), _scalp=HG.scalp(hairc, **hairc['hairline'], soft=(-6, 9))))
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
        else:
            Wc, _ = rig.weights(S, B, CV[m]); CW_[m] = Wc
    # ------------------------------------------------------------ hair cap texture (coils)
    log('hair'); HV = hm(hair['q']); hch, hcharts = UV.make_charts(HV, hair['t'], np.zeros(len(hair['t']), int), {0: np.eye(3)}, {0: 1.}, min_tris=20)
    HWsz = 256 if fast else 512; hsrc, huv, hnt, hscale, _ = UV.unwrap(HV, hair['t'], hch, hcharts, (HWsz, HWsz), pad=3)
    HVv = HV[hsrc]; HN = hair['n'][hsrc]; htan, hsgn = BK.tangents(HVv, HN, huv, hnt); hcol = lin(spec.get('hair', {}).get('color', '#140e0c'))
    capm = Fn(lambda p: capf(hq(p))*mm2m)
    def hpaint(P, N, tri):
        q = hq(P); dep = ss(0., 1., HG.scalp(hairc, **hairc['hairline'], soft=(-1, 10))(q))
        if HL['coils']: c1 = FP.noise(q, .95, 1); c2 = FP.noise(q, .5, 2); c3 = FP.fbm(q, 6.)
        else:                                                   # lying hair: streaks combed back on top, down at the sides
            fl = q*V(1.0, 1.0, .22)*(q[:, 1:2] > 30)+q*V(.6, .25, 1.0)*(q[:, 1:2] <= 30); c1 = FP.noise(fl, .55, 1); c2 = FP.noise(fl, .30, 2); c3 = FP.fbm(q*V(1, 1, .3), 6.)
        coil = np.clip(.5+.5*c1+.35*c2, 0, 1)
        col = hcol*(.75+.6*coil[:, None])*(1+.25*c3[:, None]); col = col*dep[:, None]+(1-dep[:, None])*col*.85
        if HL['grey'] > 0:                                      # grey hair is white hairs among the dark ones: the dark ones show as flecks
            dk = ss(.45, .75, FP.noise(q, .22, 5))*(1-HL['grey']*.75); col = col*(1-dk[:, None])+lin('#2a2420')*dk[:, None]
        return dict(albedo=np.clip(col, 0, 1), height=(coil*.7e-3+.2e-3*c2)*mm2m, rough=.82-.30*np.clip(c3-.3, 0, 1)*spec.get('hair', {}).get('wet', .5), ao=.45+.55*coil)
    HA, HB_, _ = BK.bake(capm, HVv, HN, htan, hsgn, huv, hnt, (HWsz, HWsz), hpaint, chunk=60000)
    Image.fromarray(HA, 'RGBA').save(os.path.join(out_dir, 'hair_a.png')); Image.fromarray(HB_, 'RGBA').save(os.path.join(out_dir, 'hair_b.png'))
    HWt = transfer(HVv)*0; HWt[:, S['head']] = 1
    # ------------------------------------------------------------ assemble LOD0
    log('assemble')
    L0 = pack.Mesh(); tp = lambda W: rig.top4(W)
    bi, bw = tp(skin_lod0['W']); L0.add(SKIN, skin_lod0['v'], skin_lod0['t'], skin_lod0['n'], bi, bw, skin_lod0['uv'], skin_lod0['tan'], skin_lod0['sgn'])
    bi, bw = tp(CW_); L0.add_mat = None
    for mt in np.unique(CM):                                     # one part per material keeps submeshes per shader
        vm = CM == mt; tm = vm[cnt].all(1); idx = np.where(vm)[0]; remap = np.full(len(CV), -1); remap[idx] = np.arange(len(idx))
        L0.add(int(mt), CV[idx], remap[cnt[tm]], CN[idx], bi[idx], bw[idx], cuv[idx], ctan[idx], csgn[idx])
    bi, bw = tp(HWt); L0.add(HAIRCAP, HVv, hnt, HN, bi, bw, huv, htan, hsgn, extra=np.c_[ss(-.1, .75, F.base(hq(HVv))), np.zeros((len(HVv), 3))])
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
        else: bi = np.full((k, 1), hb_); bw = np.ones((k, 1)); kk = .6
        L0.add(STRAND, v_, t_, n_, bi, bw, uv_, T_, np.ones(k), extra=np.c_[sh_, np.full(k, kk), np.zeros(k), np.zeros(k)])
    log('LOD0 triangles', L0.tris())
    # ------------------------------------------------------------ LOD1: decimate the big parts, drop the small ones
    L1 = pack.Mesh()
    for p_ in L0.parts:
        mt = p_['mat']; k = len(p_['t'])
        if mt in (STRAND, TEAR): continue
        if mt == MOUTH and k < 300: continue
        target = dict({SKIN: 5200, HAIRCAP: 700, EYE: 140, MOUTH: 120, CLOTH: 1600, LEATHER: 900, METAL: 900, NACRE: 120, ROPE: 400, RUBBER: 500, STONE: 700, FABRIC: 1600, GLOW: 300}).get(mt, k//4)
        if mt == EYE: target = 160
        if k <= target: L1.parts.append(p_); continue
        lock = None; v_, t_, mp = qem.simplify(p_['v'], p_['t'], target, klen=1e-3)
        L1.add(mt, v_, t_, nrm(p_['n'][mp]), p_['bi'][mp], p_['bw'][mp], p_['uv'][mp], p_['tan'][mp], p_['ts'][mp], p_['x'][mp])
    log('LOD1 triangles', L1.tris())
    # ------------------------------------------------------------ textures -> webp and pack
    tex = {}
    for nm in ('skin_a', 'skin_b', 'gear_a', 'gear_b', 'hair_a', 'hair_b'):
        im = Image.open(os.path.join(out_dir, nm+'.png')); im.save(os.path.join(out_dir, nm+'.webp'), 'WEBP', quality=90 if nm.endswith('_a') else 92, method=4, exact=True)
        os.remove(os.path.join(out_dir, nm+'.png')); tex[nm] = dict(file=nm+'.webp', width=im.size[0], height=im.size[1], srgb=nm.endswith('_a') and False)
    mats = [dict(id=SKIN, name='skin', shader='skin', maps=['skin_a', 'skin_b']), dict(id=EYE, name='eye', shader='eye', iris=spec['face']['eyes'].get('color', '#3b2416'), ring=spec['face']['eyes'].get('ring', '#8a5a24')),
            dict(id=MOUTH, name='mouth', shader='mouth'), dict(id=HAIRCAP, name='hair', shader='haircap', maps=['hair_a', 'hair_b'], color=spec.get('hair', {}).get('color')),
            dict(id=STRAND, name='strand', shader='strand', color=spec.get('hair', {}).get('color'), blend=True),
            dict(id=CLOTH, name='neoprene', shader='gear', maps=['gear_a', 'gear_b'], sheen=.35), dict(id=LEATHER, name='leather', shader='gear', maps=['gear_a', 'gear_b']),
            dict(id=METAL, name='metal', shader='gear', maps=['gear_a', 'gear_b'], metal=1), dict(id=NACRE, name='nacre', shader='gear', maps=['gear_a', 'gear_b'], iridescent=1),
            dict(id=ROPE, name='rope', shader='gear', maps=['gear_a', 'gear_b']), dict(id=RUBBER, name='rubber', shader='gear', maps=['gear_a', 'gear_b']),
            dict(id=STONE, name='stone', shader='gear', maps=['gear_a', 'gear_b']), dict(id=FABRIC, name='fabric', shader='gear', maps=['gear_a', 'gear_b']),
            dict(id=GLOW, name='glow', shader='gear', maps=['gear_a', 'gear_b'], emissive=1)]
    expr = expressions(S)
    meta = dict(name=spec.get('name', fid), height=spec.get('height_cm', 175)/100, eyes=dict(L=S.P('eye_L').tolist(), R=S.P('eye_R').tolist(), radius=F_EYER(F)*mm2m),
                expressions=expr, poses=poses(S), slots=dict(head=S['head'], handL=S['hand_L'], handR=S['hand_R'], jaw=S['jaw']), skin=dict(tone=spec.get('skin', {}).get('tone')),
                memory=None)
    js = pack.write(out_dir, fid, [L0, L1], S, mats, tex, meta)
    gpu = sum(t_['width']*t_['height']*4*4/3 for t_ in tex.values()); vb = sum(l['vertexCount']*32+l['indexCount']*(4 if l['indexType'] == 'uint32' else 2) for l in js['lods'])
    js['memory'] = dict(textures_bytes=int(gpu), buffers_bytes=int(vb)); json.dump(js, open(os.path.join(out_dir, 'model.json'), 'w'), indent=1)
    disk = sum(os.path.getsize(os.path.join(out_dir, f_)) for f_ in os.listdir(out_dir))
    log('done', [l['triangles'] for l in js['lods']], 'tris; GPU textures', round(gpu/2**20, 1), 'MB; buffers', round(vb/2**20, 2), 'MB; disk', round(disk/2**20, 2), 'MB')

def F_EYER(F): return HP_EYER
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

def poses(S):
    """A few body poses: degrees about bone-local x, y, z. Local z flexes (elbow, knee, finger, spine forward; thigh forward
    is -z); local y swings the upper arm in and out (left arm down = -y, right arm down = +y); pelvis/spine x twists."""
    P = {'bind': {}}
    curl = lambda a, b, c: {f'{f_}{i}_{sd}': dict(r=(0, 0, (a, b, c)[i-1])) for f_ in ('index', 'middle', 'ring', 'pinky') for i in (1, 2, 3) for sd in 'LR'}
    P['relaxed'] = dict(upperarm_L=dict(r=(0, -37, 6)), upperarm_R=dict(r=(0, 37, 6)), forearm_L=dict(r=(0, 0, 12)), forearm_R=dict(r=(0, 0, 12)), **curl(14, 20, 12),
                        thumb1_L=dict(r=(0, 0, 8)), thumb1_R=dict(r=(0, 0, 8)))
    guard = dict(pelvis=dict(r=(14, 0, 0)), spine1=dict(r=(-4, 0, 6)), spine2=dict(r=(-6, 0, 6)), spine3=dict(r=(-2, 0, 2)), neck=dict(r=(-2, 0, -6)), head=dict(r=(0, 0, -6)),
                 clavicle_L=dict(r=(0, -6, 4)), clavicle_R=dict(r=(0, 6, 4)),
                 upperarm_L=dict(r=(0, -26, 62)), forearm_L=dict(r=(0, 0, 108)), hand_L=dict(r=(0, 0, 8)),
                 upperarm_R=dict(r=(0, 30, 46)), forearm_R=dict(r=(0, 0, 122)), hand_R=dict(r=(0, 0, 8)),
                 thigh_L=dict(r=(0, 0, -24)), calf_L=dict(r=(0, 0, 30)), foot_L=dict(r=(0, 0, -8)), thigh_R=dict(r=(0, 0, 10)), calf_R=dict(r=(0, 0, 26)), foot_R=dict(r=(0, 0, 6)))
    P['guard'] = guard
    P['punch'] = {**guard, 'pelvis': dict(r=(-6, 0, 0)), 'spine2': dict(r=(-22, 0, 8)), 'spine1': dict(r=(-10, 0, 4)), 'clavicle_R': dict(r=(0, -10, 8)),
                  'upperarm_R': dict(r=(0, -4, 88)), 'forearm_R': dict(r=(0, 0, 6)), 'hand_R': dict(r=(0, 0, 0))}
    return P

if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('-')]; main(a[0] if a else 'meridian', fast='--fast' in sys.argv)
