"""Generates tiling surface detail (albedo factor, height, roughness offset) for the studio materials.
Writes surfaces.webp: 3 columns (albedo, height, roughness) by 9 rows of 1024 px greyscale tiles. Row index = texture id."""
import numpy as np, os, sys
from PIL import Image
N = 1024; rng = np.random.default_rng(11); U, W = np.meshgrid((np.arange(N)+.5)/N, (np.arange(N)+.5)/N)
def noise(fx, fy, seed):
    g = np.random.default_rng(seed).random((fy, fx)); x, y = U*fx, W*fy; i, j = x.astype(int), y.astype(int); a, b = x-i, y-j; a, b = a*a*a*(a*(a*6-15)+10), b*b*b*(b*(b*6-15)+10); i1, j1 = (i+1) % fx, (j+1) % fy; i, j = i % fx, j % fy
    return (g[j, i]*(1-a)+g[j, i1]*a)*(1-b)+(g[j1, i]*(1-a)+g[j1, i1]*a)*b
def fbm(fx, fy, seed, o=5, gain=.5):
    t = 0; k = 1; s = 0
    for q in range(o): t = t+noise(fx*2**q, fy*2**q, seed+q*17)*k; s += k; k *= gain
    return t/s
def wood(rows, joints, seed, ringf=26, contrast=.34):
    row = (W*rows).astype(int); fy = W*rows-row; r = np.random.default_rng(seed); off = r.random(rows)[row]; tone = r.normal(1, .10, (rows, max(joints, 1)))
    u = (U+off) % 1; seg = (u*joints).astype(int) if joints else np.zeros_like(row); fu = u*joints-seg if joints else u; t = tone[row, seg % max(joints, 1)]
    warp = fbm(3, rows*2, seed+1, 4); rings = .5+.5*np.sin((fy*1.6+warp*3.2+r.random(rows)[row]*9)*ringf*.32); fibre = fbm(10, 300, seed+2, 3); pores = (fbm(24, 420, seed+3, 2) > .66)
    a = t*(1-contrast*.55*rings*fbm(4, rows*3, seed+4, 3))*(.90+.20*fibre)*(1-.16*pores); h = .6+.10*fibre-.12*pores
    gap = np.minimum(fy, 1-fy)/rows; e = np.clip(gap/.0011, 0, 1) if rows > 2 else np.ones_like(gap)
    if joints: e = np.minimum(e, np.clip(np.minimum(fu, 1-fu)/joints/.0009, 0, 1))
    return a*(.38+.62*e), h*e, .5+.14*(fibre-.5)+.1*pores+.12*(fbm(4, 4, seed+8)-.5)+.25*(1-e)
def blank(): o = np.ones((N, N)); return o*.8/.8, o*.5, o*.5
def plaster(): f = fbm(40, 40, 60, 4); g = fbm(5, 5, 61, 4); return .97+.06*(g-.5), .5+.35*(f-.5), .5+.1*(g-.5)
def concrete(): g = fbm(4, 4, 70, 6); p = fbm(90, 90, 71, 2); pit = np.clip((p-.70)*12, 0, 1); return .82+.36*g-.25*pit, .55+.2*(fbm(60, 60, 72, 3)-.5)-.4*pit, .5+.3*(g-.5)
def rug(): x, y = U*96, W*96; loop = np.abs(np.sin(np.pi*x))*np.abs(np.sin(np.pi*(y+.5*(x.astype(int) % 2)))); n = fbm(48, 48, 80, 3); m = fbm(6, 6, 81, 3); return (.62+.42*loop)*(.82+.36*n)*(.9+.2*m), loop*.7+.3*n, np.ones((N, N))*.6
def fabric(): x, y = U*64, W*64; k = (x.astype(int)+y.astype(int)) % 2; a = np.abs(np.sin(np.pi*x)); b = np.abs(np.sin(np.pi*y)); t = np.where(k, a*(.55+.45*b), b*(.55+.45*a)); n = fbm(64, 64, 90, 2); return (.66+.40*t)*(.86+.28*n), t*.7+.3*n, np.ones((N, N))*.55
def leather():
    c = np.random.default_rng(5).random((900, 2)); d1 = np.full((N, N), 9.); d2 = d1.copy()
    for px, py in c: dx = np.abs(U-px); dy = np.abs(W-py); d = np.hypot(np.minimum(dx, 1-dx), np.minimum(dy, 1-dy)); d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    e = np.clip((d2-d1)*60, 0, 1); m = fbm(4, 4, 101, 5); return (.80+.20*e)*(.75+.5*m), e*.6+.2*m, .5+.25*(m-.5)-.08*e
def marble():
    w = fbm(3, 3, 110, 6); v = np.abs(np.sin((U*2+W*1+w*2.6)*np.pi)); v2 = np.abs(np.sin((U*1-W*3+fbm(4, 4, 114, 6)*3.4)*np.pi)); a = np.clip(v*7, 0, 1)**.6; b = np.clip(v2*14, 0, 1)**.7; f = fbm(3, 3, 117, 5); return .60+.26*a+.10*b+.10*f, np.ones((N, N))*.5, .5+.08*(f-.5)
rows = [blank(), wood(16, 1, 3), wood(2, 0, 21, 34, .5), plaster(), concrete(), rug(), fabric(), leather(), marble()]
im = np.concatenate([np.concatenate([np.clip(r[0]*.7, 0, 1), np.clip(r[1], 0, 1), np.clip(r[2], 0, 1)], 1) for r in rows], 0)
p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'app', 'assets', 'surfaces.webp'); Image.fromarray((im*255).astype(np.uint8)).save(p, quality=82, method=5); print('surfaces', im.shape, os.path.getsize(p))
if len(sys.argv) > 1: Image.fromarray((im*255).astype(np.uint8)[::3, ::3]).save(sys.argv[1])
