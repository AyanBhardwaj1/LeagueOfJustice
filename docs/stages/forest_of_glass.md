# Forest of glass

| | |
|---|---|
| id | `forest_of_glass` |
| City | Hollowglass: the Ember. *We tend the fire and do not feed it.* |
| Home of | Kiln, Understory |
| Break | Floor: the crust of fused glass over the hollow roots shatters |
| Second area | Below: the roots, a cavern of glowing glass roots |

**In one breath:** the Ringing Grove at deep twilight. Trees turned to glass by the Regent's fire three hundred years ago still grow here, moss on their trunks, slow amber light running up inside them like embers in a pipe. When anything hits hard, the whole grove rings. The forest floor is a crust of fused glass sand over hollow ground, and it does not hold forever.

---

## Mood and light

- **Key:** the last of the sky, refracted through the glass canopy: pale teal-white `#bfeee6`, 0.95, from high and front-left `[-0.3, 0.85, 0.43]`. Cool, soft, even.
- **Rim:** the trunks' inner glow, warm amber `#ffae4a`, 1.3, from behind. (This stage inverts the warm-key habit of Tidal lock: cool key, warm rim.)
- **Fill:** sky `#2a2a4a` (violet), ground `#16241a` (moss), 0.5. **Fog:** `#1d2a34`, 10 m to 60 m. Bloom 0.7.
- **Caustics:** baked rainbow caustics on the ground and lower trunks, plus one slow scrolling caustic overlay in render (≤ 0.2 ms).
- **Palette:** teal, amber, violet, moss green, pale fungus white-green, and prisms of every colour in small doses.
- **Readability:** no trunk sits directly behind the spawn points; glowing trunks stand at ±360 and beyond, and behind 2 m.

## Background life

| Where | What | When |
|---|---|---|
| back | Amber light runs slowly up the trunks and fades at the crowns | always |
| back | Glass leaves turn in the wind and ring; a chord swells and fades | always / heavy hit (louder, leaves shiver) |
| mid | Pale fungus on the roots pulses faintly | always |
| far | Hollowglass's furnace chimneys glow orange over the treeline; sparks rise | always |
| back | A herd of deer with frosted-glass antlers steps between far trunks and bolts | every 60 s / heavy hit |
| front | Motes of glowing pollen drift through the camera | always |
| mid | Cracks spider through the ground crust with light inside them; the grove's ringing goes off-key | each crack |
| back | The whole grove rings one long note | KO |

## Area 1: The Ringing Grove (half width 600 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Bent sapling** (pair) | ±490, a young glass sapling bowed to the ground | Let it go: it whips up in front of you. Hazard at 14f, mid, 650, spinning knockdown, 10 s cooldown | Grab it and let it fling you over the opponent (corner escape) | Corner escape and a quick corner punish. |
| **Shard drift** (pair) | ±240, heaps of fallen glass leaves | Kick a spray of leaves: 11f, fast low arc, mid, 450, short hitstun | (same) | A quick poke that leads into a dash. Back in 10 s. |
| **Bell stump** | 0, a hollow glass stump | Strike it: the grove rings and a curtain of hanging leaves shatters down 1.2 m in front. Hazard at 26f, overhead, 650, knockdown | (same) | Centre overhead. 15 s cooldown shared. |

```
   y
 500 |   ~ glass canopy, violet sky through it, leaves ringing ~
     |  ||  ||        ||                ||                ||        ||  ||
 300 | (fused  ) (sapling)      ||      ( leaf curtain )      ||  (sapling) (fused  )
     | ( trunks)  bowed  [drift]            [stump]            [drift] bowed ( trunks)
   0 |=(  wall )=================[ glass crust: breaks ]=====================(  wall )=
     |-600     -490      -240      -150       0      150      240     490     600
```

## The break: the glass crust

