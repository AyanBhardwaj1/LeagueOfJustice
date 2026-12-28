# Tangent — Noor Haddad

**170 cm · 33 · she/her · 7.8 heads · Spindle · home stage Orbital Elevator**
Architect who draws doorways in the air.

**At a glance:** a poised Lebanese architect in a structured white hijab and a faceted white coat with hard angular shoulders and a hem cut on the diagonal, drawing a doorway in the air with a pen while a large set square floats behind her shoulder.

## Build
Medium build, upright and balanced: good shoulders, straight back, long neck, slim waist, strong legs (site visits, stairs, ladders). Precise, deliberate hands. About 60 kg.

## Face
- **Structure:** oval face with strong arched brows, high cheekbones, a straight nose with a gentle bump at the bridge, full lips, a soft rounded chin.
- **Skin:** olive, golden undertone (`#c99a74`), clear; a few faint freckles across the cheeks, a small scar through the right brow from a site accident.
- **Eyes:** large, almond, deep green-hazel (`#5b6a3a`), crease, dark lashes; she looks at angles, not faces.
- **Brows:** thick, dark, beautifully arched, the right one interrupted by the scar.
- **Hijab:** a **structured white hijab** (`#eceae4`) in crisp cotton, wrapped close around the face, pinned at the side, falling smooth to the shoulders and the top of the chest — one clean shape from crown to shoulders.
- **Glasses:** thin black rims pushed up when she draws.
- **Expressions:** *effort* — tongue at the corner of the mouth, one eye half-closed (measuring); *pain* — a sharp breath, she steps back exactly one pace; *contempt* — "that's not square"; a tilt of the head; *triumph* — closes the pen with a click.

## Costume A — "Elevation" (signature)
- **Faceted white coat** (`#f2f1ec`) in bonded cotton with **hard angular shoulders** that stand past the deltoid with sharp corners, flat triangular panels sewn in planes like folded card, a **hem cut on the diagonal** — knee at the front, calf at the back.
- Slate grey trousers and a high-neck top (`#4a4f55`); grey leather ankle boots.
- **Drafting pen** (brass and black) in the hand; a technical pencil behind the hijab edge.
- **The set square**: a 50 × 38 cm right triangle of white enamelled metal with brass edges and a triangular cut-out, circling her shoulder and turning slowly.
- Drafting lines printed faintly in pale grey across the coat panels; drafting pencils in the breast pocket.

## Costume B — "Site"
High-visibility orange coat in the same cut, white hard-plastic set square, grey hijab.

## Costume C — "Blueprint" (earned)
Deep blueprint-blue coat with white construction lines printed across it, white hijab, a brass compass instead of the pen.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#f2f1ec` | coat |
| Secondary | `#4a4f55` | trousers, top, boots |
| Accent | `#b8954a` | brass of the pen and set-square edges |
| Signal | `#18c8ff` | blueprint cyan: drawn doorway lines (white core, cyan glow) |
| Skin | `#c99a74` | |

(Signal note: the line itself has a white-hot core 1 px wide; the cyan is the glow around it. Checked against Meridian's sea-green and Breaker Nine's electric blue: 26–28° apart.)

## Silhouette keys
1. **The floating set square** behind her shoulder — a big right triangle with a triangular hole.
2. **Hard angular shoulders and a diagonal hem** on a white coat.
3. **The smooth hijab line** from crown to shoulders; the **drawn doorway frame** in front of her.

## Power
She draws doorways in the air: thin lines of blueprint cyan appear from the pen tip, square and exact, and the rectangle opens into a door she (or her attacks) can pass through, coming out at a strange angle elsewhere. The set square rotates and snaps to angles as she aims.

## Idle stance
Upright, front foot pointed forward, weight centred. The front arm extended, pen at the corner of an unfinished doorway; the back hand on the hip, elbow out. The set square turns slowly behind her.

## Damage
- 66%: a shoulder facet crushed; the coat hem torn off one corner.
- 33%: the set square cracked across one edge (it still floats); the hijab pinned back where it slipped (never off).

