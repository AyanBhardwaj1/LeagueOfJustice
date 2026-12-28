# Tin Prophet

**222 cm · 212 years · it · 7.4 heads · Orison · home stage Bronze Cathedral**
Church automaton that woke up the night the oath broke.

**At a glance:** a towering bronze-and-tin church automaton with a faceless head ringed by a monstrance sunburst halo, a chest cast like a bell with a round rose boss at its heart, long tabards hanging front and back, spindly jointed legs on stone-plinth feet — one arm ending in many-jointed fingers, the other in a bell for a fist.

## Build
Mechanical, not human: 222 cm, top-heavy. A massive **bell-cast chest** (bronze, the shape of an inverted bell from shoulders to waist), a narrow **waist of segmented rings**, **spindly legs** of tin-plated rods with **disc knees**, feet set into **square plinths** it was bolted to for two centuries. Arms are long and interchangeable at the shoulder socket. About 380 kg; every step shakes the floor.

## Face
- **No face.** The head is a smooth tin oval, slightly tilted, dented and hand-polished by two hundred years of worshippers' touch (the polish is brighter where people touched it: the "cheek", the "brow").
- A thin vertical seam runs down the front, where an old face plate was removed; a few rivets.
- **Halo**: behind the head, a **monstrance sunburst** — 24 straight and wavy bronze rays alternating, set on a ring, gilt rubbed off to bronze on the edges.
- Expression is all in the tilt of the head and the halo: *effort* — head bowed, rays shiver; *pain* — the bell chest rings a cracked note, head jerks; *contempt* — it turns its face slowly away; *triumph* — the rays fan out and the chest rings a full chord.

## Construction (in place of costume)
- **Bell chest** in dark bronze (`#6e4a2a`), enamelled in faded blue and gold that is worn through to metal wherever people touched it for luck; green verdigris in the hollows, cast inscriptions around the rim; the **rose boss** at the sternum is a round **stained-glass rose window** (30 cm, pierced tracery) with Orison's gold strand glowing behind it.
- A brass hand bell on its hip.
- **Tabards**: front and back, long panels of heavy embroidered cloth (faded crimson `#7a2a2a` with tarnished gold thread) hanging from the chest rim to the shins, frayed, wax-spotted.
- **Waist rings**: seven stacked tin rings that let it bend and turn.
- **Legs**: tin-plated rods (`#a8a8a0`), disc knees, square stone plinths (`#8a8478`) as feet with the old iron bolts still in them.
- **Arms** (swappable, it changes them mid-fight):
  - **Left (default): the blessing hand** — long tin fingers with many joints (each finger five segments), open.
  - **Right (default): the bell fist** — a small cast bronze bell (40 cm) mounted as a fist, clapper inside.
  - Spare arms hang folded from hooks on the waist rings: bell-hammer arms, lamplighter's arms, a mason's trowel arm, long carrying arms.

## Costume B — "Lenten"
Tabards in violet with silver thread; halo rays darkened; the polish dull.

## Costume C — "The Night It Woke" (story)
No tabards; scorch marks on the bronze, the halo bent on one side, wax drips frozen down its chest.

## Palette (A)
| Role | Hex | Where |
|---|---|---|
| Base | `#6e4a2a` | bronze bell chest, halo |
| Secondary | `#a8a8a0` | tin head, legs, fingers |
| Accent | `#7a2a2a` | crimson tabards |
| Accent 2 | `#4f8a72` | verdigris |
| Signal | `#a8804a` | bell bronze: shock rings of struck bells, the glow in the rose boss |
| Skin | — | (none; tin `#a8a8a0`) |

## Silhouette keys
1. **Monstrance sunburst halo** round a smooth faceless head.
2. **Bell chest and segmented waist on spindly disc-kneed legs and plinth feet** — top-heavy.
3. **Mismatched arms**: many-jointed fingers on one side, a bell fist on the other; **tabards** front and back.

## Power
Arm swapper. It unscrews an arm at the shoulder and fits another from the kit (a short, visible mechanical swap: clank, ratchet, steam). Each arm has its own moves. Struck, the bell chest rings — visible **bronze shock rings** spread, dust falls from the stage ceiling. The rose boss glows warm bronze as meter fills.

## Idle stance
Very upright, top-heavy, almost still; the faceless head tilted a few degrees as if listening; the many-jointed fingers slowly curl and uncurl, one joint at a time. A soft ticking. The halo rays shiver slightly.

## Damage
- 66%: a tabard torn half off; a halo ray snapped.
- 33%: a crack across the bell chest (it rings out of tune); a dent in the head; wax and oil leaking from the waist rings.

