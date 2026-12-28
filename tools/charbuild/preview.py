"""Quick look at a mesh without a browser: flat-shaded painter's algorithm into a PNG, several views side by side."""
import numpy as np
from PIL import Image, ImageDraw

def view(v, t, yaw=0., pitch=0., size=600, center=None, span=None, light=(.4, .5, .75), color=(200, 170, 150), cols=None):
    c = (v.min(0)+v.max(0))/2 if center is None else np.asarray(center); a, b = np.radians(yaw), np.radians(pitch)
    Ry = np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]]); Rx = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]])
    q = (v-c)@Ry.T@Rx.T; sp = (np.ptp(v, 0).max()*1.05) if span is None else span; s = size/sp
    P = np.stack([size/2+q[:, 0]*s, size/2-q[:, 1]*s], 1); z = q[t].mean(1)[:, 2]
    n = np.cross(q[t[:, 1]]-q[t[:, 0]], q[t[:, 2]]-q[t[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    L = np.array(light); L = L/np.linalg.norm(L); sh = np.clip(n@L, 0, 1)*.8+.2*np.clip(n[:, 2], 0, 1)+.08
    vis = n[:, 2] > 0; order = np.argsort(z); im = Image.new('RGB', (size, size), (40, 44, 52)); d = ImageDraw.Draw(im)
    col = np.array(color, float) if cols is None else cols[t].mean(1)
    for i in order:
        if not vis[i]: continue
        cc = (col if cols is None else col[i])*sh[i]; d.polygon([tuple(P[j]) for j in t[i]], fill=tuple(np.clip(cc, 0, 255).astype(int)))
    return im
def sheet(v, t, path, views=((0, 0), (90, 0), (180, 0), (-90, 0)), size=500, **k):
    ims = [view(v, t, a, b, size, **k) for a, b in views]; W = Image.new('RGB', (size*len(ims), size)); [W.paste(im, (i*size, 0)) for i, im in enumerate(ims)]; W.save(path); return path
