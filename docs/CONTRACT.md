# League of Justice: technical contract

Every agent builds against this file. If something here is wrong or missing, tell the chief (`main`) and the owner of the part; do not work around it silently. The chief changes this file.

## 1. Rules for everyone
- **One owner per file.** The table in section 9 says who. Someone else's file: send the owner a message, or make one small exact edit and tell them. Never rewrite or reformat another owner's file. Read a shared file again right before each edit.
- **Nobody commits or publishes except the chief.** Leave your work in the tree; the chief merges and commits.
- Plain ES modules, WebGL2, no packages at runtime, no bundler, nothing loaded from other sites (Google Fonts only for UI type). Relative imports with `.js` extensions.
- `src/sim/`, `src/data/`, `src/ai/` and `src/core/` must run in **Node 22 with no DOM** (tests and tools import them). No `window`, `document`, `performance.now` inside them.
- **No allocation in a round.** Inside `step()`, inside render `frame()`, inside HUD `update()`, inside AI `think()`: no `new`, no array/object literals, no closures, no string building, no `.map/.filter/.slice`, no spread. Pre-allocate in `create*()`.
- **Determinism**: the sim uses integers only (`| 0`, `Math.imul`, no `Math.random`, no `Math.sin/sqrt` on floats, no `Date`). Its RNG is a xorshift32 stored inside the state.
- Tests print `ok <name>` / `FAIL <name>` lines and a last line `N passed, M failed`, and live in `tests/`. `node tests/run.mjs` runs all of them.
- This machine is shared by about 15 agents on 4 cores: short runs, at most one browser at a time per agent, close it, stop only your own programs.
- This machine has **no GPU**: Chromium renders WebGL in software here. Never present a frame rate measured here as a real one.
- Plain, friendly words in all text the player sees, sentence case. Originality rule from the brief applies to every name, line, look and move name.

## 2. Units and coordinates
- Sim distance unit: **1 m = 10000 units** (0.1 mm). Data files use **centimetres** (1 cm = 100 units); the loader converts.
- x grows to the right, y grows up, ground at y = 0. Stage is −`halfWidth` to +`halfWidth` (default 600 cm each side). Max distance between fighters: 520 cm (camera limit).
- Time unit: frames at 60 per second. 90-second round = 5400 frames.
- Velocities in data: cm per frame (fractions allowed, rounded to units). Gravity: cm per frame².
- Facing: `+1` faces right, `−1` faces left. In data, boxes are written for a fighter facing right: x forward from the feet centre, y up from the floor.
- Render converts units to metres: `m = units / 10000`.

## 3. Input encoding (one 16-bit integer per player per frame)
```
L  = 1<<0   Light        X  = 1<<4   Throw        UP    = 1<<7
M  = 1<<1   Medium       G  = 1<<5   Guard        DOWN  = 1<<8
H  = 1<<2   Heavy        I  = 1<<6   Interact     LEFT  = 1<<9
T  = 1<<3   Trait                                 RIGHT = 1<<10
START = 1<<11 (menus and pause only; the sim ignores it)
```
- Defined in `src/core/input-bits.js` (owner: input). Devices produce absolute directions; the sim turns them into forward/back with facing. Left+right together = neither. Up+down together = up.
- The sim keeps each player's input history (last 32 frames) **inside the state**, so motions and the buffer replay exactly.
- **Buffer**: a button press stays live for 8 frames if its action could not start yet. **Links**: a normal pressed up to 5 frames before the end of recovery comes out on the first free frame. Motions: `236`, `214`, `623`, `421`, `41236`, `63214`, `22`, `236236`, `214214`, charge `[4]6` and `[2]8` (40 frames of charge). Motions are forgiving: diagonals may be skipped, `623` also accepts `6236` and `3236`; a motion window is 15 frames (24 for doubles).
- Two attack buttons pressed within 2 frames count as a pair (`LM`, `MH`, `LH`). A special written with a pair is its **Oath version** (costs 1 bar).

