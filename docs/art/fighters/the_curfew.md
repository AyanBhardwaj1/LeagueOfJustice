# The Curfew — Ilse Brandt

**176 cm · 47 · she/her · 7.8 heads · Rimeholt · home stage Glacier Station**
Engineer who designed her city's storm lockdown, and now runs it.

**At a glance:** a tall, severe German engineer in a long storm-grey coat buttoned to the jaw, round steel spectacles, steel shutter drums on both forearms — one unrolled into a slatted gate.

## Build
Lean, angular, upright; long limbs and a long back, narrow natural shoulders squared by the coat. Wiry forearms (she has cranked shutters by hand). No softness in the posture. About 66 kg.

## Face
- **Structure:** long narrow face, high forehead, sharp high cheekbones, hollow cheeks, a thin straight nose with a small bump, a small firm chin.
- **Skin:** pale with cool undertone (`#e2c4b0`), faded freckles across the nose, **two deep vertical frown lines** between the brows, fine crow's feet, slightly chapped lips from cold. A small white scar on the chin.
- **Eyes:** pale grey-blue (`#8a9ba8`), hooded lids, steady; magnified slightly behind **round steel-rimmed spectacles** on a cord.
- **Brows:** thin, straight, grey.
- **Hair:** iron-grey, pulled hard back into a **tight low bun**; a few short hairs escape at the nape.
- **Tattoo:** Rimeholt's section map in small blue lines on the inside of her left wrist.
- **Mouth:** thin, straight; she almost never opens it wide.
- **Expressions:** *effort* — jaw clamps, nostrils narrow; *pain* — a sharp breath through the teeth, glasses knocked askew; *contempt* — looks over the spectacles; *triumph* — one corner of the mouth, a short nod, she checks her watch.

## Costume A — "Lockdown" (signature)
- Long storm-grey wool coat (`#5d6266`) to mid-calf, double-breasted, **stand collar to the jaw**, belted, rubberised shoulders, a straight back vent, many pockets with pencils and chalk.
- **Shutter drums** on both forearms: brushed-steel housings (`#9aa1a6`) the length of the forearm, riveted, with a crank boss. Polished steel slats (each 6 cm) unroll from them into a gate up to 1 m tall; the bottom bar carries yellow-black hazard paint (`#e0b020`) and a small amber lamp.
- Black leather gloves, charcoal turtleneck, dark trousers, black lace-up boots.
- A ring of keys on a lanyard at the belt.

## Costume B — "Day shift"
Navy coat, white enamelled shutters with red bottom bars (city services livery), no spectacles (contacts).

## Costume C — "The Long Night" (story)
Coat white with frost and snow on the shoulders, storm siren horns bolted on the drums, a scarf over the collar.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#5d6266` | coat |
| Secondary | `#2b2e31` | turtleneck, gloves, boots |
| Accent | `#9aa1a6` | steel drums and slats |
| Accent 2 | `#e0b020` | hazard stripes, lamp |
| Signal | `#ffd21a` | sodium-amber warning light (her power): lamps, the light behind closing gates |
| Skin | `#e2c4b0` | |

## Silhouette keys
1. **A slatted steel shutter hanging straight down from a raised forearm** — a rectangle of horizontal slats with guide rails.
2. **Long straight coat with a stand collar**, no flare: a column.
3. **Drums on both forearms**, and a tight bun.

## Power
Mechanical and exact. Shutters unroll with a ratchet sound and lock; amber lamps blink before they drop. Floor sections close as roller gates rising from the stage, washed in sodium-amber warning light from the lamps on the bottom bars. Nothing is magic-looking: every gate has slats, rails, a lock.

## Idle stance
Upright, feet a little apart, very still. The front arm half-raised with the drum ready; the other hangs. Every few seconds she glances at the watch inside her wrist. Minimal breathing motion.

## Damage
- 66%: coat torn at the hem and one shoulder seam; a slat bent.
- 33%: **left lens cracked**, spectacles crooked; hair escaping the bun; a dent across the front drum.

