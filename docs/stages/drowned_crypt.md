# Drowned crypt

| | |
|---|---|
| id | `drowned_crypt` |
| City | Orison: the Vigil. *We remember those who came before.* |
| Home of | Ossuary, Mirrorjack |
| Break | Wall: the name-stone wall at either end of the causeway |
| Second area | Behind: the drowned street of Orison's old quarter |

**In one breath:** under Orison's old quarter, the crypt the delta crept into. The fight is on a raised flagstone causeway between two aisles of black water. Candles float on the water in front and behind, names are carved into every stone, and the keeper's punt is moored at the pillars. Break through an end wall of names and the fight goes on in the street that drowned three hundred years ago.

---

## Mood and light

- **Key:** candlelight, warm `#ffb25e`, 0.9, low and from front-left `[-0.5, 0.35, 0.79]`: the great candle stand on the causeway edge. Low key, long upward shadows on faces.
- **Rim:** cold teal light reflected off the water, `#4fd0c0`, 1.2, from below-behind, with rippling caustics on the vaults.
- **Fill:** sky `#0a1416`, ground `#0f1a16`, 0.35. **Fog:** a low mist `#0e1c1e`, 6 m to 35 m, thickest at the waterline. Bloom 0.6 (candles).
- **Palette:** bone white, verdigris green, black water, candle gold, the dull red of old reliquary enamel.
- **Readability:** the vault walls behind the fighters are dark; the floating candles stay below 40 cm (on the water) or high in niches.

## Background life

| Where | What | When |
|---|---|---|
| front / back | Floating candles drift slowly on the water, a few gutter out and relight | always |
| back | Names carved in the walls catch the light as the reflections ripple | always |
| back | A drop falls from the vault into the water; rings spread | random 2–5 s |
| back | Ossuary's puppet-like reliquary figures in the niches turn their heads to watch | heavy hit |
| mid | Candles near the hit point gutter in the shock | heavy hit |
| back | Far bells of Orison above, heard through stone: the hour tolls | every 60 s |
| mid | The end walls crack, dust and a trickle of water run out | each crack |
| back | The water level rises a few centimetres over the match (cosmetic) | always |

## Area 1: The crypt of names (half width 560 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Punt pole** (pair) | ±470, leaning on the pillars | Sweep it along the floor: 15f, **low**, long reach (to 2.4 m), 600, knockdown, about −10 on block | Pole-vault over the opponent (corner escape) | Escape and a long low. |
| **Reliquary lantern** (pair) | ±240, iron lanterns on hooks | Lob it: 14f, mid, 550, a splash of candle flame | (same) | Anti-air lob. Back in 12 s. |
| **Bone chandelier** | 0, hung over the causeway on a chain | Knock the catch: the chandelier drops 1.3 m in front of you and is hauled back up. Hazard at 26f, overhead, 700, ground bounce | (same) | Centre overhead. 15 s shared. |

```
   y
 450 |   (( ribbed vaults, rippling caustics ))      [chandelier on chain]
     |  |names|  |pillar|                                     |pillar|  |names|
 150 |  |wall |  (pole)    [lantern]        |bones|     [lantern]    (pole) |wall |
   0 |~~|=====|======= flagstone causeway =============================|=====|~~~
     |-560  -470       -240                  0                240      470  560
     | ~ black water and floating candles in front (camera side) and behind ~
```

## The break: the wall of names (either end)

- Wall, side **both**, within 110 cm of the wall; 3 cracks, then **wallsplat**, **hard** or **launch**; supers always.
- **Transition (160 frames):** the name stones burst outward, the defender is carried through on a rush of crypt water and slides down a flooded stair; the attacker wades after. 1000 damage.
- Arrival: attacker −220, defender +130 (mirrored).

## Area 2: The drowned street (half width 600 cm)

A street of the old quarter, drowned in the Unthroning, standing in a vast air pocket under the new city: house fronts with closed shutters, an iron street lamp still burning, a market barrow, a fallen bell tower lying across the far end with its bell half in the water. Knee-deep water, a shaft of grey light from a crack far above.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Hanging shutter** (pair) | ±500, a house shutter on one hinge | Swing on it and kick: about 1.6 m, mid, 700 | Kick off it and flip over the opponent (corner escape) | Escape and swing. |
| **Stone urn** (pair) | ±250, by a doorway | Hurl it: 15f, mid, 600, knockdown | (same) | Lob. Back in 12 s. |
| **Sunken bell** | 0, half in the water | Strike it: a shock wave runs through the water 0.5–2.3 m in front. Hazard at 22f, **low**, 650, knockdown | (same) | Centre low. 15 s shared. |

```
   y
 600 |   crack of grey light far above          house fronts, shutters closed
     |  [house]  (shutter)    [urn]        (( bell ))       [urn]   (shutter)  [house]
   0 |~~~~~~~~~~~~~~~~~~~~~~~~~~~ knee-deep street water ~~~~~~~~~~~~~~~~~~~~~~~~~~~~
     |-600     -500          -250             0              250         500     600
```

## Music (for audio)

- `drowned_crypt`, part a: a slow wordless chant of low voices (about 60 bpm), a tolling bell motif, water drips tuned to the key as percussion, solo cello. The oath motif sung by one voice.
- Grows: a heartbeat bass drum, more voices, the cello rises an octave.
- Part b: the street's wide echo; the chant turns into call-and-response; the bell motif heard as if under water (filtered).
- Ambience `drowned_crypt`: water lapping, drips, candle flutter, distant bells through stone.

## Budget plan

| | Crypt | Street |
|---|---|---|
| Structure | vaults + pillars 34k, causeway 10k | house fronts 34k, fallen tower 10k |
| Dressing | niches + reliquaries 10k, punt 3k, candles (instanced) 4k | lamp, barrow, debris 8k |
| Objects | 6k | 5k |
| Water | 6k | 6k |
| Debris | 8k (name stones) | |
| **Total** | **73k** | **63k → 144k (declare 165k)** |

- Draw calls: crypt 20, street 20.
- Textures: 12 MB including a tiling "carved names" detail texture 1024² (5.6 MB) for the walls. The carving is too fine for vertices; asking render for one detail-texture slot on material 0.

## Fairness and notes

- Mirror-fair. The punt pole's low reach and the chandelier's overhead make the crypt a mix-up stage.
- Story: chapter 9 (Calla hides Orison's strand among the drowned): a faint thread of light lies under the water among the names.
