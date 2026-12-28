"""Gives a finished figure the joints it needs to move well: every finger, legs, a chair that tilts, and a cup of its own.

Works on the packed file (see rig.py), so nothing has to be sculpted again. people_build.py runs it as its last step; by hand: python bones.py <folder> [id ...]
"""
import numpy as np, json, struct, sys
V = lambda *a: np.array(a, float)
OLD = 18; FING = ('ind', 'mid', 'rin', 'pin')                 # the first 18 bones stay as rig.py numbers them
EXTRA = [(f'{f}{k}{n}', f'{f}1{n}' if k == 2 else f'hand{n}') for n in 'LR' for f in FING for k in (1, 2)]+[(f'thu{n}', f'hand{n}') for n in 'LR']+[(f'{b}{n}', p+(n if p != 'root' else '')) for n in 'LR' for b, p in (('thigh', 'root'), ('shin', 'thigh'), ('foot', 'shin'))]+[('chair', 'root'), ('base', None), ('mug', None)]
VT = np.dtype([('p', 'u2', 3), ('j', 'u1'), ('l', 'i1'), ('n', 'i2', 2), ('b', 'i1', 3), ('o', 'u1'), ('uv', 'u2', 2), ('B', 'u1', 3), ('m', 'u1'), ('W', 'u1', 3), ('c', 'u1')])
PANTS, SHOE, CHAIR, FRAME, HAND, MUG = 4, 5, 7, 8, 10, 16
LEN, RAD = (.041, .047, .043, .034), (.0088, .0092, .0088, .0077)
CUP = V(.20, .75, .40)                                        # where the cup is stored in the file, its foot
CUPS = dict(chief=(.62, .50, .30), iris=(.60, .585, .55), dex=(.70, .20, .04), noor=(.10, .10, .11), sol=(.20, .24, .13), juniper=(.10, .34, .36), pax=(.66, .64, .58))
ss = lambda a, b, x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a), 0, 1))
length = lambda a: np.sqrt((a*a).sum(-1))

def fingers(J, n):
    """Knuckle, middle joint and tip of index to little finger; the index lies next to the thumb."""
    s = 1 if n == 'L' else -1; kn = J['hand'+n]+V(-s*.014, .008, .080); out = []
    for i in range(4):
        o = (i-1.5)*.0192; L = LEN[i]; a = kn+V(s*o, -.002*abs(i-1.4), -.0045*abs(i-1.2)); m = a+V(s*o*.10, .006, L*.66); e = m+V(0, -.015, L*.46); out.append((a, m, e, e+V(0, -.017, L*.20)))
    w = J['hand'+n]; th = w+V(-s*.028, -.004, .022); return out, (th, th+V(-s*.020, -.002, .030), th+V(-s*.024, -.016, .074))
def swap_lengths(p, J, n):
    """Figures sculpted before the fingers were put in the right order: the shortest one sat beside the thumb."""
    s = 1 if n == 'L' else -1; kn = J['hand'+n]+V(-s*.014, .008, .080); u = (p[:, 0]-kn[0])*s/.0192+1.5     # 3 at the outer edge of the hand, 0 beside the thumb
    lane = np.clip(np.round(3-u), 0, 3).astype(int); old_z = kn[2]-.0045*np.abs(lane-1.2); new = 3-lane; dz = .0045*(np.interp(3-u, range(4), np.abs(np.arange(4)-1.2))-np.interp(u, range(4), np.abs(np.arange(4)-1.2)))
    thumb = ((p[:, 0]-J['hand'+n][0])*s < -.0445) & (p[:, 2] < J['hand'+n][2]+.112); q = p.copy(); L = np.array(LEN); R = np.array(RAD); f = L[new]/L[lane]; t = ss(-.012, .004, p[:, 2]-old_z)
    cx = kn[0]+s*(1.5-lane)*.0192; rr = 1+(R[new]/R[lane]-1)*ss(.004, .016, p[:, 2]-old_z); q[:, 2] += t*dz+np.maximum(p[:, 2]-old_z-.002, 0)*(f-1); q[:, 0] = cx+(p[:, 0]-cx)*np.where(p[:, 2] > old_z+.004, rr, 1); return np.where(thumb[:, None], p, q)
def seg_dist(p, a, b): t = np.clip(((p-a)@(b-a))/((b-a)@(b-a)), 0, 1); return length(p-a-t[:, None]*(b-a)), t

