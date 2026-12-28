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
        hc = lin(spec.get('hair', {}).get('color', '#140e0c')); s.hk.setdefault('hair', tuple(hc)); bc = lin(spec.get('face', {}).get('brows', {}).get('color', '#120c0a')) if isinstance(spec.get('face', {}).get('brows', {}), dict) else hc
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
        rough = np.full(len(p), .46); ao = np.ones(len(p))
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
            rf = .50+.05*np.clip(jaw, 0, 1)-.15*np.maximum(fore, nose)-.05*cheek; rf = rf*(1-lips)+.30*lips; rf = np.clip(rf-.04*pore if np.ndim(pore) else rf, .25, .7)
            Cf = Cf*(1-.10)+(Cf@V(.3, .6, .1))[:, None]*.10                  # a touch less saturated: warmth comes from the light
            w = wh[m][:, None]; C[m] = C[m]*(1-w)+Cf*w; H[m] = H[m]*(1-w[:, 0])+Hf*1e-3*s.hd.s*w[:, 0]; rough[m] = rough[m]*(1-w[:, 0])+rf*w[:, 0]
        return dict(albedo=C, height=H, rough=rough, ao=ao)
