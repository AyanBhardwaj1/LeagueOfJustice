# Glacier station

| | |
|---|---|
| id | `glacier_station` |
| City | Rimeholt: the Frost. *We open the door to the stranger in the storm.* |
| Home of | The Curfew, Svalla |
| Break | Floor: the deck anchored over a hidden crevasse caves in |
| Second area | Below: the blue crevasse inside the glacier |

**In one breath:** a research station bolted to the snout of the glacier above Rimeholt, in polar night under an aurora. A steel-grate survey deck, the drill tower, instrument masts whipping in the wind, huts closed up with the folding storm shutters the city is famous for. Far below, Rimeholt's streets are shuttered too. The deck sits on ice over a crevasse nobody surveyed.

---

## Mood and light

- **Key:** the station's work lights, cold white `#e8f0ff`, 1.0, high and front-right `[0.45, 0.78, 0.43]`.
- **Rim:** the aurora, green-cyan `#6cffc1`, 1.3, from behind and above, slowly shifting toward violet `#b48cff` over a round (render lerps the rim colour; the bake keeps the green).
- **Fill:** sky `#0c1a2a`, ground `#8090a8` (bright snow bounce), 0.5. The bright ground fill lights the undersides of chins and arms: this stage's look.
- **Fog:** blowing snow `#9fb0c8`, 15 m to 90 m. Bloom 0.45.
- **Palette:** ice blue, snow white, steel grey, safety orange (station paint), aurora green and violet.
- **Readability:** snow is bright, so the huts directly behind the fight are dark-painted timber and steel; fighters read dark against them, rimmed in green.

## Background life

| Where | What | When |
|---|---|---|
| far | The aurora ripples across the whole sky | always |
| front / mid | Snow blows across in gusts; instrument masts and wind cups spin | always |
| back | The drill tower's lamp turns, its rig clanks | always |
| far | Rimeholt below: steep roofs, storm shutters closed street by street | always (story: lockdown) |
| far | **Rimeholt's strand** glows at the Sigrun Gate in the city below, a pinprick of light | always |
| back | A station scientist watches from behind a shutter slit, then snaps it shut | heavy hit |
| mid | Blue fractures spread through the ice under the grating, visible through it | each crack |
| back | A low glacier groan; snow slides off a hut roof | heavy hit |

## Area 1: Survey deck (half width 600 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Ice anchor** (pair) | ±490, an anchor with a tow rope | Swing on the rope and kick: about 2 m, mid, 750 | Swing up and over the opponent (corner escape) | Escape and swing. |
| **Core tube rack** (pair) | ±240, steel ice-core tubes | Throw a tube end over end: 13f, mid, 550 | (same) | Poke. Back in 12 s. |
| **Storm shutter** | 0, on the hut wall behind | Release it: a folding steel shutter slams down across the deck 1.2 m in front. Hazard at 24f, **overhead**, 700, ground bounce | (same) | Centre overhead. 15 s shared. |

```
   y
 600 |  ~~~~~~~~~~~~~~~~ aurora ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
     |   |mast|          [ drill tower ]          [hut + shutter]   |mast|
 200 | [snow  ] (anchor)   [cores]        [shutter]       [cores]  (anchor) [snow  ]
   0 |=[bank  ]=========== steel grating over ice: breaks ==================[bank  ]=
     |-600     -490        -240     -150    0    150      240       490     600
```

## The break: the deck over the crevasse

- Zone −150 to +150; 4 cracks; then **hard** or **bounce**; supers always.
- **Transition (165 frames):** the ice gives under the grating, the deck folds, both fighters slide and fall 8 m down a crevasse in a cascade of snow and ice, landing on a ledge of blue ice. 1000 damage.
- Arrival: attacker −220, defender +120 (mirrored).

## Area 2: The blue crevasse (half width 480 cm)

Inside the glacier: walls of glowing blue ice, a meltwater stream along the back, icicles, the frozen gear of the lost Sigrun survey (a sled, a lantern that somehow still burns), a slit of aurora far above.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Ice ledge** (pair) | ±400 | Snap an icicle and throw it straight: 12f, fast, mid, 450 | Kick off the ledge and flip over the opponent (corner escape) | Escape plus a fast poke. Icicle back in 10 s. |
| **Serac slope** | 0, a fallen block with a smooth face | Run up the slope and leap (springboard), air attacks after 10 frames | (same) | A movement option. 5 s cooldown. |

```
   y
 800 |          slit of aurora far above
     |  \\\ blue ice wall ///   ~~ meltwater stream ~~   \\\ blue ice wall ///
 150 | [ledge]       [sled]          /serac\          [lantern]       [ledge]
   0 |=========================== ice floor, frosted ===========================
     |-480 -400                        0                               400  480
```

## Music (for audio)

- `glacier_station`, part a: a bowed saw, a low wordless sung drone, glacier creaks and ice cracks as percussion, a sparse piano figure (about 70 bpm). The oath motif on the piano.
- Grows: a frame drum, a second drone a fifth up, the piano in octaves.
- Part b: crystalline bells, a sub-bass rumble, faster (about 92).
- Ambience `glacier_station_night`: wind, rattling masts, snow hiss, distant glacier groans.

## Budget plan

| | Survey deck | Crevasse |
|---|---|---|
| Structure | grating deck 16k, drill tower 14k, huts + shutters 18k | ice walls (subdivided for the glow) 40k |
| Dressing | masts + wires 6k, snow banks + glacier 14k | stream 4k, icicles (instanced) 6k, relics 4k |
| Objects | 6k | 3k |
| Backdrop | city below 8k, aurora ribbons 1k | aurora slit 1k |
| Debris | 10k (ice chunks, grating) | |
| **Total** | **83k** | **58k → 151k (declare 170k)** |

- Draw calls: deck 20, crevasse 16. Snow is one instanced draw.
- Textures: 10 MB (aurora gradient strip, sky, snow flake sprite).
- The grating is real geometry (bars), not alpha-tested, so the ice cracks show through without overdraw.

## As built

Data `data/stages/glacier_station.json` (passes stagecheck), scene script `tools/stagebuild/scenes/glacier_station.mjs`, files in `assets/stages/glacier_station/`.

- **Survey deck:** 42.9k triangles, 16 ranges, 12 grating break pieces. The grating is real bars (bearing bars every 0.11 m, cross rods every 0.3 m) in 1.5 m panels over blue ice. The two centre panels are the break; the broken state shows torn bar ends and a blue-ice shaft 8 m down. There's a low back rail and no rail on the camera side. Snow banks form the walls. Three dark huts with closed shutters stand behind the fight (one warm slit where a scientist watches), along with the drill tower and its lamp, and instrument masts with guy wires. The glacier, ridge, valley and the town of Rimeholt (windows, and the strand at the Sigrun Gate) are `far`. The aurora is three emissive curtains, green fading to violet.
- **Crevasse:** 8.8k triangles, 10 ranges. Blue ice walls (material 7) lean in to a slit of sky and aurora 14 m up, with icicles, the meltwater stream, the Sigrun survey's sled, the lantern on an ice shelf, the two ice ledges and the serac block.
- Whole stage 51.7k triangles of the declared 170k, 1.89 MB. Not yet shot through render, and frame time is not measured.
- To check in the first shots: the town lies 48 m below the deck inside 15–90 m fog, so it may show only as window points.

## Fairness and notes

- Mirror-fair. No slippery floor from the stage (Svalla's ice is her own trait).
- Story: chapter 6 (Ilse's lockdown); the station is where Svala works.
