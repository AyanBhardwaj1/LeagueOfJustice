"""Builds the studio office in Blender (as a Python module), bakes its light and exports it.

Usage: python build/office_build.py <stage> [--fast]
  preview  render a few camera views with Cycles
  bake     bake lightmap + vertex light, write app/assets/*
           --fast   quick low-quality pass   --props  only re-light small props, reuse the cached wall and floor light
Blender is Z-up; the export converts to Y-up (x, z, -y).
"""
import bpy, bmesh, math, random, sys, os, json, struct
import numpy as np
from mathutils import Vector, Matrix, Euler

OUT = os.path.join(os.path.dirname(os.path.realpath(__file__)), '..', 'app', 'assets')
CACHE = os.environ.get('OFFICE_BAKE_CACHE', '/tmp')      # finished light maps are kept here, so --props can reuse them
W, D, H = 24.0, 15.0, 3.7          # room size: x, y, height
rnd = random.Random(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- materials
# name: (rgb linear, roughness, metallic, emission strength, texture id)
MATS = {
    'oak':       ((.36, .21, .115), .42, 0, 0, 1),
    'walnut':    ((.115, .058, .032), .38, 0, 0, 2),
    'slat':      ((.27, .15, .078), .55, 0, 0, 2),
    'plaster':   ((.72, .68, .62), .92, 0, 0, 3),
    'deepwall':  ((.045, .085, .095), .85, 0, 0, 3),
    'concrete':  ((.42, .40, .38), .78, 0, 0, 4),
    'rug':       ((.62, .55, .46), 1., 0, 0, 5),
    'rug2':      ((.09, .17, .19), 1., 0, 0, 5),
    'sofa':      ((.42, .17, .075), .95, 0, 0, 6),
    'linen':     ((.66, .60, .52), .98, 0, 0, 6),
    'teal':      ((.035, .14, .155), .95, 0, 0, 6),
    'mustard':   ((.62, .33, .06), .95, 0, 0, 6),
    'leather':   ((.17, .072, .035), .45, 0, 0, 7),
    'black':     ((.018, .018, .02), .45, 0, 0, 0),
    'steel':     ((.52, .52, .52), .32, 1, 0, 0),
    'brass':     ((.72, .47, .19), .28, 1, 0, 0),
    'marble':    ((.80, .77, .73), .16, 0, 0, 8),
    'ceramic':   ((.78, .74, .68), .3, 0, 0, 0),
    'terracotta':((.48, .19, .10), .85, 0, 0, 4),
    'leaf':      ((.045, .14, .035), .5, 0, 0, 0),
    'leaf2':     ((.085, .21, .06), .5, 0, 0, 0),
    'stem':      ((.13, .09, .045), .8, 0, 0, 0),
    'soil':      ((.03, .02, .014), 1., 0, 0, 0),
    'paper':     ((.80, .76, .68), .9, 0, 0, 0),
    'screenoff': ((.01, .01, .012), .12, 0, 0, 0),
    'lampglow':  ((1., .62, .30), .5, 0, 14, 0),
    'stripglow': ((1., .72, .44), .5, 0, 9, 0),
    'b1': ((.42, .07, .045), .8, 0, 0, 0), 'b2': ((.05, .17, .22), .8, 0, 0, 0),
    'b3': ((.68, .47, .16), .8, 0, 0, 0), 'b4': ((.62, .58, .5), .8, 0, 0, 0),
    'b5': ((.10, .13, .09), .8, 0, 0, 0), 'b6': ((.72, .27, .13), .8, 0, 0, 0),
}
MATLIST = list(MATS)
_m = {}
def mat(name):
    if name in _m: return _m[name]
    c, r, me, em, _ = MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*c, 1)
    b.inputs['Roughness'].default_value = r
    b.inputs['Metallic'].default_value = me
    if em:
        b.inputs['Emission Color'].default_value = (*c, 1)
        b.inputs['Emission Strength'].default_value = em
    _m[name] = m
    return m

# ---------------------------------------------------------------- mesh helpers
BIG, SMALL = [], []       # lightmapped objects / vertex-lit objects
COLL = []                 # collision boxes [x0,y0,x1,y1] in blender XY

def add(me_or_bm, name, material, loc=(0, 0, 0), rot=(0, 0, 0), small=False, smooth=False):
    if isinstance(me_or_bm, bmesh.types.BMesh):
        me = bpy.data.meshes.new(name); me_or_bm.to_mesh(me); me_or_bm.free()
    else: me = me_or_bm
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    o.matrix_world = Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4()
    me.materials.append(mat(material))
    for p in me.polygons: p.use_smooth = smooth
    (SMALL if small else BIG).append(o)
    return o

def box(material, x, y, z, sx, sy, sz, bevel=.006, rot=(0, 0, 0), small=False, seg=2, name='box', solid=False):
    """Box centred at x,y with its base at z."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x*sx, v.co.y*sy, (v.co.z+.5)*sz))
    if bevel:
        bevel = min(bevel, min(sx, sy, sz)*.45)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.5)
    if solid: collide(x, y, sx, sy, rot[2])
    return add(bm, name, material, (x, y, z), rot, small, smooth=bool(bevel))

def collide(x, y, sx, sy, r=0, pad=0):
    c, s = abs(math.cos(r)), abs(math.sin(r))
    hx, hy = (sx*c+sy*s)/2+pad, (sx*s+sy*c)/2+pad
    COLL.append([round(v, 3) for v in (x-hx, y-hy, x+hx, y+hy)])

def cyl(material, x, y, z, r, h, r2=None, seg=28, rot=(0, 0, 0), small=False, bevel=.004, name='cyl'):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h)
    for v in bm.verts: v.co.z += h/2
    if bevel:
        e = [e for e in bm.edges if len(e.link_faces) == 2 and any(len(f.verts) > 4 for f in e.link_faces)]
        bmesh.ops.bevel(bm, geom=e, offset=min(bevel, h*.4), segments=2, affect='EDGES')
    return add(bm, name, material, (x, y, z), rot, small, smooth=True)

def lathe(material, prof, x, y, z, seg=28, small=True, name='lathe', rot=(0, 0, 0)):
    bm = bmesh.new(); rings = []
    for r, h in prof:
        rings.append([bm.verts.new((r*math.cos(a*2*math.pi/seg), r*math.sin(a*2*math.pi/seg), h)) for a in range(seg)] if r > 1e-5 else [bm.verts.new((0, 0, h))])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i+1) % seg
            if len(a) == 1 and len(b) == 1: continue
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(bm, name, material, (x, y, z), rot, small, True)

def tube(material, pts, r, seg=8, small=True, name='tube'):
    pts = [Vector(p) for p in pts]; bm = bmesh.new(); rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i+1, len(pts)-1)]-pts[max(i-1, 0)]).normalized()
        u = t.cross(Vector((0, 0, 1)) if abs(t.z) < .95 else Vector((1, 0, 0))).normalized(); v = t.cross(u)
        rr = r[i] if isinstance(r, (list, tuple)) else r
        rings.append([bm.verts.new(p+(u*math.cos(a)+v*math.sin(a))*rr) for a in [k*2*math.pi/seg for k in range(seg)]])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i+1) % seg], b[(i+1) % seg], b[i]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add(bm, name, material, small=small, smooth=True)

def cushion(material, x, y, z, sx, sy, sz, puff=.35, rot=(0, 0, 0), small=False, n=7):
    """Soft pillow-like block, base at z."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=n, use_grid_fill=True)
    p = 7.0
    for v in bm.verts:
        c = v.co; k = (abs(c.x)**p+abs(c.y)**p+abs(c.z)**p)**(1/p); c = c/k
        crown = puff*(1-c.x**2)*(1-c.y**2)
        v.co = Vector((c.x*sx/2, c.y*sy/2, (c.z*(1+crown*.55)+1)*sz/2))
    return add(bm, 'cushion', material, (x, y, z), rot, small, True)

