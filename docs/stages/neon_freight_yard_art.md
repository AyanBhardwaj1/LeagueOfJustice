# Neon freight yard: art brief

Owner: **stages2**. Readers: render (shaders, camera, scene loader, life emitters), audio (cues), art (fighter colour check), qa (budget and screenshots).
Game data: `data/stages/neon_freight_yard.json`. Design: `docs/stages/neon_freight_yard.md`. Scene script: `tools/stagebuild/scenes/neon_freight_yard.mjs`.
Scene files: `assets/stages/neon_freight_yard/container_row.json|.bin` and `night_freight.json|.bin`, built with `node tools/stagebuild/build.mjs neon_freight_yard`.

**The picture we are making:** Halogen at two in the morning, in light rain. Wet black concrete holds smears of magenta and cyan. Two container stacks frame the fight, a mercury floodlight hangs overhead, the signs buzz high up and far off, and a freight train slides past behind the back row. Then the container doors burst, and both fighters land on the roofs of a train running fast through the cutting, with the lit city streaming past behind.

---

## 1. Coordinates and framing

- Metres, area-local, sim axes: x right, y up, z toward the camera. Fight plane z = 0, floor y = 0.
- Container row origin `[0, 0, 0]`. Night freight origin `[0, −9, 0]` (9 m down in the cutting; render now handles any origin z, but both areas sit at z = 0).
- Camera at rest is about z +6.9, eye 1.4 m. The frame top at depth z is about 1.4 + (6.9 − z)·tan 12°: 5.4 m at z −12, 7 m at z −20, 9 m at z −30. So landmarks that should be seen sit far back, and the overhead gantry beam (y 6.95–7.45 at z −1.42) stays off-frame at rest, as it does in Tidal Lock.

| Band (at the fight plane) | Content | Value | Temperature |
|---|---|---|---|
| 0–0.8 m | wet concrete, pallet jacks, kerb, junction box base | mid, glossy | mixed neon smears |
| 0.8–2.2 m | **fighters**; behind them: the back row's dark teal and rust ribs, the train | dark | cool |
| 2.2 m up | YARD 4 sign, corner neon on the upper end containers, hooks, far signs, crane, pylons | bright accents on dark | magenta / cyan / sodium |

## 2. Layers

### Container row (half width 620)

| Layer | z (m) | What |
|---|---|---|
| Foreground | +1.5 to +2.2 | the yellow-black kerb at z 2.13 (bottom edge of the frame), flush crane rail at z +1.5. Nothing stands up in front of the fighters. |
| Fight plane | −1.3 to +1.2 | end stacks at x ±6.2 (the walls): a lower 40 ft container whose door end is the breakable wall, a top container with its own door end, a third tier staggered behind. Pallet jacks at ±2.5, the junction box at 0 (z −1.05), spreader hooks hanging at ±5.2 (z −0.4) |
| Near back | −1.5 to −7.6 | the sign pole with the cyan YARD 4 sign (z −1.46, y 2.74), crane legs outside the walls at ±9.4, the back row of containers (z −5.84 to −3.4, one high, with a 5.8 m gap in the middle), the yard track at z −6.58 with sleepers and rails |
| Mid back | −10 to −48 | row B containers (z −13 to −10.6), a far block (z −24 to −21.6, its containers given rails, corner posts and door seams, washed by four sodium yard lamps on 8 m posts at z −19.2) carrying the HALOGEN (sodium) and LINE 9 (magenta) signs, a big gantry crane (beam y 12.4), warehouses (z −34) with sodium lamps, OHMSTEAD in violet at (30, 6.4, −29.9), the night market (z −40 to −48) with bulbs and its vertical MARKET sign, the boundary fence (z −37.5) |
| Far | −110 to −220 | pylons and catenaries (z −110 to −124; the strand runs along them), the city of Halogen as blocks with window points (material 2) at z −196 to −220. These ranges are `far` (key mask). |
| Sky | dome r 232 | material 3, the moon placed behind the camera so a rain night shows none |

### Night freight (half width 540)

