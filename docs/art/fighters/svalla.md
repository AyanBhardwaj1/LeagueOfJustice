# Svalla — Svala Einarsdóttir

**169 cm · 35 · she/her · 7.5 heads · Rimeholt · home stage Glacier Station**
Frost elemental: a glacier scientist who grows ice armour, with the ice listening to her.

**At a glance:** an Icelandic glaciologist in a rust-orange parka with a fur ruff, clear ice armour grown in faceted plates over her shoulders and down her front forearm, one long auburn rope braid swinging out behind her, an ice axe in her hand, crampons on her boots, ice spikes breaking out of the floor ahead of her.

## Build
Wiry and strong: shoulders and back from hauling sledges, strong thighs and calves. Wide hands, short nails. About 62 kg. The parka doubles her width.

## Face
- **Structure:** broad face, wide cheekbones, a small upturned nose, a wide mouth with thin lips, a strong rounded jaw.
- **Skin:** very fair, cool-pink undertone (`#f0d2c4`), **windburn** across the cheeks and nose (raw pink), peeling skin on the nose bridge, many freckles, white sunglasses tan round the eyes, chapped lips.
- **Eyes:** pale blue-grey (`#9fb2bd`), crease, crow's feet from squinting at snow-glare; frost on the lashes outdoors.
- **Brows:** auburn, thick, straight.
- **Hair:** **auburn** (`#8a3a1e`), very long, worked into **one thick rope braid** (two strands twisted, 70 cm) that hangs down her back and flicks out when she moves; wisps frozen at the temples.
- **Expressions:** *effort* — breath steams, teeth set, eyes narrowed; *pain* — a sharp gasp and a laugh; *contempt* — raises one brow and writes something in her field notebook; *triumph* — pulls the hood up and grins.

## Costume A — "Field season" (signature)
- **Puffy quilted parka** (`#b0482a`, rust-orange) in down-filled ripstop, horizontal baffles, hip length; **hood pushed back** with a thick **fur ruff** (synthetic, grey-brown) standing round the neck.
- Open at the front, the parka shows a heavy cream-and-grey knitted jumper in a Rimeholt yoke pattern.
- A brass **field instrument** on a strap — like a sextant crossed with a stethoscope — that she listens to the ice with.
- Charcoal ski trousers with reinforced knees; insulated boots with **steel crampons** strapped on (front points sticking out).
- **Ice axe** with a steel pick and adze and a blue rubber grip, on a leash at the wrist.
- Thick knit mittens hanging on cords from the cuffs; a sampling tube holster on the hip.

## Costume B — "Whiteout"
White parka with a grey ruff, black trousers, the braid tucked into the hood.

## Costume C — "Under the ice" (story)
A dark blue dry-suit with a thermal hood down, ice crystals growing along the seams, the axe rimed white.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#b0482a` | parka |
| Secondary | `#2e3134` | trousers, boots |
| Accent | `#8a7a68` | fur ruff |
| Accent 2 | `#b8c0c6` | ice axe, crampons |
| Signal | `#a0eaff` | pale glacier ice: floor ice, frost, ice growth |
| Skin | `#f0d2c4` | |

## Silhouette keys
1. **Faceted ice armour**: a crystal pauldron of spikes on the shoulders and a crystal gauntlet on the front forearm.
2. **One long rope braid** flicking out behind; a fur ruff at the collar.
3. **Ice spikes breaking out of the floor ahead of her**, an ice axe in the back hand and crampon points.

## Power
The ice listens to her. **Ice armour** grows in clear blue plates over the parka's shoulders and down her forearms, cracking and re-forming as she fights; heavy hits chip it and it grows back. Ice spikes break up out of the floor, and sheets of ice spread from her axe with real structure (clear blue-white with trapped bubbles, white fracture planes, a dusting of snow), slippery for both fighters. Frost spreads from her boots and fingertips like fern leaves; frost beads form on her braid and ruff when she charges.

## Idle stance
Knees bent, weight forward on the crampons, the ice axe low in the back hand, the armoured front hand open toward you with frost lifting off it; the ice plates on her shoulders creak and re-form.

## Damage
- 66%: a parka baffle torn, down puffing out; a crampon strap loose.
- 33%: the ruff matted, the braid half undone at the end; a cut on the chin frozen in a red line.

