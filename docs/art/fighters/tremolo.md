# Tremolo — Kaito Mori

**177 cm · 29 · he/him · 7.9 heads · Cairnmoor · home stage Highland Bridge**
Bridge inspector who can hear a structure's breaking note.

**At a glance:** a lanky Japanese bridge inspector in a knit cap with ear defenders, a hi-vis vest full of gear loops and knee pads, leaning on a steel tuning fork taller than he is, a small sounding hammer on his belt.

## Build
Tall and lanky, long neck, long arms and legs, narrow shoulders, a slight stoop from bending to listen. Wiry climber's forearms and grip. About 66 kg. Quiet, careful posture until he swings.

## Face
- **Structure:** long narrow face, a long straight nose with a high bridge, high flat cheekbones, a small mouth, a slightly receding chin, prominent ears.
- **Skin:** light with a neutral-olive undertone (`#e2bf9e`), wind-chapped cheeks, a thin white scar on the right cheekbone (a snapped cable), light stubble.
- **Eyes:** dark brown (`#2a1c12`), monolids with a faint inner fold, slightly downturned at the outer corners — sleepy-looking, always listening; he closes them to hear better.
- **Brows:** thin, straight, black.
- **Hair:** black, straight, short, sticking out under the cap; a thin moustache he hasn't decided about.
- **Writ-bound:** gold ink in the whites of his eyes; the fork's hum turns harsh.
- **Expressions:** *effort* — eyes shut, head tilted, mouth slightly open; *pain* — hand to the ear defender, wince; *contempt* — a long low hum; *triumph* — he taps the fork and listens to it ring, smiling.

## Costume A — "Inspection" (signature)
- **Knit cap** in charcoal wool (`#3a3c40`) with **chunky ear defenders** (hi-vis orange cups `#e8641e`, black band) worn over it.
- **Hi-vis vest** in orange (`#e8641e`) with silver reflective bands and a League inspector's badge on a lanyard, over a navy fleece (`#26324a`); the vest carries **gear loops**: carabiners, a coil of cord, a torch, chalk, a notebook in a plastic sleeve.
- Navy work trousers, **knee pads** (black rubber), steel-toe boots.
- **Sounding hammer** on the belt (a small steel hammer with a long thin handle, used to tap rivets).
- **The tuning fork**: a 210 cm forged fork of blued steel (`#4a5a74`), humming visibly, a long handle and a U yoke with two tines, stamped with a frequency, a rubber grip mid-handle.

## Costume B — "Night closure"
Lime vest, lime ear defenders, the fork painted with black-and-yellow bands.

## Costume C — "Old Bridge" (story)
A heavy wool coat in faded grey over the vest, the fork black and rust-brown with age, a lantern on the belt.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#26324a` | fleece, trousers |
| Secondary | `#e8641e` | hi-vis vest, ear-defender cups |
| Accent | `#a8b0b4` | steel fork, hammer, carabiners |
| Signal | `#d8ffc0` | pale lime resonance: standing waves, the mark of the delayed second hit |
| Skin | `#e2bf9e` | |

## Silhouette keys
1. **A steel tuning fork taller than him** — straight handle and a U with two tines — planted beside him.
2. **Ear defenders on a knit cap.**
3. **Lanky body with knee pads and a vest bristling with gear loops.**

## Power
Resonance. He strikes the fork and feels for a structure's note: heavy hits leave a **pale lime standing-wave mark** on the target (thin rings vibrating in place) that lands a second time a moment later with a deep hum. The fork visibly vibrates — tines blur, a high ring — and dust jumps off the floor in a pattern (Chladni lines) around his feet.

## Idle stance
Leaning slightly on the fork with the back hand, head tilted toward it, eyes half closed; the front hand loose and ready by the hammer. The fork hums softly; he sways with it.

## Damage
- 66%: an ear defender cup cracked; vest torn, gear hanging.
- 33%: the cap knocked off (hair everywhere), knee pad strap broken; the fork bent slightly at one tine.

## Not to be confused with
Trident-wielding sea kings and devils with pitchforks: **two tines, never three**, a U yoke, no points; and sonic-cannon heroes. He carries a measuring tool, not a weapon.

