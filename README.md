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

[Today](#-what-works-today) · [The fight](#-how-a-fight-works) · [Modes](#-modes) · [Controls](#-controls) · [Roster](#-the-roster) · [Stages](#-stages) · [Under the hood](#-under-the-hood) · [Speed](#-speed-budgets) · [Tests](#-done-means-tested) · [Roadmap](#-roadmap) · [Run it](#-run-it)

<br/>

<img src="docs/readme/fight.webp" alt="Meridian lands a six-hit combo on Gravel Saint on the Tidal lock stage" width="88%"/>

<sub>A real fight, not a mock-up: computer (level 6) against computer (level 6) on Tidal lock, recorded frame by frame from the game itself and played back at 30 frames a second. When it was recorded, Gravel Saint was still a grey-box figure; his body has landed since (it is in the training clip below).</sub>

</div>

<br/>

> [!IMPORTANT]
> **League of Justice is being built right now, in the open.** This page describes the game we are making and says plainly what exists today and what does not. Every number on it comes from the code, the data files, the tests or the design documents. Nothing is called finished until a script has tested it.

<br/>

## ✦ The story

> *Nine cities once swore an oath that kept their powers in balance.*
> *For three hundred years it held.*
> *On the night of the three-hundredth Weighing, somebody cut it.*
> *Now a diver, a quarryman, a drummer and a retired boxer have to decide what a promise is worth.*

For three hundred years the world's powers slept, braided into the oath like the strands of a rope. When the rope is cut, its nine strands fall on the nine cities as **nine falling lights**, and the power pours into people where their hearts already were: a harbour rescue diver in the water, a drummer mid-beat, a quarry foreman in the stone. Most people get a small, strange gift. A few dozen get something enormous. And high above the cities, in a court that hangs in the sky, **The Regent** opens his eyes. He swore the first oath, ruled for forty years and never gave the power back, and around his head the nine iron moons of his crown flicker back to life.

Twelve chapters, written, and already playable as scenes and fights. Later the scenes become cutscenes in the game engine that cut straight into the fights.

<br/>

## ◉ What works today

| | Part | State |
|:-:|:--|:--|
| ✅ | **1 vs 1** against the computer or a second player, best of three, 90-second rounds | <!-- versus-today:start -->Playable in grey box: 24 fighters, 4 stages and the training room<!-- versus-today:end --> |
| ✅ | **Computer opponent**, six levels from *Learning* to *Relentless* | Playable; its own unit tests pass |
| ✅ | **Training**: frame data on screen, hit boxes, dummy recording and playback, instant reset | Playable |
| ✅ | **Deterministic sim**: same inputs, same fight, save and restore in one call | Tested (see [Tests](#-done-means-tested)) |
| ✅ | **Renderer**: shadowed key light, MSAA, post, dynamic resolution, super camera | Running; <!-- bodies-today:start -->Meridian, Gravel Saint and Caber in full bodies, the others as grey-box figures<!-- bodies-today:end --> |
| ✅ | **Sound**: synthesised hits, music that follows the match, announcer | Running |
| 🟡 | **2 vs 2 Tag**: tags, assists, paid tag cancels, duo supers, red health, shared team meter, KO hand-over | Playable against the computer or a friend; polish under way |
| 🟡 | **Ladder** and **Lessons** | Screens built; they grow with the roster |
| 🟡 | **24 fighters** | <!-- fighters-today:start -->24 of 24 playable in grey box; Meridian, Gravel Saint and Caber in full bodies<!-- fighters-today:end --> |
| 🟡 | **12 stages** | <!-- stages-today:start -->4 in the game (Neon freight yard, Opera house, Slate quarry, Tidal lock), all 12 designed, plus a grey-box training room<!-- stages-today:end --> |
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
<img src="docs/readme/framedata.webp" alt="Training mode: Meridian's six-hit combo shown one sim frame at a time, with hit boxes and a frame-data strip" width="88%"/>

<sub>Training mode with hit boxes on: Meridian's Ankle tap, Short stroke, Keel knee, Hull breaker, Following sea, then the Sounding line special (`2L` `5L` `5M` `5H` `5H` `214H`). Every sim frame, at half speed. The buttons were pressed as real keys, one frame at a time, and the strip underneath is drawn from what the game itself reported on each frame.</sub>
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

**Computer opponents.** Six levels, named in the menu: *Learning, Easy, Steady, Sharp, Hard, Relentless*. The computer watches the screen like a person does, late: it reads the fight as it was 30 frames ago at level 1 and 13 frames ago at level 6 (a fast human), plus a little jitter. It never reads the other player's buttons. Low levels drop combos and mash; level 6 punishes, anti-airs, perfect-guards and learns your habits.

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

## ◈ The roster

<div align="center">
<img src="docs/readme/roster.svg" alt="The 24 fighters as black outlines at true height, with their hero types" width="100%"/>
</div>

Twenty-four fighters, from 1.40 m to 2.30 m tall. Each one plays like a classic comic-book hero type, and each one is entirely our own: name, face, costume, colours, emblem, moves and voice. Each is designed with 45+ normals and strings, 6 specials with stronger Oath versions, 2 throws, a Trait, a super, an entrance, 2 victory poses, a finisher, 3 costumes and an ending.

<!-- roster:start -->

| # | Fighter | Hero type | How they fight | State |
|:-:|:--|:--|:--|:--|
| 1 | **Meridian** | Ocean champion | All-rounder; her Trait turns the pull of the stage towards her | ✅ grey box, playable |
| 2 | **Gravel Saint** | Stone-skinned strongman | Grappler; every blocked hit adds armour, throws spend it | ✅ grey box, playable |
| 3 | **The Curfew** | Night detective, no powers | Gadget fighter; grapple line, smoke, caltrops, shutter traps and counters | ✅ grey box, playable |
| 4 | **Staccato** | Stick acrobat, the detective's former partner | Two-stick rushdown; flips, wall bounces, hits that land on the beat | ✅ grey box, playable |
| 5 | **Kiln** | Golden hero with a dark half | Two stances: radiant (flight and light) and void (pull and dread) | ✅ grey box, playable |
| 6 | **Breaker Nine** | Magnetism master | Zoner; pulls and throws metal, magnetic fields, levitation | ✅ grey box, playable |
| 7 | **Understory** | Plant controller | Traps; vines, spores, and pollen that charms | ✅ grey box, playable |
| 8 | **Paper Tiger** | Chaos trickster | Chaos trickster; gag weapons, paper decoys, clouds of laughing dust | ✅ grey box, playable |
| 9 | **Ninefold** | Psychic | Setup; telekinetic throws, a mind echo, a burning overload super | ✅ grey box, playable |
| 10 | **Drydock** | Hellfire rider | Heavy; burning chain pulls, fire trails, a motorbike charge | ✅ grey box, playable |
| 11 | **Sable Choir** | Warrior princess | Warrior; spear reach, bracer deflects, leaping slams, war cry | ✅ grey box, playable |
| 12 | **Ledger** | Super-soldier with a thrown shield | Shield fighter; thrown vault-door shield that rebounds, block counters | ✅ grey box, playable |
| 13 | **Tangent** | Sorcerer | Sorcerer; doorways, binding lines, mirror shards | ✅ grey box, playable |
| 14 | **Caber** | Rage giant | Rage giant; the more he is hit, the bigger and harder he hits | ✅ grey box, playable |
| 15 | **Carillon** | Line-swinging wall-crawler | Swinger; swings, zips, sticky lines, wall cling | ✅ grey box, playable |
| 16 | **Velvet Hammer** | Storm fighter with a war hammer | Thunder fighter; lightning, maul throw and recall, flight | ✅ grey box, playable |
| 17 | **Tremolo** | Flying powerhouse | Flying powerhouse; flight, heat note, frost note, huge throws | ✅ grey box, playable |
| 18 | **Svalla** | Frost elemental | Frost elemental; ice floors, slides, ice armour | ✅ grey box, playable |
| 19 | **Mirrorjack** | Shape-shifter | Shape-shifter; copies moves and looks, stretch strikes | ✅ grey box, playable |
| 20 | **Tin Prophet** | Armoured genius | Armoured; palm blasts, flight, swappable arm modules | ✅ grey box, playable |
| 21 | **Ossuary** | Clawed berserker who heals | Berserker; bone claw flurries, healing that makes him reckless | ✅ grey box, playable |
| 22 | **Redline** | Speedster | Speedster; the fastest in the game, afterimages, heat-streak dash | ✅ grey box, playable |
| 23 | **Bramble & Burr** | Trick archer and a hunting hawk | Pair; trick arrows while the hawk dives and harries | ✅ grey box, playable |
| 24 | **The Regent** | Cosmic tyrant, final boss | Final boss; changes one rule of the match each round | ✅ grey box, playable |

<!-- roster:end -->

<sub>Outlines from the art department's lineup (`docs/art/`). The rule: if a stranger can name a known hero or villain from an outline, a costume, a move name or a line, it gets redesigned.</sub>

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
| Forest of glass | floor | the roots |  |
| Orbital elevator | wall | Halfway platform |  |
| Drowned crypt | wall | drowned street |  |
| Neon freight yard | wall | moving freight train | ✅ |
| Glacier station | floor | blue crevasse |  |
| Paper city | wall | the vault |  |
| Bronze cathedral | floor | ringing chamber |  |
| Highland bridge | floor | gorge ledge |  |
| The Regent's court, above the world | wall | crown room |  |

<!-- stages:end -->

</td>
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
- **Every byte of the fight is in one `Int32Array`**, `m.S`: both fighters, projectiles, stage objects, the round, the timer, the RNG and the last 32 frames of both players' inputs (so motions and the buffer replay exactly). For a 1 vs 1 match it is **690 integers, 2,760 bytes**.
- **Save and restore are one `set()` call.** The tests require under 1 ms; on this build machine a save plus a restore takes about 0.2 µs. That is what makes instant training resets, replays and, later, rollback netcode cheap.
- **`hash()`** is a 32-bit FNV-1a over the whole state. Two runs with the same inputs must give the same hash on every frame.
- **Nothing allocates in a round.** No `new`, no array or object literals, no closures, no string building inside `step()`, the renderer's `frame()`, the HUD's `update()` or the CPU's `think()`. Pools are made up front. The tests check the heap. The sim and the computer opponent are at or below a byte a frame; the latest full profile still finds about 0.45 KB a frame in the character drawing code, which is being reworked, so this one is not done yet.
- **Readers never touch the state.** After each step, `fillView()` writes a pre-allocated *view* (metres as floats, names as interned strings) and the sim writes an *event ring* (up to 64 records of 8 integers: hits, blocks, KOs, wall splats, supers). The renderer, audio, interface and computer opponent read only those two.

```js
import { createMatch, step, save, restore, hash, snapshotSize } from './src/sim/sim.js';
const m = createMatch({ fighters: [meridian, gravelSaint], rules, stage, seed: 1, mode: 'versus' });
step(m, bits1, bits2);                        // one frame: two 16-bit input words in, nothing allocated
const snap = new Int32Array(snapshotSize(m)); // 690
save(m, snap); /* … */ restore(m, snap);      // the whole fight, back exactly
hash(m);                                      // FNV-1a of every byte
```

The sim, data loader and computer opponent also run in **Node with no browser**, so determinism, combo search and balance are scripts, not opinions.

### The loop

<div align="center">
<img src="docs/readme/loop.svg" alt="The fixed-step loop: display frames, 60 Hz sim steps from an accumulator, and an interpolated draw" width="100%"/>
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
- **Fighters** are skinned meshes from our own offline sculpt pipeline (`tools/charbuild/`), each with a near version (at most 45k triangles) and a far one (at most 12k). Meridian and Gravel Saint have theirs, 75 bones each; the other fighters play as jointed grey-box figures until their bodies are built.

### Input

One 16-bit word per player per frame: `L M H T X G I` buttons, four directions, Start, Tag and Assist. Devices give absolute directions; the sim turns them into forward and back from the fighter's facing. Left and right together count as neither, up and down together as up. A key tapped and released between two frames is latched so the sim still sees it. The target is at most 3 frames from key press to the first visible reaction.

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

Software WebGL is slow on this machine, so the recorder skips drawing to get to the moment it wants (the sim does not care whether anything is drawn), then draws and screenshots one frame at a time. For the training and tag clips, a Node script first searches the headless sim for the exact frame to press each button (`combo.mjs`, `tagcombo.mjs`), then the recorder presses real keys on those frames. Node and the browser agree: both report the training combo as 6 hits for 2,148 damage. The SVG diagrams are drawn by small Python scripts with the game's own fonts turned into outlines; the meter and tag diagrams take their numbers from `data/rules.json` and the lineup from `data/roster.json`.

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

**The speed test.** *Settings → Video → Speed test* (or `?mode=bench`) plays a fixed 60-second fight: level 6 against level 6 on Tidal lock, the heaviest stage, with counter-hit sparks on every hit and a super from each side. One sim step is drawn per screen refresh, so every machine draws the same 3,600 frames, and the card prints a fight hash: same build and same hash means the same fight was measured. **Copy results** puts the frame rate (average, 1% low, worst), script time by part, GPU time, draw calls, triangles, resolution changes and memory on the clipboard.

**What can be measured honestly here** ([`docs/perf.md`](docs/perf.md)):

| Measured on this machine's CPU, in Node | Per frame | Budget |
|:--|--:|--:|
| Sim step and view | 0.003 ms | 0.6 ms |
| Both computer players | 0.003 ms | 0.6 ms |
| Renderer, CPU side (real renderer on a mock WebGL2, with animation and skinning) | 0.063 ms | 2.5 ms |
| Draw calls | 23.9 | 90 |
| Garbage in steady play | about 0.45 KB, nearly all in the character code being reworked | none |

The GPU side can only be estimated here: `node tools/gpucost.mjs` counts the work in every shader and models an M1's 7-core GPU. *An estimate, not a measurement*: about 4.6 ms of the 10 ms budget for a fight, 4.9 ms for a super close-up, 4.7 ms with four fighters in tag.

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

**Latest full run** (28 December 2026, this machine, browser tests not run): 40 test files, **3,365 checks passed, 27 failed, 7 skipped**. Determinism, save and restore, the sim's own allocation check, frame data, input, stage data and story all pass. Failing at that moment: some combo, rules and move checks on fighters whose data was being edited, the steady-play garbage check above, a few render, audio, stage-scene and menu-flow checks. Many desks work on the tree at once; the quality desk keeps the live list in [`tests/qa/STATUS.md`](tests/qa/STATUS.md), including everything not yet tested.

<br/>

## 🗺 Roadmap

| # | Milestone | State |
|:-:|:--|:--|
| 0 | Studio, one-page plan, technical contract | ✅ done |
| 1 | **Grey-box fight**: two figures, full rules, 60 Hz sim, training, computer opponent | ✅ playable |
| 2 | **Fighting mode first**: 1 vs 1 and 2 vs 2 Tag against the computer, polished, best of three | 🟡 now: both play in grey box; polish under way |
| 3 | **Speed build** measured on a real M1 Air | 🟡 the speed test is built; waiting for a Mac |
| 4 | **Meridian and Gravel Saint finished** on a finished Tidal lock | 🟡 both bodies and the stage are in; the finishing pass is under way |
| 5 | 8 fighters, 4 stages, ladder, versus | 🟡 the fights are in: 24 fighters and 4 stages play in grey box; most bodies still to build |
| 6 | 16 fighters, 8 stages, first half of the story | 🟡 the story plays through as scenes and fights |
| 7 | All 24, all 12 stages, the whole story, lessons, trials | 🟡 every move list is written; stages, bodies and cutscenes to come |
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
