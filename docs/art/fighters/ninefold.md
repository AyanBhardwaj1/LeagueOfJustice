# Ninefold — Ravi Sethi

**185 cm · 45 · he/him · 8 heads · Spindle · home stage Orbital Elevator**
Physicist knocked nine beats out of step with time.

**At a glance:** a tall, composed Sikh physicist in a charcoal dastar and a tailored grey suit, full neat beard, his outstretched left sleeve studded with nine watch faces — and a pale echo of him a step behind, still finishing what he did nine beats ago.

## Build
Tall and long-limbed, a little stooped from years at telescopes, a slim frame with good shoulders; a runner's legs, long fingers. Calm, economical posture. About 78 kg.

## Face
- **Structure:** long oval face, high forehead, a strong aquiline nose with a high bridge, deep-set eyes, defined cheekbones above the beard line.
- **Skin:** medium brown, warm-olive undertone (`#9b6b48`), fine lines across the forehead, a few grey hairs in the brows, faint dark circles (he doesn't sleep in step either).
- **Eyes:** dark brown-black (`#1f130c`), crease, heavy-lidded and thoughtful, behind round tortoiseshell glasses; in his echo they are a pale lilac.
- **Brows:** thick, dark, straight, a little untidy.
- **Head:** a **charcoal dastar** (`#2f3236`), neatly tied with a defined peak above the forehead and layered folds, covering the ears; a narrow lighter under-band (patka edge) visible at the forehead.
- **Beard:** full, neat and rounded at the chin, black with **grey streaks** at the chin and cheeks, moustache joining it.
- **Expressions:** *effort* — eyes close for a moment, lips move (counting); *pain* — a flinch that his echo repeats later; *contempt* — a patient, tiny sigh; *triumph* — he looks at the watches, not the opponent, and nods.

## Costume A — "Tenure" (signature)
- **Tailored grey suit** (`#7d8187`), single-breasted, hip-length jacket, slim trousers, a white shirt and a deep teal tie (`#1f5c63`).
- **Nine watch faces down the left sleeve**, from shoulder to wrist along the top of the arm: nine different old wristwatches stitched into the cloth in a line, brass, steel, gold; each shows a different time.
- Black brogues; a fountain pen clipped in the breast pocket.

## Costume B — "Lab"
White lab coat over the suit (hip length, stays out of the silhouette), charcoal dastar, watches on a leather sleeve band.

## Costume C — "Off the clock" (story)
Navy kurta-style long shirt over trousers, a deep saffron dastar, the watches all stopped at the same minute.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#7d8187` | suit |
| Secondary | `#2f3236` | dastar |
| Accent | `#c8a454` | watch cases (mixed brass/gold/steel) |
| Accent 2 | `#1f5c63` | tie |
| Signal | `#d8c8ff` | the echo: pale lilac, translucent |
| Skin | `#9b6b48` | |

## Silhouette keys
1. **The echo** — a pale, half-transparent copy of him one step behind, in a slightly earlier pose.
2. **Dastar with a peak** on a tall upright figure, beard rounding the jaw.
3. **The outstretched left arm with nine watch bumps along its top**, palm raised like "wait".

## Power
Time out of step. A pale lilac echo of him repeats what he did nine beats ago, overlapping his real body; it has no shadow and its cloth moves a little wrong (a frame late). His watches tick audibly and visibly; on specials all nine sweep their hands at once.

## Idle stance
Upright, feet a hand apart, the left arm extended forward at shoulder height, palm out as if asking for a moment; the right hand relaxed by the hip. Very little motion — **his echo moves, he doesn't**.

## Damage
- 66%: a watch face cracks; jacket button torn.
- 33%: tie loose; dastar knocked slightly askew (still tied, never off); the echo flickers and lags further.

## Not to be confused with
Clock-themed villains in bowler hats and grey suits, and time-travelling doctors with long scarves. **No bowler, no scarf, no clock on the chest, no umbrella**; the dastar, the beard and the echo are his.

```json
{
 "id": "ninefold",
 "height_cm": 185,
 "height": 185,
 "sex": "male",
 "age": 45,
 "build": {
  "muscle": 0.4,
  "fat": 0.2,
  "shoulders": 1.0,
  "chest": 0.95,
  "waist": 0.95,
  "hips": 0.95,
  "arms": 0.95,
  "legs": 1.0,
  "neck": 1.0,
  "hands": 1.0,
  "leg_length": 1.04,
  "mass": 0.95,
  "limbs": 1.04,
  "heads": 8.0,
  "finger_length": 1.08,
  "posture": "slight stoop 5 deg (telescopes)"
 },
 "skin": {
  "tone": "#9b6b48",
  "undertone": "olive",
  "freckles": 0,
  "age_lines": 0.35,
  "spec": "medium",
  "marks": [
   {
    "what": "faint dark circles",
    "where": "under eyes"
   }
  ]
 },
 "face": {
  "shape": "long oval",
  "cheekbones": 0.6,
  "jaw": 0.3,
  "chin": 0.2,
  "brow_ridge": 0.45,
  "nose": {
   "width": 1.0,
   "length": 1.15,
   "bridge": 0.8,
   "tip": 0.95,
   "aquiline": 0.5
  },
  "lips": {
   "full": 0.95,
   "width": 1.0
  },
  "eyes": {
   "color": "#1f130c",
   "size": 0.95,
   "tilt_deg": 0,
   "lids": "hooded",
   "depth": 0.6
  },
  "brows": {
   "color": "#120d0a",
   "thickness": 0.75,
   "arch": 0.1,
   "grey": 0.15
  },
  "ears": "covered",
  "glasses": {
   "style": "round tortoiseshell rims",
   "color": "#4a3020"
  }
 },
 "hair": {
  "style": "under a charcoal dastar with a defined front peak and layered folds, covering the ears; lighter patka edge at forehead",
  "length_cm": 0,
  "color": "#120d0a",
  "texture": "straight",
  "grey": 0.2,
  "headwear": {
   "piece": "dastar",
   "material": "cloth",
   "color": "#2f3236",
   "height_cm": 15
  },
  "facial": {
   "style": "full neat beard rounded at the chin, moustache joined, grey streaks at chin and cheeks",
   "length_cm": 6,
   "color": "#151010",
   "grey": 0.3
  }
 },
 "costume": [
  {
   "piece": "suit jacket",
   "covers": [
    "torso",
    "upper_arms",
    "forearms"
   ],
   "material": "cloth wool",
   "color": "#7d8187",
   "notes": "single-breasted, hip length"
  },
  {
   "piece": "shirt + tie",
   "covers": [
    "neck"
   ],
   "material": "cloth",
   "color": "#f2f0ea",
   "notes": "tie #1f5c63"
  },
  {
   "piece": "trousers",
   "covers": [
    "legs"
   ],
   "material": "cloth wool",
   "color": "#7d8187"
  },
  {
   "piece": "brogues",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#1a1614"
  }
 ],
 "props": [
  {
   "piece": "nine watch faces",
   "material": "metal brass + glass",
   "color": "#c8a454",
   "size_cm": [
    3.5,
    3.5,
    1
   ],
   "notes": "in a line along the top of the left sleeve, shoulder to wrist, each a different old watch, each a different time"
  },
  {
   "piece": "echo",
   "material": "fx",
   "color": "#d8c8ff",
   "notes": "full-body translucent copy 9 beats behind, opacity ~0.25, no shadow, cloth one frame late"
  }
 ],
 "palette": [
  "#7d8187",
  "#2f3236",
  "#c8a454",
  "#d8c8ff",
  "#9b6b48",
  "#1f5c63"
 ],
 "outline": [
  "pale echo of him one step behind",
  "peaked dastar on a tall upright figure, beard",
  "outstretched left arm with nine watch bumps, palm raised"
 ]
}
```
