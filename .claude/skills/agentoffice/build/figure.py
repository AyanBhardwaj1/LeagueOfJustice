"""Sculpts people out of signed distance fields: smooth, closed, skinnable meshes with no scanned or downloaded data.

Axes: x = the figure's left-to-right as you face the same way it does (+x is its left hand), y up, z forward. Metres.
"""
import numpy as np
from skimage import measure

V = lambda *a: np.array(a, np.float64)
def length(p): return np.sqrt((p*p).sum(-1))
def sphere(c, r): c = V(*c); return lambda p: length(p-c)-r
def ellipsoid(c, r, rot=None):
    c, r = V(*c), V(*r); R = None if rot is None else rot_m(rot)
    def f(p):
        q = p-c
        if R is not None: q = q@R
        k0 = length(q/r); k1 = length(q/(r*r)); return k0*(k0-1)/np.maximum(k1, 1e-9)
    return f
def rot_m(e):
    a, b, c = e; ca, sa, cb, sb, cc, sc = np.cos(a), np.sin(a), np.cos(b), np.sin(b), np.cos(c), np.sin(c)
    return np.array([[cb*cc, sa*sb*cc-ca*sc, ca*sb*cc+sa*sc], [cb*sc, sa*sb*sc+ca*cc, ca*sb*sc-sa*cc], [-sb, sa*cb, ca*cb]])
def cone(a, b, ra, rb=None):
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; d = b-a; L2 = d@d
    def f(p): t = np.clip(((p-a)@d)/L2, 0, 1)[..., None]; return length(p-a-d*t)-(ra+(rb-ra)*t[..., 0])
    return f
def rbox(c, h, r, rot=None):
    c, h = V(*c), V(*h); R = None if rot is None else rot_m(rot)
    def f(p):
        q = p-c
        if R is not None: q = q@R
        q = np.abs(q)-(h-r); return length(np.maximum(q, 0))+np.minimum(q.max(-1), 0)-r
    return f
def smin(a, b, k): h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b)-h*h*k*.25
def union(*fs, k=.02):
    def f(p):
        d = fs[0](p)
        for g in fs[1:]: d = smin(d, g(p), k)
        return d
    return f
def cut(f, g, k=.01): return lambda p: -smin(-f(p), g(p), k)
def both(f, g, k=.01): return lambda p: -smin(-f(p), -g(p), k)
def grow(f, r): return lambda p: f(p)-r
def disp(f, h): return lambda p: f(p)-h(p)
def half(n, d): n = V(*n); n = n/np.linalg.norm(n); return lambda p: p@n-d

def mesh(f, lo, hi, step):
    """Marching cubes, evaluated in slabs to keep memory low. Returns verts, faces."""
    ax = [np.arange(l, h+step, step) for l, h in zip(lo, hi)]; vol = np.empty([len(a) for a in ax], np.float32)
    Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
    for i, x in enumerate(ax[0]): vol[i] = f(np.stack([np.full_like(Y, x), Y, Z], -1))
    v, t, *_ = measure.marching_cubes(vol, 0, spacing=(step,)*3); return v+np.array([a[0] for a in ax]), t[:, ::-1]

def normals(f, v, e=.0015):
    n = np.stack([f(v+e*np.eye(3)[i])-f(v-e*np.eye(3)[i]) for i in range(3)], -1); return n/np.maximum(length(n)[:, None], 1e-9)
def snap(f, v, it=3):
    for _ in range(it): v = v-normals(f, v)*f(v)[:, None]*.9
    return v
def decimate(v, t, target):
    """Quadric decimation using Blender's modifier."""
    if len(t) <= target: return v, t
    import bpy
    me = bpy.data.meshes.new('d'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target/len(t); g = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); g.calc_loop_triangles()
    V_ = np.empty(len(g.vertices)*3); g.vertices.foreach_get('co', V_); T_ = np.empty(len(g.loop_triangles)*3, np.int32); g.loop_triangles.foreach_get('vertices', T_)
    bpy.data.objects.remove(o); return V_.reshape(-1, 3), T_.reshape(-1, 3)
def tube(pts, r, seg=8, closed=False):
    pts = np.array(pts, float); n = len(pts); v, t = [], []
    for i in range(n):
        d = pts[(i+1) % n]-pts[i-1] if closed else pts[min(i+1, n-1)]-pts[max(i-1, 0)]; d /= np.linalg.norm(d)
        u = np.cross(d, V(0, 1, 0) if abs(d[1]) < .9 else V(1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); rr = r[i] if np.ndim(r) else r
        v += [pts[i]+(u*np.cos(a)+w*np.sin(a))*rr for a in np.arange(seg)*2*np.pi/seg]
    for i in range(n if closed else n-1):
        for k in range(seg): a, b, c, d = i*seg+k, i*seg+(k+1) % seg, ((i+1) % n)*seg+(k+1) % seg, ((i+1) % n)*seg+k; t += [(a, c, b), (a, d, c)]
    v = np.array(v); c = np.repeat(pts, seg, 0); return v, np.array(t), (v-c)/np.maximum(length(v-c)[:, None], 1e-9)
