# Slate quarry, in a storm

| | |
|---|---|
| id | `slate_quarry` |
| City | Cairnmoor: the Stone. *What we break, we mend.* |
| Home of | Gravel Saint, Bramble & Burr |
| Break | Floor: the terrace floor, undercut by an old gallery, collapses |
| Second area | Below: the old slate gallery under the terrace |

**In one breath:** Arrieta's Terrace, the deepest working bench of the Cairnmoor quarry, at dusk in a highland storm. Rain sheets off a black slate face behind the fighters, the quarry falls away in giant terraces in front of them, a haul crane swings loose in the wind above. Crack the terrace floor enough and it drops both fighters into the gallery the old miners cut beneath it.

---

## Mood and light

- **Time and weather:** dusk, a full storm: driving rain from the left, wind gusts, lightning over the ridge every 8–20 seconds.
- **Baked key:** a rack of tungsten work lamps on the crane gantry, front-right and high. `#ffcf8a`, 1.0, toward `[0.5, 0.7, 0.51]`.
- **Rim:** the storm sky, cold slate-blue `#8fa3c4`, 1.2, from behind-left.
- **Fill:** sky `#2a3242`, ground `#15181c`, 0.4. **Fog** `#20262f`, 12 m to 70 m (the rain eats distance).
- **Lightning:** a render life cue, not baked: the key and rim spike for 2 frames, dip, spike for 3 (white-violet `#e8e6ff`), thunder 1–3 s later from audio. With "less flashing" on, the spike is capped at 30% and slower.
- **Palette:** wet black slate, blue-grey, rust orange (machinery), warm tungsten, white rain streaks. Gravel Saint's brass pins catch the lamps.
- **Readability:** the slate face behind the fighters is the darkest thing on screen; rain streaks stay thin and dim below 200 cm.

## Background life

| Where | What | When |
|---|---|---|
| back | The haul crane's jib swings on its slew, hook block clanking against the slate face | always |
| back | Waterfalls of runoff pour down the slate face in white threads | always |
| far | Cairnmoor's grey roofs in the valley, lit windows; a car's headlights on the switchback road | always / every 40 s |
| far | Lightning over the ridge, thunder rolling down the valley | random 8–20 s |
| mid | Rain splashes on the bench (flipbook decals), puddles shiver on heavy hits | always / heavy hit |
| back | A loose slate slides from the face and shatters on the bench edge | heavy hit |
| back | Cairnmoor's strand glows in a seam of the slate face (until chapter 2 of the story takes it) | always |
| mid | Cracks: slates on the floor tilt, rainwater drains away into the gaps with a gurgle | each crack |
| front | A gust drives a sheet of rain across the camera | random 15–30 s |

## Area 1: Arrieta's Terrace (half width 600 cm)

A shelf of wet slate 4 m deep cut into the face. At each end of the fight a dry-stone wall of stacked slate blocks (the walls). Rails for the slate carts run along the back.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Haul cable** (pair) | ±490, the ropeway's dangling cable and hook block | Swing forward on it and kick: about 2 m of travel, mid, 750, spinning knockdown, about −9 on block | Swing up and back over the opponent (corner escape, strike-invulnerable in the air) | The corner escape, plus a committal long-range swing. |
| **Slate stack** (pair) | ±240, roofing slates stacked on pallets | Pull a slate and fling it flat like a blade: 12f, very fast, but **high**: crouching beats it. 500 | (same) | The fastest throwable in the game, and the only one you can duck. A read, not a free poke. |
| **Spoil chute** | 0, a timber chute from the bench above | Knock the chute gate out: wet scree pours down 1.3 m in front of you. Hazard at 24f, **overhead**, 700, ground bounce | (same) | Centre control that beats crouching. 15 s cooldown shared. |

```
   y
 520 |     crane jib ~~~~ sways ~~~~ [lamps]
     |  ////// slate face, runoff threads, drill lines \\\\\\\\\\\\\\\\\\\\\\\\\\\\\\
 300 |            |cable|                [chute]                |cable|
     | [dry      (|hook |)  [slates]       |  |       [slates]  (|hook |)   dry ]
 100 | [stone]                              scree                            [stone]
   0 |=[wall]=================[ undercut floor: breaks ]=======================[wall]=
     |-600   -490       -240       -150    0    150      240        490       600
     |          the quarry drops away in terraces toward the camera
```

## The break: the undercut floor

- Zone −150 to +150, 4 cracks (heavy/special 1, super 2), then a **hard** or **bounce** knock breaks it; a super breaks it at any crack level.
- **Transition (160 frames):** the slates buckle, the floor drops away in a slide of rock and rain, both fighters fall 5 m into the dark gallery and land on its floor in a burst of slate dust; rain pours down through the new hole. 1000 damage per `rules.transition`.
- Arrival: attacker −230, defender +110 (mirrored), defender wakes after 36 frames.

