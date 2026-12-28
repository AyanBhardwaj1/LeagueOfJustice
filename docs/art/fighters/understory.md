# Understory — Ngaire Cole

**174 cm · 44 · she/her · 7.6 heads · Hollowglass · home stage Forest of Glass**
Plant controller: a forest ranger who commands the glass forest's living floor.

**At a glance:** a weathered Māori ranger crouched low with one hand on the ground, glass-green vines rising and curling out of the floor ahead of her, gold-lime pollen drifting, a shaggy moss cloak over her back with pale shelf fungus stepping down her spine, a battered bush hat.

## Build
Wiry and enduring: long legs, strong knees and calves from years of steep ground, lean arms with big capable hands, narrow hips. Low body fat; veins on the forearms. She is most comfortable crouched. About 64 kg.

## Face
- **Structure:** broad face, strong wide cheekbones, a broad nose with a rounded tip, full lips, a firm jaw.
- **Skin:** warm medium brown (`#9a6a4a`), weathered, sun lines at the eyes and mouth, a pale old scar across the bridge of the nose, freckle-like sun spots.
- **Eyes:** dark brown (`#2e1c10`), crease, watchful, often narrowed against light.
- **Brows:** full, dark, with grey hairs.
- **Hair:** long thick black hair with **grey streaks** in one heavy plait, tucked into the cloak collar so it never shows in the outline.
- **Jewellery:** a carved greenstone pendant on a cord at the throat (simple drop shape; no copied sacred design).
- **Expressions:** *effort* — eyes wide, teeth set, a low hum; *pain* — a sharp breath, she drops lower; *contempt* — a long, flat stare; *triumph* — a slow warm smile, fingers trailing in the moss.

## Costume A — "Ranger" (signature)
- **Moss cloak**: a heavy wool cape-cloak grown through with living moss (`#4f6a2e` to `#7f9a3c`), to the ankles at the back, shaggy, ragged at the hem with trailing strands and small ferns growing there; it soaks up light.
- **Bracket fungi** (`#e8dfc8`, pale cream with tan rings) grow in five **flat half-moon shelves** down her spine, through the cloak: velvety on top, porous underneath, faintly glowing at the gills.
- Faded olive ranger shirt and trousers (`#5b5a3e`), patched knees, a canvas belt with a knife and seed pouches.
- **Battered bush hat** with a soft wide brim, moss on the crown.
- Old leather boots, laced high, mud to the ankle.
- A carved wooden staff with a seed-pod rattle, slung across her back under the cloak; she draws it for some moves.

## Costume B — "Dry season"
Ochre shirt, cloak of grey lichen instead of moss, fungi rust-orange.

## Costume C — "Night growth" (earned)
Cloak dark, fungi and moss glowing pale green in the dark; hat gone, hair loose with seeds in it.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#4f6a2e` | moss cloak |
| Secondary | `#5b5a3e` | ranger shirt, trousers, hat |
| Accent | `#e8dfc8` | fungus shelves |
| Signal | `#b8f04a` | lime: vine glow, spores, the soft light of the fungi, charm pollen motes |
| Skin | `#9a6a4a` | |

## Silhouette keys
1. **Vines rising and curling out of the floor ahead of her planted hand**, leaves on them.
2. **A long shaggy cloak with a ragged hem** dragging behind a low crouch; flat fungus shelves stepping down the spine.
3. **A floppy bush hat**, and a drift of pollen motes ahead of her.

## Power
The living floor answers her. **Vines** of glass-green rise out of the stage around her planted hand: they whip, snare ankles, wall off space and lift her. **Spores** puff from the fungus on her spine in soft lime clouds that slow foes. **Charm pollen** drifts in slow gold-lime motes; a foe who breathes it turns and staggers toward her for a beat. Traps are seed pods she plants that burst into vines. Everything is real plant matter: stems, leaves, spores, no magic glow but the fungi's soft light.

## Idle stance
Crouched, one hand flat on the floor, head up under the hat brim; the vines ahead of her sway and curl slowly, pollen drifting. The cloak breathes with her.

## Damage
- 66%: a fungus shelf cracks; hat brim torn.
- 33%: cloak torn into strips at one side; spores darken; hat knocked back on its cord.