# ---------------------------------------------------------------- architecture
def architecture():
    box('oak', W/2, D/2, -.1, W+.6, D+.6, .1, 0, name='floor')
    box('plaster', W/2, D/2, H, W+.6, D+.6, .15, 0, name='ceiling')
    # back wall (y=0): kitchen + books + elevator; left wall (x=0) dark feature wall
    box('plaster', W/2, -.1, 0, W+.4, .2, H, 0, name='back')
    box('deepwall', -.1, D/2, 0, .2, D+.4, H, 0, name='left')
    box('walnut', W/2, .012, 0, W, .024, .11, .004); box('walnut', .012, D/2, 0, .024, D, .11, .004)
    # window walls: slim steel mullions, low sill, header
    def glasswall(along_x):
        L = W if along_x else D; n = 10 if along_x else 6
        for i in range(n+1):
            t = i*L/n; x, y = (t, D+.05) if along_x else (W+.05, t)
            box('black', x, y, 0, .07 if along_x else .14, .14 if along_x else .07, H, .004, name='mullion')
        cx, cy = (W/2, D+.05) if along_x else (W+.05, D/2)
        for z, h in ((0, .10), (2.72, .06), (H-.14, .14)):
            box('black', cx, cy, z, L if along_x else .13, .13 if along_x else L, h, .004, name='rail')
    glasswall(True); glasswall(False)
    box('concrete', W, D, 0, .55, .55, H, .01, name='corner', solid=True)
    # ceiling: oak slat raft with warm light lines
    for i in range(64):
        slat(5.2+i*.22)
    for y in (4.4, 8.0, 11.6):
        box('stripglow', 12.2, y, H-.30, 14.0, .05, .03, 0, name='strip')
        box('black', 12.2, y, H-.27, 14.0, .09, .04, 0, name='striphouse')
    # two concrete columns
    for x, y in ((6.05, 9.05), (17.6, 4.3)):
        box('concrete', x, y, 0, .5, .5, H, .03, name='column', solid=True)
    # elevator in back wall
    ex = 2.6
    box('steel', ex, .03, 0, 1.75, .08, 2.45, .01); box('black', ex, .075, 0, .012, .012, 2.35, 0)
    box('walnut', ex, .02, 0, 2.6, .06, 2.95, .01); box('brass', ex+1.12, .06, 1.1, .1, .03, .22, .008, small=True)
    box('stripglow', ex, .07, 2.6, 1.7, .03, .03, 0)

def slat(x):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x*.055, v.co.y*9.6, v.co.z*.14))
    for k in range(1, 24): bmesh.ops.bisect_plane(bm, geom=bm.verts[:]+bm.edges[:]+bm.faces[:], plane_co=(0, -4.8+k*.4, 0), plane_no=(0, 1, 0))
    add(bm, 'slat', 'slat', (x, 8.0, H-.19), small=True)

def meeting_room():
    # glass room, x 0..5.4, y 9.2..15
    for x0, y0, sx, sy in ((2.0, 9.2, 4.0, .05), (5.4, 13.1, .05, 3.8)):
        for z, h in ((0, .06), (2.75, .06)): box('black', x0, y0, z, sx, sy, h, .004)
    for x, y in ((0.05, 9.2), (4.0, 9.2), (5.4, 11.2), (5.4, 15), (2.0, 9.2), (5.4, 13.1), (5.4, 9.2)):
        box('black', x, y, 0, .05, .05, 2.8, .004)
    box('black', 2.7, 9.2, 2.75, 5.4, .05, .06, .004); box('black', 5.4, 12.1, 2.75, .05, 5.8, .06, .004)
    COLL.extend([[0, 9.12, 4.0, 9.28], [5.32, 11.2, 5.48, 15]])
    box('rug2', 2.7, 12.1, 0, 4.4, 4.6, .015, .005)
    box('walnut', 2.7, 12.1, .71, 1.25, 3.2, .045, .018, solid=True)
    for y in (11.1, 13.1): box('black', 2.7, y, .015, .7, .08, .70, .01)
    for i, (x, y, r) in enumerate([(1.65, 11.2, -1.57), (1.65, 12.1, -1.6), (1.65, 13.0, -1.5), (3.75, 11.2, 1.57), (3.75, 12.1, 1.5), (3.75, 13.0, 1.6)]):
        shell_chair(x, y, r, 'teal' if i % 2 else 'linen')
    # display wall panel frame on left wall (screen drawn live by the engine)
    box('black', .06, 12.1, .85, .08, 3.5, 1.75, .01, name='wallframe')
    pendant(2.7, 11.3, 1.9); pendant(2.7, 12.9, 1.9)

def shell_chair(x, y, r, m):
    M = lambda px, py: (x+px*math.cos(r)-py*math.sin(r), y+px*math.sin(r)+py*math.cos(r))
    cushion(m, x, y, .42, .48, .46, .07, .2, (0, 0, r), n=4)
    bx, by = M(0, -.23); cushion(m, bx, by, .47, .46, .07, .42, 0, (-.16, 0, r), n=4)
    for a, b in ((-.18, -.17), (.18, -.17), (-.18, .17), (.18, .17)):
        p, q = M(a, b), M(a*1.25, b*1.25); tube('walnut', [(p[0], p[1], .43), (q[0], q[1], 0)], [.017, .011], 8)

def pendant(x, y, z, r=.17):
    tube('black', [(x, y, H), (x, y, z+.28)], .006, 6)
    lathe('brass', [(.02, .3), (.05, .28), (r*.75, .19), (r, .04), (r-.008, .04), (r*.72, .18), (.04, .26)], x, y, z)
    lathe('lampglow', [(0, .05), (.05, .07), (.065, .12), (.04, .17), (0, .19)], x, y, z)
    L = bpy.data.lights.new('p', 'POINT'); L.energy = 26; L.color = (1, .62, .32); L.shadow_soft_size = .09
    o = bpy.data.objects.new('p', L); o.location = (x, y, z+.03); scene.collection.objects.link(o)

