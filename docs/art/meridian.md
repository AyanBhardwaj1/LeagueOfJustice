# Meridian — full character brief for `chartech`

Adaeze Okoro, 34, 182 cm. Harbour rescue diver from Saltmarrow.
This is the long version of `docs/art/fighters/meridian.md`. The sheet says *what* she is and has the JSON; this brief says *how she has to look up close*, in enough detail to build and shade her procedurally and to test the result against photographs of real people. Where they disagree, this file wins and the sheet gets fixed.

Rules that apply throughout: `docs/art/style.md` (bodies, faces, materials, damage, light). The outline she must keep: `docs/art/lineup.svg`.

---

## 1. Who you are building

A tall, strong working woman who has spent fifteen years in cold harbour water. Not a model, not a bodybuilder: a swimmer's shoulders and back, a thick core, big capable hands, a face that is calm, watchful and kind until she decides it isn't. Her skin is deep brown and *alive*: it holds light, it is never grey, it is wet. If a screenshot of her face could pass at a glance for a photograph of a real person under stage light, we have succeeded. If she looks like a game character, keep going.

---

## 2. Measurements

All in cm, standing straight. These match the lineup rig (`docs/art/src/kit.mjs`: thigh and shin each 0.245 H, upper arm 0.172 H, forearm 0.148 H).

| Part | cm | Note |
|---|---|---|
| Height | 182 | 8 heads |
| Head, crown to chin | 22.7 | hair adds ~3 on top |
| Head width (at temples) | 14.6 | |
| Neck, chin to sternal notch | 10.5 | front view; looks long because the shoulders slope |
| Neck circumference | 35 | |
| Shoulders, bone to bone (biacromial) | 41 | |
| Shoulders, outside of deltoids | 47 | the widest point of her body |
| Chest / under-bust / waist / hips (circumference) | 98 / 82 / 76 / 101 | thick core, waist only moderately narrow |
| Upper arm (shoulder joint to elbow) | 31.3 | |
| Forearm (elbow to wrist) | 26.9 | |
| Hand, wrist crease to middle fingertip | 19.6 | large; palm width 8.8 |
| Hip joint to knee / knee to ankle | 44.6 / 44.6 | |
| Foot length | 26.8 | |
| Upper arm / forearm / thigh / calf circumference | 31 / 26 / 60 / 39 | relaxed |

Mass about 84 kg. Body fat about 22%: muscles show as shapes under a smooth layer, not as separated slabs. The stomach muscles show only as a faint vertical line and two soft upper blocks when she braces.

---

## 3. The face, described as if from reference photographs

We cannot hand you photographs, so this is what they would show. Build to these, then check against real photos of women of West African (Igbo) descent in their thirties, under side light, without heavy make-up.

### Front view
- **Overall:** a long oval. The face is a little longer than average for its width (length : width ≈ 1.42). The widest point is the cheekbones, clearly wider than the jaw; the jaw is only a little wider than the temples.
- **Thirds:** hairline to brow 6.6 cm, brow to nose base 6.9 cm, nose base to chin 7.2 cm, so the lower third is the longest. Within it, the mouth sits a third of the way down.
- **Eyes:** one eye-width apart (inner corners 3.2 cm apart; pupils 6.3 cm apart). Each eye opening is 3.0 cm wide and 1.1 cm high at rest. The outer corners are 2 mm higher than the inner (tilt 2°).
- **Nose:** broad. The alar width is 4.2 cm, wider than the gap between the inner eye corners. The bridge is low between the eyes and becomes clearly defined only at mid-length. The tip is rounded and full; the nostrils are visible from the front as soft, wide ovals; the alar creases are deep.
- **Mouth:** 5.4 cm wide, corners in line with the inner edge of each iris. The upper lip is 1.1 cm tall at the centre with a sharp cupid's bow and a crisp lip line: a slightly paler rim along the edge of the upper lip, a real feature, so keep it. The lower lip is 1.4 cm, fuller, with a soft shadow below it. Lip colour is darker and more violet-brown than the skin at the edges (`#3e2220`) and lighter, pinker and wet in the centre of the lower lip (`#6a3a34`).
- **Chin:** gently rounded, not pointed, with a soft hollow above it when she presses her lips.
- **Cheeks:** high, wide cheekbones with a clear plane change below them. A soft hollow runs diagonally from the cheekbone toward the mouth corner. Under the eyes is a gentle tear-trough shadow, more visible when she is tired (damage).