## 4. Fighter data: `data/fighters/<id>.json` (owner: combat)
```jsonc
{
  "id": "meridian", "name": "Meridian", "health": 10000,
  "body": { "height": 182, "build": "broad", "mass": 1.0, "colors": ["#c9b79c", "#8c3b22", "#2d6f7a"] },
  "walk": { "forward": 4.2, "back": 3.4 },             // cm/frame
  "dash": { "forward": [frames, distanceCm], "back": [frames, distanceCm, invulnFrames] },
  "jump": { "prejump": 4, "height": 150, "frames": 42, "forward": 4.8, "back": 4.0 },  // gravity is derived from height/frames
  "hurt": { "stand": [[x,y,w,h], ...], "crouch": [...], "air": [...] },   // cm, x/y = bottom-left corner, facing right
  "push": { "stand": [x,y,w,h], "crouch": [...], "air": [...] },          // pushbox, one each
  "moves": [ Move, ... ],
  "trait": { "name": "…", "desc": "one line for the menu", "vars": { "name": index, ... } },
  "lines": { "intro": ["…"], "win": ["…"] }
}
```
**Move**:
```jsonc
{
  "id": "5L", "name": "Short jab", "kind": "normal",   // normal | command | special | oath | super | throw | trait | vow | air
  "input": "5L",            // numpad notation + buttons: 5L 2M 6H 3H j.L j.2H 236L 236LM 623H [4]6M 236236H X 4X T 2T IX
  "from": ["stand"],        // stand | crouch | air | dash | any
  "startup": 4, "active": 3, "recovery": 9,      // first active frame is startup+1; total = startup+active+recovery
  "hits": [ {
     "at": 5, "len": 3,                          // frames of the move when this hit is live
     "box": [[18, 130, 52, 18]],                 // cm, facing right
     "damage": 300, "chip": 0,                   // chip is damage on block
     "guard": "mid",                             // high | low | mid | overhead | unblockable | throw
     "hitstun": 13, "blockstun": 9, "hitstop": 6, // hitstop 4 (light) … 14 (super)
     "push": [12, 16],                           // pushback cm on hit, on block
     "knock": "none",                            // none | down | hard | launch | wallsplat | bounce | spin
     "launch": [0, 0],                           // [vx, vy] cm/frame given to the defender on hit; vx > 0 = away from the attacker, < 0 = pulled toward
     "juggle": 1,                                // juggle points this hit uses (limit in rules.json)
     "meter": [40, 20],                          // meter gained by the attacker on hit, on block (defender gains half)
     "strength": 1                               // 0 light 1 medium 2 heavy 3 special 4 super: drives feel (shake, sound, sparks)
  } ],
  "cancel": ["chain", "special", "super"],       // what it may cancel into, on hit or block, during its hit's hitstop + active frames
  "chain": ["5M", "2M"],                        // target moves for "chain"
  "motion": [[1, 6, 0, 0]],                      // [fromFrame, toFrame, vx, vy] self motion in cm/frame
  "invuln": [[1, 8, "strike"]],                  // strike | throw | all | projectile
  "armor": [[3, 10, 1]],                         // [from, to, hits absorbed]
  "cost": 0,                                     // meter: 1 bar = 1000
  "projectile": null,                            // or { "spawnAt": 12, "speed": 6.5, "life": 90, "box": [...], "hit": {…hit…}, "hp": 1 }
  "onHit": 3, "onBlock": -2,                     // derived by tools/framedata.mjs; the tests check them
  "anim": "jab"                                  // animation clip id (render)
}
```
**Optional move fields** (sim, ai and qa read them; combat defines their use in `docs/combat.md`):
`closeWithin` (cm, centre to centre: among moves with the same input and `from`, the first whose condition holds wins), `chainOnly` (reachable only as a chain target), `hold` (active only while the button is held), `until: "land"` with `landing` (air moves end on landing, then `landing` recovery frames), `requires: {var, min, max, spend}` (gate on a trait variable; moves on the same input whose ranges can't both hold are stance twins, and the first that passes wins), `hurtExtra: [[from, to, x, y, w, h]]` (limb hurtbox for those frames), `group` and `version` (groups a special's L/M/H/Oath versions), `followOnHit` (later hits only if the first connected), `vow: true`, `tags: []`, `note`, `feint: [from, to]` (T in those startup frames cancels the move into `trait.params.feintRecovery`), `counter: {window, strikesOnly, delay, recovery, catchStop, hit}` (counter stance; `hit` names a record in `trait.hits`), a negative `push` value (a pull toward the attacker), `fx` (effect name the renderer plays for the move; format in `src/render/kitfx.js`). Projectile extras: `fx`, `fake: true` + `looksLike: "<move id>"` (drawn and heard as that move's projectile, has no `hit`, never hits), `offset [x, y]`, `vy`, `gravity`, `ground`, `hitsMax`, `hitEvery`, `count`, `spread`, `both`. Throw extras: `damageAt`, `swapSides`, `carry`, `spends`. Top level: `fx: { dash, air, run }` (movement effects), `tag: { entry, assist }` (move ids, section 11), `realName`, `trait.start`, `trait.max`, `trait.params`, `trait.rules`, `trait.hits {name: hit}` (named hit records for trait entities; the loader compiles them into hidden moves), `animNotes {clip: motion}` (one-line motion for the fighter's own clips), `lines.versus`. An Oath input matches any pair of attack buttons. For air moves, `onHit`/`onBlock` = stun − `landing`.

