# Breaker Nine — Dev Raman

**188 cm · 36 · he/him · 8.2 heads · Halogen · home stage Neon Freight Yard**
High-voltage lineman who became part of the grid he fixes.

**At a glance:** a tall, rangy Tamil lineman in a yellow-and-black insulated rig, hard hat, a steel crossarm across his shoulders with a string of ceramic insulator discs hanging from each end, long rubber gauntlets, climbing gaffs on his boots.

## Build
Tall and rangy, long arms, wide bony shoulders, lean waist; the muscle of a climber — big forearms and grip, strong calves, a back that has held him to a pole for twelve-hour shifts. About 86 kg.

## Face
- **Structure:** long face, prominent cheekbones, a strong straight nose with a high bridge, a long upper lip, a narrow chin, a defined Adam's apple.
- **Skin:** deep brown, warm red-gold undertone (`#6e4529`), crisp specular; a dark line of hat-band sweat at the forehead; **a pale Lichtenberg scar** — a fern-like branching mark — runs from the left side of his neck down under the collar (an old shock).
- **Eyes:** dark brown (`#2b170c`), deep-set, crease, long lashes; tired laugh lines.
- **Brows:** thick, black, slightly joined in the middle.
- **Hair:** black, short, neat; a thick, well-kept **moustache** (no beard), a few grey hairs.
- **Expressions:** *effort* — jaw clenched, head bowed into it like into wind; *pain* — breath held, arm shakes; *contempt* — a tired, polite smile; *triumph* — tips the hard hat, a broad white grin.

## Costume A — "Live line" (signature)
- **Hard hat** with a full brim and a flip-up clear visor, signal yellow (`#f2c200`), scuffed, a small headlamp clip.
- Insulated jacket in black (`#1d1d1f`) with yellow panels and reflective silver tape, high collar; matching bib trousers.
- **The rig's crossarm**: a galvanised steel bar (70 cm) across the shoulders behind the neck, on a mast stub strapped to his back; from each end hangs **a string of four glazed ceramic insulator discs** (brown glaze `#7a3b1e`, white chipped edges) ending in a steel ring.
- **Lineman's rubber gauntlets** to mid-forearm with flared cuffs (orange `#d9541e`), leather protector gloves over them.
- Tool belt with pouches, **climbing gaffs** strapped to the inside of each boot (a steel spike below the instep).

## Costume B — "Night crew"
Orange-and-grey jacket, white hard hat, insulators in pale grey porcelain.

## Costume C — "Pylon" (story)
The grid has grown into him: insulator discs set into his forearms, the crossarm bolted to a steel collar; jacket black only.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#1d1d1f` | insulated jacket, trousers |
| Secondary | `#f2c200` | hard hat, yellow panels |
| Accent | `#7a3b1e` | ceramic insulator glaze |
| Accent 2 | `#d9541e` | rubber gauntlets |
| Signal | `#3a7bff` | charge: taut electric-blue lines, glow inside the insulators |
| Skin | `#6e4529` | |

## Silhouette keys
1. **Crossarm across the shoulders with an insulator string hanging from each end** — a wide T over his shoulders, like the top of a pylon.
2. **Hard hat with a full brim.**
3. **Flared gauntlet cuffs** and boot gaffs; wide stance with hands open.

## Power
He stores charge in small pylon stakes he drives into the floor and fires between them. Charge is **straight, taut, humming lines** of blue-white (like a live wire, never a jagged bolt), with a heat shimmer and a high whine. The insulator discs glow from inside as he charges, one disc per level; a blue glow shows through the jacket at his chest, and the hair at his temples and his moustache bristle.

## Idle stance
Feet wide, hands open at his sides, palms down, fingers spread; a faint line of charge runs from each hand to the floor. He sways slightly like a man still on a pole in wind.

## Damage
- 66%: hard hat cracked across the brim; one insulator disc chipped.
- 33%: an insulator disc broken in half (string stays); jacket scorched; the Lichtenberg scar glows faintly.

