# Neon freight yard

| | |
|---|---|
| id | `neon_freight_yard` |
| City | Halogen: the Current. *What runs through one runs through all.* |
| Home of | Breaker Nine, Redline |
| Break | Wall: the container stack at either end |
| Second area | Below: the roofs of a moving freight train in the cutting |

**In one breath:** Halogen's freight yard at two in the morning, light rain on concrete, stacked containers, gantry cranes hung with neon advertising, pylons humming over everything. Smash an opponent through a container's doors and out the far end, and both of you drop onto the roofs of a freight train thundering through the cutting below. The second area moves.

---

## Mood and light

- **Key:** the crane's mercury-vapour floodlight, cold green-white `#d6f0ff`, 1.0, high and front-left `[-0.4, 0.8, 0.45]`.
- **Rim:** hot magenta neon `#ff3fb4`, 1.6, from behind-right (the big billboard on the gantry).
- **Fill:** sky `#3a2230` (light-polluted cloud), ground `#101418`, 0.4. **Fog:** rain haze `#2a1c22`, 12 m to 80 m. Bloom 0.8.
- **Wet floor:** material 6 (wet floor) with neon smears baked into the vertex light; no screen-space reflections.
- **Palette:** magenta, cyan, sodium orange, wet black concrete, container colours (rust red, teal, ochre). All brand names on signs are invented and readable as Halogen's own.
- **Readability:** the neon stays above 300 cm or far; container stacks behind the fighters are dark teal and rust.

## Background life

| Where | What | When |
|---|---|---|
| back | Freight trains roll through the yard behind the containers, wagons and lit cab | every 25 s |
| back | Neon signs flicker in their own rhythms; one buzzes and dies on heavy hits, comes back | always / heavy hit |
| far | **Halogen's strand** rides the overhead lines: a bead of light running pylon to pylon | always |
| far | The night market beyond the fence: steam, strings of bulbs, people under awnings | always |
| back | Pylon insulators spark in the rain | random 5–12 s |
| mid | Rain on the containers, puddles shiver | always / heavy hit |
| back | A yard worker in a reflective jacket ducks behind a reach stacker | round start |
| mid | The end containers dent and their doors spring a hinge | each crack |

## Area 1: Container row (half width 620 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Spreader hook** (pair) | ±520, hanging from the crane | Swing on it and kick: about 2 m, mid, 750, launches, about −10 on block | Swing up and over the opponent (corner escape) | Escape and long swing. |
| **Pallet jack** (pair) | ±250 | Shove it rolling along the floor: 14f, **low**, 550, knockdown; it eats one projectile. Back in 12 s | (same) | A low projectile that beats standing guard. |
| **Junction box** | 0, at the foot of a sign pole | Throw the breaker: the sign overhead shorts and drops a shower of sparks 1.3 m in front. Hazard at 24f, mid, 650, spinning knockdown | (same) | Centre control. 15 s shared. |

```
   y
 600 |   [ NEON SIGN ]======= gantry crane =======[ NEON SIGN ]
     |    (hook)                  |pole|                    (hook)
 260 | [box ][box ]                 |  |                 [box ][box ]
     | [cont][cont]  [jack]     [junction]     [jack]   [cont][cont]
   0 |=[wall][wall]====== wet concrete, rail lines ==========[wall][wall]=
     |-620    -520      -250          0           250       520    620
     |   the edge of the stack drops into the cutting (camera side, below)
```

## The break: the end container (either end)

- Wall, side **both**, within 110 cm; 3 cracks (dents, sprung hinges), then **wallsplat**, **hard** or **launch**; supers always.
- **Transition (160 frames):** the doors burst, the defender tumbles through the empty container, out the far end and off the stack; the attacker leaps after; both land on the roofs of a train passing below. 1000 damage.
- Arrival: attacker −220, defender +120 (mirrored).

## Area 2: Night freight (half width 540 cm)

The roofs of two coupled box wagons rolling at speed out of the yard: a steel walkway plate bridges the coupling at the centre. The yard, pylons, signals and the city streak past; every 30 s the train runs through a short tunnel and the light dims to 60% with orange tunnel lamps strobing by (gentle, capped by "less flashing").

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Roof hatch** (pair) | ±460, a hatch with a ladder rail | Kick off the hatch lid and flip over the opponent (corner escape) | (same) | The corner escape. |
| **Loose pipe** (pair) | ±220, strapped lengths of steel pipe | Throw a spinning pipe: 14f, mid, 600 | (same) | Poke. Back in 12 s. |
| **Coupling lever** | 0 | Kick the lever: the wagons jolt and the roof plates buck 0.5–2.3 m in front. Hazard at 20f, **low**, 600, knockdown | (same) | Centre low. 15 s shared. |

```
   y
 400 |  ---> the city, pylons and signals streak past right to left --->
     |  (hatch)       (pipe)       [lever]       (pipe)        (hatch)
   0 |=[ box wagon roof ==============]=plate=[============== box wagon roof ]=
     |-540  -460        -220          0           220          460  540
```

## Music (for audio)

- `neon_freight_yard`, part a: dark electronic and industrial at 120 bpm: a pulsing bass, metallic percussion designed from rail clanks, an electrical hum drone tuned to the key. The oath motif on a filtered synth lead.
- Grows: distortion opens up, a second bass line, hi-hats double.
- Part b: 132 bpm; the wheels' clack-clack locks to the beat; a train horn at the end of each phrase.
- Ambience `neon_freight_yard_rain`: rain on steel, transformer hum, distant trains, buzzing neon.

## Budget plan

| | Container row | Night freight |
|---|---|---|
| Structure | containers 24k, ground (subdivided, wet) 10k | wagon roofs 20k |
| Dressing | cranes 16k, neon signs 8k, pylons + wires 10k | passing scenery (instanced looping segments) 30k, tunnel 6k |
| Objects | 6k | 4k |
| Backdrop | city + market 12k | |
| Debris | 6k (doors, panels) | |
| **Total** | **92k** | **60k → 152k (declare 170k)** |

- Draw calls: yard 24 (neon is material 5 emissive, one range), train 20.
- Textures: 10 MB (sky strip, neon glyph atlas 1024² for the invented signs).
- The moving train area: scenery is a looping instanced strip; the fight plane itself never moves in sim coordinates.

## Fairness and notes

- Mirror-fair. The train moves left in the picture only; the sim has no drift (no pull).
- Story: chapter 5 (the grid goes wild, Halogen goes dark for a night).
