"""Turns sculpted parts into the packed file the office loads: cuts the mouth, sets the bones, bakes soft shadowing, writes the bytes.

Vertex, 28 bytes: position u16x3 inside the figure's box, jaw u8, lid i8 | normal (hair: strand direction) i16x2 octahedral | open direction i8x3, openness u8 |
uv u16x2 | bones u8x3, material u8 | weights u8x3, tone u8. Indices are 16 bit when they fit. After them: a length and a WebP for the skin's colour, then one for its relief.
"""
import numpy as np, struct, io
from figure import V, length, cone
from sculpt import grad
from head import ss, gs

BONES = ['root', 'pelvis', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'fingAL', 'fingBL', 'armR', 'foreR', 'handR', 'fingAR', 'fingBR', 'browL', 'browR']
PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 8, 3, 11, 12, 13, 13, 5, 5]
B = {n: i for i, n in enumerate(BONES)}
SKIN, CLOTH, HAIR, EYE, PANTS, SHOE, GEAR, CHAIR, FRAME, CLOTH2, HAND, MOUTH, LOCK, METAL, CLOTH3, CAP = range(16)
EY, ZH = 1.256, .012                                          # where the head's own origin sits, metres
HINGE = V(0, -12, 0); LIDMAX = .86

def cut_mouth(F, v, t):
    """Splits the closed lips along the mouth line, so the jaw can really open."""
    w = F.c['mouthw']+.5; v = v.copy(); sd = v[:, 1]-F.mouthline(v[:, 0]); reg = (np.abs(v[:, 0]) < w) & (v[:, 2] > 55); near = reg & (np.abs(sd) < .45) & (np.abs(sd) < 3); v[near, 1] -= sd[near]; sd[near] = 0
    V_ = list(v); S = list(sd); R = list(reg); E = {}; out = []
    def mid(a, b):
        k = (min(a, b), max(a, b))
        if k not in E: q = S[a]/(S[a]-S[b]); E[k] = len(V_); V_.append(V_[a]+(V_[b]-V_[a])*q); S.append(0.); R.append(True)
        return E[k]
    cross = lambda a, b: R[a] and R[b] and S[a]*S[b] < 0
    for a, b, c in t:
        if not (reg[a] or reg[b] or reg[c]): out.append((a, b, c)); continue
        x = [cross(a, b), cross(b, c), cross(c, a)]; n = sum(x)
        if n == 0: out.append((a, b, c)); continue
        while not x[0] or (n == 2 and not x[1]): a, b, c = b, c, a; x = x[1:]+x[:1]
        m = mid(a, b)
        if n == 1: out += [(a, m, c), (m, b, c)]
        else: k = mid(b, c); out += [(m, b, k), (a, m, k), (a, k, c)]
    v = np.array(V_); t = np.array(out); s = np.array(S); on = np.array(R) & (np.abs(s) < 1e-6); tri = s[t]; low = tri.min(1) < -1e-6; low &= np.array(R)[t].any(1) & (tri.max(1) <= 1e-6); up = ~low                                                  # slivers lying along the line go with the upper lip
    onl = np.zeros(len(v), bool); onl[t[low]] = True; onu = np.zeros(len(v), bool); onu[t[up]] = True; both = np.where(on & onl & onu)[0]; both = both[np.argsort(v[both, 0])]; inner = both[1:-1]; new = np.full(len(v), -1); new[inner] = len(v)+np.arange(len(inner))
    v = np.concatenate([v, v[inner]]); L = t[low]; t[low] = np.where(new[L] >= 0, new[L], L); side = np.zeros(len(v)); m = len(onl); side[:m] = np.where(on & onl & ~onu, -1, np.where(on & onu & ~onl, 1, 0)); side[len(v)-len(inner):] = -1; side[inner] = 1; return v, t, side, both

def head_weights(p):                                          # p in head millimetres
    s = p[:, 1]+.5*p[:, 2]; h = ss(-158, -96, s); n = ss(-235, -165, s); W = np.zeros((len(p), len(BONES))); W[:, B['head']] = h; W[:, B['neck']] = (1-h)*n; W[:, B['chest']] = (1-h)*(1-n); return W
