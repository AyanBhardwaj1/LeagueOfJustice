"""(From the agent office skin.py.) Paints the skin of one head: colour, and a relief map for wrinkles, lip lines and folds. Millimetres, same space as head.py."""
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from fig import V, length
from head_util import ss, gs

N = 1024; ZC = -12.; Y0, Y1 = -232., 122.
def uv(p):                                                    # wrapped round the head, with more room for the face
    t = np.arctan2(p[..., 0], p[..., 2]-ZC)/np.pi; return np.stack([.5+.5*(1.42*t-.42*t**3), (p[..., 1]-Y0)/(Y1-Y0)], -1)
_rng = np.random.default_rng(4); _T = _rng.random((64, 64, 64)).astype(np.float32)
def noise(p, s, o=0): return map_coordinates(_T, ((p/s+31.7+o*7.3) % 64).reshape(-1, 3).T, order=1, mode='grid-wrap').reshape(p.shape[:-1])*2-1
def fbm(p, s, n=3): return sum(noise(p, s/2**i, i)*.5**i for i in range(n))/(2-.5**(n-1))

def raster(P, T, U, n=N):
    """Position under every texel. Triangles that straddle the seam at the back are skipped and filled from their neighbours."""
    out = np.full((n, n, 3), np.nan, np.float32); u = U*n-.5
    for a, b, c in T:
        q = u[[a, b, c]]
        if np.ptp(q[:, 0]) > n*.5: continue
        lo = np.maximum(np.floor(q.min(0)).astype(int), 0); hi = np.minimum(np.ceil(q.max(0)).astype(int), n-1); d = (q[1, 0]-q[0, 0])*(q[2, 1]-q[0, 1])-(q[2, 0]-q[0, 0])*(q[1, 1]-q[0, 1])
        if abs(d) < 1e-9 or (hi < lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]+1), np.arange(lo[1], hi[1]+1)); w1 = ((X-q[0, 0])*(q[2, 1]-q[0, 1])-(q[2, 0]-q[0, 0])*(Y-q[0, 1]))/d; w2 = ((q[1, 0]-q[0, 0])*(Y-q[0, 1])-(X-q[0, 0])*(q[1, 1]-q[0, 1]))/d; k = (w1 >= -.02) & (w2 >= -.02) & (w1+w2 <= 1.02)
        if not k.any(): continue
        p = P[a]+(P[b]-P[a])*w1[k][:, None]+(P[c]-P[a])*w2[k][:, None]; y, x = Y[k], X[k]; o = out[y, x]; r = np.isnan(o[:, 0]) | (o[:, 2] < p[:, 2]); out[y[r], x[r]] = p[r]
    m = ~np.isnan(out[..., 0]); g = np.where(m[..., None], out, 0)
    for s in (2, 6, 20, 80):
        w = gaussian_filter(m.astype(np.float32), s); f = np.stack([gaussian_filter(g[..., i], s) for i in range(3)], -1)/np.maximum(w, 1e-6)[..., None]; h = ~m & (w > 1e-3); g[h] = f[h]; m = m | h
    return g