**Projectile fields** (all optional except `hit`; read by `src/data/load.js`): `spawnAt` (move frame it appears, default the startup), `speed` (cm/frame forward), `vy` (cm/frame up), `gravity` (cm/frame² down), `life` (frames, default 90), `offset` [x, y] (cm from the feet, x forward), `box` (one box or a list, relative to the projectile), `hp` (clash strength, default 1), `hitsMax` (hits before it vanishes, default 1), `hitEvery` (frames between rehits, default 8), `count` (how many spawn together, default 1), `spread` (**a list** of per-projectile `vy` values, one per `count`; a plain number is ignored and every copy spawns identical and stacks, so never use one), `both` (also spawns a mirrored copy behind), `ground` (sits on the floor), `origin: "object"` (spawns from the stage object the fighter is using), `hitsOwner`, `max` (per-move cap on this player's own projectiles on screen, overriding `rules.projectile.maxPerFighter`; e.g. a super with `max: 3` can cancel out of a special while its projectile is still out), `fake` + `looksLike` (see below), `fx` (render look).

Throws use `guard: "throw"`, a short range box, and `"throw": { "frames": 30, "release": [vx, vy], "escape": 7 }` (escape window in frames). Shared rules (damage scaling, juggle limit, counter hit, punish, perfect guard, Unbind (the combo escape; internal key and event `BREAKAWAY`), Vow, wall and floor break, chip limits) live in **`data/rules.json`** (owner: combat); the sim reads its numbers from there.

`data/roster.json` (owner: story) lists all 24 fighters with `id`, `name`, `realName`, `height`, `status` (`playable` | `greybox` | `planned`). The character select reads it.

## 5. Simulation API: `src/sim/` (owner: sim)
```js
import { createMatch, step, save, restore, hash, snapshotSize } from './src/sim/sim.js';
const m = createMatch({ fighters: [dataA, dataB], rules, stage: stageData, seed: 1, mode: 'versus' | 'training' });
step(m, bits1, bits2);       // one frame; allocates nothing
save(m, buf);  restore(m, buf);   // buf = new Int32Array(snapshotSize(m)); < 1 ms
hash(m)                      // 32-bit FNV of the whole state
m.S                          // the Int32Array: every byte of state
m.events                     // event ring written during the last step (section 6)
```
- `src/data/load.js` (owner: sim) turns fighter JSON into compiled typed arrays once, outside the round: `compileFighter(json, rules) -> compiled`. Works in Node and browser (takes parsed JSON, does no I/O).
- `src/sim/view.js`: `createView() -> view`, `fillView(m, view)` writes this frame's readable picture into the preallocated view (metres as floats, names as interned constant strings). **Render, UI, audio and AI read only the view and the events**, never `m.S` directly.
- Training-mode hooks: `setOption(m, key, value)` for `infiniteHealth`, `infiniteMeter`, `dummyGuard` (`none|all|after-first|random`), `counterHitAll`, `showBoxes`. Reset: `resetPositions(m, layout)`.

**View fields** (`view.p[0]`, `view.p[1]` and globals):
```
frame, phase ('intro'|'fight'|'super'|'vow'|'ko'|'roundEnd'|'matchEnd'), round, timer (whole seconds), wins[2],
hitstop (global freeze frames left), superBy (−1|0|1), vow {active, stakes[2], winner},
stage {id, area, halfWidth, wallBroken, floorBroken},
p[i]: id, x, y, vx, vy, facing, health, healthMax, recover (red health), meter, state (name), move (id or ''),
      moveFrame, movePhase ('startup'|'active'|'recovery'|''), moveLength, hitstun, blockstun, hitstopSelf,
      crouching, airborne, guarding, knockdown, combo, comboDamage, juggle, counter, punish, invuln, armor,
      lastStartup, lastAdvantage (training), inputs (raw bits this frame),
      hurt: Float32Array(4*16) & nHurt, hit: Float32Array(4*8) & nHit, push: Float32Array(4)   (world metres, x0,y0,x1,y1)
      trait: Int32Array(16) (fighter-defined meaning)
ents[0..15]: active, kind, owner, x, y, vx, facing, frame
```

## 6. Events (ring written by the sim each step)
`m.events.count`, `m.events.data` = `Int32Array(8 * 64)`, each record `[type, frame, player, a, b, c, d, e]`. Names and field meanings are exported from `src/sim/events.js` (owner: sim):
`HIT, BLOCK, PERFECT_GUARD, WHIFF, MOVE_START, THROW, THROW_ESCAPE, BREAKAWAY, KO, ROUND_START, ROUND_END, MATCH_END, TIMEOUT, WALL_SPLAT, WALL_BREAK, FLOOR_BREAK, GROUND_BOUNCE, KNOCKDOWN, WAKEUP, SUPER_FLASH, SUPER_END, VOW_START, VOW_RESULT, JUMP, LAND, DASH, TRAIT, INTERACT, PROJECTILE_SPAWN, PROJECTILE_HIT, STAGE_TRANSITION, ANNOUNCE`.
For `HIT`/`BLOCK`: `a` = damage, `b` = strength (0–4), `c` = flags (1 counter, 2 punish, 4 launch, 8 wallsplat, 16 knockdown, 32 projectile, 64 super, 128 chip KO), `d` = hit x (cm), `e` = hit y (cm).

## 7. Other modules
| Module | API |
|---|---|
| `src/input/` | `createInput({ bindings })` → `{ poll() -> [bits1, bits2], devices(), setBinding(p, action, code), bindings, menu() -> {up,down,left,right,ok,back} }`. Keyboard (two players on one keyboard), gamepads (standard mapping), remap saved in localStorage. Default P1: WASD move, U I O = L M H, J = Trait, K = Throw, L = Guard, ; = Interact. P2: arrows, numpad 4 5 6 = L M H, 1 = Trait, 2 = Throw, 3 = Guard, 0 = Interact. |
| `src/render/` | `createRenderer(canvas, { quality })` → `{ frame(viewPrev, viewNow, alpha, events), resize(), stats, setOptions({ reduceFlash, reduceShake, showBoxes, colorBlind }) }`. `stats`: `{ fps, cpuMs, gpuMs, drawCalls, triangles, pixels, scale, dpr, gpuName, timerQuery }`. Dynamic resolution lives here. |
| `src/audio/` | `createAudio()` → `{ resume(), events(ring), music(stageId), intensity(0..1), setVolume('master'|'music'|'sfx'|'voice', v), say(lineId) }`. Starts only after a user gesture. |
| `src/ui/` | `createUI(root, ctx)` → `{ hud(view), show(screen, args), training(view, info), subtitles(text) }`. DOM overlay, no allocation in `hud()`. Owns menus, character select, settings (frame counter, Copy speed report, volumes, remap, accessibility), training panel. |
| `src/ai/` | `createCpu({ level: 1..6, player, seed })` → `{ think(view, events) -> bits, reset() }`. Reads only the view, with its own reaction delay (level 1: 30 frames … level 6: 13 frames). Never reads the other player's bits. Deterministic for a given seed. |
| `src/main.js`, `src/modes/` | Boot, loop, modes. Loop: rAF; read input; run 0..N fixed steps (cap 4 to avoid spirals); after each step pass events to audio/render/UI; render with alpha. Modes: `versus.js`, `training.js`, later `ladder.js`, `story.js`. |
| `src/core/` | Shared tiny helpers: `input-bits.js` (input), `pool.js`, `fixed.js`, `perf.js` (frame timing + speed report text, owner cse). |

## 8. Pages and loading
- `index.html` loads `src/main.js` as a module. Fighter and stage files are fetched by relative path; only the two chosen fighters and the stage are loaded.
- The game must also work when served from a sandboxed hosted page (iframe): no `alert`, no downloads, clipboard only from a click, gamepads may be refused there (fall back to keyboard and say so in settings).

## 9. Owners
| Path | Owner (desk) |
|---|---|
| `docs/PLAN.md`, `docs/CONTRACT.md`, `docs/RECAST.md` | chief (main session) |
| `README.md`, `docs/readme/*`, `tools/readme/*` | readme |
| `index.html`, `src/main.js`, `src/modes/*`, `src/core/pool.js`, `src/core/fixed.js`, `src/core/perf.js` | cse (chief software engineer) |
| `src/sim/*` (except traits below), `src/data/*` | sim (combat engine) |
| `src/sim/traits/*` except `meridian.js` and `gravel_saint.js` (sim keeps those) | traits |
| `data/fighters/*.json` for slots 1–8 and 17–24, `data/rules.json`, `docs/combat.md`, `tools/framedata.mjs` | combat (combat director) |
| `data/fighters/<id>.json` for roster slots 9–16, `docs/combat/kits-9-16.md` | combat2 |
| `src/render/*` (except the two below), `assets/shaders/*` | render (engine and rendering) |
| `src/render/animator.js`, `src/render/poses.js`, `data/anims/*`, `tests/anim/*` | anim (animation director) |
| `src/input/*`, `src/core/input-bits.js` | input |
| `src/ui/*`, `styles/*` | ui (interface) |
| `src/audio/*` | audio (sound and music) |
| `src/ai/*`, `tools/balance.mjs` | ai (computer opponents) |
| `tests/run.mjs`, `tests/qa/*`, `tools/combosearch.mjs`, `tools/perf.cjs` | qa (testing) |
| `tests/<module>/*.test.mjs` (unit tests of a module) | that module's owner (`tests/sim/` = sim, `tests/input/` = input, …) |
| `data/roster.json`, `docs/story/*`, `data/story/*` | story |
| `docs/art/*` | art (character art director) |
| `tools/charbuild/*`, `assets/fighters/*`, `src/render/char/*` | chartech (faces and bodies) |
| `tools/charbuild/costumes/<id>.py` for slots 3–8 and 21–24 | modeler1 (under chartech) |
| `tools/charbuild/costumes/<id>.py` for slots 9–20 | modeler2 (under chartech) |
| `docs/stages/*`, `data/stages/*.json` (schema in `docs/stages/schema.md`, agreed with sim), `assets/stages/*` (scene files in render's vertex format), `tools/stagebuild/*`, `tools/stagecheck.mjs`, `tests/stages/*` | stages |
| `.agentoffice/wishes.md` | pm |
| `src/modes/bench.js`, `docs/perf.md`, `tools/gpucost.mjs`, `tests/perf/*` | perf |
| For `neon_freight_yard` and `opera_house` only: `docs/stages/<id>*`, `data/stages/<id>.json`, `assets/stages/<id>/*` (stages keeps every other stage, the schema and the tools) | stages2 |

## 10. Team and how to reach them
Message anyone with `SendMessage` and their name: `sim`, `combat`, `combat2`, `traits`, `render`, `anim`, `perf`, `input`, `ui`, `audio`, `ai`, `qa`, `cse`, `story`, `art`, `chartech`, `stages`, `stages2`, `readme`, `modeler1`, `modeler2`, `pm`. The chief is `main`. Keep messages short and concrete (file, line, what is wrong, what you need). Blockers go to the chief only when the owner cannot solve them.

## 11. Tag team (2v2) — `mode: 'tag'`

The founder's first priority is the fighting mode: 1v1 and 2v2 against the computer, best of 3, polished.

**Inputs.** Two new bits in `src/core/input-bits.js`: `TAG = 1<<12`, `ASSIST = 1<<13` (input picks the default keys and pad buttons; suggested P1 `KeyM`/`Comma`, P2 `Numpad7`/`Numpad8`, pad shoulders). In versus they do nothing.

**Match.** `createMatch({ fighters: [[a1, a2], [b1, b2]], rules, stage, seed, mode: 'tag' })` — each side is a team. A plain `[a, b]` still means 1v1. Every fighter keeps its own health, meter is per team (still 0–4000). Rules live in `rules.tag` (owner: combat):
- **Point and partner.** One fighter per side is on point; the partner waits off screen and recovers its *red* health (the recoverable part of damage taken, `rules.tag.redPercent` of each hit) at `rules.tag.recoverPerFrame`.
- **Tag** (`TAG` in neutral, or as a cancel from a hit or block for 1 bar): the partner enters from the near edge with its entry attack (`data.tag.entry`, a move id), the outgoing fighter leaves. The entering fighter is invulnerable until it is fully on screen; the outgoing one can be hit while leaving (that is the punish).
- **Assist** (`ASSIST`): the partner jumps in, performs `data.tag.assist` (a move id), and leaves; cooldown `rules.tag.assistCooldown` frames; the assist can be hit, and a hit assist doubles the cooldown.
- **KO.** When the point fighter is knocked out, the partner comes in automatically after `rules.tag.koEnterFrames`. A round is lost when both fighters of a side are out; best of 3 as in versus (`rules.round`), round timer `rules.tag.roundSeconds`. Between rounds both fighters come back at full health.
- **Duo super** (later): an Oath super cancelled with `TAG` hands over into the partner's super for 2 more bars.

**State and view.** The state holds four fighter blocks; `view.p[0]`, `view.p[1]` stay the two point fighters so every module that reads them keeps working. New: `view.team[side] = { point, partner: { id, health, red, present, x, y, state, assistCooldown } }`. Events: `TAG_OUT`, `TAG_IN`, `ASSIST_IN`, `ASSIST_OUT`, `PARTNER_KO`. Up to four fighters can be on screen at once for a few frames (point, entering or leaving partner, assist); the renderer must keep within budget then (far LOD for the off-point fighters).

**CPU.** `createCpu({ level, player, seed, mode })` decides tags and assists too (tag out when low on health or red is high, assist to extend combos or cover approaches).

**Modes and screens** (owner: cse for flow, ui for screens). Main menu leads with **Fight**: `1 vs 1` or `2 vs 2 Tag`, then against **CPU** or a **second player**; character select (in tag: pick two, order matters); CPU fighter(s) picked by the player or random; **difficulty** 1–6 with names; stage select; VS screen; best of 3; results with **Rematch**, **Change fighters**, **Main menu**.
