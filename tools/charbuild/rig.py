"""Skeleton for fighting animation and skin weights.

Bones: root, pelvis, three spine, two neck, head; jaw, eyes, lids, brows, cheeks, mouth corners and lips for the face; per side
clavicle, upper arm (+ twist), forearm (+ twist), hand, thumb and four fingers of three bones each; thigh, calf, foot, toe.
Every bone has a bind frame: local x points to its child, local z is the axis it bends about (elbows, knees, fingers flex
about +z; the spine bends forward about +z). A pose is a rotation per bone in that frame.
"""
import numpy as np
from sdf import V, nrm, length, ss, gs

FINGERS = ('thumb', 'index', 'middle', 'ring', 'pinky')

def _frame(x, zhint):
    x = nrm(x); z = zhint-x*(zhint@x)
    if np.linalg.norm(z) < 1e-6: z = np.cross(x, V(0, 1, 0)) if abs(x[1]) < .9 else np.cross(x, V(1, 0, 0))
    z = nrm(z); y = np.cross(z, x); return np.stack([x, y, z], 1)

def mirror_frame(R):
    """Frame for the right side: mirror in x, then flip local z so the frame stays right-handed and bends the same way."""
    M = np.diag([-1., 1, 1]); Q = M@R; Q[:, 2] *= -1; return Q

class Skeleton:
    def __init__(s): s.names, s.parent, s.pos, s.rot = [], [], [], []; s.idx = {}
    def add(s, name, parent, pos, rot=None):
        s.idx[name] = len(s.names); s.names.append(name); s.parent.append(-1 if parent is None else s.idx[parent]); s.pos.append(np.asarray(pos, float)); s.rot.append(np.eye(3) if rot is None else rot); return s.idx[name]
    def __getitem__(s, n): return s.idx[n]
    def P(s, n): return s.pos[s.idx[n]]

