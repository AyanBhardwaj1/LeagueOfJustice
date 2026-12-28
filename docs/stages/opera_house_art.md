# Opera house, on fire: art brief

Owner: **stages2**. Readers: render (shaders, camera, scene loader, life emitters), audio (cues), art (fighter colour check), qa (budget and screenshots).
Game data: `data/stages/opera_house.json`. Design: `docs/stages/opera_house.md`. Scene script: `tools/stagebuild/scenes/opera_house.mjs`.
Scene files: `assets/stages/opera_house/stage.json|.bin` and `trap_room.json|.bin`, built with `node tools/stagebuild/build.mjs opera_house`.

**The picture we are making:** opening night of *The Ninth Lantern* at the Grand Vesperine, after the audience has fled. We watch from the stalls. The footlights run along the bottom of the frame and the oak boards are worn pale where the cast stood. The painted night city behind the fighters (towers, a dome, nine painted lanterns, pinhole stars) is burning from its top edge down. Through the burnt canvas we see the fire filling the fly tower and a violet thread of light caught high up. Then the boards give way, and we are in the trap room underneath: timber posts, the revolve's drum winch, stored scenery, red emergency lamps, and orange light falling through the burning holes overhead.

---

## 1. Coordinates and framing

- Metres, area-local, sim axes: x right, y up, z toward the camera. Fight plane z = 0, floor y = 0.
- Stage origin `[0, 0, 0]`. Trap room origin `[0, −4.2, 0]`: its ceiling (the underside of the boards) is at local y 4.0, which is world −0.2, just under the stage's boards. Nothing in the trap room rises above local 4.15, so during the fall the stage floor never shows trap-room fire poking through.
- Camera at rest is about z +6.9, eye 1.4 m (the trap room's eye is at 1.3 m with 1° of tilt). The backdrop (z −5.5) is framed up to about y 4.0 at rest, so the burning edge (y 3.0–4.0) sits along the top of the frame. The proscenium, the valance and the iron fire curtain (z 2.3–2.9, y 5–8) only show in wide shots and cinematics.

| Band (at the fight plane) | Content | Value | Temperature |
|---|---|---|---|
| 0–0.8 m | oak boards, the footlights (a row of warm dots at the bottom edge), the ground-row balustrade, the chandelier wreck | mid, warm | warm |
| 0.8–2.2 m | **fighters**; behind them: the painted night sky and the city's dark silhouettes | dark | cool blue |
| 2.2 m up | gas-lamp props, the moon and lanterns painted on the canvas, the burning edge, flames, the brick of the fly tower | bright accents | fire orange, one violet thread |

## 2. Layers

### The stage (half width 620)

| Layer | z (m) | What |
|---|---|---|
| Foreground | +1.4 to +2.9 | the stage lip at z 1.6 (brass nosing, black front), the footlight trough with 41 bulbs peeking over its lip. Outside the walls only: the red velvet house-curtain legs (inner edges x ±6.35, z 2.3, burnt ragged from the floor up with a smouldering edge), the gold proscenium (x ±7.2 to ±8.6), the valance, and the iron fire curtain stuck at y 5.0. Nothing stands in front of the fighters. |
| Fight plane | −1.2 to +1.2 | oak boards (15 cm planks running up and downstage, butt joints staggered, worn pale in the middle, sooty toward the back); spike marks and glow tape. The walls at x ±6.2 are stacks of scenery flats leaning on the wing rails, backs to us: canvas, battens and toggles, with stencils (GARDEN, PALACE, ACT II, ACT III). Fly lines with sandbags at ±5.2 (z −0.45), busts on plinths at ±2.6 (z −0.75), the stage-lift lever at 0 (z −1.05). |
| Near back | −1.2 to −5.5 | the fallen chandelier (x −3.4, z −3.15: brass rings, arms, 56 glass drops, its snapped chain still hanging), Odalie's crown and plywood spear, a fallen lighting batten burning on the right, the ground-row balustrade (z −4.85) with steps in the middle, two gas-lamp props at ±4.2 (lit), and black velour wing legs at z −2.25 and −4.25 (from x ±6.55 / ±6.95 out). In the wings: stage right, a lighting boom and a stagehand with a hose; stage left, a scenery flat on fire; both sides, a hanging WAY OUT sign in cold blue. |
| Backdrop | −5.5 | the painted canvas, x ±12, burnt away above a ragged line (about y 3.0–4.0). The painting: a navy sky, pinhole stars (material 2), nine painted lanterns in an arc, a pale moon, and city silhouettes up to 2.05 m with pinhole windows. The Grand's own dome sits centre left. A glowing ember rim and small flames run along the burnt edge. |
| Behind | −6 to −8.6 | two layers of flame tongues (material 5, swaying tips) in clusters where the fire has taken hold, a border burning in patches, dark smoke banks under the fly gallery, a patchy glow on the smoke, the brick back wall of the fly tower in firelight, and the strand: a thread of violet light at y 8–9, z −6.9 |

### The trap room (half width 520)

| Layer | What |
|---|---|
| Ceiling (y 3.75–4.0) | plank undersides and joists every 0.6 m, burnt through at four places (the visible ones at z −4.4 to −6.5), with glowing end grain and the bright underside of the fire showing through. There is also the hole the fighters fell through (x ±1.5, z ±1.2), kept clear so the stage can be seen above it during the fall. The revolve's circular track (r 2.8 m, centred at z −4.3) runs overhead. |
| Fight plane | concrete with sawdust and scorch; the grave trap at 0 (a flush timber platform, two guide posts behind it at z −0.6, a pull rope); the walls at x ±5.2 are timber partitions (vertical boards, posts set behind them, X-braces flush with the boards, a cable tray and a red lamp) |
| Near back | the main girder at z −1.15 on posts at ±2.2 and ±4.4. Stored flats lean on the ±4.4 posts: on the left, a garden urn with ivy; on the right, a gothic window with drapes. Red fire buckets hang on hooks on the ±2.2 posts. Red emergency lamps glow on the posts. |
| Back | the revolve's drum winch (x ±1.6, z −5.1) with its 40-tooth gear and pinion, cables up to the track, a hand crank; a smaller winch at stage left; the red sprinkler main (y 3.42, z −3.7), broken at x 1.2–1.55 over a wet floor strip (material 6); the stone foundation wall (z −7.2) with a door, a WAY OUT sign, a fuse board and conduit |
| Corners | stage left: painted marble columns lying on their sides and a prop throne. Stage right: cable coils, PROPS and ACT II crates, a rolled backdrop. A few burnt planks lie on the floor, and one still glows. |

## 3. Materials

- Albedo floors: timber and stone stay at sRGB 90–120 (anything under about 40 reads black under render's light).
- Boards: oak #7a5a3c / #5a3e28, worn #9a7a58, char #1e1410. Velvet #8e1824 / #4e0c14. Velour #2e2628. Gold #c49a4a (material 4). Plaster #aaa294, sooty. Brick #6a3c30. Stone #6e6052.
- Fire, embers, footlights, gas lamps, exit signs, the red lamps and the strand are material 5. Pinhole stars and windows on the backdrop are material 2 (they twinkle, like a star cloth). The chandelier's drops are material 7 (glass). The trap room's wet strip is material 6. There is no sky and no material 3: both areas are indoors.
- Invented throughout: the production, the stencils, the founders on the busts, the crown, the painted city.

## 4. Light bake

- Not baked: the live key (the follow spot from the front gallery, warm white), the rim (fire from behind, flickered by render).
- Stage: four fire points behind the backdrop (through the burnt top they light the boards from z −2 forward), three in the flies, the burning wing flat, the fallen batten, nine low footlight points (no shadow), the gas lamps, the exit signs. The auditorium and the proscenium wall are a bake-only enclosure, so the stage is not lit by an open sky from the front. Sky (the open fly tower above) is #5a2410 × 0.5.
- Trap room: orange spots straight down from each burning hole and from the hole they fell through (a warm pool on the fight floor), red lamps, the exit sign. Sky #ff6a20 × 0.9, so any ray that leaves through a hole sees fire. A bake-only wall closes the room toward the camera.

## 5. What moves (life emitters in the scene file)

| id | emitter | where |
|---|---|---|
| chorus_run | `path` along x from −14 to +14 m, 4 s, once at round start | `life:chorus_run`: a chorus member in a violet gown pushing a costume rack, behind the ground row (z −5.2). Built at x 0; the range is hidden while parked. |
| fire_curtain | `drop` on `hit_heavy`, dy −0.1 m, max 0.6 m | `life:fire_curtain` (the iron curtain, y 5.0 up) |
| backdrop_burn | `lights` flicker on the `fire` range | the burning edge and the flames behind |
| embers, smoke_roll, chandelier_jingle, stagehand_hose, flats_flare, footlight_pop, curtain_sway, strand, fire_bell | particles, flags and lights | positions in the scene file |
| seam_glow / boards_fall | `debris` | the break pieces |
| fire_shafts, embers_fall, sprinkler, plank_fall, boards_groan, emergency_lamps, winch_turn, fire_bell | trap room particles and lights | positions in the scene file |

## 6. How it breaks

- The floor in x −1.5 to 1.5, z −1.2 to 1.2 (`boards_break`, intact; side 0). It takes four cracks (seams glowing between the boards, `seam_glow`), then **hard** or **bounce**. Supers always break it.
- Pieces (14): ten plank chunks and four joist pieces, crack stages 1 to 4.
- Broken (`hole`): a ragged opening with charred board ends, glowing end grain on the cut faces, char on the boards round the edge, and a few planks hanging into the hole. Below it, two joists remain across the gap. The hole is open, so the trap room shows through during the fall.

## 7. Ranges and budget

- Stage: 17 ranges (16 drawn before the break). Trap room: 12 ranges. Both are well inside the 24-range draw share.
- Triangles: about 39k + 26k = 65k, against a declared budget of 175k, so there is room for more detail.

## 8. Not done yet

- Fire is static geometry with sway and flicker. Real flipbook fire and smoke cards are render FX work, if wanted.
- Render now runs the `path`, `scroll` and `drop` emitters (chorus_run, fire_curtain), but they have not yet been seen moving in the browser. Other life entries are cue names with positions for render's FX layer.
- Nothing has been measured on the founder's Mac.
