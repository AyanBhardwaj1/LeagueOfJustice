# Tidal lock: art brief (first finished stage)

Owner: **stages**. Readers: render (shaders, camera, scene loader), audio (cues), art (fighter colour check), qa (budget and screenshots).
Ships at plan step 4 with Meridian and Gravel Saint. Game data: `data/stages/tidal_lock.json`. Design: `docs/stages/tidal_lock.md`.
Scene files: `assets/stages/tidal_lock/gate_walk.json|.bin` and `chamber.json|.bin`, built by `tools/stagebuild/` (stages), in render's format.

**The picture we are making:** a night harbour that feels huge and wet and alive, framed so two fighters always read first. Warm sodium light on wet timber in front, the cold moon on the sea behind, the tide clock glowing far away, spray rising behind the fighters. Then the floor falls away and we are seven metres down in the dark, standing in sea water at the foot of a dripping gate, moonlight coming down through the hole we made.

---

## 1. Coordinates and framing

- Scene units: **metres**, area-local, the sim's axes: x right, y up, z toward the camera. The fight plane is z = 0, the floor y = 0.
- Gate walk origin `[0, 0, 0]`. Lock chamber origin `[0, −7, +1.5]` (7 m down, 1.5 m toward the camera: the chamber floor sits in front of the gate's foot).
- Camera at rest: about z = +6.9 m, eye 1.4 m, looking at y 1.1 m, vertical fov 30°, 3° down. Near/far framing 5.6 m to 8.2 m from the plane. The view never shows outside x ±7.8 m, y −0.2 to 5.2 m at the fight plane (`camera.bounds`), so art must cover a wider wedge behind: at z = −40 m the frame spans about x ±30 m and y up to 13 m.
- Value plan for the frame (fighters must read first):

| Band (height at the fight plane) | Content | Value | Temperature |
|---|---|---|---|
| 0–0.8 m | deck, rail posts, objects | mid (wet timber in sodium light) | warm |
| 0.8–2.2 m | **fighters' bodies**; behind them: dark sea, the far quay | dark (≤ 30%) | cool |
| 2.2–5.2 m | gantry, hooks, floodlight cones, tide clock, lighthouse, sky | bright accents on dark | mixed |

## 2. Layers

### Gate walk

| Layer | z (m) | What | Notes |
|---|---|---|---|
| **Foreground** | +1.2 to +3 | the camera-side steel rail **only outside the walls** (x ±7 to ±11: posts every 2 m, bars at 0.55 and 1.1 m), a coil of hawser on the left, moths at the nearest lamp | nothing crosses the fighters' legs: render reported the full-length rail did, so it was cut back to the corners |
| **Fight plane** | −0.6 to +0.6 | the walkway: tarred planks 20 cm wide across steel cross-beams, the mitre post and sluice wheel at x 0, buoy posts at ±5, the capstan houses at ±6.3 (the walls) | the walkway is 2.4 m deep (z −1.2 to +1.2) |
| **Near back** | −0.6 to −4 | sea-side low rail, gantry legs (outside the walls at x ±8.5), the gate's sea face dropping to the waterline at y −1.2, the sea surface strip | the waves hit here |
| **Mid back** | −4 to −44 | the outer sea, a breakwater (z −22), moored buoys with lights, the far quay (z −41) with the lock house (x −12, z −44) and **the tide clock** tower at x −15, z −42, clock face at y 6.7–9.7 (centre 8.2) | the tide clock is the stage's landmark; it sits inside the frame at every camera distance |
| **Far** | −44 to −236 | the harbour mouth, lighthouse at x +45, z −170, ships at anchor (z −110 to −150) with deck lights, the city of Saltmarrow as a low silhouette with windows (z −190 to −212, 4–24 m tall), low hills, sky dome radius 236 m | low-poly silhouettes + window points (material 2). Everything sits inside render's 260 m far plane and within x ±140; these ranges are `far` (key mask 255), so the live key and its specular never glaze them |
| **Sky** | dome | night sky gradient navy to black, the half moon low right, thin cloud strip lit by the moon | material 3, one strip texture |
| **Overhead** | y 4.6–5.2 | the gantry beam crossing the top of the frame, two cargo hooks on chains hanging to y 2.2 at x ±2.5, two floodlights on the beam at x −4 and +3 aimed down-forward, signal flags | the beam is the frame's top edge in close shots |

### Lock chamber

| Layer | z (m, area-local) | What |
|---|---|---|
| **Foreground** | +1.5 to +4 | the near end of the chamber's floor fading into dark water; a floating plank; drips falling through the frame |
| **Fight plane** | −0.6 to +0.6 | granite setts under 30 cm of water, the culvert grate at x 0, fish crates at ±2.4, the fallen work lamp at x −3.6 |
| **Back wall** | −1.5 to −2 | **the gate's inner face**: timber planking banded with riveted iron, 7 m tall, weed and barnacles to 2.5 m, the iron rungs at ±4.4, the culvert valve wheel at x 0 y 0.9, a dozen leak jets |
| **Side walls** | x ±5.2 to ±6.5 | the chamber's granite walls running toward the camera, weed lines, iron mooring rings |
| **Overhead** | y 6.6–7.2 | the underside of the walkway with the broken hole in the middle, planks hanging, moonlight shaft falling through |
| **Strand** | z −1.2 | Saltmarrow's strand: a coiled thread of pale light lying in the water at the gate foot, x −1 to +2 |

## 3. Materials

Render's scene format stores albedo (sRGB) and a material id per vertex, and RGBM baked light. Ids: 0 lit, 1 water, 2 window/twinkle, 3 sky, 4 metal, 5 lamp emissive, 6 wet floor.

| Surface | Id | Albedo (sRGB) | Notes |
|---|---|---|---|
| Tarred deck planks | 6 | `#3a2c22` → `#4a3828` (vary per plank ±8%) | wet floor: the sodium floodlights smear in it; gaps between planks darker `#1a130e` |
| Steel cross-beams, rails | 4 | `#4a4440`, rust patches `#7a3a1e` | metal; rust in vertex colour |
| Mitre post, sluice wheel | 4 | wheel iron `#2e2a28`, brass hub `#9a7a3a` | the hub catches the key |
| Buoy post | 0 / 4 | post timber `#5a4632`; ring buoy cork `#e8e0d0` with rust-red bands `#a8321e` | the red-and-white buoy is the stage's colour accent at the corners |
| Capstan houses | 0 | granite `#6a6a68`, painted door `#2f4f5a` | the walls; rope-worn edges lighter |
| Gantry crane | 4 | painted steel `#c8a030` (faded safety yellow) rust-streaked | reads warm under its own floodlights |
| Hooks and chains | 4 | `#2a2826` | |
| Floodlight glass | 5 | `#ffc27a` emissive | bloom source |
| Gate sea face | 0 | timber `#2a2420`, iron bands `#3a3634`, weed `#1e3020` | |
| Sea | 1 | deep `#0a1a26`, foam `#c8d8e0` | water shader: vertex waves, moon glint |
| Lock house, tide clock tower | 0 | stone `#5a5854`; clock face `#e8dcb0` lit (5); brass meridian line `#c8a050` (4) | |
| Far city, ships | 0 / 2 | silhouettes `#0e141c`; windows and deck lights (2) `#ffd08a`, a few `#a8d0ff` | twinkle |
| Lighthouse | 0 / 5 | tower `#d8d0c0`, lamp (5) | the beam is a life emitter, not geometry |
| Chamber gate face | 0 | timber `#2a2420`, iron `#3a3634`, weed `#24402a`, barnacles `#8a8a80` | |
| Chamber setts | 6 | granite `#3a3c3e` under water | wet floor |
| Chamber water | 1 | `#0c1c22`, 30 cm deep | ripples around feet (render), splash on hits |
| Fish crates | 0 | slatted timber `#7a5a3a`, ice `#d8f0ff`, fish silver `#a8b8c0` | |
| Fallen lamp | 5 | `#ff9a4a` | the chamber's warm rim source |

Fighter check (with art): Meridian's pearl, rust and teal must not vanish against the sea; Gravel Saint's slate grey must not vanish against the granite. Test both in the gate walk at spawn and in the chamber corners before signing off.

## 4. Light bake

- **Gate walk lights:** two sodium floodlights on the gantry (x −4, y 4.8, z +1.5 and x +3, y 4.8, z +1.5; `#ffc27a`, aimed down-forward, 60° cones) **plus** the directional moon from behind-right (`#7fa8ff`, toward `[0.55, 0.35, −0.76]`), a navy sky hemisphere, and a little warm bounce from the deck. The far harbour is lit by the moon and its own window lights only.
- **Chamber lights:** the moonlight shaft through the hole (spot from y 7, cool `#9ab8ff`), the fallen work lamp on the floor at x −3.6 (warm `#ff9a4a`, low), sky through the hole, green-black bounce off the weed.
- **Method** (tools/stagebuild, offline, Node): per vertex, direct light from each source with shadow rays against the scene (a simple BVH), 64 hemisphere samples for sky and ambient occlusion, one bounce approximated from the floor albedo. Encoded RGBM, range 8, linear. Big surfaces are subdivided to about 0.5 m (finer, 0.25 m, on the deck under the floodlight pools so the light falloff is smooth).
- The runtime **moving key light** (one shadow) matches the left floodlight direction `[-0.45, 0.72, 0.53]`; its shadow falls on the deck from fighters and the hooks. The baked floodlight shadows of static things stay baked.

## 5. What moves

All movement is vertex-shader animation, instancing or a uniform change: nothing is re-uploaded per frame, nothing allocates.

| Thing | How | Cost guide |
|---|---|---|
| Sea surface | vertex waves (sum of 3 sines), foam where waves meet the gate | 6k tris |
| Spray bursts over the gate | 6 instanced cards with a flipbook, triggered by `life: sea_spray` | additive, kept small |
| Cargo hooks | sway on their chains (rotation about the chain top), swing fully when used | object anim |
| Signal flags | vertex flutter | |
| Gulls | 12 instanced flapping birds on spline paths; lift-off on heavy hits | |
| Lighthouse beam | a soft cone mesh rotating, additive, fades with fog | 1 draw |
| Tug | a silhouette on a path with wheelhouse lights | |
| Tide clock hand | rotates with the round timer | |
| Beacon | rotating amber cone in the last 10 s | |
| Moths | 6 instanced points | |
| Chamber leak jets | 12 scrolling-UV cards on the gate face | |
| Chamber drips | 20 instanced streaks | |
| Strand | a glowing tube with a pulsing emissive uniform | |

Total stage life budget: ≤ 0.4 ms GPU on the M1 (to be measured there, not here).

## 6. How it breaks

**Crack states (0–4)** live in the mitre deck: the planks in the zone (x −1.4 to +1.4) are separate **break pieces** in the scene file (`breakPieces`), each a box with its albedo. Render offsets them by `view.stage.cracks`:

| Cracks | What you see |
|---|---|
| 1 | one plank lifts 2 cm at one end, two rivets pop (spark), a spurt of sea water through the gap |
| 2 | a second plank splits along its length; the mitre post tilts 1° |
| 3 | the seam opens, water fountains up for a second on each heavy hit; the rail above the joint bends |
| 4 (armed) | the whole joint sags 4 cm in a V; constant trickle of spray; the sluice wheel jams |

**Break (transition, 168 frames, render's cinematic `tidal_lock_deck_fall`):**

| Frames | Picture | Sound cue (audio) |
|---|---|---|
| 0–24 | the V snaps, planks burst upward (the 24 break pieces fly), camera pushes in on the defender | timber crack, iron shriek |
| 24–70 | the defender drops through; camera tilts down and follows past the gate's iron bands, spray and planks falling with them | rushing air, falling debris |
| 70–96 | impact in the chamber water: a tall splash column, the fallen work lamp lands and flickers on | deep splash, lamp fizz |
| 96–130 | the attacker drops through the hole into frame and lands crouched; moonlight pours down after them | second splash, music part b enters |
| 130–168 | camera settles into the chamber framing; dust and drips; control returns | |

- Gate walk after the break (if a replay or the cinematic shows it): the scene range `mitre_hole` replaces `mitre_deck`: splintered plank ends, bent rail, a hole showing the dark chamber.
- Chamber ceiling: its own `ceiling_hole` range shows the broken underside with hanging planks from the start (the chamber only exists after the break).

## 7. Scene ranges (draw calls)

Gate walk: `deck_casts` (0/6, casts), `structure_casts` (0/4, casts: capstan houses, rails, posts, wheel), `gantry` (4, casts), `mitre_deck` (6, casts; hidden after the break), `mitre_hole` (hidden until), `sea` (1), `backdrop` (0, no cast), `windows` (2), `lamps` (5), `sky` (3). Objects: 3 kinds, instanced (3 draws). Life: spray, gulls, flags, beam, beacon/moths (5). Debris: 1. **Total ≤ 22.**

Chamber: `floor` (6), `gate_face_casts` (0/4, casts), `walls` (0), `ceiling_hole` (0), `water` (1), `lamp` (5), `strand` (5). Objects 3. Life 4 (jets, drips, moon shaft, crabs). **Total ≤ 18.** During the transition both areas draw: **≤ 30**.

## 8. Budget

| | Gate walk | Lock chamber |
|---|---|---|
| Walkway + rails + mitre | 34k | |
| Capstan houses, gantry, hooks, floodlights | 30k | |
| Objects (buoy posts, hooks, wheel / rungs, crates, valve) | 8k | 6k |
| Sea, spray, far harbour, lighthouse, ships, city | 18k | |
| Gate inner face, chamber walls, setts | | 30k |
| Weed, barnacles, lamp, grate, ceiling hole | | 16k |
| Chamber water | | 6k |
| Break pieces (24 planks + splinters) | 8k | |
| **Total** | **98k** | **58k → 156k** (declared 176k; hard cap 200k) |

- **Textures:** one sky strip 2048×512 (night gradient, moon, moonlit clouds) 5.6 MB with mips; FX atlas 512² (spray, foam, gull, drip, splash) 1.4 MB. **Total about 7 MB** (declared 16 MB).
- **GPU memory:** vertex buffers at 28 bytes per vertex: about 120k vertices → 3.4 MB plus indices 1.9 MB.
- **Shadow pass:** only `*_casts` ranges and the hooks (about 40k triangles).

## 9. Accessibility

- "Less flashing": rivet sparks smaller, the lighthouse beam dimmed 50%, the beacon slowed; no light ever flashes faster than 3 times a second.
- "Less camera shake": the transition's camera path keeps its framing, drops its shake; the bell of the tide clock has no screen effect.

## 10. Acceptance (what "finished" means for this stage)

1. Both scene files build from `tools/stagebuild/` with no hand edits; triangle and range counts printed by the build and checked by `tools/stagecheck.mjs` against the declared budget.
2. Screenshots from the real game (founder's Mac for speed, any machine for looks) at: spawn, each corner, mid-crack (3), the break at frames 12, 48, 84, 120, the chamber at spawn and each corner, a super in each area. Fighters read first in every one.
3. The worst frame of each super on this stage measured on the founder's M1 Air: ≤ 90 draw calls total, ≥ 55 fps.
4. The sim test (sim/qa): every object and the break exercised in a scripted match; same inputs, same result.
5. Not finished until the founder has seen it in the build. This machine has no GPU; nothing here proves speed.
