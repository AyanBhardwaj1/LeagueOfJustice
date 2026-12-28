# Bronze cathedral

| | |
|---|---|
| id | `bronze_cathedral` |
| City | Orison: the Vigil. *We remember those who came before.* |
| Home of | Tin Prophet, Glasswing |
| Break | Floor: the oak floor of the bell frame under the great bell |
| Second area | Below: the ringing chamber of the tower, stained glass and the Tin Prophet's alcove |

**In one breath:** dawn at the top of the Bronze Cathedral's tower. The fight is in the open bell frame, oak beams and bronze plates, the great bell swinging slowly behind the fighters, open arches on every side to a delta city of a hundred bell towers and glittering canals. Every heavy hit makes the bells hum. Break the floor and the fight drops into the ringing chamber below.

---

## Mood and light

- **Key:** the rising sun, low and side-on through the east arch, gold `#ffcf7a`, 1.15, from the right `[0.75, 0.3, 0.59]`. Long shadows across the floor to the left.
- **Rim:** the cool morning sky `#9fc0ff`, 1.0, from behind-left.
- **Fill:** sky `#6a86b0`, ground verdigris bounce `#2b3a2a`, 0.45. **Fog:** dawn haze `#d8c8b0`, 20 m to 140 m. Bloom 0.5.
- **Palette:** verdigris green bronze, warm gold sun, oak brown, morning blue, the white of birds and haze. The brightest daylight stage in the game.
- **Readability:** the great bell behind the centre is dark bronze in shadow; the bright arches stand at the sides, above 120 cm.

## Background life

| Where | What | When |
|---|---|---|
| back | The great bell swings slowly in its frame; the lesser bells hum after heavy hits | always / heavy hit |
| far | The city's hundred bell towers; boats on the canals; mist lifting off the delta | always |
| far | A flock of pigeons circles the tower and settles; scatters on heavy hits | always / heavy hit |
| far | Glasswing's air-show course: coloured smoke trails from flyers far off between the towers | every 45 s |
| back | **Orison's strand**: a thread of light runs down the great bell's rope into the floor | always |
| mid | Dust shakes down from the beams | heavy hit |
| mid | Boards splinter, bronze plates buckle and ring off-key | each crack |
| back | The great bell tolls once | round start, KO |

## Area 1: The bell frame (half width 580 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Bell rope** (pair) | ±480, ropes of the lesser bells | Ride the rope across and kick: about 2 m, mid, 750 | Climb and drop over the opponent (corner escape) | Escape and swing. |
| **Votive plaque** (pair) | ±240, bronze offerings hung on the beams | Skim a plaque flat and fast: 12f, mid, 550; it rings on hit | (same) | Poke. Back in 12 s. |
| **Great bell** | 0, the clapper lever behind the centre | Pull the lever: the bell tolls and a ring of sound bursts 1.3 m in front. Hazard at 24f, mid, 650, spinning knockdown; the screen ripples slightly (respects "less shake") | (same) | Centre control. 15 s shared. |

```
   y
 600 |  ###### oak bell frame ###########################################
     |  arch |                  ((  G R E A T   B E L L  ))              | arch
 250 |  (sun)|  (rope)  [plaque]          lever            [plaque] (rope) |
     |       |                                                             |
   0 |=[pier]=========== oak boards over bronze plates: break =============[pier]=
     |-580    -480      -240      -140       0       140      240      480   580
     |   below the camera-side parapet: the city of bells at dawn
```

## The break: the bell frame floor

- Zone −140 to +140 (under the great bell); 4 cracks; then **hard** or **bounce**; supers always.
- **Transition (165 frames):** the boards and plates give way, both fighters fall 6 m into the ringing chamber below, bell ropes whipping past them, the great bell booming overhead. 1000 damage.
- Arrival: attacker −220, defender +120 (mirrored).

## Area 2: The ringing chamber (half width 520 cm)

The room under the bells: tall stained-glass windows throwing coloured light across the floor, bell ropes with striped sallies hanging through holes in the ceiling, bronze saints in niches, the great clock's mechanism turning in the wall, and **the Tin Prophet's alcove**: the empty niche where the automaton stood for three hundred years.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Clock gear** (pair) | ±420, a turning gear wheel at floor level | Step on a rising tooth and get flung up (springboard), air attacks after 10 frames | (same) | Corner jump-out and a movement option. 5 s cooldown. |
| **Clock weight** | 0, the hanging counterweight | Release the catch: the weight drops 1.3 m in front and winds back up. Hazard at 26f, **overhead**, 700, ground bounce | (same) | Centre overhead. 15 s shared. |

```
   y
 600 |  ceiling with bell ropes hanging through     [stained glass]  [stained glass]
     |  |saint|   (( clock gears ))     |weight|       [ empty alcove ]      |saint|
   0 |==(gear)===================================================================(gear)==
     |-520  -420                           0                                  420  520
```

## Music (for audio)

- `bronze_cathedral`, part a: a processional in 3/4 at about 80 bpm: organ pedals, a choir, and real bell partials (designed, not sampled from existing recordings) as the harmony. The oath motif rung on bells.
- Grows: timpani and brass; the bells ring faster changes.
- Part b: the clock's tick becomes the beat; a string ostinato, faster (about 104); the great bell heard through the ceiling.
- Ambience `bronze_cathedral_dawn`: wind through arches, pigeons, bell hum, distant boats.

## Budget plan

| | Bell frame | Ringing chamber |
|---|---|---|
| Structure | oak frame 18k, tower top + arches 20k | walls + windows 30k |
| Dressing | three bells (lathe shapes) 18k | saints + alcove 12k, clockwork 12k, ropes 2k |
| Objects | 6k | 4k |
| Backdrop | city of towers + canals 16k | |
| Debris | 10k (boards, plates) | |
| **Total** | **78k** | **60k → 148k (declare 165k)** |

- Draw calls: bell frame 20, chamber 20. Stained-glass colour on the floor is baked into vertex light; windows are material 2 (window).
- Textures: 8 MB (sky strip, city backdrop strip).

## Fairness and notes

- Mirror-fair. The bell's ripple is a camera effect bounded by the accessibility settings.
- Story: chapter 9 (the Regent comes down in person; the Tin Prophet carries Orison's strand).
