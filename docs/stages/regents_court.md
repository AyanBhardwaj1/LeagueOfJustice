# The Regent's court

| | |
|---|---|
| id | `regents_court` |
| City | none: it hangs above Spindle at the top of the cut rope |
| Home of | The Regent (final boss) |
| Break | Wall: the star-map wall at either end of the throne room |
| Second area | Behind: the crown room, open to the sky, the nine iron moons turning overhead |

**In one breath:** the throne room of a palace of black stone torn from the mountain three hundred years ago. A floor of polished black stone inlaid with silver constellations that slowly move, long galleries open to the sky, a dome of stars, gardens gone to dust beyond the arches. The throne stands behind the centre. Smash through the star-map wall and the fight goes on in the crown room, where the Regent's nine moons turn on great brass arms over an open sky.

---

## Mood and light

- **Key:** cold silver-white from the ring of moon-lamps around the dome, `#e6ecff`, 1.0, from above-front `[0.0, 0.88, 0.47]`. Almost straight down: hard, regal, unflattering.
- **Rim:** deep gold from the throne and the Crown, `#ffbf4a`, 1.4, from behind.
- **Fill:** sky indigo `#141a3a`, ground `#0a0a14`, 0.35. **Fog:** `#0a0c1e`, 20 m to 120 m. Bloom 0.7.
- **Palette:** black stone, silver, gold, midnight indigo. The nine cities' colours appear only as small accents (the oath tablets, the moons), which brighten one by one as the story strands are won back.
- **Readability:** the floor is dark and reflective (material 6); the constellations are thin silver lines; the throne's gold sits above 200 cm behind the fight.

## Background life

| Where | What | When |
|---|---|---|
| mid | The constellations in the floor drift slowly; at round start they arrange into the sign of the rule the Regent changed this round (cosmetic; the UI says the rule) | always / round start |
| back | The throne, empty while the Regent fights, his robe like a night map draped over it | always |
| far | Through the galleries: clouds far below, Spindle's towers, the Tether rising to the court | always |
| far | **The cut end of the rope** hangs below the court's edge, frayed light | always |
| back | Dust-garden statues of the nine city founders turn their heads to follow the fight | heavy hit |
| back | Stars fall slowly inside the dome like snow | always |
| mid | The star-map walls craze, constellations spilling out like cracked glass | each crack |
| back | The dome brightens for each strand returned in story mode | story chapter |

## Area 1: The throne room (half width 640 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Moon-lamp pillar** (pair) | ±520, a pillar with a lift-field | Step into the field: it throws you up into a jump (springboard), air attacks after 10 frames | (same) | Corner jump-out and movement. 5 s cooldown. |
| **Oath tablet** (pair) | ±250, broken stone tablets of the nine cities | Hurl a tablet: 15f, mid, 650, knockdown | (same) | Lob. Back in 12 s. |
| **Star lens** | 0, a great lens hanging under the dome | Tilt it: a beam of focused starlight scorches the floor 0.5–2.3 m in front. Hazard at 24f, **low**, 650, knockdown | (same) | Centre low. 15 s shared. |

```
   y
 700 |  ((((((((((((((((( dome of stars, moon-lamp ring )))))))))))))))))
     |  |star-|                       [ star lens ]                       |star-|
 250 |  | map |  |pillar|  [tablets]     [ THRONE ]      [tablets]  |pillar| | map |
   0 |==|wall |================ black stone floor, moving constellations =======| wall|==
     |-640   -520          -250             0              250          520   640
```

## The break: the star-map wall (either end)

- Wall, side **both**, within 110 cm; 3 cracks; then **wallsplat**, **hard** or **launch**; supers always.
- **Transition (160 frames):** the star map shatters like black glass and the defender tumbles through into the crown room in a spill of loose stars; the attacker steps through after. 1000 damage.
- Arrival: attacker −220, defender +120 (mirrored).

## Area 2: The crown room (half width 540 cm)

Behind the throne: a ring walkway of black stone under the open sky, no rail, clouds far below. Overhead the Crown's machine: nine iron moons on great brass arms turning slowly around a dark centre, each with its city's dim light inside.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Moon arm** (pair) | ±440, a brass arm sweeping low over the walkway | Grab it and ride it across, kicking: about 2 m, mid, 750, launches | Ride it up and over the opponent (corner escape) | Escape and swing. |
| **Star-glass shard** (pair) | ±200, pieces of the broken star map | Throw a shard flat and fast: 12f, mid, 500 | (same) | Poke. Back in 10 s. |

```
   y
 900 |      ( O )    ( O )    nine iron moons on brass arms    ( O )    ( O )
     |   (arm)        [shard]             open sky             [shard]        (arm)
   0 |====================== ring walkway of black stone =========================
     |-540 -440          -200                  0                   200         440  540
     |   no rail: clouds and Spindle far below
```

## Music (for audio)

- `regents_court`, part a: the final boss theme: full choir and orchestra in 7/8, quoting fragments of every other stage's theme. The **oath motif is played inverted** (upside down) throughout: the Regent's version of the promise.
- Grows: the choir thickens, brass and organ, the time signature tightens.
- Part b: in the crown room the oath motif turns the right way up for the first time, carried by the strings; the music is the same theme, but it now sounds like the heroes'.
- Ambience `regents_court`: high wind, a faint choral hum from the moons, the grinding of the brass arms.

## Budget plan

| | Throne room | Crown room |
|---|---|---|
| Structure | floor 14k, columns + galleries 34k | ring walkway 16k |
| Dressing | throne 10k, dome + lamps 12k, statues 8k, star-map walls 6k | moons + arms 24k |
| Objects | 6k | 4k |
| Backdrop | sky + Spindle + Tether 8k | sky 2k |
| Debris | 10k (black glass) | |
| **Total** | **98k** | **46k → 154k (declare 170k)** |

- Draw calls: throne room 24, crown room 16.
- Textures: 10 MB (star field strip, constellation line atlas 1024²).

## Fairness and notes

- Mirror-fair. In the unlockable fair version of the Regent, the floor's rule sign shows nothing.
- The stage itself never changes rules; the Regent's trait does (combat's data). The stage only shows it.
- Story: chapter 12.