def build_skeleton(B):
    J = B['J']; F = B['face']; hd = B['head']; hf, hj, nails, Rh = B['hand']; wr = J['wrist']
    hw = lambda q: hd.o+np.asarray(q, float)*hd.s/1000.                # head mm -> body metres
    S = Skeleton(); up = V(0, 1, 0); lat = V(1, 0, 0)
    S.add('root', None, V(0, 0, 0)); S.add('pelvis', 'root', J['pelvis'], _frame(J['spine1']-J['pelvis'], lat))
    S.add('spine1', 'pelvis', J['spine1'], _frame(J['spine2']-J['spine1'], lat)); S.add('spine2', 'spine1', J['spine2'], _frame(J['spine3']-J['spine2'], lat))
    S.add('spine3', 'spine2', J['spine3'], _frame(J['neck']-J['spine3'], lat)); S.add('neck', 'spine3', J['neck'], _frame(J['neck2']-J['neck'], lat))
    S.add('neck2', 'neck', J['neck2'], _frame(J['head']-J['neck2'], lat)); S.add('head', 'neck2', J['head'], _frame(up, lat))
    # face
    E = F.E; hinge = V(0, -16, -6)
    S.add('jaw', 'head', hw(hinge), _frame(hw(V(0, -95, 70))-hw(hinge), lat))
    for n, sx in (('L', 1), ('R', -1)):
        e = hw(E*V(sx, 1, 1)); Rf = _frame(V(0, 0, 1), lat); S.add('eye_'+n, 'head', e, Rf)
        S.add('lidU_'+n, 'head', e, Rf); S.add('lidL_'+n, 'head', e, Rf)
    for n, sx in (('L', 1), ('R', -1)):
        S.add('browIn_'+n, 'head', hw(V(sx*16, 18, 84)), _frame(V(0, 0, 1), lat)); S.add('browOut_'+n, 'head', hw(V(sx*44, 20, 70)), _frame(V(0, 0, 1), lat))
        S.add('cheek_'+n, 'head', hw(V(sx*40, -30, 68)), _frame(V(0, 0, 1), lat)); S.add('corner_'+n, 'head', hw(V(sx*(F.c['mouthw']+1), F.mouthline(F.c['mouthw']), 72)), _frame(V(0, 0, 1), lat))
    S.add('lipU', 'head', hw(V(0, F.lipup(0.)-2, 86)), _frame(V(0, 0, 1), lat)); S.add('lipL', 'jaw', hw(V(0, F.lipdn(0.)+2, 84)), _frame(V(0, 0, 1), lat))
    # arms (left built, right mirrored)
    du, df = J['_du'], J['_df']; elbow_axis = nrm(np.cross(du, df)) if np.linalg.norm(np.cross(du, df)) > 1e-3 else nrm(np.cross(du, V(0, 0, 1)))   # +rotation about local z flexes
    hx, hy, hz = Rh[:, 0], Rh[:, 1], Rh[:, 2]
    for n, sx in (('L', 1), ('R', -1)):
        M = np.diag([sx, 1., 1.]); fr = (lambda R: R) if sx > 0 else mirror_frame; W = lambda p: M@p
        sh, el, w = W(J['shoulder']), W(J['elbow']), W(wr)
        S.add('clavicle_'+n, 'spine3', W(J['clav']), fr(_frame(J['shoulder']-J['clav'], V(0, 0, 1))))
        Ra = fr(_frame(du, elbow_axis)); S.add('upperarm_'+n, 'clavicle_'+n, sh, Ra); S.add('upperarmTw_'+n, 'upperarm_'+n, (sh+el)/2, Ra)
        Rfo = fr(_frame(df, elbow_axis)); S.add('forearm_'+n, 'upperarm_'+n, el, Rfo); S.add('forearmTw_'+n, 'forearm_'+n, (el+w)/2, Rfo)
        S.add('hand_'+n, 'forearm_'+n, w, fr(_frame(hx, -hz)))
        for f in FINGERS:
            parent = 'hand_'+n
            for i in range(3):
                dL = Rh@(hj[f][i+1]-hj[f][i]); zL = -hz if f != 'thumb' else -nrm(np.cross(Rh@(hj['thumb'][1]-hj['thumb'][0]), hy))
                RL = _frame(dL, zL); S.add(f'{f}{i+1}_'+n, parent, W(wr+Rh@hj[f][i]), RL if sx > 0 else mirror_frame(RL)); parent = f'{f}{i+1}_'+n
        knee_axis = V(1, 0, 0)
        hp, kn, an, ba = W(J['hip']), W(J['knee']), W(J['ankle']), W(J['ball'])
        S.add('thigh_'+n, 'pelvis', hp, fr(_frame(J['knee']-J['hip'], knee_axis))); S.add('calf_'+n, 'thigh_'+n, kn, fr(_frame(J['ankle']-J['knee'], knee_axis)))
        S.add('foot_'+n, 'calf_'+n, an, fr(_frame(J['ball']-J['ankle'], knee_axis))); S.add('toe_'+n, 'foot_'+n, ba, fr(_frame(J['toe']-J['ball'], knee_axis)))
    S.tips = {('L' if sx > 0 else 'R')+f: np.diag([sx, 1., 1.])@(wr+Rh@hj[f][3]) for sx in (1, -1) for f in FINGERS}
    return S

# ------------------------------------------------------------------ weights
def _seg(p, a, b):
    d = b-a; t = np.clip(((p-a)@d)/max(d@d, 1e-12), 0, 1); return length(p-a-t[:, None]*d), t
def _chain_t(p, pts):
    """Position along a chain of joints: integer part = segment index, fraction = how far along it."""
    best = np.full(len(p), np.inf); out = np.zeros(len(p))
    for i in range(len(pts)-1):
        d, t = _seg(p, pts[i], pts[i+1]); m = d < best; best[m] = d[m]; out[m] = i+t[m]
    return out, best

