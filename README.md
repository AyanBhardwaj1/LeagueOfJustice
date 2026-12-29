<div align="center">

<img src="docs/readme/banner.svg" alt="League of Justice: nine cities swore an oath, someone broke it" width="100%"/>

<br/>

![status](https://img.shields.io/badge/status-pre--alpha%20%C2%B7%20grey%20box%20playable-f3b54a?style=for-the-badge&labelColor=14101f)
![engine](https://img.shields.io/badge/engine-plain%20WebGL2-ff7a3d?style=for-the-badge&labelColor=14101f)
![sim](https://img.shields.io/badge/sim-deterministic%2060%20Hz-7dd3fc?style=for-the-badge&labelColor=14101f)
![server](https://img.shields.io/badge/server-none%20needed-a78bfa?style=for-the-badge&labelColor=14101f)
![purchases](https://img.shields.io/badge/purchases-never-2d6f7a?style=for-the-badge&labelColor=14101f)

**A cinematic 2.5D superhero fighting game that runs in a browser tab.**<br/>
Weighty hits, huge personalities, deep mechanics, stages that break apart.<br/>
One on one, or two on two with tags and assists, against a friend or the computer.

[Story](#-the-story) · [Today](#-what-works-today) · [The fight](#-how-a-fight-works) · [Modes](#-modes) · [Controls](#-controls) · [Models](#-the-models) · [Roster](#-the-roster) · [Traits](#traits-the-button-that-makes-each-fighter-themselves) · [Stages](#-stages) · [Under the hood](#-under-the-hood) · [Speed](#-speed-budgets) · [Tests](#-done-means-tested) · [Roadmap](#-roadmap) · [Run it](#-run-it)

<br/>

<img src="docs/readme/fight.webp" alt="Meridian blocks Gravel Saint's heavy, punishes with an uppercut and cancels into her super on the Tidal lock stage: 6 hits, 3,570 damage" width="88%"/>

<sub>A real fight, not a mock-up: computer (level 6) against computer (level 6) on Tidal lock, both fighters in their full bodies. Meridian blocks Gravel Saint's heavy, punishes with Surfacing and cancels into her super, Fathom crush: <b>6 hits, 3,570 damage</b>. Recorded frame by frame from the game itself and played back at 30 frames a second.</sub>

</div>

<br/>

> [!IMPORTANT]
> **League of Justice is being built right now, in the open.** This page describes the game we are making and says plainly what exists today and what does not. Every number on it comes from the code, the data files, the tests or the design documents. Nothing is called finished until a script has tested it.

<details>
<summary><b>Contents</b></summary>

<table>
<tr>
<td valign="top" width="33%">

**The game**

- [The story](#-the-story)
- [What works today](#-what-works-today)
- [How a fight works](#-how-a-fight-works)
  - [Seven buttons, plus two for tag](#seven-buttons-plus-two-for-tag)
  - [The rules that make it deep](#the-rules-that-make-it-deep)
- [Modes](#-modes)
- [Controls](#-controls)

</td>
<td valign="top" width="33%">

**The cast and the world**

- [The models](#-the-models)
  - [How a model is built](#how-a-model-is-built)
  - [Every model in numbers](#every-model-in-numbers)
- [The roster](#-the-roster)
  - [Traits](#traits-the-button-that-makes-each-fighter-themselves)
- [Stages](#-stages)
- [Originality](#-originality)

</td>
<td valign="top" width="33%">

**The engine**

- [Under the hood](#-under-the-hood)
  - [The simulation](#the-simulation-one-typed-array-60-steps-a-second)
  - [The loop](#the-loop) · [Phases](#phases-of-a-match)
  - [Rendering](#rendering) · [Input](#input) · [Sound](#sound)
  - [How the clips are made](#how-the-clips-on-this-page-are-made)
- [Speed budgets](#-speed-budgets)
- [Done means tested](#-done-means-tested)
- [Roadmap](#-roadmap) · [Run it](#-run-it)

</td>
</tr>
</table>

</details>

<br/>

## ✦ The story

> *Nine cities once swore an oath that kept their powers in balance.*
> *For three hundred years it held.*
> *On the night of the three-hundredth Weighing, somebody cut it.*
> *Now a diver, a quarryman, a drummer and a retired boxer have to decide what a promise is worth.*

For three hundred years the world's powers slept, braided into the oath like the strands of a rope. When the rope is cut, its nine strands fall on the nine cities as **nine falling lights**, and the power pours into people where their hearts already were: a harbour rescue diver in the water, a drummer mid-beat, a quarry foreman in the stone. Most people get a small, strange gift. A few dozen get something enormous. And high above the cities, in a court that hangs in the sky, **The Regent** opens his eyes. He swore the first oath, ruled for forty years and never gave the power back, and around his head the nine iron moons of his crown flicker back to life.

Twelve chapters, written, and already playable as scenes and fights. Later the scenes become cutscenes in the game engine that cut straight into the fights.

<div align="center">
<img src="docs/readme/clips/story.webp" alt="Story mode, chapter 1: the last line of the scene Forty Metres, then the chapter card and the first fight, Meridian against Velvet Hammer on Tidal lock" width="60%"/>

<sub>Story mode today, recorded from the game: the closing line of chapter 1's scene <i>Forty Metres</i>, then the chapter card and its first fight, Meridian against Velvet Hammer on Tidal lock, both in their full bodies. Scenes are text and portraits for now; the line and the card are held long enough to read, and the fight runs at real speed.</sub>
</div>

<br/>

## ◉ What works today

| | Part | State |
|:-:|:--|:--|
| ✅ | **1 vs 1** against the computer or a second player, best of three, 90-second rounds | <!-- versus-today:start -->Playable in grey box: 24 fighters, 6 stages and the training room<!-- versus-today:end --> |
| ✅ | **Computer opponent**, six levels from *Learning* to *Relentless* | Playable; measured in Node, level 6 beats levels 1 and 3 in 32 of 32 matches each ([numbers](#-modes)) |
| ✅ | **Training**: frame data on screen, hit boxes, dummy recording and playback, instant reset | Playable |
| ✅ | **Deterministic sim**: same inputs, same fight, save and restore in one call | Tested (see [Tests](#-done-means-tested)) |
| ✅ | **Renderer**: shadowed key light, MSAA, post, dynamic resolution, super camera | Running; <!-- bodies-today:start -->all 24 fighters in full skinned bodies<!-- bodies-today:end --> |
| ✅ | **Sound**: synthesised hits, music that follows the match, announcer | Running |
| 🟡 | **2 vs 2 Tag**: tags, assists, paid tag cancels, duo supers, red health, shared team meter, KO hand-over | Playable against the computer or a friend; polish under way |
| 🟡 | **Ladder** and **Lessons** | Screens built; they grow with the roster |
| 🟡 | **24 fighters** | <!-- fighters-today:start -->24 of 24 playable in grey box; all 24 in full skinned bodies<!-- fighters-today:end --> |
| 🟡 | **12 stages** | <!-- stages-today:start -->6 in the game (Neon freight yard, Opera house, Slate quarry, Tidal lock, Forest of glass, Glacier station), all 12 designed, plus a grey-box training room<!-- stages-today:end --> |
| 🟡 | **Story mode**: 12 chapters | Playable as scenes and fights; the in-engine cutscenes come after the fighting mode is polished |
| ⚪ | **Speed on a real Mac** | Not measured yet. This build machine has no graphics chip ([why that matters](#-speed-budgets)) |
| ⚪ | **Online** | Only after everything else, and only with rollback |

<br/>

## ⚔ How a fight works

<table>
<tr>
<td width="52%" valign="top">

### Seven buttons, plus two for tag

| Input | What it does |
|:--|:--|
| **L · M · H** | Light, Medium, Heavy attacks |
| **T** | **Trait**: the one button nobody else has |
| **Throw** | Grabs; escapable in a 7-frame window |
| **Guard** | Hold back or hold Guard; press it on time for a Perfect Guard |
| **Interact** | Use the stage: posts, hooks, valves |
| **Tag · Assist** | 2 vs 2 only: swap fighters, or call your partner in |

**8-frame input buffer**, 5-frame link window, forgiving motions (15 frames, 24 for doubles), button pairs within 2 frames, 40 frames of charge.

</td>
<td width="48%" valign="top">

### The rules that make it deep

- **High, mid, low, overhead, unblockable**, throws
- **Counter hits** (120% damage) and **punishes** (110%)
- **Strings, special cancels, launchers**, juggles with a 6-point limit and growing gravity
- **Wall splats, ground bounces, crumples**
- **Damage scaling** 100, 100, 80, 70, 60 … down to 20%
- **Perfect Guard**: a 4-frame window, hands the turn back, a miss is punished
- **Vow**: once a match, both fighters secretly stake meter; the winner heals or strikes
- **Stages break**: a floor or a wall gives way and the fight moves into a second area

</td>
</tr>
</table>

<div align="center">
<img src="docs/readme/oath.svg" alt="The Oath meter: four bars; one for an Oath move, two for Unbind, four for a super" width="100%"/>
</div>

<div align="center">
<img src="docs/readme/fx/meter.svg" alt="The Oath meter filling from 0 to 4,000 as real hits and blocks land, a lamp lighting at each full bar, an Oath version spending one bar and the super spending all four" width="100%"/>

<sub>The meter as the sim played it: hits and blocks build it, an Oath move spends one bar, the super spends all four.</sub>
</div>

<details open>
<summary><b>The meter in numbers</b> (from <code>data/rules.json</code>)</summary>

<!-- meter:start -->

| | |
|:--|:--|
| Meter | 0 to 4,000, in bars of 1,000; carried over between rounds |
| Filling it | each hit's meter value × 400% on hit, × 300% on block; whoever is hit or blocks gets 60% of that. Walking forward: +1 every 8 frames. Perfect Guard +80, throw escape +30 |
| Oath move | 1,000 (1 bar): the stronger version of a special |
| Super | 4,000 (4 bars); meter does not grow during your own super |
| Unbind (G+X) | 2,000 (2 bars): breaks out of a combo of 2+ hits, 26 frames invulnerable, pushes the attacker 180 cm away; 1 a round, then 600 frames of cooldown |
| Vow (I+X) | once a match, after 600 frames, opened by a strike that hits. Both players stake 0 to 3 bars in secret (none, L, M or H) over 120 frames; the bigger stake wins (a tie goes to whoever opened it) and picks Mend (L, heal) or Strike (H, damage): 600 + 400 a bar staked, at most 3,000. A Strike cannot KO |

<!-- meter:end -->

</details>

<details>
<summary><b>Combos, timing and defence in numbers</b> (from <code>data/rules.json</code>)</summary>

<!-- combo:start -->

| | |
|:--|:--|
| Damage scaling | 100, 100, 80, 70, 60, 50, 45, 40, 35, 30, 25, 20% by hit number, then the last value; a combo that starts with a light, medium or heavy keeps 85 / 95 / 100% of the rest |
| Damage floors | supers never below 40%, specials 15%, normals 10%, throws 100% |
| Juggles | 6 points; each hit adds 8% gravity (up to 180%) and launches 6% lower (not below 55%); one ground bounce and one wall splat a combo |
| Long combos | after 180 frames, hitstun shrinks by 1 every 30 frames; a combo ends at 300 frames |
| Counter hit | 120% damage, extra hitstun, +50% meter; a heavy counter hit spins them |
| Punish | 110% damage, +2 frames of hitstun, +100% meter; a punish throw cannot be escaped |
| Hit stop | 5, 7, 10, 11, 14 frames on hit and 4, 6, 8, 9, 10 on block, light to super |
| Knockdowns | soft: 36 frames down + 16 to stand; hard: 54 + 18; fully invulnerable while getting up |
| Throws | escape with X within 7 frames; two throws at once both escape |
| Perfect Guard | press G within 4 frames of the hit (6 against projectiles): no chip, the attacker is pushed 40 cm and locked out for 10 frames |

<!-- combo:end -->

</details>

**Feel.** Hit stop runs from 4 frames (a blocked light) to 14 (a super), with a camera push, dust, sweat, debris, sparks, and impact sound layered from the hit, the cloth and the room. *A heavy hit must be felt with the sound off.*

**Every move is data.** Each fighter is one JSON file: startup, active, recovery, damage, hit and hurt boxes, cancels, juggle points, meter. The game, training mode, the computer opponent and the test tools all read the same file, so what training shows is what the game does. This is Meridian's close medium kick, exactly as it ships:

```jsonc
// data/fighters/meridian.json  ("Keel knee"; empty fields and tags left out)
{ "id": "c5M", "name": "Keel knee", "kind": "normal", "input": "5M", "from": ["stand"], "closeWithin": 75,
  "startup": 5, "active": 3, "recovery": 13,
  "hits": [{ "at": 6, "len": 3, "box": [[12, 70, 44, 50]], "damage": 550, "guard": "mid",
             "hitstun": 18, "blockstun": 14, "hitstop": 7, "push": [14, 18], "juggle": 1,
             "meter": [40, 20], "strength": 1 }],
  "cancel": ["chain", "special", "super"], "chain": ["5MM", "c5H", "f5H", "2H", "3H"],
  "onHit": 3, "onBlock": -1,          // written by tools/framedata.mjs, checked by the tests
  "anim": "knee", "hurtExtra": [[6, 15, 12, 70, 32, 50]] }
```

<div align="center">
<img src="docs/readme/fx/frame-timeline.svg" alt="Meridian's 5L, 214M and 236236H as strips of 60 Hz frames: startup, active and recovery cells, a playhead that stops for hit stop and the super flash, and the advantage on hit and on block" width="100%"/>

<sub>Frame data, played back: Meridian's 5L, 214M and 236236H as 60 Hz cells. The playhead runs on the sim's own trace, so it stops dead for hit stop and for the super flash.</sub>
</div>

<div align="center">
<img src="docs/readme/framedata.webp" alt="Training mode: Meridian's six-hit combo shown one sim frame at a time, with hit boxes and a frame-data strip" width="88%"/>

<sub>Training mode with hit boxes on: Meridian's Ankle tap, Short stroke, Keel knee, Hull breaker, Following sea, then the Sounding line special (`2L` `5L` `5M` `5H` `5H` `214H`). Every sim frame, at half speed. The buttons were pressed as real keys, one frame at a time, and the strip underneath is drawn from what the game itself reported on each frame.</sub>
</div>

<div align="center">
<img src="docs/readme/fx/hitboxes.svg" alt="Meridian's far 5L and 623M stepping frame by frame: teal hurt boxes, orange hit boxes appearing on their real frames, and the invulnerable frames of the rising reversal" width="100%"/>

<sub>Hit boxes against hurt boxes, frame by frame, recorded from the sim's view: a far 5L, and the strike-invulnerable rise of 623M.</sub>
</div>

<br/>

## ◎ Modes

| Mode | What it is | State |
|:--|:--|:--|
| **Fight · 1 vs 1** | You and your fighter against the computer or a friend. Pick both fighters, the stage and the difficulty. Best of three. Rematch, change fighters or go back from the results screen. | ✅ playable |
| **Fight · 2 vs 2 Tag** | Pick two fighters, in order. Health is per fighter, meter per team. Half of the damage you take is red health, which a fighter wins back while resting off screen. Tag in your partner, call them in for an assist to extend a combo or cover an approach, or spend a bar to tag-cancel a hit into your partner's entry attack. Once your super has hit, press Tag and your partner comes in with their own super: the duo super. A knocked-out point fighter is replaced automatically; lose both and you lose the round. 120-second rounds. | 🟡 playable, being polished |
| **Training** | Frame data on screen, hit boxes, input display, record the dummy and play it back, reset to the middle or either corner in one key. | ✅ playable |
| **Ladder** | Eight fights to your fighter's ending. | 🟡 grows with the roster |
| **Lessons** | Real fighting-game basics, then combo trials. | 🟡 sample lessons |
| **Story** | 12 chapters across the nine cities, about three hours, playing as 12 fighters. Each chapter is scenes and best-of-three fights against the computer; progress is saved after every step. Anything not built yet is stood in for, and the fight card says so. | 🟡 playable as scenes and fights |
| **Weekly gauntlets · Collection** | Changed rules each week; costumes and colours earned by playing. No purchases, ever. | ⚪ later |

<div align="center">
<img src="docs/readme/tag.svg" alt="2 vs 2 tag: the fighter on point takes hits, half the damage turns red, a tag swaps the two and the resting fighter wins the red health back; cards for assist, tag, tag cancel and knockout" width="100%"/>
</div>

<div align="center">
<img src="docs/readme/tag.webp" alt="2 vs 2 tag in the game: Meridian's five-hit string, a tag cancel for one bar into Kiln's Comet shoulder and wall splat, then her Sun orb, 8 hits and 2,416 damage" width="88%"/>

<sub>2 vs 2 Tag in the real game, at real speed: Meridian's five-hit string, then a tag cancel for one bar brings Kiln in with her Comet shoulder (two hits and a wall splat), and her Sun orb ends it: <b>8 hits, 2,416 damage</b>, the same number the headless sim found. The buttons were worked out frame by frame in Node and pressed as real keys; Gravel Saint is standing still on purpose (no blocking), and both teams are in their full bodies.</sub>
</div>

<details open>
<summary><b>Tag rules in numbers</b> (from <code>data/rules.json</code>)</summary>

<!-- tagrules:start -->

| | |
|:--|:--|
| Rounds | 120 seconds; at time out the team with the higher health % wins |
| Red health | 50% of the damage taken; the resting fighter wins it back after 60 frames, 4 health a frame |
| Tag | the outgoing fighter leaves over 24 frames and can be hit; the incoming one enters at speed 14 and cannot be hit until on screen; 90 frames before the next tag |
| Tag cancel | 1,000 meter, out of a hit or a block; the partner comes in with their entry attack |
| Assist | jumps in over 12 frames, does one move at 80% damage and 50% meter, leaves over 18 frames; 300 frames of cooldown, 600 if it was hit |
| Duo super | during your super, once it has hit: Tag hands over into the partner's super (no extra cost) |
| Knockout | the partner comes in 60 frames later, invulnerable for 30; lose both and the round is lost |

<!-- tagrules:end -->

</details>

<div align="center">
<img src="docs/readme/fx/ai-levels.svg" alt="The six computer levels: a reaction race where each level answers an attack after its real delay in frames, and bars for how often each level blocks, punishes, anti-airs and uses meter" width="100%"/>

<sub>The six computer levels from <code>src/ai/levels.js</code>: a reaction race from 30 frames at level 1 to 13 at level 6, and how often each level blocks, punishes, anti-airs and spends meter.</sub>
</div>

**Computer opponents.** Six levels, named in the menu: *Learning, Easy, Steady, Sharp, Hard, Relentless*. The computer watches the screen like a person does, late: it reads the fight as it was 30 frames ago at level 1 and 13 frames ago at level 6 (a fast human), plus a little jitter. It never reads the other player's buttons. Low levels drop combos and mash; level 6 punishes, anti-airs, perfect-guards and learns your habits. Every chance below is rolled once per situation (an attack seen, a jump seen), never per frame, from `src/ai/levels.js`:

<!-- cpu:start -->

| Level | In the menu | Reacts after | Blocks what it sees | Punishes | Anti-airs | Drops a combo | Escapes throws | Perfect guards | Longest route |
|:-:|:--|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| 1 | Learning | 27–38 frames | 55% | 12% | 18% | 40% | 5% | 0% | 2 moves |
| 2 | Easy | 23–33 frames | 64% | 30% | 32% | 28% | 12% | 0% | 2 moves |
| 3 | Steady | 20–28 frames | 74% | 50% | 50% | 16% | 25% | 0% | 3 moves |
| 4 | Sharp | 17–24 frames | 84% | 70% | 66% | 8% | 40% | 4% | 4 moves |
| 5 | Hard | 15–20 frames | 92% | 87% | 84% | 3% | 62% | 10% | 6 moves |
| 6 | Relentless | 13–16 frames | 97% | 96% | 94% | 1% | 82% | 18% | 6 moves |

<!-- cpu:end -->

Those are the settings. What they add up to is measured by `tests/ai/match.test.mjs`, which plays level 6 against level 1 and level 3 in Node: level 6 won 32 of 32 matches against both, blocked 79% of the attacks it saw coming, punished 80% of blocked unsafe moves, anti-aired 68% of jumps (only 13% of jump-ins landed), escaped 87% of throws and spent a full bar on a super once a match. In 2 vs 2 a level 6 team beat a level 1 team 4–0, tagging 2.5 times and calling 10.8 assists a match.

<br/>

## ⌨ Controls

Everything can be remapped in Settings, and the choice is saved. Two players fit on one keyboard; gamepads use the standard layout and can be plugged in at any time.

| Action | Player 1 | Player 2 (number pad) | Laptop preset, P1 · P2 | Gamepad |
|:--|:-:|:-:|:-:|:-:|
| Move | `W` `A` `S` `D` | arrows | `WASD` · arrows | d-pad or left stick |
| Light · Medium · Heavy | `U` `I` `O` | `4` `5` `6` | `R T Y` · `I O P` | left face · top face · right bumper |
| Trait | `J` | `1` | `F` · `K` | bottom face |
| Throw | `K` | `2` | `G` · `L` | right face |
| Guard | `L` | `3` | `H` · `;` | left bumper |
| Interact | `;` | `0` | `V` · `.` | right stick press |
| Tag · Assist | `M` `,` | `7` `8` | `B N` · `, /` | left trigger · right trigger |
| Pause | `Esc` | `Esc` | `Esc` | Start |

`` ` `` toggles the frame counter. In training: `Backspace` resets, `7` `8` `9` reset to the left, middle or right, `0` records the dummy, `-` plays it back.

<br/>

## ◆ The models

<div align="center">
<img src="docs/readme/turntable.webp" alt="Eight of the fighters' 3D models turning on the spot in a four by two grid: Meridian, Gravel Saint, The Curfew, Caber, Sable Choir, Tin Prophet, Velvet Hammer and The Regent" width="100%"/>

<sub>Eight of the 24, turning in the fighter viewer under the game's own Tidal lock light (a shadow-mapped key, a fill and two rims): 48 steps of 7.5°, each a real render of the near model (33k to 45k triangles, 75 bones, relaxed pose). Recorded by <code>tools/readme/turntable.cjs</code>.</sub>
</div>

Every fighter is a full skinned 3D model. Each one is built entirely from code by `tools/charbuild/build.py <id>`, with no sculpting tool and no bought assets. A costume file, `tools/charbuild/costumes/<id>.py`, describes the body, face, hair, clothing layers and props, and the builder turns it into a game-ready mesh, textures and rig in `assets/fighters/<id>/`.

### How a model is built

| Stage | What happens |
|:--|:--|
| **Body** | Signed-distance fields for a 75-bone skeleton. Body types differ: men get wider shoulders (×1.07), narrower hips (×0.92), a thicker neck and arms, and stronger lats. Everyone gets fuller deltoids, biceps and forearms. |
| **Face** | A head mesh of about 9.3k triangles, shaped from the fighter's art sheet: face width and height, cheekbones, jaw, nose projection and brow ridge. Mouth parts are built separately. Short, dense beards with dark roots; hair caps that cut cleanly around the ears and sit under headwear. |
| **Costume** | Cloth, leather, metal and props, each modelled with real thickness, seams and folds. Layered gear such as harnesses, bandoliers, coats, aprons and armour sits on top. |
| **Mesh** | Marching cubes, then edge-length-limited simplification with flip and sliver checks, so cloth has no long shards. Two levels of detail: at most 45k triangles near and 12k far. |
| **Textures** | UV charts packed without overlapping texels. Painted skin, hair and gear maps in two colour sets (A and B). |
| **Shading** | Matte skin (roughness 0.56–0.62, oilier T-zone, moist lips), a soft subsurface fill on the shadow side, and fine pores in close-ups. Each cloth material has its own roughness floor, plus weave, knit and leather-grain detail. |
| **Rig** | 75 bones, linear-blend skinning on the GPU; four poses (bind, relaxed, guard, punch) and five face expressions (effort, pain, contempt, triumph, blink) blended in at run time. |

Trait effects are drawn on top of the model in `src/render/kitfx.js`. For example, the Regent's pitted iron moons orbit his head on three tilted rings, and star-freckle constellations cover his face and hands.

<div align="center">
<img src="docs/readme/models.webp" alt="All 24 fighters as skinned 3D models, front view, in a 6 by 4 grid" width="100%"/>

<sub>All 24, front view, in the fighter viewer (<code>tools/charbuild/viewer.html</code>), under the game's own Tidal lock key light.</sub>
</div>

### Every model in numbers

<details>
<summary><b>Triangles, vertices, bones and memory for all 24</b> (read from <code>assets/fighters/*/model.json</code>)</summary>

<!-- models:start -->

| Fighter | Height | Near triangles | Far triangles | Vertices (near) | Bones | Materials | Textures on the GPU | Mesh buffers |
|:--|:-:|--:|--:|--:|:-:|:-:|--:|--:|
| **Meridian** | 1.82 m | 44,692 | 11,628 | 36,949 | 75 | 15 | 8.7 MB | 1.9 MB |
| **Gravel Saint** | 2.01 m | 44,779 | 11,687 | 42,364 | 75 | 15 | 8.7 MB | 2.1 MB |
| **The Curfew** | 1.76 m | 39,324 | 11,460 | 32,905 | 75 | 15 | 8.7 MB | 1.7 MB |
| **Staccato** | 1.71 m | 44,357 | 11,883 | 36,671 | 75 | 15 | 8.7 MB | 1.8 MB |
| **Kiln** | 1.65 m | 44,590 | 11,526 | 37,940 | 75 | 15 | 8.7 MB | 1.9 MB |
| **Breaker Nine** | 1.88 m | 35,998 | 11,746 | 32,564 | 75 | 15 | 8.7 MB | 1.6 MB |
| **Understory** | 1.74 m | 41,810 | 11,032 | 34,695 | 75 | 15 | 8.7 MB | 1.7 MB |
| **Paper Tiger** | 1.68 m | 43,537 | 11,077 | 34,997 | 75 | 15 | 8.7 MB | 1.8 MB |
| **Ninefold** | 1.85 m | 43,846 | 11,544 | 42,734 | 75 | 15 | 8.7 MB | 2.0 MB |
| **Drydock** | 1.96 m | 40,460 | 11,872 | 35,951 | 75 | 15 | 8.7 MB | 1.8 MB |
| **Sable Choir** | 1.80 m | 39,501 | 9,005 | 35,515 | 75 | 15 | 8.0 MB | 1.7 MB |
| **Ledger** | 1.90 m | 42,815 | 11,913 | 40,327 | 75 | 15 | 8.7 MB | 1.9 MB |
| **Tangent** | 1.70 m | 36,801 | 11,471 | 29,560 | 75 | 15 | 8.7 MB | 1.5 MB |
| **Caber** | 2.15 m | 44,698 | 10,372 | 40,924 | 75 | 15 | 8.0 MB | 1.9 MB |
| **Carillon** | 1.60 m | 38,622 | 11,582 | 31,367 | 75 | 15 | 8.7 MB | 1.6 MB |
| **Velvet Hammer** | 1.72 m | 40,546 | 11,898 | 34,635 | 75 | 15 | 8.7 MB | 1.8 MB |
| **Tremolo** | 1.77 m | 39,493 | 11,887 | 35,336 | 75 | 15 | 8.7 MB | 1.8 MB |
| **Svalla** | 1.69 m | 41,105 | 11,851 | 34,428 | 75 | 15 | 8.7 MB | 1.8 MB |
| **Mirrorjack** | 1.83 m | 41,404 | 11,890 | 37,003 | 75 | 15 | 8.7 MB | 1.8 MB |
| **Tin Prophet** | 2.22 m | 32,847 | 10,353 | 24,853 | 75 | 15 | 8.0 MB | 1.3 MB |
| **Ossuary** | 1.86 m | 36,104 | 9,682 | 28,844 | 75 | 15 | 8.0 MB | 1.5 MB |
| **Redline** | 1.66 m | 41,193 | 11,175 | 32,925 | 75 | 15 | 8.7 MB | 1.7 MB |
| **Bramble & Burr** | 1.40 m | 39,363 | 11,333 | 34,698 | 75 | 15 | 8.7 MB | 1.8 MB |
| **The Regent** | 2.30 m | 39,379 | 9,815 | 30,721 | 75 | 15 | 8.7 MB | 1.5 MB |
| *all 24* | | *32,847–44,779* | *9,005–11,913* | | | | | |

<!-- models:end -->

</details>

<br/>

## ◈ The roster

<div align="center">
<img src="docs/readme/roster.svg" alt="The 24 fighters as black outlines at true height, traced from their built 3D models, with their hero types" width="100%"/>

<sub>Each outline is traced from the fighter's built model (front view, to scale by the model's own height), so the line-up is the cast as it plays. The rule: if a stranger can name a known hero or villain from an outline, a costume, a move name or a line, it gets redesigned.</sub>
</div>

Twenty-four fighters, from 1.40 m to 2.30 m tall. Each one plays like a classic comic-book hero type, and each one is entirely our own: name, face, costume, colours, emblem, moves and voice. Each is designed with 45+ normals and strings, 6 specials with stronger Oath versions, 2 throws, a Trait, a super, an entrance, 2 victory poses, a finisher, 3 costumes and an ending.

<!-- roster:start -->

| # | Fighter | Hero type | How they fight | State |
|:-:|:--|:--|:--|:--|
| 1 | **Meridian** | Ocean champion | All-rounder; her Trait turns the pull of the stage towards her | ✅ grey box, playable, full body |
| 2 | **Gravel Saint** | Stone-skinned strongman | Grappler; every blocked hit adds armour, throws spend it | ✅ grey box, playable, full body |
| 3 | **The Curfew** | Night detective, no powers | Gadget fighter; grapple line, smoke, caltrops, shutter traps and counters | ✅ grey box, playable, full body |
| 4 | **Staccato** | Stick acrobat, the detective's former partner | Two-stick rushdown; flips, wall bounces, hits that land on the beat | ✅ grey box, playable, full body |
| 5 | **Kiln** | Golden hero with a dark half | Two stances: radiant (flight and light) and void (pull and dread) | ✅ grey box, playable, full body |
| 6 | **Breaker Nine** | Magnetism master | Zoner; pulls and throws metal, magnetic fields, levitation | ✅ grey box, playable, full body |
| 7 | **Understory** | Plant controller | Traps; vines, spores, and pollen that charms | ✅ grey box, playable, full body |
| 8 | **Paper Tiger** | Chaos trickster | Chaos trickster; gag weapons, paper decoys, clouds of laughing dust | ✅ grey box, playable, full body |
| 9 | **Ninefold** | Psychic | Setup; telekinetic throws, a mind echo, a burning overload super | ✅ grey box, playable, full body |
| 10 | **Drydock** | Hellfire rider | Heavy; burning chain pulls, fire trails, a motorbike charge | ✅ grey box, playable, full body |
| 11 | **Sable Choir** | Warrior princess | Warrior; spear reach, bracer deflects, leaping slams, war cry | ✅ grey box, playable, full body |
| 12 | **Ledger** | Super-soldier with a thrown shield | Shield fighter; thrown vault-door shield that rebounds, block counters | ✅ grey box, playable, full body |
| 13 | **Tangent** | Sorcerer | Sorcerer; doorways, binding lines, mirror shards | ✅ grey box, playable, full body |
| 14 | **Caber** | Rage giant | Rage giant; the more he is hit, the bigger and harder he hits | ✅ grey box, playable, full body |
| 15 | **Carillon** | Line-swinging wall-crawler | Swinger; swings, zips, sticky lines, wall cling | ✅ grey box, playable, full body |
| 16 | **Velvet Hammer** | Storm fighter with a war hammer | Thunder fighter; lightning, maul throw and recall, flight | ✅ grey box, playable, full body |
| 17 | **Tremolo** | Flying powerhouse | Flying powerhouse; flight, heat note, frost note, huge throws | ✅ grey box, playable, full body |
| 18 | **Svalla** | Frost elemental | Frost elemental; ice floors, slides, ice armour | ✅ grey box, playable, full body |
| 19 | **Mirrorjack** | Shape-shifter | Shape-shifter; copies moves and looks, stretch strikes | ✅ grey box, playable, full body |
| 20 | **Tin Prophet** | Armoured genius | Armoured; palm blasts, flight, swappable arm modules | ✅ grey box, playable, full body |
| 21 | **Ossuary** | Clawed berserker who heals | Berserker; bone claw flurries, healing that makes him reckless | ✅ grey box, playable, full body |
| 22 | **Redline** | Speedster | Speedster; the fastest in the game, afterimages, heat-streak dash | ✅ grey box, playable, full body |
| 23 | **Bramble & Burr** | Trick archer and a hunting hawk | Pair; trick arrows while the hawk dives and harries | ✅ grey box, playable, full body |
| 24 | **The Regent** | Cosmic tyrant, final boss | Final boss; changes one rule of the match each round | ✅ grey box, playable, full body |

<!-- roster:end -->

### Traits: the button that makes each fighter themselves

Every fighter has one **Trait** button (`J`) that works like nobody else's. One line each, from the fighter's own data file:

<div align="center">
<img src="docs/readme/fx/traits.svg" alt="A grid of all 24 fighters, each card cycling through its trait description, its T and 2T moves, and a small animated ring for the trait value and its range" width="100%"/>

<sub>24 fighters, 24 traits: each card cycles through its trait, its T and 2T moves, and the range of its value.</sub>
</div>

<details open>
<summary><b>All 24 traits</b></summary>

<!-- traits:start -->

| Fighter | Trait | What the button does |
|:--|:--|:--|
| **Meridian** | Undertow | Hold Trait to pull the tide toward you: it drags your opponent in and bends their shots. |
| **Gravel Saint** | Slate layers | Every hit you block lays stone on your skin. Stone armours your heavy hits; your throws spend it for damage. |
| **The Curfew** | Cordon | Fire cable cordons across the floor. They wall your opponent in and stop their shots, and a cornered opponent builds no meter. |
| **Staccato** | Tempo | He fights to a beat. Land or get blocked on the beat to build groove: each groove makes you faster and hit harder. Miss two beats and it fades. |
| **Kiln** | Eclipse | Radiant: long reach, an air dash and a floating jump, but your light burns down as you fight. |
| **Breaker Nine** | Field lines | Drive magnetic anchors into the floor and build charge. |
| **Understory** | Spore beds | Sow spore beds on the floor. An armed bed bursts when your opponent stands on it, and you can sink into the moss and rise from any bed. |
| **Paper Tiger** | Decoy | Send in a decoy that repeats your next move a beat late. |
| **Ninefold** | Mind echo | Leave a see-through echo of yourself. Every special you do while it stands, it does again nine beats later from where it stands. |
| **Drydock** | Drowned fire | Throw the hook to tow your opponent in. |
| **Sable Choir** | Bracers and war cry | Trait crosses your bracers: strikes are knocked aside and answered, shots fly back the way they came. |
| **Ledger** | The vault door | Your shield is thrown and always comes back, hitting again on the way home. While it is out, its moves are gone: down+Trait calls it home. |
| **Tangent** | Doorways | Trait draws a doorway (two at most). Down+Trait steps through one and out of the other. |
| **Caber** | The Muir temper | Every hit you take lets the temper out: three steps, each one bigger, harder hitting (+5% a step) and, from the second, armoured on heavies and specials. |
| **Carillon** | Bell-rope | Trait swings you forward on a line, kicking on the way down. In the air, Trait zips you up. Down+Trait throws a resin line that slows them. |
| **Velvet Hammer** | The storm and the tide | Throw the maul and it always comes home, hitting on the way back; while it is out you fight with your fists (quicker versions of five normals). |
| **Tremolo** | Resonance | Trait takes off: you fly free until you press Trait again or the note runs out. |
| **Svalla** | Verglas | Trait spreads ice on the floor. On your ice you slide fast; on it your opponent slips and slides further when knocked down. |
| **Mirrorjack** | Understudy | Trait watches: a special your opponent starts during it is yours, twice. 22 then does it back to them (Encore). |
| **Tin Prophet** | Change ringing | Trait changes arms: Bell (a palm blast), Lamplighter (a flame, extra chip) or Mason (an armoured palm, armour on heavies). |
| **Ossuary** | Marrow | Damage you take leaves marrow you can heal back; healing builds frenzy. Hold Trait to let your wounds close. |
| **Redline** | Redline | Dashing and specials heat you up. Hot, you are faster and your specials hit harder; at the redline you overheat and slow down. |
| **Bramble & Burr** | Fetch | Burr hovers at your shoulder. Trait sends him diving, Forward+Trait sends him to snatch them toward you, Back+Trait calls him home. |
| **The Regent** | Decree | Each round you lay down one rule of the match, shown to both players and binding you too. |

<!-- traits:end -->

</details>

**Traits in motion.** Recorded from the game. In the first three the buttons were worked out frame by frame in Node and pressed as real keys, against an opponent who only does what the clip needs; the Regent's clip is level 6 against level 6.

<table>
<tr>
<td width="50%" align="center" valign="top"><img src="docs/readme/clips/tremolo_flight.webp" alt="Tremolo takes off, fires an Air heat note from above, the note rings, then he swoops down with Downstroke and Second stroke" width="100%"/><br/><sub><b>Tremolo · Resonance.</b> Trait takes off and he flies free. An Air heat note from above (2 hits), the note it leaves rings a moment later, then he swoops in with Downstroke and Second stroke and lands: 5 hits, 2,380 damage on a Gravel Saint who stands still.</sub></td>
<td width="50%" align="center" valign="top"><img src="docs/readme/clips/mirrorjack_encore.webp" alt="Mirrorjack watches Meridian throw her Brine lance, copies it, jumps it, then throws it back at her twice with Encore" width="100%"/><br/><sub><b>Mirrorjack · Understudy.</b> He watches with Mirror as Meridian throws her Brine lance, so the lance is his now. He jumps it, then plays it back at her twice with Encore, at 80%: 560 damage each.</sub></td>
</tr>
<tr>
<td width="50%" align="center" valign="top"><img src="docs/readme/clips/burr_fetch.webp" alt="Bramble and Burr: Burr dives at Meridian and knocks her down, snatches her closer, then a Bell arrow catches her as she stands" width="100%"/><br/><sub><b>Bramble &amp; Burr · Fetch.</b> Trait sends Burr diving and he knocks Meridian down; Forward + Trait sends him to snatch her closer; a Bell arrow meets her as she stands: 3 hits, 1,350 damage.</sub></td>
<td width="50%" align="center" valign="top"><img src="docs/readme/clips/regent_decree.webp" alt="The Regent lays down his decree for the round, Short day, and the round clock runs at double speed" width="100%"/><br/><sub><b>The Regent · Decree.</b> Each round he lays down one rule that binds both fighters. Here it is <i>Short day</i>, “I have waited long enough. You needn&#39;t.”: the round clock runs at double speed.</sub></td>
</tr>
</table>

<br/>

## ▦ Stages

Twelve stages, each with life in the background, a mood of its own, things to use, one floor or wall that breaks, and a **second area** below or behind it. ✅ marks the ones already in the game.

<table>
<tr>
<td width="56%" valign="top">

**Tidal lock, at night**, the stage in the clips on this page: the fight starts on the timber walkway on top of a closed sea gate. Break the deck at the mitre joint with hard knockdowns, ground bounces or a super, and both fighters drop seven metres into the drained lock chamber, where the walls splat. Things to use: buoy posts, cargo hooks and a sluice wheel up top; iron rungs, fish crates and a culvert valve below.

</td>
<td width="44%" valign="top">

<!-- stages:start -->

| Stage | Breaks | Second area | |
|:--|:--|:--|:-:|
| Tidal lock, at night | floor | lock chamber | ✅ |
| Slate quarry, in a storm | floor | old gallery | ✅ |
| Opera house, on fire | floor | trap room | ✅ |
| Forest of glass | floor | the roots | ✅ |
| Orbital elevator | wall | Halfway platform |  |
| Drowned crypt | wall | drowned street |  |
| Neon freight yard | wall | moving freight train | ✅ |
| Glacier station | floor | blue crevasse | ✅ |
| Paper city | wall | the vault |  |
| Bronze cathedral | floor | ringing chamber |  |
| Highland bridge | floor | gorge ledge |  |
| The Regent's court, above the world | wall | crown room |  |

<!-- stages:end -->

</td>
</tr>
</table>

**As built.** Every stage in the game is two areas, each its own mesh with baked light, loaded with the stage. The triangle counts are read from the built files in `assets/stages/`; each stage's budget is about 170,000 triangles and 24 to 26 draw calls.

<!-- stagebuild:start -->

| Stage | Fight starts on | Width | Triangles | Breaks after | Drops into | Width | Triangles |
|:--|:--|:-:|--:|:-:|:--|:-:|--:|
| Tidal lock | Gate walk | 12.0 m | 36,338 | 4 breaking hits | Lock chamber | 10.4 m | 15,440 |
| Slate quarry | Arrieta's Terrace | 12.0 m | 28,766 | 4 breaking hits | The old gallery | 10.0 m | 7,732 |
| Opera house | The stage | 12.4 m | 38,736 | 4 breaking hits | The trap room | 10.4 m | 26,360 |
| Forest of glass | The Ringing Grove | 12.0 m | 49,584 | 4 breaking hits | The roots | 10.0 m | 7,712 |
| Neon freight yard | Container row | 12.4 m | 52,136 | 3 breaking hits | Night freight | 10.8 m | 23,886 |
| Glacier station | Survey deck | 12.0 m | 48,114 | 4 breaking hits | The blue crevasse | 9.6 m | 12,662 |

<!-- stagebuild:end -->

**Every stage in the game, in motion.** Level 6 against level 6, recorded from the game; each clip is a moment the match itself produced.

<table>
<tr>
<td width="33%" align="center" valign="top"><img src="docs/readme/clips/neon_freight_yard.webp" alt="Neon freight yard: The Curfew punishes Staccato with a six-hit string ending in Coat charge" width="100%"/><br/><sub><b>Neon freight yard.</b> The Curfew punishes Staccato: Kerb tap into a string and Coat charge, 6 hits, 2,173 damage.</sub></td>
<td width="33%" align="center" valign="top"><img src="docs/readme/clips/opera_house.webp" alt="Opera house: Carillon lands a six-hit counter-hit combo on Staccato" width="100%"/><br/><sub><b>Opera house.</b> Carillon counter-hits Staccato and carries him across the stage: 6 hits, 1,799 damage.</sub></td>
<td width="33%" align="center" valign="top"><img src="docs/readme/clips/slate_quarry.webp" alt="Slate quarry: Caber punishes Gravel Saint into the quarry wall" width="100%"/><br/><sub><b>Slate quarry.</b> Caber punishes Gravel Saint and Up she goes sends him into the wall: 4 hits, 2,047 damage.</sub></td>
</tr>
<tr>
<td width="33%" align="center" valign="top"><img src="docs/readme/clips/forest_of_glass.webp" alt="Forest of glass: Meridian punishes Carillon into her super, Fathom crush" width="100%"/><br/><sub><b>Forest of glass.</b> Meridian punishes Carillon and cancels into Fathom crush: 5 hits, 2,979 damage.</sub></td>
<td width="33%" align="center" valign="top"><img src="docs/readme/clips/glacier_station.webp" alt="Glacier station: The Curfew hits Caber with his super and the deck gives way into the crevasse" width="100%"/><br/><sub><b>Glacier station.</b> The Curfew&#39;s super, The long night, lands on Caber, 5 hits, 3,170 damage, and the deck gives way: the fight drops into the blue crevasse.</sub></td>
<td width="33%" align="center" valign="top"><img src="docs/readme/fight.webp" alt="Tidal lock: Meridian punishes Gravel Saint into Fathom crush" width="100%"/><br/><sub><b>Tidal lock.</b> The clip at the top of this page: Meridian punishes Gravel Saint into Fathom crush, 6 hits, 3,570 damage.</sub></td>
</tr>
</table>

**And below the break.** Every stage has a second area. Two of them, as the stage desk's renderer draws them:

<table>
<tr>
<td width="50%" align="center" valign="top"><img src="docs/readme/stills/neon_freight_yard_night_freight.jpg" alt="Neon freight yard's second area: Meridian and Gravel Saint on a moving flatcar under a NIGHT RAIL sign, the city behind" width="100%"/><br/><sub><b>Night freight.</b> Break the wall of the container yard and the fight goes on aboard a moving freight train.</sub></td>
<td width="50%" align="center" valign="top"><img src="docs/readme/stills/opera_house_stage_break.jpg" alt="Opera house: the stage floor caving in under the fighters while the fly tower burns overhead" width="100%"/><br/><sub><b>Opera house.</b> The show goes on while the fly tower burns, until the stage floor caves into the trap room.</sub></td>
</tr>
</table>

<br/>

## ⚙ Under the hood

Plain WebGL2 and JavaScript modules. No engine, no bundler, no packages at runtime, no server: the game is a folder of static files.

<div align="center">
<img src="docs/readme/architecture.svg" alt="Architecture: devices and the CPU feed input; input feeds the deterministic simulation; the simulation fills a view that render, audio and UI read" width="100%"/>
</div>

### The simulation: one typed array, 60 steps a second

- **Integers only.** Distances are fixed point (1 m = 10,000 units), time is frames. No floats, no `Math.random`, no `Date` inside `step()`. The random numbers come from a xorshift32 generator whose state lives inside the fight.
- **Every byte of the fight is in one `Int32Array`**, `m.S`: both fighters, projectiles, stage objects, the round, the timer, the RNG and the last 32 frames of both players' inputs (so motions and the buffer replay exactly). For a 1 vs 1 or a 2 vs 2 match it is **<!-- state-ints:start -->1,063<!-- state-ints:end --> integers, <!-- state-bytes:start -->4,252<!-- state-bytes:end --> bytes**, the same size for both.
- **What the integers hold** (`src/sim/layout.js`):

  | Block | Integers | What is in it |
  |:--|--:|:--|
  | Match | 67 | frame, phase, round, clock, wins, the RNG, hit stop and super freeze, the Vow's stakes, the stage area, cracks and transition, the tag state, the Regent's decree and the rules it changes |
  | Fighters | 4 × 135 | position, speed, facing, health and red health, meter, state, move and move frame, hitstun, combo, juggle points, armour, invulnerability, the input buffer and charge timers, and 16 integers for the fighter's own Trait. Slots 3 and 4 are the tag partners and sit unused in 1 vs 1, which is why both modes are the same size |
  | Entities | 16 × 23 | projectiles, thrown stage objects, echoes and companions such as Burr the hawk, each with its own position, life, hits and owner |
  | Stage objects | 6 × 4 | the things to use in the current area: ready, busy, cooling down or gone |
  | Input history | 2 × 32 | the last 32 raw input words of each player |

- **Save and restore are one `set()` call.** The tests require under 1 ms; on this build machine a save plus a restore takes about 0.2 µs. That is what makes instant training resets, replays and, later, rollback netcode cheap.
- **`hash()`** is a 32-bit FNV-1a over the whole state. Two runs with the same inputs must give the same hash on every frame.
- **Nothing allocates in a round.** No `new`, no array or object literals, no closures, no string building inside `step()`, the renderer's `frame()`, the HUD's `update()` or the CPU's `think()`. Pools are made up front. The tests check the heap. The latest full test run measured 4.5 bytes a frame in the sim (most of it in `hash()`), 30 in the renderer and 21 in skinning, against a budget of 1, so this one is not done yet.
- **Readers never touch the state.** After each step, `fillView()` writes a pre-allocated *view* (metres as floats, names as interned strings) and the sim writes an *event ring* (up to 64 records of 8 integers: hits, blocks, KOs, wall splats, supers). The renderer, audio, interface and computer opponent read only those two.

```js
import { createMatch, step, save, restore, hash, snapshotSize } from './src/sim/sim.js';
const m = createMatch({ fighters: [meridian, gravelSaint], rules, stage, seed: 1, mode: 'versus' });
step(m, bits1, bits2);                        // one frame: two 16-bit input words in, nothing allocated
const snap = new Int32Array(snapshotSize(m)); // 1,063 integers
save(m, snap); /* … */ restore(m, snap);      // the whole fight, back exactly
hash(m);                                      // FNV-1a of every byte
```

The sim, data loader and computer opponent also run in **Node with no browser**, so determinism, combo search and balance are scripts, not opinions.

<div align="center">
<img src="docs/readme/fx/determinism.svg" alt="The sim state as one Int32Array of 1,063 integers, two runs of the same inputs producing the same hash every frame, and a rollback that saves, plays a wrong guess, restores and replays to the same hashes" width="100%"/>

<sub>One <code>Int32Array</code> of 1,063 integers. Two runs give the same hash on every frame, and a rollback saves, guesses, restores and replays to the same hashes.</sub>
</div>

### The loop

<div align="center">
<img src="docs/readme/loop.svg" alt="The fixed-step loop: display frames, 60 Hz sim steps from an accumulator, and an interpolated draw" width="100%"/>
</div>

<div align="center">
<img src="docs/readme/fx/pipeline.svg" alt="One frame of the game: the clock, input poll, the computer opponent, the fixed-step sim, the view and event ring, then audio, renderer and HUD, with the frame budget drawn to scale" width="100%"/>

<sub>One frame, end to end: poll, computer opponent, fixed-step sim, view and events, then sound, renderer and HUD, with the 16.7 ms frame drawn to scale.</sub>
</div>

One `requestAnimationFrame` per display frame: read input, run as many fixed 16.67 ms steps as the clock owes (at most 4; past that the backlog is dropped so the game never spirals), hand each step's events to sound and effects, then draw once, blending the last two states by the leftover time. On a 120 Hz screen every other frame has no new step and the draw blends halfway.

### Phases of a match

```mermaid
stateDiagram-v2
  direction LR
  [*] --> intro
  intro --> fight: Fight!
  fight --> super: super flash
  super --> fight
  fight --> vow: Vow called
  vow --> fight
  fight --> transition: floor breaks
  transition --> fight: second area
  fight --> ko: health 0 or time
  ko --> roundEnd
  roundEnd --> intro: next round
  roundEnd --> matchEnd: two wins
  matchEnd --> [*]
```

### Rendering

- **One shadow pass** from a moving key light, **one MSAA scene pass**, resolve, then **post**: filmic tonemap, grade, vignette, flash and dither. Stage light is baked; each fighter gets a rim light.
- **Dynamic resolution.** The internal picture starts at **0.9 million pixels** whatever the screen density, climbs a step (×1.18) only after **10 steady seconds**, and drops (×0.8) **within half a second** of long frames. The target is allocated once at its largest size; only the viewport changes, so nothing is rebuilt mid-round. Quality presets: *low* (no MSAA, 0.6 MP), *medium* (2× MSAA, 0.9 MP), *high* (4× MSAA, 2.3 MP) and *auto* (4× MSAA, dynamic).
- **The camera** frames both fighters with a slight, living perspective, pushes in on heavy hits, shakes with trauma (there is an option to reduce it), cuts to a close-up for supers and always eases back before control returns.
- **Fighters** are skinned meshes from our own offline sculpt pipeline (`tools/charbuild/`), each with a near version of about 45k triangles and a far one of about 12k. <!-- bodies-list:start -->All 24 fighters<!-- bodies-list:end --> have theirs, 75 bones each. A match waits up to 6 seconds (`RENDER_WAIT_MS` in `src/main.js`) for the models to stream in; on a slow connection it starts on jointed grey-box stand-ins and swaps in the full bodies when they arrive.

### Input

One 16-bit word per player per frame: `L M H T X G I` buttons, four directions, Start, Tag and Assist. Devices give absolute directions; the sim turns them into forward and back from the fighter's facing. Left and right together count as neither, up and down together as up. A key tapped and released between two frames is latched so the sim still sees it. The target is at most 3 frames from key press to the first visible reaction.

<div align="center">
<img src="docs/readme/fx/input-buffer.svg" alt="A 236 plus Heavy motion entered during recovery waits in the 8-frame input buffer and Brine lance comes out on the first free frame, with the 15-frame motion window and the 5-frame link window marked" width="100%"/>

<sub>236 + H goes in 6 frames early, waits in the 8-frame buffer, and Brine lance comes out on the first free frame.</sub>
</div>

The sim keeps the last 32 frames of both players' words inside the fight state, so motions, the buffer and charge are read from the state itself and replay exactly after a restore:

<!-- input:start -->

| Input rule | Frames |
|:--|:-:|
| A press is buffered for | 8 |
| Link window (next normal after recovery) | 5 |
| Two buttons count as a pair within | 2 |
| A motion (236, 214, 623 …) must finish within | 15 |
| A double motion (236236 …) within | 24 |
| Charge moves hold back or down for | 40 |
| Reversal window on wake-up and block | 8 |
| Releasing a button triggers moves (negative edge) | no |

<!-- input:end -->

### Sound

Every sound is synthesised by our own code at load time (impacts, cloth, rooms, effort voices, the announcer, stage music in stems), in small slices so the page never stalls. Playing a sound takes a pre-made node from a pool, so a round makes no garbage. The music rises with the state of the match. Master, music, effects and voice have separate volumes. Nothing plays before your first click or key press.

### How the clips on this page are made

They are the real game, recorded by `tools/readme/`. A headless Chromium runs the page with a virtual clock put in before the game loads, so the game cannot tell it is not running live, and every tick is exactly one sim step:

```js
// tools/readme/capture.cjs, injected into the page before any game code runs
const STEP = 1000 / 60 + 1e-4; let now = 0; let q = [];
performance.now = () => now;
window.requestAnimationFrame = (cb) => { q.push(cb); return q.length; };
window.__vc = { tick(n) { for (let i = 0; i < n; i++) { now += STEP; const run = q; q = []; for (const cb of run) cb(now); } } };
```

Software WebGL is slow on this machine, so the recorder skips drawing to get to the moment it wants (the sim does not care whether anything is drawn), then draws and screenshots one frame at a time. For the training and tag clips, a Node script first searches the headless sim for the exact frame to press each button (`combo.mjs`, `tagcombo.mjs`), then the recorder presses real keys on those frames, for one player or both. Node and the browser agree: both report the training combo as 6 hits for 2,148 damage and the tag combo as 8 hits for 2,416. The computer-against-computer clips need no search: the same URL and seed replay the same fight, so the moment to record is found by playing the match in Node first (a whole fight takes a few seconds there), and the recorder then skips straight to that frame. The SVG diagrams are drawn by small Python scripts with the game's own fonts turned into outlines; the meter and tag diagrams take their numbers from `data/rules.json` and the lineup from `data/roster.json`.

**Re-recorded, not re-edited.** Rendering is not part of the sim, so when the models were rebuilt every clip could be shot again from the same URL, seed and key presses, and the fight came out frame for frame the same: each new capture's own log (`frames.json`: frame, phase, health, combo and move for every shot) matches the old one, which is how the numbers in the captions are checked.

**The turntable and the outlines** come from the fighter viewer, `tools/charbuild/viewer.html`, driven by `tools/readme/turntable.cjs` under the same kind of virtual clock: it turns the camera round the model in 7.5° steps and screenshots each one, and `turntable.py` lays the eight turning fighters out as one grid. With `--mask` it skips the viewer's floor and clears to pure magenta instead; `modelsil.py` keys that out, traces the edge with marching squares, simplifies it (Douglas–Peucker, 0.55 px) and scales it by the viewer's own camera (30° field of view from 2.05 heights away), which gives `roster.svg` its outlines in true centimetres.

<details>
<summary><b>Every clip on this page, and the run that made it</b></summary>

| Clip | Run | Recorded | Frames | The log says |
|:--|:--|:--|:-:|:--|
| Hero, Tidal lock (`fight.webp`) | `?mode=versus&test=cpu&level=6&seed=3` Meridian v Gravel Saint | from frame 4,040, every 2nd frame | 110 | 6 hits, 3,570 |
| Training combo (`framedata.webp`) | `?mode=training`, boxes on, close reset; 205 key frames from `combo.mjs` | every frame, half speed | 122 | 6 hits, 2,148 |
| 2 vs 2 tag (`tag.webp`) | `?mode=tag`, no computer on either side; player 1's key frames from `tagcombo.mjs` | every 2nd frame after 221 skipped | 106 | 8 hits, 2,416 |
| Tremolo · Resonance | `?mode=versus` Tremolo v Gravel Saint, keys found in Node | every 2nd frame | 125 | 5 hits, 2,380 |
| Mirrorjack · Understudy | `?mode=versus` Mirrorjack v Meridian, keys for both | every 2nd frame | 131 | 2 × 560 |
| Bramble & Burr · Fetch | `?mode=versus` Bramble & Burr v Meridian, keys found in Node | every 2nd frame | 145 | 3 hits, 1,350 |
| The Regent · Decree | `?mode=versus&test=cpu&level=6&seed=3` The Regent v Meridian | from the round call, every 2nd frame | 120 | Short day |
| Neon freight yard | `?mode=versus&test=cpu&level=6&seed=3` The Curfew v Staccato | from frame 7,030 | 100 | 6 hits, 2,173 |
| Opera house | `?mode=versus&test=cpu&level=6&seed=3` Staccato v Carillon | from frame 6,670 | 95 | 6 hits, 1,799 |
| Slate quarry | `?mode=versus&test=cpu&level=6&seed=3` Gravel Saint v Caber | from frame 3,725 | 90 | 4 hits, 2,047 |
| Forest of glass | `?mode=versus&test=cpu&level=6&seed=3` Carillon v Meridian | from frame 4,900 | 100 | 5 hits, 2,979 |
| Glacier station | `?mode=versus&test=cpu&level=6&seed=3` Caber v The Curfew | from frame 4,700 | 120 | 5 hits, 3,170 |
| Story, chapter 1 | `?mode=story&chapter=1&resume=1`, a save put in localStorage | every 3rd frame, the line and card held | 38 | – |
| Turntable (`turntable.webp`) | `tools/charbuild/viewer.html`, 8 fighters | 48 angles each | 48 | – |

Every clip is an animated WebP, 3.6 to 6 seconds long and under 2.6 MB: fights at 30 frames a second (the story at 20, the turntable at 12.5), 480 to 960 pixels wide.

</details>

<details>
<summary><b>Repository layout</b></summary>

```text
index.html            the page: loads src/main.js
src/main.js           boot, the fixed-step loop, the flow between screens
src/sim/              the deterministic fight (sim.js, layout.js, view.js, events.js, traits/)
src/data/load.js      fighter and stage JSON -> compiled typed arrays, once, outside the round
src/ai/               the computer opponent (six levels, reads only the view)
src/input/            keyboard, gamepads, remapping, menu edges
src/render/           WebGL2 renderer, camera, effects, animation, character drawing
src/audio/            synthesised sound, music and announcer
src/ui/               HUD, menus, character select, settings, training panel (DOM)
src/modes/            versus, training, warm-up
data/                 fighters/*.json, stages/*.json, rules.json, roster.json, story/, audio/
assets/               built meshes and textures (fighters, stages)
tests/                one folder per module, plus qa/ and smoke/ (browser)
tools/                frame data, combo search, balance, speed report, character and stage builders
docs/                 the plan, the contract, combat rules, stages, story, art, this page's media
```

</details>

<br/>

## ⏱ Speed budgets

Performance decides what is allowed in the game, and it is checked from the first build.

| Budget | Limit |
|:--|:--|
| Frame rate | **steady 60 fps** on an M1 MacBook Air (8 GB, no fan), Chrome and Safari, for 20 minutes; never below 55 in a super |
| Frame time | script ≤ **4 ms**, graphics ≤ **10 ms** |
| Resolution | starts at **0.9 MP**, climbs after 10 steady seconds, drops within 0.5 s; buffers allocated once |
| Geometry | fighter ≤ 45,000 triangles near and 12,000 far; stage ≤ 200,000; ≤ **90 draw calls** in the worst frame |
| Light | baked stages, one moving key light with a shadow, one rim light per fighter, no screen effect over 1 ms |
| Memory | ≤ **250 MB** on the graphics chip; only the fighters in the match and the stage are loaded |
| Loading | first playable screen ≤ **8 s**, next match ≤ **3 s** |
| Garbage | **none** during a round |

> [!WARNING]
> **No frame rate on this page is real yet.** The machine that builds the game has no graphics chip: Chromium draws WebGL in software there, so its frame times say nothing about a Mac. The numbers that count will come from the speed test run on a real M1 Air.

**The speed test.** *Settings → Video → Speed test* (or `?mode=bench`) plays a fixed 60-second fight: Meridian against Meridian, level 6 against level 6 on Tidal lock, with counter-hit sparks on every hit and a super from each side. One sim step is drawn per screen refresh, so every machine draws the same 3,600 frames, and the card prints a fight hash: same build and same hash means the same fight was measured. **Copy results** puts the frame rate (average, 1% low, worst), script time by part, GPU time, draw calls, triangles, resolution changes and memory on the clipboard.

**What can be measured honestly here** ([`docs/perf.md`](docs/perf.md)):

| Measured on this machine's CPU, in Node | Per frame | Budget |
|:--|--:|--:|
| Sim step and view | 0.009 ms | 0.6 ms |
| Both computer players | 0.006 ms | 0.6 ms |
| Renderer, CPU side (real renderer on a mock WebGL2, with animation and skinning of the full bodies) | 0.150 ms | 2.5 ms |
| Draw calls | 25.4 | 90 |
| Garbage in steady play (latest test run) | 4.5 B in the sim, 30 B in the renderer, 21 B in skinning | 1 B |

<div align="center">
<img src="docs/readme/fx/budgets.svg" alt="Gauges for the speed budgets: script time, GPU time estimate, draw calls, GPU memory, triangles per fighter and stage, save and restore, script by part and garbage per frame by owner, each filled to the latest measurement" width="100%"/>

<sub>The budgets as gauges, each filled to the latest number in the repository. Graphics time is an estimate, because the build machine has no graphics chip; garbage and the largest far models are over budget today, and the gauges show it.</sub>
</div>

The GPU side can only be estimated here: `node tools/gpucost.mjs` counts the work in every shader and models an M1's 7-core GPU. *An estimate, not a measurement*: about 4.6 ms of the 10 ms budget for a fight, 5.2 ms for a super close-up, 4.9 ms with four fighters in tag.

<br/>

## ✓ Done means tested

`node tests/run.mjs` runs every test file in its own Node process and prints one summary (`--browser` adds the tests that open Chromium). Each module owner tests their own module; a separate quality desk tests everyone's work against the contract and never its own.

These are the bars the release has to clear, each checked by a script, not by eye:

- [ ] Every move of every fighter hits, blocks, whiffs and cancels exactly as its data says
- [ ] No infinite combos: a search over all links finds nothing above 55% damage without meter
- [ ] All **276 pairings** played by the computer at least 100 times each; nobody wins under 42% or over 58%
- [ ] Same inputs give the same result over **10,000** random rounds
- [ ] A 60-minute run with no memory growth, no console errors and no graphics errors
- [ ] Speed limits measured in the worst frame of each super, and confirmed on a real Mac
- [ ] Every menu works with mouse, keyboard and controller

The boxes stay empty until the whole roster passes; today the checks run on the fighters that exist.

**Latest full run** (29 December 2026, 10:35 UTC, on this build machine, browser tests not run): **80 test files, 6,329 checks passed, 6 failed, 9 skipped**, in 405 seconds.

| Area | Files | Passed | Failed | What it covers |
|:--|:-:|--:|:-:|:--|
| Stages | 3 | 2,676 | 0 | stage data, areas, breaks, transitions, objects, every stage's built mesh |
| Quality desk | 9 | 1,091 | 1 | every move of every fighter in the real sim, data against the contract, determinism, garbage, combo search |
| Traits | 23 | 671 | 0 | one file per trait: every rule of every fighter's Trait button |
| Combat | 4 | 534 | 0 | frame data, hit and block rules, scaling, juggles, throws, Perfect Guard |
| Interface | 3 | 516 | 0 | HUD, menus, mode flows |
| Input | 3 | 263 | 0 | key and pad mapping, buffer, motions, charge, rumble |
| Simulation | 12 | 192 | 0 | step, save and restore, hash, buffer, decrees, tag |
| Story | 1 | 106 | 0 | every chapter file to the format, the scene player |
| Renderer | 4 | 85 | 0 | models, poses, camera, effects |
| Computer opponent | 5 | 71 | 0 | reaction times, skill per level, tag play, no garbage |
| Sound | 2 | 35 | 0 | synthesis, cues, mixing |
| Speed and garbage | 3 | 28 | 5 | module timings, steady-play garbage, the speed test |
| Browser smoke | 6 | 26 | 0 | the parts that run without a browser (4 browser files skipped) |
| Animation, core | 2 | 35 | 0 | poses for every move, the fixed-step loop |

The six failures at that moment are all garbage or time, none of them a rule of the fight: steady play still makes garbage, **4.5 bytes a frame in the sim** (most of it in `hash()`), **30 in the renderer's effects** (`debrisStep`, `updatePool`), **21 in skinning** (`skeleton.js` `setWorld`, new with the full bodies) and **1.0 in sound**, against a budget of 1 each; the speed-test loop makes 40 bytes a frame; and the combo search ran out of its 180 seconds on a machine shared with many other jobs. Many desks work on the tree at once; the quality desk keeps the live list in [`tests/qa/STATUS.md`](tests/qa/STATUS.md), including everything not yet tested.

<br/>

## 🗺 Roadmap

| # | Milestone | State |
|:-:|:--|:--|
| 0 | Studio, one-page plan, technical contract | ✅ done |
| 1 | **Grey-box fight**: two figures, full rules, 60 Hz sim, training, computer opponent | ✅ playable |
| 2 | **Fighting mode first**: 1 vs 1 and 2 vs 2 Tag against the computer, polished, best of three | 🟡 now: both play in grey box; polish under way |
| 3 | **Speed build** measured on a real M1 Air | 🟡 the speed test is built; waiting for a Mac |
| 4 | **Meridian and Gravel Saint finished** on a finished Tidal lock | 🟡 both bodies and the stage are in; the finishing pass is under way |
| 5 | 8 fighters, 4 stages, ladder, versus | 🟡 the fights are in: 24 fighters and 6 stages play, every fighter in a full skinned body; polish under way |
| 6 | 16 fighters, 8 stages, first half of the story | 🟡 the story plays through as scenes and fights |
| 7 | All 24, all 12 stages, the whole story, lessons, trials | 🟡 every move list is written and every body is built; 6 more stages and the cutscenes to come |
| 8 | Balance, polish, long tests, release | ⚪ |

Every step ends with a playable build. The game is never left broken overnight.

<br/>

## ▶ Run it

No install, no build step, no server-side code. Any static file server works:

```bash
git clone https://github.com/AyanBhardwaj1/LeagueOfJustice.git
cd LeagueOfJustice
python3 -m http.server 8080
```

Then open **http://localhost:8080** in Chrome, Edge, Safari or Firefox. Pick **Fight**, then **1 vs 1**, choose the computer and a level, pick your fighters and fight.

Shortcuts for testing: `?mode=versus&level=6` jumps straight into a fight against level 6, `?mode=training` into training, `?test=cpu` plays the computer against itself forever, and `?fc=1` shows the frame counter.

<details>
<summary><b>Run the tests and tools</b> (Node 22)</summary>

```bash
node tests/run.mjs                 # every test, one summary
node tests/run.mjs sim combat      # only some folders
node tests/run.mjs --browser       # also the tests that open Chromium (Playwright)
node tools/framedata.mjs           # check every move and print the frame data tables
node tools/combosearch.mjs         # search for combos that do too much
node tools/balance.mjs             # computer against computer, every pairing
```

The clips and diagrams on this page are rebuilt by `tools/readme/` ([how](#how-the-clips-on-this-page-are-made)); `python3 tools/readme/sync.py` refreshes the roster and stage tables and the counts from the data.

</details>

<br/>

## ✎ Originality

Every fighter, name, face, costume, emblem, colour scheme, stage, story beat, voice line, logo and piece of music in League of Justice is our own. The roster takes the *kinds* of heroes that make comic books great (the ocean champion, the night detective, the speedster, the cosmic tyrant) and builds new people from them. We never take a name, a face, a costume layout or its colours, an emblem, a signature weapon's design, an origin story, a catchphrase or a voice. If a stranger could look at an outline or a costume and name a known hero or villain, it gets redesigned. The same goes for move names, finishers, the interface and the announcer.

<br/>

<div align="center">

<sub><b>League of Justice</b> · original characters and world · built in the open · no purchases, ever</sub>

</div>