### Profile (facing right)
- The forehead rounds back smoothly; a moderate brow ridge sits 0.8 cm ahead of the eye.
- The nose bridge starts low (the deepest point between the eyes is level with the upper lid crease), then runs in a short straight profile to a full rounded tip. The nose projects 2.0 cm from the cheek.
- The lips project forward of a line drawn from the nose tip to the chin. This matters: do not flatten them. The upper lip angles forward; the lower lip turns out slightly.
- The chin sits slightly behind the lower lip. The jaw angle is clear, about 120°, 3 cm below and 1 cm ahead of the ear lobe.
- Ear: 6.0 cm long, top in line with the brow, lobe in line with the base of the nose; close to the head.

### Three-quarter view (the gameplay view)
The game camera sees her mostly at three-quarter, from slightly below. In that view:
- The far cheekbone forms the outline of the face. Make sure it is a real bump, not a smooth curve.
- The near eye shows the full almond. The far eye is partly hidden behind the nose bridge only at angles past 40°, because her bridge is low, so do not hide it too early.
- The mouth wraps around a curved dental arch: the far corner of the mouth is much shorter than the near one.
- The jaw line from ear to chin is visible and firm, with a shadow under it onto the neck.

### Skin, region by region
The base tone is `#5a3424` on the cheek, but the skin is not one colour:
- **Forehead and nose:** slightly lighter and more golden (`#6a3e2a`), shinier (oil).
- **Cheekbones:** warmest and reddest (`#683524`). The six small dark raised spots (dermatosis papulosa nigra, 1–2 mm, slightly raised, darker `#2a1810`) sit here, three on each side, uneven.
- **Around the eyes:** a little darker and cooler (`#4a2a20`), with very fine texture; the upper lids slightly darker still.
- **Around the mouth:** a soft darker ring at the lip margin; the area just above the upper lip a touch darker.
- **Jaw and neck:** slightly darker than the face (`#52301f`), matte.
- **Palms, soles, inside the lips:** much lighter and pinker (see Hands).
- **Mask line:** a faint lighter oval, only 4–6% lighter and 2 mm wide, across the nose bridge and under the eyes, from years of dive masks. Visible up close only.
- **Pores:** visible on the nose, the inner cheeks and the forehead (in the normal and roughness maps, not as colour). Finer at the outer cheeks, very fine on the eyelids.
- **Fine lines:** at the outer eye corners (3–4 fine lines, deeper when she smiles), and two faint horizontal lines on the forehead when she raises her brows. No other wrinkles.
- **Fine facial hair:** fine vellus hair on the cheeks and jaw catches the rim light as a soft halo at the edge of the face. This is a big part of looking real in rim light; do not skip it at LOD0.

### Shading the skin (what goes wrong with dark skin and how to avoid it)
- **Never grey.** In shadow, deep brown skin goes toward deep red-brown and violet-brown, never toward grey or green. Clamp the saturation of the shadow colour, and tint the ambient and occlusion terms warm (occlusion tint `#3a1e16`).
- **The specular is strong and crisp.** Darker skin shows its specular *more*, not less: a tight bright lobe (roughness ~0.35 on the forehead and nose, ~0.45 on the cheeks, ~0.55 on the jaw and neck) plus a broad soft lobe. The rim light makes a clean blue-white sheen on the forehead, cheekbones, nose bridge, the top of the shoulders and the collarbones.
- **Subsurface:** shorter scattering than pale skin, with red carrying furthest. It shows as a subtle warm red glow at the ears, the rims of the nostrils and the thin skin of the eyelids against back light.
- **Wet:** a thin water layer on top of the skin (a separate low-roughness specular, 0.1) that comes and goes. It is always on the hair and forehead, sits in drops on the shoulders, streaks after water specials, and dries over 3 s.

