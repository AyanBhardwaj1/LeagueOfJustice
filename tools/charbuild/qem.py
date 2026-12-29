"""Python side of native/qem.c: weighted quadric decimation. Compiles the C file on first use into ~/.cache/charbuild."""
import ctypes, hashlib, os, subprocess
import numpy as np

_HERE = os.path.dirname(os.path.abspath(__file__))
_lib = None

def _load():
    global _lib
    if _lib is not None: return _lib
    src = os.path.join(_HERE, 'native', 'qem.c'); h = hashlib.sha1(open(src, 'rb').read()).hexdigest()[:12]
    d = os.path.join(os.path.expanduser('~'), '.cache', 'charbuild'); os.makedirs(d, exist_ok=True); so = os.path.join(d, f'libqem_{h}.so')
    if not os.path.exists(so): subprocess.check_call(['cc', '-O2', '-shared', '-fPIC', src, '-o', so, '-lm'])
    L = ctypes.CDLL(so); P = np.ctypeslib.ndpointer
    L.qem_simplify.restype = ctypes.c_int
    L.qem_simplify.argtypes = [ctypes.c_int, P(np.float64, flags='C'), ctypes.c_int, P(np.int32, flags='C'), P(np.float64, flags='C'), P(np.uint8, flags='C'),
                               ctypes.c_int, ctypes.c_double, P(np.float64, flags='C'), P(np.int32, flags='C'), P(np.int32, flags='C'), ctypes.POINTER(ctypes.c_int)]
    L.qem_shape.restype = None; L.qem_shape.argtypes = [ctypes.c_double]
    _lib = L; return L

def simplify(v, t, target, weight=None, lock=None, klen=2e-4, even=3.0):
    """Decimate to about `target` triangles. weight: per-vertex error multiplier (>= 1 keeps more detail).
    lock: vertices that must not move. klen: edge-length term that keeps triangles even on flat skin.
    even: no collapse may make an edge longer than this many even-triangle edges at the target count (0: no limit);
    with flip and sliver limits it is relaxed in steps when the target can't be met otherwise.
    Returns new verts, tris, and for each new vertex the index of the input vertex it came from."""
    v = np.ascontiguousarray(v, np.float64); t = np.ascontiguousarray(t, np.int32); n = len(v)
    w = np.ascontiguousarray(np.ones(n) if weight is None else weight, np.float64); lk = np.ascontiguousarray(np.zeros(n, np.uint8) if lock is None else lock.astype(np.uint8))
    ov = np.empty((n, 3)); ot = np.empty((len(t), 3), np.int32); om = np.empty(n, np.int32); onv = ctypes.c_int(0)
    L = _load(); L.qem_shape(float(even)); m = L.qem_simplify(n, v, len(t), t, w, lk, int(target), float(klen), ov, ot, om, ctypes.byref(onv))
    k = onv.value; return ov[:k].copy(), ot[:m].copy(), om[:k].copy()