def lounge():
    cx, cy = 12.0, 7.4
    box('rug', cx, cy, 0, 5.4, 4.0, .022, .008); box('rug2', cx, cy, .002, 5.5, 4.1, .012, .004)
    def sofa(x, y, r, L, m, seats):
        M = lambda px, py: (x+px*math.cos(r)-py*math.sin(r), y+px*math.sin(r)+py*math.cos(r))
        def c(px, py, z, sx, sy, sz, puff, rx=0): q = M(px, py); cushion(m, q[0], q[1], z, sx, sy, sz, puff, (rx, 0, r))
        c(0, 0, .10, L, .92, .20, 0)
        w = (L-.44)/seats
        for i in range(seats):
            px = -L/2+.22+w*(i+.5); c(px, .06, .27, w-.012, .76, .19, .5); c(px, -.30, .42, w-.02, .22, .44, .18, -.17)
        c(0, -.40, .12, L, .17, .62, 0)
        for s in (-1, 1): c(s*(L/2-.11), .02, .10, .21, .92, .50, .1)
        for a in (-1, 1):
            for b in (-1, 1): q = M(a*(L/2-.14), b*.34); cyl('walnut', q[0], q[1], 0, .022, .11, .03, 12, small=True)
        collide(x, y, L, .95, r)
    sofa(cx, cy-1.55, 0, 2.9, 'sofa', 3); sofa(cx-2.15, cy+.35, -math.pi/2, 2.0, 'linen', 2)
    for (x, y, r) in ((cx+2.1, cy+.55, 1.75), (cx+1.95, cy-.75, 1.25)): armchair(x, y, r)
    for x, y, z, r, m in ((cx-1.05, cy-1.62, .47, .2, 'teal'), (cx+1.0, cy-1.62, .47, -.15, 'mustard'), (cx-2.2, cy+1.0, .47, -1.4, 'teal')):
        cushion(m, x, y, z, .44, .14, .40, .5, (-.35, .1, r), small=True)
    # coffee table: two round tiers
    cyl('marble', cx-.15, cy+.05, .33, .58, .035, seg=56); cyl('walnut', cx+.55, cy+.35, .24, .36, .03, seg=48)
    for a in range(3):
        t = a*2.094+.4; tube('black', [(cx-.15+.4*math.cos(t), cy+.05+.4*math.sin(t), .33), (cx-.15+.46*math.cos(t), cy+.05+.46*math.sin(t), .022)], .012)
        tube('black', [(cx+.55+.25*math.cos(t), cy+.35+.25*math.sin(t), .24), (cx+.55+.29*math.cos(t), cy+.35+.29*math.sin(t), .022)], .01)
    collide(cx-.05, cy+.1, 1.2, 1.1)
    mug(cx-.35, cy+.2, .365, 'terracotta'); mug(cx+.6, cy+.42, .27, 'ceramic')
    for i, m in enumerate(('b2', 'b6', 'b4')): box(m, cx+.05, cy-.2, .365+i*.026, .27-.02*i, .2-.01*i, .025, .003, (0, 0, .3+i*.25), small=True)
    lathe('ceramic', [(0, 0), (.06, 0), (.085, .06), (.06, .15), (.03, .2), (.035, .23)], cx-.05, cy+.32, .365)
    for i in range(9):
        a = i*.7; tube('stem', [(cx-.05, cy+.32, .56), (cx-.05+.07*math.cos(a), cy+.32+.07*math.sin(a), .78), (cx-.05+.17*math.cos(a), cy+.32+.17*math.sin(a), .95+.03*(i % 3))], .0025, 5)
    # floor lamp arcs over the sofa
    lx, ly = cx+1.75, cy-1.95
    cyl('marble', lx, ly, 0, .17, .06); arc = [(lx, ly, .05), (lx, ly, 1.3), (lx-.08, ly+.05, 1.75), (lx-.35, ly+.2, 2.05), (lx-.7, ly+.42, 2.1), (lx-.95, ly+.58, 1.98)]
    tube('brass', arc, .013); collide(lx, ly, .3, .3)
    lathe('brass', [(.02, .16), (.1, .12), (.16, 0), (.152, 0), (.09, .11)], lx-.95, ly+.58, 1.83); lathe('lampglow', [(0, .0), (.05, .02), (.06, .07), (0, .11)], lx-.95, ly+.58, 1.84)
    L = bpy.data.lights.new('f', 'POINT'); L.energy = 32; L.color = (1, .62, .32); L.shadow_soft_size = .08
    o = bpy.data.objects.new('f', L); o.location = (lx-.95, ly+.58, 1.8); scene.collection.objects.link(o)

def armchair(x, y, r):
    M = lambda px, py: (x+px*math.cos(r)-py*math.sin(r), y+px*math.sin(r)+py*math.cos(r))
    cushion('leather', x, y, .28, .62, .62, .17, .45, (.06, 0, r))
    q = M(0, -.30); cushion('leather', q[0], q[1], .38, .60, .16, .52, .15, (-.28, 0, r))
    for s in (-1, 1):
        a, b, c, d = M(s*.36, .32), M(s*.36, .30), M(s*.36, -.34), M(s*.36, -.40)
        tube('walnut', [(*a, 0), (*b, .52), (*c, .56), (*d, 0)], .019, 10)
        q = M(s*.36, -.02); box('walnut', q[0], q[1], .54, .06, .66, .025, .01, (-.05, 0, r))
    collide(x, y, .8, .8)

def mug(x, y, z, m='ceramic'):
    lathe(m, [(0, 0), (.036, 0), (.04, .01), (.041, .09), (.036, .09), (.035, .015), (0, .012)], x, y, z, 20)
    t = [(x+.04+.026*math.sin(a), y, z+.047+.028*math.cos(a)) for a in np.linspace(0, math.pi, 7)]; tube(m, t, .0055, 6)

