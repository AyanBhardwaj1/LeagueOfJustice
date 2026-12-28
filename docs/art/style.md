# League of Justice — character look

Owner: **art** (character art director). Reader: `chartech` (bodies, faces, hair, shaders), `render`, `combat` (silhouettes vs. hit boxes), `stages` (backgrounds behind fighters), `ui` (portraits, select screen).

One sentence: **real people, photographed at the size of legends.** Anatomy, skin, hair and materials are lifelike; only scale, light, colour and outline are pushed to comic-book size. The surface is never stylised. If a frame of our game could be mistaken for a painted toy, a plastic figure or a cel-shaded cartoon, it is wrong.

---

## 1. Bodies

**Proportion.** Comic-book scale means 7.5–8.5 heads tall (each sheet gives its own count), long legs, heads slightly small for the body. It does **not** mean one hero template. Every body is built from real anatomy:

- Bone first: clavicles visible where the neck meets the chest, the acromion as a small bump on top of the shoulder, the iliac crest at the hip, kneecaps, ankle bones (inner higher than outer), the seventh cervical vertebra at the back of the neck.
- **The deltoid wraps into the arm.** It is a cap that inserts halfway down the outside of the upper arm, not a ball on a stick. Its front edge runs into the chest muscle; the back edge disappears under the shoulder blade. This is where puppets go wrong first.
- The **trapezius slopes** from the skull to the outer collarbone. No horizontal shoulder shelf. When the arm goes up, the shoulder blade rotates and the trapezius bunches.
- The **neck** is a cylinder that leans forward from the back, never a post on top of the torso. Sternocleidomastoid ridges run from behind the ear to the notch between the collarbones and stand out when the head turns or the fighter strains.
- Real body fat in real places: Drydock and Gravel Saint carry it on the belly and back; Velvet Hammer has the softened waist of 58; Caber's strength is a barrel, not a bodybuilder's taper. Women are not drawn as hourglass caricatures; breasts sit under the costume with weight and are bound by what they wear (harness, parka, bodice).
- Hands are 10–11% of height, fingers taper, knuckles are lumps, palms have pads. A fist has the thumb on the outside, wrapped over the middle bones of the first two fingers. Every sheet says what the hands do.
- Feet: arches, toes that grip, weight shown by a slightly spread sole.

**Muscle tone** follows each life: a diver's swimmer's back, a lineman's forearms, a drummer's wiry wrists, a boxer's thick neck and sloped trapezius, a glass artist's scarred, heavy forearms. Strength is shown in the places the job uses.

**Body mechanics** (with `combat` and `render`): weight shifts before a punch; hips lead, feet stay planted, spine and shoulders follow, the head arrives last; cloth and hair arrive later still. Secondary-motion lag by weight, in frames at 60 Hz:

| Material | Lag | Overshoot |
|---|---|---|
| Hair (short) | 2 | small |
| Hair (long, braid) | 4–6 | medium, swings back once |
| Silk, gown fabric | 3 | large, slow settle |
| Wool coat, tartan | 4 | medium |
| Leather apron, heavy coat | 5 | small |
| Chain, hook, beads, reliquary | 6–8 | pendulum, two swings |
| Rigid props (tank, frame, wings) | 0 (skinned to bone) | — |

---

## 2. Faces

**Structure before surface.** Each sheet defines bone: brow ridge, cheekbones, jaw angle, chin, nose bridge. Two faces with the same skull and different skin look like siblings. We have 24 different skulls.