def paint(F, P, k):
    """k: tone (linear rgb), red, age, freckle, stubble, brow colour and shape, lip colour. Returns colour (linear) and height in millimetres."""
    c = F.c; x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; f = ss(-10, 25, z); tone = V(*k['tone']); lum = tone@V(.3, .6, .1); dark = 1-ss(.05, .30, lum); age = k.get('age', .3); red = k.get('red', 1.)
    X = x-F.E[0]; Y = y-F.E[1]; n1, n2, n3 = fbm(P, 34.), fbm(P+50, 9.), fbm(P+90, 2.6); C = np.ones(P.shape[:-1]+(3,))*tone
    mul = lambda w, m: C.__imul__(1+(V(*m)-1)*np.clip(w*1.25, 0, 1.6)[..., None])
    mul(.5+.5*n1, (1.05, 1.0, .96)); mul(.5-.5*n1, (.97, .97, .99)); mul(np.clip(n2, 0, 1)*1.2, (1.06, .88, .84)); mul(np.clip(-n2, 0, 1)*1.2, (.90, .94, .97)); mul(np.clip(n3, 0, 1), (1.03, .90, .87)); mul(np.clip(-n3, 0, 1), (.95, .97, 1.0)); mul(np.clip(noise(P, 1.1, 6), 0, 1)*f*.5, (.95, .90, .88))
    ck = gs(np.hypot((x-43)/17, (y+26)/13), 1)*f; ns = gs(np.hypot(x/13, (y+31)/12), 1)*ss(86, 96, z); er = ss(68, 80, x)*(1-f*.3)*ss(-50, -40, y)*ss(30, 22, y); ch = gs(np.hypot(x/14, (y+96)/10), 1)*f; a = red*(1-.55*dark)
    mul(ck*a*(1+.6*n2), (1.10, .82, .79)); mul(ns*a*(1+.4*n2), (1.10, .78, .75)); mul(er*a, (1.14, .68, .62)); mul(ch*a*.6, (1.08, .87, .85)); mul(gs(np.hypot((x-14)/6, (y+37)/7), 1)*f*a, (1.05, .78, .72))
    fh = ss(28, 50, y)*f; mul(fh*.7, (1.02, 1.0, .93)); mul(ss(-88, -112, y)*.55, (.90, .88, .88)); mul(gs((y+58)/20, 1)*gs(x/26, 1)*f*.35, (.97, .93, .92))
    # around the eyes: thin, darker, a little violet
    ey = gs(np.hypot(X/19, (Y-3)/10), 1)*f; mul(ey*(.55+.5*dark), (.87, .77, .80)); un = gs(np.hypot((X+3)/13, (Y+11)/5.5), 1)*f; mul(un*(.7+.7*age), (.80, .77, .88)); mul(gs(np.hypot((X+15.5)/3.5, Y/4), 1)*f, (1.0, .70, .66))
    lu, ld = F.lidline(X, 1), F.lidline(X, 0); inx = ss(-16.5, -14.2, X)*ss(17, 14.6, X); ln = np.maximum(gs((Y-lu)/1.0, 1), gs((Y-ld)/.8, 1)*.7)*inx*f; mul(ln*k.get('liner', .5), (.45, .38, .36)); wet = ss(.2, -.6, np.maximum(Y-lu, ld-Y))*inx*f; C += (V(.34, .135, .11)*(.5+.6*lum)-C)*(wet*.8)[..., None]
    # lips
    m, u, d = F.mouthline(x), F.lipup(x), F.lipdn(x); w = c['mouthw']; e = .55+.5*np.clip(n3, -1, 1)*.4; lip = ss(.8*e, -2.2*e, np.maximum(y-u, d-y))*ss(w+.6, w-1.6, x)*(z > 50); up = (y > m); L = V(*k['lip']); L2 = L*np.where(dark > .5, V(1.25, 1.1, 1.08), V(1.06, 1.0, 1.0))
    lc = np.where(up[..., None], L*.88, L2)*(1+.10*n2[..., None])
    if 'lipc' in k:                                                  # the wet centre of each lip is lighter and redder than its edge
        mid = np.where(up, (m+u)*.5, (m+d)*.5); hh = np.maximum(np.abs(np.where(up, u-m, m-d))*.5, .8)
        cen = gs(x/(w*.62), 1)*gs((y-mid)/hh, 1)*np.where(up, .55, 1.); lc = lc*(1-cen[..., None])+V(*k['lipc'])*(1+.08*n2[..., None])*cen[..., None]
    C += (lc-C)*(lip*k.get('lipa', .85))[..., None]; seam = gs((y-m)/.9, 1)*ss(w+1.5, w-1, x)*(z > 50); mul(seam, (.60, .46, .46)); mul(gs(np.hypot((x-w-1)/3, (y-m)/3), 1)*(z > 45)*.6, (.80, .72, .72))
    H = np.zeros(P.shape[:-1]); ll = np.sin(P[..., 0]*4.6+1.6*n2+2.2*noise(P*V(1, .15, 0), 1.7)); H += lip*(.055*ll+.03*n3)+(1-lip)*(.050*noise(P, 1.9, 3)+.035*noise(P, 1.0, 5)+.05*n3)*ss(-20, 20, z); mul(lip*np.clip(-ll, 0, 1)*.35, (.86, .82, .82))
    # nostrils, folds
    nq = length((np.stack([x, y, z], -1)-V(6.9*c['nosew'], -42.6-c['nosel']*.8+c['tip']*.5, 90.5+(c['nose']-1)*7))/V(3.5*c['nosew'], 5., 6.6)); C += (tone*V(.16, .07, .06)-C)*(ss(1.12, .84, nq)*.95)[..., None]; fx = 18+(-34-y)*.50; fold = gs((x-fx-.4)/1.7, 1)*ss(-72, -58, y)*ss(-31, -40, y)*f; mul(fold*(.25+.5*age), (.86, .78, .76)); H -= fold*(.10+.30*age)
    # age: forehead lines, crow's feet, under-eye lines, neck rings
    wob = 1.6*noise(P*V(1, .2, 0), 14.)+.7*noise(P, 6.); fl = sum(gs((y-yy-wob*1.6-2.0*gs(x/30, 1))/.75, 1) for yy in (37, 46, 55))*gs(x/38, 1)*f; H -= fl*.26*max(age-.25, 0); mul(fl*max(age-.25, 0)*.5, (.86, .80, .80))
    A = np.arctan2(Y+1, X-9); rr = np.hypot(X-9, Y+1); cf = np.clip(np.cos(A*9+n2*1.2), 0, 1)**6*gs(A, .8)*ss(8, 12, rr)*ss(27, 16, rr)*f; H -= cf*.22*age; ul = sum(gs((Y+o+.013*X*X+wob*.3)/.6, 1) for o in (8.2, 11.2))*gs(X/12, 1)*f; H -= ul*.13*(.4+age); nr = sum(gs((y-yy+x*x*.004-wob)/1.0, 1) for yy in (-134, -158, -176)); H -= nr*.25*(.3+age); mul(nr*.4, (.90, .85, .84)); cr = gs((Y-lu-4.6)/.55, 1)*inx*f; H -= cr*.12; mul(cr*.6, (.80, .72, .72))
    fr = gs((x-3.6-.4*wob)/.7, 1)*gs((y-20)/8, 1)*f; H -= fr*(.16*age+.42*k.get('frown', 0)); mul(fr*k.get('frown', 0)*.55, (.84, .76, .76))   # the sheet's deep frown lines
    # freckles, spots, stubble, scalp
    q = k.get('freckle', 0)
    if q: s = np.clip(noise(P, 1.5, 3)*1.0+noise(P, 2.6, 5)*.8-.72+.35*(gs(np.hypot((x-26)/34, (y+22)/22), 1)), 0, .5)*2; mul(s*f*q*(.25+gs(np.hypot((x-22)/36, (y+18)/26), 1)), (.66, .50, .42))
    if age > .6: s = np.clip(noise(P, 5.5, 8)-.62, 0, .3)*3; mul(s*age*.5, (.80, .70, .62))
    for mx, my, r in k.get('moles', ()): mul(1.5*gs(np.hypot(P[..., 0]-mx, y-my)/r, 1)*(z > 20), (.30, .22, .20))
    st = k.get('stubble', 0); bz = ss(-46, -56, y+.25*np.maximum(x-30, 0)*-1)*ss(-122, -112, y)*ss(4, 16, z+(y+60)*-.1); mo = gs(np.hypot(x/24, (y+52)/6.5), 1)*(z > 60); br = np.clip(np.maximum(bz, mo), 0, 1)*(1-lip)*(1-gs(np.hypot(x/11, (y+80)/3.5), 1)*.5)
    if st: sp = .55+.45*np.clip(noise(P, .55, 2)*1.6, -1, 1); C += (V(*k['hair'])*.8+tone*.12-C)*(np.clip(br*st*sp, 0, .9))[..., None]
    B = k['brow']; bx = (x-B.get('x0', 13))/B.get('len', 40); by = 15.5+B.get('y', 0)+B.get('arch', 4.5)*np.sin(np.pi*np.clip(bx, 0, 1)**.85)*1.0+B.get('slope', 1.5)*(bx-.5)-B.get('drop', 3)*np.clip(bx-.62, 0, 1)*2.2; th = B.get('th', 4.2)*(1-.72*ss(.45, 1.05, bx))*ss(-.12, .14, bx); brow = ss(1.25, .35, np.abs(y-by)/np.maximum(th, .3))*ss(-.1, .05, bx)*ss(1.06, .92, bx)*f
    C += (V(*k['browc'])*.9+tone*.10-C)*(brow*B.get('ink', .72)*np.clip(.72+.55*noise(P*V(.5, 1, .3)+V(0, 1, 0)*P[..., :1]*.4, 1.0, 4), 0, 1))[..., None]
    sc = np.clip(k['scalp'](P), 0, 1); hs_ = noise(P*V(1, .22, .5), .9, 1)+.6*noise(P*V(1, .3, .6), 2.2, 2); C += (V(*k['hair'])*(.80+.35*hs_[..., None])+tone*.02-C)*(ss(.30, .85, sc+.42*hs_*np.sqrt(np.clip(sc*(1-sc)*4, 0, 1)))*.98)[..., None]; sc = ss(.3, .8, sc); H = H*(1-sc)
    gloss = np.clip(.34+.22*(gs(np.hypot(x/24, (y-40)/22), 1)+ns+ck*.4+gs(np.hypot(x/8, (y+8)/18), 1))*f-.22*br*st+.22*lip*k.get('gloss', .6)+.5*wet-.30*sc, 0, 1); pore = np.clip(.45+.55*(ck+ns+fh*.5)-lip-ey*.6-sc, 0, 1)
    return np.clip(C, .002, .95), H, gloss, pore, by

def maps(F, V_, T, k):
    P = raster(V_, T, uv(V_)).astype(np.float64); C, H, g, po, _ = paint(F, P, k); H = gaussian_filter(H, .6)
    du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); su = np.clip(length(du), .08, 1.2); sv = np.clip(length(dv), .08, 1.2); nx = -np.gradient(H, axis=1)/su; ny = -np.gradient(H, axis=0)/sv; en = lambda a: np.clip(127.5+a*150, 0, 255)
    col = np.power(C, 1/2.2)*255; r = np.random.default_rng(1).random(C.shape)-.5; return np.clip(col+r*.8, 0, 255).astype(np.uint8)[::-1], np.stack([en(nx), en(ny), g*255], -1).astype(np.uint8)[::-1]
