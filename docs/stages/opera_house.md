# Opera house, on fire

| | |
|---|---|
| id | `opera_house` |
| City | Vesperine: the Voice. *We sing for those who cannot.* |
| Home of | Staccato, Sable Choir |
| Break | Floor: the burning stage boards give way |
| Second area | Below: the trap room under the stage, among the stage machinery |

**In one breath:** opening night at the Grand Vesperine. The audience is gone, the fire has the fly tower, and two fighters finish the show on the stage under burning scenery. The camera sits in the stalls, so the whole fight is framed by the gold proscenium and the half-burnt red curtain.

---

## Mood and light

- **Key:** the follow spot, still burning in the front gallery, warm white `#ffe2b0`, 1.0, from front and high `[0.2, 0.6, 0.77]`. It is the only steady light; everything behind it is fire.
- **Rim:** the fire behind the fighters, `#ff6a2a`, strong (1.8), from behind and above. Fighters read as silhouettes with gold fronts.
- **Fill:** sky `#2a0f0a`, ground `#120806`, 0.35. **Fog:** smoke `#2a1410`, 9 m to 50 m. Bloom 0.75.
- **Fire flicker:** render modulates the rim intensity ±12% with a slow noise (never a strobe).
- **Palette:** crimson velvet, old gold, black char, fire orange, smoke brown, the cold blue of the exit signs. The painted backdrop is a night city under stars, burning from the top down.
- **Readability:** the fire stays above 280 cm and behind the backdrop line; between 60 and 220 cm the backdrop is dark painted night.

## Background life

| Where | What | When |
|---|---|---|
| back | The painted backdrop burns from the top edge down, slowly, over a 90 s round, then resets next round | always |
| back | Scenery flats in the wings flare and drop burning canvas | random 6–14 s |
| front | Embers and ash fall through the follow spot | always |
| back | A stagehand in the wings sprays a hose at the fire; a last chorus member runs past with a costume rack | always / round start |
| back | The iron fire curtain, stuck halfway, groans and drops 10 cm | heavy hit |
| mid | The fallen chandelier's crystals jingle on the boards | heavy hit |
| front | The footlights along the stage edge flicker, one pops | each crack |
| back | Vesperine's strand: a glow through the fly tower where it fell on the dome | always |
| back | The fire curtain's emergency bell rings | last 10 s |

## Area 1: The stage (half width 620 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Fly line** (pair) | ±520, a rope with a sandbag counterweight in the wings | Cut the line and swing across feet first: about 2 m, mid, 750, spinning knockdown, about −9 on block | Ride the counterweight up and drop over the opponent (corner escape) | Escape and a long swing. |
| **Founder's bust** (pair) | ±260, plaster busts of the Grand's founders on plinths | Lob the bust: 15f, mid, 600, knockdown; it bursts in plaster dust. Back in 12 s | (same) | Anti-air lob and approach cover. |
| **Stage lift** | 0, the trap lever | Kick the lever: the lift panel 1.2 m in front of you shoots up a metre. Hazard at 24f, mid, 700, launches | (same) | Centre juggle starter. 15 s cooldown shared. |

```
   y
 600 |  ##### proscenium arch, gold ##### fire in the flies ##### burning backdrop
     |  curtain                                                         curtain
 300 |  (burnt)  |fly|                 painted night city              |fly|  (burnt)
     |    [wing   |bag|  [bust]                 [lift]          [bust]  |bag|  wing]
   0 |====[flats]=========================[ burning boards: break ]=============[flats]==
     |-620     -520     -260       -150     0     150       260       520     620
     | footlights (front row of lamps) / the dark orchestra pit / the camera in the stalls
```

## The break: the burning boards

- The fire has been eating the under-stage. Zone −150 to +150; each crack opens a glowing seam between boards with smoke curling up. 4 cracks, then **hard** or **bounce**; supers always.
- **Transition (150 frames):** the boards collapse in a fountain of sparks, both fighters drop 4 m into the trap room, landing among cables and stored scenery; burning planks fall after them. 1000 damage.
- Arrival: attacker −220, defender +120 (mirrored).

## Area 2: The trap room (half width 520 cm)

Under the stage: the revolve's drum winches and gears, timber framing, coils of cable, stored flats and painted columns, the grave trap lift. Light comes down through the burning holes in the stage above in orange shafts; red emergency lamps glow on the posts. A broken sprinkler pipe rains a thin curtain of water at the back.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Stored flat** (pair) | ±440, tall painted flats leaning on the posts | Shove the flat so it slaps down 1.3 m in front. Hazard at 22f, overhead, 650, knockdown | Kick off the flat and flip over the opponent | Corner escape and overhead. |
| **Fire bucket** (pair) | ±220, red sand buckets on hooks | Hurl the bucket: 14f, mid, 550; a burst of sand | (same) | Quick poke. Back in 10 s. |
| **Grave trap** | 0, the small lift platform | Step on and pull: it throws you straight up into a jump (springboard), air attacks after 10 frames | (same) | A movement option for jump-ins over zoning. |

```
   y
 400 |  ===== stage boards above, holes burning, orange light shafts =====
     |   |post|  [flat]   (bucket)     [grave trap]     (bucket)   [flat]  |post|
   0 |===|====|====================================================================
     |-520   -440        -220             0              220        440   520
```

## Music (for audio)

- `opera_house`, part a: a grand minor-key overture falling apart. Full strings, timpani, a wordless soprano line that frays at the edges; brass stabs on heavy hits. As the round goes on the tempo creeps up, as if the orchestra is playing faster to get out. Last 10 seconds: the soprano holds her top note.
- Part b: the machinery's rhythm: low string ostinato in 7/8, clanking percussion (winches, chains), the overture heard muffled through the boards above.
- Oath motif: in the soprano's first phrase.
- Ambience `opera_house_fire`: roaring fire, crackle, timber groans, distant sirens.

## Budget plan

| | Stage | Trap room |
|---|---|---|
| Structure | proscenium + curtains 22k, boards 10k, backdrop + flats 18k | framing + winches 24k, ceiling (the boards) 8k |
| Dressing | chandelier wreck 10k, pit + abandoned instruments 12k, auditorium hints 6k | cables, stored scenery 14k |
| Objects | 6k | 5k |
| FX meshes | fire and smoke cards 8k | light shafts, sprinkler 3k |
| Debris | 10k (burning planks) | |
| **Total** | **92k** | **54k → 156k (declare 175k)** |

- Draw calls: stage 24 (fire and smoke are additive instanced cards: 2 calls), trap room 18.
- Textures: 12 MB: fire/smoke flipbook atlas 1024² (5.6 MB), backdrop painting strip 2048×512 (5.6 MB), ember sprite.
- Fire is the cost risk: overdraw. Keep fire cards behind the fight plane, small, additive, and never more than 3 layers deep; measure on the founder's Mac.

## Fairness and notes

- Mirror-fair. Fire never damages anyone: it is set dressing.
- Story: chapter 3 (the opera burns on its first night with powers; Imani signs the Writ to stop the fire spreading).
