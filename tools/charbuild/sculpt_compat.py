"""The office sculpt.py helpers on top of this pipeline's mesher and decimator (no Blender)."""
import numpy as np
from fig import V, length
import mesher, qem
from sdf import Fn
def grad(f, v, e): n = np.stack([f(v+e*np.eye(3)[i])-f(v-e*np.eye(3)[i]) for i in range(3)], -1); return n/np.maximum(length(n)[:, None], 1e-9)
def fit_to(f, v, e, it=2):
    for _ in range(it): v = v-grad(f, v, e)*np.clip(f(v), -e*2, e*2)[:, None]*.85
    return v
def band_mesh(f, lo, hi, h, up=4, lip=1.25): return mesher.band_mesh(Fn(f), lo, hi, h, up=up, lip=max(lip, 1.4))
def reduce_(v, t, target, size=None, factor=.008):
    if len(t) <= target: return v, t
    w = None if size is None else (size.min()/size)**2*40+1
    a, b, _ = qem.simplify(v, t, target, weight=w, klen=1e-3); return a, b
