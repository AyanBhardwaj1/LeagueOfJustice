# Ossuary — Rui Ferreira

**186 cm · 44 · he/him · 8 heads · Orison (the Vigil) · home stage Drowned Crypt**
Clawed berserker who heals: a canal diver who drowned in the crypt and came back unable to stay hurt.

**At a glance:** a tall, rangy, olive-brown Orison diver of 44 with a scarred shaved head, a heavy brass diving-helmet collar bolted round his neck with no helmet on it, a patched canvas diving suit rolled to the waist, barefoot, dropped into a berserker's crouch with a long hooked bone blade sliding out along the outside of each forearm.

## Build
Tall, rangy, long-armed, heavy in the shoulders and back from twenty years of hauling silt and bodies; ropey forearms, big hands, a lean hard middle, long legs, wide bare feet. He stands a little forward, as if leaning into a current. About 90 kg.

## Face
- **Structure:** long face, heavy brow, deep-set eyes, a broad nose broken once, a strong jaw under a few days' dark stubble, full mouth set flat.
- **Skin:** olive-brown (`#a87a58`), weathered, wrinkled at the eyes from squinting in silt; **old pale scars cross the shaved scalp**; long pale scars along the outer edge of each forearm where the blades come out.
- **Eyes:** dark brown (`#4a3a2a`), heavy-lidded, tired. **Berserk:** they go flat and stop blinking.
- **Brows:** thick, dark, straight.
- **Hair:** **shaved head**, a shadow of regrowth. No sideburns, no hair points, no mutton chops.
- **Expressions:** *effort* — teeth bared, a grunt through the nose; *pain* — almost none, a look of annoyance as it closes; *contempt* — he turns his back and goes on working; *triumph* — he sits down where he is and breathes.

## Costume A — "Dredger" (signature)
- **Canvas diving suit rolled down to the waist** (`#5e665a`, patched grey-green, rubberised): a thick rolled band at the hips, the empty arms **knotted round his middle** and hanging; wide legs with rolled cuffs.
- **Sleeveless vest** in old dark knit (`#2a2826`), holed.
- **Brass helmet collar** (`#b08a3c`): the corselet of a standard diving dress, still bolted round his neck with **no helmet on it** — a broad flat yoke over the shoulders, a ring of wing-nut studs on the rim, a threaded neck ring, verdigris in the seams.
- **Barefoot**, always.
- **Bone blades** (`#e4d8c0`): one long, slightly curved hooked blade of yellowed bone on each arm, sliding out along the **outside of the forearm** from the elbow to well past the fist, curving forward into a hook like the dredging hooks he used all his life. **Never from the knuckles, never three.**

## Costume B — "Feast day"
A clean white vest and the suit in pressed navy canvas; the collar polished bright; a black ribbon tied round one blade for the drowned.

## Costume C — "Under" (story)
Soaked through, silt to the knees, the collar green with verdigris, water running off the blades; the healing glow lit all over him.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#5e665a` | canvas diving suit |
| Secondary | `#2a2826` | vest |
| Accent | `#b08a3c` | brass helmet collar |
| Accent 2 | `#e4d8c0` | bone blades |
| Signal | `#ffc8b0` | candle-flesh glow: wounds closing; all over him when berserk |
| Skin | `#a87a58` | |

## Silhouette keys
1. **A long hooked bone blade along the outside of each forearm**, curving forward past the fist.
2. **A broad flat brass collar over the shoulders** under a bare, shaved head.
3. **Berserker crouch, long arms spread**, the suit rolled to the waist with knotted sleeves, bare feet.

## Power
He heals and he does not stop. Cuts close while you watch with a faint candle-flesh glow; broken bones knit back with a crack. The bone blades slide out of his forearms with a dry scrape and fight in long hooking flurries that catch and drag. Hurt enough, he goes **under**: the glow runs over his whole body, his eyes go flat, he stops talking and gets faster and wilder the more he is hit, and reckless (he stops blocking).

## Idle stance
A low wide crouch, weight forward, long arms spread and loose with the blades out, head down between the shoulders; he rolls his neck in the collar and breathes slowly, like a man about to go under water.

## Damage
- 66%: the vest torn half off; a knot in the suit sleeves comes loose and they trail; cuts that close as you look.
- 33%: a blade chipped at the tip; blood (already stopped) down the scalp; the collar dented and a stud gone.