def jaw_weight(F, p, side=None):
    c = F.c; x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; m = F.mouthline(np.minimum(x, c['mouthw'])); u = np.clip(x/c['mouthw'], 0, 1.6); below = (y < m) if side is None else np.where(side == 0, y < m, side < 0); front = ss(48, 66, z)
    lo = 1-.62*ss(.35, 1.0, u)*gs((y-m)/15, 1); hi = .38*ss(.40, 1.0, u)*gs((y-m)/13, 1); a = np.where(below, lo, hi)
    line = -64+np.clip(75-z, 0, 80)*.42; b = ss(line+15, line-15, y); w = a*front+b*(1-front); w = np.where(z < 48, b, w); return w*ss(-128, -108, y+.10*np.clip(60-z, 0, 90))*ss(-22, 12, z)*ss(104, 88, z*0)
def lid_weight(F, p):
    X = np.abs(p[:, 0])-F.E[0]; Y = p[:, 1]-F.E[1]; Z = p[:, 2]-F.E[2]; u, d = F.lidline(X, 1), F.lidline(X, 0); R = 14.2; an = np.arcsin(np.clip(u/R, -.95, .95))-np.arcsin(np.clip((d+.2)/R, -.95, .95)); an = np.maximum(an, 0)/LIDMAX; ok = (np.abs(X) < 17) & (Z > 0) & (np.abs(Y) < 19); mid = (u+d)/2
    up = an*ss(u+9.5, u+.2, Y); lo = -.16*an*ss(d-6, d, Y); return np.where(ok, np.where(Y > mid, up, lo), 0)

def body_weights(v, J, part):
    seg = {'pelvis': (J['pelvis']-V(0, .1, 0), J['spine'], .13), 'spine': (J['spine'], J['chest'], .12), 'chest': (J['chest'], J['neck']-V(0, .02, 0), .13), 'neck': (J['neck']+V(0, .03, 0), J['head'], .05)}
    for n in 'LR': seg['arm'+n] = (J['arm'+n], J['fore'+n], .045); seg['fore'+n] = (J['fore'+n], J['hand'+n], .04); seg['hand'+n] = (J['hand'+n], J['fingA'+n], .03)
    W = np.zeros((len(v), len(BONES)))
    if part in ('root', 'legs'): W[:, 0] = 1
    elif part in ('handL', 'handR'):
        n = part[-1]; s = 1 if n == 'L' else -1; z = np.clip((v[:, 2]-(J['fingA'+n][2]-.012))/.022, 0, 1); lane = np.floor(np.clip((-(v[:, 0]-J['fingA'+n][0]-s*-.006)*s/.0185)+2, 0, 3.99)).astype(int)
        thumb = (v[:, 0]-J['hand'+n][0])*s < -.042; z = np.where(thumb & (v[:, 2] < J['fingA'+n][2]+.004), 0, z); f = np.clip((J['hand'+n][2]+.012-v[:, 2])/.03, 0, 1); W[:, B['fingA'+n]] = z*(lane % 2 == 0); W[:, B['fingB'+n]] = z*(lane % 2 == 1); W[:, B['fore'+n]] = (1-z)*f; W[:, B['hand'+n]] = (1-z)*(1-f)
    else:
        for n, (a, b, r) in seg.items(): d = np.maximum(cone(a, b, r)(v), -.012)+.012; W[:, B[n]] = 1/(d+.006)**3.2
        hip = np.clip((.66-v[:, 1])/.08, 0, 1)[:, None]; body = np.abs(v[:, 0]) < .19; R = np.zeros_like(W); R[:, 0] = 1; W = W/W.sum(1, keepdims=True); W = np.where(body[:, None], W*(1-hip)+R*hip, W)
    return W