## Not to be confused with
Lightning heroes: **no lightning bolts** anywhere — not on the costume, not in the effects. No star masks, no visor helmets. He is a utility worker.

```json
{
  "id": "breaker_nine", "height_cm": 188, "height": 188, "sex": "male", "age": 36,
  "build": {"muscle": 0.6, "fat": 0.15, "shoulders": 1.12, "chest": 1.0, "waist": 0.92, "hips": 0.96, "arms": 1.05, "legs": 1.02, "neck": 1.0, "hands": 1.12, "leg_length": 1.04, "mass": 1.0, "limbs": 1.05, "heads": 8.2},
  "skin": {"tone": "#6e4529", "undertone": "warm", "freckles": 0, "age_lines": 0.25, "spec": "high",
           "marks": [{"what": "hat-band sweat line", "where": "forehead"}],
           "scars": [{"where": "left side of neck to collarbone, Lichtenberg fern pattern", "len_cm": 18, "color": "#a07a62"}]},
  "face": {"shape": "long", "cheekbones": 0.75, "jaw": 0.35, "chin": -0.1, "brow_ridge": 0.4,
           "nose": {"width": 1.0, "length": 1.1, "bridge": 0.7, "tip": 1.0}, "lips": {"full": 1.0, "width": 1.0},
           "eyes": {"color": "#2b170c", "size": 1.0, "tilt_deg": 0, "lids": "crease", "depth": 0.7},
           "brows": {"color": "#0e0a08", "thickness": 0.85, "arch": 0.2, "joined": 0.3}, "ears": 1.0, "adams_apple": 0.6},
  "hair": {"style": "short neat black hair", "length_cm": 4, "color": "#0e0a08", "texture": "wavy", "grey": 0.05,
           "facial": {"style": "thick well-kept moustache, no beard", "length_cm": 1.5, "color": "#0e0a08"}},
  "costume": [
    {"piece": "hard hat", "covers": ["head"], "material": "rubber", "color": "#f2c200", "notes": "full brim, scuffed, headlamp clip"},
    {"piece": "insulated jacket", "covers": ["torso", "upper_arms", "forearms"], "material": "cloth nylon", "color": "#1d1d1f", "notes": "yellow #f2c200 panels, silver reflective tape, high collar"},
    {"piece": "bib trousers", "covers": ["legs"], "material": "cloth nylon", "color": "#1d1d1f"},
    {"piece": "lineman's gauntlets", "covers": ["hands", "forearms"], "material": "rubber", "color": "#d9541e", "notes": "flared cuffs to mid-forearm, leather protectors over"},
    {"piece": "tool belt", "material": "leather", "color": "#3a2a1e", "notes": "pouches both hips"},
    {"piece": "boots + climbing gaffs", "covers": ["feet"], "material": "leather + metal steel", "color": "#2a2420", "notes": "spike below the inner instep"}
  ],
  "props": [
    {"piece": "crossarm", "material": "metal steel", "color": "#8e9497", "size_cm": [70, 6, 6], "notes": "galvanised, on a mast stub strapped to the back, behind the neck"},
    {"piece": "insulator strings x2", "material": "ceramic", "color": "#7a3b1e", "size_cm": [13, 30, 13], "notes": "4 bell discs each, glossy glaze, white chipped edges, steel ring at the end; glow #3a7bff when charged"},
    {"piece": "pylon stakes", "material": "metal steel + ceramic", "color": "#8e9497", "size_cm": [6, 26, 6], "notes": "planted in the floor by specials"}
  ],
  "palette": ["#1d1d1f", "#f2c200", "#7a3b1e", "#3a7bff", "#6e4529", "#d9541e"],
  "outline": ["crossarm across shoulders, insulator string hanging from each end", "hard hat with full brim", "flared gauntlet cuffs, boot gaffs, wide open-handed stance"]
}
```
