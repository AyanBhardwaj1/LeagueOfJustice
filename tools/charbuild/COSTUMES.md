# Costume modules: `tools/charbuild/costumes/<id>.py`

One file per fighter, owned by whoever builds that fighter's costume. `build.py <id>` uses it when it exists. Without
one, Meridian uses her built-in costume (costume.py `build_meridian`) and any other fighter gets a plain costume made
from the sheet's `costume[].covers` lists (`costume.generic`), with no props.

The body, face, skin, eyes, hair (a cap shaped from `hair.style/length_cm/texture`, plus a moustache, beard and stubble
from `hair.facial`), rig, LODs and textures all come from the sheet. Your module adds clothes and props.

## Contract

```python
# tools/charbuild/costumes/<id>.py
import numpy as np
from costume import Kit, Part, lin, paint_material, material_of, FABRIC, LEATHER, METAL, STONE, CLOTH, RUBBER, ROPE, NACRE, GLOW
from sdf import V, nrm, ss, gs, Fn, Union, Capsule, Ellipsoid, RBox, Sphere

def build(B, S, spec):
    k = Kit(B, S, spec)
    ...
    return parts, regions, info          # list[Part], dict name -> region fn, dict (anything; your painter gets it)

def painter(spec, info, body):
    def paint(P, N, mat, part):          # P, N: (n,3) texel positions/normals; part: (n,) array of Part names
        ...
        return dict(albedo=C, height=H, rough=R, ao=AO)   # C (n,3) linear RGB 0..1; H (n,) metres; R, AO (n,) 0..1
    return paint
```

- **Units** are body metres. The feet stand on y = 0, +y is up, +z is forward and **+x is the fighter's LEFT**. So
  "right hip" means x < 0.
- **Fields** are `p (n,3) -> signed distance (n,)`, negative inside. Wrap them as `Fn(f, lo, hi)` or use the sdf.py
  shapes. Only numpy, vectorized: no Python loops over points.
- **`Part(name, field, lo, hi, h, tris, mat, rigid=None, keep=None)`** is meshed by marching cubes in the box `lo..hi`
  at cell size `h` (metres; 0.002 for cloth, 0.0008–0.0012 for small hard bits), then reduced to `tris` triangles.
  - `rigid='spine3'` makes a hard prop follow one bone.
  - Without it, the part is skinned like the body under it (cloth).
  - `keep(p) -> bool` drops pieces buried in the body (use `k.part(...)`, which sets it for you).
- **regions**: `{name: fn}` with `fn(p) < 0` where the piece **completely** hides the skin. Skin deeper than 10 mm
  inside a region is deleted, so the body can't poke through. Put only fully-covering pieces here (shirts, trousers,
  boots, gloves), not straps, belts or open jackets.
- **Budget**: LOD0 must stay at or under 45k triangles. Skin, head, hair, eyes and mouth take about 30k, which leaves
  **at most 15k triangles for the whole costume**. Spend them on the silhouette. LOD1 (12k) is made for you. The costume
  gets one 1024² texture set, so keep the number of separate parts low (≤ 12).
- **Materials** (`costume.py`):

  | id | name | use for |
  |---|---|---|
  | `CLOTH` | stretch cloth | neoprene, spandex: soft sheen |
  | `FABRIC` | woven cloth | linen, canvas, wool, denim |
  | `LEATHER` | leather | |
  | `METAL` | metal | the albedo is the metal's colour |
  | `NACRE` | nacre | thin-film colours |
  | `ROPE` | rope | |
  | `RUBBER` | rubber or plastic | |
  | `STONE` | stone | slate, ceramic, bone |
  | `GLOW` | self-lit | lamps, runes, screens |

  `material_of('metal brass')` maps a sheet's words to an id.
- Never edit costume.py, build.py or any other file of mine. If you need a helper, ask me (chartech) and I'll add it to
  the Kit.

## Kit (`k = Kit(B, S, spec)`)

Where things are:

| | |
|---|---|
| `k.f(p)` | the body's signed distance |
| `k.y` | heights: `pelvis hip waist navel chest shoulder neck knee ankle boot crotch` |
| `k.bone(name)` | bind position of a bone: `upperarm_L`, `forearm_R`, `hand_L`, `thigh_R`, `calf_L`, `foot_R`, `spine1-3`, `neck`, `head`, `clavicle_L` … (FORMAT.md lists them all) |
| `k.head_mm(p)`, `k.from_head_mm(q)` | head millimetres: origin between the pupils, the same axes |
| `k.front_z(x, y)`, `k.back_z(x, y)`, `k.side_x(y, z)` | the body surface seen from the front, back and the fighter's left |
| `k.on(P, off, field=None)` | push points onto `field = off` (the body by default) |
| `k.arm_t(p, side)`, `k.leg_t(p, side)` | position along the limb (0 shoulder or hip, 1 elbow or knee, 2 wrist or ankle) and the distance from its axis. side 1 = left, -1 = right |
| `k.covers`, `k.props` | the sheet's costume and props, by piece name |

Regions (negative inside):

| | |
|---|---|
| `k.torso(bottom=None, neck_mm=-150, armhole=1.0)` | `neck_mm` -131 is a high collar, -175 a crew neck, -200 a scoop. `armhole` < 1 tightens it like a vest |
| `k.sleeves(t0, t1)` | short sleeve (0, .45), rolled to the biceps (0, .7), long (0, 1.95). Join it with the torso: `lambda p: np.minimum(a(p), b(p))` |
| `k.legs(top=None, bottom=None)` | waist to boot top by default |
| `k.feet(top=None)` | |
| `k.hands()` | |

Shapes (they return fields):