oct_ = lambda n: (lambda q: np.where((q[:, 2:] < 0), (1-np.abs(q[:, 1::-1]))*np.where(q[:, :2] >= 0, 1, -1), q[:, :2]))(n/np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9))
def mesh_normals(v, t):
    f = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); n = np.zeros_like(v)
    for i in range(3): np.add.at(n, t[:, i], f)
    return n/np.maximum(length(n)[:, None], 1e-12)

class Figure:
    def __init__(F, id, J): F.id, F.J, F.parts = id, J, []
    def add(F, v, t, n, mat, W, uv=None, jaw=0, lid=0, tone=.5, up=None, casts=1., soft=False, open_=None):
        """v in metres. W: bone weights. up: only for hair strips, the smooth normal. casts: how much light the part blocks."""
        k = len(v); b = lambda a: np.broadcast_to(np.asarray(a, float), (k,)).copy(); F.parts.append(dict(v=np.asarray(v, float), t=np.asarray(t, int), n=np.asarray(n, float), mat=mat, W=W, uv=np.zeros((k, 2)) if uv is None else uv, jaw=b(jaw), lid=b(lid), tone=b(tone), up=up, casts=casts, soft=soft, open=open_))
    def strips(F, S, place, W, mat=HAIR, casts=.5, jaw=None, lid=None, flat=False):
        """Hair strips from hair.py. place: head millimetres to metres. W, jaw, lid: functions of the head position."""
        P, w = S['p'], S['w']; n, K, _ = P.shape; T = np.gradient(P, axis=1); T /= np.maximum(length(T)[..., None], 1e-9); s = np.cross(T, S['up']); s /= np.maximum(length(s)[..., None], 1e-9); nn = np.cross(s, T); q = np.stack([P-s*w[..., None], P+s*w[..., None]], 2).reshape(-1, 3); t = np.linspace(0, 1, K); e = np.floor(S['seed']*250)/256
        uv = np.stack([np.stack([e, e+np.clip(w.max(1)/3., .24, 1)/300], 1)[:, None].repeat(K, 1), np.broadcast_to(t[None, :, None], (n, K, 2))], -1).reshape(-1, 2); i = (np.arange(n)[:, None]*K+np.arange(K-1)).reshape(-1)*2; tr = np.concatenate([np.stack([i, i+1, i+3], 1), np.stack([i, i+3, i+2], 1)]); ctr = V(0, 5, -12); vol = q-ctr; vol = vol/length(vol)[:, None]*.75+np.repeat(nn.reshape(-1, 3), 2, 0)*(1 if not flat else 0)*.55+np.repeat(S['up'].reshape(-1, 3), 2, 0)*.25
        F.add(place(q), tr, np.repeat(T.reshape(-1, 3), 2, 0), mat, W(np.repeat(P.reshape(-1, 3), 2, 0)), uv, 0 if jaw is None else jaw(np.repeat(P[:, :1], K, 1).reshape(-1, 3).repeat(2, 0)), 0 if lid is None else lid(np.repeat(P[:, :1], K, 1).reshape(-1, 3).repeat(2, 0)), np.repeat(np.clip(S['shade']*.5, 0, 1), K*2), vol/length(vol)[:, None], casts, True)
    def bake(F, rays=40, reach=.22):
        from mathutils.bvhtree import BVHTree
        T = []
        for soft in (False, True):
            ps = [p for p in F.parts if p['casts'] > 0 and p['soft'] == soft]; off = np.cumsum([0]+[len(p['v']) for p in ps]); T.append(BVHTree.FromPolygons(np.concatenate([p['v'] for p in ps]).tolist(), np.concatenate([p['t']+o for p, o in zip(ps, off)]).tolist(), all_triangles=True) if ps else None)
        i = np.arange(rays*2)+.5; ph = np.arccos(1-2*i/(rays*2)); th = i*2.399963; D = np.stack([np.sin(ph)*np.cos(th), np.cos(ph), np.sin(ph)*np.sin(th)], 1); hard, soft = T
        for p in F.parts:
            n = p['up'] if p['up'] is not None else p['n']; n = n/np.maximum(length(n)[:, None], 1e-9); bent = np.zeros_like(n); ao = np.zeros(len(n)); v = p['v']; step = 2 if p['soft'] else 1; sub = D[::3] if p['soft'] else D
            C = sub@n.T
            for j in range(0, len(v), step):
                o = (v[j]+v[j+1])/2 if step == 2 else v[j]; o = o+n[j]*(.0012 if not p['soft'] else .003); acc = np.zeros(3); s = tot = 0.
                for d, c in zip(sub, C[:, j]):
                    if c <= .05: continue
                    tot += c; h = hard.ray_cast(o, d, reach); vis = 1. if h[0] is None else min(.75, (h[3]/reach)**.7*.8)
                    if soft and vis > .3: h = soft.ray_cast(o, d, .12); vis *= 1 if h[0] is None else (.42+.4*h[3]/.12)
                    acc += d*(c*vis); s += c*vis
                a = s/max(tot, 1e-6); l = np.linalg.norm(acc); b = acc/l if l > 1e-6 else n[j]
                for q in range(step): ao[j+q] = a; bent[j+q] = b if step == 1 else n[j+q]*.6+b*.4
            p['ao'], p['bent'] = ao, bent/np.maximum(length(bent)[:, None], 1e-9)
            if p['open'] is not None: p['ao'] = p['ao']*p['open']
            if 'floor' in p: p['ao'] = np.maximum(p['ao'], p['floor'])
    def save(F, path, images):
        ps = sorted(F.parts, key=lambda p: p['mat'] in (HAIR,)); v = np.concatenate([p['v'] for p in ps]); lo, hi = v.min(0)-1e-4, v.max(0)+1e-4; a = np.zeros(len(v), dtype=[('p', 'u2', 3), ('j', 'u1'), ('l', 'i1'), ('n', 'i2', 2), ('b', 'i1', 3), ('o', 'u1'), ('uv', 'u2', 2), ('B', 'u1', 3), ('m', 'u1'), ('W', 'u1', 3), ('c', 'u1')]); cat = lambda k: np.concatenate([p[k] for p in ps])
        a['p'] = np.round((v-lo)/(hi-lo)*65535); a['j'] = np.round(np.clip(cat('jaw'), 0, 1)*255); a['l'] = np.round(np.clip(cat('lid'), -1, 1)*127); n = cat('n'); a['n'] = np.round(oct_(n/np.maximum(length(n)[:, None], 1e-9))*32767); a['b'] = np.round(cat('bent')*127); a['o'] = np.round(np.clip(cat('ao'), .02, 1)*255); a['uv'] = np.round(np.clip(cat('uv'), 0, 1)*65535)
        W = cat('W'); top = np.argsort(-W, 1)[:, :3]; w = np.take_along_axis(W, top, 1); w = w/w.sum(1, keepdims=True); q = np.round(w*255).astype(int); q[:, 0] += 255-q.sum(1); a['B'], a['W'] = top, q; a['m'] = np.concatenate([np.full(len(p['v']), p['mat']) for p in ps]); a['c'] = np.round(np.clip(cat('tone'), 0, 1)*255)
        off = np.cumsum([0]+[len(p['v']) for p in ps]); I = [p['t']+o for p, o in zip(ps, off)]; split = sum(len(i)*3 for i, p in zip(I, ps) if p['mat'] != HAIR); I = np.concatenate(I).astype(np.uint16 if len(v) < 65536 else np.uint32); ni = I.size; I = np.append(I, I[:0] if I.size % 2 == 0 else I[-1:])
        with open(path, 'wb') as f:
            f.write(struct.pack('<4I', len(v), I.nbytes//4, 28, 0)); f.write(a.tobytes()); f.write(I.tobytes())
            for im in images: f.write(struct.pack('<I', len(im))); f.write(im+b'\0'*(-len(im) % 4))
        return dict(lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), split=int(split), verts=len(v), tris=ni//3, wide=int(I.itemsize == 4))
def webp(a, q): from PIL import Image; b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