## Not to be confused with
The famous plant-controlling villainess and the swamp and tree monsters: **no leaf bodysuit or leaf bikini, no green skin, no red hair, no rose motifs, no lipstick-kiss poison, no body made of plants.** Skin and hair are her own; the moss is a cloak she wears; she is a ranger in a bush hat.
```json
{
 "id": "understory",
 "height_cm": 174,
 "height": 174,
 "sex": "female",
 "age": 44,
 "build": {
  "muscle": 0.55,
  "fat": 0.15,
  "shoulders": 0.98,
  "chest": 0.92,
  "waist": 0.95,
  "hips": 0.98,
  "arms": 1.0,
  "legs": 1.05,
  "neck": 1.0,
  "hands": 1.08,
  "leg_length": 1.04,
  "mass": 0.95,
  "limbs": 1.04,
  "heads": 7.6
 },
 "skin": {
  "tone": "#9a6a4a",
  "undertone": "warm",
  "freckles": 0.2,
  "age_lines": 0.45,
  "spec": "medium",
  "marks": [
   {
    "what": "sun spots",
    "where": "cheeks, forearms"
   }
  ],
  "scars": [
   {
    "where": "bridge of nose",
    "len_cm": 2
   }
  ]
 },
 "face": {
  "shape": "square",
  "cheekbones": 0.75,
  "jaw": 0.5,
  "chin": 0.1,
  "brow_ridge": 0.35,
  "nose": {
   "width": 1.25,
   "length": 1.0,
   "bridge": 0.2,
   "tip": 1.2
  },
  "lips": {
   "full": 1.2,
   "width": 1.05
  },
  "eyes": {
   "color": "#2e1c10",
   "size": 0.95,
   "tilt_deg": 0,
   "lids": "crease",
   "squint": 0.3
  },
  "brows": {
   "color": "#18100c",
   "thickness": 0.8,
   "arch": 0.2,
   "grey": 0.2
  },
  "ears": 1.0,
  "jewellery": [
   {
    "what": "greenstone drop pendant on cord",
    "where": "throat"
   }
  ]
 },
 "hair": {
  "style": "thick grey-streaked black plait, tucked into the cloak collar",
  "length_cm": 70,
  "color": "#140e0c",
  "texture": "wavy",
  "grey": 0.3
 },
 "costume": [
  {
   "piece": "moss cloak",
   "covers": [
    "torso",
    "upper_arms"
   ],
   "material": "moss",
   "color": "#4f6a2e",
   "notes": "heavy wool grown through with moss, ankle-length at back, ragged hem with strands"
  },
  {
   "piece": "ranger shirt",
   "covers": [
    "torso",
    "upper_arms",
    "forearms"
   ],
   "material": "cloth",
   "color": "#5b5a3e",
   "notes": "faded, sleeves pushed up"
  },
  {
   "piece": "trousers",
   "covers": [
    "legs"
   ],
   "material": "cloth",
   "color": "#5b5a3e",
   "notes": "patched knees"
  },
  {
   "piece": "bush hat",
   "covers": [
    "head"
   ],
   "material": "cloth canvas",
   "color": "#6a6448",
   "notes": "soft wide brim, moss on the crown"
  },
  {
   "piece": "boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#3a2a1e",
   "notes": "laced high, mud"
  }
 ],
 "props": [
  {
   "piece": "bracket fungi x5",
   "material": "moss fungus",
   "color": "#e8dfc8",
   "size_cm": [
    36,
    8,
    18
   ],
   "notes": "flat half-moon shelves down the spine, velvety top, porous glowing underside #b8f04a"
  },
  {
   "piece": "knife + seed pouches",
   "material": "leather",
   "color": "#4a3a28",
   "size_cm": [
    10,
    20,
    5
   ]
  },
  {
   "piece": "carved staff with seed-pod rattle",
   "material": "wood",
   "color": "#6a4a2e",
   "size_cm": [
    4,
    150,
    4
   ],
   "notes": "slung across the back under the cloak in idle"
  },
  {
   "piece": "vines (summoned)",
   "material": "plant glassy",
   "color": "#3f7a3a",
   "size_cm": [
    8,
    80,
    8
   ],
   "notes": "rise from the floor, tapered, curling tips, leaves; glass-green with #b8f04a glow along the veins"
  }
 ],
 "palette": [
  "#4f6a2e",
  "#5b5a3e",
  "#e8dfc8",
  "#b8f04a",
  "#9a6a4a"
 ],
 "outline": [
  "vines rising and curling out of the floor ahead of her planted hand",
  "long shaggy cloak with ragged hem behind a low crouch, fungus shelves down the spine",
  "floppy bush hat and a drift of pollen motes"
 ],
 "fx": "vines from the floor; lime spore clouds #b8f04a; charm pollen: slow gold-lime motes; fungi glow softly"
}
```
