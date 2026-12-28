# Ossuary — Mother Calla

**163 cm · 71 · she/her · 7 heads · Orison · home stage Drowned Crypt**
Keeper of the drowned crypt beneath Orison.

**At a glance:** a small, hunched Maltese widow of 71 under a long black lace mantilla raised high on a tall tortoiseshell comb, a reliquary lantern in one hand, a marionette cross held high in the other — and beside her, dancing on its strings, a tall puppet of old bones and cloth with three candles burning on its head.

## Build
Small and hunched with age, a rounded upper back, narrow shoulders, thin strong arms with big-knuckled hands (arthritis, but the fingers still precise), a soft round belly, thin legs. She moves slowly; her puppet does not. About 54 kg.

## Face
- **Structure:** a small lined oval face, a big hooked nose, sunken cheeks, a sharp chin, thin lips folded in over few teeth, a long upper lip.
- **Skin:** olive-tan, warm undertone (`#c09a7a`), **deeply wrinkled** (fine crosshatch over the cheeks, deep folds at the mouth and eyes), age spots, a mole with two white hairs on the left cheek, thin skin at the temples showing veins.
- **Eyes:** very dark brown (`#1e140e`), small, bright and amused; heavy folded lids; the whites slightly yellowed; she sees everything.
- **Brows:** thin, grey, almost gone at the ends.
- **Hair:** white (`#ecebe6`), long, thin, pulled into a low knot under the comb and veil.
- **Jewellery:** a worn silver Maltese cross on a black ribbon; a wedding ring on the right hand, loose on the finger.
- **Expressions:** *effort* — her lips move in prayer, eyes on the strings; *pain* — a small "tsk" as if a child broke something; *contempt* — she laughs, a dry wheeze; *triumph* — crosses herself and pats the puppet's arm.

## Costume A — "Vigil" (signature)
- **Mantilla**: a long black lace veil (`#121012`) with a scalloped edge, raised on a **tall carved tortoiseshell comb** (`#5a3a22`, 24 cm) that stands above her head; it falls to mid-thigh at the back and over the shoulders.
- Black wool widow's dress (`#1e1c1e`) to the ankle, long sleeves, a black knitted shawl; black lace-up shoes.
- **Marionette cross** (control bar) of dark wood with brass hooks, held high in her right hand; fine glowing **candle-wire** runs from it to the puppet.
- **Reliquary lantern** in her left hand: a small silver-and-glass box lantern holding a candle and a tiny bone relic. Its flames, and the puppet's, never go out, even underwater.
- A long rosary of black beads hanging from the belt.

## The puppet — Brother Ash
Very polite. A tall marionette (about 170 cm to the tips of its candles, taller than she is) built from **old long bones** lashed and pinned with brass: a **rib cage of curved bones** (open, you see through it), **disc joints** of turned bone at shoulders, elbows, knees; a **ragged robe** of old altar cloth hanging in jagged strips. Its head is **a carved bone reliquary box with no face** — a smooth domed lid, a small brass cross on the front — and **three tall candles** burning on top. It is not a skeleton and has no skull.

## Costume B — "Feast day"
A white lace mantilla on a red comb, a navy dress; the puppet's robe is clean white and its candles red.

## Costume C — "Drowned" (story)
Everything wet and dripping, seaweed in the lace, the candles guttering blue-white but still lit.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#121012` | lace mantilla, dress |
| Secondary | `#e4d8c0` | puppet bones (aged ivory) |
| Accent | `#5a3a22` | tortoiseshell comb, cross control |
| Accent 2 | `#b8b0a0` | silver lantern, Maltese cross |
| Signal | `#ffcfe0` | pale wax-rose: the strings when they pull, candle haze, the puppet's moves |
| Skin | `#c09a7a` | |

## Silhouette keys
1. **The puppet** — a tall open-ribbed figure with three candles on its head and strings up to her hand.
2. **Tall comb under a long lace veil** on a small, hunched body.
3. **Marionette cross held high** in one hand, **lantern** in the other.

## Power
Puppeteer. She controls the puppet and herself at the same time: the strings glow pale rose when they pull; the puppet moves fast and jerky (on twos, a little floppy at the ends), its candles streaming flame. Cut strings re-thread themselves after a moment. Her lantern's candle flares when she channels.

## Idle stance
Hunched, feet together, the cross held up in the right hand with small tugs of the wrist; the lantern at hip height. The puppet sways beside her, its head tilting the way hers does, its candles flickering.

## Damage
- 66%: the veil torn at one side; a rib knocked out of the puppet (a gap).
- 33%: the comb cracked and tilted; one candle out; her shawl gone; a thin line of blood at the temple.

## Not to be confused with
Hooded reapers with scythes, ringwraiths, voodoo-doll villains and skeleton puppeteers. **No hood, no scythe, no skull, no skeleton** — a Maltese widow's mantilla and comb, and a reliquary puppet with no face.

