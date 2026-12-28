# Carillon — Yara Monteiro (id: glasswing)

**160 cm · 27 · she/her · 7.6 heads · Orison · home stage Bronze Cathedral**
Line-swinging wall-crawler: a steeplejack of the bell towers who swings on belled lines she throws by hand.

**At a glance:** a small, quick Brazilian steeplejack in a cropped patched sea-green canvas jacket and harness, brass goggles in short dark curls, one hand gripping a taut bell-rope she has just thrown up to a brass hand bell stuck high on the wall, a second bell swinging from the other fist, two brass reels on her hips.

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

## Costume A — "Steeplejack" (signature)
- Cropped, patched **canvas steeplejack's jacket** in sea-green (`#3d6e72`), sleeves pushed up, over a fitted climbing suit; a worn leather work harness with loops.
- High-waisted canvas trousers (`#c9b68a`) tight at the ankle, knee pads, soft climbing boots laced to mid-calf.
- **Two brass reels** (`#b08a3c`) on her hips, spoked, wound with waxed bell-rope (`#d8c8a0`). Every line ends in a **small brass hand bell**, 8 cm, that sticks wherever it lands (Orison's bells).
- Thick **resin climbing gloves** (`#3a2a20`), darkened and tacky, cuffed to mid-forearm: they are how she clings to walls.
- **Goggles** with brass rims and green-tinted lenses, pushed up into her curls.
- Her lines are **thrown by hand**, never fired from the wrist. No mask, no web patterns, no spider anything, nothing red-and-blue.

## Costume B — "Practice rig"
Grey jacket, plain steel reels and iron bells with masking-tape grips, red goggles strap.

## Costume C — "Feast of Bells" (story)
White jacket with gold braid, gilt bells with ribbons on the lines, flowers tucked in the harness.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#3d6e72` | jacket |
| Secondary | `#c9b68a` | trousers |
| Accent | `#b08a3c` | brass reels and bells |
| Accent 2 | `#3a2a20` | resin gloves, harness leather |
| Signal | `#c6f5dc` | pale verdigris: the ring of a struck bell, the shimmer along a taut line |
| Skin | `#b98260` | |

## Silhouette keys
1. **A taut line rising from her fist to a brass bell stuck high on the wall**, a second bell swinging on a loose loop.
2. **Small, light body with one knee up**, the smallest adult on the roster.
3. **Two spoked reels on the hips**, goggles on a short curly head.

## Power
Swinging, wall-running and wall-clinging. She throws a bell-line up or across; the bell bites into stone or steel with a clear note and holds, and she swings, reels in, or slings a foe on it. Her resin gloves let her cling and run on walls. Bells left stuck around the stage ring when she passes; a struck bell sends a short pale verdigris ring through the air. Hits land with a chime.

## Idle stance
Light on her toes, one knee lifted, one hand gripping a line up to a stuck bell, the other swinging a bell in a slow loop. She glances up at the bell between swings.

## Damage
- 66%: a jacket sleeve torn; one reel dented and squealing.
- 33%: a bell cracked and flat-sounding; goggles cracked; a cut on the cheekbone; rope burns on the gloves.

## Not to be confused with
The famous line-swinging wall-crawler and the whole spider family: **no wrist-fired lines or wrist gadgets, no web patterns, no spider emblem, no big white eye lenses, no full mask, no red-and-blue.** Her lines are bell-rope thrown by hand from hip reels, the anchors are brass bells, and the wall cling is resin gloves. Also not a fairy or a glass-winged flyer: she has no wings now.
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
   "piece": "steeplejack jacket",
   "covers": [
    "torso",
    "upper_arms"
   ],
   "material": "cloth canvas",
   "color": "#3d6e72",
   "notes": "cropped, patched, sleeves pushed up, over a climbing suit; leather work harness with loops"
  },
  {
   "piece": "resin climbing gloves",
   "covers": [
    "hands",
    "forearms"
   ],
   "material": "leather resin-coated",
   "color": "#3a2a20",
   "notes": "tacky, darkened, cuffed to mid-forearm"
  }
 ],
 "props": [
  {
   "piece": "hip reels x2",
   "material": "metal brass",
   "color": "#b08a3c",
   "size_cm": [
    18,
    18,
    7
   ],
   "notes": "spoked, on the belt at each hip, wound with waxed bell-rope #d8c8a0"
  },
  {
   "piece": "hand bells",
   "material": "metal brass",
   "color": "#b08a3c",
   "size_cm": [
    8,
    9,
    8
   ],
   "notes": "one on the end of every line; stick where they land"
  },
  {
   "piece": "bell-rope line",
   "material": "rope waxed",
   "color": "#d8c8a0",
   "size_cm": [
    0.8,
    600,
    0.8
   ],
   "notes": "thrown by hand, never from the wrist"
  }
 ],
 "palette": [
  "#3d6e72",
  "#c9b68a",
  "#b08a3c",
  "#c6f5dc",
  "#b98260",
  "#3a2a20",
  "#d8c8a0"
 ],
 "outline": [
  "taut line from her fist up to a brass bell stuck high, a second bell swinging on a loop",
  "small light body with one knee up",
  "two spoked reels on the hips, goggles on short curls"
 ],
 "fx": "bell ring: a thin pale verdigris #c6f5dc ring from a struck bell; a shimmer running along a taut line; chime on hit"
}
```
