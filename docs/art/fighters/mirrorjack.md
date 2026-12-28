# Mirrorjack — Eli Strand

**183 cm · 30 · he/him · 8 heads · Vesperine · home stage Drowned Crypt**
Shape-shifter: a con man in a coat of steel scales that can become anyone, and stretch.

**At a glance:** a handsome, grinning Midwestern grifter with a big dark quiff and a thin moustache, in an open frock coat sewn all over with small polished steel scales, throwing a stretch punch: his front arm pulled out long and thin, the scales fanning apart along it, a white-gloved fist at the end.

## Build
Lean, athletic and loose: good shoulders, a narrow waist, long legs, quick hands with long fingers. Showman's posture — chest out, hips cocked. About 77 kg.

## Face
- **Structure:** a classic handsome face that is a little too symmetrical: square jaw, a deep chin cleft, high cheekbones, a straight nose, a wide charming mouth with one dimple (left).
- **Skin:** fair, warm undertone (`#ecc7ab`), a scatter of freckles across the nose, a little sunburn, an old pale scar through the upper lip on the right (someone saw through him once).
- **Eyes:** bright blue (`#4a78b0`), crease, long lashes, the outer corners crinkled from smiling; they never stop moving, reading you.
- **Brows:** dark brown, expressive, one always slightly raised.
- **Hair:** dark brown-black (`#1e1612`), **a big glossy quiff** swept up and back with pomade, short at the sides; one lock falls forward when he's hit. A thin moustache.
- **Teeth:** very white and even, a gold crown on the upper left canine (it flashes when he grins).
- **Expressions:** *effort* — the grin never leaves, it just gets tighter; *pain* — real anger, the quiff falls; *contempt* — a wink; *triumph* — flips the coin, catches it without looking, bows.

## Costume A — "The Long Con" (signature)
- **Frock coat** of dark navy wool (`#1a2238`) sewn with **thousands of small polished steel scales** (each 2 cm, overlapping like fish scales); **cut away at the front** to show the waistcoat, the back hem **scalloped**, scales standing slightly out along the sleeves, coat back and the edges (a serrated outline).
- **Scale epaulettes**: three rows of larger scales on each shoulder.
- Steel-grey waistcoat, white shirt open at the neck, no tie; white gloves; a silver cufflink in the shape of a folded paper bird.
- Slim navy trousers with a line of scales down the outer seam and on the shins; pointed black boots.
- **The coin**: a big silver coin, double-headed, spinning above his left palm.

## Costume B — "Card room"
Black coat with brass scales, a red waistcoat, a red-backed playing card instead of the coin.

## Costume C — "Drowned" (story)
Coat and scales tarnished green and grey with sea water, barnacles on the epaulettes, the quiff wet and fallen.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#1a2238` | navy coat, trousers |
| Secondary | `#c8ced4` | polished steel scales |
| Accent | `#5a5e64` | waistcoat |
| Accent 2 | `#d4a83a` | gold tooth, coin rim |
| Signal | `#dfe3e8` | mercury silver: his own flashes; a stolen special plays in its owner's colour edged in this silver |
| Skin | `#ecc7ab` | |

## Silhouette keys
1. **A stretch punch**: the front arm pulled out long and thin, scales spaced apart along it, a swollen fist at the end.
2. **Open frock coat cut away at the front with a scalloped back hem**, its edges serrated with scales; scale epaulettes.
3. **Big quiff** on top of a handsome head.

## Power
Shape and stretch. **Shifting:** his scales ripple from the collar down and settle into someone else's shape (a few always left showing at the cuffs); copying a move flashes the opponent's colours across the scales, and later he plays it back once, in the owner's signal colour edged with silver. **Stretch strikes:** his limbs run long, the scales fanning apart along them like a fish's flank with dark space between, and snap back with a ripple. His scales throw moving glints across the stage.

## Idle stance
Light on his feet like a dancer, weight on the back foot, grinning; every few seconds his front arm lengthens a little and snaps back, or a ripple runs down the coat.

## Damage
- 66%: a patch of scales torn off the coat (navy cloth showing, threads); the quiff falls.
- 33%: an epaulette hanging by threads, a split lip, the waistcoat torn open; the scales dull and stop rippling smoothly.