## Area 2: The old gallery (half width 500 cm)

A slate miners' gallery cut a century ago: a low roof of slate held up by timber pit props, rail tracks, an old ore cart, carbide lamps on hooks still burning where the collapse opened it. The hole above pours a column of rain and grey storm light into the middle of the gallery. A flooded side passage glimmers behind.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Pit prop** (pair) | ±420, timber props holding the roof | Kick the wedge out: a shower of roof slates falls 1.2 m in front. Hazard at 22f, overhead, 600, knockdown | Kick off the prop and flip over the opponent | Corner escape and a corner overhead. 10 s cooldown. |
| **Ore cart** | 0, on the rails | Shove it: the cart rolls along the rails in your facing direction, mid, 700, hard knockdown; it eats one projectile. Back in 15 s | (same) | A big slow wall that covers your approach. |

```
   y
 400 |  ~~~~ slate roof ~~~~|  rain column + storm light  |~~~~ slate roof ~~~~
     |   |prop|                 ( (  ore cart  ) )                  |prop|
   0 |===|====|==============#=====rails=====#========================|====|====
     |-500 -420                       0                            420  500
```

## Music (for audio)

- `slate_quarry`, part a: a slow stomping 6/8 (about 72 bpm, felt as a heavy two), bowed fiddle drone, a low wordless male choir hum, anvil-like hammer strikes on the downbeat, thunder rolls pitched into the key. The oath motif on low horns.
- Grows: a second drum layer, the choir opens to an "ah", the fiddle starts double stops.
- Part b: inside the rock: drums close and dry, the drone drops an octave, the stomp doubles, the reverb short and hard. Gravel Saint's line: slow and immovable.
- Ambience `slate_quarry_storm`: rain on slate, wind gusts, crane chains, distant thunder.

## Budget plan

| | Terrace | Gallery |
|---|---|---|
| Structure | slate face 30k, bench + terraces below 18k, walls 8k | roof + walls 26k, props + rails 8k |
| Dressing | crane 10k, lamps, carts 6k | ore cart, lamps, passage 8k |
| Objects | 6k | 4k |
| Backdrop | valley + town 10k | none (closed) |
| FX meshes | rain cards (instanced) 4k | rain column 2k, dust 1k |
| Debris | 12k (slate slabs) | |
| **Total** | **92k** | **49k → 153k with debris (declare 170k)** |

- Draw calls: terrace 22 (8 ranges, 3 objects, 6 life: rain, runoff, crane, lightning, splashes, gust), gallery 18. Transition 30.
- Textures: 8 MB (sky strip with storm clouds, rain streak + splash flipbook atlas).
- The swinging crane, rain and runoff are vertex-shader animated; lightning is a uniform change, no geometry.

## As built

Data `data/stages/slate_quarry.json` (passes stagecheck), scene script `tools/stagebuild/scenes/slate_quarry.mjs`, files in `assets/stages/slate_quarry/`.

- **Terrace:** 28.8k triangles, 17 ranges, 20 floor break pieces (the slabs inside |x| < 1.5 m are the `floor_intact` range; `floor_broken` shows the torn slab edges and a 5 m drop). Wet slate slabs (material 6) in rows; the slate face 0.5 m behind the rails with stepped, tilted strata; three benches climbing behind it; dry-stone end walls; cart rails and an old slate cart; the crane jib and its four-lamp tungsten rack overhead (`casts: false`); the spoil chute hung from the bench above; the strand as a short glowing seam low in the face (`life:strand`). The valley and town (`far`, key mask) sit beyond the right corner.
- **Gallery:** 7.7k triangles, 9 ranges. Tool-marked slate walls, timber props, the cap beam, carbide lamps on hooks, the ore cart on rails across the fight, fallen slabs, the flooded side passage, the roof (`casts: false`) with the hole above the middle, a bake-only enclosure.
- Whole stage 36.5k triangles of the declared 170k, 1.38 MB. Render's loader shows 28 to 44 draws per frame with fighters, measured on SwiftShader. Frame time is not measured (no GPU here).
- Changes from the plan: the gallery's pull is `draught 1` (the plan said wind 1 or none). The draw-call budget is declared as 26. The rain, lightning, runoff, crane swing and rain column are life emitters for render; none of them is geometry.

## Fairness and notes

- Mirror-fair; the high slate is deliberately duckable so a fast throwable is not free.
- Lightning never fires during a super flash or the last hit of a round (render checks `phase`).
- Story: chapter 2 (the quarry collapse frightens the council into signing); the gallery is where Tomás's father worked.
