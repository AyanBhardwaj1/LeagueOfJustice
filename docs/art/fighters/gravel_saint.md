# Gravel Saint — Tomás Arrieta

**201 cm · 51 · he/him · 7.7 heads · Cairnmoor · home stage Slate Quarry**
Quarry foreman whose skin is layering into slate. Second fighter to be finished (with Meridian).

**At a glance:** a huge, stooped Basque quarryman in brass-pinned leathers, grey walrus moustache, his right shoulder and back breaking out in flat sheets of slate like a cliff face.

## Build
Enormous and heavy, not sculpted: a deep barrel chest, a real belly, a broad thick back, sloping traps that swallow the neck. Arms very long, forearms like posts, hands huge (knuckles at knee height when he stoops). Legs short for his size, thick, slightly bowed. He carries 30 years of lifting in a forward stoop. About 150 kg.

## Face
- **Structure:** broad, square, heavy brow ridge, deep-set small eyes, wide cheekbones, a jaw like a block. A nose broken twice — flattened at the bridge and bent to his left.
- **Skin:** olive, sun-and-dust weathered (`#a87a5a`), deep forehead furrows, crow's feet cut white where he squints, broken veins on the cheeks, grey stubble.
- **Slate:** on the right side the skin gives way to slate (`#4a5560`, blue-grey) in flat, overlapping plates: from the right temple across the cheekbone to the jaw and down the side of the neck. The edge is not a clean line — skin reddened and cracked around it, a few small plates "floating" in skin ahead of the main edge. Slate is matte with a faint sheen, darker and glossy when wet.
- **Eyes:** hazel-green (`#6b6a3a`), heavy upper lids, bloodshot from dust; a calm, patient look.
- **Brows:** thick, grey with black hairs, low and straight; the right brow is half slate.
- **Hair:** short grey crop, receding at the temples; **thick grey walrus moustache** that hides the upper lip, nicotine-yellowed at the centre.
- **Ears:** large, a torn notch in the left lobe.
- **Expressions:** *effort* — moustache lifts off clenched teeth, slate grinds; *pain* — a low grunt, eyes shut, head ducks like into rain; *contempt* — rarely; a slow shake of the head; *triumph* — a big, gap-toothed laugh, eyes vanish into creases.

## Costume A — "Foreman" (signature)
- Heavy waxed leather waistcoat (`#5a3a22`), closed with **brass pins** instead of buttons, crazed and scuffed pale at the belly.
- Collarless linen shirt (`#d8cdb6`), sleeves rolled to the biceps, torn open over the right shoulder where the slate has pushed through.
- Leather trousers with stitched knee patches, a wide belt with a square brass buckle, a brass foreman's whistle on a cord, and a short split leather quarryman's apron, waist to knee.
- Steel-toe boots like small boats, laced with wire, white with quarry dust.
- Forearms: bare skin plated with slate from wrist to elbow on both arms, thicker on the right, and over the backs of the hands; the plates are grey-blue with paler split edges.

## Costume B — "Night shift"
Grey canvas quarry jacket with the sleeves torn off, a headlamp band hanging round his neck, rubber boots. Same slate.

## Costume C — "The Saint" (story unlock)
Slate has taken half of him: the whole right arm and much of the back. Black leather, a string of small iron saints' medals pinned across the waistcoat by the people he dug out of a collapse.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#5a3a22` | leather |
| Secondary | `#d8cdb6` | linen shirt |
| Accent | `#b08a3c` | brass pins, buckle, whistle |
| Signal | `#6e8ea8` | slate sheen, armour glints, dust |
| Skin | `#a87a5a` | |

## Silhouette keys
1. **Slate sheets fanning up and back off the right shoulder** — six flat, square-cut plates, stacked like a cliff.
2. **Stooped giant**, knuckles at knee height, head forward of the chest.
3. **Slate-plated forearms and fists** bigger than his head.
Also: a moustache visible in profile.

## Power
Stone that grows. Every blocked hit adds a new plate on the forearms or shoulder (visible, stacking, with a dry crack and dust). Throws spend armour: plates shear off in flat sheets and shatter on the floor. When armoured he moves a little slower and the ground shakes under his steps.

## Idle stance
Stooped, heavy, feet wide. Slow deep breaths that lift the whole back. Fingers flex and close one by one; slate grinds. Weight moves foot to foot like a man on unsteady scree.

## Damage
- 66%: shirt rips further; two shoulder plates crack across.
- 33%: a plate on the cheek splits, dust runs from it; the moustache is bloody at one side; waistcoat pin lost, one side hangs open.
- Slate never falls off the outline keys; it cracks.