# ---------------------------------------------------------------- desks
DESKS = {}   # id -> dict(pos, facing, screens)
def desk(id, x, y, r, props, L=1.75):
    """Desk centred at x,y. The person sits on local -y side looking toward local +y."""
    M = lambda px, py: (x+px*math.cos(r)-py*math.sin(r), y+px*math.sin(r)+py*math.cos(r))
    box('oak', x, y, .715, L, .78, .032, .008, (0, 0, r))
    for s in (-1, 1):
        for t in (-1, 1): q = M(s*(L/2-.08), t*.32); box('black', q[0], q[1], 0, .045, .045, .715, .006, (0, 0, r))
        q = M(s*(L/2-.08), 0); box('black', q[0], q[1], .66, .04, .62, .05, .004, (0, 0, r))
    q = M(0, .30); box('black', q[0], q[1], .66, L-.2, .03, .05, .004, (0, 0, r))
    q = M(0, .02); collide(q[0], q[1], L, .8, r)
    screens = []
    def monitor(px, w, h, yaw, z=.905):
        c = M(px, .20); a = r+yaw
        box('black', c[0], c[1], z, w+.022, .028, h+.022, .006, (0, 0, a), small=True)
        b = (c[0]-math.sin(a)*.05, c[1]+math.cos(a)*.05)
        tube('black', [(b[0], b[1], z+h*.5), (b[0], b[1], .75)], .02, 10); q = (b[0], b[1]); cyl('black', q[0], q[1], .747, .11, .012, small=True)
        f = (c[0]+math.sin(a)*.0155, c[1]-math.cos(a)*.0155, z+.011+h/2)
        screens.append(dict(c=f, w=w, h=h, yaw=a))
        L_ = bpy.data.lights.new('s', 'AREA'); L_.shape = 'RECTANGLE'; L_.size = w; L_.size_y = h; L_.energy = 2.2; L_.color = (.55, .8, 1)
        o = bpy.data.objects.new('s', L_); o.location = (c[0]+math.sin(a)*.03, c[1]-math.cos(a)*.03, z+h/2)
        o.rotation_euler = Euler((math.pi/2, 0, a)); scene.collection.objects.link(o)
    if props.get('dual'): monitor(-.36, .66, .38, .16); monitor(.36, .66, .38, -.16)
    else: monitor(0, .92, .42, 0)
    q = M(0, -.17); box('ceramic' if props.get('lightkb') else 'black', q[0], q[1], .747, .36, .125, .018, .005, (.03, 0, r), small=True)
    for row in range(4):
        for k in range(13):
            g = M(-.156+k*.026, -.125-row*.026); box('paper' if props.get('lightkb') else 'steel' if (row+k) % 11 == 0 else 'black', g[0], g[1], .764, .021, .021, .007, 0, (.03, 0, r), small=True)
    q = M(.29, -.17); cushion('ceramic', q[0], q[1], .747, .06, .105, .03, .4, (0, 0, r), True, 3)
    q = M(0, -.19); box(props.get('mat', 'leather'), q[0], q[1], .7468, .86, .34, .003, 0, (0, 0, r), small=True)
    # lamp
    s = props.get('lamp', 1); a, b, c, d = M(s*(L/2-.16), .24), M(s*(L/2-.2), .22), M(s*(L/2-.12), .28), M(s*(L/2-.42), .1)
    cyl('brass', a[0], a[1], .747, .07, .014, small=True)
    tube('brass', [(*a, .755), (*c, 1.05), (*b, 1.24), (*d, 1.28)], .008)
    lathe('brass', [(.015, .07), (.05, .055), (.075, 0), (.07, 0), (.04, .05)], d[0], d[1], 1.215); lathe('lampglow', [(0, 0), (.035, .015), (.03, .04), (0, .05)], d[0], d[1], 1.215)
    L_ = bpy.data.lights.new('d', 'POINT'); L_.energy = 7; L_.color = (1, .66, .36); L_.shadow_soft_size = .04
    o = bpy.data.objects.new('d', L_); o.location = (d[0], d[1], 1.195); scene.collection.objects.link(o)
    props['fn'](M, r, -s) if 'fn' in props else None
    seat = M(0, -.66); DESKS[id] = dict(seat=seat, yaw=r, screens=screens, kb=M(0, -.19))

def chief_place(x=2.7, y=14.10, r=math.pi, top=.755):
    M = lambda px, py: (x+px*math.cos(r)-py*math.sin(r), y+px*math.sin(r)+py*math.cos(r)); w, h, a = .60, .36, r+.30; c = M(-.44, .72); z = top+.15
    box('black', c[0], c[1], z, w+.022, .028, h+.022, .006, (0, 0, a), small=True); b = (c[0]-math.sin(a)*.05, c[1]+math.cos(a)*.05)
    tube('black', [(b[0], b[1], z+h*.5), (b[0], b[1], top)], .018, 10); cyl('black', b[0], b[1], top, .10, .012, small=True)
    q = M(0, .47); box('ceramic', q[0], q[1], top, .34, .12, .016, .005, (0, 0, r), small=True)
    for row in range(4):
        for k in range(12): g = M(-.145+k*.0264, .515-row*.025); box('paper', g[0], g[1], top+.015, .021, .020, .006, 0, (0, 0, r), small=True)
    q = M(.40, .52); box('leather', q[0], q[1], top, .17, .24, .018, .004, (0, 0, r+.15), small=True); q = M(.30, .80); mug(q[0], q[1], top, 'b2')
    DESKS['chief'] = dict(seat=(x, y), yaw=r, kb=M(0, .47), screens=[dict(c=(c[0]+math.sin(a)*.0155, c[1]-math.cos(a)*.0155, z+.011+h/2), w=w, h=h, yaw=a)])

def sticky(M, r, px, py, z, col): q = M(px, py); box(col, q[0], q[1], z, .07, .07, .004, 0, (0, 0, r+rnd.uniform(-.3, .3)), small=True)

def props_iris(M, r, s):   # architecture models: a paper city
    for i in range(26):
        q = M(s*(.50+rnd.random()*.30), -.28+rnd.random()*.42); h = .04+rnd.random()**2*.26
        box('paper' if i % 5 else 'b6', q[0], q[1], .747, .03+rnd.random()*.03, .03+rnd.random()*.03, h, .001, (0, 0, r), small=True)
    q = M(-s*.66, -.12); mug(q[0], q[1], .747, 'b2')
def props_dex(M, r, s):    # paper kites, a skate wheel, sketch pad
    q = M(s*.66, -.08); box('paper', q[0], q[1], .747, .26, .34, .012, .002, (0, 0, r+.2), small=True)
    for i in range(3): q = M(s*(.6+.1*i), .22); cyl(('b6', 'b3', 'b2')[i], q[0], q[1], .785, .036, .035, rot=(math.pi/2, 0, r), small=True)
    q = M(-s*.7, -.1); mug(q[0], q[1], .747, 'b3')
def props_noor(M, r, s):   # boxing wraps, hand grips, tea glass
    for i in range(2): q = M(s*(.58+.13*i), -.06); lathe('b1', [(.012, 0), (.05, 0), (.052, .01), (.052, .04), (.05, .05), (.012, .05)], q[0], q[1], .747)
    q = M(s*.68, .2); lathe('steel', [(0, 0), (.035, 0), (.035, .21), (.022, .235), (.022, .26), (0, .26)], q[0], q[1], .747)
    q = M(-s*.62, -.12); mug(q[0], q[1], .747, 'b1')