## Not to be confused with
The famous stretching heroes and the blue-skinned shape-shifter: **no blue bodysuit with a number, no red suit with goggles, no blue skin or scaly blue body, no rubber-band cartoon squash.** His skin is his own; the stretch is scales spacing apart along the arm; he wears a frock coat, white gloves and a quiff.
```json
{
 "id": "mirrorjack",
 "height_cm": 183,
 "height": 183,
 "sex": "male",
 "age": 30,
 "build": {
  "muscle": 0.55,
  "fat": 0.15,
  "shoulders": 1.08,
  "chest": 1.02,
  "waist": 0.9,
  "hips": 0.95,
  "arms": 1.0,
  "legs": 1.0,
  "neck": 1.0,
  "hands": 1.0,
  "leg_length": 1.04,
  "mass": 1.0,
  "limbs": 1.03,
  "heads": 8.0,
  "finger_length": 1.08
 },
 "skin": {
  "tone": "#ecc7ab",
  "undertone": "warm",
  "freckles": 0.3,
  "age_lines": 0.1,
  "spec": "medium",
  "scars": [
   {
    "where": "upper lip, right",
    "len_cm": 1.2
   }
  ]
 },
 "face": {
  "shape": "square",
  "cheekbones": 0.65,
  "jaw": 0.7,
  "chin": 0.4,
  "brow_ridge": 0.35,
  "chin_cleft": true,
  "symmetry": 0.95,
  "nose": {
   "width": 0.95,
   "length": 1.0,
   "bridge": 0.55,
   "tip": 0.95
  },
  "lips": {
   "full": 1.0,
   "width": 1.08
  },
  "eyes": {
   "color": "#4a78b0",
   "size": 1.0,
   "tilt_deg": 1,
   "lids": "crease",
   "lashes": 1.1
  },
  "brows": {
   "color": "#2a1e16",
   "thickness": 0.65,
   "arch": 0.35,
   "asym": "right brow raised"
  },
  "ears": 1.0,
  "teeth": "very white, gold crown on upper left canine",
  "dimple": "left cheek"
 },
 "hair": {
  "style": "big glossy pomaded quiff swept up and back, short sides; one lock falls forward when hit",
  "length_cm": 14,
  "side_cm": 2,
  "color": "#1e1612",
  "texture": "straight",
  "grey": 0,
  "facial": {
   "style": "thin moustache",
   "length_cm": 0.6,
   "color": "#1e1612"
  }
 },
 "costume": [
  {
   "piece": "scale frock coat",
   "covers": [
    "torso",
    "upper_arms",
    "forearms",
    "legs"
   ],
   "material": "cloth wool + metal steel",
   "color": "#1a2238",
   "notes": "thousands of 2 cm overlapping polished steel scales #c8ced4; cut away at front; scalloped back hem; serrated edges along sleeves and coat back"
  },
  {
   "piece": "scale epaulettes",
   "material": "metal steel",
   "color": "#c8ced4",
   "notes": "three rows of larger scales each shoulder"
  },
  {
   "piece": "waistcoat",
   "covers": [
    "torso"
   ],
   "material": "cloth",
   "color": "#5a5e64"
  },
  {
   "piece": "open-neck shirt",
   "covers": [
    "neck"
   ],
   "material": "cloth",
   "color": "#f0eee8"
  },
  {
   "piece": "slim trousers",
   "covers": [
    "legs"
   ],
   "material": "cloth wool",
   "color": "#1a2238",
   "notes": "scales down the outer seam and on the shins"
  },
  {
   "piece": "pointed boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#0f0f12"
  },
  {
   "piece": "white gloves",
   "covers": [
    "hands"
   ],
   "material": "cloth",
   "color": "#f2f0ea"
  }
 ],
 "props": [
  {
   "piece": "double-headed coin",
   "material": "metal steel",
   "color": "#dfe3e8",
   "size_cm": [
    4.5,
    4.5,
    0.3
   ],
   "notes": "spins above the left palm, gold-tinged rim #d4a83a"
  },
  {
   "piece": "cufflink: folded paper bird",
   "material": "metal steel",
   "color": "#dfe3e8",
   "size_cm": [
    1.5,
    1.5,
    0.5
   ],
   "notes": "Wen's, from years ago; he's never said"
  }
 ],
 "palette": [
  "#1a2238",
  "#c8ced4",
  "#5a5e64",
  "#dfe3e8",
  "#ecc7ab",
  "#d4a83a"
 ],
 "outline": [
  "stretch punch: front arm pulled long and thin, scales spaced apart, swollen fist",
  "open frock coat with scalloped back hem, serrated with scales, scale epaulettes",
  "big quiff on a handsome head"
 ],
 "fx": "shift: scale ripple collar-down, settles into another shape, cuffs stay scaled; stretch: scales fan apart with dark gaps, snap back with a ripple; copied move plays in its owner's colour edged #dfe3e8"
}
```