def cup():
    """Lathe, handle and what is left of the coffee. Position from the foot, normal, tone, openness, triangles."""
    n = 20; pr = [(.0, .0), (.034, .0), (.0385, .004), (.040, .012), (.041, .088), (.0400, .0905), (.0375, .0905), (.0365, .088), (.0355, .070), (.0, .070)]; R = np.array(pr); a = np.arange(n+1)*2*np.pi/n; P, N, T, O, tri = [], [], [], [], []
    for i in range(len(R)-1):
        d = R[i+1]-R[i]; nn = np.array([d[1], -d[0]])/np.hypot(*d); k = sum(map(len, P)); coffee = i == len(R)-2
        for r in (R[i], R[i+1]): P.append(np.stack([np.sin(a)*r[0], np.full(n+1, r[1]), np.cos(a)*r[0]], 1)); N.append(np.stack([np.sin(a)*nn[0], np.full(n+1, nn[1]), np.cos(a)*nn[0]], 1)); T.append(np.full(n+1, .03 if coffee else .5)); O.append(np.full(n+1, .55 if coffee else .45 if i == 7 else .35 if i == 0 else .92))
        I = k+np.arange(n); tri += [np.stack([I, I+1, I+n+2], 1), np.stack([I, I+n+2, I+n+1], 1)]
    h = np.linspace(-.15, np.pi+.15, 9); m = 7; c = np.stack([.0395+.026*np.sin(h), .047+.028*np.cos(h), 0*h], 1); d = np.gradient(c, axis=0); d /= length(d)[:, None]; k = sum(map(len, P)); b = np.arange(m)*2*np.pi/m
    for q, t in zip(c, d): u = np.cross(t, V(0, 0, 1)); r = u[None]*np.cos(b)[:, None]+V(0, 0, 1)[None]*np.sin(b)[:, None]; P.append(q+r*.0052); N.append(r); T.append(np.full(m, .5)); O.append(np.full(m, .85))
    I = k+(np.arange(8)[:, None]*m+np.arange(m)).ravel(); K = k+(np.arange(8)[:, None]*m+(np.arange(m)+1) % m).ravel(); tri += [np.stack([I, K, K+m], 1), np.stack([I, K+m, I+m], 1)]; P, N, tri = np.concatenate(P), np.concatenate(N), np.concatenate(tri)
    f = np.cross(P[tri[:, 1]]-P[tri[:, 0]], P[tri[:, 2]]-P[tri[:, 0]]); fl = (f*N[tri].sum(1)).sum(1) < 0; tri[fl] = tri[fl][:, ::-1]; ok = length(f) > 1e-10; return P, N, np.concatenate(T), np.concatenate(O), tri[ok]
oct_ = lambda n: (lambda q: np.where((q[:, 2:] < 0), (1-np.abs(q[:, 1::-1]))*np.where(q[:, :2] >= 0, 1, -1), q[:, :2]))(n/np.maximum(np.abs(n).sum(1, keepdims=True), 1e-9))