| | |
|---|---|
| `k.layer(region, thick=.003, under=None)` | cloth: the body (or `under`, e.g. a shirt's own field for a coat over it) pushed out by `thick` (a number, or a function of p for padding and folds) |
| `k.shell(region, t0, t1, under=None)` | a skin between two offsets: patches, armour plates that follow the body |
| `k.path(points, n=60, off=.003)` | polyline pushed onto the surface |
| `k.strap(P, width, t0, t1, under)` | |
| `k.band(y, half, t0, t1, under)` | belts and cuffs |
| `k.ring(c, axis, R, r)` | torus |
| `k.cyl(a, b, r, r2)` | rounded cylinder |
| `k.plate(c, half, rot, r)` | rounded box |
| `k.frame(z, up)` | rotation whose 3rd column is z |
| `k.part(name, field, lo, hi, h=.002, tris=1500, mat=FABRIC, rigid=None)` | a Part that keeps only what is outside the body |

Looks: `paint_material(mat, lin('#5a3a22'), P, N, wear=0.3, seed=1)` returns `(albedo, height, rough)`, a believable
default for each material. Start from it, then add your seams, stitching, wear, dirt and logos per part.

`costume.build_meridian` (vest, harness, plate, tank, rope coil, bracer) and `costumes/gravel_saint.py` are worked
examples. Read them.

## More hooks

- **Custom weights**: `Part(..., weights=fn)` or `k.part(..., weights=fn)`, where fn(v) returns `{bone_name: (n,) array}` or dense weights of shape
  (n, len(S.names)) and `S['bone']` gives a column index. `k.skirt_weights(v, stiff=.6)` is ready-made for skirts,
  kilts and coat tails (pelvis to the nearer thigh, never the calves).
- **Layers under layers**: `info['hides'] = {'shirt': waistcoat_region}` drops that part's triangles that sit more than
  10 mm inside the region, so a shirt under a waistcoat can't flicker through it. Keep about 6 mm between stacked layers.
- **Held props**: name the Part `prop_<thing>` and make it `rigid='hand_R'` (or `'hand_L'`), built in the bind pose with
  the haft through the palm along the thumb-side axis. `B['hand'][3]` gives the left hand's columns (finger direction,
  back of the hand, thumb side); mirror x for the right. Keep the prefix: thrown or recalled props will be split into
  their own model later.
- **Hair**: build.py makes the scalp cap from the sheet. It is thin and pulled back for long or tied styles,
  near-skin for shaved or buzz, empty for bald, and a plain "bun" gets a built-in low bun. The moustache, beard and
  stubble also come from `hair.facial`. Everything else (ponytails, plaits, top knots, bobs, puffs, long hair,
  bandanas) is a costume Part with `mat=HAIRVOL`. Paint it with `paint_material(HAIRVOL, lin(col), P, N, wear=<strand
  direction>)` and keep it ≥ 15 mm off the face.
- **Budget guard**: build.py scales every Part's `tris` down evenly when LOD0 would pass 44.8k. The log line
  "triangles without costume … scale" shows it. After meshing it measures the real counts and trims the big parts
  again. If that still isn't enough, it takes the rest from the body skin ("trimmed costume to", "body skin cut to").
  The base (head, face, skin, eyes, mouth, brows, cap, facial hair) is about 34k, so plan about 10–11k for the costume.
- **Meshes that reduce well**: open edges never collapse in the decimator. A part cut open by `keep()`, or one with
  hard `np.maximum` creases, stops far above its target. Prefer closed shapes (`keep_out=False`, plus a skin region
  under them) and soft edges.
- **Thin shells**: after decimation each part is projected back onto its field with a fold guard (`snap_to_field`).
  The log prints "<part>: N folded faces after projection, M after the guard". If M stays high, make the shell thicker
  (8–10 mm) with rounded edges.
- **LOD1** (far, 12k) is made for you: each material's far budget is shared across its parts, then everything is
  scaled to 11.9k.
- **Faceless heads** (a mask or shell over the whole head): set `info['faceless'] = True` and give `regions` an entry
  that covers the inside of the shell. Head triangles more than 3 mm inside are dropped; no brows, lashes or hair.
  Sheets that give ears as null or a word ("covered") get small ears tucked close to the head.
- **Facial hair colour** comes from `hair.facial.color`, separate from the head hair. Lashes stay dark.
- **Ear jewellery** is automatic: build adds gold or silver studs and hoops from the sheet's `face.jewellery` when
  `where` names an ear ("two gold studs" / "left earlobe", "small hoops" / "both ears, 3 each"). They become Parts
  named `jewel_<n>`, rigid on the head. To make your own, name your Parts `jewel_…` or set `info['no_jewellery'] = True`.
  Lip, nose and neck pieces are yours to build.

## Build and look

```sh
flock /tmp/loj-build.lock nice -n 10 python3 tools/charbuild/build.py <id> --fast   # ~3 min; full: drop --fast (~5 min)
flock /tmp/loj-browser.lock timeout 600 nice -n 10 node tools/charbuild/shoot.cjs $TMPDIR/<you>/<id> <id>
# viewer shots: full three back face face34 profile hands triumph; or name:query, e.g. 'side:view=profile&pose=guard'
# game shots wait for the models to stream in and log "models N" (1-2 is right; 0 means the puppets were shot)
# in the game: 'g:game=1&stage=tidal_lock&frame=200&size=1280x720&a=<id>'
```

The machine has 4 cores shared by many agents. Run **one build at a time** with `nice -n 10`. Only one browser at a
time, so never run two shoot.cjs at once. The `flock` prefixes queue the whole team (the chief's rule):
a second build or shoot waits until the first one finishes. The build writes `assets/fighters/<id>/` (keep it under 15 MB). Send me
(chartech) the shot paths for review.
