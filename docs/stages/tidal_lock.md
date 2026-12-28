# Tidal lock, at night

| | |
|---|---|
| id | `tidal_lock` (data: `data/stages/tidal_lock.json`) |
| City | Saltmarrow: the Tide. *We leave no one in the water.* |
| Home of | Meridian, Drydock, Velvet Hammer |
| Ships | Step 4 of the plan: the first finished stage, with Meridian and Gravel Saint |
| Break | Floor: the timber deck on top of the sea gate splits at the mitre joint |
| Second area | Below: the drained lock chamber, 7 m down, at the foot of the gate |
| Art brief | `docs/stages/tidal_lock_art.md` |

**In one breath:** midnight on the great sea lock of Saltmarrow. The two fighters stand on the timber walkway that runs along the top of the closed sea gate. Behind them the sea heaves against the gate and throws spray into the floodlights; in front of them, below the rail, the lock chamber has been pumped dry. Hit hard enough at the middle of the gate and the deck gives way.

---

## Mood and light

- **Time and weather:** past midnight, a high tide, a fresh onshore wind, thin sea mist, a half moon low over the harbour mouth. Wet everything.
- **Baked key:** the gantry floodlights, sodium-warm, high and in front of the fight on the left. Key `#ffc27a`, intensity 1.1, direction toward the light `[-0.45, 0.72, 0.53]`. The moving shadowed key light matches it.
- **Rim:** the moon behind and right, cold `#7fa8ff`, strong (1.5). Every fighter gets a blue edge against the dark sea.
- **Fill:** hemisphere sky `#16223a`, ground `#0b1312`, 0.4. Black-green, the colour of wet timber.
- **Fog:** `#0b1624` from 16 m to 110 m: the far harbour lights soften, the lighthouse beam shows as a shaft.
- **Palette:** navy, ink-black water, sodium amber, rust red (gate ironwork, buoy rings), pearl white (spray, gulls, moon). Meridian's pearl-and-rust harness belongs here; Gravel Saint's slate reads against the warm key.
- **Readability rule:** behind the fighters' torsos (y 80–200 cm) the background stays darker than value 30% and cooler than the fighters. The bright things (floodlights, lighthouse, tide clock) sit above 260 cm or far away.

## Background life