## Not to be confused with
Clockwork knights, halo-wearing angel robots, the tin man of Oz, and giant mech suits. **No face, no glowing eyes, no armour plates, no funnel hat** — a church relic: bell, monstrance, plinth.

```json
{
 "id": "tin_prophet",
 "height_cm": 222,
 "height": 222,
 "sex": "none",
 "age": 212,
 "pronouns": "it",
 "body_type": "automaton",
 "build": {
  "muscle": 0.0,
  "fat": 0.0,
  "shoulders": 1.5,
  "chest": 1.7,
  "waist": 0.6,
  "hips": 0.85,
  "arms": 0.7,
  "legs": 0.55,
  "neck": 0.6,
  "hands": 1.2,
  "leg_length": 1.0,
  "mass": 3.2,
  "limbs": 1.04,
  "heads": 7.4,
  "parts": {
   "chest": "inverted bronze bell shoulders to waist",
   "waist": "7 stacked tin rings",
   "legs": "tin-plated rods, disc knees",
   "feet": "square stone plinths with iron bolts"
  }
 },
 "skin": {
  "tone": "#a8a8a0",
  "undertone": "metal",
  "freckles": 0,
  "age_lines": 0,
  "spec": "high",
  "marks": [
   {
    "what": "touch-polish brighter patches",
    "where": "head 'cheek' and 'brow'"
   },
   {
    "what": "verdigris",
    "where": "chest hollows",
    "color": "#4f8a72"
   }
  ]
 },
 "face": {
  "shape": "smooth tin oval, no features",
  "cheekbones": 0,
  "jaw": 0,
  "chin": 0,
  "brow_ridge": 0,
  "nose": null,
  "lips": null,
  "eyes": null,
  "brows": null,
  "ears": null,
  "details": "thin vertical seam down the front, a few rivets, dents"
 },
 "hair": null,
 "costume": [
  {
   "piece": "bell chest",
   "covers": [
    "torso"
   ],
   "material": "metal bronze",
   "color": "#6e4a2a",
   "notes": "enamelled faded blue #4a6a9a and gold, worn through to bronze where people touched it for luck; verdigris in the hollows; stained-glass rose window 30 cm at the sternum with Orison's gold strand glowing behind it"
  },
  {
   "piece": "tabards front + back",
   "covers": [
    "torso",
    "legs"
   ],
   "material": "cloth velvet",
   "color": "#7a2a2a",
   "notes": "chest rim to shins, tarnished gold thread #a08a4a, frayed, wax spots (lag 5)"
  },
  {
   "piece": "waist rings",
   "covers": [
    "torso"
   ],
   "material": "metal steel",
   "color": "#a8a8a0",
   "notes": "tin, 7 rings"
  },
  {
   "piece": "legs",
   "covers": [
    "legs"
   ],
   "material": "metal steel",
   "color": "#a8a8a0",
   "notes": "rods, disc knees"
  },
  {
   "piece": "plinth feet",
   "covers": [
    "feet"
   ],
   "material": "stone",
   "color": "#8a8478",
   "notes": "square, old iron bolts"
  }
 ],
 "props": [
  {
   "piece": "monstrance halo",
   "material": "metal bronze",
   "color": "#6e4a2a",
   "size_cm": [
    90,
    90,
    3
   ],
   "notes": "24 alternating straight and wavy rays on a ring behind the head, gilt rubbed to bronze"
  },
  {
   "piece": "blessing hand (left default)",
   "material": "metal steel",
   "color": "#a8a8a0",
   "size_cm": [
    18,
    34,
    6
   ],
   "notes": "long tin fingers, 5 segments each"
  },
  {
   "piece": "bell fist (right default)",
   "material": "metal bronze",
   "color": "#6e4a2a",
   "size_cm": [
    36,
    40,
    36
   ],
   "notes": "cast bell, clapper inside"
  },
  {
   "piece": "arm kit",
   "material": "metal bronze",
   "notes": "censer on chain, candle-branch, processional cross-staff"
  },
  {
   "piece": "brass hand bell",
   "material": "metal brass",
   "color": "#b08a3c",
   "size_cm": [
    10,
    16,
    10
   ],
   "notes": "on its hip"
  },
  {
   "piece": "spare-arm hooks",
   "material": "metal steel",
   "color": "#a8a8a0",
   "notes": "spare arms hang from hooks on the waist rings, folded down"
  }
 ],
 "palette": [
  "#6e4a2a",
  "#a8a8a0",
  "#7a2a2a",
  "#a8804a",
  "#a8a8a0",
  "#4f8a72"
 ],
 "outline": [
  "monstrance sunburst halo round a faceless head",
  "bell chest and segmented waist on spindly disc-kneed legs and plinth feet",
  "mismatched arms (jointed fingers / bell fist), tabards front and back"
 ]
}
```
