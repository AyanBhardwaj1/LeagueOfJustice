# Fighter model format (`assets/fighters/<id>/`)

Written by `tools/charbuild/build.py` (via `pack.py`). Read by `src/render/char/chardraw.js`.

```
model.json   description: bones, LODs, materials, textures, expressions, poses, memory
model.bin    vertex and index buffers of every LOD, 4-byte aligned
skin_a.webp  skin atlas A: albedo RGB (sRGB), A = translucency (1 = thin, light passes: ears, nostrils, fingers, lids)
skin_b.webp  skin atlas B: R,G = tangent-space normal x,y (0.5 = flat), B = roughness, A = ambient occlusion
gear_a/b     the same two maps for the costume and props
hair_a/b     the same two maps for the hair cap
```

Load `*_a` as `SRGB8_ALPHA8` and `*_b` as `RGBA8`, with mipmaps. Units are metres. In model space the feet stand on the
floor at y = 0, +y is up, +z is forward (the fighter faces +z) and +x is the fighter's left. Triangles wind
counter-clockwise when seen from outside.

## Vertex (32 bytes, little-endian)

| offset | type | name | meaning |
|---|---|---|---|
| 0 | u16 ×3, normalized | pos | position in the model box: `box.lo + v * (box.hi - box.lo)` |
| 6 | u8 | mat | material id (table below) |
| 7 | i8, normalized | tsign | tangent handedness: bitangent = `cross(n, t) * sign(tsign)` |
| 8 | i16 ×2, normalized | normal | octahedral unit vector |
| 12 | i16 ×2, normalized | tangent | octahedral unit vector (UV u direction) |
| 16 | u16 ×2, normalized | uv | atlas coordinates, 0..1 |
| 20 | u8 ×4 | bones | bone indices |
| 24 | u8 ×4, normalized | weights | sum to 255 |
| 28 | u8 ×4, normalized | extra | per material, below |

Octahedral decode: `n = (e.x, e.y, 1 - |e.x| - |e.y|)`; if `n.z < 0`, `n.xy = (1 - |n.yx|) * sign(n.xy)`; normalize.

## Materials (`mat`), and what `extra` and `uv` hold

| id | shader | extra | uv |
|---|---|---|---|
| 0 skin | skin | unused | skin atlas |
| 1 eye | eye | x = 1 for the left eye, 0 for the right | direction from the eyeball centre, `xy * 0.5 + 0.5` (rest pose; the eye looks along +z) |
| 2 mouth | mouth | x = how much light reaches it, y = kind (0.2 teeth, 0.5 tongue, 0.8 the dark at the back, 0.9 inside of the lips), z = gum | unused |
| 3 hair cap | haircap | x = 0 at the hairline edge, 1 inside | hair atlas |
| 4 strand | strand (blended, drawn last) | x = shade, y = kind (0.1 brow, 0.3 lash, 0.45 moustache/beard, 0.6 hairline fuzz), z = 1 for facial hair (strand material `color2`) | u across the strip 0..1, v root to tip |
| 6 neoprene, 7 leather, 8 metal, 9 nacre, 10 rope, 11 rubber, 12 stone, 13 fabric (woven), 14 glow (self-lit), 15 hair volume | gear | unused | gear atlas |

## model.json

```js
{
  format: 'loj-fighter', version: 1, id, name, height,          // height in metres
  stride: 32, box: { lo: [x,y,z], hi: [x,y,z] },
  bones: [{ name, parent, pos: [x,y,z], rot: [qx,qy,qz,qw] }],  // bind pose in model space; parents come first
  lods: [{ vertexOffset, vertexCount, indexOffset, indexCount, indexType: 'uint16'|'uint32', triangles,
           submeshes: [{ material, first, count }] }],          // LOD0 near (<= 45k triangles), LOD1 far (<= 12k)
  materials: [{ id, name, shader, maps: ['skin_a','skin_b'], ...params }],   // haircap: color; strand: color (head), color2 (facial), color3 (brows)
  textures: { skin_a: { file, width, height }, ... },
  expressions: { effort|pain|contempt|triumph|blink: { bone: { r: [deg x,y,z], t: [m x,y,z] } } },   // bone-local
  poses: { bind|relaxed|guard|punch: { bone: { r: [deg x,y,z] } } },                                   // bone-local
  eyes: { L: [x,y,z], R: [x,y,z], radius }, slots: { head, handL, handR, jaw },
  posture: { stoop_deg },                                       // from the sheet; the retarget bends waist and chest by it, head level
  skin: { tone },
  memory: { textures_bytes, buffers_bytes }                     // GPU estimate: RGBA8 + mips, and vertex/index buffers
}
```

### Bones

Each bone's local x points to its child, and local z is its bend axis. A positive rotation about local z flexes: elbows,
knees, fingers, the wrist toward the palm, the spine and neck forward, the jaw open, the upper lid shut (the lower lid
rises with a negative rotation). The thigh swings forward with a negative z rotation. The upper arm swings out with +y on
the left and -y on the right. The two sides use mirrored frames, so they agree about local z and are opposite about x
and y. The pelvis and spine twist about local x.

Bone list (75): root, pelvis, spine1-3, neck, neck2, head, jaw, eye_L/R, lidU_L/R, lidL_L/R, browIn_L/R, browOut_L/R,
cheek_L/R, corner_L/R, lipU, lipL, and on each side clavicle, upperarm, upperarmTw, forearm, forearmTw, hand, thumb1-3,
index1-3, middle1-3, ring1-3, pinky1-3, thigh, calf, foot, toe.

A pose rotation `R` (degrees, `R = Rx * Ry * Rz`) and translation `t` (bone-local metres) sit on top of the bind local
transform: `local = bindLocal * [R | t]`.

Skinning: `skin_i = world * posed_i * bind_i^-1`, with 4 weights per vertex.

Drawing (chardraw.js): neighbouring submeshes that share a shader and maps are drawn as one batch (all gear materials
share the gear program and atlas), strands last with blending; the shadow pass draws neighbouring casters (not eyes,
mouth or strands) as one batch, from LOD1.

### Driving from the game

`posePuppet(inst, P, Q)` (src/render/char/retarget.js) takes render's puppet (`src/render/puppet.js`, after
`solvePuppet` and `toWorld`). Pelvis, spine, neck and head copy the puppet's frames. Arms and legs aim along the
puppet's joints and bend in the plane those joints make. The feet turn to the puppet's toes, and the lower ankle is put
at the puppet's ankle height. `Q[P_FISTL]` and `Q[P_FISTR]` close the hands.