def weights(S, B, v, region=None):
    """Bone weights for skin vertices v (n, 3) in the bind pose. Returns (n, nbones) dense, rows sum to 1."""
    J = B['J']; n = len(v); W = np.zeros((n, len(S.names))); x, y, z = v[:, 0], v[:, 1], v[:, 2]; sx = np.where(x >= 0, 1., -1.); side = np.where(x >= 0, 'L', 'R')
    hd = B['head']; hq = hd.to_head(v); F = B['face']
    def add(b, w, m=None):
        if m is None: W[:, S[b]] += w
        else: W[m, S[b]] += w[m] if np.ndim(w) else w
    def addside(b, w, m=None):
        for nn in 'LR':
            mm = (side == nn) if m is None else (m & (side == nn)); W[mm, S[b+'_'+nn]] += (w[mm] if np.ndim(w) else w)
    # which part of the body each vertex belongs to, by the nearest bone
    P = lambda name: S.P(name); A = lambda q: np.stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]], 1); va = A(v)
    L = lambda name: S.P(name+'_L')
    armc = [L('clavicle')*V(1, 1, 1)+V(.06, 0, 0), L('upperarm'), L('forearm'), L('hand'), S.tips['Lmiddle']]
    ta, da = _chain_t(va, armc); spine = [P('pelvis')-V(0, .10, 0), P('spine1'), P('spine2'), P('spine3'), P('neck'), P('neck2'), P('head'), P('head')+V(0, .25, 0)]
    ts, ds = _chain_t(np.c_[np.zeros(n), y, z], spine)
    legc = [L('thigh'), L('calf'), L('foot'), L('toe'), L('toe')+V(0, 0, .06)]; tl, dl = _chain_t(va, legc)
    hand_c = L('hand'); fingers = {f: [L(f'{f}1'), L(f'{f}2'), L(f'{f}3'), S.tips['L'+f]] for f in FINGERS}
    # arm membership: outside the torso and close to the arm chain
    sh = L('upperarm'); arm_side = (va[:, 0] > sh[0]-.035-np.clip((sh[1]-y)*.0, 0, 1)) | (da < .055) & (ta > .6)
    is_arm = (da < ds*1.15) & (ta > .45) & ((y > P('pelvis')[1]+.05) | (da < .07)) | arm_side & (da < .09) & (ta > .5) | (da < np.minimum(ds, dl)*.8) & (ta > .8) & (da < .13)
    is_leg = (~is_arm) & (y < P('pelvis')[1]+.02) & (dl < .16)
    is_head = (~is_arm) & (y > P('neck2')[1]-.01)
    is_torso = ~(is_arm | is_leg | is_head)
    # ---- torso and neck: smooth along the spine
    k = np.clip(ts, 0, len(spine)-1.001); names = ['pelvis', 'pelvis', 'spine1', 'spine2', 'spine3', 'neck', 'neck2', 'head']
    i0 = np.floor(k).astype(int); fr = ss(.25, .75, k-i0)
    for i, nm in enumerate(names):
        w = np.where(i0 == i, 1-fr, 0)+np.where(i0+1 == i, fr, 0); add(nm, w, is_torso | is_head)
    # ---- legs: pelvis -> thigh -> calf -> foot -> toe
    kl = np.clip(tl, 0, 3.999); i0 = np.floor(kl).astype(int); f = kl-i0
    lw = {0: ('thigh', 'calf', .78, .30), 1: ('calf', 'foot', .86, .20), 2: ('foot', 'toe', .82, .28), 3: ('toe', 'toe', 0, 1)}
    for i, (a, b, c0, wd) in lw.items():
        m = is_leg & (i0 == i); bl = ss(c0-wd, c0+wd, f) if a != b else 0*f
        addside(a, 1-bl, m); addside(b, bl, m)
    top = is_leg & (i0 == 0); h = ss(-.02, -.10, y-L('thigh')[1])       # the top of the thigh shares with the pelvis
    W[top] *= h[top, None]; add('pelvis', 1-h, top)
    # ---- arms: clavicle -> upper arm -> forearm (+twist) -> hand -> fingers
    ka = np.clip(ta, 0, 2.999); i0 = np.floor(ka).astype(int); f = ka-i0; am = is_arm
    m0 = am & (i0 == 0); bl = ss(.55, 1.05, f); addside('clavicle', 1-bl, m0); addside('upperarm', bl, m0)
    m1 = am & (i0 == 1); bl = ss(.82, 1.0, f)*0+ss(.86, 1.04, f); tw = np.clip((f-.15)/.6, 0, 1)*.5
    addside('upperarm', (1-bl)*(1-tw), m1); addside('upperarmTw', (1-bl)*tw, m1); addside('forearm', bl, m1)
    m2 = am & (i0 == 2); el = ss(-.12, .10, f); tw = np.clip((f-.10)/.80, 0, 1); wrist = ss(.86, 1.02, f)
    addside('upperarm', 1-el, m2); addside('forearm', el*(1-wrist)*(1-tw), m2); addside('forearmTw', el*(1-wrist)*tw, m2); addside('hand', wrist, m2)
    # hand region: beyond the wrist
    hpos = (va-hand_c)@B['hand'][3]                                     # hand space of the left hand (mirror applies via abs x)
    inhand = am & ((i0 >= 2) & (f > .99) | (hpos[:, 0] > -.005))
    if inhand.any():
        q = va[inhand]; best = np.full(len(q), np.inf); fid = np.zeros(len(q), int); fk = np.zeros(len(q))
        for j, fn in enumerate(FINGERS):
            t, d = _chain_t(q, fingers[fn]); d = d*(1.0 if fn != 'thumb' else .92)
            a_, b_ = fingers[fn][0], fingers[fn][1]; ab = b_-a_; t0 = ((q-a_)@ab)/max(ab@ab, 1e-12); t = np.where(t < .5, np.minimum(t, t0), t)   # behind the knuckle: negative, so the palm stays on the hand
            m = d < best; best[m], fid[m], fk[m] = d[m], j, t[m]
        hp = hpos[inhand]; palm_dist = np.maximum(.0, 0)
        out = np.zeros((len(q), len(S.names))); hb = np.where(side[inhand] == 'L', S['hand_L'], S['hand_R'])
        for j, fn in enumerate(FINGERS):
            m = fid == j
            if not m.any(): continue
            kf = fk[m]; i0f = np.clip(np.floor(kf).astype(int), 0, 2); ff = kf-i0f; sd = side[inhand][m]
            base = ss(-.25, .25, kf) if fn != 'thumb' else ss(-.1, .6, kf)
            for seg in range(3):
                b = np.array([S[f'{fn}{seg+1}_'+s_] for s_ in sd]); nxt = np.array([S[f'{fn}{min(seg+2, 3)}_'+s_] for s_ in sd])
                mm = i0f == seg; bl = ss(.80, 1.08, ff) if seg < 2 else 0*ff
                w1 = np.where(mm, (1-bl), 0)*base; w2 = np.where(mm, bl, 0)*base
                rows = np.where(m)[0]; np.add.at(out, (rows, b), w1); np.add.at(out, (rows, nxt), w2)
            rows = np.where(m)[0]; np.add.at(out, (rows, hb[m]), 1-base)
        W[inhand] = out
    # ---- head and face
    hm = is_head | (is_torso & (y > P('neck')[1]))
    q = hq
    jw = jaw_weight(F, q, B.get('mouth_side')); jw = np.where(is_head, jw, 0)
    lid = lid_weight(F, q); hw = W[:, S['head']].copy()
    def face(b, w): w = np.clip(w, 0, 1)*hw; W[:, S[b]] += w; W[:, S['head']] -= w; return w
    face('jaw', jw*.999)
    for nn, s_ in (('L', 1), ('R', -1)):
        on = (q[:, 0]*s_ > 0)
        face('lidU_'+nn, np.where(on, np.maximum(lid, 0), 0)); face('lidL_'+nn, np.where(on, np.maximum(-lid, 0)*4, 0))
        bx, by, bz = q[:, 0]*s_, q[:, 1], q[:, 2]; fz = ss(40, 70, bz)
        face('browIn_'+nn, np.where(on, gs(np.hypot((bx-16)/13, (by-20)/11), 1)*fz*(1-np.abs(lid))*.9, 0))
        face('browOut_'+nn, np.where(on, gs(np.hypot((bx-42)/13, (by-21)/11), 1)*fz*(1-np.abs(lid))*.9, 0))
        face('cheek_'+nn, np.where(on, gs(np.hypot((bx-40)/16, (by+28)/14), 1)*fz*.85*(1-W[:, S['jaw']]), 0))
        face('corner_'+nn, np.where(on, gs(np.hypot((bx-F.c['mouthw'])/10, (by-F.mouthline(F.c['mouthw']))/9), 1)*fz*.9, 0))
    up = gs(np.hypot(q[:, 0]/20, (q[:, 1]-F.lipup(0.)+3)/7), 1)*ss(60, 80, q[:, 2])*(q[:, 1] > F.mouthline(q[:, 0]))
    face('lipU', up*.8)
    lo = gs(np.hypot(q[:, 0]/20, (q[:, 1]-F.lipdn(0.)-3)/7), 1)*ss(60, 80, q[:, 2])*(q[:, 1] < F.mouthline(q[:, 0])); w = np.clip(lo*.8, 0, 1)*W[:, S['jaw']]; W[:, S['lipL']] += w; W[:, S['jaw']] -= w
    W = np.maximum(W, 0); W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    return W, dict(arm=is_arm, leg=is_leg, head=is_head, torso=is_torso)

