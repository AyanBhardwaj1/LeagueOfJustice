"""Renders the sunset city panorama seen from the office windows.

Usage: python build/skyline_build.py <out.webp> [width] [samples]
Panorama: full 360 degrees across, elevation -40 to +40 degrees. Azimuth 0 is blender +X, increasing toward +Y.
"""
import bpy, bmesh, math, random, sys, os
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from oidn import denoise

out = sys.argv[1]; WID = int(sys.argv[2]) if len(sys.argv) > 2 else 2048; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 24
EL = 40.0; HEI = int(WID*2*EL/360); EYE = 230.0; SUN = Vector((.80, .55, .19)).normalized()
rnd = random.Random(21); npr = np.random.default_rng(5)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene

def facade(name, base, glass, lit, cols=16, rows=32, wfrac=.72, hfrac=.62):
    """Tiling window grid. RGB = colour, emission in a second image."""
    s = 16; h, w = rows*s, cols*s; col = np.empty((h, w, 4), np.float32); em = np.zeros((h, w, 4), np.float32); col[..., 3] = em[..., 3] = 1
    col[..., :3] = np.array(base)*(1+npr.normal(0, .03, (h, w, 1)))
    for r in range(rows):
        floorlit = npr.random() < .10
        for c in range(cols):
            y0, y1 = int(r*s+s*(1-hfrac)/2), int(r*s+s*(1+hfrac)/2); x0, x1 = int(c*s+s*(1-wfrac)/2), int(c*s+s*(1+wfrac)/2)
            col[y0:y1, x0:x1, :3] = np.array(glass)*npr.uniform(.6, 1.3)
            if npr.random() < (lit*3 if floorlit else lit):
                t = npr.random(); k = np.array([1, .62, .28]) if t < .72 else np.array([.75, .88, 1.]) if t < .92 else np.array([.3, .9, .85])
                em[y0:y1, x0:x1, :3] = k*npr.uniform(.35, 1.4)
    ims = []
    for arr, nm in ((col, name+'c'), (em, name+'e')):
        im = bpy.data.images.new(nm, w, h, float_buffer=True); im.pixels.foreach_set(arr.ravel()); ims.append(im)
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    a, e = nt.nodes.new('ShaderNodeTexImage'), nt.nodes.new('ShaderNodeTexImage'); a.image, e.image = ims
    nt.links.new(a.outputs[0], b.inputs['Base Color']); nt.links.new(e.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.5
    b.inputs['Roughness'].default_value = .28; b.inputs['Metallic'].default_value = .35
    return m, cols*3.2, rows*3.6

def flat(name, c, rough=.8, emit=0, metal=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    return m

F = [facade('teal', (.10, .15, .17), (.05, .09, .12), .13), facade('sand', (.42, .33, .26), (.06, .06, .07), .10, 12, 32, .5, .55),
     facade('glass', (.07, .09, .12), (.09, .13, .17), .10, 20, 32, .92, .84), facade('bone', (.52, .47, .41), (.07, .08, .1), .12, 14, 32, .6, .5), facade('ink', (.045, .06, .075), (.04, .06, .08), .2, 16, 32, .8, .4)]
roof = flat('roof', (.13, .13, .13)); GLOW = [flat('g0', (1., .42, .2), emit=5), flat('g1', (.12, .8, .8), emit=4), flat('g2', (1, .72, .35), emit=5)]
mats = [f[0] for f in F]+[roof]+GLOW
bm = bmesh.new(); uvl = bm.loops.layers.uv.new('uv')

def prism(cx, cy, z0, z1, rx, ry, rot, mi, sides=4, taper=1.0, twist=0):
    segs = max(1, int((z1-z0)/14)) if twist else 1; _, uw, uh = F[mi] if mi < len(F) else (0, 50, 50); rings = []; o = rnd.random()
    for s in range(segs+1):
        t = s/segs; k = 1+(taper-1)*t; ring = []
        for i in range(sides):
            a = (i+.5)*2*math.pi/sides+twist*t; f = 1/math.cos(math.pi/sides); x, y = math.cos(a)*rx*k*f, math.sin(a)*ry*k*f
            ring.append(bm.verts.new((cx+x*math.cos(rot)-y*math.sin(rot), cy+x*math.sin(rot)+y*math.cos(rot), z0+(z1-z0)*t)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        u = 0
        for i in range(sides):
            j = (i+1) % sides; f = bm.faces.new((a[i], a[j], b[j], b[i])); L = (a[i].co-a[j].co).length; f.material_index = mi
            for l, (uu, v) in zip(f.loops, ((u, a[i].co.z), (u+L, a[j].co.z), (u+L, b[j].co.z), (u, b[i].co.z))): l[uvl].uv = (uu/uw+o, v/uh+o)
            u += L
    f = bm.faces.new(rings[-1]); f.material_index = 5 if mi < 5 else mi

def tower(x, y, h, w, style):
    r = rnd.uniform(0, .5) if style else rnd.choice((0, .12)); m = rnd.randrange(5); d = w*rnd.uniform(.7, 1.2)
    if style < 5:
        z = 0; n = rnd.choice((1, 2, 3))
        for i in range(n): z1 = h*(i+1)/n if i == n-1 else h*(i+rnd.uniform(.7, 1.1))/n; prism(x, y, z, z1, w/2, d/2, r, m); z = z1; w *= .78; d *= .8
    elif style == 5: prism(x, y, 0, h, w*.5, w*.5, r, 2, 8, .7)
    elif style == 6: prism(x, y, 0, h, w*.5, w*.5, r, rnd.choice((0, 2)), 4, .72, rnd.uniform(.6, 1.4))
    else: prism(x, y, 0, h, w*.5, w*.32, r, 4, 6, .9)
    if h > 170:
        prism(x, y, h, h+rnd.uniform(12, 55), .9, .9, 0, 5); 
        if rnd.random() < .5: prism(x, y, h*.93, h*.93+1.6, w*.42+1.2, d*.42+1.2, r, rnd.choice((6, 7, 8)))
    elif rnd.random() < .5: prism(x+w*.15, y, h, h+4, w*.16, w*.16, r, 5)

# a wide flooded channel runs from the studio toward the sunset; the city terraces up on both banks
chan = math.atan2(SUN.y, SUN.x)-.16; tall = []
def channel_dist(x, y): u = x*math.cos(chan)+y*math.sin(chan); v = -x*math.sin(chan)+y*math.cos(chan); return abs(v+70*math.sin(u/420)), u
for i in range(-46, 47):
    for j in range(-46, 47):
        x, y = i*52+rnd.uniform(-9, 9), j*52+rnd.uniform(-9, 9); d = math.hypot(x, y)
        if d < 95 or d > 2350: continue
        c, u = channel_dist(x, y)
        if u > -100 and c < 105+u*.05: continue
        if rnd.random() < .10: continue
        core = math.exp(-((d-620)/520)**2); h = 28+rnd.random()**2.1*(70+250*core)+(55*core if c < 260 else 0)
        if d < 230: h = min(h, 150)
        tower(x, y, h, rnd.uniform(24, 40), rnd.randrange(5) if rnd.random() < .8 else rnd.randrange(5, 8))
        if h > 175 and d < 1300: tall.append((x, y, h))
# landmark spires and sky bridges: a recognisable skyline
for ang, d, h in ((chan+.42, 520, 455), (chan-.36, 700, 520), (chan+1.25, 610, 410), (chan-1.05, 560, 430), (chan+.17, 1250, 560)):
    x, y = math.cos(ang)*d, math.sin(ang)*d
    for k in range(3): a = k*2.094; prism(x+20*math.cos(a), y+20*math.sin(a), 0, h*(.78+.11*k), 11, 11, a, 2, 6, .55)
    for z in (.36, .55, .72): prism(x, y, h*z, h*z+7, 30, 30, 0, 4, 12)
    prism(x, y, h*.555, h*.555+2.2, 31.5, 31.5, 0, 6 if d > 600 else 8, 12)
for a in range(len(tall)):
    for b in range(a+1, len(tall)):
        p, q = tall[a], tall[b]; L = math.hypot(p[0]-q[0], p[1]-q[1])
        if L < 95 and rnd.random() < .5:
            z = min(p[2], q[2])*rnd.uniform(.55, .85); an = math.atan2(q[1]-p[1], q[0]-p[0]); prism((p[0]+q[0])/2, (p[1]+q[1])/2, z, z+5, L/2, 3.2, an, 4)
me = bpy.data.meshes.new('city'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('city', me); sc.collection.objects.link(o)
for m in mats: me.materials.append(m)
print('city faces', len(me.polygons), flush=True)
def plane(z, s, m, bump=None):
    b = bmesh.new(); bmesh.ops.create_grid(b, x_segments=1, y_segments=1, size=s); g = bpy.data.meshes.new('pl'); b.to_mesh(g); b.free(); q = bpy.data.objects.new('pl', g); q.location.z = z; sc.collection.objects.link(q); g.materials.append(m)
water = flat('water', (.02, .05, .06), .09); nt = water.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); nz, bp, gc = nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump'), nt.nodes.new('ShaderNodeNewGeometry')
nz.inputs['Scale'].default_value = .11; nz.inputs['Detail'].default_value = 5; bp.inputs['Strength'].default_value = .35; bp.inputs['Distance'].default_value = 1.2
nt.links.new(gc.outputs['Position'], nz.inputs['Vector']); nt.links.new(nz.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal']); plane(0, 30000, water)

# sky: hand-mixed sunset gradient with a hot area around the sun and streaked cloud
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes.clear()
SW, SH = 2048, 1024
az = (np.arange(SW)+.5)/SW*2*np.pi-np.pi; el = (np.arange(SH)+.5)/SH*np.pi-np.pi/2; A, E = np.meshgrid(az, el)
dx, dy, dz = np.cos(E)*np.cos(A), np.cos(E)*np.sin(A), np.sin(E); mu = dx*SUN.x+dy*SUN.y+dz*SUN.z
def mix(stops, t): p = [s[0] for s in stops]; return np.stack([np.interp(t, p, [s[1][k] for s in stops]) for k in range(3)], -1)
sky = mix([(-.1, (.55, .33, .24)), (0, (1.0, .56, .32)), (.07, (.95, .55, .38)), (.18, (.66, .47, .46)), (.38, (.30, .34, .47)), (1, (.10, .17, .33))], dz)
away = mix([(-.1, (.36, .30, .33)), (0, (.58, .42, .42)), (.12, (.50, .42, .48)), (.38, (.24, .29, .42)), (1, (.10, .17, .33))], dz); k = np.clip(mu*.5+.5, 0, 1)[..., None]**1.4; sky = away*(1-k)+sky*k
sky += np.array([1, .55, .25])*(np.exp((mu-1)*9)*.9+np.exp((mu-1)*70)*2.2)[..., None]; sky += np.array([1, .75, .45])*(np.exp((mu-1)*2600)*26)[..., None]
def fbm(u, v, seed):
    r = np.random.default_rng(seed); tot = np.zeros_like(u); amp = .5
    for o_ in range(6):
        n = 64; g = r.random((n, n)); f = 2**o_; x, y = u*f % n, v*f % n; i, j = x.astype(int), y.astype(int); fx, fy = x-i, y-j; fx, fy = fx*fx*(3-2*fx), fy*fy*(3-2*fy)
        tot += amp*((g[j, i]*(1-fx)+g[j, (i+1) % n]*fx)*(1-fy)+(g[(j+1) % n, i]*(1-fx)+g[(j+1) % n, (i+1) % n]*fx)*fy); amp *= .5
    return tot
zz = np.maximum(dz, .02)+.12; cl = fbm(dx/zz*1.1+30, dy/zz*3.0+30, 3); cl = np.clip((cl-.50)*4.2, 0, 1)*np.clip(dz*9, 0, 1)*np.clip(1.3-dz*1.5, 0, 1)
lit = mix([(0, (.42, .30, .34)), (.6, (.85, .46, .34)), (1, (1.5, .82, .46))], np.clip(mu*.5+.5, 0, 1)**2); sky = sky*(1-cl[..., None]*.72)+lit*cl[..., None]*.72
im = bpy.data.images.new('sky', SW, SH, float_buffer=True); a = np.ones((SH, SW, 4), np.float32); a[..., :3] = sky
# blender equirect: u=.5 looks along -Y ... rather than guess, sample with an explicit mapping from the ray direction
im.pixels.foreach_set(a.ravel()); nt = w.node_tree; ow, bg, tx, tc = (nt.nodes.new(n) for n in ('ShaderNodeOutputWorld', 'ShaderNodeBackground', 'ShaderNodeTexImage', 'ShaderNodeTexCoord'))
sep, at, asn, cmb = (nt.nodes.new(n) for n in ('ShaderNodeSeparateXYZ', 'ShaderNodeMath', 'ShaderNodeMath', 'ShaderNodeCombineXYZ')); at.operation = 'ARCTAN2'; asn.operation = 'ARCSINE'
mu_, mv_ = nt.nodes.new('ShaderNodeMath'), nt.nodes.new('ShaderNodeMath')
for m, s in ((mu_, 1/(2*math.pi)), (mv_, 1/math.pi)): m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = s; m.inputs[2].default_value = .5
L = nt.links.new; L(tc.outputs['Generated'], sep.inputs[0]); L(sep.outputs['Y'], at.inputs[0]); L(sep.outputs['X'], at.inputs[1]); L(sep.outputs['Z'], asn.inputs[0]); L(at.outputs[0], mu_.inputs[0]); L(asn.outputs[0], mv_.inputs[0])
L(mu_.outputs[0], cmb.inputs[0]); L(mv_.outputs[0], cmb.inputs[1]); tx.image = im; L(cmb.outputs[0], tx.inputs[0]); L(tx.outputs[0], bg.inputs[0]); L(bg.outputs[0], ow.inputs[0]); bg.inputs[1].default_value = 1.0
s = bpy.data.lights.new('sun', 'SUN'); s.energy = 4.2; s.angle = math.radians(1.5); s.color = (1, .55, .26); so = bpy.data.objects.new('sun', s); so.rotation_euler = SUN.to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(so)

c = bpy.data.cameras.new('c'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.clip_end = 60000
c.latitude_min, c.latitude_max, c.longitude_min, c.longitude_max = math.radians(-EL), math.radians(EL), -math.pi, math.pi
co = bpy.data.objects.new('c', c); co.location = (0, 0, EYE); co.rotation_euler = (math.pi/2, 0, -math.pi/2); sc.collection.objects.link(co); sc.camera = co   # centre column looks along +X
sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.samples = SPP; cy.use_denoising = False; cy.max_bounces = 4; cy.sample_clamp_indirect = 4; cy.sample_clamp_direct = 30; sc.render.resolution_x, sc.render.resolution_y = WID, HEI
sc.view_layers[0].use_pass_z = True; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER' if False else 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'
sc.render.filepath = '/tmp/_sky.exr'; bpy.ops.render.render(write_still=True)
r = bpy.data.images.load('/tmp/_sky.exr'); a = np.empty(WID*HEI*4, np.float32); r.pixels.foreach_get(a); rgb = denoise(a.reshape(HEI, WID, 4)[..., :3])
# depth by ray casting on a coarse grid, then haze: distance melts into the sunset
dg = bpy.context.evaluated_depsgraph_get(); q = 4; gh, gw = HEI//q, WID//q; Z = np.full((gh, gw), 1e5, np.float32)
for yy in range(gh):
    e = math.radians(-EL+(yy+.5)/gh*2*EL)
    for xx in range(gw):
        t = math.pi-(xx+.5)/gw*2*math.pi; d = Vector((math.cos(e)*math.cos(t), math.cos(e)*math.sin(t), math.sin(e))); hit, p, *_ = sc.ray_cast(dg, (0, 0, EYE), d, distance=30000)
        if hit: Z[yy, xx] = (p-Vector((0, 0, EYE))).length
Z = np.repeat(np.repeat(Z, q, 0), q, 1); Z = np.pad(Z, ((0, HEI-Z.shape[0]), (0, WID-Z.shape[1])), 'edge')
t = np.pi-(np.arange(WID)+.5)/WID*2*np.pi; e = np.radians(-EL+(np.arange(HEI)+.5)/HEI*2*EL); T, E = np.meshgrid(t, e); mu = np.cos(E)*np.cos(T)*SUN.x+np.cos(E)*np.sin(T)*SUN.y+np.sin(E)*SUN.z
hz = np.array([.50, .37, .37])*(1-k_) + np.array([1.12, .62, .36])*k_ if (k_ := (np.clip(mu*.5+.5, 0, 1)**3)[..., None]) is not None else 0
fog = (1-np.exp(-np.maximum(Z-120, 0)/1500))*(Z < 9e4); height = np.clip(1-(EYE+Z*np.sin(E))/520, .25, 1); fog = np.clip(fog*height*1.05, 0, .97)[..., None]; rgb = rgb*(1-fog)+hz*fog
rgb = rgb[:, ::-1]           # azimuth increases to the right
np.save('/tmp/_sky.npy', rgb.astype(np.float16))
from PIL import Image
e8 = np.sqrt(np.clip(rgb/6.0, 0, 1))*255+npr.random(rgb.shape)-.5; Image.fromarray(np.clip(e8+.5, 0, 255).astype(np.uint8)[::-1]).save(out, quality=90, method=6); print('wrote', out, os.path.getsize(out))
if len(sys.argv) > 4: v = rgb*1.0; v = v*(2.51*v+.03)/(v*(2.43*v+.59)+.14); Image.fromarray((np.clip(v, 0, 1)**(1/2.2)*255).astype(np.uint8)[::-1]).save(sys.argv[4])
