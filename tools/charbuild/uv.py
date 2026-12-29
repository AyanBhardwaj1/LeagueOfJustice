"""UV atlases without an artist: triangles are grouped by the bone they belong to and by which of that bone's six axis directions
they face, each connected group is a chart, a chart is projected flat on its own plane, and the charts are packed on shelves.
Every texture is baked from 3D functions afterwards, so chart seams carry no colour seams, only filtering at edges (padded)."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

def _tri_adj(t):
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.sort(e, 1); f = np.tile(np.arange(len(t)), 3)
    k = e[:, 0].astype(np.int64)*(1 << 32)+e[:, 1]; o = np.argsort(k); k, f = k[o], f[o]; same = k[1:] == k[:-1]
    return f[:-1][same], f[1:][same]

def make_charts(v, t, tri_region, frames, density, min_tris=24, axes=None):
    """tri_region: int per triangle; frames[r]: 3x3 columns = axes of region r; density[r]: texels per metre, relative.
    Returns per-triangle chart id and per-chart dict(axis, u, v basis, region)."""
    fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); area = np.linalg.norm(fn, axis=1)*.5; fn = fn/np.maximum(2*area[:, None], 1e-15)
    lab = np.zeros(len(t), int)
    for r in np.unique(tri_region):
        m = tri_region == r; R = frames[r]; D = np.concatenate([R.T, -R.T]); s = fn[m]@D.T
        if axes is not None and r in axes: s[:, [k for k in range(6) if k not in axes[r]]] -= 5
        lab[m] = r*6+np.argmax(s, 1)
    a, b = _tri_adj(t)
    for _ in range(6):                                                 # small groups join the neighbour they share most edges with
        same = lab[a] == lab[b]; g = coo_matrix((np.ones(same.sum()), (a[same], b[same])), shape=(len(t), len(t))); nc, cc = connected_components(g, directed=False)
        sz = np.bincount(cc, minlength=nc); small = sz[cc] < min_tris
        if not small.any(): break
        cross = (lab[a] != lab[b]) & (tri_region[a] == tri_region[b])
        for x, y in ((a, b), (b, a)):
            m = cross & small[x] & ~small[y]; lab[x[m]] = lab[y[m]]
    # a small group merged into a neighbour can face away from that chart's axis: its projection folds over the chart and two
    # places share texels (dark shards on cloth). Those triangles go back to their own best axis, as charts of their own.
    ax6 = np.zeros((len(t), 3))
    for r in np.unique(tri_region):
        m = tri_region == r; R = frames[r]; D = np.concatenate([R.T, -R.T]); ax6[m] = D[lab[m] % 6]
        own = r*6+np.argmax(fn[m]@D.T, 1); bad = (fn[m]*ax6[m]).sum(1) < .3; lab[np.where(m)[0][bad]] = own[bad]
    same = lab[a] == lab[b]; g = coo_matrix((np.ones(same.sum()), (a[same], b[same])), shape=(len(t), len(t))); nc, cc = connected_components(g, directed=False)
    charts = []
    for c in range(nc):
        m = cc == c; L = lab[m][0]; r, k = L//6, L % 6; R = frames[r]; ax = R[:, k % 3]*(1 if k < 3 else -1); u = R[:, (k+1) % 3]; w = np.cross(ax, u)
        charts.append(dict(axis=ax, u=u, v=w, region=r, density=density[r]))
    return cc, charts

def unwrap(v, t, chart_of_tri, charts, size=(2048, 1024), pad=6):
    """Splits vertices along chart borders, projects and packs. Returns src (old vertex index per new vertex), uv (0..1), new triangles, scale (texels/m)."""
    keys = np.stack([t.ravel(), np.repeat(chart_of_tri, 3)], 1); uk, inv = np.unique(keys, axis=0, return_inverse=True); inv = inv.ravel()
    src = uk[:, 0]; ch = uk[:, 1]; nt = inv.reshape(-1, 3); P = v[src]
    loc = np.zeros((len(src), 2)); boxes = []
    for c, C in enumerate(charts):
        m = ch == c; q = P[m]; d = C['density']; loc[m] = (C['proj'](q) if 'proj' in C else np.stack([q@C['u'], q@C['v']], 1))*d
        lo = loc[m].min(0); loc[m] -= lo; bx = loc[m].max(0)
        if bx[1] > bx[0]*1.1: loc[m] = loc[m][:, ::-1].copy(); bx = bx[::-1]      # lie tall charts down: shelves fill better
        boxes.append(bx)
    boxes = np.array(boxes); W, H = size
    def pack(s):
        order = np.argsort(-boxes[:, 1]); x = y = rowh = 0; pos = np.zeros((len(boxes), 2))
        for i in order:
            w, h = boxes[i]*s+2*pad_
            if x+w > W: x = 0; y += rowh; rowh = 0
            if w > W: return None
            pos[i] = (x+pad_, y+pad_); x += w; rowh = max(rowh, h)
        return pos if y+rowh <= H else None
    pad_ = pad
    while pack(1e-3) is None and pad_ > 1: pad_ -= 1                      # very many small charts: the gutters alone overflow, so thin them
    if pad_ < pad: print(f'  uv: {len(boxes)} charts do not fit {W}x{H} with pad {pad}; packed with pad {pad_}', flush=True)
    if pack(1e-3) is None: raise RuntimeError(f'uv: {len(boxes)} charts cannot fit in {W}x{H} even with 1 px gutters')
    lo, hi = 1e-3, 1e5
    for _ in range(50):
        mid = np.sqrt(lo*hi); (lo, hi) = (mid, hi) if pack(mid) is not None else (lo, mid)
    s = lo; pos = pack(s); uv = loc*s+pos[ch]; uv = uv/np.array([W, H])
    return src, uv, nt, s, ch

def raster(uvt, size):
    """For every texel centre, which triangle covers it and the barycentric weights. uvt: (n, 3, 2) in 0..1. -1 where empty."""
    W, H = size; tri = np.full((H, W), -1, np.int32); bary = np.zeros((H, W, 3), np.float32); q = uvt*np.array([W, H])-.5
    for i in range(len(q)):
        a, b, c = q[i]; lo = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); hi = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int)
        lo = np.maximum(lo, 0); hi = np.minimum(hi, [W-1, H-1])
        if (hi < lo).any(): continue
        d = (b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d) < 1e-12: continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]+1), np.arange(lo[1], hi[1]+1)); w1 = ((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d; w2 = ((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d; w0 = 1-w1-w2
        e = -.02; k = (w0 >= e) & (w1 >= e) & (w2 >= e)
        if not k.any(): continue
        tri[Y[k], X[k]] = i; bary[Y[k], X[k]] = np.stack([w0[k], w1[k], w2[k]], 1)
    return tri, np.clip(bary, 0, 1)/np.maximum(np.clip(bary, 0, 1).sum(-1, keepdims=True), 1e-9)

def dilate(img, mask, px=None):
    """Fills texels outside the charts from the nearest texel inside, so mipmaps never pull in background."""
    from scipy.ndimage import distance_transform_edt
    _, (iy, ix) = distance_transform_edt(~mask, return_indices=True); return img[iy, ix]