## Not to be confused with
The famous clawed berserker who heals: **never three metal claws, never claws from the knuckles, no pointed mask or hair points, no sideburns, no cigar, nothing yellow-and-blue, no brown-and-tan suit.** His blades are single hooked bones along the outside of the forearm, he is bald and barefoot in a rolled diving suit, and the brass collar is a diver's. Also not a deep-sea diving-suit villain: no helmet.

```json
{
 "id": "ossuary",
 "height_cm": 186,
 "height": 186,
 "sex": "male",
 "age": 44,
 "build": {
  "muscle": 0.75,
  "fat": 0.15,
  "shoulders": 1.16,
  "chest": 1.08,
  "waist": 0.98,
  "hips": 1.0,
  "arms": 1.04,
  "legs": 1.04,
  "neck": 1.1,
  "hands": 1.1,
  "leg_length": 1.0,
  "arm_length": 1.12,
  "mass": 1.08,
  "limbs": 1.1,
  "heads": 8.0
 },
 "skin": {
  "tone": "#a87a58",
  "undertone": "olive",
  "freckles": 0.0,
  "age_lines": 0.4,
  "spec": "low",
  "marks": [
   {
    "what": "few days' dark stubble",
    "where": "jaw, upper lip, scalp shadow",
    "color": "#2a2420"
   }
  ],
  "scars": [
   {
    "where": "scalp, crossing the crown",
    "len_cm": 9
   },
   {
    "where": "scalp, above left ear",
    "len_cm": 6
   },
   {
    "where": "left forearm, along the outer edge where the blade slides out",
    "len_cm": 22
   },
   {
    "where": "right forearm, along the outer edge where the blade slides out",
    "len_cm": 22
   }
  ]
 },
 "face": {
  "shape": "long",
  "cheekbones": 0.7,
  "jaw": 0.75,
  "chin": 0.6,
  "brow_ridge": 0.75,
  "nose": {
   "width": 1.05,
   "length": 1.1,
   "bridge": 0.8,
   "tip": 1.0,
   "bump": 0.5
  },
  "lips": {
   "full": 0.85,
   "width": 1.0
  },
  "eyes": {
   "color": "#4a3a2a",
   "size": 0.9,
   "tilt_deg": -2,
   "lids": "heavy, deep-set"
  },
  "brows": {
   "color": "#2a2420",
   "thickness": 0.7,
   "arch": 0.1
  },
  "ears": 1.0
 },
 "hair": {
  "style": "shaved head, no hair shape at all; a few days' regrowth shadow; no sideburns, no points",
  "length_cm": 0.3,
  "color": "#2a2420",
  "texture": "straight",
  "grey": 0.15
 },
 "costume": [
  {
   "piece": "canvas diving suit, rolled to the waist",
   "covers": [
    "legs"
   ],
   "material": "cloth canvas rubberised",
   "color": "#5e665a",
   "notes": "patched grey-green, rolled down to the hips in a thick band, the empty arms knotted round his middle and hanging; wide legs, rolled cuffs at the ankle"
  },
  {
   "piece": "sleeveless vest",
   "covers": [
    "torso"
   ],
   "material": "knit wool",
   "color": "#2a2826",
   "notes": "old, holed, tight to the body"
  },
  {
   "piece": "brass helmet collar",
   "covers": [
    "neck"
   ],
   "material": "metal brass",
   "color": "#b08a3c",
   "notes": "the corselet of a standard diving dress, bolted round the neck with no helmet on it: a broad flat yoke over the shoulders, 12 wing-nut studs on the rim, a threaded neck ring, green verdigris in the seams"
  }
 ],
 "props": [
  {
   "piece": "bone blades x2",
   "material": "bone",
   "color": "#e4d8c0",
   "size_cm": [
    9,
    64,
    3
   ],
   "notes": "one per arm: slides out along the OUTSIDE of the forearm from elbow to past the fist, curving forward into a hook (a dredging hook's shape); yellowed, porous at the root, polished at the edge; never from the knuckles, never three"
  }
 ],
 "palette": [
  "#5e665a",
  "#2a2826",
  "#b08a3c",
  "#ffc8b0",
  "#a87a58",
  "#e4d8c0"
 ],
 "outline": [
  "a long hooked bone blade along the outside of each forearm, curving past the fist",
  "broad flat brass helmet collar over the shoulders on a bare shaved head",
  "berserker crouch, long arms spread, suit rolled to the waist with knotted sleeves, barefoot"
 ],
 "fx": "healing: wounds close with a faint candle-flesh glow #ffc8b0; berserk: the glow runs over the whole body, eyes go flat, motion gets faster and looser; blade swipes leave thin pale arcs"
}
```
