# Velvet Hammer — Dolores Quinn

**172 cm · 58 · she/her · 7.4 heads · Saltmarrow · home stage Tidal Lock**
Retired boxing champion out of retirement for one more round.

**At a glance:** a solid, silver-haired Irish-American boxer of 58 in a claret velvet ring robe with a shawl collar, guard up high behind two oversized gloves fitted with brass pistons at the wrist.

## Build
Strong and thickened by age, not soft: broad sloping shoulders, a thick neck, heavy forearms and big scarred hands, a solid middle with a little belly, wide hips, sturdy legs. Visible muscle under real fat; slightly stooped neck from years in the guard. About 74 kg.

## Face
- **Structure:** square face with wide cheekbones, a heavy jaw that has softened into jowls, **a flattened nose broken three times and set twice**, a scar-thickened brow ridge, a strong chin.
- **Skin:** fair with a pink undertone (`#efc8b4`), freckles and age spots, rosacea across the cheeks, deep lines from nose to mouth, **cauliflower left ear**, scar tissue over both brows (small white lines), a split in the lower lip that never healed smooth.
- **Eyes:** pale green (`#7f9a7a`), hooded and slightly puffy; very steady — she watches, she doesn't blink.
- **Brows:** sparse, silver, broken by scars.
- **Hair:** **silver**, short and set in tight curls (a weekly salon set she won't give up); a little flattened at the back.
- **Mouth:** a black gum shield when fighting; out of the fight a gap where a lower canine was.
- **Expressions:** *effort* — exhales hard through the nose on every punch, lips pressed on the gum shield; *pain* — a slow nod, "that's one"; *contempt* — taps her gloves together and smiles kindly; *triumph* — raises one glove, no fuss, looks for her corner.

## Costume A — "One More Round" (signature)
- **Claret velvet ring robe** (`#5c1426`), knee length, **shawl collar** in satin, a satin **sash** tied at the waist, VELVET HAMMER stitched in faded gold across the back; a white towel round her neck; reading glasses pushed up on her head that she is always looking for.
- Under it: a black vest top, high-waisted black satin boxing shorts with a claret band, knee supports.
- **Piston gloves**: oversized red-black leather gloves (`#3a0e18`) with a steel cuff on each wrist carrying **two short brass pistons** (`#b08a3c`), a valve and a small pressure gauge; they kick and vent steam on a counter.
- Old boxing boots, high-laced, white once, grey now; white socks rolled down.
- Hand wraps showing at the cuffs.

## Costume B — "Training"
Grey hooded sweatshirt instead of the robe (hood down), navy gloves, pistons in steel.

## Costume C — "Champion" (earned)
Gold-embroidered black velvet robe, gold championship belt worn over it, pistons polished brass.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#5c1426` | velvet robe |
| Secondary | `#141214` | shorts, top |
| Accent | `#b08a3c` | brass pistons, embroidery |
| Accent 2 | `#3a0e18` | gloves |
| Signal | `#a0505f` | soft claret: the heavy, velvety shock ring of a counter |
| Skin | `#efc8b4` | |

## Silhouette keys
1. **High guard behind two oversized gloves** with **piston stubs** at the wrists.
2. **Knee-length robe with a shawl collar and a tied sash**, flaring as she moves.
3. **Tight silver curl set** above a thick neck and sloped shoulders.

## Power
Counters. She absorbs, reads and pays back: when she catches a hit on the guard the pistons cock with a click; a counter fires them — a deep thump, a ring of soft claret shock (like air pushed through velvet), the robe snapping. No glow at rest; everything shows in the timing.

## Idle stance
Feet shoulder-width, side-on, weight on the back foot; gloves high by the cheekbones, chin tucked; small, economical rocking and a slow head slip every few seconds. The robe sways with the rocking.

## Damage
- 66%: the brow scar opens (a cut over the left eye); robe sash comes loose.
- 33%: the left eye swelling shut; the robe slips off one shoulder; a piston bent and hissing.

## Not to be confused with
Retired-boxer heroes in boxing trunks and capes, piston-fisted robots, and "punch-out" cartoon boxers. **No mechanical arms, no metal fists, no cape** — real gloves with a small piston cuff, a real 58-year-old woman.

```json
{
 "id": "velvet_hammer",
 "height_cm": 172,
 "height": 172,
 "sex": "female",
 "age": 58,
 "build": {
  "muscle": 0.6,
  "fat": 0.4,
  "shoulders": 1.1,
  "chest": 1.05,
  "waist": 1.1,
  "hips": 1.08,
  "arms": 1.12,
  "legs": 1.05,
  "neck": 1.2,
  "hands": 1.1,
  "leg_length": 0.98,
  "mass": 1.1,
  "limbs": 1.0,
  "heads": 7.4,
  "posture": "neck forward 6 deg"
 },
 "skin": {
  "tone": "#efc8b4",
  "undertone": "pink",
  "freckles": 0.4,
  "age_lines": 0.65,
  "spec": "low",
  "redness": 0.45,
  "marks": [
   {
    "what": "age spots",
    "where": "cheeks, hands"
   },
   {
    "what": "cauliflower ear",
    "where": "left ear"
   }
  ],
  "scars": [
   {
    "where": "over both brows, small white lines",
    "count": 7
   },
   {
    "where": "lower lip split",
    "len_cm": 0.8
   },
   {
    "where": "nose, broken many times"
   }
  ]
 },
 "face": {
  "shape": "square",
  "cheekbones": 0.6,
  "jaw": 0.7,
  "chin": 0.5,
  "brow_ridge": 0.6,
  "jowls": 0.4,
  "nose": {
   "width": 1.3,
   "length": 0.9,
   "bridge": -0.4,
   "tip": 1.2,
   "flattened": 0.7
  },
  "lips": {
   "full": 0.8,
   "width": 1.0
  },
  "eyes": {
   "color": "#7f9a7a",
   "size": 0.9,
   "tilt_deg": -3,
   "lids": "hooded",
   "puffy": 0.4
  },
  "brows": {
   "color": "#c8c4c0",
   "thickness": 0.35,
   "arch": 0.15,
   "gaps": "scars"
  },
  "ears": {
   "left": "cauliflower",
   "right": 1.0
  },
  "teeth": "missing lower left canine; black gum shield in fights"
 },
 "hair": {
  "style": "short silver curl set, tight, slightly flattened at the back",
  "length_cm": 5,
  "color": "#cfcac6",
  "texture": "curly set",
  "grey": 1.0
 },
 "costume": [
  {
   "piece": "ring robe",
   "covers": [
    "torso",
    "upper_arms",
    "forearms",
    "legs"
   ],
   "material": "velvet",
   "color": "#5c1426",
   "notes": "knee length, satin shawl collar, satin sash, faded gold ring name on back (lag 4)"
  },
  {
   "piece": "vest top",
   "covers": [
    "torso"
   ],
   "material": "knit",
   "color": "#141214"
  },
  {
   "piece": "boxing shorts",
   "covers": [
    "legs"
   ],
   "material": "cloth satin",
   "color": "#141214",
   "notes": "high-waisted, claret band"
  },
  {
   "piece": "boxing boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#c8c2b8",
   "notes": "high-laced, greyed white"
  },
  {
   "piece": "piston gloves",
   "covers": [
    "hands"
   ],
   "material": "leather",
   "color": "#3a0e18",
   "notes": "oversized; steel wrist cuff with 2 short brass pistons #b08a3c each"
  },
  {
   "piece": "towel",
   "covers": [
    "neck"
   ],
   "material": "cloth",
   "color": "#e8e2d6",
   "notes": "round the neck"
  }
 ],
 "props": [
  {
   "piece": "hand wraps",
   "material": "cloth",
   "color": "#e8e2d6",
   "notes": "show at the cuffs"
  },
  {
   "piece": "reading glasses",
   "material": "metal + glass",
   "color": "#6a5a4a",
   "notes": "pushed up on her head, always looking for them"
  }
 ],
 "palette": [
  "#5c1426",
  "#141214",
  "#b08a3c",
  "#a0505f",
  "#efc8b4",
  "#3a0e18"
 ],
 "outline": [
  "high guard, two oversized gloves with piston stubs",
  "knee-length shawl-collar robe with tied sash",
  "tight silver curl set over a thick neck"
 ]
}
```
