"""Meshing helpers shared by the people: a narrow-band marching cubes, and decimation that keeps detail where it is wanted."""
import numpy as np
from skimage import measure
from figure import V, length

def band_mesh(f, lo, hi, h, up=4, lip=1.25):
    """Marching cubes at step h, sampling f only close to the surface, so fine steps stay cheap."""
    lo, hi = V(*lo), V(*hi); H = h*up; n = np.ceil((hi-lo)/H).astype(int)+1; ax = [lo[i]+np.arange(n[i])*H for i in range(3)]; C = np.empty(n, np.float32); Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
    for i, x in enumerate(ax[0]): C[i] = f(np.stack([np.full_like(Y, x), Y, Z], -1))
    ii = [np.minimum((np.arange((k-1)*up+1)+up//2)//up, k-1) for k in n]; g = np.ix_(*ii); vol = C[g]; near = (np.abs(C) < H*lip)[g]
    idx = np.argwhere(near)
    for i in range(0, len(idx), 400000): q = idx[i:i+400000]; vol[q[:, 0], q[:, 1], q[:, 2]] = f(lo+q*h)
    v, t, *_ = measure.marching_cubes(vol, 0, spacing=(h,)*3); v = v+lo; j = np.arange(0, len(t), max(1, len(t)//200)); a, b, c = v[t[j]].transpose(1, 0, 2); out = (np.cross(b-a, c-a)*grad(f, a, h*.5)).sum() > 0; return v, (t if out else t[:, ::-1])
def grad(f, v, e): n = np.stack([f(v+e*np.eye(3)[i])-f(v-e*np.eye(3)[i]) for i in range(3)], -1); return n/np.maximum(length(n)[:, None], 1e-9)
def fit_to(f, v, e, it=2):
    for _ in range(it): v = v-grad(f, v, e)*np.clip(f(v), -e*2, e*2)[:, None]*.85
    return v
def reduce_(v, t, target, size=None, factor=.008):
    """Quadric decimation with Blender. size: wanted edge length per vertex, so faces can be fine at the eyes and coarse under the hair."""
    if len(t) <= target: return v, t
    import bpy
    me = bpy.data.meshes.new('d'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = target/len(t)
    if size is not None:
        g = o.vertex_groups.new(name='k'); q = np.round((1-size.min()/size)*40).astype(int)
        for i in range(41): j = np.where(q == i)[0]; len(j) and g.add(j.tolist(), i/40, 'REPLACE')
        m.vertex_group = 'k'; m.vertex_group_factor = factor
    g = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); g.calc_loop_triangles(); a = np.empty(len(g.vertices)*3); g.vertices.foreach_get('co', a); b = np.empty(len(g.loop_triangles)*3, np.int32); g.loop_triangles.foreach_get('vertices', b)
    bpy.data.objects.remove(o); return a.reshape(-1, 3), b.reshape(-1, 3)