def props_sol(M, r, s):    # chess board
    q = M(s*.64, -.06)
    for i in range(8):
        for j in range(8): p = M(s*.64+(i-3.5)*.034, -.06+(j-3.5)*.034); box('paper' if (i+j) % 2 else 'walnut', p[0], p[1], .747, .034, .034, .012, 0, (0, 0, r), small=True)
    for i, j, c, h in ((0, 1, 'paper', .05), (2, 2, 'paper', .035), (4, 3, 'walnut', .05), (5, 5, 'walnut', .035), (7, 6, 'walnut', .06), (3, 6, 'paper', .035), (6, 1, 'paper', .06), (1, 4, 'walnut', .035)):
        p = M(s*.64+(i-3.5)*.034, -.06+(j-3.5)*.034); lathe('b4' if c == 'paper' else 'walnut', [(0, 0), (.012, 0), (.011, .006), (.005, .012), (.005, h*.7), (.009, h*.78), (.006, h), (0, h)], p[0], p[1], .759, 12)
    q = M(-s*.68, -.12); mug(q[0], q[1], .747, 'b5')
def props_juniper(M, r, s):  # small synth and headphones
    q = M(s*.60, -.1); box('ceramic', q[0], q[1], .747, .42, .2, .045, .008, (0, 0, r), small=True)
    for k in range(14): p = M(s*.60-.185+k*.0285, -.15); box('paper', p[0], p[1], .79, .026, .085, .008, .001, (0, 0, r), small=True)
    for k in range(8): p = M(s*.60-.16+k*.046, -.03); cyl(('b6', 'b2', 'b3')[k % 3], p[0], p[1], .79, .011, .02, small=True, seg=14, bevel=.002)
    q = M(-s*.68, -.1); mug(q[0], q[1], .747, 'mustard')
def props_pax(M, r, s):   # test laptops
    q = M(s*.60, -.1); box('steel', q[0], q[1], .747, .31, .215, .012, .004, (0, 0, r), small=True)
    q = M(s*.60, .025); box('steel', q[0], q[1], .757, .31, .008, .2, .003, (-.25, 0, r), small=True)
    for i in range(3): sticky(M, r, -s*(.5+.1*i), -.05-.05*i, .747, ('b3', 'b6', 'b2')[i])
    q = M(-s*.70, -.2); mug(q[0], q[1], .747, 'b4')

def desks():
    # facing windows at an angle so faces and screens are both readable
    desk('iris',    7.9, 12.6,  .32, dict(dual=1, fn=props_iris, lamp=1, mat='rug2'))
    desk('dex',    12.0, 12.9,  0.0, dict(dual=1, fn=props_dex, lamp=-1, lightkb=1))
    desk('noor',   16.2, 12.6, -.32, dict(fn=props_noor, lamp=1, mat='rug2'))
    desk('sol',    20.7, 10.2, -1.25, dict(dual=1, fn=props_sol, lamp=-1))
    desk('juniper',21.0,  6.2, -1.57, dict(dual=1, fn=props_juniper, lamp=1, lightkb=1, mat='teal'))
    desk('pax',    20.4,  2.6, -1.9, dict(dual=1, fn=props_pax, lamp=-1))
    for x, y, sx, sy, m, r in ((7.9, 12.2, 2.9, 2.3, 'rug2', .32), (16.2, 12.2, 2.9, 2.3, 'rug', -.32), (20.6, 6.2, 2.3, 3.0, 'rug2', 0)):
        box(m, x, y, 0, sx, sy, .014, .005, (0, 0, r))
    pendant(12.0, 12.3, 2.15); pendant(20.3, 6.2, 2.15)

