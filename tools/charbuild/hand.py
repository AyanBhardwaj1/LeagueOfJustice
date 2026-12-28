"""One left hand, relaxed and a little open (the bind pose for fists and open hands alike). Metres, hand space: origin at the
wrist joint, +x toward the fingers, +y the back of the hand, +z the thumb side. The right hand is the mirror image.

Returns the field and the joints the rig needs (each finger: MCP, PIP, DIP, tip; thumb: CMC, MCP, IP, tip), plus the nail
centres and normals for the painter."""
import numpy as np
from sdf import V, Union, Capsule, Ellipsoid, Sphere, RBox, Cut, nrm, rot_m, length

FINGERS = ('index', 'middle', 'ring', 'pinky')
def _rz(a):  # flexion about +z bends +x toward -y (the palm)
    c, s = np.cos(np.radians(-a)), np.sin(np.radians(-a)); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def _ry(a): c, s = np.cos(np.radians(a)), np.sin(np.radians(a)); return np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]])

def hand(L=.190, width=1., curl=1., spread=1., girth=1., female=True):
    """L: hand length, wrist crease to the middle fingertip."""
    k = L/.190; w = width; g = girth*k
    mcp = {'index': V(.093, .0005, .0255*w), 'middle': V(.097, .0012, .0075*w), 'ring': V(.0925, .0005, -.0105*w), 'pinky': V(.0835, -.0015, -.0265*w)}
    segs = {'index': (.043, .025, .0205), 'middle': (.047, .0285, .0215), 'ring': (.0445, .0275, .021), 'pinky': (.0345, .0205, .019)}
    rad = {'index': (.0090, .0081, .0072), 'middle': (.0093, .0084, .0075), 'ring': (.0087, .0079, .0070), 'pinky': (.0076, .0069, .0062)}
    bend = {'index': (12, 18, 9), 'middle': (15, 22, 10), 'ring': (18, 26, 12), 'pinky': (22, 30, 14)}
    fan = {'index': 7, 'middle': 1, 'ring': -6, 'pinky': -14}
    parts = []; J = {}; nails = []
    # metacarpals fan from the wrist; the palm is their smooth hull with pads on the palm side
    base = {'index': V(.012, .002, .013*w), 'middle': V(.010, .003, .003*w), 'ring': V(.012, .002, -.007*w), 'pinky': V(.016, 0, -.016*w)}
    for f in FINGERS:
        a = base[f]*k; b = mcp[f]*k; parts.append(Capsule(a, b-V(.004, 0, 0)*k, .0115*g, .0098*g))
    parts.append(RBox(V(.050, -.0015, -.001)*k, V(.040, .0085, .029*w)*k, .0075*k, (0, 0, 0)))
    parts.append(Ellipsoid(V(.010, -.0015, 0)*k, V(.020, .0125, .0245*w)*k))                                   # the wrist end of the palm
    parts.append(Ellipsoid(V(.036, -.0105, .021*w)*k, V(.027, .0115, .0165)*k, (0, .55, -.15)))             # thenar
    parts.append(Ellipsoid(V(.046, -.0095, -.023*w)*k, V(.036, .0095, .0115)*k, (0, .08, 0)))               # hypothenar
    parts.append(Ellipsoid(V(.082, -.0085, -.001*w)*k, V(.0125, .0075, .037*w)*k, (0, 0, 0)))               # pads under the knuckles
    for f in FINGERS:
        p = mcp[f]*k; R = _ry(fan[f]*spread); pts = [p]; L3 = np.array(segs[f])*k; r3 = np.array(rad[f])*g; ang = 0
        for i in range(3):
            ang += bend[f][i]*curl; d = R@_rz(ang)@V(1, 0, 0); pts.append(pts[-1]+d*L3[i])
        J[f] = [q.copy() for q in pts]
        # knuckle head on the back of the hand
        parts.append(Sphere(p+V(-.002, .0035, 0)*k, r3[0]*1.08))
        chain = [Capsule(pts[0], pts[1], r3[0], r3[1]*.96), Sphere(pts[1], r3[1]*.99), Capsule(pts[1], pts[2], r3[1]*.95, r3[2]*.98), Sphere(pts[2], r3[2]*.97),
                 Capsule(pts[2], pts[3]-(pts[3]-pts[2])*.30, r3[2]*.98, r3[2]*.90)]
        dt = nrm(pts[3]-pts[2]); up = R@_rz(ang)@V(0, 1, 0); side = np.cross(dt, up)
        # fingertip: an ellipsoid aligned with the last bone, flatter on the nail side
        Rt = np.stack([dt, up, side], 1); chain.append(Ellipsoid(pts[3]-dt*r3[2]*.95-up*r3[2]*.08, (r3[2]*1.05, r3[2]*.86, r3[2]*.97), Rt))
        for i in range(3):                                                                                     # pads: fleshier on the palm side
            a, b = pts[i], pts[i+1]; di = nrm(b-a); ui = R@_rz(sum(bend[f][:i+1])*curl)@V(0, 1, 0); si = np.cross(di, ui); Ri = np.stack([di, ui, si], 1)
            chain.append(Ellipsoid((a+b)/2-ui*r3[i]*.32+di*(.08 if i == 2 else 0)*L3[i], (L3[i]*.40, r3[i]*.72, r3[i]*.86), Ri))
        parts.append(Union(chain, k=.0032*k))
        nails.append((pts[3]-dt*r3[2]*1.25+up*r3[2]*.78, up, dt, r3[2]*.80))
    # thumb: metacarpal from the base of the palm, turned so its nail faces outward
    cmc = V(.020, -.0065, .019*w)*k; d1 = nrm(V(.70, -.42, .58)); L1, L2, L3 = .044*k, .032*k, .0285*k
    up0 = nrm(np.cross(d1, V(0, -1, 0)))                           # thumb's own 'back' direction
    m1 = cmc+d1*L1; ax = nrm(np.cross(d1, up0));
    def rot(v, axis, deg): a = np.radians(deg); axis = nrm(axis); return v*np.cos(a)+np.cross(axis, v)*np.sin(a)+axis*(axis@v)*(1-np.cos(a))
    d2 = rot(d1, ax, 14*curl); d2 = rot(d2, V(0, 1, 0), 10); m2 = m1+d2*L2; d3 = rot(d2, ax, 18*curl); m3 = m2+d3*L3; u3 = nrm(np.cross(ax, d3))
    u3 = u3 if u3@up0 > 0 else -u3
    J['thumb'] = [cmc, m1, m2, m3]
    th = [Capsule(cmc, m1, .0128*g, .0106*g), Sphere(m1, .0106*g), Capsule(m1, m2, .0101*g, .0096*g), Sphere(m2, .0095*g), Capsule(m2, m3-d3*.011*k, .0097*g, .0090*g)]
    s3 = np.cross(d3, u3); th.append(Ellipsoid(m3-d3*.0098*g, (.0102*g, .0084*g, .0099*g), np.stack([d3, u3, s3], 1)))
    th.append(Ellipsoid((m1+m2)/2-u3*.0035*g, (L2*.42, .0072*g, .0092*g), np.stack([d2, u3, np.cross(d2, u3)], 1)))
    th.append(Ellipsoid((m2+m3)/2-u3*.0032*g, (L3*.40, .0068*g, .0090*g), np.stack([d3, u3, s3], 1)))
    parts.append(Union(th, k=.0035*k)); nails.append((m3-d3*.0115*g+u3*.0083*g, u3, d3, .0085*g))
    # web between thumb and index
    parts.append(Ellipsoid((cmc+m1)/2*0+V(.052, -.003, .030*w)*k, (.020*k, .0055*k, .010*k), (0, .35, 0)))
    # back of the hand: soft tendons
    for f in FINGERS: parts.append(Capsule(V(.020, .0085, base[f][2]*.6/k)*k, mcp[f]*k+V(-.010, .0080, 0)*k, .0022*k, .0026*k))
    field = Union(parts, k=.0070*k)
    return field, J, nails
