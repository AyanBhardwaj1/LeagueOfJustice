# Paper Tiger — Wen Liu

**168 cm · 31 · she/her · 7.8 heads · Vellum · home stage Paper City**
Forger and escape artist who can fold herself out of anything.

**At a glance:** a slim Chinese forger in a sharp ivory suit creased with fold lines, a razor-straight black bob, an open handcuff dangling from one wrist, folded paper slips between her fingers and coat-tails pleated like a paper fan.

## Build
Slim, supple and precise: narrow shoulders, long neck, long fingers, a dancer's flexibility (she dislocates a thumb to slip cuffs). Little muscle bulk but very defined forearms and calves. About 55 kg.

## Face
- **Structure:** heart-shaped face, high rounded cheekbones, a small pointed chin, a straight narrow nose, a small precise mouth with a defined cupid's bow.
- **Skin:** light with a neutral-warm undertone (`#ecc9a8`), very even; a small dark mole under the right eye; ink stains on the right fingertips and the side of the right hand.
- **Eyes:** narrow, upturned (6°), single crease close to the lash line, black-brown (`#1e1410`); a sly, measuring look. A thin line of black liner flicked out — her one vanity.
- **Brows:** fine, straight, black, sharply shaped.
- **Hair:** **blunt black bob**, chin length, perfectly straight, a heavy straight fringe at the brow line; the cut is a geometric shape in silhouette.
- **Expressions:** *effort* — the mouth goes thin, eyes on her hands; *pain* — a quick wince and a step back that turns into a fold; *contempt* — a half-lidded smile; *triumph* — an amused bow, a slip of paper flicked away.

## Costume A — "Counterfeit" (signature)
- **Ivory suit** (`#ece4d2`) in heavy paper-weight cotton: sharp jacket with **peaked, pleated shoulders** (folded points), narrow lapels, a crisp crease network — real fold lines, light and shadow either side.
- **Coat-tails** folded into an **accordion fan of pleats** behind the hips, stiff, with sharp alternating points.
- Wide trousers with a knife crease, cut cropped on the angle above the ankle; black flat shoes.
- **An open handcuff** dangling from the left wrist on a short chain (she wears it as a bracelet now).
- Folded slips of paper between the fingers of the raised hand: forged banknotes, a fake key, a folded double.
- Paper cranes in the breast pocket and one tucked behind her right ear.

## Costume B — "Bank night"
Black suit with white fold lines inked on, red lining, silver cuff.

## Costume C — "Vellum Seal" (story)
Ivory suit printed all over with faint red seal stamps and signatures; the fan tails carry a large printed seal.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#ece4d2` | ivory suit |
| Secondary | `#151416` | hair, shoes, shirt |
| Accent | `#9aa0a4` | steel handcuff |
| Signal | `#5038ff` | intaglio ink, the blue-violet of old banknote engraving: the doubles' seams, false projectiles |
| Skin | `#ecc9a8` | |

## Silhouette keys
1. **Blunt geometric bob** with a straight fringe.
2. **Accordion-pleated coat-tails** fanning behind the hips; **peaked folded shoulders**.
3. **Open handcuff dangling from the wrist**, paper slips fluttering from the raised hand.

## Power
Folding. The fold lines on her suit glow faintly when she folds. She folds paper doubles of herself (flat, ivory, seams outlined in glowing intaglio blue-violet) that step out of her and move a beat apart; false projectiles are folded paper that unfolds into nothing on contact. When she escapes a hold, she **creases** — her body flattens along a fold line for two frames and unfolds elsewhere.

## Idle stance
Upright and light, weight on the back foot, heels close. One hand raised by her face turning a folded slip over her knuckles; the cuffed hand loose at her side, the chain swinging.

## Damage
- 66%: a lapel torn along a fold line; the fringe out of place.
- 33%: the suit crumpled (fold lines broken into soft wrinkles), one coat-tail pleat torn off, a smear of blue-violet ink on the cheek.

## Not to be confused with
Cat burglars in black catsuits with ears, steel-fan fighters, and riddle-themed villains. **No cat ears, no masks, no fans**, no question marks; her motif is the fold.

```json
{
  "id": "paper_tiger", "height_cm": 168, "height": 168, "sex": "female", "age": 31,
  "build": {"muscle": 0.35, "fat": 0.15, "shoulders": 0.92, "chest": 0.9, "waist": 0.86, "hips": 0.96, "arms": 0.9, "legs": 0.98, "neck": 0.92, "hands": 1.0, "leg_length": 1.04, "mass": 0.85, "limbs": 1.04, "heads": 7.8, "finger_length": 1.1},
  "skin": {"tone": "#ecc9a8", "undertone": "neutral", "freckles": 0, "age_lines": 0.08, "spec": "low",
           "marks": [{"what": "small dark mole", "where": "under right eye"}, {"what": "ink stains", "where": "right fingertips and side of right hand", "color": "#1f2a44"}]},
  "face": {"shape": "heart", "cheekbones": 0.6, "jaw": -0.2, "chin": 0.3, "brow_ridge": 0.05,
           "nose": {"width": 0.85, "length": 0.95, "bridge": 0.35, "tip": 0.85}, "lips": {"full": 0.95, "width": 0.88},
           "eyes": {"color": "#1e1410", "size": 0.9, "tilt_deg": 6, "lids": "crease", "crease_height": 0.2, "liner": "thin black flick"},
           "brows": {"color": "#0e0b0a", "thickness": 0.4, "arch": 0.15}, "ears": 0.9},
  "hair": {"style": "blunt chin-length bob, heavy straight fringe at the brow", "length_cm": 24, "color": "#0e0b0a", "texture": "straight", "grey": 0},
  "costume": [
    {"piece": "suit jacket", "covers": ["torso", "upper_arms", "forearms"], "material": "cloth", "color": "#ece4d2", "notes": "paper-weight cotton, peaked pleated shoulders, narrow lapels, visible fold-line network"},
    {"piece": "coat-tail fan", "material": "cloth", "color": "#ece4d2", "notes": "accordion pleats, stiff, alternating points, behind the hips"},
    {"piece": "shirt", "covers": ["neck"], "material": "cloth", "color": "#151416"},
    {"piece": "wide trousers", "covers": ["legs"], "material": "cloth", "color": "#ece4d2", "notes": "knife crease, cropped on the angle above the ankle"},
    {"piece": "flat shoes", "covers": ["feet"], "material": "leather", "color": "#151416"}
  ],
  "props": [
    {"piece": "open handcuff on chain", "material": "metal steel", "color": "#9aa0a4", "size_cm": [8, 20, 2], "notes": "left wrist, swings (lag 6)"},
    {"piece": "folded paper slips", "material": "paper", "color": "#f4efe2", "size_cm": [9, 5, 0.2], "notes": "between fingers; seams #5038ff on doubles"}
  ],
  "palette": ["#ece4d2", "#151416", "#9aa0a4", "#5038ff", "#ecc9a8"],
  "outline": ["blunt geometric bob with straight fringe", "accordion-pleated coat-tails, peaked folded shoulders", "open handcuff dangling, paper slips in raised hand"]
}
```