# ---------------------------------------------------------------- back wall
def kitchen():
    x0, L = 9.6, 3.6
    box('deepwall', x0, .33, 0, L, .62, .88, .006, solid=True); box('marble', x0, .35, .88, L+.04, .68, .035, .008)
    for i in range(6): box('brass', x0-L/2+.3+i*.6, .655, .72, .16, .012, .012, .003, small=True)
    for i in range(1, 6): box('black', x0-L/2+i*.6, .642, .04, .006, .004, .82, 0)
    box('walnut', x0, .16, 1.55, L, .28, .04, .008); box('stripglow', x0, .2, 1.542, L-.1, .02, .008, 0); box('walnut', x0, .16, 2.0, L, .28, .04, .008)
    for i in range(11): mug(x0-1.6+i*.17, .17, 1.592, rnd.choice(('ceramic', 'terracotta', 'b2', 'mustard', 'b4')))
    for i in range(7): lathe('ceramic', [(0, 0), (.05, 0), (.09+.01*(i % 3), .05), (.085, .05), (.045, .008)], x0+.55+(i % 4)*.24, .17, 1.592+.02*(i//4))
    for i in range(6): lathe(rnd.choice(('b4', 'terracotta', 'b5')), [(0, 0), (.045, 0), (.05, .02), (.05, .14), (.04, .16), (.042, .19), (0, .19)], x0-1.3+i*.21, .17, 2.042)
    # espresso machine
    box('steel', x0-1.0, .34, .915, .46, .40, .13, .02, small=True); box('steel', x0-1.0, .24, 1.03, .46, .22, .22, .02, small=True); box('black', x0-1.0, .35, 1.22, .48, .44, .1, .025, small=True)
    for s in (-.1, .1): cyl('black', x0-1.0+s, .44, 1.17, .032, .05, small=True); tube('walnut', [(x0-1+s, .47, 1.17), (x0-1+s, .60, 1.16)], .013)
    mug(x0-1.1, .43, 1.047); cyl('brass', x0-.9, .565, 1.27, .018, .012, rot=(-1.57, 0, 0), small=True)
    lathe('terracotta', [(0, 0), (.1, 0), (.17, .08), (.165, .08), (.09, .012)], x0+.55, .36, .915)
    for i in range(6): a = i*1.05; lathe(('mustard', 'b6', 'leaf2')[i % 3], [(0, -.036), (.026, -.026), (.037, 0), (.026, .026), (0, .034)], x0+.55+.07*math.cos(a)*(i > 0), .36+.07*math.sin(a)*(i > 0), .965+.03*(i == 0), 16)
    tube('brass', [(x0+1.25, .2, .915), (x0+1.25, .2, 1.2), (x0+1.25, .25, 1.27), (x0+1.25, .36, 1.26), (x0+1.25, .38, 1.2)], .012)
    # island with stools
    box('walnut', x0+.1, 2.45, 0, 2.3, .7, .98, .01, solid=True); box('marble', x0+.1, 2.45, .98, 2.55, .9, .04, .01)
    for i in range(3):
        sx = x0-.75+i*.85; cyl('leather', sx, 3.25, .66, .175, .06, seg=32, bevel=.02)
        for a in range(4): t = a*math.pi/2+.78; tube('black', [(sx+.1*math.cos(t), 3.25+.1*math.sin(t), .66), (sx+.2*math.cos(t), 3.25+.2*math.sin(t), 0)], .011)
        collide(sx, 3.25, .36, .36)
    pendant(x0-.5, 2.45, 1.95, .15); pendant(x0+.7, 2.45, 1.95, .15)

def bookshelf():
    x0, L, dep = 14.8, 4.0, .34
    box('walnut', x0, dep/2, 0, L, dep, .1, .004); collide(x0, dep/2, L, dep)
    nz = 6; hz = .5
    for i in range(nz+1): box('walnut', x0, dep/2, .1+i*hz-.03*(i > 0), L, dep, .03, .003)
    for i in range(6): box('walnut', x0-L/2+i*L/5, dep/2, .1, .03, dep, nz*hz, .003)
    box('deepwall', x0, .015, .1, L, .02, nz*hz, 0)
    for i in range(nz): box('stripglow', x0, .05, .1+(i+1)*hz-.045, L-.1, .012, .008, 0)
    for lv in range(nz):
        for c in range(5):
            x = x0-L/2+c*L/5+.04; end = x+L/5-.08; z = .1+lv*hz+(.0 if lv == 0 else 0); k = rnd.random()
            if k < .22:
                m = rnd.choice(('ceramic', 'terracotta', 'brass', 'b2')); lathe(m, [(0, 0), (.05, 0), (.09, .07), (.07, .16), (.035, .21), (.045, .25)], (x+end)/2, dep/2, z)
                if rnd.random() < .6: snakeplant((x+end)/2, dep/2, z+.18, .22, 6)
                continue
            stop = end-(.0 if k < .7 else .25)
            while x < stop-.05:
                w, h, d = rnd.uniform(.018, .045), rnd.uniform(.22, .38), rnd.uniform(.17, .24)
                lean = 0 if rnd.random() < .93 else .12
                box(rnd.choice(('b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'teal', 'paper')), x+w/2, d/2+.05, z, w, d, h, .002, (0, lean, 0), small=True, seg=1); x += w+.002+lean*.2
            if k >= .7:
                for i in range(4): box(rnd.choice(('b2', 'b4', 'b6', 'b3')), end-.12, .17, z+i*.03, .2-.01*i, .15, .029, .002, (0, 0, rnd.uniform(-.1, .1)), small=True, seg=1)

# ---------------------------------------------------------------- plants
def leaf(bm, base, d, up, L, w, droop, fold=.25, n=6, split=False):
    d = Vector(d).normalized(); up = Vector(up).normalized(); side = d.cross(up).normalized(); prev = None
    p = Vector(base); dirv = d.copy()
    for i in range(n+1):
        t = i/n; ww = w*(math.sin(math.pi*min(1, t*.93+.07)**.8)**.8)*(1 if not split or i % 2 else .62)
        nrm = side.cross(dirv).normalized()
        a, m, b = bm.verts.new(p+side*ww+nrm*ww*fold), bm.verts.new(p), bm.verts.new(p-side*ww+nrm*ww*fold)
        if prev: bm.faces.new((prev[0], a, m, prev[1])); bm.faces.new((prev[1], m, b, prev[2]))
        prev = (a, m, b); p = p+dirv*(L/n); dirv = (dirv+Vector((0, 0, -droop/n))).normalized()

def pot(x, y, r, h, m='ceramic', z=0):
    lathe(m, [(0, 0), (r*.7, 0), (r*.78, .02), (r, h*.9), (r, h), (r*.9, h), (r*.88, h*.86), (0, h*.86)], x, y, z, 32); cyl('soil', x, y, z+h*.84, r*.88, .02, small=True, bevel=0)
def snakeplant(x, y, z, L, n):
    bm = bmesh.new()
    for i in range(n): a = rnd.random()*6.28; leaf(bm, (x+.02*math.cos(a), y+.02*math.sin(a), z), (math.cos(a)*.25, math.sin(a)*.25, 1), (math.cos(a), math.sin(a), 0), L*rnd.uniform(.7, 1.1), L*.09, -.1, .3, 5)
    add(bm, 'leaf', 'leaf2', small=True, smooth=True)
def fig(x, y, s=1.0, m='ceramic'):
    pot(x, y, .24*s, .42*s, m); collide(x, y, .45*s, .45*s)
    trunks = [[(x, y, .35*s), (x+.03, y+.02, 1.0*s), (x-.03, y+.05, 1.9*s)], [(x+.04, y, .35*s), (x+.14, y-.08, 1.0*s), (x+.2, y-.1, 1.55*s)]]
    bm = bmesh.new()
    for tr in trunks:
        tube('stem', tr, [.022*s, .017*s, .01*s])
        a, b = Vector(tr[1]), Vector(tr[2])
        for i in range(24):
            t = i/23; p = a.lerp(b, t) if i > 3 else Vector(tr[0]).lerp(a, .7+.1*i); ang = i*2.4
            leaf(bm, p, (math.cos(ang), math.sin(ang), .55+.5*t), (0, 0, 1), rnd.uniform(.24, .34)*s, .095*s, .75, .18)
    add(bm, 'leaf', 'leaf', small=True, smooth=True)
def monstera(x, y, s=1.0, m='terracotta', z=0):
    pot(x, y, .2*s, .32*s, m, z); bm = bmesh.new()
    if z == 0: collide(x, y, .4*s, .4*s)
    for i in range(17):
        a = i*2.4; h = rnd.uniform(.35, .95)*s; r = rnd.uniform(.18, .42)*s; top = (x+r*math.cos(a), y+r*math.sin(a), z+.28*s+h)
        tube('leaf', [(x, y, z+.27*s), (x+r*.35*math.cos(a), y+r*.35*math.sin(a), z+.28*s+h*.7), top], .006*s, 5)
        leaf(bm, top, (math.cos(a), math.sin(a), .15), (0, 0, 1), rnd.uniform(.26, .36)*s, .13*s, .9, .12, 9, True)
    add(bm, 'leaf', 'leaf2', small=True, smooth=True)
def plants():
    fig(23.2, 13.0, 1.15); fig(10.0, 14.3, 1.05, 'terracotta'); fig(6.0, 7.9, 1.0); monstera(14.2, 14.2, 1.1); monstera(18.6, 14.2, 1.15, 'ceramic')
    monstera(17.3, .75, 1.0, 'ceramic'); fig(12.1, .6, .95, 'ceramic'); monstera(23.2, 8.3, 1.0); fig(23.3, 4.3, 1.0, 'terracotta'); monstera(.6, 8.4, 1.1, 'ceramic'); monstera(15.6, 5.2, .9)
    snakeplant(cx_isl, 2.3, 1.1, .3, 7); lathe('ceramic', [(0, 0), (.05, 0), (.07, .06), (.065, .12), (0, .1)], cx_isl, 2.3, 1.02)
cx_isl = 10.5

def extras():
    # low credenza under the feature wall, with record player and framed art above
    box('walnut', .30, 5.6, .14, .48, 2.6, .52, .008, solid=True)
    for y in (4.5, 6.7): box('brass', .30, y, 0, .4, .03, .14, .004)
    box('black', .32, 5.2, .66, .36, .44, .07, .01, small=True); cyl('black', .32, 5.17, .735, .15, .008, seg=40, small=True, bevel=.001); cyl('b6', .32, 5.17, .742, .05, .003, small=True, bevel=0); tube('steel', [(.42, 5.36, .75), (.42, 5.30, .775), (.36, 5.2, .75)], .004)
    lathe('ceramic', [(0, 0), (.08, 0), (.13, .12), (.09, .28), (.04, .34), (.05, .38)], .30, 6.3, .66)
    for i in range(7): a = i*.9; tube('stem', [(.3, 6.3, 1.0), (.3+.08*math.cos(a), 6.3+.08*math.sin(a), 1.3), (.3+.2*math.cos(a), 6.3+.2*math.sin(a), 1.55+.05*(i % 3))], .003, 5)
    # wall sign backing panel (glowing letters are drawn by the engine)
    box('walnut', .03, 5.6, 1.45, .04, 3.4, 1.05, .006, name='sign')
    # pinboard beside bookshelf
    box('linen', 19.0, .03, 1.0, 1.7, .04, 1.3, .006)
    for i in range(14): box(rnd.choice(('paper', 'b3', 'b2', 'b6', 'paper')), 18.35+(i % 5)*.32+rnd.uniform(-.03, .03), .055, 1.08+(i//5)*.4+rnd.uniform(-.02, .04), rnd.uniform(.14, .26), .004, rnd.uniform(.16, .3), 0, (0, rnd.uniform(-.05, .05), 0), small=True)
    box('rug', 4.0, 2.8, 0, 3.4, 2.2, .014, .005)
    box('leather', 4.9, .5, .36, 1.4, .42, .07, .02); [box('black', 4.9+s*.6, .5, 0, .04, .38, .36, .004) for s in (-1, 1)]; collide(4.9, .5, 1.4, .42)

# ---------------------------------------------------------------- light
def lights():
    w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld'); bg = nt.nodes.new('ShaderNodeBackground'); tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); r = nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], r.inputs[0]); nt.links.new(r.outputs[0], bg.inputs[0]); nt.links.new(bg.outputs[0], out.inputs[0])
    e = r.color_ramp.elements; e[0].position = 0; e[0].color = (.32, .20, .15, 1); e[1].position = 1; e[1].color = (.13, .20, .36, 1)
    for p, c in ((.06, (1.0, .56, .28, 1)), (.22, (.72, .50, .42, 1)), (.5, (.27, .32, .46, 1))): k = e.new(p); k.color = c
    bg.inputs[1].default_value = 1.55
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = 7.5; s.angle = math.radians(1.1); s.color = (1, .60, .30)
    o = bpy.data.objects.new('sun', s); d = Vector(SUN); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); scene.collection.objects.link(o)
SUN = (.80, .55, .27)     # direction toward the sun

def build():
    architecture(); meeting_room(); lounge(); desks(); kitchen(); bookshelf(); plants(); extras(); chief_place(); lights()

def cycles(samples):
    scene.render.engine = 'CYCLES'; c = scene.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .03
    c.max_bounces = 7; c.diffuse_bounces = 5; c.glossy_bounces = 3; c.sample_clamp_indirect = 6; c.caustics_reflective = False; c.caustics_refractive = False
    scene.render.threads_mode = 'AUTO'

def camera(loc, look, fov=68):
    c = bpy.data.cameras.new('c'); c.angle = math.radians(fov); o = bpy.data.objects.new('c', c); scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(look)-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); scene.camera = o

def proxies():
    """Stand-ins for the people and chairs so the baked light has their soft shadows. Not exported."""
    for d in DESKS.values():
        x, y = d['seat']; r = d['yaw']; f = (-math.sin(r), math.cos(r))
        for px, py, z, sx, sy, sz in ((x, y, .44, .5, .5, .09), (x, y, .05, .5, .5, .03), (x-f[0]*.05, y-f[1]*.05, .52, .40, .26, .62), (x, y, 1.14, .19, .2, .26), (x+f[0]*.25, y+f[1]*.25, .5, .36, .5, .14), (x-f[0]*.24, y-f[1]*.24, .55, .46, .07, .55)):
            o = box('linen', px, py, z, sx, sy, sz, .05, (0, 0, r)); BIG.remove(o)

def set_uv0(o):
    """Box-projected texture coordinates in metres, in the object's own space."""
    me = o.data; uv = me.uv_layers.new(name='uv0'); co = np.empty(len(me.vertices)*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    out = np.empty((len(me.loops), 2)); off = rnd.random()*4
    for p in me.polygons:
        n = p.normal; a = max(range(3), key=lambda k: abs(n[k])); u, v = ((1, 2), (0, 2), (0, 1))[a]
        for li in p.loop_indices: c = co[me.loops[li].vertex_index]; out[li] = (c[u], c[v])
    ext = co.max(0)-co.min(0)
    if ext.max() < 6 and ext[1] > max(ext[0], ext[2]): out = out[:, ::-1]      # run wood grain along the long side
    if ext.max() < 6: out += off
    uv.uv.foreach_set('vector', out.astype(np.float32).ravel())

def join(objs, name):
    for o in objs:
        for i, sl in enumerate(o.data.materials): pass
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs): bpy.ops.object.join()
    objs[0].name = name; return objs[0]

def activate(o):
    for x in bpy.context.view_layer.objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from oidn import denoise

LMAX = 6.0
def enc(L): return np.sqrt(np.clip(L/LMAX, 0, 1))

def bake_lightmap(o, w, h, samples, name):
    from PIL import Image
    img = bpy.data.images.new(name, w, h, float_buffer=True, alpha=False)
    for sl in o.data.materials:
        nt = sl.node_tree; n = nt.nodes.new('ShaderNodeTexImage'); n.image = img; n.name = 'BK'; nt.nodes.active = n
    o.data.uv_layers.active = o.data.uv_layers['uv1']; activate(o)
    cycles(samples); scene.cycles.use_adaptive_sampling = False
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, target='IMAGE_TEXTURES', use_clear=True)
    a = np.empty(w*h*4, np.float32); img.pixels.foreach_get(a); a = a.reshape(h, w, 4)[..., :3]
    print(name, 'raw range', a.min(), np.percentile(a, 99), a.max())
    a = np.maximum(denoise(a), 0); print('denoised, max', a.max())
    np.save(f'{CACHE}/_{name}.npy', a); save_lightmap(name, a)
    for sl in o.data.materials: sl.node_tree.nodes.remove(sl.node_tree.nodes['BK'])

def save_lightmap(name, a):
    from PIL import Image
    e = enc(a)*255+np.random.default_rng(1).random(a.shape)-.5
    Image.fromarray(np.clip(e+.5, 0, 255).astype(np.uint8)[::-1]).save(f'{OUT}/{name}.webp', quality=93, method=6)

def pack_uv1(o, floor=False):
    me = o.data; uv = me.uv_layers.new(name='uv1'); me.uv_layers.active = uv
    if floor:
        for l in me.loops: v = me.vertices[l.vertex_index].co; uv.uv[l.index].vector = ((v.x+.3)/(W+.6), (v.y+.3)/(D+.6))
        return
    activate(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0012, area_weight=0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')

def export(o, name, light=None):
    """20-byte vertices: pos u16x3 + material u16, normal i8x4, uv0 i16x2 (1/512 m), uv1 u16x2 or light u8x4."""
    me = o.data; me.calc_loop_triangles(); n = len(me.loops)
    get = lambda src, attr, k, t=np.float32: (lambda a: (src.foreach_get(attr, a), a.reshape(-1, k))[1])(np.empty(len(src)*k, t))
    co = get(me.vertices, 'co', 3); lv = get(me.loops, 'vertex_index', 1, np.int32)[:, 0]
    nr = get(me.corner_normals, 'vector', 3); tri = get(me.loop_triangles, 'loops', 3, np.int32)
    mi = np.empty(n, np.int32); pm = get(me.polygons, 'material_index', 1, np.int32)[:, 0]; ls = get(me.polygons, 'loop_start', 1, np.int32)[:, 0]; lt = get(me.polygons, 'loop_total', 1, np.int32)[:, 0]
    mi[:] = np.repeat(pm, lt)[np.argsort(np.concatenate([np.arange(a, a+b) for a, b in zip(ls, lt)]))]
    remap = np.array([MATLIST.index(m.name) for m in o.data.materials]); mi = remap[mi]
    P = co[lv]; P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); N = np.stack([nr[:, 0], nr[:, 2], -nr[:, 1]], 1)
    lo, hi = np.array([-1., -1., -17.]), np.array([26., 5., 1.])
    v = np.zeros(n, dtype=[('p', 'u2', 3), ('m', 'u2'), ('n', 'i1', 4), ('u', 'i2', 2), ('l', 'u2', 2)])
    v['p'] = np.round((P-lo)/(hi-lo)*65535); v['m'] = mi; v['n'][:, :3] = np.round(N*127)
    v['u'] = np.round(get(me.uv_layers['uv0'].uv, 'vector', 2)*512).clip(-32767, 32767)
    if light is None: v['l'] = np.round(get(me.uv_layers['uv1'].uv, 'vector', 2).clip(0, 1)*65535)
    else: q = np.zeros((n, 4), np.uint8); q[:, :3] = np.round(enc(light)*255); v['l'] = q.view('u2')
    raw = v.view(np.void); uq, inv = np.unique(raw.view(f'V{v.itemsize}'), return_inverse=True)
    idx = inv.reshape(-1)[tri].astype(np.uint32)
    with open(f'{OUT}/{name}.bin', 'wb') as f: f.write(struct.pack('<4I', len(uq), idx.size, 20, 0)); f.write(uq.tobytes()); f.write(idx.tobytes())
    print(name, 'verts', len(uq), 'tris', idx.size//3)
    return dict(lo=lo.tolist(), hi=hi.tolist())

def bake(fast):
    os.makedirs(OUT, exist_ok=True); proxies()
    for o in BIG+SMALL: set_uv0(o)
    floor = next(o for o in BIG if o.name.startswith('floor')); rest = [o for o in BIG if o is not floor]
    for o in rest+SMALL: o.data.transform(o.matrix_world); o.matrix_world = Matrix.Identity(4)
    floor.data.transform(floor.matrix_world); floor.matrix_world = Matrix.Identity(4)
    big = join(rest, 'room'); small = join(SMALL, 'props')
    pack_uv1(floor, True); pack_uv1(big)
    k = 4 if fast else 1
    if '--props' in sys.argv:
        for n in ('floor', 'room'): save_lightmap(n, np.load(f'{CACHE}/_{n}.npy'))
    else:
        bake_lightmap(floor, 2048//k, 1312//k, 24 if fast else 220, 'floor')
        bake_lightmap(big, 2048//k, 2048//k, 24 if fast else 200, 'room')
    ca = small.data.color_attributes.new('L', 'FLOAT_COLOR', 'CORNER'); small.data.color_attributes.active_color = ca; activate(small)
    cycles(24 if fast else 200); scene.cycles.use_adaptive_sampling = False
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
    L = np.empty(len(small.data.loops)*4, np.float32); ca.data.foreach_get('color', L); L = L.reshape(-1, 4)[:, :3]
    b = export(floor, 'floor'); export(big, 'room'); export(small, 'props', L)
    yup = lambda p: [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]
    meta = dict(bounds=b, lmax=LMAX, sun=yup(SUN), size=[W, H, D], collide=[[c[0], round(-c[3], 3), c[2], round(-c[1], 3)] for c in COLL],
        materials=[dict(name=k, color=v[0], rough=v[1], metal=v[2], emit=v[3], tex=v[4]) for k, v in MATS.items()],
        desks={k: dict(seat=yup((*d['seat'], 0)), kb=yup((*d['kb'], .765)), yaw=d['yaw'], screens=[dict(c=yup(s['c']), w=s['w'], h=s['h'], yaw=s['yaw']) for s in d['screens']]) for k, d in DESKS.items()})
    json.dump(meta, open(f'{OUT}/office.json', 'w'), indent=1)

if __name__ == '__main__':
    stage = sys.argv[1]; build()
    tri = lambda L: sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in L)
    print('objects', len(BIG), len(SMALL), 'tris', tri(BIG), tri(SMALL), flush=True)
    if stage == 'preview':
        dst = sys.argv[2]; cycles(20); scene.cycles.use_denoising = True
        scene.render.resolution_x, scene.render.resolution_y = 960, 540
        scene.view_settings.view_transform = 'AgX'; scene.view_settings.exposure = .3
        views = [((2.6, 1.6, 1.65), (14, 9, 1.2)), ((16.5, 9.4, 1.65), (9.5, 0, 1.1)), ((11.5, 10.6, 1.6), (22, 9, 1.0)), ((13.5, 9.6, 1.6), (0, 6, 1.4))]
        for i in map(int, (sys.argv[3] if len(sys.argv) > 3 else '0123')):
            camera(*views[i]); scene.render.filepath = f'{dst}/p{i}.png'; bpy.ops.render.render(write_still=True)
    if stage == 'bake': bake('--fast' in sys.argv)