---

## 4. Eyes — the most important 2% of the screen

These are the five rules against the dead stare from `style.md` §2, applied to her:

1. **The sclera is not white.** It is a warm off-white `#e6d9c9`, a little darker and browner toward the corners (`#cdb8a3`), with a few fine red vessels in the outer corners. Deep brown skin often comes with light brown pigment in the sclera near the edge of the iris (conjunctival melanosis), so give her a faint brownish patch at 3 and 9 o'clock.
2. **Tear line.** A thin, wet, bright line runs along the lower lid where it meets the eye (the tear meniscus), and there is a pink, wet **caruncle** in the inner corner (`#b86a62`). These two highlights are what make an eye look wet.
3. **Lid shadow.** The upper lid is thick (a 2–3 mm visible edge) and casts a soft shadow across the top third of the iris and onto the sclera. The lashes add a second, finer shadow. An eye without this shadow stares.
4. **Cornea bulge.** The cornea is a separate clear dome over the iris, so the highlight sits *on top* of the iris and moves differently from it. The iris itself is set slightly back; refraction makes it look deeper at an angle. Highlights: one small bright key highlight at about 10 o'clock and a faint long rim highlight on the opposite side.
5. **Movement.** Eyes are never still:
   - small jumps (saccades) of 1–3° every 0.6–2 s, with a slow drift between them;
   - the eyes lead every head turn by 2–3 frames;
   - in a fight she blinks every 6–9 s (she rarely blinks at an opponent); in idle, a slow 220 ms blink, with the upper lid doing most of the work and the lower lid rising 1 mm;
   - the lids follow the eyes: when she looks down, the upper lid drops with the iris.

Detail:
- **Iris:** 11.8 mm across. Dark brown `#3b2416`, with an **amber ring around the pupil** (`#8a5a24`) about 1.2 mm wide, radial fibres visible only at close range, and a darker ring at the outer edge of the iris (`#1a0f0a`). The pupil is 3.5 mm in stage light and 5 mm on dark stages, and contracts by 0.5 mm in a bright special.
- **Lids:** a clear upper crease 7 mm above the lash line, with a soft fold above it. The lower lid has a gentle bag under it (not puffy).
- **Lashes:** upper 9–10 mm, dense, curving up, clumping into wet points of 3–4 lashes; lower 4–5 mm, sparse, mostly on the outer half. Some idle loops have a bead of water on the upper lashes.
- **Brows:** thick and dark (`#120c0a`), mostly straight with a low arch that peaks above the outer edge of the iris. Hair direction: up and slightly out at the head of the brow, then flatter and outward, then down at the tail. Density is highest in the middle third. **A pale scar cuts the tail of the left brow:** 1.2 cm long, running diagonally down and out, a slightly raised paler line (`#7a5040`). No hair grows on it for 4 mm.

---

## 5. Hairline and hair

- **Type:** tight 4C coils, each 2–4 mm across, clumping into small irregular groups. The surface is matte, with a soft sheen only where water sits. The hair is *not* a smooth helmet and not a noise texture. Use clumps (instanced curls, or a coil shell with alpha and depth) so the top edge of the head is broken and soft against the rim light.
- **Length:** 3–4 cm on top, faded to 1 cm at the sides and back over a 3 cm transition. Scalp shows through the fade; the scalp (`#4e2c1e`) is slightly lighter and more matte than the forehead.
- **Hairline:** soft and rounded in front, with no hard edge; density falls from full to nothing over 6–8 mm. There is a small rounded recession at each temple. Fine short edge hairs (the "edges") at the temples and in front of the ears lie slightly forward and down. Behind the ears the hairline is clean and low. The nape hairline is soft, with a few short single coils below it.
- **Wet:** droplets (2–4 mm) sit on top of the coils and catch the light. After a water special the hair is fully wet and shinier for 3 s.
- **Shape in silhouette:** a small, close, slightly flat-topped head on a long neck. Nothing sticks out.

