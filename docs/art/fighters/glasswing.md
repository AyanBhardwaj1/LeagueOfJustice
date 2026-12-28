# Glasswing — Yara Monteiro

**160 cm · 27 · she/her · 7.6 heads · Orison · home stage Bronze Cathedral**
Stunt flyer of the bell-tower air shows.

**At a glance:** a small, quick Brazilian stunt flyer in a padded flight jacket and goggles, short dark curls, light on her toes, with four big leaded-glass wing panes fanned out from a harness on her back — the light of the rose window coming through them.

## Build
Small, light and athletic: compact gymnast's shoulders, strong core, narrow hips, powerful thighs and calves for the jump; small hands with calloused palms. About 52 kg. She is the lightest adult on the roster and moves like it — every landing is on the toes.

## Face
- **Structure:** small heart-shaped face, a wide smiling mouth with full lips, a short nose with a rounded tip, a chipped front tooth, a pointed chin, big round cheeks when she grins.
- **Skin:** warm light-medium brown (`#b98260`), golden undertone, sun freckles on the nose and cheekbones, a pale **goggle tan line** round the eyes; a graze healing on the chin.
- **Eyes:** large, round, amber-brown (`#7a4a20`), long dark lashes, quick and bright; she looks up a lot.
- **Brows:** dark, full, straight with a lift at the end.
- **Hair:** **short tight dark curls** (`#2a1a12`), 6 cm, sun-lightened bronze at the tips, a few curls pressed flat by the goggle strap.
- **Jewellery:** a small gold cross-and-bell charm on a chain (Orison's bell); a stud in the right nostril.
- **Expressions:** *effort* — teeth gritted in a grin; *pain* — a yelp, then she laughs it off; *contempt* — blows a kiss; *triumph* — a back-flip, arms up to the crowd.

## Costume A — "Air Show" (signature)
- Cropped **padded flight jacket** in sea-green leather (`#3d6e72`), sheepskin collar turned down, patched elbows, sleeves pushed up. Her old leather flying cap hangs at her neck by its strap (she wears it in the air).
- High-waisted canvas flight trousers (`#c9b68a`), tight at the ankle; soft leather boots laced to mid-calf.
- **Goggles** with brass rims and green-tinted lenses, worn on the forehead.
- **The wings**: a light steel harness across the shoulders carries **four leaded stained-glass panes** — two long upper panes and two shorter lower panes — each a frame of lead came holding mostly clear blown glass with a few coloured pieces (rose `#d8607a`, amber `#e0a030`, cobalt `#2a4aa0`); when she fades, the wings go fully transparent first and open gaps where panes are missing. They catch light and throw coloured patches on the floor.

## Costume B — "Practice rig"
Grey jacket, plain clear glass panes with masking-tape repairs, red goggles strap.

## Costume C — "Feast of Bells" (story)
White jacket with gold braid, the panes painted with saints' faces and a small bell hung under each wing.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#3d6e72` | jacket |
| Secondary | `#c9b68a` | trousers |
| Accent | `#d8607a` / `#e0a030` / `#2a4aa0` | glass panes (rose, amber, cobalt) |
| Accent 2 | `#55585a` | lead came, harness |
| Signal | `#c6f5dc` | pale bottle-glass green: the edge of clear glass, her fade |
| Skin | `#b98260` | |

## Silhouette keys
1. **Four leaded-glass wing panes** fanned up and back, with open holes where panes are missing.
2. **Small, light body on its toes**, the smallest adult on the roster.
3. **Goggles on a short curly head**, a cropped padded jacket.

## Power
Flight and refraction. The wings carry her in short glides and dives. When she fades, her body and costume turn to clear glass for a moment: you see the stage through her, bent and doubled; only her outline remains, drawn as the **pale green edge** thick glass always has. Hits land with a glassy chime.

## Idle stance
Light hop on the toes, knees soft, arms loose and slightly back like a diver; the wings tilt and flex a little with each hop, the coloured light on the floor shifting with them.

## Damage
- 66%: a pane cracks across (a star in the glass); a jacket sleeve torn.
- 33%: one pane shattered out of its lead (a new hole, the lead bent); goggles cracked; a cut on the cheekbone.

## Not to be confused with
Fairy and insect-wing heroines, angel-winged mutants and dragonfly villains. **No feathers, no insect veins, no glow** — the wings are leaded church glass on a steel harness, and she is a stunt pilot.

```json
{
 "id": "glasswing",
 "height_cm": 160,
 "height": 160,
 "sex": "female",
 "age": 27,
 "build": {
  "muscle": 0.55,
  "fat": 0.15,
  "shoulders": 0.98,
  "chest": 0.88,
  "waist": 0.86,
  "hips": 0.92,
  "arms": 0.92,
  "legs": 1.05,
  "neck": 0.92,
  "hands": 0.9,
  "leg_length": 1.0,
  "mass": 0.8,
  "limbs": 0.98,
  "heads": 7.6
 },
 "skin": {
  "tone": "#b98260",
  "undertone": "golden",
  "freckles": 0.3,
  "age_lines": 0.05,
  "spec": "medium",
  "marks": [
   {
    "what": "pale goggle tan line",
    "where": "round the eyes"
   },
   {
    "what": "healing graze",
    "where": "chin"
   }
  ]
 },
 "face": {
  "shape": "heart",
  "cheekbones": 0.45,
  "jaw": -0.2,
  "chin": 0.3,
  "brow_ridge": 0.1,
  "nose": {
   "width": 1.0,
   "length": 0.85,
   "bridge": 0.2,
   "tip": 1.1
  },
  "lips": {
   "full": 1.2,
   "width": 1.15
  },
  "eyes": {
   "color": "#7a4a20",
   "size": 1.15,
   "tilt_deg": 1,
   "lids": "crease",
   "lashes": 1.25
  },
  "brows": {
   "color": "#1c120c",
   "thickness": 0.75,
   "arch": 0.25
  },
  "ears": 0.95,
  "jewellery": [
   {
    "what": "small gold cross-and-bell charm on chain",
    "where": "neck"
   },
   {
    "what": "stud",
    "where": "right nostril"
   }
  ],
  "teeth": "chipped front tooth"
 },
 "hair": {
  "style": "short tight curls, pressed flat under the goggle strap",
  "length_cm": 6,
  "color": "#2a1a12",
  "tips": "#6a4424",
  "texture": "curly 3C",
  "grey": 0
 },
 "costume": [
  {
   "piece": "cropped flight jacket",
   "covers": [
    "torso",
    "upper_arms"
   ],
   "material": "leather",
   "color": "#3d6e72",
   "notes": "padded, sheepskin collar #e6dcc6, sleeves pushed up"
  },
  {
   "piece": "flight trousers",
   "covers": [
    "legs"
   ],
   "material": "cloth canvas",
   "color": "#c9b68a",
   "notes": "high-waisted, tight at ankle"
  },
  {
   "piece": "boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#5a3e2a",
   "notes": "soft, laced to mid-calf"
  },
  {
   "piece": "goggles",
   "covers": [
    "head"
   ],
   "material": "metal brass + glass",
   "color": "#a08040",
   "notes": "green-tinted lenses, on the forehead"
  },
  {
   "piece": "leather flying cap",
   "material": "leather",
   "color": "#5a3e2a",
   "notes": "worn in the air; in a fight it hangs at her neck by its strap"
  }
 ],
 "props": [
  {
   "piece": "wing harness",
   "material": "metal steel",
   "color": "#55585a",
   "size_cm": [
    40,
    30,
    8
   ],
   "notes": "light, across the shoulders"
  },
  {
   "piece": "glass wing panes x4",
   "material": "glass",
   "color": "#d8607a",
   "size_cm": [
    70,
    40,
    1
   ],
   "notes": "2 long upper, 2 short lower; lead came #55585a; rose #d8607a, amber #e0a030, cobalt #2a4aa0, clear; some panes missing (holes); cast coloured light"
  }
 ],
 "palette": [
  "#3d6e72",
  "#c9b68a",
  "#d8607a",
  "#c6f5dc",
  "#b98260",
  "#e0a030",
  "#2a4aa0"
 ],
 "outline": [
  "four leaded-glass wing panes with holes",
  "small light body on its toes",
  "goggles on a short curly head, cropped jacket"
 ]
}
```
