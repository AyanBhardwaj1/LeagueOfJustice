"""Writes assets/fighters/<id>/model.bin + model.json (layout in FORMAT.md)."""
import json, os, struct
import numpy as np

STRIDE = 32
VT = np.dtype([('p', '<u2', 3), ('mat', 'u1'), ('ts', 'i1'), ('n', '<i2', 2), ('t', '<i2', 2), ('uv', '<u2', 2), ('b', 'u1', 4), ('w', 'u1', 4), ('x', 'u1', 4)])
assert VT.itemsize == STRIDE

def oct_enc(n):
    n = n/np.maximum(np.abs(n).sum(1, keepdims=True), 1e-12); q = n[:, :2].copy(); neg = n[:, 2] < 0
    q[neg] = (1-np.abs(n[neg][:, [1, 0]]))*np.where(n[neg][:, :2] >= 0, 1, -1)
    return np.clip(np.round(q*32767), -32767, 32767).astype(np.int16)

def quat(R):
    m = R; tr = m[0, 0]+m[1, 1]+m[2, 2]
    if tr > 0: s = np.sqrt(tr+1)*2; q = [(m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s, s/4]
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]: s = np.sqrt(1+m[0, 0]-m[1, 1]-m[2, 2])*2; q = [s/4, (m[0, 1]+m[1, 0])/s, (m[0, 2]+m[2, 0])/s, (m[2, 1]-m[1, 2])/s]
    elif m[1, 1] > m[2, 2]: s = np.sqrt(1+m[1, 1]-m[0, 0]-m[2, 2])*2; q = [(m[0, 1]+m[1, 0])/s, s/4, (m[1, 2]+m[2, 1])/s, (m[0, 2]-m[2, 0])/s]
    else: s = np.sqrt(1+m[2, 2]-m[0, 0]-m[1, 1])*2; q = [(m[0, 2]+m[2, 0])/s, (m[1, 2]+m[2, 1])/s, s/4, (m[1, 0]-m[0, 1])/s]
    q = np.array(q); return (q/np.linalg.norm(q)).tolist()

class Mesh:
    """Accumulates parts (one material each) into one vertex/index set for one LOD."""
    def __init__(s): s.parts = []
    def add(s, mat, v, t, n, W_idx, W_w, uv=None, tan=None, tsign=None, extra=None):
        k = len(v); s.parts.append(dict(mat=mat, v=np.asarray(v, float), t=np.asarray(t, int), n=np.asarray(n, float), bi=np.asarray(W_idx), bw=np.asarray(W_w, float),
                       uv=np.zeros((k, 2)) if uv is None else np.asarray(uv, float), tan=np.tile([1., 0, 0], (k, 1)) if tan is None else np.asarray(tan, float),
                       ts=np.ones(k) if tsign is None else np.asarray(tsign, float), x=np.zeros((k, 4)) if extra is None else np.asarray(extra, float)))
    def tris(s): return sum(len(p['t']) for p in s.parts)

def write(path_dir, model_id, lods, skel, materials, textures, meta):
    os.makedirs(path_dir, exist_ok=True); allv = np.concatenate([p['v'] for L in lods for p in L.parts]); lo = allv.min(0)-1e-4; hi = allv.max(0)+1e-4
    for L in lods:                                                 # one stray vertex km away would smear the whole u16-quantized model
        for p in L.parts:
            bad = ~np.isfinite(p['v']).all(1) | (np.abs(p['v']) > 6.).any(1)
            if bad.any(): raise ValueError(f"pack: material {p['mat']} has {int(bad.sum())} vertices outside the 6 m box (e.g. {p['v'][bad][0].tolist()}): a broken part field")
    blob = bytearray(); jl = []
    for L in lods:
        parts = sorted(L.parts, key=lambda p: p['mat']); nv = sum(len(p['v']) for p in parts); a = np.zeros(nv, VT); o = 0; idx = []; subs = []; io = 0
        for p in parts:
            k = len(p['v']); sl = slice(o, o+k)
            a['p'][sl] = np.round((p['v']-lo)/(hi-lo)*65535); a['mat'][sl] = p['mat']; a['ts'][sl] = np.where(p['ts'] < 0, -127, 127)
            a['n'][sl] = oct_enc(p['n']); a['t'][sl] = oct_enc(p['tan']); a['uv'][sl] = np.round(np.clip(p['uv'], 0, 1)*65535)
            bi = np.zeros((k, 4), int); bw = np.zeros((k, 4)); c = min(4, p['bi'].shape[1]) if p['bi'].ndim == 2 else 1
            if p['bi'].ndim == 1: bi[:, 0] = p['bi']; bw[:, 0] = 1
            else: bi[:, :c] = p['bi'][:, :c]; bw[:, :c] = p['bw'][:, :c]
            q = np.round(bw/np.maximum(bw.sum(1, keepdims=True), 1e-9)*255).astype(int); q[np.arange(k), q.argmax(1)] += 255-q.sum(1)
            a['b'][sl] = bi; a['w'][sl] = q; a['x'][sl] = np.round(np.clip(p['x'], 0, 1)*255)
            tt = p['t']+o; idx.append(tt.ravel())
            if subs and subs[-1]['material'] == p['mat']: subs[-1]['count'] += tt.size
            else: subs.append(dict(material=int(p['mat']), first=io, count=int(tt.size)))
            io += tt.size; o += k
        I = np.concatenate(idx); wide = nv > 65535; I = I.astype('<u4' if wide else '<u2')
        while len(blob) % 4: blob.append(0)
        vo = len(blob); blob += a.tobytes();
        while len(blob) % 4: blob.append(0)
        ix = len(blob); blob += I.tobytes()
        jl.append(dict(vertexOffset=vo, vertexCount=int(nv), indexOffset=ix, indexCount=int(I.size), indexType='uint32' if wide else 'uint16', triangles=int(I.size//3), submeshes=subs))
    with open(os.path.join(path_dir, 'model.bin'), 'wb') as fh: fh.write(bytes(blob))
    bones = [dict(name=n, parent=int(skel.parent[i]), pos=[round(float(x), 6) for x in skel.pos[i]], rot=[round(x, 6) for x in quat(skel.rot[i])]) for i, n in enumerate(skel.names)]
    js = dict(format='loj-fighter', version=1, id=model_id, stride=STRIDE, box=dict(lo=[round(float(x), 6) for x in lo], hi=[round(float(x), 6) for x in hi]),
              bones=bones, lods=jl, materials=materials, textures=textures, **meta)
    with open(os.path.join(path_dir, 'model.json'), 'w') as fh: json.dump(js, fh, indent=1)
    return js