- Zone −150 to +150; 4 cracks (spidering light, off-key ringing); then **hard** or **bounce**; supers always.
- **Transition (150 frames):** the crust shatters like thin ice, both fighters fall 4 m through a ringing rain of shards into the roots. 1000 damage.
- Arrival: attacker −220, defender +120 (mirrored).

## Area 2: The roots (half width 500 cm)

A cavern under the grove: the trees' glass roots arch down and cross into columns, glowing brighter than the trunks above. Shelves of fungus, still pools, a constant soft chord. **Hollowglass's strand fell here**: a thread of white-gold light winds through the roots behind the fight; it is the source of the singing.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Root loop** (pair) | ±420, a hanging loop of root | Swing from it feet first: about 1.8 m, mid, 700, about −9 on block | Swing up and over the opponent (corner escape) | Escape and long swing. |
| **Puffball** | 0, a giant pale fungus | Stamp on it: a cloud of glowing spores bursts 1.2 m in front. Hazard at 20f, mid, 600, spinning knockdown | (same) | Centre control. 15 s cooldown shared. |

```
   y
 400 |  \\ glass roots arch down //   strand of light winding behind   \\ roots //
     |  (loop)          ~ pools ~          [puffball]        ~ pools ~         (loop)
   0 |=======================================================================
     |-500 -420                               0                            420  500
```

## Music (for audio)

- `forest_of_glass`, part a: glass harmonica, bowed wine glasses, plucked glass tines (kalimba-like), slow 5/4 at about 76 bpm, airy and strange. The oath motif on the glass harmonica.
- Grows: tuned glass percussion, a low cello, the leaves' chord rising a step each health quarter.
- Part b: the roots *sing*: a sustained wordless chord under everything, a pulse like a heartbeat, faster (about 96).
- Ambience `forest_of_glass_twilight`: ringing leaves, wind, distant furnace roar, crickets.

## Budget plan

| | Grove | Roots |
|---|---|---|
| Structure | 14 hero trunks 42k (3k each), ground crust 12k | root arches and columns 40k |
| Dressing | far trunks as cards 6k, fungus and moss 10k, instanced leaves 8k | fungus shelves 8k, pools 4k |
| Objects | 6k | 4k |
| Debris | 10k (instanced shards) | |
| **Total** | **84k** | **56k → 150k (declare 170k)** |

- Draw calls: grove 22, roots 18.
- **Render request:** a glass material (refraction faked by fresnel + inner-glow gradient, no screen read). Asking render for material id 7 "glass". Until then trunks use 5 (emissive) with a dark albedo.
- Textures: 8 MB (sky strip, caustic tile 512², pollen sprite).

## As built

Data `data/stages/forest_of_glass.json` (passes stagecheck), scene script `tools/stagebuild/scenes/forest_of_glass.mjs`, files in `assets/stages/forest_of_glass/`.

- **Grove:** 48.3k triangles, 15 ranges, 30 crust break pieces. Glass trunks (material 7: amber inside, teal at the crown) bent and tapered along their paths, with root flares, moss collars and dim fungus. No trunk stands behind the spawns: the nearest are at x ±3.5, 2.9 m back. The walls at ±6 are three fused trunks over a fused-sand buttress. The leaf curtain over the centre is the bell stump's hazard. The canopy and far trunks (`far`), Hollowglass's chimneys and the treeline sit within 220 m.
- **Roots:** 8.1k triangles, 10 ranges. Earth walls, glass roots arching down and twisting into columns, still pools, dim fungus shelves, and the strand winding behind the fight (`life:strand`). The ceiling (`casts: false`) has the hole above the middle, plus a bake-only enclosure.
- Whole stage 56.4k triangles of the declared 170k, 1.74 MB. Not yet shot through render, and frame time is not measured.

## Fairness and notes

- Mirror-fair. The bell stump overhead and the shard drift low-arc poke give centre and mid-screen different answers.
- Story: chapter 4; Ngaire and Marisol keep the strand.
