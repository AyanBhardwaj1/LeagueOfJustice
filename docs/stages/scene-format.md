# Stage scene files: `assets/stages/<id>/<area>.json` + `.bin`

Owner: **stages** (writer: `tools/stagebuild/`). Reader: **render** (`loadSceneFiles` in `src/render/renderer.js`). Agreed with render; version `loj-stage-1`.
One pair of files per area. The stage data file (`data/stages/<id>.json`) points at it with `areas[].scene`.

## Units and axes

Metres, **area-local**, the sim's axes: x right, y up, z toward the camera; the fight plane is z = 0 and the floor is y = 0. Render places the area at `areas[].origin` (cm in the data file) in the world.

## `.bin`

Vertices from byte 0, then the indices.

| Offset | Type | What |
|---|---|---|
| 0 | f32 × 3 | position (m) |
| 12 | i8 × 4 snorm | normal xyz, w = 0 |
| 16 | u8 × 4 | albedo rgb in **sRGB**, a = material id |
| 20 | u8 × 4 | baked light **RGBM**: linear = rgb · a · 8 / 255² |
| 24 | u8 × 4 | x material id (again, for `aM`), y seed 0–255, z sway weight 0–255 (0 = static), w **key mask** 0–255 (255 = no live key light or key specular: far backdrop beyond the shadow map) |

28 bytes per vertex. Then `indexCount` × u32 indices at byte `vertexCount · 28`. Triangles, counter-clockwise seen from the front.

Render binds: `aAlb` = offset 16, u8×3 normalized (linearised in the shader); `aBake` = offset 20, u8×4 normalized, decoded in the vertex shader; `aM` = offset 24, u8×3 **not** normalized.
Far backdrop vertices (key mask 255) also have their normals tilted up after the bake, so the key's specular cannot glaze distant silhouettes even where the mask is not read yet.

## Material ids (render's stage shader)

`0` lit · `1` water · `2` window (twinkle, uses seed) · `3` sky (procedural, uses the moon) · `4` metal · `5` lamp (steady emissive) · `6` wet floor · `7` glass (fresnel + inner glow) · **`8` is render's own (pulse strips): never written by stages**. Material 0 may carry one tiling detail texture (named per scene in `detail`).

## Baked light

The bake **excludes the moving key light** (render adds key · N·L · shadow live). It includes the sky/ground hemisphere with ambient occlusion, every other light of the area (second floodlight, moon, lamps, windows) with shadows, and one cheap bounce from the albedo of what each sample ray hits.

## `.json`

```jsonc
{
  "format": "loj-stage-1",
  "stage": "tidal_lock", "area": "gate_walk",
  "bin": "gate_walk.bin",
  "vertexCount": 61234, "indexCount": 290000, "triangles": 96667,
  "bounds": [[-300, -2, -400], [300, 80, 12]],          // metres, min and max
  "moon": { "dir": [0.42, 0.33, -0.84], "size": 1.0, "color": "#dfe8ff" },   // toward the moon; size 1 = default disc; size 0 also means the default, so for no moon point dir below the horizon ([0, -1, 0])
  "detail": null,                                       // or the tiling texture for material 0
  "ranges": [
    { "name": "static_casts", "first": 0, "count": 120000, "casts": true,  "show": "always" },
    { "name": "backdrop",     "first": 120000, "count": 90000, "casts": false, "show": "always" },
    { "name": "intact",       "first": 210000, "count": 6000,  "casts": true,  "show": "intact", "side": 0 },
    { "name": "broken",       "first": 216000, "count": 4000,  "casts": true,  "show": "broken", "side": 0 },
    { "name": "obj:buoy_post_l", "first": 220000, "count": 900, "casts": true, "show": "always", "object": "buoy_post_l", "pivot": [-5, 0, 0] }
  ],
  "breakPieces": [ { "box": [-1.3, -0.04, 0, 0.095, 0.04, 1.2], "albedo": "#3c2d22", "crack": 2, "side": 0, "seed": 17 } ],
  "life": [ { "id": "lighthouse_beam", "emitter": "beam", "pos": [45, 18, -300], "params": { "period": 9 } } ],
  "lights": [ { "kind": "spot", "pos": [-4, 4.8, 1.5], "color": "#ffc27a", "use": "halo" } ]
}
```

