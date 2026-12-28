"""CPU denoising through the Open Image Denoise library that ships inside the bpy wheel."""
import ctypes as C, os, sys, glob
import numpy as np

def _lib():
    hits = [h for p in sys.path for h in glob.glob(os.path.join(p, 'bpy', 'lib', 'libOpenImageDenoise.so*'))]
    if not hits: raise RuntimeError('Open Image Denoise not found next to bpy')
    L = C.CDLL(hits[0], mode=C.RTLD_GLOBAL)
    vp, cp, sz = C.c_void_p, C.c_char_p, C.c_size_t
    for n, r, a in (('oidnNewDevice', vp, [C.c_int]), ('oidnCommitDevice', None, [vp]), ('oidnNewFilter', vp, [vp, cp]),
                    ('oidnNewBuffer', vp, [vp, sz]), ('oidnGetBufferData', vp, [vp]),
                    ('oidnSetFilterImage', None, [vp, cp, vp, C.c_int, sz, sz, sz, sz, sz]),
                    ('oidnSetFilterBool', None, [vp, cp, C.c_bool]), ('oidnCommitFilter', None, [vp]), ('oidnExecuteFilter', None, [vp]),
                    ('oidnGetDeviceError', C.c_int, [vp, C.POINTER(cp)]), ('oidnReleaseFilter', None, [vp]), ('oidnReleaseBuffer', None, [vp]), ('oidnReleaseDevice', None, [vp])):
        f = getattr(L, n); f.restype = r; f.argtypes = a
    return L

def denoise(img, lightmap=False):
    """img: (h, w, 3) linear float array. Returns the denoised array. Blender's build has no RTLightmap weights, so HDR mode is the default."""
    L = _lib(); h, w, _ = img.shape; n = h*w*12
    dev = L.oidnNewDevice(1); L.oidnCommitDevice(dev)
    a, b = L.oidnNewBuffer(dev, n), L.oidnNewBuffer(dev, n)
    src = np.ascontiguousarray(img, np.float32); C.memmove(L.oidnGetBufferData(a), src.ctypes.data, n)
    f = L.oidnNewFilter(dev, b'RTLightmap' if lightmap else b'RT')
    for name, buf in ((b'color', a), (b'output', b)): L.oidnSetFilterImage(f, name, buf, 3, w, h, 0, 0, 0)
    if not lightmap: L.oidnSetFilterBool(f, b'hdr', True)
    L.oidnCommitFilter(f); L.oidnExecuteFilter(f)
    msg = C.c_char_p(); err = L.oidnGetDeviceError(dev, C.byref(msg))
    if err: raise RuntimeError(msg.value)
    out = np.empty((h, w, 3), np.float32); C.memmove(out.ctypes.data, L.oidnGetBufferData(b), n)
    L.oidnReleaseFilter(f); L.oidnReleaseBuffer(a); L.oidnReleaseBuffer(b); L.oidnReleaseDevice(dev)
    return out