---

## 6. Neck and throat

- **Long and strong.** The two neck cords (sternocleidomastoids) run from just behind each ear to the top of the breastbone. They show clearly when she turns her head or strains; at rest they are soft shapes. Between them, at the base, the sternal notch is a clear dip.
- **Trapezius:** slopes in a smooth, thick curve from the back of the skull down to the shoulders. Swimmers have strong traps; the curve should start right behind the ear, not at the shoulder.
- **Throat:** a small, soft larynx bump, barely there. Two faint horizontal creases across the front of the neck.
- **How the collar sits:** her neoprene collar ends 1.5 cm below the jaw. When she drops her chin, the collar folds once at the throat and presses up a small roll of skin above it. When she lifts her chin, the collar stretches and its top edge lifts 2 mm off the skin. The collar is never fused to the neck.
- **Deformation:**
  - Head turn up to ±70°: the cords slide, and the skin twist spreads from the jaw to the collarbones instead of bunching in one ring of vertices.
  - Head tilt up to ±25°: the skin bunches on the near side.
  - Add a corrective shape for chin-down (a small double fold under the jaw) and for a full turn (the far cord stands out sharply).

---

## 7. Shoulders, arms and their joints

Her shoulders are the most important body shape (the swimmer's V). Get these right:

- **Bones that show:** the collarbones are visible along their whole length, and their bony end at the shoulder (the acromion) makes a small hard point at the top of the shoulder. The shoulder blades show under the skin of the back and slide when she moves.
- **Deltoid:** wraps the shoulder like a cap and **inserts into the side of the upper arm** about halfway down, in a V between the biceps and triceps. It is round, big and strong, with three visible parts when lit from the side (front, middle, back).
- **Lats:** large. From behind and in three-quarter view they flare out under the armpits and make the V. When she raises an arm, the lat stretches into a visible sheet from the arm to the waist.
- **How the harness sits:** the shoulder straps lie in the dip between the trapezius and the deltoid. They press the skin slightly (a 1 mm dent, with a little bulge of skin on each side) and move with the shoulder, not with the chest.

**Joint rules for skinning.** These are in plain terms; use whatever technique gives this result.
- **Shoulder:** needs a clavicle bone and a shoulder-blade influence, not just a ball joint. Raising the arm past 90° lifts the collarbone about 30° and rotates the shoulder blade upward. Without this, the shoulder collapses.
- **Arm out to the side at 90°:** the deltoid bunches into a rounded mass on top, a clear hollow forms in the armpit, the chest muscle forms a fold from the chest to the arm, and the lat stretches.
- **Arm forward (reach):** the chest muscle stretches and the shoulder blade slides forward round the ribs; the back widens.
- **Arm back (pull):** the shoulder blades squeeze toward the spine, with a groove between them.
- **Twist:** spread the forearm twist along the whole forearm (at least two twist influences) so the wrist never pinches; do the same for the upper arm. No "candy wrapper" twist in any pose in the move list.
- **Elbow:** the point of the elbow (the olecranon) shows as a hard point when the arm is bent, with loose folds of skin over it; the inside of the elbow gets one soft crease. Bent past 120°, the forearm and biceps press together, and the volume must squash, not intersect.
- **Wrist:** two faint creases on the inner wrist. The tendons stand out when she makes a fist or spreads her fingers.

---

## 8. Hands

Big, strong, useful hands. They are on screen in every frame.

- **Size:** 19.6 cm long, palm 8.8 cm wide. Long fingers with strong knuckles. The middle finger is 8.4 cm from the knuckle crease to the tip.
- **Back of the hand:** the body's skin tone, slightly darker and drier. The knuckles are a little paler and greyer-brown, and wrinkled (`#4c2c1e`). Faint tendons run from the knuckles to the wrist; faint veins.
- **Palms:** much lighter and pinker (`#b08068` in the centre, `#a06e58` at the edges), with dark, clearly drawn creases (the three main palm lines and the finger creases). The line where palm colour meets back-of-hand colour runs along the side of each finger and the edge of the hand, and it is soft, not sharp.
- **Nails:** short, cut straight, natural. The nail beds are pinkish-brown (`#9a6a5a`), with a lighter half-moon at the base of the thumb and fingers and a little darker pigment at the cuticle. Two fingers have a slightly ragged cuticle.
- **Scar:** a rope-burn scar across the base of the left palm, 4 cm long, slightly shiny and lighter.
- **Poses she needs:**
  - *Idle left hand:* palm down at chest height, fingers loose and slightly spread, with the water ring following it. The fingers rest in a natural cascade: the index straightest, the little finger most curled.
  - *Fist:* thumb outside, across the index and middle fingers; knuckles square and prominent; the back of the hand flattens.
  - *Open push:* palm out, fingers together and slightly bent back, thumb out. Used for water pushes.
  - *Spread:* all five fingers apart, tendons up. For summoning.
  - *Grab:* hooked fingers, for throws and the rescue-line pull.
- **Joints:** three per finger. The thumb has a strong base joint that rotates across the palm (opposition). The web between the thumb and index finger stretches visibly when the thumb is out. Finger pads squash when pressed.

---

## 9. Body surface, briefly

- Muscle shapes as in §7, with smooth skin over them. Skin creases at the front of the armpit, the inside of the elbow, the waist when she bends sideways, and the back of the knee.
- A few faint stretch marks at the outer hips and the back of the armpits: lighter, slightly shiny lines. Normal and real; keep them faint.
- Back: a central groove along the spine, two long muscle columns either side of it, the shoulder blades and the big lats. When she breathes, the back visibly widens. The idle breath is a 2.6 s cycle: the ribs widen, the shoulders rise 4 mm and the harness straps tighten slightly.

---

## 10. Costume materials, up close

| Item | Material notes |
|---|---|
| Neoprene vest and leggings `#1c2a30` | Fine diamond-knit fabric face with a micro-texture (visible only at close range); soft broad sheen, roughness ~0.6. Slightly lighter and shinier where stretched (the shoulders of the vest, the knees). Seams are glued and blind-stitched, with a thin taped line inside. Edges are cut raw, 4 mm thick. Wet patches are darker and glossier. |
| Harness `#8c3b22` | Thick oxblood leather, 4 mm, with edges burnished darker. Cracking and pale wear at the bends and where the tank rubs; sun-faded lighter on top of the shoulders (`#a05a3e`). Pale waxed-thread stitching at every join. |
| Sternum plate `#e8dccb` | Abalone nacre, an oval 11 × 8 cm, set in a brass bezel. Thin-film iridescence shifts pink → green → blue with angle; a rough grey-brown back edge shows at grazing angles. |
| Buckles, valve, bracer `#b08040` | Brass: polished bright where touched, dark brown-green in the recesses. |
| D-rings | Rusted steel `#7a4a2a`, rough, orange at the edges. |
| Tank | Steel cylinder, 17 × 55 cm. A flaking pearl-white paint band over rust, with scratches through to bright steel at the edges. Brass valve and handwheel above the right shoulder. |
| Rescue line `#d9a441` | Braided rope, 9 mm, faded yellow, with frayed fibres. The coil is made of real rope turns, not a torus. |
| Boots | Split-toe neoprene, with grey rubber soles and worn tread. |

---

## 11. Expressions (shape list)

Build these as separate face shapes and combine them for the four expressions on the sheet. Wrinkles that come with a shape (crow's feet with the cheek raise, forehead lines with the brow raise) should be part of that shape.

| Shape | What it does on her face |
|---|---|
| blink L / R | upper lid comes down over the cornea bulge, lower lid rises 1 mm, lashes meet and clump |
| brow raise (inner / outer, L / R) | two forehead lines appear; the scar on the left brow tail stretches |
| brow lower / squeeze | vertical crease between the brows; lids narrow |
| cheek raise (L / R) | cheeks lift, lower lids push up, crow's feet appear; needed for a real smile |
| nose flare / sneer | nostrils widen (in effort she flares a lot); a fold beside the nose |
| lip press | lips flatten and thin, corners dimple, chin hollow appears |
| lip corner pull (L / R) | smile; combine with cheek raise for a real smile |
| lip corner down | |
| funnel / exhale | lips round and push forward: the diver's long exhale in idle |
| jaw open | shows the mouth interior: teeth, a dark tongue (`#7a3a38`), the roof of the mouth; never a black hole |
| teeth bare / clench | upper teeth show; the jaw muscle bulges at the angle of the jaw |
| neck strain | neck cords and traps stand out |

The four from the sheet:
- **Effort** = brow lower + nose flare + lip press + clench + neck strain.
- **Pain** = hard blink on both eyes + brow squeeze + teeth bare + head drop.
- **Contempt** = lip corner pull at 10% on one side + slow exhale through the nose + steady eyes.
- **Triumph** = cheek raise + lip corner pull + jaw slightly open + brow raise.

---

## 12. Check against real photographs

Run these against photos of real people. Search terms that work: "portrait, Nigerian woman, side light", "competitive swimmer shoulders", "rescue diver portrait", "4C hair short fade", "hands of a manual worker". Render her in the same light and from the same angle, and compare side by side. Every answer must be yes.

**Face**
- [ ] At three-quarter, is the far cheekbone a visible bump in the outline of the face?
- [ ] In profile, are the lips forward of a line from the nose tip to the chin?
- [ ] Is the nose wider than the gap between the inner eye corners?
- [ ] With the screenshot desaturated by half, is the skin in shadow red-brown or violet-brown, not grey and not green?
- [ ] Is there a crisp specular sheen on the forehead and cheekbones under the rim light?
- [ ] At close range, are pores visible on the nose, and is the cheek texture finer than the nose?
- [ ] Do the fine facial hairs and the hair coils break up the edge of the head against the rim light?

**Eyes**
- [ ] Is the sclera darker than the brightest highlight on the face, and warmer than pure white?
- [ ] Is there a wet line on the lower lid and a pink caruncle?
- [ ] Does the upper lid cast a shadow on the iris?
- [ ] Does the highlight sit on top of the iris and move separately when the eye turns?
- [ ] In idle, do the eyes move (saccades) at least once a second, and do they lead the head turn?

**Hairline and hair**
- [ ] Is the hairline soft, with density fading over several millimetres and edge hairs at the temples?
- [ ] Do the coils read as clumped coils, not a noise texture or a smooth cap?

**Neck, shoulders, arms**
- [ ] Do the neck cords appear when she turns her head?
- [ ] In arm-raised poses, does the collarbone lift and the shoulder keep its round shape?
- [ ] Is there an armpit hollow at 90°, and no candy-wrapper twist in the forearm in any move?
- [ ] Does the deltoid insert into the side of the arm in a V, halfway down?
- [ ] Does the harness strap press into the skin and move with the shoulder?

**Hands**
- [ ] Are the palms clearly lighter and pinker, with dark creases and a soft colour edge along the fingers?
- [ ] Are the knuckles a little paler and wrinkled, and the nails short with a half-moon?
- [ ] Is the fist square, with the thumb outside?

**Overall**
- [ ] In a black silhouette render, are the three outline keys from the sheet readable?
- [ ] Shown one close-up of her face, would someone who has never seen the game say "that's a person" before "that's a game"?

---

## 13. Budget

Per `style.md` §10: hero LOD0 for the select screen and intros, LOD1 in play. The face gets most of the triangles and texture: the eyes, lids, lips and nose need real geometry, not just normal maps. The hair coil shell and the fine facial hair may drop at LOD1 to a textured shell with a fuzzy alpha edge, as long as the edge of the head stays broken against the rim light.

When she is done, tell `art` and send three renders (front, profile, three-quarter), all under the Tidal Lock stage light. We will mark this checklist against them.