def upgrade(path, id, m, bones, parent, wrong_hands=False):
    """Rewrites one packed figure. m: its entry in people.json, still with the old joints. Returns the new entry, bone names and parents."""
    raw = open(path, 'rb').read(); nv, words, stride, _ = struct.unpack('<4I', raw[:16]); a = np.frombuffer(raw, VT, nv, 16).copy(); it = '<u4' if m['wide'] else '<u2'; I = np.frombuffer(raw, it, m['tris']*3, 16+nv*28); rest = raw[16+nv*28+words*4:]
    lo, hi = np.array(m['lo']), np.array(m['hi']); p = lo+a['p']/65535.*(hi-lo); J = {n: np.array(j) for n, j in zip(bones, m['joints'])}; assert len(bones) == OLD, 'already upgraded'
    names = bones+[n for n, _ in EXTRA]; B = {n: i for i, n in enumerate(names)}; par = parent+[-1 if q is None else B[q] for _, q in EXTRA]
    def put(sel, cols):                                       # cols: up to three (bone, weight) for the chosen vertices
        w = np.zeros((sel.sum(), 3)); b = np.zeros((sel.sum(), 3), int)
        for k, (bn, ww) in enumerate(cols): w[:, k] = ww; b[:, k] = bn
        w = np.maximum(w, 0); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); q = np.round(w*255).astype(int); top = q.argmax(1); q[np.arange(len(q)), top] += 255-q.sum(1); a['B'][sel], a['W'][sel] = b, q
    for n in 'LR':
        s = 1 if n == 'L' else -1; sel = (a['m'] == HAND) & (p[:, 0]*s > 0)
        if wrong_hands: p[sel] = swap_lengths(p[sel], J, n)
        q = p[sel]; F, (t0, t1, t3) = fingers(J, n); D = []; w = J['hand'+n]
        for f in F: d = [seg_dist(q, f[i], f[i+1])[0] for i in range(3)]; D.append(np.min(d, 0))
        i = np.argmin(D, 0); K = np.array([f[0] for f in F])[i]; M = np.array([f[1] for f in F])[i]; w1 = ss(-.011, .007, q[:, 2]-K[:, 2]); w2 = ss(-.007, .007, q[:, 2]-M[:, 2]); fi = np.clip((w[2]+.012-q[:, 2])/.03, 0, 1)
        dt = np.minimum(seg_dist(q, t0, t1)[0], seg_dist(q, t1, t3)[0]); th = ((q[:, 0]-w[0])*s < -.036) & (q[:, 2] < w[2]+.115) & (dt < np.min(D, 0)); wt = ss(-.002, .020, q[:, 2]-t0[2])*ss(-.034, -.042, (q[:, 0]-w[0])*s); b1 = np.array([B[f+'1'+n] for f in FING])[i]; b2 = np.array([B[f+'2'+n] for f in FING])[i]; hb = np.full(len(q), B['hand'+n]); fb = np.full(len(q), B['fore'+n]); wrist = (w1 <= 0) | th
        put(sel, [(hb, np.where(th, 1-wt, np.where(wrist, 1-fi, 1-w1))), (np.where(th, B['thu'+n], np.where(wrist, fb, b1)), np.where(th, wt, np.where(wrist, fi, w1*(1-w2)))), (np.where(wrist, 0, b2), np.where(wrist, 0, w1*w2))])
        for f, pts in zip(FING, F): J[f+'1'+n], J[f+'2'+n] = pts[0], pts[1]
        J['thu'+n] = t0; sel = ((a['m'] == PANTS) | (a['m'] == SHOE)) & (p[:, 0]*s >= 0); q = p[sel]; hip, knee, ank = V(s*.085, .545, 0), V(s*.114, .535, .435), V(s*.110, .100, .400); J['thigh'+n], J['shin'+n], J['foot'+n] = hip, knee, ank
        ws = ss(-.055, .055, (knee[1]-q[:, 1])-(knee[2]-q[:, 2])); wh = ss(-.02, .12, q[:, 2]-hip[2])*np.maximum(ss(.0, .05, np.abs(q[:, 0])), ss(.14, .20, q[:, 2])); wf = np.where(a['m'][sel] == SHOE, 1, ss(.150, .100, q[:, 1])*0); o = np.ones(len(q), int)
        put(sel, [(np.where(ws > .5, B['foot'+n], B['root'])*o, np.where(ws > .5, wf, (1-wh)*(1-ws))), (o*B['thigh'+n], (1-ws)*np.where(ws > .5, 1, wh)*(1-wf)), (o*B['shin'+n], ws*(1-wf))])
    for mat in (CHAIR, FRAME): sel = a['m'] == mat; low = p[sel][:, 1] < .33; put(sel, [(np.where(low, B['base'], B['chair']), 1.)])
    J['chair'] = V(0, .43, -.05); J['base'] = V(0, 0, 0); J['mug'] = CUP
    P, N, T, O, tri = cup(); c = np.zeros(len(P), VT); P = P+CUP; c['n'] = np.round(oct_(N)*32767); c['b'] = np.round(N*127); c['o'] = np.round(O*255); c['B'][:, 0] = B['mug']; c['W'][:, 0] = 255; c['m'] = MUG; c['c'] = np.round(T*255); c['uv'][:, 0] = np.round((np.arctan2(N[:, 0], N[:, 2])/6.2832+.5)*6000)
    enc = lambda x: np.round((x-lo)/(hi-lo)*65535).clip(0, 65535); a['p'] = enc(p); c['p'] = enc(P); a = np.concatenate([a, c]); I = np.concatenate([I[:m['split']], (tri.ravel()+nv).astype(it), I[m['split']:]]).astype('<u2' if len(a) < 65536 else '<u4'); ni = len(I); Ip = np.append(I, I[-1:]) if I.nbytes % 4 else I
    with open(path, 'wb') as f: f.write(struct.pack('<4I', len(a), Ip.nbytes//4, 28, 0)); f.write(a.tobytes()); f.write(Ip.tobytes()); f.write(rest)
    pal = m['palette'][:16]+[[*CUPS.get(id, (.6, .58, .55)), 0]]; r5 = lambda x: [round(float(v), 5) for v in x]
    return dict(m, joints=[r5(J[n]) for n in names], palette=pal, split=int(m['split']+tri.size), verts=len(a), tris=ni//3, wide=int(I.itemsize == 4)), names, par

if __name__ == '__main__':
    d = sys.argv[1]; pj = f'{d}/people.json'; meta = json.load(open(pj)); ids = [i for i in sys.argv[2:] if not i.startswith('--')] or list(meta['people']); names = par = None
    for i in ids: meta['people'][i], names, par = upgrade(f'{d}/{i}.bin', i, meta['people'][i], meta['bones'][:OLD], meta['parent'][:OLD], '--old-hands' in sys.argv); print(i, meta['people'][i]['verts'], meta['people'][i]['tris'])
    meta.update(bones=names, parent=par, version=3); open(pj, 'w').write(json.dumps(meta, separators=(',', ':')))