| Layer | What |
|---|---|
| Fight plane | two box-wagon roofs (y 0, x ±0.42 to ±5.55): walkway band, ribs, curved shoulders, a steel plate across the coupling gap at x 0. The walls are double-stack well cars beyond ±5.55 with a bulkhead and yellow handrail at ±5.7. |
| Close back (scrolls) | `life:scenery`, 96 m that wraps: the next track, a retaining wall (z −7.6) with coloured panels and a sodium bulkhead lamp every 8 m (baked pools), catenary masts every 24 m with sodium lamps, contact wires at y 3.35, a signal gantry, cabinets, the NIGHT RAIL and AMPERLY billboards. Scroll speed −22 m/s. |
| Far (scrolls slowly) | `life:skyline`, 150 m that wraps: city blocks (z −140 to −180), pylons, the embankment, an elevated road with a river of headlights and tail lights (material 2). Scroll speed −2.2 m/s. |
| Below | wagon sides down to y −3.35 (number band, ladders, red marker lamps, bogies), only seen in wide shots |

## 3. Materials

- Concrete: material 6 (wet floor), sRGB about #3c3e42 with puddles, expansion joints, oil. Neon smears come from the baked low point lights plus render's four `use:'smear'` lights (x −5.0 magenta, 0 cyan, −7.5 sodium, 7.0 violet).
- Containers: corrugated (real zigzag ribs, 0.3 m period), rust red, teal, ochre, slate, green, cream, maroon, blue, grimed with fbm streaks. Door ends have leaves, lock rods, hinges and a frame.
- Steel: material 4. Neon tubes: material 5 (emissive), stroke font on black backing boards. City and market windows: material 2. Sky: material 3. Material 8 is never written.
- Every name is invented: AMPERLY, CURRENT (the bolt in a ring), HALOGEN, LINE 9, OHMSTEAD, MARKET, YARD 4, NIGHT RAIL.

## 4. Light bake

- Not baked: the live key (render's mercury floodlight from front-left).
- Baked: the second floodlight (spot at [4.4, 6.4, −0.68]), sign washes (magenta and cyan points at the corner neon, sodium and magenta at the far block, violet at OHMSTEAD), sodium at the warehouses, 8 low no-shadow neon points over the puddles, a faint magenta city glow from behind. Night freight: masts' sodium spots on the cutting wall, a cold-blue spot on the roofs, red marker lamps.
- Sky #5a3a5e × 0.3, ground #101418 × 0.1, 28 samples, one bounce.

## 5. What moves (life emitters in the scene file)

| id | emitter | range / where |
|---|---|---|
| yard_train | `path` x from −80 to +80 m, 9 s, every 25 s | `life:yard_train` (pivot on the track z −6.58). Built at x 0. Nothing is left at the parked spot. |
| neon_flicker / neon_die | `lights` | `neon`, `life:neon_die` (the YARD 4 sign dies on a heavy hit) |
| strand | `strand` | along the pylon tops |
| rain, puddle_shiver, night_market, insulator_spark, yard_worker, crane_trolley | particles and beacons | positions in the scene file |
| container_dent / container_burst | `debris` | the break pieces |
| scenery / skyline | `scroll` along x, wraps 96 m / 150 m | `life:scenery`, `life:skyline` |
| catenary, tunnel, signal_pass, rain_streak, wheel_sparks, horn | flags, lights, particles | night freight |

## 6. How it breaks

- The wall: the door end of the lower end container on the side the defender hits (`doors_l` / `doors_r`, side −1 / +1). Three cracks (dents) and then it bursts.
- Pieces (26): door leaves in halves, four lock rods, the header, small panels, crack stages 1 to 3, per side.
- Broken (`burst_l` / `burst_r`): the container open end to end. Ribbed inside walls, a plywood floor, the far end blown open onto the dark cutting, one leaf swung flat against the stack, bent rods on the floor.

## 7. Ranges and budget

- Container row: 17 ranges (15 drawn intact, 15 drawn broken). Night freight: 11 ranges.
- Triangles: about 52k + 23k = 75k, against a declared budget of 170k. About 3.1 MB of scene files, no textures.

## 8. Not done yet

- Render now runs `path` (yard_train), `scroll` (scenery, skyline) and the smear lights, but they have not yet been seen moving in the browser. The rest are cue names with positions.
- There are no lightmaps (vertex bake only) and no texture atlas.
- Nothing has been measured on the founder's Mac.
