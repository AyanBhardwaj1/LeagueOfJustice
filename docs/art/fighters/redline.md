# Redline — Bea Castellano

**166 cm · 26 · she/her · 7.6 heads · Halogen · home stage Neon Freight Yard**
Speedster: a street racer who outran her own car, then time.

**At a glance:** a small, fierce Filipino street racer in scorched red-and-white racing leathers with an aero hump on the back, two short chrome exhaust stacks rising from it glowing red-hot, a high ponytail whipping behind her, sprinting low with two fading red afterimages behind her and a scorch streak burnt along the floor.

## Build
Small, compact and explosive: strong thighs and glutes, a strong core, narrow shoulders, slim arms with strong wrists; low centre of gravity. About 56 kg. Always in a crouch; she stands up only to taunt.

## Face
- **Structure:** round-to-heart face, full cheeks, a short wide nose with a low bridge, full lips, a small strong chin.
- **Skin:** warm medium-tan, golden undertone (`#c08a62`); a **burn scar** on the left side of the neck and jaw (shiny, pinker), a small chickenpox scar on the forehead; flushed when hot — her skin reddens and sweats as the heat climbs.
- **Eyes:** dark brown (`#2a180c`), almond, slightly hooded, crease low; a quick, daring look. Heavy black eyeliner, smudged.
- **Brows:** dark, thick, a little straight and angry.
- **Hair:** dark, curly (`#100c0a`) with a **red streak** dyed through the front, very long, pulled into a **high tight ponytail** that whips behind her (lag 7); baby hairs stuck to the temples with sweat.
- **Jewellery:** three silver hoops in the left ear, a St Christopher medal on a chain.
- **Always:** a smudge of grease on her cheek and a gap-toothed grin.
- **Expressions:** *effort* — bared teeth, eyes wide; *pain* — swears, shakes her head; *contempt* — blows a bubble with gum, pops it; *triumph* — revs (the stacks bark), throws a peace sign.

## Costume A — "Start Line" (signature)
- **One-piece motorcycle leathers**, scorched, in racing red (`#c41a24`) and white, perforated panels, black racing number "26" on the hip, scuffed through to grey on the left side from an old slide.
- **Aero hump** on the back (a curved hard shell behind the neck), from which rise **twin short chrome exhaust stacks** (`#d0d4d8`, 30 cm), near vertical, mouths cut on the angle, blued and gold-tinted with heat near the ends.
- **Knee sliders**: thick puck-shaped pads on the outside of the knees, ground flat on one side.
- Fingerless driving gloves with carbon knuckles; low black racing boots with toe sliders.
- A **temperature gauge** strapped on her left forearm; the needle creeps into the red as she heats up.
- Helmet? **Never on** — it hangs from the belt by its strap (visor up, white with red stripes).

## Costume B — "Midnight"
Black-and violet leathers, black chrome stacks, no number.

## Costume C — "Overheated" (story)
Leathers scorched and blistered, the stacks glowing orange, the red streak in her hair burned short.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#c41a24` | racing red leathers |
| Secondary | `#f2f2f0` | white panels, helmet |
| Accent | `#d0d4d8` | chrome stacks, gauge |
| Accent 2 | `#141416` | gloves, boots, number |
| Signal | `#ff2a3a` | redline red: heat in the stacks, the heat haze, her speed trail |
| Skin | `#c08a62` | |

## Silhouette keys
1. **Two fading afterimages of her a stride behind**, and a red-hot scorch streak along the floor.
2. **Twin exhaust stacks rising from an aero hump** behind the neck.
3. **A low racing sprint**, the high ponytail whipping back; knee sliders.

## Power
Speed and heat. At speed she leaves **red afterimages** (two or three, fading over 6 frames), a heat shimmer and a **red-hot streak scorched along the floor** that cools from white to red to black. **Time-slip:** on her special the world goes grey and slow for a beat while she stays in colour. Her stacks glow from blued steel to red to white as she runs hotter; the temperature gauge on her forearm creeps into the red, and at the top she has to vent (a blast of heat from the stacks). Her dash is a heat streak, **never lightning**.

## Idle stance
Crouched low like on the start line, weight on the front foot, one hand nearly touching the floor; the stacks tick as they cool, and a faint afterimage lags each small movement.

## Damage
- 66%: leathers scuffed through at the shoulder; one knee slider torn off.
- 33%: a stack dented and spitting; the ponytail loose; blood at the lip; the old scuffs torn open.

