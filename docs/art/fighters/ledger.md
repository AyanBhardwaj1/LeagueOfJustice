# Ledger — Cassius Roe

**190 cm · 55 · he/him · 8.3 heads · Vellum · home stage Paper City**
Broker of impossible debts, and always collects.

**At a glance:** a tall, thin English broker in a burgundy three-piece and tailcoat, silver hair swept back, leaning on a cane topped with a steel pen nib, offering you his hand — ink running off his fingers into a pool at his feet.

## Build
Tall, thin and long-legged, narrow sloping shoulders, long arms and long bony hands, a slight soft paunch under the waistcoat. A courtly, forward-leaning carriage. About 76 kg.

## Face
- **Structure:** long narrow face, high forehead with a **widow's peak**, hollow temples, a long thin nose with a pointed tip, a thin wide mouth, a narrow pointed chin; long earlobes.
- **Skin:** pale, ruddy undertone (`#ead0bf`), rosacea flush across the nose and cheeks, deep lines from nose to mouth, fine wrinkles round the eyes.
- **Ink:** a 300-year family debt **written on his skin** in tiny copperplate script — dense lines of brown-black writing (`#2a1a20`) that crawl slowly over his hands, wrists and neck and up behind the ears. Up close the letters move.
- **Eyes:** pale hazel (`#9a8a5a`), hooded, kindly-looking — that is the trick. Pince-nez on a ribbon at his lapel.
- **Brows:** grey, long, tufted at the inner end.
- **Hair:** thick dark grey, **silver at the temples**, **swept straight back** to the collar; a neat short silver beard.
- **Expressions:** *effort* — a polite tightening of the smile; *pain* — genuine surprise, as if wronged; *contempt* — opens his hand and shows you the bill; *triumph* — a small bow, the ink on his hands writes your name.

## Costume A — "The Terms" (signature)
- **Burgundy three-piece** (`#5e1a24`) in fine wool: waistcoat over the paunch with a gold watch chain, **tailcoat** cut away at the front with **two long tails** to the backs of the knees, a high white collar and a dark silk cravat.
- Charcoal striped trousers, black patent shoes.
- A slim leather document case on a strap at the left hip.
- **Cane** of ebony with a **steel pen-nib head** (12 cm, slit and breather hole), the tip shod in steel.
- The ink: on his skin; it drips from his fingers and pools at his feet as he fights.

## Costume B — "Foreclosure"
Black three-piece with a grey tailcoat, cane nib in gold.

## Costume C — "Paid in full" (story)
Ivory suit; his skin almost clear, only a single line of writing left round one wrist.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#5e1a24` | burgundy suit |
| Secondary | `#2b2a2e` | trousers, cravat |
| Accent | `#c9a24a` | watch chain, cane collar |
| Accent 2 | `#b8bec2` | steel nib |
| Signal | `#5a1240` | ink: plum-black with an oxblood sheen; gold flecks when a debt comes due |
| Skin | `#ead0bf` | |

## Silhouette keys
1. **Tall thin figure leaning on a nib-topped cane** planted beside his back foot.
2. **Tailcoat tails** to the backs of the knees.
3. **The offered hand dripping long threads of ink**, a pool of ink at his feet.

## Power
Debt made visible. He lends the opponent meter (a thread of ink runs from his hand to them and writes a figure on their skin) and collects with interest: the ink tightens, crawls back, and the writing on his own skin grows. Pools of ink on the floor slow footing.

## Idle stance
Leaning slightly forward on the cane in the back hand, weight on the back leg; the front hand out, palm up, fingers curled as if offering a handshake or a pen. Ink drips steadily from the fingertips. His head tilts, attentive.

## Damage
- 66%: cravat loose; a tail torn; the ink runs faster, unsteady.
- 33%: the waistcoat button gone, chain hanging; the writing on his neck smudges; blood on the high collar.

## Not to be confused with
The short top-hatted bird-villain with an umbrella, the dapper monopoly banker, and ink-blob shapeshifters. **No top hat, no umbrella, no monocle, no monster form**: a tall man in a tailcoat with a pen.

