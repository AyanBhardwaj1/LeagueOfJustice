# Paper city

| | |
|---|---|
| id | `paper_city` |
| City | Vellum: the Word. *Our word is given, never sold.* |
| Home of | Paper Tiger, Ledger |
| Break | Wall: the folding night screen at either end of the street |
| Second area | Behind: the Roe vault, paper stacked to the ceiling |

**In one breath:** Ledger Street at night. A narrow street roofed with sheets of drying paper on lines, a lantern at every door, presses thumping in every shopfront, notices pasted over notices. At night Vellum closes its streets with tall folding screens of varnished paper and lath against fire. Break through one and the fight falls into the vault of the Counting House of Roe.

---

## Mood and light

- **Key:** lantern light diffused through the paper roof: soft cream `#fff1d6`, 0.9, from above-front `[0.1, 0.9, 0.42]`. Low contrast, like a page.
- **Rim:** the print shops' red safelights, vermilion `#ff5040`, 1.3, from behind.
- **Fill:** sky `#1a1420`, ground `#2a1e14`, 0.45. **Fog:** `#1c1418`, 12 m to 60 m. Bloom 0.6.
- **Palette:** cream paper, ink black, vermilion, gold leaf, canal green. Hanging sheets carry printed patterns (invented banknote borders, ledger grids, Vellum's own type).
- **Readability:** the paper roof glows above 300 cm; the shopfronts behind the fighters are dark wood with lit interiors set back.

## Background life

| Where | What | When |
|---|---|---|
| back | Presses thump in the shopfronts, in time with the music | always |
| mid / front | Drying sheets sway on their lines; on heavy hits a few tear loose and flutter down | always / heavy hit |
| front | Lantern boats drift along the canal in front of the street (camera side) | always |
| back | Clerks in sleeve garters peer out of a doorway and pull back in | heavy hit |
| far | **Vellum's strand** glows deep inside the Great Press at the end of the street | always |
| back | A newspaper boy runs past with tomorrow's edition | round start |
| mid | The end screens split along their laths, paper curling | each crack |
| front | A gust lifts a flurry of paper across the camera | random 20–40 s |

## Area 1: Ledger Street (half width 600 cm)

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Bale hoist** (pair) | ±490, the rope from a loft door | Swing on the rope and kick: about 2 m, mid, 750 | Swing up and over the opponent (corner escape) | Escape and swing. |
| **Ream bundle** (pair) | ±240, bound reams on a hand cart | Lob a ream: 15f, mid, 600, knockdown; it bursts into sheets | (same) | Lob. Back in 12 s. |
| **Ink line** | 0, the press's pressurised ink feed | Open the cock: ink sprays across the street 0.5–2.3 m in front. Hazard at 22f, **low**, 600, spinning knockdown; ink spatters the costume (damage look) | (same) | Centre low. 15 s shared. |

```
   y
 450 |  ~~~~~~~~ paper roof: sheets on lines, lantern glow ~~~~~~~~~~~~~~~~~~
     |  [shop]  (hoist)  [shop: press]   [ink feed]   [shop: press]  (hoist)  [shop]
 200 | |night |          [reams]                        [reams]           |night |
   0 |=|screen|==================== cobbles ===================================|screen|=
     |-600    -490      -240              0               240       490     600
     |  kerb; the lantern canal runs in front, lantern boats drifting
```

## The break: the night screen (either end)

- Wall, side **both**, within 110 cm; 3 cracks (laths split, paper curls), then **wallsplat**, **hard** or **launch**; supers always.
- **Transition (150 frames):** the screen tears like a page, the defender crashes through, down a short stair and through the Roe vault's back door; the attacker follows in a storm of paper. 1000 damage.
- Arrival: attacker −220, defender +120 (mirrored).

## Area 2: The Roe vault (half width 520 cm)

A long vault of bound debts: bronze shelves on rails to the ceiling, ledgers and deeds stacked high, rolling library ladders, gold-leaf lettering, brass pneumatic tubes; the great round vault door stands open behind the fight with cold light beyond it.

| Object | Where | Interact | Back + Interact | In play |
|---|---|---|---|---|
| **Rolling ladder** (pair) | ±430, on the shelf rails | Ride the ladder along its rail and kick: about 2 m, mid, 750, wallsplat | Climb and flip over the opponent (corner escape) | Escape and swing. |
| **Ledger stack** (pair) | ±200 | Throw a heavy ledger: 13f, mid, 550 | (same) | Poke. Back in 12 s. |
| **Tube station** | 0, a pneumatic tube terminal | Open the valve: a blast of air and receipts erupts from the floor vent 1.2 m in front. Hazard at 24f, mid, 600, launches | (same) | Centre juggle starter. 15 s shared. |

```
   y
 450 |  |shelves|shelves|      ( great round vault door, open, cold light )   |shelves|
     |  (ladder)      [ledgers]          [tube station]         [ledgers]       (ladder)
   0 |=====================================================================================
     |-520  -430          -200                 0                   200          430  520
```

## Music (for audio)

- `paper_city`, part a: a press-rhythm groove (a thumping 2/4 at about 104 bpm, the press as the kick), plucked strings, reed organ, clarinet; Ledger's sly chromatic line. The oath motif on clarinet.
- Grows: a brass section, a walking bass.
- Part b: the vault's echo; slower (about 88) but heavier drums, a ticking counting motif in the woodblocks.
- Ambience `paper_city_night`: presses, paper rustle, canal water, distant chatter.

## Budget plan

| | Ledger Street | Roe vault |
|---|---|---|
| Structure | shopfronts both sides 34k, cobbles 8k | shelving (instanced ledgers) 30k, floor 6k |
| Dressing | paper sheets (instanced, vertex wind) 10k, lanterns (instanced) 4k, presses 8k | vault door 8k, tubes 4k |
| Objects | 6k | 5k |
| Canal + boats | 8k | |
| Debris | 8k (laths, paper) | |
| **Total** | **86k** | **53k → 147k (declare 165k)** |

- Draw calls: street 22, vault 18.
- Textures: 14 MB: a printed-pattern atlas 1024² (banknote borders, ledger grids, type) for the sheets and notices, plus the sky strip. Paper patterns are too fine for vertex colour; asking render for this one atlas.

## Fairness and notes

- Mirror-fair. Ink is cosmetic damage only.
- Story: chapter 8 (Wen steals Vesperine's strand back) and chapter 12 (Cassius gives Vellum's strand back).
