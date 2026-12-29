"""Sable Choir (slot 11, the warrior princess): Imani Frost's signature costume "Princess Odalie".

A breastplate of blackened bronze moulded to her body, raised ribs sweeping out from a central keel like the inside of a
cello, and a high back plate between the shoulders; a war skirt of black plates in three overlapping rows from the
waist to the knee, flaring like a bell, over a black leather under-skirt; bronze bracers from wrist to elbow engraved with
music staves; bronze shin greaves over laced black sandal-boots; two short pewter organ pipes standing off her back like
war horns (mouths cut, open tops); a gold septum ring; and the 230 cm leaf-bladed spear (blackened ash shaft, a 34 cm
bronze leaf blade with a raised spine, a bronze collar, a short butt spike) in her right hand.
No tiara, no star, no eagle, no lasso, no red-blue-gold: sable black and dark bronze only.

Palette (docs/art/fighters/sable_choir.md): plates #121014, breastplate #3a2e26, bronze #8a6a3a, leather #4a2a20,
pewter #b9b4c4; the violet #c04dff is the war cry (effects only). Body metres, +x is the fighter's LEFT."""
import numpy as np
from costume import Kit, Part, lin, paint_material, FABRIC, LEATHER, METAL, _seg_dist, _poly, project
from sdf import V, nrm, length, ss, gs, smax, smin, Fn, Union, Capsule, Sphere
from facepaint import noise, fbm

PAL = dict(plate='#121014', breast='#3a2e26', bronze='#8a6a3a', leather='#2a1c18', strap='#2a2220', pewter='#5f5c66', ash='#1c1814', gold='#c9a24a')

def drape(f, y0, y1, zc, NT=120, NY=40):
    th_ = np.linspace(-np.pi, np.pi, NT, endpoint=False); yy = np.linspace(y0, y1, NY); TH, YY = np.meshgrid(th_, yy, indexing='ij')
    dx, dz = np.sin(TH).ravel(), np.cos(TH).ravel(); r = np.full(TH.size, .42); Yr = YY.ravel()
    for _ in range(160):
        d = f(np.stack([r*dx, Yr, zc+r*dz], 1)); r = np.where(d > .0006, np.maximum(r-np.clip(d, .0006, .03)*.9, 0.), r)
    R = r.reshape(NT, NY); R = np.maximum.accumulate(R[:, ::-1], axis=1)[:, ::-1]
    for _ in range(3): R = np.maximum(R, (np.roll(R, 1, 0)+np.roll(R, -1, 0))/2-.002)
    def tab(T, th, y):
        i = (th+np.pi)/(2*np.pi)*NT; j = np.clip((y-yy[0])/(yy[1]-yy[0]), 0, NY-1.001); i0 = np.floor(i).astype(int); j0 = np.floor(j).astype(int); a = i-i0; b = j-j0
        i0 = i0 % NT; i1 = (i0+1) % NT
        return T[i0, j0]*(1-a)*(1-b)+T[i1, j0]*a*(1-b)+T[i0, j0+1]*(1-a)*b+T[i1, j0+1]*a*b
    return R, yy, tab

def hand_frame_R(B):
    Rh = B['hand'][3]; M = np.diag([-1., 1., 1.]); return M@Rh[:, 0], M@Rh[:, 1], M@Rh[:, 2]

def march(field, o, d, r0=.25, n=140):
    r = r0
    for _ in range(n):
        dd = float(field((o+d*r)[None])[0])
        if dd < .0003: break
        r -= min(max(dd, .0003), .02)*.9
    return o+d*r