## Not to be confused with
Magnetism masters in capes and helmets, and riot-shield police. No helmet, no cape, no badge; the shutters are city infrastructure, not armour.

```json
{
 "id": "the_curfew",
 "height_cm": 176,
 "height": 176,
 "sex": "female",
 "age": 47,
 "build": {
  "muscle": 0.45,
  "fat": 0.2,
  "shoulders": 1.0,
  "chest": 0.92,
  "waist": 0.95,
  "hips": 0.98,
  "arms": 0.95,
  "legs": 0.95,
  "neck": 0.95,
  "hands": 1.0,
  "leg_length": 1.03,
  "mass": 0.95,
  "limbs": 1.03,
  "heads": 7.8
 },
 "skin": {
  "tone": "#e2c4b0",
  "undertone": "cool",
  "freckles": 0.25,
  "age_lines": 0.45,
  "spec": "low",
  "marks": [
   {
    "what": "two vertical frown lines",
    "where": "between brows"
   },
   {
    "what": "tattoo: Rimeholt section map in small blue lines",
    "where": "inside of left wrist",
    "color": "#3a5a8a"
   }
  ],
  "scars": [
   {
    "where": "chin",
    "len_cm": 1.5
   }
  ]
 },
 "face": {
  "shape": "long",
  "cheekbones": 0.8,
  "jaw": 0.3,
  "chin": 0.3,
  "brow_ridge": 0.3,
  "nose": {
   "width": 0.85,
   "length": 1.1,
   "bridge": 0.7,
   "tip": 0.9,
   "bump": 0.3
  },
  "lips": {
   "full": 0.7,
   "width": 0.95
  },
  "eyes": {
   "color": "#8a9ba8",
   "size": 0.95,
   "tilt_deg": 0,
   "lids": "hooded"
  },
  "brows": {
   "color": "#a8987a",
   "thickness": 0.35,
   "arch": 0.15
  },
  "ears": 0.95,
  "glasses": {
   "style": "round steel rims on a cord",
   "lens_cm": 4.2,
   "color": "#9aa1a6"
  }
 },
 "hair": {
  "style": "iron-grey hair pulled hard back into a tight low bun",
  "length_cm": 45,
  "color": "#8a8a88",
  "texture": "straight",
  "grey": 0.8
 },
 "costume": [
  {
   "piece": "long coat",
   "covers": [
    "torso",
    "upper_arms",
    "forearms",
    "legs"
   ],
   "material": "cloth wool",
   "color": "#5d6266",
   "notes": "to mid-calf, stand collar to jaw, belted, rubberised shoulders, back vent"
  },
  {
   "piece": "turtleneck",
   "covers": [
    "neck"
   ],
   "material": "knit",
   "color": "#2b2e31"
  },
  {
   "piece": "gloves",
   "covers": [
    "hands"
   ],
   "material": "leather",
   "color": "#1c1d1f"
  },
  {
   "piece": "boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#1c1d1f"
  }
 ],
 "props": [
  {
   "piece": "shutter drums x2",
   "material": "metal steel",
   "color": "#9aa1a6",
   "size_cm": [
    16,
    16,
    30
   ],
   "notes": "one per forearm, brushed, riveted, crank boss"
  },
  {
   "piece": "shutter gate",
   "material": "metal steel",
   "color": "#b5bcc1",
   "size_cm": [
    32,
    96,
    2
   ],
   "notes": "6 cm slats, guide rails, hazard bottom bar #e0b020 with amber lamp"
  },
  {
   "piece": "key ring on lanyard",
   "material": "metal steel",
   "color": "#8a8f93",
   "size_cm": [
    8,
    14,
    2
   ]
  }
 ],
 "palette": [
  "#5d6266",
  "#2b2e31",
  "#9aa1a6",
  "#ffd21a",
  "#e2c4b0",
  "#e0b020"
 ],
 "outline": [
  "slatted shutter gate hanging from raised forearm",
  "long straight coat with stand collar",
  "drums on both forearms, tight bun"
 ]
}
```