**Skin.**
- Pores scale by region: biggest on nose and inner cheeks, medium on forehead and chin, finest on eyelids and under the eyes. Skin has fine wrinkles that cross at angles (cross-hatch), not just pores.
- Subsurface: light passes through ears, nostril wings, fingertips and the lips; those warm to red-orange in back light.
- Specular is broken up by pores and oil: shinier on the forehead, nose and upper lip; matte on cheeks. Sweat raises it during the match (section 5).
- **Dark skin is never grey.** Melanin-rich skin has warm red-orange undertones, a strong and sharp specular (often a cool blue-white sheen in rim light) and stays rich in the shadows. Light skin shows blue veins at temples and wrists and redness on nose, ears, knuckles, elbows. Olive skin has a green-gold undertone. Each sheet gives tone and undertone.
- Age is skin: crow's feet, nasolabial folds, forehead lines, looser jaw skin, age spots, thinner lips. The 58-, 71- and 51-year-olds look their age and are handsome with it.
- Vellus hair (peach fuzz) on cheeks and jaw, visible in rim light. Stubble is individual dots under the skin, not a grey paint layer.

**Eyes are what makes a face alive.** The dead stare comes from five mistakes; we forbid all five:
1. **Sclera is not white.** Slightly warm off-white, pinker at the corners, with faint vessels.
2. **The eyeball is wet.** A thin tear line (meniscus) along the lower lid catches light; the pink caruncle sits in the inner corner.
3. **The upper lid shadows the eyeball.** A soft occlusion band under the upper lid and lashes. Without it eyes glow and look pasted on.
4. **The cornea bulges.** The iris sits behind a clear dome: highlight on the dome, not on the iris, and the iris has depth, a dark limbal ring and fibres that radiate from the pupil.
5. **Eyes move.** They converge on the opponent, make small saccades every 0.5–2 s, blink every 2–6 s (faster under stress), the lids follow the iris up and down, pupils change with light and with effort.

**Brows** are individual hairs with a flow (up at the inner end, sideways along the top), never a painted strip. **Lashes**: upper longer and clumped in groups, lower short and sparse. **Lips**: vertical lines, moist sheen on the lower lip, a defined edge (vermilion border) that softens at the corners. **Teeth** are ivory, translucent at the edges, gums visible when the mouth opens in effort.

