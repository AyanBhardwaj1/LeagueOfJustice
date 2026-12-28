# Caber — Fergus Muir

**215 cm · 48 · he/him · 7.6 heads · Cairnmoor · home stage Highland Bridge**
Strongman and storyteller of the high glens.

**At a glance:** a towering, bald Highland strongman with a huge dark-grey beard plaited into one long braid that ends in an iron ring, a tartan sash across a bare chest, a kilt, and his right forearm locked in an oak-and-iron brace, raised for the throw.

## Build
Giant and thick everywhere: a barrel chest and a big hard belly, enormous traps and shoulders, very thick arms (the right bigger, from 30 years of tossing), thick wrists, a heavy neck, legs like tree trunks with huge calves. Hairy chest and forearms, grey in the hair. About 165 kg. He moves slowly until he throws.

## Face
- **Structure:** broad, long head; heavy brow; small deep-set eyes; a big fleshy nose with a broken bridge; full cheeks above the beard; ears that stick out a little.
- **Skin:** fair, ruddy undertone (`#e0b09a`), weathered red across the nose and cheeks, deep crow's feet, a sunburnt scalp with freckles and a white scar across the crown (an old caber landed on him).
- **Eyes:** grey-blue (`#7a8c96`), crease, laughing; one lid (left) droops a little.
- **Brows:** bushy, dark grey with long wild hairs.
- **Hair:** **bald**, the scalp shaved and shining; **the beard is the hair** — dark grey (`#4d4a48`) with white streaks, full and wide, 25 cm, the centre plaited into a single braid to the sternum that ends in **an iron ring** (a ring from his father's plough).
- **Expressions:** *effort* — a roar that pulls the beard wide, every vein on the neck; *pain* — a bellow and a laugh after; *contempt* — he yawns; *triumph* — arms wide, he starts telling a story (mouth moving, eyes shut).

## Costume A — "The Games" (signature)
- **Kilt** in Cairnmoor's own heavy wool tartan (moss green `#3e5a3a`, slate grey, heather purple), pleats at the back that swing, a broad leather belt with an iron buckle.
- **Tartan sash** over the left shoulder across the bare chest to the right hip, ending in a long **fringe**.
- **Oak-and-iron brace** on the right forearm, elbow to knuckles: two oak splints carved with knotwork, bound with three blackened iron bands, leather lining, laced; the knotwork glows faintly heather on a full charge; a real arm inside it (an old break that never set right). It is a brace, not a wooden limb.
- Thick wool hose to the knee, heavy laced brogues; leather wrist strap on the left.

## Costume B — "Winter"
Summer: a rough undyed wool jumper with the sleeves cut off, a grey tweed kilt, the sash in deep red tartan, bare feet.

## Costume C — "The Storyteller" (earned)
A long dark green wool plaid worn over the shoulder and pinned with a big iron brooch, the beard braid wrapped with leather and bone beads.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#3e5a3a` | kilt and sash tartan (moss) |
| Secondary | `#5c3a24` | belt, brace leather, brogues |
| Accent | `#2a2826` | iron bands, ring, buckle |
| Accent 2 | `#a06a3a` | oak |
| Signal | `#8a6496` | heather: the dust and grit of his throws, the strain glow on a full charge |
| Skin | `#e0b09a` | |

## Silhouette keys
1. **Raised right arm in a banded oak brace** — a thick, squared forearm above the head.
2. **A huge beard with one long braid and a ring** hanging from a bald head.
3. **Kilt and fringed sash** on the tallest human body in the game.

## Power
Brute strength, no magic. He tears up pieces of the stage — a fence post, a slab, a beam of the bridge — and throws them end over end like a caber. Charged throws pull heather-tinted dust and grit up around his feet; walls crack early. When he lands a throw the iron ring on his beard swings and clacks.

## Idle stance
Feet wide, the right arm held up beside the head in the brace, fist closed, the left hand on the belt. He rolls the neck and breathes like bellows; the kilt pleats sway.

## Damage
- 66%: the sash slips off the shoulder; one iron band on the brace splits.
- 33%: the beard braid half-undone, the ring hanging; blood in the beard; a pleat torn out of the kilt.

## Not to be confused with
The red-bearded, wooden-legged king of animated Highland films; red-haired barbarian warriors; any axe-wielding "Scotsman" mascot. **Beard dark grey, not red. No axe, no claymore, no wooden leg** — the oak is a brace on a real arm.

```json
{
 "id": "caber",
 "height_cm": 215,
 "height": 215,
 "sex": "male",
 "age": 48,
 "build": {
  "muscle": 0.75,
  "fat": 0.55,
  "shoulders": 1.35,
  "chest": 1.4,
  "waist": 1.35,
  "hips": 1.2,
  "arms": 1.5,
  "legs": 1.4,
  "neck": 1.55,
  "hands": 1.35,
  "leg_length": 0.98,
  "mass": 1.75,
  "limbs": 1.0,
  "heads": 7.6,
  "body_hair": 0.6,
  "asymmetry": "right arm larger"
 },
 "skin": {
  "tone": "#e0b09a",
  "undertone": "warm",
  "freckles": 0.35,
  "age_lines": 0.55,
  "spec": "medium",
  "redness": 0.5,
  "marks": [
   {
    "what": "sunburnt freckled scalp",
    "where": "crown"
   }
  ],
  "scars": [
   {
    "where": "across the crown",
    "len_cm": 9
   },
   {
    "where": "nose, broken bridge"
   }
  ]
 },
 "face": {
  "shape": "long",
  "cheekbones": 0.4,
  "jaw": 0.8,
  "chin": 0.4,
  "brow_ridge": 0.85,
  "nose": {
   "width": 1.35,
   "length": 1.2,
   "bridge": 0.3,
   "tip": 1.35
  },
  "lips": {
   "full": 0.95,
   "width": 1.1
  },
  "eyes": {
   "color": "#7a8c96",
   "size": 0.85,
   "tilt_deg": -3,
   "lids": "crease",
   "depth": 0.8,
   "asym": "left lid droops 10%"
  },
  "brows": {
   "color": "#55504c",
   "thickness": 1.0,
   "arch": 0.2,
   "wild": 0.7
  },
  "ears": 1.2
 },
 "hair": {
  "style": "bald, shaved scalp",
  "length_cm": 0,
  "color": "#4d4a48",
  "texture": "straight",
  "grey": 0.5,
  "facial": {
   "style": "full wide beard 25 cm, centre plaited into one braid to the sternum ending in an iron ring",
   "length_cm": 25,
   "color": "#4d4a48",
   "grey": 0.45,
   "braid": {
    "length_cm": 45,
    "end": "iron ring 7 cm"
   }
  }
 },
 "costume": [
  {
   "piece": "kilt",
   "covers": [
    "legs"
   ],
   "material": "cloth wool",
   "color": "#3e5a3a",
   "notes": "Cairnmoor sett: slate grey #5a6066, heather purple #6a4a72, moss green; deep back pleats (lag 4)"
  },
  {
   "piece": "tartan sash",
   "covers": [
    "torso"
   ],
   "material": "cloth wool",
   "color": "#3e5a3a",
   "notes": "left shoulder to right hip over bare chest, long fringe"
  },
  {
   "piece": "belt + buckle",
   "material": "leather + metal steel",
   "color": "#5c3a24"
  },
  {
   "piece": "oak-and-iron brace",
   "covers": [
    "forearms",
    "hands"
   ],
   "material": "wood oak + metal steel",
   "color": "#a06a3a",
   "notes": "right arm only, elbow to knuckles, 2 carved splints, 3 blackened iron bands #2a2826, leather lining, laced; carved knotwork that glows faintly heather #8a6496 on a full charge"
  },
  {
   "piece": "wool hose",
   "covers": [
    "legs"
   ],
   "material": "knit",
   "color": "#d8cfbf",
   "notes": "to the knee"
  },
  {
   "piece": "brogues",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#5c3a24"
  }
 ],
 "props": [
  {
   "piece": "beard ring",
   "material": "metal steel",
   "color": "#2a2826",
   "size_cm": [
    7,
    7,
    1
   ],
   "notes": "plough ring at the end of the braid, swings (lag 5)"
  },
  {
   "piece": "thrown stage pieces",
   "material": "wood/stone",
   "notes": "posts, slabs, bridge beams from the stage"
  }
 ],
 "palette": [
  "#3e5a3a",
  "#5c3a24",
  "#2a2826",
  "#8a6496",
  "#e0b09a",
  "#a06a3a"
 ],
 "outline": [
  "raised right arm in a banded oak brace",
  "huge beard with one long braid and a ring, bald head",
  "kilt and fringed sash on the tallest human body"
 ]
}
```