- **Ranges** are draw groups for visibility and the shadow pass, not one per material (the shader switches material per vertex). Written in this order: always + casts, `intact`, objects, always + no cast, `broken`; so the intact view is one span from index 0 and its shadow casters one span from 0. Names starting `life:` belong to a life emitter of the same id (for example `life:tide_clock`, whose `pivot` is the clock hand's centre). `first`/`count` are in indices. `casts`: drawn in the key light's shadow pass. `show`: `always`, `intact` (until the break), `broken` (after it). `side`: for wall breaks on both ends, `-1` or `1` says which end the range belongs to (`0` for floors); render switches only the side that broke (sign of the break event's x). Object ranges (`obj:<object id>`) let render hide a thrown object or swing it about `pivot`.
- **breakPieces**: boxes `[cx, cy, cz, hx, hy, hz]` in **metres** (area-local) with their albedo, for render to fly as debris on the break. `crack` (1–4) is the crack level at which that piece starts to lift or show damage (optional for render). `side` as for ranges.
- **life**: emitters for the stage's `life[]` cues (same ids as the data file), with positions in metres and emitter hints: `lights`, `beam`, `spray`, `birds`, `flags`, `jets`, `drips`, `motes`, `beacon`, `shaft`, `strand`, `clock`.
- **lights**: the baked lights, so render can draw halos or bloom sources that match the bake.

## Checks (`tests/stages/scenes.test.mjs`)

File sizes match the counts, indices in range, ranges contiguous and inside the index buffer, materials 0–7, every data-file object has its `obj:` range, every area with a break has `intact`/`broken` ranges and break pieces, the stage's triangles (all areas) ≤ its declared budget ≤ 200 000, draw groups shown at once ≤ the declared draw calls, each stage's files ≤ 8 MB.

## Building a stage (any stages desk)

1. Data first: `data/stages/<id>.json` per `docs/stages/schema.md`; `node tools/stagecheck.mjs data/stages/<id>.json` must pass. Each area's `scene` is `assets/stages/<id>/<area>.json`.
2. Scene script: `tools/stagebuild/scenes/<id>.mjs` exporting `build()` → one entry per area, in the data file's area order:
   `{ area, mesh, env, moon, lights, life }`. Copy `scenes/tidal_lock.mjs` as the pattern.
   - `mesh` is a `Mesh` from `tools/stagebuild/geom.mjs`: `m.range(name, { casts, show, side, object, pivot, far, bakeOnly })`, then `quad`, `grid` (a quad displaced along its normal by `disp(p)` metres, normals from the displaced surface: rock faces, rubble, roofs; `color(p, n, d)` gets the displacement), `box` (with `rot`, `skip`), `cyl` (`rad1` for cones), `torus`, `dome` (sky), `vert`/`tri` for custom strips, `piece()` for each break piece. Colours are linear (`hex('#rrggbb')`); `vary`, `mix`, `scale`, `fbm`, `hash3`, `rng(seed)` help. No `Math.random`. Keep albedo above about sRGB 40 (linear 0.02): below that a surface reads as black under render's lighting, whatever the bake.
   - Every data-file object needs a range `obj:<object id>` with a `pivot`; every break needs `show: 'intact'` and `show: 'broken'` ranges (with `side` for wall breaks) and its pieces.
   - Faces are counter-clockwise from the front (the main pass culls back faces). Ceilings and anything over the fight: `casts: false`, or the key light's shadow covers the whole floor.
   - `env`: `sky`, `ground` (linear radiance), `samples` (28 is plenty), `maxDist`, `lights` (`dir`, `point`, `spot` with `axis`, `cosIn`, `cosOut`, `range`, `power`). Do not bake the area's key light: render adds it live. `bakeOnly` ranges shadow and bounce in the bake but are not written (close a room the camera never sees).
   - Camera far plane is 260 m: keep everything inside about 235 m of the origin. Far silhouettes go in ranges with `far: true`.
3. `node tools/stagebuild/build.mjs <id>` (add `--fast` while iterating) prints triangles per range and fails over budget.
4. `node tools/stagebuild/view/shoot.cjs <outDir> <id>` takes screenshots through render's real renderer (add your stage's shots to its list); `node tests/run.mjs stages` checks the files.