def jaw_weight(F, p, side=None):
    """From the office rig: how much of the jaw's turn each point follows (head mm)."""
    c = F.c; x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; m = F.mouthline(np.minimum(x, c['mouthw'])); u = np.clip(x/c['mouthw'], 0, 1.6); below = (y < m) if side is None else np.where(side == 0, y < m, side < 0); front = ss(48, 66, z)
    lo = 1-.62*ss(.35, 1.0, u)*gs((y-m)/15, 1); hi = .38*ss(.40, 1.0, u)*gs((y-m)/13, 1); a = np.where(below, lo, hi)
    line = -64+np.clip(75-z, 0, 80)*.42; b = ss(line+15, line-15, y); w = a*front+b*(1-front); w = np.where(z < 48, b, w); return w*ss(-128, -108, y+.10*np.clip(60-z, 0, 90))*ss(-22, 12, z)
def lid_weight(F, p):
    """From the office rig: upper lid (positive) and lower lid (negative) share of the blink rotation."""
    X = np.abs(p[:, 0])-F.E[0]; Y = p[:, 1]-F.E[1]; Z = p[:, 2]-F.E[2]; u, d = F.lidline(X, 1), F.lidline(X, 0); R = 14.2; an = np.arcsin(np.clip(u/R, -.95, .95))-np.arcsin(np.clip((d+.2)/R, -.95, .95)); an = np.maximum(an, 0)/.86; ok = (np.abs(X) < 17) & (Z > 0) & (np.abs(Y) < 19); mid = (u+d)/2
    up = an*ss(u+9.5, u+.2, Y); lo = -.16*an*ss(d-6, d, Y); return np.where(ok, np.where(Y > mid, up, lo), 0)

def smooth_weights(W, t, it=4, lam=.5, lock=None):
    from mesher import edges
    e = edges(t)
    for _ in range(it):
        s = np.zeros_like(W); c = np.zeros(len(W)); np.add.at(s, e[:, 0], W[e[:, 1]]); np.add.at(s, e[:, 1], W[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1)
        N = W+(s/np.maximum(c, 1)[:, None]-W)*lam
        if lock is not None: N[lock] = W[lock]
        W = N
    return W/np.maximum(W.sum(1, keepdims=True), 1e-9)

def top4(W):
    i = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, i, 1); w = w/np.maximum(w.sum(1, keepdims=True), 1e-9); return i, w
