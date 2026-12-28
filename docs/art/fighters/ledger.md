# Ledger — Cassius Roe

**190 cm · 55 · he/him · 8.3 heads · Vellum · home stage Paper City**
Super-soldier with a thrown shield: a broker whose family debt made every eldest Roe the Crown's soldier.

**At a glance:** a tall, broad English broker of 55 with silver temples and a neat beard, jacket off and sleeves rolled, a burgundy waistcoat with a watch chain, winding up to throw the Roe door, a rounded-square steel vault-door shield with a brass dial, ink crawling off his offered hand into a pool at his feet.

## Build
Tall, broad and hard under the tailoring: **peak human condition**, a soldier's shoulders and back, thick forearms, long legs, a straight upright carriage he cannot hide. No paunch. About 96 kg. The contract keeps him at his best; he has not aged past his prime in the body, only in the face.

## Face
- **Structure:** long narrow face, high forehead with a **widow's peak**, hollow temples, a long thin nose with a pointed tip, a thin wide mouth, a narrow pointed chin; long earlobes.
- **Skin:** pale, ruddy undertone (`#ead0bf`), rosacea flush across the nose and cheeks, deep lines from nose to mouth, fine wrinkles round the eyes.
- **Ink:** a 300-year family debt **written on his skin** in tiny copperplate script — dense lines of brown-black writing (`#2a1a20`) that crawl slowly over his hands, wrists and neck and up behind the ears. Up close the letters move.
- **Eyes:** pale hazel (`#9a8a5a`), hooded, kindly-looking — that is the trick. Pince-nez on a ribbon at his lapel.
- **Brows:** grey, long, tufted at the inner end.
- **Hair:** thick dark grey, **silver at the temples**, **swept straight back** to the collar; a neat short silver beard.
- **Expressions:** *effort* — a polite tightening of the smile; *pain* — genuine surprise, as if wronged; *contempt* — opens his hand and shows you the bill; *triumph* — a small bow, the ink on his hands writes your name.

## Costume A — "The Terms" (signature)
- **Burgundy three-piece** (`#5e1a24`) in fine wool. In a fight the **jacket comes off**: waistcoat with a gold watch chain over a white shirt with the **sleeves rolled above the elbow**, a high white collar and a dark silk cravat.
- Charcoal striped trousers with a knife crease, black patent shoes.
- **The Roe door**: his slim leather document case unfolds into a **rounded-square steel shield** like a vault door, 58 × 62 cm, riveted edge, **two hinge knuckles** on one side, and one brass **combination dial with a spoked wheel** as its boss (`#c9a24a`). It is thrown spinning and comes back.
- **Cane** of ebony with a **steel pen-nib head** (12 cm): carried in intros and outros, not in the fight.
- The ink: on his skin; it crawls over his hands, forearms and neck and pools at his feet as he fights.
- **Never a round shield, never concentric rings, never a star, no flag colours, no helmet, no scale-mail.**

## Costume B — "Foreclosure"
Black three-piece with a grey waistcoat, the door in blackened steel with a gold dial.

## Costume C — "Paid in full" (story)
Ivory waistcoat and shirt; his skin almost clear, only a single line of writing round one wrist; the door's dial spun open.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#5e1a24` | burgundy suit |
| Secondary | `#2b2a2e` | trousers, cravat |
| Accent | `#c9a24a` | watch chain, door dial |
| Accent 2 | `#b8bec2` | steel door, nib |
| Signal | `#5a1240` | ink: plum-black with an oxblood sheen; gold flecks when a debt comes due |
| Skin | `#ead0bf` | |

## Silhouette keys
1. **A rounded-square vault-door shield held face-out, wound back for the throw**: hinge knuckles, one spoked dial.
2. **Broad upright soldier's body in a waistcoat with rolled sleeves**, silver temples and a neat beard.
3. **Ink threads off the offered fingers and a pool at his feet.**

## Power
A super-soldier bound by contract: peak strength, speed and endurance, perfect timing. He throws the Roe door spinning; it ricochets off walls and the floor and comes back to his hand; he blocks with it and bashes with its edge. The ink is the contract: it crawls faster under strain, writes the terms of a hit on a foe's skin for a few seconds (a debt), and gold flecks run through it when a debt comes due (a counter).

## Idle stance
Upright and square, feet wide, the door held low behind him in the back hand, face out; the front hand open toward you, ink running off the fingers. He breathes evenly, a soldier at ease.

## Damage
- 66%: cravat loose; a shirt sleeve torn at the roll; the ink runs faster, unsteady.
- 33%: the waistcoat button gone, chain hanging; a dent across the door; the writing on his neck smudges; blood on the high collar.

## Not to be confused with
The famous shield-throwing super-soldier: **never a round shield, never concentric rings, never a star or stripes, no flag colours, no winged or lettered helmet, no blue scale-mail, no chest star.** His shield is a rounded-square vault door with a dial; he wears a burgundy waistcoat. Also not a Victorian vampire count: no cape, no fangs.
```json
{
 "id": "ledger",
 "height_cm": 190,
 "height": 190,
 "sex": "male",
 "age": 55,
 "build": {
  "muscle": 0.8,
  "fat": 0.12,
  "shoulders": 1.18,
  "chest": 1.1,
  "waist": 0.96,
  "hips": 0.95,
  "arms": 1.1,
  "legs": 1.06,
  "neck": 0.9,
  "hands": 1.08,
  "leg_length": 1.06,
  "mass": 1.12,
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
   "notes": "over a hard flat stomach, gold watch chain #c9a24a"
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
  },
  {
   "piece": "shirt, sleeves rolled",
   "covers": [
    "torso",
    "upper_arms"
   ],
   "material": "cloth cotton",
   "color": "#f2eee6",
   "notes": "white, sleeves rolled above the elbow so the ink on the forearms shows"
  }
 ],
 "props": [
  {
   "piece": "Roe door shield",
   "material": "metal steel + metal brass",
   "color": "#b8bec2",
   "size_cm": [
    58,
    62,
    5
   ],
   "notes": "rounded square r 9 cm, riveted edge, 2 hinge knuckles on one side, one brass combination dial with a 4-spoke wheel #c9a24a as the boss; folds from the document case; thrown spinning; never round, never rings, never a star"
  },
  {
   "piece": "cane",
   "material": "wood ebony + metal steel",
   "color": "#1a1416",
   "size_cm": [
    2.6,
    96,
    2.6
   ],
   "notes": "steel pen-nib head 12 cm #b8bec2; intros/outros only"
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
  "rounded-square vault-door shield face-out, wound back for the throw: hinge knuckles, one spoked dial",
  "broad upright soldier's body in waistcoat with rolled sleeves, silver temples, neat beard",
  "ink threads off the offered fingers and a pool at his feet"
 ],
 "fx": "ink #5a1240 crawling, faster under strain, gold flecks #c9a24a on a debt coming due; door spin trail; ricochet sparks white"
}
```
