# Drydock — Hanne Solberg

**196 cm · 42 · she/her · 7.8 heads · Saltmarrow · home stage Tidal Lock**
Hellfire rider: a shipyard rigger whose hook and chain burn with cold green harbour fire.

**At a glance:** a huge Norwegian dockworker in rust-red bib overalls with a riveted lattice crane mast strapped to her back, its jib angled up over her shoulder, a chain running from the sheave at its tip down to the cargo hook in her fist, the hook and chain wrapped in cold green fire.

## Build
Big, tall and heavy: broad shoulders, thick arms and wrists, a deep chest and a real belly, wide hips, thick strong legs. Not defined; powerful. Big hands with swollen knuckles. About 115 kg.

## Face
- **Structure:** wide, flat-planed face, strong square jaw, a broad straight nose, wide-set eyes, a heavy chin with a cleft.
- **Skin:** fair with a ruddy undertone (`#e3b59a`), wind-reddened cheeks and nose, broken capillaries, freckles on the forearms, white squint lines, rough chapped hands.
- **Eyes:** light blue (`#7ea6c4`), wide-set, crease, kind and tired, a steady sideways look.
- **Brows:** strawberry blonde, almost invisible except in rim light.
- **Hair:** strawberry-blonde **short crop**, cut with clippers, a little longer on top, a crown cowlick.
- **Distinctive:** a **gap between the front teeth**, an old split in the left eyebrow, a silver ring on the right thumb.
- **Expressions:** *effort* — a roar, teeth showing the gap; *pain* — a grunt, she leans into it; *contempt* — a snort and a look at the jib; *triumph* — a huge belly laugh, she swings the hook round once.

## Costume A — "Gantry" (signature)
- **Bib overalls** in faded oxide red (`#8f3a26`), heavy cotton duck, wide legs, knee patches, pockets heavy with tools.
- Grey thermal long-sleeve top, sleeves pushed up; steel-toe boots.
- **The crane**: a riveted steel **lattice mast** strapped to her back with a leather shoulder yoke; a **luffing jib** angled up and forward over her right shoulder; a sheave wheel at the tip; a chain down to a **cargo hook** (forged steel, 30 cm, chipped yellow-and-black paint).
- Leather work gloves tucked in the bib; a tattoo of Big Ingrid, the yard's oldest crane, on her right forearm; her yellow hard hat, covered in stickers from her girls, hangs on a hook on the mast.

## Costume B — "Night lift"
Signal-yellow overalls, grey steel, hook painted orange, a headlamp on the jib.

## Costume C — "Launch day" (story)
Ship-launch best: navy overalls with brass buttons, the crane hung with signal flags.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#8f3a26` | overalls |
| Secondary | `#6f7377` | steel mast and jib |
| Accent | `#e8c21a` | hook paint, mast safety stripes |
| Signal | `#2ecc40` | cold green harbour fire on the hook and chain; starboard-green flicker at the jib tip |
| Skin | `#e3b59a` | |

## Silhouette keys
1. **Lattice crane jib angled up over the shoulder** (never level), a sheave at the tip.
2. **A chain hanging straight down to a big cargo hook, licked with green flame.**
3. **Huge, wide, planted body** in wide-legged overalls; her hard hat hangs on the mast.

## Power
Hellfire and haulage. The chain pays out, the hook catches and the winch drags the foe in with a ratchet. In a fight **the hook and chain burn with cold, pale green fire** that streams off in trails and leaves embers; green light flickers on the jib tip like a mast in a storm. **The fire never touches her face or head.** Her charge move brings **the *Gull***, a battered dark-green shipyard motorbike with a sidecar, roaring across the stage with green fire on its wheels; it appears only in that move.

## Idle stance
Planted wide, weight on the heels. One fist on the chain above the hook, the hook swinging slowly and burning; the other fist at her side. The jib sways a fraction behind her movements; embers drift up the chain.

## Damage
- 66%: a lattice strut buckled; one overall strap unhooked and hanging.
- 33%: the hook paint scraped bare; a jib lamp broken; overalls torn at the knee.