## Not to be confused with
The famous frost heroes and villains: **no blue skin or ice-statue body, no white hair with blue lips, no ice slide under the feet as a trademark, no snowflake emblem, no crown or tiara of ice.** Her skin stays her own; the ice is armour she grows over a parka, and she is a scientist with an ice axe and a braid.
```json
{
 "id": "svalla",
 "height_cm": 169,
 "height": 169,
 "sex": "female",
 "age": 35,
 "build": {
  "muscle": 0.55,
  "fat": 0.22,
  "shoulders": 1.04,
  "chest": 1.0,
  "waist": 1.02,
  "hips": 1.04,
  "arms": 1.02,
  "legs": 1.06,
  "neck": 1.02,
  "hands": 1.08,
  "leg_length": 0.98,
  "mass": 0.95,
  "limbs": 0.99,
  "heads": 7.5
 },
 "skin": {
  "tone": "#f0d2c4",
  "undertone": "cool-pink",
  "freckles": 0.7,
  "age_lines": 0.25,
  "spec": "low",
  "redness": 0.65,
  "marks": [
   {
    "what": "windburn",
    "where": "cheeks and nose"
   },
   {
    "what": "peeling skin",
    "where": "nose bridge"
   },
   {
    "what": "sunglasses tan",
    "where": "round the eyes"
   }
  ]
 },
 "face": {
  "shape": "broad",
  "cheekbones": 0.7,
  "jaw": 0.4,
  "chin": 0.1,
  "brow_ridge": 0.2,
  "nose": {
   "width": 0.95,
   "length": 0.85,
   "bridge": 0.3,
   "tip": 0.9,
   "upturned": 0.4
  },
  "lips": {
   "full": 0.7,
   "width": 1.12
  },
  "eyes": {
   "color": "#9fb2bd",
   "size": 0.95,
   "tilt_deg": 0,
   "lids": "crease",
   "squint": 0.3
  },
  "brows": {
   "color": "#7a3418",
   "thickness": 0.7,
   "arch": 0.1
  },
  "ears": 1.0
 },
 "hair": {
  "style": "one thick two-strand rope braid down the back, wisps at the temples",
  "length_cm": 70,
  "color": "#8a3a1e",
  "texture": "straight",
  "grey": 0,
  "braid": {
   "type": "rope",
   "length_cm": 70,
   "physics": "hangs, flicks out with motion (lag 7)"
  }
 },
 "costume": [
  {
   "piece": "quilted parka",
   "covers": [
    "torso",
    "upper_arms",
    "forearms"
   ],
   "material": "cloth nylon",
   "color": "#b0482a",
   "notes": "down-filled ripstop, horizontal baffles, hip length, doubles torso width"
  },
  {
   "piece": "hood with fur ruff",
   "covers": [
    "neck"
   ],
   "material": "cloth + fur",
   "color": "#8a7a68",
   "notes": "hood pushed back, synthetic ruff stands round the neck"
  },
  {
   "piece": "softshell trousers",
   "covers": [
    "legs"
   ],
   "material": "cloth",
   "color": "#2e3134",
   "notes": "reinforced knees"
  },
  {
   "piece": "insulated boots + crampons",
   "covers": [
    "feet"
   ],
   "material": "rubber + metal steel",
   "color": "#2e3134",
   "notes": "steel front points"
  },
  {
   "piece": "mittens on cords",
   "material": "knit",
   "color": "#d8d0c4",
   "notes": "hang from the cuffs"
  },
  {
   "piece": "knitted jumper",
   "covers": [
    "torso",
    "neck"
   ],
   "material": "knit",
   "color": "#ddd6c8",
   "notes": "heavy cream-and-grey wool, Rimeholt yoke pattern #6a6e72, shows at the open parka front"
  },
  {
   "piece": "ice armour",
   "covers": [
    "upper_arms",
    "forearms",
    "legs"
   ],
   "material": "ice",
   "color": "#c8f2ff",
   "notes": "grown over the parka: faceted crystal pauldrons on both shoulders, a gauntlet on the front forearm, shin plates; clear with bubbles and white fracture planes; regrows"
  }
 ],
 "props": [
  {
   "piece": "ice axe",
   "material": "metal steel",
   "color": "#b8c0c6",
   "size_cm": [
    28,
    60,
    3
   ],
   "notes": "pick and adze, blue rubber grip #2a5aa0, wrist leash"
  },
  {
   "piece": "sampling tube holster",
   "material": "cloth nylon",
   "color": "#2e3134",
   "size_cm": [
    6,
    30,
    6
   ]
  },
  {
   "piece": "frost beads",
   "material": "fx ice",
   "color": "#a0eaff",
   "notes": "form on braid and ruff when charging"
  },
  {
   "piece": "field instrument",
   "material": "metal brass",
   "color": "#b08a3c",
   "size_cm": [
    18,
    14,
    8
   ],
   "notes": "like a sextant crossed with a stethoscope, on a strap; she listens to the ice with it"
  }
 ],
 "palette": [
  "#b0482a",
  "#2e3134",
  "#8a7a68",
  "#a0eaff",
  "#f0d2c4",
  "#b8c0c6"
 ],
 "outline": [
  "faceted ice armour: crystal pauldron spikes on the shoulders, crystal gauntlet on the front forearm",
  "one long rope braid flicking out behind, fur ruff",
  "ice spikes breaking out of the floor ahead, ice axe and crampons"
 ],
 "fx": "ice armour: clear faceted plates tinted #a0eaff, crack and re-form; floor ice with bubbles and white fracture planes; ice spikes from the floor; frost ferns from boots and fingertips"
}
```
