# Orbital elevator

| | |
|---|---|
| id | `orbital_elevator` |
| City | Spindle: the Span. *And when we forget, we will be reminded.* |
| Home of | Ninefold, Tangent |
| Break | Wall: the folding boarding gate at either end of the car |
| Second area | Behind: out onto the Halfway station platform as the car docks |

**In one breath:** an open elevator car climbing the Tether's steel lattice in late afternoon. Spindle's spiral towers fall away below, then the clouds; the Regent's court is a glint far above. The lattice slides past on every side and its shadow sweeps down over the fighters in stripes. Smash someone through the boarding gate as the car reaches Halfway and the fight spills out onto the station platform.

---

## Mood and light

- **Key:** hard low sun from the right, almost white `#fff3e0`, 1.25, toward `[0.6, 0.45, 0.66]`. High altitude: sharp shadows.
- **The signature:** the lattice is a shadow caster, and the car climbs, so the moving key light's shadow map carries diagonal lattice stripes sweeping down over fighters and deck. No extra light, just the shadow pass with the lattice in a `casts: true` range.
- **Rim:** deep sky blue `#5f9bff`, 1.2, from behind-left. **Fill:** sky `#2a4a7a`, ground `#8a8f99` (cloud bounce from below), 0.35.
- **Fog:** `#a8c0e0`, 30 m to 400 m: only the city below is fogged.
- **Palette:** clean white enamel, cobalt sky, orange safety markings, brass dials, steel grey lattice, the gold glint of the court.

## Background life

| Where | What | When |
|---|---|---|
| back / front | The lattice slides down past the car (scrolling, looping geometry) | always |
| far | Spindle's spiral towers and sky bridges fall away; the cloud deck below | always (altitude rises through the round) |
| mid | A brass altitude dial on the car frame turns | always |
| far | A ring station's lights pass on the lattice | every 20 s |
| far | The Regent's court: a glint, then a shape, depending on the story chapter | always |
| back | Wind tears at the safety banners | always |
| far | **Spindle's strand**: the cut end of the rope hangs far above, a frayed thread of light | always |
| mid | The car shudders, a warning lamp on the frame blinks | each crack |

## Area 1: The climber car (half width 540 cm)

A long open car: white enamel deck with rubber safety strips, a waist-high rail on the camera side, the lattice of the Tether behind. Each end is a folding steel boarding gate (the walls).

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Grab strap** (pair) | ±460, hanging from the roof frame | Swing on it and kick: about 1.8 m, mid, 700, about −9 on block | Swing up and over the opponent (corner escape) | Escape and long swing. |
| **Cargo canister** (pair) | ±240, silver canisters strapped to the deck | Throw it flat and fast: 13f, mid, 550, skids on landing | (same) | Mid-range poke. Back in 12 s. |
| **Brake lever** | 0, the emergency brake | Yank it: the car lurches and the brake shoes throw a shower of sparks across the deck 1.3 m in front. Hazard at 22f, mid, 650, spinning knockdown | (same) | Centre control. 15 s cooldown shared. |

```
   y
 420 |   ######### roof frame ############ (straps) ############
     |  /\/\/\/\  lattice sliding past  /\/\/\/\/\/\/\/\/\/\/\/\/\
 200 | |gate|(strap)    [canister]      [brake]      [canister]    (strap)|gate|
   0 |=|wall|=================================================================|wall|=
     |-540  -460          -240            0             240          460  540
     |  safety rail; below it the sky and Spindle falling away
```

## The break: the boarding gate (either end)

- Wall, side **both**. Zone: within 110 cm of the gate. 3 cracks (medium-or-more hits 1, supers 3) buckle the gate; then a **wallsplat**, **hard** or **launch** breaks it; supers always.
- **Transition (150 frames):** the car docks at Halfway as the gate bursts; the defender skids out across the platform, the attacker steps out after them; the car rises away behind. 1000 damage.
- Arrival: attacker −200, defender +130 (mirrored).

## Area 2: Halfway platform (half width 560 cm)

A ring platform clamped to the outside of the Tether: glass windbreaks, a signal mast, cable reels, supply crates; thin air, stars faint in the daylight, the curve of the world. Higher and colder than the car.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Cable reel** (pair) | ±440, big reels of tether cable | Pull a loop of cable and swing on it: about 1.8 m, mid, 700 | Swing up and over the opponent (corner escape) | Escape and swing. |
| **Supply crate** (pair) | ±200 | Throw it in a lob: 16f, mid, 650, knockdown | (same) | Anti-air lob. |
| **Wind baffle** | 0, a hatch in the windbreak | Open it: a blast of high wind tears across 1.2 m in front. Hazard at 24f, mid, 600, big pushback, spinning knockdown | (same) | Pushes an opponent toward the corner. 15 s shared. |

```
   y
 400 |      the car climbing away above      stars faint in daylight
     |  [windbreak glass]  [signal mast]               [windbreak glass]
 200 | (reel)    [crate]        [baffle]         [crate]      (reel)
   0 |=========================================================================
     |-560 -440        -200           0             200           440  560
     |  the curve of the world below
```

## Music (for audio)

- `orbital_elevator`, part a: plucked harp arpeggios and warm analogue-style pads over a slow sub-bass heartbeat (about 90 bpm), sparse and vast. The oath motif on a solo trumpet with a lot of air.
- Grows: a motorik drum pattern locks in, the arpeggio doubles.
- Part b: the pads drop away, a single high violin, the beat doubled, and a long rising tone underneath (the car leaving).
- Ambience `orbital_elevator_wind`: high wind, lattice hum, the car's drive whine.

## Budget plan

| | Car | Platform |
|---|---|---|
| Structure | car frame + deck 30k | platform ring 30k, windbreak glass 6k |
| Dressing | lattice segments (instanced, looping) 20k | car above 8k, mast 4k |
| Objects | 6k | 5k |
| Backdrop | city below (low towers + cloud cards) 20k, court glint 1k | curve of the world 4k |
| Debris | 6k (gate lattice pieces) | |
| **Total** | **83k** | **57k → 146k (declare 165k)** |

- Draw calls: car 20, platform 18. The lattice shadow adds one instanced draw to the shadow pass.
- Textures: 10 MB (sky gradient + cloud deck strip, Earth-limb strip).

## Fairness and notes

- Mirror-fair; both gates break the same way into the same platform.
- The lattice shadow stripes are cosmetic and must not hide hit sparks: render keeps the shadow strength on fighters ≤ 60%.
- Story: Ninefold's and Tangent's home; the climb up the Tether in chapter 11.