def build(B, S, spec):
    k = Kit(B, S, spec); f = k.f; J = k.J; Y = k.y; sc = k.H/1.82; hs = k.hd.s/1000.
    parts = []; regions = {}
    # ================================================================== breastplate: moulded shell, raised ribs off a central keel, high back plate
    def bp_top(p):
        q = k.head_mm(p); return (q[:, 1]-(-182.+40.*ss(10., -40., q[:, 2])))*k.hd.s/1000.         # a round neck in front, rising high behind
    def bp_reg(p):
        cut = np.full(len(p), -1.)
        for s in (1, -1):
            t, d = k.arm_t(p, s); cut = np.maximum(cut, np.where((p[:, 0]*s > .03) & (d < .13), (t+.10)*.25, -1.))
        return np.maximum.reduce([(Y['waist']+.015)-p[:, 1], bp_top(p), cut])
    def bp_t(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; front = ss(-.01, .03, z)
        u = (y+2.2*np.abs(x)**1.3)/.034; rib = np.clip(1-np.abs(u-np.round(u))*4.2, 0, 1)**.7*ss(.012, .03, np.abs(x))   # ribs sweeping out and down
        keel = gs(x/.008, 1)*ss(Y['waist']+.03, Y['chest']-.04, y)
        return .0065+front*(.0085*rib+.0060*keel)+(1-front)*.0020*gs((np.abs(x)-.06)/.02, 1)*ss(Y['chest'], Y['shoulder'], y)
    parts.append(k.part('breastplate', k.layer(bp_reg, bp_t), (-.30, Y['waist']-.02, -.26), (.30, Y['neck']+.08, .26), .0019, 2300, METAL, keep_out=False))
    regions['breastplate'] = bp_reg
    # ================================================================== war skirt: three rows of black plates, waist to knee, flaring like a bell
    yw = Y['waist']+.010; yk = Y['knee']+.010; zc = float(J['hip'][2]); R, yy, tab = drape(f, yk-.05, yw+.03, zc)
    rows = [(yw, yw-(yw-yk)*.42), (yw-(yw-yk)*.30, yw-(yw-yk)*.72), (yw-(yw-yk)*.60, yk)]
    NP = [11, 12, 13]; HW = .64                                                             # plates per row; half-width in plate spacings (they overlap)
    def plate_uv(th, i, par):
        v = th/(2*np.pi)*NP[i]+.5*i; jc = 2*np.round((v-par)/2)+par; return v-jc                  # position across the nearest plate of this parity
    def row_f(p, i):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z); rr = np.hypot(x, z); y0, y1 = rows[i]
        flare = .010+.026*i+.040*ss(y0, y1, y)                    # each row hangs out over the one below, and flares to its own hem
        Rk = tab(R, th, np.maximum(y, yy[0]))+flare; arc = rr*2*np.pi/NP[i]
        out = np.full(len(p), 1.)
        for par in (0, 1):                                         # odd plates sit 4.5 mm out over the even ones: overlapping lames
            du = plate_uv(th, i, par); a_ = np.abs(du)/HW
            bow = .0030*(1-np.clip(a_, 0, 1)**2)                    # each plate is dished, its edges curl in
            shell = np.abs(rr-Rk-.0036-.0060*par-bow)-.0034
            side = (np.abs(du)-HW)*arc
            hem = y1+.030*np.clip(a_, 0, 1)-y                       # a pointed foot on every plate: the zigzag hem
            top = y-y0
            out = np.minimum(out, np.maximum.reduce([shell, side, hem*.7, top]))
        return out
    def plate_edge(p):
        """For the painter: distance (m) to the edge of the plate a point lies on, how far below the plate's top, and the plate id."""
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z); rr = np.hypot(x, z)
        best = np.full(len(p), 9.); edge = np.full(len(p), 1.); down = np.zeros(len(p)); pid = np.zeros(len(p))
        for i in range(3):
            y0, y1 = rows[i]; flare = .010+.026*i+.040*ss(y0, y1, y); Rk = tab(R, th, np.maximum(y, yy[0]))+flare; arc = rr*2*np.pi/NP[i]
            for par in (0, 1):
                du = plate_uv(th, i, par); a_ = np.abs(du)/HW; bow = .0030*(1-np.clip(a_, 0, 1)**2)
                sh = np.abs(np.abs(rr-Rk-.0036-.0060*par-bow)-.0034)
                inside = (np.abs(du) < HW+.05)&(y < y0+.004)&(y > y1-.004)
                e = np.minimum((HW-np.abs(du))*arc, (y-(y1+.030*np.clip(a_, 0, 1)))*.7)
                use = inside & (sh < best); best = np.where(use, sh, best); edge = np.where(use, e, edge); down = np.where(use, y0-y, down)
                pid = np.where(use, np.round(th/(2*np.pi)*NP[i]+.5*i)*7+i*31+par, pid)
        return edge, down, pid
    skirt = Union([Fn((lambda i: lambda p: row_f(p, i))(i), V(-.46, rows[i][1]-.03, -.40), V(.46, rows[i][0]+.02, .40)) for i in range(3)], k=0)
    parts.append(k.part('skirt', skirt, (-.46, yk-.04, -.40), (.46, yw+.02, .40), .0018, 4600, METAL, keep_out=False, weights=lambda v: k.skirt_weights(v, stiff=.5)))
    under = k.layer(k.legs(top=yw+.004, bottom=Y['knee']-.01), .0030)
    yb_ = yw-.006
    def belt_f(p):                                                                             # a broad leather war belt over the skirt's top edge
        x, y, z = p[:, 0], p[:, 1], p[:, 2]-zc; th = np.arctan2(x, z); rr = np.hypot(x, z); Rk = tab(R, th, np.full(len(p), yb_))+.016
        return smax(np.abs(rr-Rk)-.0042, np.abs(y-yb_)-.020, .003)
    under = Union([under, Fn(belt_f, V(-.4, yb_-.03, -.4), V(.4, yb_+.03, .4))], k=.002)
    parts.append(k.part('underskirt', under, (-.40, Y['knee']-.05, -.40), (.40, yw+.03, .40), .0018, 1900, LEATHER, keep_out=False))
    regions['underskirt'] = k.legs(top=yw, bottom=Y['knee'])
    # ================================================================== bronze bracers, wrist to elbow, rolled rims
    br_reg = k.sleeves(1.05, 1.93)
    def br_t(p):
        t = np.minimum(k.arm_t(p, 1)[0], k.arm_t(p, -1)[0]); return .0060+.0025*(gs((t-1.08)/.03, 1)+gs((t-1.90)/.03, 1))+.0020*ss(1.4, 1.1, t)
    parts.append(k.part('bracers', k.layer(br_reg, br_t), (-.80, Y['crotch']-.25, -.25), (.80, Y['chest'], .35), .0015, 1200, METAL, keep_out=False))
    regions['bracers'] = br_reg
    # ================================================================== shin greaves over laced black sandal-boots, toes bare
    yboot = Y['ankle']+.230; zb = float(J['ball'][2]); kz = float(k.bone('calf_L')[2])
    def gr_reg(p):
        out = np.full(len(p), 1.)
        for s in (1, -1):
            t = k.leg_t(p, s)[0]; out = np.minimum(out, np.where(p[:, 0]*s > .02, np.maximum.reduce([1.12-t, t-1.80, kz-.005-p[:, 2]])*.3, 1.))
        return out
    def gr_t(p):
        t = np.where(p[:, 0] > 0, k.leg_t(p, 1)[0], k.leg_t(p, -1)[0]); return .0110+.0030*gs((t-1.13)/.03, 1)+.0030*gs((t-1.79)/.03, 1)
    parts.append(k.part('greaves', k.layer(gr_reg, gr_t), (-.30, Y['ankle']-.02, -.10), (.30, Y['knee']+.02, .25), .0016, 800, METAL, keep_out=False))
    regions['greaves'] = gr_reg
    boot_reg = lambda p: np.maximum.reduce([p[:, 1]-yboot, np.abs(p[:, 0])-.32, p[:, 2]-(zb+.004)])
    def boot_f(p):
        y = p[:, 1]; z = p[:, 2]; b = f(p)
        shell = np.maximum(b-.0035, boot_reg(p))
        sole = np.maximum.reduce([f(np.c_[p[:, 0], np.maximum(y, .010), z])-.0045, y-.010, -y-.0004])
        u = (y-.02)/.026; cross = np.minimum(np.abs((u+p[:, 0]*20) % 1.-.5), np.abs((u-p[:, 0]*20) % 1.-.5))   # criss-cross straps up the calf
        straps = np.maximum.reduce([np.abs(b-.0052)-.0016, cross*.026-.0032, y-(yboot+.012), .02-y])
        toe = np.maximum.reduce([np.abs(b-.0012)-.0012, np.abs(z-(zb+.030))-.006, y-.04])             # a strap across the bare toes
        return np.minimum.reduce([shell, sole, straps, toe])
    parts.append(k.part('boots', Fn(boot_f), (-.25, -.005, -.12), (.25, yboot+.03, .30), .0014, 1100, LEATHER, keep_out=False))
    regions['boots'] = boot_reg
    # ================================================================== two pewter organ pipes standing off her back
    pipes = []; pinfo = []
    zbk = k.back_z(0., Y['chest']+.03); Rp = .045
    for s, top in ((1, .26), (-1, .34)):                                                      # the right pipe is the taller; both splay out like horns
        a = V(s*.055, Y['chest']-.10, zbk-.060); b = V(s*.150, Y['shoulder']+top, zbk-.085); ax = nrm(b-a)
        u = nrm(np.cross(ax, V(1, 0, 0))); u = u if u[2] < 0 else -u                       # the mouth faces back
        def pipe(p, a=a, b=b, ax=ax, u=u):
            q = p-a; t = q@ax; L = float((b-a)@ax); r = length(q-t[:, None]*ax[None]); w = q@np.cross(ax, u)
            body = smax(r-Rp, np.maximum(-t+.10, t-L), .003)                                       # a round pipe...
            body = smax(body, -np.maximum(r-(Rp-.007), L-.05-t), .002)                              # ...open at the top, a deep bore
            foot = np.maximum(r-(.010+(Rp-.010)*np.clip(t/.10, 0, 1)), np.maximum(-t, t-.105))     # the cone foot
            mouth = np.maximum.reduce([np.abs(t-.135)-.018, np.abs(w)-.022, -(q@u)+Rp-.012])     # the cut mouth
            lip = np.maximum.reduce([np.abs(t-.115)-.004, np.abs(w)-.022, np.abs(q@u-Rp+.006)-.004])
            return np.minimum(smax(np.minimum(body, foot), -mouth, .002), lip)
        pipes.append(Fn(pipe, np.minimum(a, b)-.07, np.maximum(a, b)+.07)); pinfo.append((a, b))
        pipes.append(Capsule(a+ax*.06+V(-s*.03, 0, .035), a+ax*.06, .010, .010))                  # the bracket to the back plate
    pl = np.array([v for ab in pinfo for v in ab]); parts.append(Part('pipes', Union(pipes, k=.003), pl.min(0)-.08, pl.max(0)+.08, .0012, 2200, METAL, rigid='spine3'))
    # ================================================================== gold septum ring
    nb = march(f, k.from_head_mm(V(0., -42., 0.)), V(0, 0, 1), .20); nz = k.head_mm(nb[None])[0][2]
    ring = k.ring(k.from_head_mm(V(0., -47., nz-3.)), V(1, 0, 0), 5.5*hs, 1.1*hs)
    rlo, rhi = k.from_head_mm(V(-10, -60, nz-15)), k.from_head_mm(V(10, -35, nz+10))
    parts.append(Part('septum', ring, np.minimum(rlo, rhi), np.maximum(rlo, rhi), .0004, 90, METAL, rigid='head'))
    # ================================================================== the leaf-bladed spear in her right hand
    fing, back, thumb = hand_frame_R(B); fing = nrm(fing); back = nrm(back-fing*(back@fing)); up = nrm(np.cross(fing, back)); up = up if up@thumb > 0 else -up
    grip = k.bone('hand_R')+fing*.050*sc-back*.022*sc; hx = nrm(fing-up*(fing@up)); vv = nrm(np.cross(hx, up))
    butt = grip-up*.90; top = butt+up*2.30; L_b = .34; bb = top-up*L_b                        # blade base
    shaft = k.cyl(butt+up*.06, bb, .0165, .0150)
    spike = Fn(lambda p: (lambda t, r: np.maximum(r-.0150*np.clip(t/.07, 0, 1), np.maximum(-t, t-.07)))((p-butt)@up, length(np.cross(p-butt, up[None]))), butt-.1, butt+.1)
    collar = k.cyl(bb-up*.045, bb+up*.012, .0230, .0200)
    def blade(p):
        q = p-bb; t = q@up; a = q@hx; c = q@vv; s = np.clip(t/L_b, 0, 1)
        w = .052*np.sin(np.pi*s**.75)*(1-.15*s)                    # leaf outline, widest a third of the way up
        th = .0055*(1-np.abs(a)/np.maximum(w, 1e-4))+.0012
        spine = .0045*gs(a/.006, 1)*(1-s)
        return np.maximum.reduce([np.abs(a)-w, np.abs(c)-th-spine, -t, t-L_b])
    parts.append(Part('prop_spear', Union([shaft, spike, collar, Fn(blade, bb-.12, top+.05)], k=.003), np.minimum(butt, top)-.08, np.maximum(butt, top)+.08, .0016, 900, METAL, rigid='hand_R'))
    info = dict(bp_reg=bp_reg, yb=yb_, plate_edge=plate_edge, k=k, butt=butt, up=up, hx=hx, bb=bb, L_b=L_b, pinfo=pinfo, rows=rows, zc=zc, yboot=yboot)
    return parts, regions, info

