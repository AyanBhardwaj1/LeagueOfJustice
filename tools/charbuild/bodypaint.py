"""Paints skin below the head: tone and its slow variation, darker knuckles, elbows and knees, light palms and soles, nails,
and relief (knuckle wrinkles, palm and finger creases, elbow folds, fine skin grain). The head is painted by facepaint.py and
the two are blended across the neck. Body metres in, linear colour out."""
import numpy as np
from facepaint import noise, fbm
import facepaint
from head_util import ss, gs
from sdf import V, length, nrm

def lin(hexs):
    h = hexs.lstrip('#'); c = np.array([int(h[i:i+2], 16)/255 for i in (0, 2, 4)]); return np.where(c <= .04045, c/12.92, ((c+.055)/1.055)**2.4)

class Painter:
    def __init__(s, B, S, spec):
        s.B, s.S, s.spec = B, S, spec; sk = spec.get('skin', {}); s.tone = lin(sk.get('tone', '#6b4330'))*1.12; s.red = 1.0 if sk.get('undertone', 'warm') == 'warm' else .7
        s.F = B['face']; s.hd = B['head']; hf, s.hj, s.nails, s.Rh = B['hand']; s.wr = B['J']['wrist']
        s.hk = dict(spec.get('_paint', {})); s.hk.setdefault('tone', tuple(s.tone)); s.hk.setdefault('red', .7*s.red); s.hk.setdefault('age', sk.get('age_lines', .15)); s.hk.setdefault('lip', tuple(s.tone*V(.62, .55, .55)))
        hc = lin((spec.get('hair') or {}).get('color', '#140e0c')); s.hk.setdefault('hair', tuple(hc)); bc = lin(spec.get('face', {}).get('brows', {}).get('color', '#120c0a')) if isinstance(spec.get('face', {}).get('brows', {}), dict) else hc
        s.hk.setdefault('browc', tuple(bc)); s.hk.setdefault('brow', dict(th=3.8, arch=4.5)); s.hk.setdefault('stubble', 0); s.hk.setdefault('scalp', spec.get('_scalp', lambda p: np.zeros(p.shape[:-1])))
        s.hk.setdefault('liner', .35); s.hk.setdefault('gloss', .7)
        s.dark = 1-ss(.05, .30, s.tone@V(.3, .6, .1))

    def hand_space(s, p):
        q = p.copy(); q[:, 0] = np.abs(q[:, 0]); return (q-s.wr)@s.Rh

    def body(s, p, n):
        mm = p*1000.; t = s.tone; C = np.ones((len(p), 3))*t; d = s.dark
        n1, n2, n3 = fbm(mm, 60.), fbm(mm+50, 14.), fbm(mm+90, 3.)
        mul = lambda w, m: C.__imul__(1+(V(*m)-1)*np.clip(w, 0, 1.6)[:, None])
        mul(.5+.5*n1, (1.06, 1.0, .95)); mul(.5-.5*n1, (.95, .96, .99)); mul(np.clip(n2, 0, 1)*1.1, (1.05, .92, .88)); mul(np.clip(-n2, 0, 1)*1.1, (.93, .95, .97)); mul(np.clip(n3, 0, 1)*.6, (1.03, .95, .92))
        H = (.022*noise(mm, 1.3, 3)+.014*noise(mm, .7, 5)+.03*n3)*1e-3                       # fine grain, metres
        rough = np.full(len(p), .56)+.05*facepaint.fbm(p*1000., 18.); ao = np.ones(len(p))   # dry, a little uneven: skin is never one gloss
        S = s.S; ax = np.abs(p[:, 0])
        # elbows and knees: darker, wrinkled
        for jn, r, kk in (('forearm_L', .035, 1.0), ('calf_L', .05, .8)):
            j = S.P(jn); q = np.stack([ax, p[:, 1], p[:, 2]], 1); w = gs(length(q-j)/r, 1)
            back = np.clip(-(nrm(q-j)@V(0, 0, 1)) if jn.startswith('fore') else (nrm(q-j)@V(0, 0, 1)), 0, 1)
            mul(w*back*kk*(.5+.5*d), (.80, .74, .72)); H -= w*back*kk*.06e-3*np.sin(p[:, 1]*1800+3*n2)**2; rough += w*back*.12
        # hands
        hp = s.hand_space(p); inh = hp[:, 0] > -.03
        if inh.any():
            q = hp[inh]; palm = ss(.2, -.4, (n[inh]@(s.Rh*np.where(p[inh, :1] >= 0, 1, 1)))[:, 1]) if False else None
            # back-of-hand normal in hand space: mirror the normal for right-hand points
            nn = n[inh].copy(); nn[:, 0] *= np.where(p[inh, 0] >= 0, 1, -1); nh = nn@s.Rh; palm = ss(.15, -.55, nh[:, 1])
            pl = np.clip(palm, 0, 1)*(.55+.45*d)                                                      # palms and the palm side of the fingers are lighter
            Cq = C[inh]; Cq = Cq+(t*V(2.2, 2.0, 2.0)+V(.03, .012, .008)-Cq)*pl[:, None]*.85; C[inh] = Cq
            Hq = np.zeros(len(q)); kd = np.zeros(len(q)); nailm = np.zeros(len(q))
            for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
                J = s.hj[f]
                for i in (1, 2):                                                                  # knuckle wrinkles (back) and creases (palm)
                    c = J[i]; dirv = nrm(J[i+1]-J[i-1]); along = (q-c)@dirv; rad = length((q-c)-along[:, None]*dirv); near = gs(along/.006, 1)*ss(.016, .009, rad)
                    back = 1-palm; kd += near*back*(1.2 if i == 1 else .8)
                    Hq -= near*back*.05e-3*(np.sin(along*2600+noise(q*1000, 2.)*2)**2)
                    Hq -= gs(along/.0009, 1)*ss(.016, .009, rad)*palm*.12e-3                         # flexion crease
                c = J[0]; Hq -= gs(((q-c)@nrm(J[1]-J[0]))/.0012, 1)*ss(.018, .010, length(q-c))*palm*.10e-3
                # MCP knuckle (finger) darkening on the back
                kd += gs(length(q-J[0]-V(0, .006, 0))/.010, 1)*(1-palm)*.8
            for c, up, dr, r in s.nails:                                                          # nails
                off = q-c; a = off@dr; side_ = np.cross(dr, up); b_ = off@side_; h_ = off@up
                e = np.sqrt((a/(r*1.30))**2+(b_/r)**2); on = ss(1.05, .92, e)*ss(-.004, -.001, h_)*ss(.006, .002, np.abs(h_)); nailm = np.maximum(nailm, on)
                Hq += on*.06e-3-gs((e-1.0)/.06, 1)*ss(-.004, -.001, h_)*.08e-3
                tipw = on*ss(.55, .95, a/(r*1.3))                                                  # free edge, paler
                nailm = np.maximum(nailm, 0); kd -= on
            palm_lines = palm*(gs((q[:, 0]-.072-.25*q[:, 2]+.004*np.sin(q[:, 2]*300))/.0010, 1)*ss(-.03, -.01, q[:, 2])+gs((q[:, 0]-.058+.35*(q[:, 2]-.01))/.0010, 1)*ss(.035, .01, q[:, 2])*ss(-.035, -.02, q[:, 2])
                               +gs((np.hypot(q[:, 0]-.012, (q[:, 2]-.040)*1.3)-.042)/.0011, 1)*ss(.075, .05, q[:, 0])*(q[:, 2] > .005))
            Hq -= palm_lines*.14e-3
            Cq = C[inh]; kdk = np.clip(kd, 0, 1)*(.45+.55*d); Cq *= (1-kdk[:, None]*V(.32, .36, .38)); Cq *= (1-palm_lines[:, None]*.25)
            nc = t*V(2.6, 2.0, 1.95)+V(.10, .06, .05); Cq = Cq+(nc-Cq)*nailm[:, None]*.92; C[inh] = Cq
            H[inh] += Hq; rough[inh] = np.where(nailm > .5, .22, np.clip(rough[inh]+.06*palm+.10*np.clip(kd, 0, 1), 0, 1))
            tip = np.zeros(len(q))
            for f in ('index', 'middle', 'ring', 'pinky', 'thumb'): tip = np.maximum(tip, gs(length(q-s.hj[f][3])/.011, 1))
            C[inh] *= (1+tip[:, None]*(V(1.10, .90, .88)-1)*s.red*palm[:, None]*.5)
        return C, H, rough, ao

    def __call__(s, p, n, tri):
        q = s.hd.to_head(p); wh = ss(-175, -140, q[:, 1])*ss(-160, -110, q[:, 1]+.0*q[:, 2]); C, H, rough, ao = s.body(p, n)
        m = wh > 0
        if m.any():
            Cf, Hf, gl, pore, _ = facepaint.paint(s.F, q[m], s.hk); qq = q[m]; X = np.abs(qq[:, 0]); Y = qq[:, 1]; Z = qq[:, 2]
            fore = ss(12, 30, Y)*ss(40, 70, Z); nose = gs(np.hypot(X/14, (Y+20)/24), 1)*ss(70, 85, Z); cheek = gs(np.hypot((X-40)/20, (Y+28)/18), 1); jaw = ss(-60, -95, Y)+ss(55, 70, X)*ss(-20, -50, Y)
            lips = gs(np.hypot(X/24, (Y-s.F.mouthline(qq[:, 0]))/7), 1)*ss(65, 80, Z)
            rf = .58+.04*np.clip(jaw, 0, 1)-.14*np.maximum(fore, nose)-.04*cheek; rf = rf*(1-lips)+.34*lips; rf = np.clip(rf-.04*pore if np.ndim(pore) else rf, .28, .72)   # oily T-zone, drier cheeks and jaw, moist lips
            Cf = Cf*(1-.10)+(Cf@V(.3, .6, .1))[:, None]*.10                  # a touch less saturated: warmth comes from the light
            w = wh[m][:, None]; C[m] = C[m]*(1-w)+Cf*w; H[m] = H[m]*(1-w[:, 0])+Hf*1e-3*s.hd.s*w[:, 0]; rough[m] = rough[m]*(1-w[:, 0])+rf*w[:, 0]
        s.marks(p, q, C, H, rough)
        s.body_hair(p, C, H, rough)
        return dict(albedo=C, height=H, rough=rough, ao=ao)

    def body_hair(s, p, C, H, rough):
        """Sheet build.body_hair (0..1): chest, belly line and forearm hair, as a dark directional stipple (the texels are
        about 2 mm, so it reads as shading, not single hairs)."""
        bh = float((s.spec.get('build') or {}).get('body_hair', 0) or 0)
        if bh <= 0: return
        h_ = s.spec.get('hair') or {}; fac = h_.get('facial') if isinstance(h_.get('facial'), dict) else {}
        hc = lin(fac.get('color') or h_.get('color', '#2a1e16'))*.8; J = s.B['J']; S = s.S
        x, y, z = p[:, 0], p[:, 1], p[:, 2]; mm = p*1000.
        ych = S.P('spine3')[1]; yna = J.get('navel', S.P('spine1'))[1] if isinstance(J, dict) else S.P('spine1')[1]
        chest = gs(np.hypot(x/.10, (y-(ych-.03))/.09), 1)*ss(-.02, .04, z-S.P('spine3')[2])
        line = gs(x/.018, 1)*ss(yna-.10, yna-.02, y)*ss(ych-.02, ych-.10, y)*(z > S.P('spine1')[2])
        arm = np.zeros(len(p))
        for sd in ('L', 'R'):
            a_, b_ = S.P('forearm_'+sd), S.P('hand_'+sd); d_ = b_-a_; t_ = np.clip(((p-a_)@d_)/(d_@d_), 0, 1); r_ = length(p-a_-t_[:, None]*d_)
            arm = np.maximum(arm, ss(.10, .06, r_)*ss(.10, .35, t_)*ss(1.0, .85, t_))
        reg = np.clip(np.maximum.reduce([chest, line*.8, arm*.7]), 0, 1)*bh
        if not (reg > .01).any(): return
        streak = ss(.15, .65, noise(mm*V(1., .30, 1.), .55, 21)*.5+.5+.35*noise(mm, 1.6, 22))   # hairs lie down the body
        k_ = np.clip(reg*(.35+.65*streak), 0, 1)[:, None]*.75
        C[:] = C*(1-k_)+hc*k_; rough[:] = np.clip(rough+.12*k_[:, 0], 0, 1); H += .02e-3*k_[:, 0]*streak

    def marks(s, p, q, C, H, rough):
        """Sheet skin marks that change the surface: slate plates, broken veins."""
        for mk in s.spec.get('skin', {}).get('marks', []):
            what = str(mk.get('what', '')).lower(); where = str(mk.get('where', '')).lower()
            if 'slate' in what or 'stone' in what:
                side = -1. if 'right' in where else 1.; X = q[:, 0]*side; Y, Z = q[:, 1], q[:, 2]; mm = p*1000.
                reg = np.zeros(len(p))
                if 'temple' in where: reg = np.maximum(reg, gs(np.hypot((X-62)/16, (Y-22)/22), 1))
                if 'cheek' in where: reg = np.maximum(reg, gs(np.hypot((X-56)/17, (Y+12)/14), 1)*ss(0, 30, Z))
                if 'jaw' in where: reg = np.maximum(reg, gs(np.hypot((X-58)/16, (Y+70)/22), 1))
                if 'neck' in where: reg = np.maximum(reg, gs(np.hypot((X-42)/24, (Y+150)/48), 1)*ss(-40, -5, Z))
                if 'shoulder' in where: reg = np.maximum(reg, gs(np.hypot((X-170)/70, (Y+250)/60), 1))          # head mm: the shoulder top
                if 'upper back' in where: reg = np.maximum(reg, gs(np.hypot((X-75)/85, (Y+330)/95), 1)*ss(-30, -80, Z))
                reg = np.clip(reg*1.6+.45*noise(mm, 3.0, 11)-.25, 0, 1)
                isle = (noise(mm, 1.2, 12) > .55)*ss(.0, .15, reg+.2)*(reg < .5)            # small plates floating ahead of the edge
                plate = np.maximum(ss(.45, .6, reg), isle)
                from facepaint import fbm as _f
                cellh = np.floor((noise(mm, 1.6, 13)*.5+.5)*3)/3; edge = ss(.06, 0, np.abs(((noise(mm, 1.6, 13)*.5+.5)*3) % 1-.5)-.44)
                col = lin(mk.get('color', '#4a5560'))*(.85+.3*cellh[:, None])*(1-.0*edge[:, None])+lin('#9aa4ac')*edge[:, None]*.6
                rim = ss(.2, .45, reg)*(1-plate); C *= (1+rim[:, None]*V(.25, -.05, -.08))          # skin reddened round the edge
                C[:] = C*(1-plate[:, None])+col*plate[:, None]; H += plate*(.25e-3+.20e-3*cellh)-rim*.03e-3*np.abs(noise(mm, .3, 14)); rough[:] = rough*(1-plate)+.74*plate
            if ('spot' in what or 'mole' in what or 'papul' in what) and 'cheek' in where:   # small dark raised spots (DPN)
                rng = np.random.default_rng(17); n_ = int(mk.get('count', 6)); X, Y, Z = q[:, 0], q[:, 1], q[:, 2]
                both = 'cheekbones' in where or 'both' in where; sgn = -1. if ('right' in where and not both) else 1.
                for i in range(n_):
                    sd = (1. if i % 2 == 0 else -1.) if both else sgn
                    cx, cy = sd*rng.uniform(28, 56), rng.uniform(-16, -2)+.12*(rng.uniform(28, 56)-40); r_ = rng.uniform(.9, 1.6)
                    dd = np.hypot(X-cx, Y-cy)*(Z > 35); sp = ss(r_+.5, r_-.4, dd)*(Z > 35)
                    C *= (1-sp[:, None]*V(.55, .60, .60)); H += sp*.12e-3; rough[:] = rough*(1-sp)+.45*sp
            if 'freckle' in what and ('star' in what or 'constellation' in what):   # star-freckles: tiny dark dots in small constellations
                rng = np.random.default_rng(23); col = lin(mk.get('color', '#5a4a48')); X, Y, Z = q[:, 0], q[:, 1], q[:, 2]; dots = np.zeros(len(p))
                def stars(cx, cy, n_, spread, proj):                    # n_ constellations of 4-7 stars, joined in loose chains like star charts
                    out = []
                    for _ in range(n_):
                        x0, y0 = cx+rng.normal(0, spread), cy+rng.normal(0, spread*.7); a0 = rng.uniform(0, 6.283)
                        for k_ in range(rng.integers(3, 7)):
                            out.append((x0, y0, rng.uniform(.16, .42)*(1.6 if k_ == 0 else 1.)*(1.4 if rng.random() < .15 else 1.))); a0 += rng.normal(0, .9); st_ = rng.uniform(3., 6.5); x0 += np.cos(a0)*st_; y0 += np.sin(a0)*st_
                    return [(proj, o) for o in out]
                S_ = []
                if 'nose' in where: S_ += stars(0., -22., 1, 5., 'f')
                if 'cheek' in where:
                    for sd in (1., -1.): S_ += stars(sd*42., -18., 2, 7., 'f')
                if 'temple' in where:
                    for sd in (1., -1.): S_ += stars(sd*30., 22., 1, 6., 's' if sd > 0 else 'S')    # side view: (z, y)
                for pr, (u0, v0, r_) in S_:
                    if pr == 'f': dd = np.hypot(X-u0, Y-v0); ok = Z > 30
                    else: sd = 1. if pr == 's' else -1.; dd = np.hypot(Z-u0, Y-v0); ok = (X*sd > 45)
                    dots = np.maximum(dots, ss(r_+.30, r_-.15, dd)*ok*rng.uniform(.5, 1.))
                if 'hand' in where:                                     # backs of the hands, in the hand's own frame (mm)
                    hq_ = s.hand_space(p)*1000.; back = (hq_[:, 1] > 0)&(hq_[:, 0] > 5)&(hq_[:, 0] < 85)
                    for (u0, v0, r_) in [o for _, o in stars(45., 0., 2, 10., 'h')]:
                        dots = np.maximum(dots, ss(r_+.35, r_-.25, np.hypot(hq_[:, 0]-u0, hq_[:, 2]-v0))*back)
                dots *= np.clip(.75+.5*noise(p*1000, .6, 19), 0, 1)
                col = col*.55+(C@V(.3, .6, .1))[:, None]*V(.62, .52, .46)*.45     # warm grey-brown, soft against pale skin
                C[:] = C*(1-dots[:, None]*.55)+col*(dots[:, None]*.55); rough[:] = rough+.03*dots
            if 'vein' in what and 'temple' in where:                     # a faint blue vein at the temples, under thin skin
                X = np.abs(q[:, 0]); Y, Z = q[:, 1], q[:, 2]; path = 30.+8.*np.sin(Z*.09+1.)+3.*noise(p*1000, 4., 16)
                v_ = gs((Y-path)/1.1, 1)*ss(52, 62, X)*ss(-25, -5, Z)*ss(45, 25, Z)
                C *= (1+v_[:, None]*V(-.12, -.04, .14)*1.6)
            if 'mask' in what and ('line' in what or 'pressure' in what):          # a dive mask's pressure line: bridge and under the eyes
                X, Y, Z = q[:, 0], q[:, 1], q[:, 2]; ax_ = np.abs(X)
                yl = np.where(ax_ < 14, 4.-.02*ax_*ax_, 4.-.02*196-(ax_-14)*.55+.004*(ax_-14)**2)
                ln = gs((Y-yl)/1.3, 1)*ss(62, 48, ax_)*(Z > 30)*.6
                C *= (1+ln[:, None]*V(.05, -.06, -.06)); H -= ln*.035e-3
            if 'vein' in what and 'cheek' in where:
                X = np.abs(q[:, 0]); v_ = gs(np.hypot((X-46)/16, (q[:, 1]+20)/12), 1)*ss(.55, .85, np.abs(noise(p*1000, .9, 15)))*ss(10, 40, q[:, 2])
                C *= (1+v_[:, None]*V(.35, -.15, -.10))
