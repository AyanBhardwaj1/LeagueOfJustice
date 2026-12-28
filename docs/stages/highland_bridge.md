# Highland bridge

| | |
|---|---|
| id | `highland_bridge` |
| City | Cairnmoor: the Stone. *What we break, we mend.* |
| Home of | Caber, Tremolo |
| Break | Floor: the crown of the central arch gives way |
| Second area | Below: the gorge ledge beside the waterfall |

**In one breath:** the long stone bridge over the Cairnmoor gorge on an autumn morning, mist rising from the river eighty metres down, heather on the hills, sheep on the far approach. A League monument, inspected every month by the Wardens: their winch and cradle are still clamped to the parapet. Hit hard enough over the central arch and the bridge, which never quite falls, falls.

---

## Mood and light

- **Key:** bright cool morning sun through mist, `#fff0d8`, 1.15, from the left and high `[-0.55, 0.7, 0.45]`.
- **Rim:** silver mist bounce `#cfe0e8`, 1.0, from behind.
- **Fill:** sky `#9fb4c8`, ground heather `#4a3a48`, 0.5. **Fog:** heavy mist `#c8d4dc`, 8 m to 60 m: the gorge fades away in layers. Bloom 0.35.
- **Palette:** heather purple, moss green, grey stone, white mist, rust (lamp posts), the yellow of gorse.
- **Readability:** misty backgrounds are bright, so the parapet behind the fighters is dark wet stone up to 110 cm, and fighters carry a stronger rim here.

## Background life

| Where | What | When |
|---|---|---|
| far | Mist rolls up the gorge in slow layers; the river glints far below | always |
| far | Sheep graze on the far approach; they scatter on heavy hits | always / heavy hit |
| far | A buzzard circles over the gorge | always |
| back | The Wardens' inspection plaque and cradle clamped to the parapet, the cradle swaying | always |
| far | Cairnmoor's grey roofs on the hill, the Games Field with its marked lanes | always |
| mid | Mortar dust trickles from the joints, a stone shifts | each crack |
| back | The wind gusts and the bridge hums (Tremolo's kind of sound) | random 10–20 s |
| mid | A loose stone drops from the parapet into the gorge; long silence; a far splash | heavy hit |

## Area 1: The span (half width 620 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Lamp post** (pair) | ±500, old iron lamp posts | Swing round the post feet first: about 1.8 m, mid, 750, spinning knockdown | Swing round and over the opponent (corner escape) | Escape and swing. |
| **Repair timber** (pair) | ±250, the Wardens' stack of beams | Throw a beam end over end: 17f, slow, mid, 750, hard knockdown; eats one projectile | (same) | The heaviest throwable. Back in 15 s. |
| **Inspection winch** | 0, the cradle winch on the parapet | Release the brake: the cradle cable whips taut across the deck at shin height 0.5–2.3 m in front. Hazard at 20f, **low**, 600, knockdown | (same) | Centre low. 15 s shared. |

```
   y
 300 |  mist, hills, the town on the far hill                 buzzard
 110 |  [refuge]  |lamp|  [timbers]     [winch+cradle]      [timbers]  |lamp|  [refuge]
   0 |==[ wall ]============== deck over the central arch: breaks ==============[ wall ]==
     |-620       -500       -250    -150      0      150      250       500       620
     |        \_____/   \_____/   \__ central arch __/   \_____/   \_____/
     |                       the gorge, 80 m down, mist and river
```

## The break: the central arch

- Zone −150 to +150; 4 cracks; then **hard** or **bounce**; supers always.
- **Transition (170 frames):** the keystone drops, the arch's crown falls away; both fighters ride the falling stones 9 m down onto the gorge ledge beside the waterfall. 1000 damage.
- Arrival: attacker −210, defender +110 (mirrored).

## Area 2: The gorge ledge (half width 460 cm)

A rock shelf on the gorge wall under the broken arch: the waterfall thundering behind, spray, ferns and moss, an old shepherd's hut wall, fallen bridge stones, the Wardens' rope ladder hanging down from the span. Narrow: the tightest second area in the game.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Rope ladder** (pair) | ±380, hanging from the broken span | Swing on it and kick: about 1.6 m, mid, 700 | Climb and drop over the opponent (corner escape) | Escape and swing. |
| **Fallen stone** (pair) | ±180, blocks from the arch | Heave a stone in a lob: 16f, mid, 700, knockdown | (same) | Lob. Back in 15 s. |

```
   y
 900 |   the broken arch above, the span's edge, the rope ladders hanging
     |   ||| waterfall |||          spray            ||| waterfall |||
 100 | (ladder)   [stone]          [hut wall]         [stone]     (ladder)
   0 |======================== wet rock ledge, moss =========================
     |-460 -380      -180               0                180          380  460
```

## Music (for audio)

- `highland_bridge`, part a: an original highland-flavoured reel: fiddle, frame drum, low whistle, a big brass swell at the phrase ends (about 116 bpm). The oath motif on the low whistle.
- Grows: the reel speeds up and a second fiddle harmonises.
- Part b: the waterfall's roar as a white-noise bed; the music drops to a heavy drum and a drone, then climbs back to the reel.
- Ambience `highland_bridge_morning`: wind, distant river, sheep, the bridge hum.

## Budget plan

| | Span | Gorge ledge |
|---|---|---|
| Structure | deck + parapets 26k, arches below 16k | ledge + gorge wall 30k |
| Dressing | gorge walls + hills 22k, sheep (instanced) 5k, lamps 2k | waterfall cards 4k, ferns (instanced) 6k, hut 4k |
| Objects | 6k | 3k |
| Debris | 12k (arch stones) | |
| **Total** | **77k** | **47k → 136k (declare 160k)** |

- Draw calls: span 20, ledge 16.
- Textures: 8 MB (sky strip, mist gradient, waterfall flipbook 512²).

## Fairness and notes

- Mirror-fair. The narrow ledge (9.2 m) keeps the second area intense; corner escapes are on both ladders.
- Story: chapter 10 (Cairnmoor tears up the Writ). Caber's family pub is on the far hill.