## Not to be confused with
The orange, boulder-skinned brute in blue shorts. Ours: half human, flat **layered** slate (not rounded rocks), blue-grey, clothed in leathers, with grey hair and a moustache. No exposed rock torso.

```json
{
 "id": "gravel_saint",
 "height_cm": 201,
 "height": 201,
 "sex": "male",
 "age": 51,
 "build": {
  "muscle": 0.75,
  "fat": 0.55,
  "shoulders": 1.3,
  "chest": 1.3,
  "waist": 1.35,
  "hips": 1.15,
  "arms": 1.45,
  "legs": 1.25,
  "neck": 1.5,
  "hands": 1.35,
  "leg_length": 0.95,
  "arm_length": 1.22,
  "mass": 1.65,
  "limbs": 1.02,
  "heads": 7.7,
  "posture": "stooped 18 deg"
 },
 "skin": {
  "tone": "#a87a5a",
  "undertone": "olive",
  "freckles": 0.05,
  "age_lines": 0.7,
  "spec": "medium",
  "marks": [
   {
    "what": "broken veins",
    "where": "cheeks"
   },
   {
    "what": "slate plates",
    "where": "right temple, cheekbone, jaw, side of neck, both forearms, right shoulder, upper back",
    "color": "#4a5560"
   }
  ],
  "scars": [
   {
    "where": "left earlobe notch",
    "len_cm": 1
   },
   {
    "where": "nose, broken twice"
   }
  ]
 },
 "face": {
  "shape": "square",
  "cheekbones": 0.6,
  "jaw": 0.9,
  "chin": 0.4,
  "brow_ridge": 0.85,
  "nose": {
   "width": 1.3,
   "length": 1.1,
   "bridge": -0.3,
   "tip": 1.2,
   "bend": "left"
  },
  "lips": {
   "full": 0.9,
   "width": 1.1
  },
  "eyes": {
   "color": "#6b6a3a",
   "size": 0.85,
   "tilt_deg": -2,
   "lids": "hooded",
   "depth": 0.8
  },
  "brows": {
   "color": "#8a8580",
   "thickness": 0.9,
   "arch": 0.05
  },
  "ears": 1.2
 },
 "hair": {
  "style": "short grey crop, receding temples",
  "length_cm": 2.5,
  "color": "#8a8580",
  "texture": "straight",
  "grey": 0.8,
  "facial": {
   "style": "thick walrus moustache over the upper lip, grey stubble",
   "length_cm": 4,
   "color": "#9a948c"
  }
 },
 "costume": [
  {
   "piece": "waistcoat",
   "covers": [
    "torso"
   ],
   "material": "leather",
   "color": "#5a3a22",
   "notes": "waxed, crazed, closed with brass pins"
  },
  {
   "piece": "collarless shirt",
   "covers": [
    "torso",
    "upper_arms"
   ],
   "material": "cloth",
   "color": "#d8cdb6",
   "notes": "linen, rolled to biceps, torn open over right shoulder"
  },
  {
   "piece": "trousers",
   "covers": [
    "legs"
   ],
   "material": "leather",
   "color": "#4a3020",
   "notes": "stitched knee patches"
  },
  {
   "piece": "belt + buckle",
   "material": "metal brass",
   "color": "#b08a3c"
  },
  {
   "piece": "steel-toe boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#3a2a1e",
   "notes": "laced with wire, quarry dust"
  },
  {
   "piece": "quarryman's apron",
   "covers": [
    "legs"
   ],
   "material": "leather",
   "color": "#4a3020",
   "notes": "short, waist to knee, split for walking"
  }
 ],
 "props": [
  {
   "piece": "slate sheets",
   "material": "stone",
   "color": "#4a5560",
   "size_cm": [
    15,
    42,
    3
   ],
   "notes": "six flat square-cut plates fanning up/back off right shoulder and upper back"
  },
  {
   "piece": "foreman's whistle on a cord",
   "material": "metal brass",
   "color": "#b08a3c",
   "size_cm": [
    2,
    6,
    2
   ]
  }
 ],
 "palette": [
  "#5a3a22",
  "#d8cdb6",
  "#b08a3c",
  "#6e8ea8",
  "#a87a5a"
 ],
 "outline": [
  "slate sheets fanning off right shoulder and back",
  "stooped giant, knuckles at knees",
  "slate-plated forearms and fists"
 ]
}
```