def painter(spec, info, body):
    C_ = {k: lin(v) for k, v in PAL.items()}
    def staves(a, b):
        """Engraved music staves: five fine lines in bands, with a few note heads."""
        u = a/.022; band = (np.abs(u-np.round(u)) < .30); ln = band & (np.abs(np.sin(a*2*np.pi/.0042)) > .92)
        note = band & (noise(np.c_[b*200., a*200., np.zeros(len(a))], 3., 21) > .55); return ln | note
    def paint(P, N, mat, part):
        n = len(P); mm = P*1000.; C = np.zeros((n, 3)); H = np.zeros(n); R = np.full(n, .6); AO = np.ones(n)
        g1 = noise(mm, 2.2, 1)
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; Nm = N[m]; k1 = g1[m]; x, y, z = p[:, 0], p[:, 1], p[:, 2]
            if nm == 'breastplate':
                c, h, r = paint_material(METAL, C_['breast'], p, Nm, wear=.4, seed=3); hi = np.clip(body(p)-.0095, 0, .004)/.004   # the raised ribs and keel catch bronze
                c = c*(1-hi[:, None])+C_['bronze']*(.9+.2*k1[:, None])*hi[:, None]
                rim = ss(-.010, -.003, info['bp_reg'](p)); c = c*(1-rim[:, None])+C_['gold']*.85*rim[:, None]   # a gilt rim at the neck, arms and waist
                C[m] = c; H[m] = h+.15e-3*rim; R[m] = r-.1*hi-.15*rim
            elif nm == 'skirt':
                c, h, r = paint_material(METAL, C_['plate'], p, Nm, wear=.3, seed=4)
                e, dn, pid = info['plate_edge'](p); hsh = np.sin(pid*12.9898)*43758.5453 % 1.
                c = c*(.85+.3*hsh[:, None])                                                         # every plate a slightly different black
                rim = ss(.0085, .0045, e); c = c*(1-.8*rim[:, None])+C_['bronze']*.75*rim[:, None]    # bronze-bound edges
                h = h+.08e-3*ss(.0045, .0030, e)-.05e-3*ss(.0025, .0005, e)
                # rivets along each plate's top
                riv = ss(.0070, .0050, np.hypot(dn-.012, np.abs(((np.arctan2(x, z-info['zc'])*np.hypot(x, z-info['zc'])) % .060)-.030)))
                c = c*(1-.5*riv[:, None])+C_['bronze']*.5*riv[:, None]; h = h+.15e-3*riv
                scr = np.clip(noise(q, .6, 9)*2.-1.5, 0, 1); c = c+lin('#4a4440')*.15*scr[:, None]           # scratches
                C[m] = c; H[m] = h; R[m] = np.clip(r+.18-.12*rim, .2, .9)
            elif nm == 'underskirt':
                c, h, r = paint_material(LEATHER, C_['leather'], p, Nm, wear=.5, seed=5)
                bl = (body(p) > .012)&(np.abs(y-info['yb'])< .022)                                   # the war belt: bronze studs, a tooled edge
                ang = np.arctan2(x, z-info['zc'])*np.hypot(x, z-info['zc']); stud = bl*ss(.0055, .0035, np.hypot((ang % .040)-.020, y-info['yb']))
                edge = bl*ss(.0030, .0015, np.abs(np.abs(y-info['yb'])-.016))
                c = c*(1-stud[:, None])+C_['bronze']*1.1*stud[:, None]; c = c*(1-.5*edge[:, None])
                C[m] = c; H[m] = h+.25e-3*stud-.06e-3*edge; R[m] = np.where(stud > .5, .3, r)
            elif nm in ('bracers', 'greaves'):
                c, h, r = paint_material(METAL, C_['bronze'], p, Nm, wear=.6, seed=6)
                eng = staves(y+.4*x if nm == 'bracers' else y, x+z); c = c*(1-.55*eng[:, None]); tarn = np.clip(fbm(q, 4., 2)*1.2-.3, 0, 1)
                c = c*(1-.5*tarn[:, None])+lin('#2a2018')*.5*tarn[:, None]; C[m] = c; H[m] = h-.05e-3*eng; R[m] = r+.15*tarn
            elif nm == 'boots':
                c, h, r = paint_material(LEATHER, C_['strap'], p, Nm, wear=.6, seed=7); sole = ss(.012, .008, y)
                C[m] = c*(1-.3*sole[:, None]); H[m] = h; R[m] = np.clip(r+.35, .75, .95)
            elif nm == 'pipes':
                c, h, r = paint_material(METAL, C_['pewter'], p, Nm, wear=.5, seed=8); dark = np.clip(fbm(q, 3., 2)*.8-.4, 0, 1)
                inner = np.zeros(len(p))
                for a, b in info['pinfo']:
                    ax = nrm(b-a); qq = p-a; rad = qq-np.outer(qq@ax, ax); inner = np.maximum(inner, ((Nm*rad).sum(1) < 0)*(length(rad) < .05))
                c = c*(1-.25*dark[:, None]); c = c*(1-.75*inner[:, None])                        # soot-dark inside the tubes
                band = np.zeros(len(p))
                for a, b in info['pinfo']:
                    ax = nrm(b-a); t = (p-a)@ax; L = float((b-a)@ax); band = np.maximum(band, ss(.006, .002, np.abs(t-(L-.012)))+ss(.006, .002, np.abs(t-.16)))
                c = c*(1-band[:, None])+C_['bronze']*band[:, None]
                C[m] = c; H[m] = h+.1e-3*band; R[m] = np.clip(r+.12*dark+.15, .35, .7)
            elif nm == 'septum':
                C[m] = C_['gold']; H[m] = 0; R[m] = .15
            elif nm == 'prop_spear':
                t = (p-info['butt'])@info['up']; L = 2.30; blade = t > L-info['L_b']-.05; spike = t < .07
                grain = np.sin(t*90+fbm(q, 4., 2)*5)*.5+.5; c = C_['ash']*(.8+.35*grain[:, None])
                br = C_['bronze']*(.85+.3*np.clip(k1, -1, 1)[:, None]); c = np.where((blade | spike)[:, None], br, c)
                edge = blade & (np.abs((p-info['bb'])@info['hx']) > .040*np.clip(1-(t-(L-info['L_b']))/info['L_b'], .2, 1)); c = np.where(edge[:, None], br*1.35, c)
                C[m] = c; H[m] = .01e-3*grain; R[m] = np.where(blade | spike, .25, .7)
            else:
                C[m], H[m], R[m] = paint_material(FABRIC, V(.3, .3, .3), p, Nm)
        return dict(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=AO)
    return paint