**Expression range** (every face, every sheet says how): *effort* (brows down and together, nostrils flare, lips pull back over clenched teeth, neck tendons out), *pain* (inner brows up, eyes squeezed, mouth open and square), *contempt* (one lip corner up and back, lids lowered, chin raised), *triumph* (cheeks up, crow's feet, open mouth or a closed grin — the sheets say which).

---

## 3. Hair

- Hair is strands grouped in clumps, with flyaways at the edges and a slight frizz halo in back light.
- **The hairline is a gradient**: vellus at the forehead, then fine short hairs, then full density 1–2 cm back. Never a hard helmet edge. Temples recede in a curve; widow's peaks only where a sheet says so.
- Type is real: straight, wavy, curly, coily (Meridian's coils, Carillon's curls and Bramble's puffs are three different coil sizes), with matching volume and shine (coily hair has a soft sheen, not a mirror gloss). Braids have structure: each section crosses over, and loose hairs escape.
- Dark hair shows warm red-brown in highlights; grey hair is a mix of white, grey and original colour, not a flat silver; wet hair (Meridian, Ossuary) clumps, darkens and shines.
- Facial hair grows in its real directions (down on cheeks, outward on the chin, the moustache from the middle outwards).

---

## 4. Materials

Nothing is plastic. Plastic is: one colour, one even gloss, no microdetail, no wear. Every surface gets colour variation, roughness variation from wear, a micro-normal, and dirt where hands and ground reach it.

| Material | How it must read |
|---|---|
| **Leather** | Creases at bends that stay; edges and high points scuffed lighter; stitching; low gloss with a soft sheen; darker and shinier where hands and sweat touch. Old leather cracks into a fine crazed pattern. |
| **Steel** | Polished (Mirrorjack, Curfew shutters): sharp reflections, small scratches catching light. Brushed: anisotropic streaks. Painted steel (Drydock, Breaker Nine): chipped paint showing bare metal, then rust at the chips. |
| **Brass, bronze** | Warm, high-gloss where rubbed (knuckles, buckles, edges), dark brown-green patina in recesses. Bronze is redder and duller than brass. |
| **Rust** | Orange to dark brown, rough, flaking; it lives in seams, rivets, under edges and runs down in streaks. |
| **Cloth** | Weave visible in close-ups. Wool is fuzzy (soft rim halo); cotton drill is matte; nylon and ripstop are glossy with fine crinkles; silk has a sliding sheen; **velvet brightens at its edges and darkens where it faces you** (Velvet Hammer, the Regent). |
| **Neoprene** | Matte black-green with a faint fabric texture, wet sheen when Meridian's water covers it, compression creases at elbows/knees. |
| **Glass** | Edges thicker and greener; Fresnel reflection; refraction of what is behind; bubbles and seeds in hand-made glass (Kiln); clean optical glass is rare (Tin Prophet's lancet is leaded stained glass; Kiln's void glass is black and glossy). |
| **Stone / slate** | Layered and cleaved (slate breaks in flat sheets), matte, darker and shinier when wet, crisp edges with chips. |
| **Ceramic** | Insulators (Breaker Nine): thick glossy glaze, glaze pooled darker in recesses, chipped edges show white body. |
| **Paper** | Fibres, translucent in back light, folds as sharp creases with soft shading either side, grey wear on edges. |
| **Nacre (pearl)** | Iridescent pink-green shimmer that changes with view angle, layered. |
| **Enamel** | Glassy colour over metal, crazed in places, chipped to bronze at edges. |
| **Bone, wax, candle** | Bone: porous, yellow-grey, never white. Wax: subsurface, glows near the flame. |
| **Moss, fungus** | Moss is soft and absorbs light, with tiny bright tips in rim light; bracket fungus is velvety on top, pale and porous underneath. |

---

## 5. Damage during the match

Damage follows health. It never hides who the fighter is, and it is never gore: no dismemberment, no exposed bone, blood small and dark. A **Less blood** option in settings swaps cuts for scrapes and bruises.

| Health | Face | Body and costume |
|---|---|---|
| 100–67% | Sweat sheen builds on forehead, upper lip, neck; cheeks flush (on dark skin: deeper warmth and stronger sheen, not pink); hair loosens. | Dust and sweat marks; first scuffs on leather and paint. |
| 66–34% | Swelling on the side last hit (cheekbone or brow), a bruise starting (purple-red on light skin, darker and shinier on dark skin); lip split at one corner. Eye on the swollen side opens a little less. | Seams torn at shoulder or knee; one costume element damaged (each sheet says which). Power effects flicker. |
| 33–0% | Cut over one brow with a thin line of blood (or a graze with Less blood); a darkened eye; breathing visible in shoulders and open mouth. | Second element breaks; powers run ragged; posture lower, guard heavier. Nothing that defines the outline is lost. |

Damage is per side: a hit from the left marks the left of the face. Between rounds, sweat and flush stay, swelling stays, new blood stops. The **outline keys are never broken off**: a cracked shutter, yes; a missing shutter, no.

---

## 6. Light and colour

**Light.** One shadowed key light from the stage (baked direction, per stage). **One rim light per fighter**, always on, from behind and above, opposite the key. Its job is to cut the fighter out of any background:

- Rim colour is the fighter's **signal colour** pulled 50% toward white, so Meridian rims sea-green, Kiln rims warm gold, Sable Choir rims cold violet. The rim never changes with player side.
- Rim strength is set so the outline is always at least 25% brighter than the stage behind it, measured in luminance. On dark stages the rim is the main silhouette; on bright stages (Glacier Station, Paper City) the key light shadow side does that job and the rim drops.
- Skin takes the rim warmer (subsurface): a dark-skinned fighter's rim is a crisp blue-white sheen with warm red where it scatters; a pale fighter's ears glow red.

**Palette rules.** Each fighter has five colours, written in the sheet:
1. **Base** (about 60% of the surface) — usually dark to mid value.
2. **Secondary** (25%).
3. **Accent** (10%) — metal, trims.
4. **Signal** (≤5% at rest, rises during powers) — the colour of their power. It is theirs alone: no two fighters share a signal hue within 25°, unless their saturation or value differs by 0.3 or more (HSV, 0–1). Twenty-four hues cannot all sit 25° apart, so signals come in tiers: **vivid** (11 fighters, one per slot round the wheel), **pale** (tints near white: Ninefold, Carillon, Tremolo, Svalla, Ossuary, Bramble & Burr, the Regent), **muted** (Gravel Saint, Velvet Hammer, Tin Prophet), **dark/deep** (Caber's ember, Ledger's ink) and **neutral** (Mirrorjack's silver). All 24 were checked against each other by script; the table is below.
5. **Skin.**

| Tier | Fighter | Signal | H° | S | V |
|---|---|---|---|---|---|
| vivid | Redline | `#ff2a3a` | 355 | .84 | 1.0 |
| vivid | The Curfew | `#ff6a14` | 22 | .92 | 1.0 |
| vivid | Kiln | `#ffd21a` | 48 | .90 | 1.0 |
| vivid | Understory | `#b8f04a` | 80 | .69 | .94 |
| vivid | Drydock | `#2ecc40` | 127 | .77 | .80 |
| vivid | Meridian | `#5fe0c3` | 167 | .58 | .88 |
| vivid | Tangent | `#18c8ff` | 194 | .91 | 1.0 |
| vivid | Breaker Nine | `#3a7bff` | 220 | .77 | 1.0 |
| vivid | Paper Tiger | `#5038ff` | 247 | .78 | 1.0 |
| vivid | Sable Choir | `#c04dff` | 279 | .70 | 1.0 |
| vivid | Staccato | `#ff3fb8` | 322 | .75 | 1.0 |
| pale | The Regent | `#ffe7a6` | 44 | .35 | 1.0 |
| pale | Tremolo | `#d8ffc0` | 97 | .25 | 1.0 |
| pale | Carillon (glasswing) | `#c6f5dc` | 148 | .19 | .96 |
| pale | Svalla | `#a0eaff` | 193 | .37 | 1.0 |
| pale | Ninefold | `#d8c8ff` | 257 | .22 | 1.0 |
| pale | Bramble & Burr | `#f6c8f0` | 308 | .19 | .96 |
| pale | Ossuary | `#ffc8b0` | 18 | .31 | 1.0 |
| muted | Tin Prophet | `#a8804a` | 34 | .56 | .66 |
| muted | Gravel Saint | `#6e8ea8` | 207 | .35 | .66 |
| muted | Velvet Hammer | `#a0505f` | 349 | .50 | .63 |
| dark | Caber | `#a0300f` | 14 | .91 | .63 |
| dark | Ledger | `#5a1240` | 322 | .80 | .35 |
| neutral | Mirrorjack | `#dfe3e8` | — | .04 | .91 |


- **Value first.** Every fighter reads in greyscale: the face and hands separate from the costume by value, and the costume has one clearly darker and one clearly lighter mass.
- Saturation lives on the fighter, not behind them: stage mid-grounds stay at least 20% less saturated than the fighters (agreed rule for `stages`).
- **Colour-blind safety:** signal colours of the two fighters are also different in brightness, and power effects carry a shape (water rings, shutters, sparks) not only a hue.
- **Mirror match:** the second player gets the fighter's costume B; if both pick B, costume C.

**Three costumes per fighter.** A = signature (on the select screen). B = same outline, different materials and colours (often a "work" or "day" version). C = a story or earned version. **All three keep every outline key.** Costumes change colour, materials and detail; they never change the silhouette.

---

## 7. Silhouettes

Every fighter must be named from a black outline at 64 px tall. Each sheet lists **three outline keys**, in order of strength: usually one in the head/shoulder line, one in the body mass, and one prop or limb. Rules:

- Any **two** keys survive any pose, including crouch, knockdown and the far camera.
- **No two fighters share a key.** (Hard hats: Breaker Nine only. Long coats: The Curfew's oilskin with a grapple line, Ninefold's short tailored jacket, Mirrorjack's scaled frock coat. Wings: Burr only, and they are spokes. Long poles: Kiln's blowpipe slung on her back, Sable Choir's spear held level, Tremolo's fork splits at the top, Velvet Hammer's maul over the shoulder. Lines: The Curfew's rises straight from a forearm launcher, Carillon's is thrown by hand to a bell. Shields: Ledger only, a rounded-square vault door. Head ornaments: the Regent's orbiting crown, the Tin Prophet's sunburst.)
- Heights from 140 to 230 cm are themselves a key: at a glance, Bramble and Carillon are small; Caber, the Tin Prophet and the Regent are giants.
- Hit boxes follow the body, not the props that only decorate the outline (tell `combat` when a prop is big: Drydock's jib, Burr's wings, Sable Choir's spear, Velvet Hammer's maul, Ledger's door, Ossuary's blades, the Regent's sleeves).
- `docs/art/lineup.svg` (and `.png`) is the check. If anyone can name a known hero or villain from an outline there, that fighter is redrawn.

---

## 8. Originality

Before any look is final, it is checked against: costume shape, colour scheme, emblem, head shape, weapon and power effect of known heroes and villains, and of fighting-game characters. Every sheet has a **"Not to be confused with"** line naming what we steered away from and how. Things we never use: capes as a default, chest emblems, domino masks, pointed cowls, tridents, glowing-eye helmets, skull faces, lightning-bolt motifs, a flaming head, a bowler hat with a grey suit, a red beard on a giant Scot with a wooden limb.

**The re-cast (`docs/RECAST.md`).** Since the founder's re-cast, each slot plays like a famous hero *type*. We take the class of power, the fighting style and the temperament, and nothing you can see. The type is carried by **pose, prop class and effect**, never by a costume layout, colour scheme, emblem or a signature weapon's design. Rules that apply to every re-cast sheet:

| Type | Read it from | Never |
|---|---|---|
| Night detective | long coat, grapple line, smoke, a craggy face | pointed-ear cowl, cape, chest or belt emblem, yellow utility belt, grey-and-black suit |
| Stick acrobat | two sticks, crouched spring pose, flips | domino mask, chest V or bird emblem, black-and-blue suit |
| Golden hero | hovering, gold light | blond man in a gold-and-blue suit, chest emblem |
| Magnetism master | floating scrap metal, raised open hands | crested helmet, cape, red-and-purple |
| Plant controller | vines from the floor, spores | leaf bodysuit, red hair with green skin |
| Chaos trickster | gag weapon, grin, decoys | purple suit with green hair, white face paint, diamond motley, a mallet |
| Psychic | hovering, floating debris, a hand to the temple | bald man in a wheelchair, red hair with a bird emblem |
| Hellfire rider | burning chain, a heavy rider's build | flaming skull, spiked leather jacket, orange flames |
| Warrior princess | spear, bracers, war skirt, leap | tiara with a star, eagle emblem, red-blue-gold, golden lasso |
| Shield soldier | a big shield worn on the arm, military bearing | round shield with concentric rings or a star, winged helmet, red-white-blue |
| Sorcerer | portals, spell frames, floating shards | red high-collared cloak, eye amulet, orange circular mandalas |
| Rage giant | hunched mass, huge fists, veins | green skin, torn purple trousers |
| Wall-crawler | crouch, a taut line from the wrist, wall cling | web pattern, spider emblem, big white eye lenses, red-and-blue |
| Thunder god | long-hafted hammer, storm light | short square-headed hammer, winged helmet, red cape |
| Flying powerhouse | flight, a fist forward, heroic build | chest shield emblem, cape, kiss curl, red-and-blue |
| Frost | ice forming on the body and floor | white hair with blue skin, an ice-queen gown |
| Shape-shifter | a limb stretched or mid-change | blue skin with red hair, stretchy blue suit |
| Armoured genius | a powered suit, palm blasts, modules | red-gold faceplate, round chest light |
| Clawed berserker | claws, a feral crouch, wild hair | three metal blades from the knuckles, yellow-blue suit, hair in two horns |
| Speedster | afterimages, a running crouch | lightning emblem, ears with lightning wings, red cowl with yellow |
| Trick archer | bow, quiver of odd arrows, a bird | hood with a goatee, a Robin Hood hat, purple with a sunglasses look |
| Cosmic tyrant | scale, a crown of moons, a calm pose | jewelled gauntlet, purple skin with a ridged chin, stone-grey face |

**Lightning.** We never use lightning-bolt *motifs* (zigzag icons, emblems, costume prints). Lightning as a *power effect* is allowed for the thunder god and the speedster's dash. It is drawn as real discharge: branching, thin, white-hot core, gone in 2–4 frames, never a cartoon zigzag shape.

---

## 9. What the sheets give `chartech`

Each `docs/art/fighters/<id>.md` ends with one ```json block. Format (agreed with chartech): numbers are relative to an average adult of that sex, **1.0 = average**, `0` = neutral offset for face sliders (−1..1).

```jsonc
{
  "id": "meridian", "height_cm": 182, "height": 182, "sex": "female", "age": 34,
  "build": { "muscle": 0.75, "fat": 0.25, "shoulders": 1.15, "chest": 1.0, "waist": 0.95, "hips": 1.0,
             "arms": 1.05, "legs": 1.0, "neck": 1.05, "hands": 1.0, "leg_length": 1.0, "mass": 1.1, "limbs": 1.0, "heads": 8.0 },
  "skin": { "tone": "#5a3424", "undertone": "warm", "freckles": 0, "age_lines": 0.15, "scars": [{ "where": "left forearm", "len_cm": 6 }] },
  "face": { "shape": "oval", "cheekbones": 0.6, "jaw": 0.3, "chin": 0.1, "brow_ridge": 0.2,
            "nose": { "width": 1.1, "length": 1.0, "bridge": 0.4, "tip": 1.05 }, "lips": { "full": 1.2, "width": 1.0 },
            "eyes": { "color": "#3b2416", "size": 1.0, "tilt_deg": 2, "lids": "crease" },
            "brows": { "color": "#120c0a", "thickness": 0.6, "arch": 0.4 }, "ears": 1.0 },
  "hair": { "style": "…", "length_cm": 4, "color": "#140e0c", "texture": "coily", "grey": 0 },
  "costume": [ { "piece": "…", "covers": ["torso"], "material": "neoprene", "color": "#…", "notes": "…" } ],
  "props": [ { "piece": "…", "material": "…", "color": "#…", "size_cm": [w, h, d] } ],
  "palette": ["#base", "#secondary", "#accent", "#signal", "#skin"],
  "outline": ["key 1", "key 2", "key 3"]
}
```
`covers` vocabulary: head, neck, torso, upper_arms, forearms, hands, legs, feet. Materials chartech shades: skin, neoprene, leather, cloth, knit, metal (brass/steel/rust/bronze), nacre, glass, stone, rubber, ceramic, paper, enamel, bone, wax, moss, velvet.

## 10. Art budget per fighter (targets; chartech owns the numbers)

| Part | Near (45k tris) | Far (12k) |
|---|---|---|
| Head and face | 9k (eyes 1.2k incl. tear line and cornea) | 2.5k |
| Hair (cards + scalp) | 7k | 1.5k |
| Hands | 2 × 2.5k | 2 × 0.6k |
| Body | 10k | 3k |
| Costume and props | 14k | 3.8k |

Textures: one 2048² face set (colour, normal, roughness/specular, cavity), one 2048² body/costume set, one tiling 512² skin detail normal shared by all, hair 1024². Two fighters loaded at once; the sheets do not ask for anything that needs more.