## Not to be confused with
Sorcerers who draw glowing circles and portals, and any "door-maker" hero with a hood. **No runes, no circles, no cape**: straight lines, right angles, an architect's tools.

```json
{
 "id": "tangent",
 "height_cm": 170,
 "height": 170,
 "sex": "female",
 "age": 33,
 "build": {
  "muscle": 0.4,
  "fat": 0.2,
  "shoulders": 1.0,
  "chest": 0.95,
  "waist": 0.9,
  "hips": 1.0,
  "arms": 0.95,
  "legs": 1.0,
  "neck": 1.0,
  "hands": 1.0,
  "leg_length": 1.02,
  "mass": 0.92,
  "limbs": 1.02,
  "heads": 7.8
 },
 "skin": {
  "tone": "#c99a74",
  "undertone": "olive",
  "freckles": 0.12,
  "age_lines": 0.1,
  "spec": "medium",
  "scars": [
   {
    "where": "through right brow",
    "len_cm": 1.2
   }
  ]
 },
 "face": {
  "shape": "oval",
  "cheekbones": 0.65,
  "jaw": 0.2,
  "chin": 0.0,
  "brow_ridge": 0.25,
  "nose": {
   "width": 0.95,
   "length": 1.05,
   "bridge": 0.55,
   "tip": 0.95,
   "bump": 0.25
  },
  "lips": {
   "full": 1.2,
   "width": 1.0
  },
  "eyes": {
   "color": "#5b6a3a",
   "size": 1.08,
   "tilt_deg": 2,
   "lids": "crease",
   "lashes": 1.2
  },
  "brows": {
   "color": "#140e0a",
   "thickness": 0.8,
   "arch": 0.65,
   "gap": "right brow scar"
  },
  "ears": "covered",
  "glasses": {
   "style": "thin black rims, often pushed up",
   "color": "#151515"
  }
 },
 "hair": {
  "style": "covered by a structured white hijab wrapped close round the face, pinned at the side, smooth to shoulders and top of chest",
  "length_cm": 0,
  "color": "#140e0a",
  "texture": "wavy",
  "grey": 0,
  "headwear": {
   "piece": "hijab",
   "material": "cloth cotton",
   "color": "#eceae4"
  }
 },
 "costume": [
  {
   "piece": "faceted coat",
   "covers": [
    "torso",
    "upper_arms",
    "forearms",
    "legs"
   ],
   "material": "cloth",
   "color": "#f2f1ec",
   "notes": "bonded cotton, hard angular shoulders past the deltoid, triangular planes, hem diagonal: knee front to calf back"
  },
  {
   "piece": "high-neck top",
   "covers": [
    "neck"
   ],
   "material": "knit",
   "color": "#4a4f55"
  },
  {
   "piece": "trousers",
   "covers": [
    "legs"
   ],
   "material": "cloth",
   "color": "#4a4f55"
  },
  {
   "piece": "ankle boots",
   "covers": [
    "feet"
   ],
   "material": "leather",
   "color": "#55595e"
  }
 ],
 "props": [
  {
   "piece": "set square",
   "material": "metal enamel",
   "color": "#f0f0ec",
   "size_cm": [
    50,
    38,
    0.8
   ],
   "notes": "white enamelled metal, brass edges, triangular cut-out; circles her shoulder, rotates and snaps to angles"
  },
  {
   "piece": "drafting pen",
   "material": "metal brass",
   "color": "#b8954a",
   "size_cm": [
    1.2,
    15,
    1.2
   ]
  },
  {
   "piece": "drawn doorway",
   "material": "fx line",
   "color": "#ffffff",
   "notes": "thin line, white core, cyan glow #18c8ff, ~34 x 86 cm"
  }
 ],
 "palette": [
  "#f2f1ec",
  "#4a4f55",
  "#b8954a",
  "#18c8ff",
  "#c99a74"
 ],
 "outline": [
  "floating set square behind the shoulder",
  "hard angular shoulders and diagonal coat hem",
  "smooth hijab line crown to shoulders, drawn doorway frame"
 ]
}
```