## Not to be confused with
The famous hellfire rider: **no burning skull or flaming head, no spiked leather jacket, no studded biker look, no chopper with flaming wheels in her idle.** Her face stays her own; the fire lives on the hook, the chain and the jib tip; the bike is a shipyard bike with a sidecar. Also not power-loader exosuits, multi-armed mechanical villains or the hook-and-rope ninja of fighting games.
```json
{
 "id": "drydock",
 "height_cm": 196,
 "height": 196,
 "sex": "female",
 "age": 42,
 "build": {
  "muscle": 0.65,
  "fat": 0.5,
  "shoulders": 1.25,
  "chest": 1.25,
  "waist": 1.28,
  "hips": 1.22,
  "arms": 1.28,
  "legs": 1.22,
  "neck": 1.25,
  "hands": 1.2,
  "leg_length": 1.0,
  "mass": 1.6,
  "limbs": 1.02,
  "heads": 7.8
 },
 "skin": {
  "tone": "#e3b59a",
  "undertone": "warm",
  "freckles": 0.45,
  "age_lines": 0.35,
  "spec": "medium",
  "redness": 0.55,
  "marks": [
   {
    "what": "broken capillaries",
    "where": "cheeks and nose"
   },
   {
    "what": "freckles",
    "where": "forearms"
   },
   {
    "what": "tattoo of Big Ingrid (the yard's oldest crane)",
    "where": "right forearm",
    "color": "#2a3a4a"
   }
  ],
  "scars": [
   {
    "where": "left eyebrow split",
    "len_cm": 1.5
   }
  ]
 },
 "face": {
  "shape": "square",
  "cheekbones": 0.5,
  "jaw": 0.8,
  "chin": 0.5,
  "brow_ridge": 0.4,
  "chin_cleft": true,
  "nose": {
   "width": 1.15,
   "length": 1.05,
   "bridge": 0.4,
   "tip": 1.05
  },
  "lips": {
   "full": 0.9,
   "width": 1.1
  },
  "eyes": {
   "color": "#7ea6c4",
   "size": 0.95,
   "tilt_deg": -1,
   "lids": "crease",
   "spacing": 1.1
  },
  "brows": {
   "color": "#c9906a",
   "thickness": 0.45,
   "arch": 0.1
  },
  "ears": 1.05,
  "teeth": "gap between front teeth",
  "jewellery": [
   {
    "what": "silver ring",
    "where": "right thumb"
   }
  ]
 },
 "hair": {
  "style": "clipper-cut short crop, slightly longer on top, crown cowlick",
  "length_cm": 3,
  "color": "#c8865a",
  "texture": "straight",
  "grey": 0.05
 },
 "costume": [
  {
   "piece": "bib overalls",
   "covers": [
    "torso",
    "legs"
   ],
   "material": "cloth canvas",
   "color": "#8f3a26",
   "notes": "faded oxide red, wide legs, knee patches, tool pockets"
  },
  {
   "piece": "thermal top",
   "covers": [
    "torso",
    "upper_arms",
    "forearms"
   ],
   "material": "knit",
   "color": "#6e6a66",
   "notes": "sleeves pushed up"
  },
  {
   "piece": "steel-toe boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#2e2622"
  },
  {
   "piece": "shoulder yoke",
   "material": "leather",
   "color": "#4a3324",
   "notes": "straps the mast to her back"
  }
 ],
 "props": [
  {
   "piece": "lattice mast",
   "material": "metal steel",
   "color": "#6f7377",
   "size_cm": [
    12,
    100,
    10
   ],
   "notes": "riveted, safety stripes #e8c21a, strapped to back from hips to above the head"
  },
  {
   "piece": "luffing jib",
   "material": "metal steel",
   "color": "#6f7377",
   "size_cm": [
    100,
    10,
    8
   ],
   "notes": "triangular lattice, angled ~25 deg up over the right shoulder, sheave at tip, green lamps #2ecc40"
  },
  {
   "piece": "chain",
   "material": "metal steel",
   "color": "#55595c",
   "size_cm": [
    3,
    120,
    3
   ],
   "notes": "pendulum lag 8"
  },
  {
   "piece": "cargo hook",
   "material": "metal steel",
   "color": "#e8c21a",
   "size_cm": [
    24,
    38,
    5
   ],
   "notes": "forged, chipped yellow-black paint"
  },
  {
   "piece": "hard hat with stickers from the girls",
   "material": "rubber",
   "color": "#e8c21a",
   "size_cm": [
    28,
    15,
    32
   ],
   "notes": "hangs on a hook on the mast, never worn in a fight"
  }
 ],
 "palette": [
  "#8f3a26",
  "#6f7377",
  "#e8c21a",
  "#2ecc40",
  "#e3b59a"
 ],
 "outline": [
  "lattice crane jib angled up over the shoulder, sheave at the tip",
  "chain hanging straight down to a big cargo hook licked with green flame",
  "huge wide planted body in wide-legged overalls, hard hat on the mast"
 ],
 "fx": "hellfire: cold pale green flame #2ecc40 with a white core on the hook and chain, streaming trails and embers; green flicker at the jib tip; never on her face or head; the Gull (dark-green shipyard motorbike + sidecar) only in the charge move"
}
```