## Not to be confused with
The famous speedsters: **no lightning bolt anywhere on her, no lightning in her dash, no cowl or winged ears, nothing yellow, no all-red bodysuit, no silver hair with a blue suit.** Her red is a racing livery split with white, and it is leathers with an aero hump, exhaust stacks and knee sliders; her trail is heat, not electricity.
```json
{
 "id": "redline",
 "height_cm": 166,
 "height": 166,
 "sex": "female",
 "age": 26,
 "build": {
  "muscle": 0.6,
  "fat": 0.2,
  "shoulders": 0.94,
  "chest": 0.92,
  "waist": 0.88,
  "hips": 1.0,
  "arms": 0.92,
  "legs": 1.1,
  "neck": 0.95,
  "hands": 0.95,
  "leg_length": 0.98,
  "mass": 0.9,
  "limbs": 0.99,
  "heads": 7.6
 },
 "skin": {
  "tone": "#c08a62",
  "undertone": "golden",
  "freckles": 0,
  "age_lines": 0.05,
  "spec": "medium",
  "sweat": "rises with heat",
  "flush": "rises with heat",
  "scars": [
   {
    "where": "left side of neck and jaw, burn",
    "len_cm": 8,
    "color": "#c87a6a"
   },
   {
    "where": "forehead, small chickenpox mark"
   }
  ],
  "marks": [
   {
    "what": "grease smudge",
    "where": "right cheek"
   }
  ]
 },
 "face": {
  "shape": "round-heart",
  "cheekbones": 0.45,
  "jaw": 0.1,
  "chin": 0.3,
  "brow_ridge": 0.15,
  "nose": {
   "width": 1.15,
   "length": 0.85,
   "bridge": 0.1,
   "tip": 1.1
  },
  "lips": {
   "full": 1.25,
   "width": 1.05
  },
  "eyes": {
   "color": "#2a180c",
   "size": 1.0,
   "tilt_deg": 3,
   "lids": "hooded",
   "liner": "heavy black, smudged"
  },
  "brows": {
   "color": "#100c0a",
   "thickness": 0.8,
   "arch": 0.05
  },
  "ears": 0.95,
  "jewellery": [
   {
    "what": "three silver hoops",
    "where": "left ear"
   },
   {
    "what": "St Christopher medal",
    "where": "neck"
   }
  ],
  "teeth": "gap between the front teeth"
 },
 "hair": {
  "style": "long dark curly hair in a high ponytail, a red streak at the front, sweaty baby hairs",
  "length_cm": 65,
  "color": "#100c0a",
  "streak": "#c41a24",
  "texture": "curly 3A",
  "grey": 0,
  "ponytail": {
   "physics": "whips behind (lag 7)"
  }
 },
 "costume": [
  {
   "piece": "race leathers",
   "covers": [
    "torso",
    "upper_arms",
    "forearms",
    "legs"
   ],
   "material": "leather",
   "color": "#c41a24",
   "notes": "one-piece, scorched, white panels #f2f2f0, perforations, black number 26 on hip, scuffed grey on left side; white panels down the sides of the torso, the outer arms and outer legs (a racing livery split, never an all-red suit)",
   "trim": "#f2f2f0"
  },
  {
   "piece": "aero hump",
   "covers": [
    "torso"
   ],
   "material": "rubber hard shell",
   "color": "#141416",
   "notes": "behind the neck, carries the stacks"
  },
  {
   "piece": "knee sliders",
   "covers": [
    "legs"
   ],
   "material": "rubber",
   "color": "#141416",
   "notes": "pucks on outer knees, ground flat"
  },
  {
   "piece": "fingerless driving gloves",
   "covers": [
    "hands"
   ],
   "material": "leather",
   "color": "#141416",
   "notes": "carbon knuckles"
  },
  {
   "piece": "racing boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#141416",
   "notes": "toe sliders"
  }
 ],
 "props": [
  {
   "piece": "exhaust stacks x2",
   "material": "metal steel",
   "color": "#d0d4d8",
   "size_cm": [
    6,
    30,
    6
   ],
   "notes": "chrome, near vertical, angle-cut mouths, heat-blued ends; glow blue-steel -> red #ff2a3a -> white with heat"
  },
  {
   "piece": "helmet on belt",
   "material": "ceramic",
   "color": "#f2f2f0",
   "size_cm": [
    26,
    28,
    30
   ],
   "notes": "hangs from the belt by its strap, visor up, red stripes, never worn"
  },
  {
   "piece": "heat haze blobs",
   "material": "fx",
   "color": "#ff2a3a",
   "notes": "small shimmering blobs over the stacks"
  },
  {
   "piece": "temperature gauge",
   "material": "metal steel + glass",
   "color": "#d0d4d8",
   "size_cm": [
    7,
    7,
    3
   ],
   "notes": "strapped on the left forearm, needle creeps into the red with heat"
  }
 ],
 "palette": [
  "#c41a24",
  "#f2f2f0",
  "#d0d4d8",
  "#ff2a3a",
  "#c08a62",
  "#141416"
 ],
 "outline": [
  "two fading afterimages a stride behind, a red-hot scorch streak along the floor",
  "twin exhaust stacks rising from an aero hump behind the neck",
  "low racing sprint, high ponytail whipping back, knee sliders"
 ],
 "fx": "afterimages: 2-3 copies tinted #ff2a3a, fading over 6 frames; heat shimmer; floor scorch streak white -> #ff2a3a -> black over 40 frames; time-slip: world desaturates, she stays in colour; never lightning"
}
```
