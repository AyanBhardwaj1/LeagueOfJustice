# Kiln — Marisol Vega

**165 cm · 39 · she/her · 7.2 heads · Hollowglass · home stage Forest of Glass**
Glass artist with furnace heat in her hands.

**At a glance:** a short, powerful Mexican glassblower in a leather heat apron whose hem is fused with glass shards, bandana and goggles, swinging a long steel blowpipe with a glowing gather of molten glass on the end.

## Build
Compact and strong: broad shoulders, thick upper back, **heavy forearms** (bigger than her calves), a solid waist and wide hips, strong legs, low centre of gravity. Real body fat; she is built like someone who lifts 10 kg of glass on a pole all day. About 78 kg.

## Face
- **Structure:** round-to-square face, wide cheekbones, a strong short nose with a rounded tip, full lips, a dimpled chin.
- **Skin:** medium brown, warm undertone (`#a8714f`), flushed at the cheeks and forehead from furnace heat; tiny burn spots on the backs of the hands and the chin; laugh lines.
- **Eyes:** dark brown (`#3a2312`), large, with a visible crease and thick dark lashes; the whites a little red from heat.
- **Brows:** thick, dark, slightly singed at the outer ends (shorter, uneven).
- **Hair:** black, thick, wavy, tied up under a **red bandana knotted at the back**, two tails of the knot sticking out; loose curls escaping at the nape and temples. Welding **goggles pushed up** on the bandana.
- **Forearms:** **scarred** — old shiny burn scars and fine white cuts from glass, more on the left.
- **Expressions:** *effort* — cheeks puffed (as if blowing), eyes narrowed; *pain* — a hiss and a curse, shakes the hand; *contempt* — tongue against the cheek, raised brow; *triumph* — loud laugh, head back.

## Costume A — "Furnace" (signature)
- **Heat apron**: thick tan leather bib apron (`#8a5a32`) from the chest to the shins, scorched dark, covered with **fused glass shards in every colour overlapping like scales** that clink when she moves; at the **hem** they stick out in a jagged glittering edge.
- Charcoal work shirt with sleeves rolled above the elbows (bunched rolls).
- Dark canvas trousers, leather spats over steel-toe boots.
- **Blowpipe**: 150 cm stainless steel tube with a brass mouthpiece and a wooden grip sleeve, a gather of **molten glass** glowing on the end.
- One leather glove on the right hand, the left bare.

## Costume B — "Cooled"
Pale blue-grey apron and shirt; the shards on the hem cold blue-green glass; the gather on the pipe clear and cold, not glowing.

## Costume C — "Hollowglass Fiesta" (earned)
Embroidered black apron with coloured glass beadwork, a marigold bandana, the pipe wrapped with ribbons.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#8a5a32` | leather apron |
| Secondary | `#2e2c2b` | shirt, trousers |
| Accent | `#c0392b` | bandana |
| Accent 2 | `#b8c0c4` | steel pipe |
| Signal | `#ff6a14` | molten glass (molten stance); `#a9e7e0` cooled glass (cooled stance) |
| Skin | `#a8714f` | |

## Silhouette keys
1. **Long blowpipe held across the body with a glowing ball on the end** — horizontal-to-diagonal, forward-low.
2. **Apron to the shins with a jagged shard hem.**
3. **Short, wide stance**, bandana knot tails and goggles on the head.

## Power
Two stances; her scarred forearms glow orange from inside in molten stance and frost pale blue-white in cooled stance. **Molten**: the gather glows orange-white, drips, stretches into long hot ropes (long reach); heat haze and a soft orange light on her face from below. **Cooled**: everything she shapes turns to clear blue-green glass that shatters on contact into real shards (bubbles and seeds inside, thick green edges).

## Idle stance
Feet wide, weight back, the pipe held in both hands and **slowly turning** (as you must, or the glass sags). The gather drips once every few seconds.

## Damage
- 66%: shards break off the apron hem (it stays jagged); a sleeve roll comes down.
- 33%: goggles strap snapped, goggles hanging at the neck; a fresh burn on the forearm; the bandana slips, curls fall out.

## Not to be confused with
Fire heroes with flaming bodies or heads. She never burns; the heat stays in the glass. No flame costume, no fire emblem.

```json
{
  "id": "kiln", "height_cm": 165, "height": 165, "sex": "female", "age": 39,
  "build": {"muscle": 0.65, "fat": 0.4, "shoulders": 1.1, "chest": 1.1, "waist": 1.08, "hips": 1.12, "arms": 1.2, "legs": 1.12, "neck": 1.1, "hands": 1.08, "leg_length": 0.95, "mass": 1.25, "limbs": 0.97, "heads": 7.2},
  "skin": {"tone": "#a8714f", "undertone": "warm", "freckles": 0, "age_lines": 0.3, "spec": "medium", "flush": 0.5,
           "marks": [{"what": "tiny burn spots", "where": "backs of hands, chin"}],
           "scars": [{"where": "left forearm, shiny burn scars", "len_cm": 9}, {"where": "both forearms, fine white glass cuts", "count": 12}]},
  "face": {"shape": "round", "cheekbones": 0.6, "jaw": 0.5, "chin": 0.3, "brow_ridge": 0.2,
           "nose": {"width": 1.15, "length": 0.9, "bridge": 0.2, "tip": 1.2}, "lips": {"full": 1.25, "width": 1.05},
           "eyes": {"color": "#3a2312", "size": 1.08, "tilt_deg": 0, "lids": "crease", "lashes": 1.2},
           "brows": {"color": "#140c08", "thickness": 0.85, "arch": 0.3, "singed": "outer ends"}, "ears": 1.0, "chin_dimple": true},
  "hair": {"style": "thick wavy black hair tied up under a bandana knotted at the back, curls escaping", "length_cm": 50, "color": "#120c0a", "texture": "wavy", "grey": 0.05},
  "costume": [
    {"piece": "bib heat apron", "covers": ["torso", "legs"], "material": "leather", "color": "#8a5a32", "notes": "chest to shins, scorched front, hem fused with glass shards (amber, green, clear)"},
    {"piece": "work shirt", "covers": ["torso", "upper_arms"], "material": "cloth", "color": "#2e2c2b", "notes": "sleeves rolled above the elbow"},
    {"piece": "trousers", "covers": ["legs"], "material": "cloth", "color": "#2e2c2b"},
    {"piece": "spats + boots", "covers": ["feet"], "material": "leather", "color": "#3a2a1e"},
    {"piece": "bandana", "covers": ["head"], "material": "cloth", "color": "#c0392b", "notes": "knot at back with two tails"},
    {"piece": "goggles", "material": "metal brass + glass", "color": "#6a5a3a", "notes": "pushed up on the bandana"},
    {"piece": "glove", "covers": ["hands"], "material": "leather", "color": "#a07a52", "notes": "right hand only"}
  ],
  "props": [
    {"piece": "blowpipe", "material": "metal steel", "color": "#b8c0c4", "size_cm": [3, 150, 3], "notes": "brass mouthpiece, wooden grip sleeve"},
    {"piece": "glass gather", "material": "glass", "color": "#ff6a14", "size_cm": [20, 17, 17], "notes": "emissive in molten stance, clear blue-green #a9e7e0 cooled"}
  ],
  "palette": ["#8a5a32", "#2e2c2b", "#c0392b", "#ff6a14", "#a8714f", "#a9e7e0"],
  "outline": ["long blowpipe with a glowing ball, forward-low", "apron to shins with jagged shard hem", "short wide stance, bandana knot tails, goggles"]
}
```
