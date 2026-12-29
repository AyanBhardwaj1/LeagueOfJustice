"""Meridian, costume A: the built-in costume (costume.build_meridian: neoprene vest and leggings, oxblood harness, nacre
sternum plate, brass fittings, the rescue tank, rope coil, bracer, dive knife), meshed finer, with a richer paint on top
of costume.painter_meridian: worn brass buckles, a pitted rust-and-pearl tank, rubberised knee pads with a ribbed grip.
Body metres, +x is her LEFT. See ../COSTUMES.md."""
import numpy as np
import costume as CO
from costume import lin
from sdf import V, ss, gs, length
from facepaint import noise, fbm

MORE = dict(vest=5200, legs=3800, boots=2200, harness=4400, plate=900, bezel=700, metal=1000, tank=1900, rope=2100, bracer=1500, knife=800)


class _thick:
    def __init__(s, g, d): s.g, s.d = g, d
    def __call__(s, p): return s.g(p)-s.d
    def __getattr__(s, a): return getattr(s.g, a)


def build(B, S, spec):
    parts, regions, info = CO.build_meridian(B, S, spec)
    for P in parts:
        if P.name in MORE: P.tris = MORE[P.name]
        if P.name in ('vest', 'legs'): P.h = min(P.h, .0018)
        if P.name in ('metal', 'bezel'): P.h = min(P.h, .0007)
        if P.name in ('harness', 'rope'):                  # a touch thicker and finer: thin straps fold into shards when decimated
            g = P.field; P.field = _thick(g, .0012); P.h = min(P.h, .0010)
    info['_f'] = B['field']
    return parts, regions, info


def painter(spec, info, body):
    inner = CO.painter_meridian(spec, info, body)
    f = body.f if hasattr(body, 'f') else body
    brass = lin('#b08040'); patina = lin('#4f5a3c'); rust = lin('#7a3a1e'); rust2 = lin('#a0582c'); pearl = lin('#e8dccb'); pad = lin('#2c2d2e')
    a, b, ax = info['tank']; L = float(np.linalg.norm(b-a))

    def paint(P, N, mat, part):
        out = inner(P, N, mat, part); C, H, R, AO = out['albedo'].copy(), out['height'].copy(), out['rough'].copy(), np.asarray(out['ao'], float).copy()
        if np.ndim(AO) == 0: AO = np.ones(len(P))
        mm = P*1000.
        for nm in np.unique(part):
            m = part == nm; p = P[m]; q = mm[m]; nn = N[m]
            if nm in ('metal', 'bezel'):                     # buckles and rings: polished where hands and straps rub, dark brass and verdigris in the recesses
                g = fbm(q, 6.); edge = np.clip(.5+1.4*noise(q, 1.4, 31), 0, 1); up = ss(-.2, .8, nn[:, 1])
                c = brass*(.70+.35*edge[:, None])*(1+.10*g[:, None]); grime = np.clip(.35-g*1.2, 0, 1)*(1-edge)
                c = c*(1-grime[:, None])+patina*grime[:, None]*.6
                C[m] = c; R[m] = .22+.30*(1-edge)+.15*grime; H[m] = .006e-3*noise(q, .6, 32); AO[m] *= .80+.20*up
            elif nm == 'plate':                                # nacre: growth rings, an angle-dependent pink-green-blue sheen, a darker worn rim
                pc, n0, Rp = info['plate']; lq = (p-pc)@Rp; rr = np.hypot(lq[:, 0]/.055, lq[:, 1]/.040)
                behind = ss(-.0005, -.0025, (p-pc)@n0)
                grow = .5+.5*np.sin(rr*38.+fbm(q, 6.)*3.); ang = np.clip(nn@n0, -1, 1)
                irid = np.stack([.5+.5*np.cos(6.*ang+grow*2.), .5+.5*np.cos(6.*ang+2.1+grow*2.), .5+.5*np.cos(6.*ang+4.2+grow*2.)], 1)
                c = pearl*(.50+.14*grow[:, None]-.16*ss(.6, 1., rr)[:, None])+irid*.10
                rim = ss(.82, .98, rr); c = c*(1-.55*rim[:, None])
                c = c*(1-behind[:, None])+C[m]*behind[:, None]
                C[m] = c; H[m] = (.012e-3*grow-.05e-3*rim)*(1-behind); R[m] = np.where(behind > .5, R[m], .18+.10*rim)
            elif nm == 'tank':                                 # rust-and-pearl: pitted rust, a chipped pearl band, rust streaks running down from the rivets
                t = ((p-a)@ax)/L; band = ss(.30, .33, t)*ss(.72, .69, t)
                pit = np.clip(fbm(q, 4.)*1.6, 0, 1); streak = np.clip(noise(np.c_[q[:, 0], q[:, 1]*.12, q[:, 2]], 2.5, 33)*1.5, 0, 1)
                base = rust*(1-.4*pit[:, None])+rust2*.4*pit[:, None]; base = base*(1-.25*streak[:, None])
                chip = np.clip(fbm(q, 10.)*2.2-.4, 0, 1); pb = band*(1-chip)
                c = base*(1-pb[:, None])+pearl*(.80+.15*fbm(q, 20.)[:, None])*pb[:, None]
                ring = gs((t-.30)/.006, 1)+gs((t-.72)/.006, 1); c = c*(1-.5*ring[:, None])
                valve = t > .98; c[valve] = C[m][valve]
                C[m] = c; H[m] = -.06e-3*pit*(1-pb)+.02e-3*pb-.10e-3*ring; R[m] = np.where(valve, R[m], .30*pb+(.70+.15*pit)*(1-pb))
            elif nm == 'legs':                                 # knee pads: rubberised, a ribbed grip, scuffed pale at the front
                knee = np.clip((f(p)-.0026)/.0025, 0, 1)
                if knee.any():
                    rib = np.sin(p[:, 1]*2*np.pi/.007)**2; scuff = np.clip(fbm(q, 8.)*1.8-.2, 0, 1)*ss(0, .8, nn[:, 2])
                    c = pad*(1+.10*fbm(q, 30.)[:, None])*(1-.20*rib[:, None])+lin('#6a6560')*.35*scuff[:, None]
                    C[m] = C[m]*(1-knee[:, None])+c*knee[:, None]; H[m] = H[m]*(1-knee)+knee*(.12e-3*rib-.02e-3*scuff); R[m] = R[m]*(1-knee)+knee*(.86-.10*scuff)
        out.update(albedo=np.clip(C, 0, 1), height=H, rough=np.clip(R, .05, 1), ao=np.clip(AO, 0, 1))
        return out
    return paint
