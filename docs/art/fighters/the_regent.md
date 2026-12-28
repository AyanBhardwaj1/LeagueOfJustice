# The Regent

**230 cm · ageless (a judge made regent 340 years ago) · he/him · 8.6 heads · no city · home stage Regent's Court**
The ruler who broke the first oath, back to take the crown again. Final boss.

**At a glance:** an impossibly tall, gaunt figure in a squared black mantle and a floor-length robe with a long train and wide bell sleeves, long straight silver hair, a pale ageless face scattered with star-like freckles — and nine small iron moons turning slowly around his head on three tilted orbits.

## Build
Tall and attenuated, 230 cm: very long limbs, long neck, narrow chest, narrow hips; the mantle squares his shoulders far past the body. Very long, thin hands with long fingers and prominent knuckles. Under the robe he is almost frail — and never moves like it. About 90 kg. He walks slowly; he rarely needs to.

## Face
- **Structure:** long and **androgynous**, high sharp cheekbones, hollow cheeks, a long straight nose, a narrow mouth with thin pale lips, a long pointed chin, a high smooth forehead; no lines at all — ageless rather than young.
- **Skin:** very pale, cool undertone (`#ece0da`), almost translucent at the temples (a faint blue vein), with **star-freckles**: a scatter of tiny dark freckles in patterns like constellations across the nose, cheekbones, temples and the backs of the hands.
- **Eyes:** pale grey irises (`#b8bcc4`), deep-set, heavy-lidded; **the whites are veined with gold ink** (`#d8b860`) — the Writ, written into him first. He blinks very rarely.
- **Brows:** fine, silver, long and straight.
- **Hair:** **long straight silver hair** (`#d8d8dc`) to mid-back, centre parted, very fine, moving in a draft no one else feels.
- **Expressions:** *effort* — none visible; the moons speed up; *pain* — a flicker of surprise, as if no one has done that in three centuries; *contempt* — he reads a line from the Writ, softly; *triumph* — he closes his eyes and one more moon lights.

## Costume A — "The Writ" (signature)
- **Squared mantle**: a heavy black-violet velvet mantle (`#1a1424`) with a hard, straight, square-cut top line across the shoulders, much wider than the body, falling to the floor.
- **Robe**: floor-length deep blue-black silk under it, mapped like the night sky: constellations in fine silver thread that slowly move (in the final fight they fill with the real night), with a **long train** (150 cm) that drags behind him; **wide bell sleeves** that hang well below the hands.
- Lining in deep gold silk (`#8a6a2a`) that shows at the sleeves and the train's edge.
- A high plain collar; no jewellery except a black iron ring on the left forefinger.
- **The crown**: **nine small iron moons** (each 6–9 cm, dark pitted iron like meteorites), turning around his head on **three tilted orbits** of three. Each **brightens** (pale gold, from inside) as its city's strand is given, and darkens as it is taken back.

## Costume B — "The Judge" (his old self)
Black judge's robe with white bands at the throat, silver hair tied back, the moons dull and grey.

## Costume C — "Unwritten" (story unlock)
A plainer dark robe without constellations, the gold ink gone from his eyes; the nine moons still orbit but hang dark and slow. Keeps every outline key.

**Not a playable costume — the fair version after the story (cutscenes and ending only):** the same man in that plain robe, the Crown gone, the moons replaced by nine small knots on a cord round his wrist.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#1a1424` | black-violet mantle, robe |
| Secondary | `#8a6a2a` | gold silk lining |
| Accent | `#3a3638` | iron moons |
| Signal | `#ffe7a6` | pale Writ gold: lit moons, the ink in his eyes, rule changes |
| Skin | `#ece0da` | |

## Silhouette keys
1. **Nine small moons on three tilted orbits around the head.**
2. **Squared mantle** — a hard horizontal shoulder line much wider than the body — and the **tallest figure in the game**.
3. **Floor-length robe with bell sleeves and a long train**; long silver hair.

## Power
He changes one rule of the match each round: when he does, the constellations on his robe rearrange, a moon flares, and the new rule appears as gold ink written across the stage floor. His attacks are few, slow and enormous: the sleeves sweep, the train cracks like a whip, moons leave their orbits and return.

## Idle stance
Perfectly upright and still, hands hidden in the bell sleeves at the waist; the head slightly inclined, looking down. Only the moons move — slow, steady, on their three orbits — and his hair stirs.