```json
{
 "id": "ossuary",
 "height_cm": 163,
 "height": 163,
 "sex": "female",
 "age": 71,
 "build": {
  "muscle": 0.2,
  "fat": 0.3,
  "shoulders": 0.88,
  "chest": 0.92,
  "waist": 1.05,
  "hips": 0.98,
  "arms": 0.82,
  "legs": 0.82,
  "neck": 0.88,
  "hands": 1.0,
  "leg_length": 0.95,
  "mass": 0.8,
  "limbs": 0.97,
  "heads": 7.0,
  "posture": "hunched, upper back rounded 22 deg",
  "joints": "arthritic knuckles"
 },
 "skin": {
  "tone": "#c09a7a",
  "undertone": "warm olive",
  "freckles": 0,
  "age_lines": 1.0,
  "spec": "low",
  "marks": [
   {
    "what": "age spots",
    "where": "hands, temples"
   },
   {
    "what": "mole with two white hairs",
    "where": "left cheek"
   },
   {
    "what": "visible veins",
    "where": "temples"
   }
  ]
 },
 "face": {
  "shape": "small oval",
  "cheekbones": 0.4,
  "jaw": -0.2,
  "chin": 0.5,
  "brow_ridge": 0.3,
  "cheeks": "sunken",
  "nose": {
   "width": 1.05,
   "length": 1.3,
   "bridge": 0.8,
   "tip": 1.0,
   "hooked": 0.7
  },
  "lips": {
   "full": 0.45,
   "width": 0.95,
   "folded_in": 0.4
  },
  "eyes": {
   "color": "#1e140e",
   "size": 0.8,
   "tilt_deg": -4,
   "lids": "hooded folded",
   "sclera": "#e8e0c8"
  },
  "brows": {
   "color": "#c8c4bc",
   "thickness": 0.25,
   "arch": 0.2
  },
  "ears": 1.1,
  "teeth": "few",
  "jewellery": [
   {
    "what": "worn silver Maltese cross on black ribbon",
    "where": "neck"
   },
   {
    "what": "loose wedding ring",
    "where": "right hand"
   }
  ]
 },
 "hair": {
  "style": "long thin white hair in a low knot under the comb and veil",
  "length_cm": 50,
  "color": "#ecebe6",
  "texture": "straight",
  "grey": 1.0
 },
 "costume": [
  {
   "piece": "mantilla",
   "covers": [
    "head",
    "neck",
    "torso"
   ],
   "material": "cloth lace",
   "color": "#121012",
   "notes": "long black lace, scalloped edge, raised on the comb, to mid-thigh at back (lag 6)"
  },
  {
   "piece": "tall comb",
   "covers": [
    "head"
   ],
   "material": "bone tortoiseshell",
   "color": "#5a3a22",
   "notes": "carved, 24 cm, stands above the head under the veil"
  },
  {
   "piece": "widow's dress",
   "covers": [
    "torso",
    "upper_arms",
    "forearms",
    "legs"
   ],
   "material": "cloth wool",
   "color": "#1e1c1e",
   "notes": "ankle length, long sleeves"
  },
  {
   "piece": "shawl",
   "covers": [
    "torso"
   ],
   "material": "knit",
   "color": "#121012"
  },
  {
   "piece": "shoes",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#121012"
  }
 ],
 "props": [
  {
   "piece": "marionette cross",
   "material": "wood + metal brass",
   "color": "#5a3a22",
   "size_cm": [
    36,
    30,
    3
   ],
   "notes": "held high in right hand; fine glowing candle-wire #ffcfe0 runs to Brother Ash"
  },
  {
   "piece": "reliquary lantern",
   "material": "metal steel + glass",
   "color": "#b8b0a0",
   "size_cm": [
    12,
    20,
    12
   ],
   "notes": "silver, candle and tiny bone relic inside; its flames never go out, even underwater"
  },
  {
   "piece": "rosary",
   "material": "wood",
   "color": "#121012",
   "size_cm": [
    2,
    60,
    2
   ]
  },
  {
   "piece": "Brother Ash (bone puppet)",
   "material": "bone + cloth",
   "color": "#e4d8c0",
   "size_cm": [
    60,
    170,
    30
   ],
   "notes": "long bones lashed with brass pins; open rib cage of curved bones; turned-bone disc joints; ragged altar-cloth robe in jagged strips #8a7a68; head = smooth domed bone reliquary box with brass cross, NO face, NO skull; three tall lit candles on top; moves on twos"
  }
 ],
 "palette": [
  "#121012",
  "#e4d8c0",
  "#5a3a22",
  "#ffcfe0",
  "#c09a7a",
  "#b8b0a0"
 ],
 "outline": [
  "open-ribbed puppet with three candles on its head, strings to her hand",
  "tall comb under a long lace veil on a small hunched body",
  "marionette cross held high, lantern in the other hand"
 ]
}
```