| Where | What | When |
|---|---|---|
| back | The four-storey **tide clock** on the lock house at the left quay, brass meridian line catching the floodlight; the tide hand creeps | always; strikes once when the timer runs low |
| back | Gantry floodlights clunk on one after another, left to right | round start |
| far | The harbour-mouth lighthouse sweeps its beam through the mist | every 9 s |
| far | A tug with a lit wheelhouse crosses the outer harbour; ships wait at anchor with deck lights | once a minute |
| far / back | Gulls drift through the floodlight cones; the ones on the gantry rail lift off together | always / heavy hit |
| back | A wave slams the sea face of the gate, spray rises behind the fighters and drifts across the lights | every 10–23 s (render's own random) |
| mid | Signal flags on the gantry snap in the wind | always |
| back | The lock keeper's silhouette in the lit control-house window steps back | heavy hit |
| front | A handful of moths circle the nearest lamp, out of focus | always |
| mid | At the mitre joint a plank lifts, rivets pop, sea water spurts up through the seam | each crack |
| back | The amber gate beacon starts turning and sweeps the deck | last 10 seconds |

---

## Area 1: Gate walk (half width 600 cm)

The walkway is 12 m of the gate's 30 m span: tarred timber planks on steel cross-beams, a waist-high steel rail on the camera side, a lower rail on the sea side. At each end of the fight the walkway meets the stone quay at a capstan house (the walls). A gantry crane straddles the gate above, carrying the floodlights and two cargo hooks.

### Objects to use

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Buoy post** (pair) | ±500, a post with a cork ring buoy | Tear the ring off and skim it low across the deck. 13f startup, flies about 4.5 m, mid, 550. Gone for 12 s | Vault off the post over the opponent. 7f startup, 22f in the air, strike-invulnerable in the air, throwable on landing | The corner escape and a full-screen poke. Both corners have one. |
| **Cargo hook** (pair) | ±250, hanging from the gantry | Grab the hook, ride it 1.4 m forward over low attacks, kick off it. 21f, mid, 800, launches on hit, about −10 on block | (same) | A slow, readable whiff punish against zoning and lows. Lose it on block. 7 s cooldown. |
| **Sluice wheel** | 0, the big iron wheel on the mitre post | Haul it a quarter turn: a sheet of sea water blasts from under the deck and sweeps the boards 0.5–2.3 m in front of you. Hazard at 22f, low, 650, knockdown, about −3 on block | (same) | Centre control. Crouch to block it. 15 s cooldown shared by both players. |

### Layout (side view, camera in front)

```
   y
 500 |         [floodlight]======== gantry crane =========[floodlight]
     |   tide                 |hook|                 |hook|
 260 |   clock                 \_/                     \_/            spray over the gate ~
     |  ____                                                              ~ sea ~
 100 | |cap-| (buoy)                    [sluice]                    (buoy) |cap-|
     | |stan|  post                      wheel                       post  |stan|
   0 |=|wall|=========================[ mitre deck ]=========================|wall|=
     |-600  -500        -250       -140   0   140        250        500   600   x (cm)
                      P1 -150 ^              ^ +150 P2
     | camera-side rail (thin foreground silhouette); below it the dark lock chamber
```

## The break: the mitre deck

- **Where:** the 2.8 m of deck over the mitre joint where the two gate leaves meet (zone −140 to +140).
- **Cracks:** every landed medium, heavy or special on a defender standing in the zone adds a crack point (supers add two). Four cracks arm it. Render shows each crack: a plank lifts, rivets pop, a spurt of sea water.
- **Breaks:** once armed, a hit with a **hard** or **bounce** knock on a defender in the zone breaks it. A super ending in the zone breaks it at any crack level.
- **Transition (168 frames, 2.8 s):** the planks split in a V, the defender drops through first and falls 7 m into the knee-deep water of the drained chamber with a column of spray; the attacker drops after and lands crouched. Moonlight pours down through the hole after them. Defender takes 1000 (applied as the next hit of the combo, scaled, capped at 1000 by `rules.transition`; it can KO), attacker +100 meter, defender +150.
- **Arrival:** attacker standing 230 cm from the centre on their own side, defender lying 110 cm past the centre (340 cm apart); defender wakes after 36 frames with normal wake-up options.
- If the breaking hit KOs, the round ends there and the next round starts in the chamber.

## Area 2: Lock chamber (half width 520 cm)

The floor of the drained lock: granite setts under 30 cm of sea water, weed and barnacles on everything, the inner face of the gate towering 7 m behind the fighters, leaking in a dozen thin jets. The chamber's side walls are the ends of the fight. Light comes from the moon through the broken deck far above and from a work lamp that fell with the fighters and lies sputtering on the setts.

### Objects to use

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Iron rungs** (pair) | ±440, set into the gate face | Climb two rungs and drop on the opponent feet first. 23f overhead, 750, ground bounce on hit, about −4 on block | Run up the rungs and flip over the opponent. 7f startup, 24f in the air | Corner escape plus a slow overhead mix-up from the corner. |
| **Fish crate** (pair) | ±240, the night's catch, stacked | Heave the crate in a high lob that lands about 3.3 m away. 16f, mid, 650, knockdown; ice and fish burst out | (same) | Anti-air and approach cover. Back in 15 s. |
| **Culvert valve** | 0, in the gate face | Kick the valve open: a geyser of sea water erupts from the floor grate 1.3 m in front and launches. Hazard at 26f, mid, 700, about −1 on block | (same) | Centre control that starts juggles. 15 s cooldown shared. |

### Layout

```
   y
 700 |  ======= broken deck edge, moonlight shaft falling through ========
     |  |                         gate face (timber + iron)           |
     |  |   jets  ~   ~      ~    ~     ~      ~   ~    ~  jets      |
 120 |  | [rungs]          (crates)     [valve]     (crates)  [rungs] |
     |  |                                 ##grate##                    |
   0 |~~|~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~|~~ water 30 cm
     |-520 -440          -240           0           240          440  520   x (cm)
                     arrival: attacker -230 .......... defender +110 (mirrored)
```

---

## Music (for audio)

- **Id:** `tidal_lock`, parts `a` (gate walk) and `b` (chamber). Ambience bed `tidal_lock_night`: wind in the gantry, sea against the gate, rigging pinging, distant buoy bell.
- **Mood:** patient and enormous, like the tide. A slow heavy pulse (around 84 bpm, felt in 2), bowed double bass and low brass, a ship's-horn pad that swells and recedes, a metallic halyard ping as the off-beat.
- **Growth:** as health drops the pulse gains hull-drum hits (deep, wet, wooden), then a rising string line; the last 10 seconds add the tide clock's bell pitch to the harmony.
- **Part b:** the pulse doubles to 168, the chamber's long reverb, wet metal percussion (chains, drips tuned to the key), and the low brass takes the melody. It must feel like the floor fell away.
- Contains the **oath motif** (the four-note figure audio writes for the whole game) on the horn.

## Budget plan

Light and albedo are baked into vertices (render's scene format), so triangles are spent on shape plus enough subdivision (about 0.5 m) to hold the light.

| | Gate walk | Lock chamber | Shared |
|---|---|---|---|
| Hero structure | gate top, walkway, rails 34k | gate inner face, chamber walls 30k | |
| Set dressing | gantry crane, capstan houses, lock house + tide clock 30k | weed, barnacle clusters, fallen lamp, grate 14k | |
| Objects | posts, hooks, wheel 8k | rungs, crates, valve 6k | |
| Backdrop | harbour silhouette, ships, lighthouse 12k | sky disc through the hole 2k | |
| Water and FX meshes | sea surface strip 6k | chamber water 6k | |
| Break debris | | | 8k (planks, render flies them) |
| **Total** | **90k** | **58k** | **8k → 156k (cap 200k, declared 176k with margin)** |

- **Draw calls:** gate walk ≤ 22, chamber ≤ 18, both during the transition ≤ 30. The range list is in `tidal_lock_art.md` §7.
- **Textures:** sky/backdrop strip 2048×512 (5.6 MB with mips), moon and lighthouse sprites, an FX atlas 512² for spray and gulls: about 8 MB. Declared 16 MB.
- **Moving things** (all vertex-shader or instanced, no per-frame uploads): sea surface waves, flags, hook sway, gull flocks, spray cards, lighthouse beam cone, beacon. Budget for stage life: 0.4 ms GPU.

## Fairness notes

- Mirror-fair: posts and hooks are mirrored pairs, wheel and valve are centred, the floor break zone is symmetric, spawns ±150.
- Every corner has an escape (buoy post vault, rung flip) and each escape is punishable on landing if read.
- No object is plus on block; the sluice and valve hazards are −3 and −1 at 1–2 m range.

## Story hooks

- Chapter 1 opens here: Saltmarrow's strand fell into the lock with Adaeze. In the chamber, a coiled thread of pale light lies in the water at the gate foot (background, pulsing).
- The inner basin behind the quay is full of waiting ships with their deck lights on, as in the story bible.