```json
{
 "id": "tremolo",
 "height_cm": 177,
 "height": 177,
 "sex": "male",
 "age": 29,
 "build": {
  "muscle": 0.4,
  "fat": 0.12,
  "shoulders": 0.94,
  "chest": 0.88,
  "waist": 0.88,
  "hips": 0.92,
  "arms": 0.9,
  "legs": 0.95,
  "neck": 0.95,
  "hands": 1.05,
  "leg_length": 1.05,
  "mass": 0.85,
  "limbs": 1.06,
  "heads": 7.9,
  "posture": "slight stoop 5 deg"
 },
 "skin": {
  "tone": "#e2bf9e",
  "undertone": "neutral-olive",
  "freckles": 0,
  "age_lines": 0.1,
  "spec": "low",
  "redness": 0.3,
  "marks": [
   {
    "what": "wind-chapped cheeks",
    "where": "cheeks"
   }
  ],
  "scars": [
   {
    "where": "right cheekbone",
    "len_cm": 3
   }
  ]
 },
 "face": {
  "shape": "long",
  "cheekbones": 0.55,
  "jaw": 0.1,
  "chin": -0.3,
  "brow_ridge": 0.2,
  "nose": {
   "width": 0.95,
   "length": 1.15,
   "bridge": 0.6,
   "tip": 0.95
  },
  "lips": {
   "full": 0.85,
   "width": 0.92
  },
  "eyes": {
   "color": "#2a1c12",
   "size": 0.92,
   "tilt_deg": -2,
   "lids": "monolid",
   "inner_fold": 0.3,
   "sclera": "Writ-bound: veined with gold ink #d8b860"
  },
  "brows": {
   "color": "#0e0a08",
   "thickness": 0.4,
   "arch": 0.05
  },
  "ears": 1.2
 },
 "hair": {
  "style": "short straight black hair sticking out under a knit cap",
  "length_cm": 5,
  "color": "#0e0a08",
  "texture": "straight",
  "grey": 0,
  "facial": {
   "style": "thin moustache, light stubble",
   "length_cm": 0.5,
   "color": "#0e0a08"
  }
 },
 "costume": [
  {
   "piece": "knit cap",
   "covers": [
    "head"
   ],
   "material": "knit",
   "color": "#3a3c40"
  },
  {
   "piece": "ear defenders",
   "covers": [
    "head"
   ],
   "material": "rubber",
   "color": "#e8641e",
   "notes": "chunky cups, black band, over the cap"
  },
  {
   "piece": "hi-vis vest",
   "covers": [
    "torso"
   ],
   "material": "cloth nylon",
   "color": "#e8641e",
   "notes": "orange, silver reflective bands; gear loops with carabiners, cord, torch, chalk, gauges, notebook; League inspector's badge on a lanyard"
  },
  {
   "piece": "fleece",
   "covers": [
    "torso",
    "upper_arms",
    "forearms"
   ],
   "material": "knit",
   "color": "#26324a"
  },
  {
   "piece": "work trousers + knee pads",
   "covers": [
    "legs"
   ],
   "material": "cloth + rubber",
   "color": "#26324a",
   "notes": "black rubber knee pads"
  },
  {
   "piece": "steel-toe boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#2a2420"
  }
 ],
 "props": [
  {
   "piece": "tuning fork",
   "material": "metal steel blued",
   "color": "#4a5a74",
   "size_cm": [
    26,
    210,
    4
   ],
   "notes": "forged; long handle, U yoke, two tines (never three), stamped frequency, rubber grip mid-handle; vibrates"
  },
  {
   "piece": "sounding hammer",
   "material": "metal steel",
   "color": "#a8b0b4",
   "size_cm": [
    10,
    38,
    3
   ],
   "notes": "on the belt"
  }
 ],
 "palette": [
  "#26324a",
  "#e8641e",
  "#a8b0b4",
  "#d8ffc0",
  "#e2bf9e"
 ],
 "outline": [
  "steel tuning fork taller than him, U yoke, two tines",
  "ear defenders on a knit cap",
  "lanky body, knee pads, vest bristling with gear loops"
 ]
}
```