```json
{
 "id": "ledger",
 "height_cm": 190,
 "height": 190,
 "sex": "male",
 "age": 55,
 "build": {
  "muscle": 0.25,
  "fat": 0.3,
  "shoulders": 0.9,
  "chest": 0.92,
  "waist": 1.08,
  "hips": 0.95,
  "arms": 0.85,
  "legs": 0.92,
  "neck": 0.9,
  "hands": 1.08,
  "leg_length": 1.06,
  "mass": 0.85,
  "limbs": 1.06,
  "heads": 8.3,
  "finger_length": 1.15,
  "posture": "forward lean 7 deg"
 },
 "skin": {
  "tone": "#ead0bf",
  "undertone": "warm",
  "freckles": 0.1,
  "age_lines": 0.65,
  "spec": "low",
  "redness": 0.6,
  "marks": [
   {
    "what": "rosacea flush",
    "where": "nose and cheeks"
   },
   {
    "what": "crawling copperplate script",
    "where": "hands, wrists, neck, behind ears",
    "color": "#2a1a20",
    "animated": true
   }
  ]
 },
 "face": {
  "shape": "long",
  "cheekbones": 0.5,
  "jaw": -0.1,
  "chin": 0.45,
  "brow_ridge": 0.3,
  "nose": {
   "width": 0.85,
   "length": 1.2,
   "bridge": 0.6,
   "tip": 0.8,
   "pointed": 0.5
  },
  "lips": {
   "full": 0.6,
   "width": 1.1
  },
  "eyes": {
   "color": "#9a8a5a",
   "size": 0.95,
   "tilt_deg": -2,
   "lids": "hooded"
  },
  "brows": {
   "color": "#b8b4ae",
   "thickness": 0.6,
   "arch": 0.3,
   "tufted": "inner end"
  },
  "ears": 1.1,
  "widows_peak": 0.6
 },
 "hair": {
  "style": "thick dark grey hair, silver at the temples, swept straight back to the collar",
  "length_cm": 14,
  "color": "#5a5654",
  "texture": "wavy",
  "grey": 0.6,
  "facial": {
   "style": "neat short beard, silver",
   "length_cm": 1.5,
   "color": "#bcb8b2"
  }
 },
 "costume": [
  {
   "piece": "waistcoat",
   "covers": [
    "torso"
   ],
   "material": "cloth wool",
   "color": "#5e1a24",
   "notes": "over a slight paunch, gold watch chain #c9a24a"
  },
  {
   "piece": "tailcoat",
   "covers": [
    "torso",
    "upper_arms",
    "forearms"
   ],
   "material": "cloth wool",
   "color": "#5e1a24",
   "notes": "cut away at front, two tails to back of knees"
  },
  {
   "piece": "collar + cravat",
   "covers": [
    "neck"
   ],
   "material": "cloth silk",
   "color": "#2b2a2e",
   "notes": "high white collar"
  },
  {
   "piece": "striped trousers",
   "covers": [
    "legs"
   ],
   "material": "cloth wool",
   "color": "#2b2a2e"
  },
  {
   "piece": "patent shoes",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#0f0e10"
  }
 ],
 "props": [
  {
   "piece": "cane",
   "material": "wood ebony + metal steel",
   "color": "#1a1416",
   "size_cm": [
    2.6,
    96,
    2.6
   ],
   "notes": "steel pen-nib head 12 cm #b8bec2, back hand, planted beside back foot"
  },
  {
   "piece": "ink drips + pool",
   "material": "fx liquid",
   "color": "#5a1240",
   "notes": "threads off the front fingers, pool at feet ~120 cm wide"
  },
  {
   "piece": "pince-nez on ribbon",
   "material": "metal + glass",
   "color": "#c9a24a",
   "size_cm": [
    6,
    2.5,
    1
   ]
  },
  {
   "piece": "slim leather document case",
   "material": "leather",
   "color": "#3a1a1e",
   "size_cm": [
    36,
    26,
    3
   ],
   "notes": "on a strap at the left hip"
  }
 ],
 "palette": [
  "#5e1a24",
  "#2b2a2e",
  "#c9a24a",
  "#5a1240",
  "#ead0bf",
  "#b8bec2"
 ],
 "outline": [
  "tall thin figure leaning on a nib-topped cane",
  "tailcoat tails to the backs of the knees",
  "offered hand dripping ink threads, ink pool at feet"
 ]
}
```