## Damage
- 66%: the mantle's square line cracked and sagging at one shoulder; a sleeve torn.
- 33%: the train ripped short; a moon cracked and wobbling in its orbit; a single line of gold ink running from one eye like a tear.

## Not to be confused with
Sorcerer supremes, gods of mischief with horns, dark lords in crowns and armour, and hooded emperors with lightning. **No horns, no helmet, no armour, no lightning, no hood, no glowing eyes** — the crown is nine iron moons, the power is the written rule.

```json
{
 "id": "the_regent",
 "height_cm": 230,
 "height": 230,
 "sex": "male",
 "age": null,
 "apparent_age": "ageless",
 "pronouns": "he",
 "build": {
  "muscle": 0.2,
  "fat": 0.05,
  "shoulders": 0.95,
  "chest": 0.82,
  "waist": 0.8,
  "hips": 0.85,
  "arms": 0.78,
  "legs": 0.82,
  "neck": 0.85,
  "hands": 1.2,
  "leg_length": 1.08,
  "mass": 1.05,
  "limbs": 1.1,
  "heads": 8.6,
  "finger_length": 1.25
 },
 "skin": {
  "tone": "#ece0da",
  "undertone": "cool",
  "freckles": 0.5,
  "age_lines": 0,
  "spec": "low",
  "translucency": 0.35,
  "marks": [
   {
    "what": "star-freckles in constellation patterns",
    "where": "nose, cheekbones, temples, backs of hands",
    "color": "#5a4a48"
   },
   {
    "what": "faint blue vein",
    "where": "temples"
   }
  ]
 },
 "face": {
  "shape": "long androgynous",
  "cheekbones": 0.9,
  "jaw": 0.1,
  "chin": 0.55,
  "brow_ridge": 0.3,
  "cheeks": "hollow",
  "nose": {
   "width": 0.85,
   "length": 1.2,
   "bridge": 0.7,
   "tip": 0.85
  },
  "lips": {
   "full": 0.6,
   "width": 0.9
  },
  "eyes": {
   "color": "#b8bcc4",
   "size": 0.95,
   "tilt_deg": 0,
   "lids": "heavy",
   "depth": 0.7,
   "sclera": "white veined with gold ink #d8b860",
   "blink_rate": 0.2
  },
  "brows": {
   "color": "#d0d0d4",
   "thickness": 0.3,
   "arch": 0.05
  },
  "ears": 0.95
 },
 "hair": {
  "style": "long straight fine silver hair to mid-back, centre parted, stirring in a private draft",
  "length_cm": 75,
  "color": "#d8d8dc",
  "texture": "straight fine",
  "grey": 1.0
 },
 "costume": [
  {
   "piece": "squared mantle",
   "covers": [
    "torso",
    "upper_arms"
   ],
   "material": "velvet",
   "color": "#1a1424",
   "notes": "hard straight square-cut shoulder line much wider than the body, floor length"
  },
  {
   "piece": "robe",
   "covers": [
    "torso",
    "legs",
    "feet"
   ],
   "material": "cloth silk",
   "color": "#10142a",
   "notes": "floor length, 150 cm train (lag 8); deep blue-black silk mapped with constellations in fine silver thread that slowly move; in the final fight they fill with the real night sky"
  },
  {
   "piece": "bell sleeves",
   "covers": [
    "upper_arms",
    "forearms",
    "hands"
   ],
   "material": "cloth silk",
   "color": "#121016",
   "notes": "hang well below the hands, gold silk lining #8a6a2a"
  },
  {
   "piece": "high collar",
   "covers": [
    "neck"
   ],
   "material": "cloth silk",
   "color": "#1a1424"
  }
 ],
 "props": [
  {
   "piece": "nine iron moons",
   "material": "metal rust",
   "color": "#3a3638",
   "size_cm": [
    8,
    8,
    8
   ],
   "notes": "6-9 cm pitted meteoric iron, 3 tilted orbits of 3 around the head; each brightens #ffe7a6 as its city's strand is given and darkens as it is taken back"
  },
  {
   "piece": "iron ring",
   "material": "metal steel",
   "color": "#2a2628",
   "notes": "left forefinger"
  }
 ],
 "palette": [
  "#1a1424",
  "#8a6a2a",
  "#3a3638",
  "#ffe7a6",
  "#ece0da"
 ],
 "outline": [
  "nine small moons on three tilted orbits round the head",
  "squared mantle wider than the body, tallest figure",
  "floor-length robe with bell sleeves and long train, long silver hair"
 ]
}
```
