# Stage data format: `data/stages/<id>.json`

Owner: **stages**. Agreed with: **sim** (reader of the gameplay half). Render, audio and UI read the presentation half.
Version: **1** (the file carries `"schema": 1`; any breaking change bumps it and is announced to sim, render, audio).

Units follow `CONTRACT.md` §2: distances in **centimetres** (fractions allowed, the loader rounds to sim units, 1 cm = 100 units), times in **frames** (integers, 60 per second), velocities in cm per frame, gravity in cm per frame². x grows right, y grows up, the floor of every area is y = 0. Facing `+1` is right. Plain JSON, no comments: any key that starts with `_` is a note and every reader ignores it.

Stage ids (match `data/roster.json` `stages[]`): `greybox`, `tidal_lock`, `slate_quarry`, `opera_house`, `forest_of_glass`, `orbital_elevator`, `drowned_crypt`, `neon_freight_yard`, `glacier_station`, `paper_city`, `bronze_cathedral`, `highland_bridge`, `regents_court`.

The file has two halves:

- **Gameplay** (the sim reads it, it must stay deterministic): areas, half widths, walls, spawns, the breakable part and its transition, the interactable objects and their frame data.
- **Presentation** (render, audio, UI read it; the sim never looks): names, camera framing and bounds, light, fog, scene files, surfaces, music, ambient life cues, budgets.

Nothing in the presentation half may change the result of a fight.

---

## 1. Top level

```jsonc
{
  "schema": 1,
  "id": "tidal_lock",                  // snake_case, equals the file name
  "name": "Tidal lock",                // sentence case, shown in menus
  "subtitle": "at night",              // small line under the name
  "city": "Saltmarrow",                // which of the nine cities (story), presentation only
  "home": ["meridian", "drydock", "velvet_hammer"],  // fighters whose home stage this is (ladder, story); data/roster.json is the source of truth
  "status": "planned",                 // planned | greybox | finished
  "music": "tidal_lock",               // audio track id, given to audio.music(id)
  "ambience": "tidal_lock_night",      // audio bed id (wind, water, machinery)
  "startArea": "gate_walk",            // area id where round 1 starts
  "areas": [ Area, ... ],              // 1 to 3 areas
  "budget": Budget,                    // section 7
  "_note": "anything"
}
```

## 2. Area

One stretch of floor the fight can happen on. Each area has its own width, walls, objects, spawns, camera and light. The sim keeps one area live at a time; the index of the live area is in the state.

```jsonc
{
  "id": "gate_walk",
  "name": "Gate walk",
  "halfWidth": 600,                    // walls at x = -halfWidth and +halfWidth (cm). Range 380..800
  "walls": {
    "left":  { "material": "concrete", "splat": true },   // splat: wallsplat knocks stick to it
    "right": { "material": "concrete", "splat": true }
  },
  "spawn": [-150, 150],                // round start x for P1, P2 (P1 always starts on the left)
  "layouts": {                         // training-mode resets: resetPositions(m, layout)
    "center": [-150, 150],
    "left":   [-560, -460],            // P1 pinned in the left corner
    "right":  [460, 560]               // P2 pinned in the right corner
  },
  "break": Break | null,               // the wall or floor that breaks in this area (section 3); at most one
  "objects": [ Obj, ... ],             // interactable objects (section 4); at most 6 per area
  "pull": { "kind": "tide", "strength": 2 }, // optional, for traits that use "the pull of the stage" (section 5)

  // presentation only
  "origin": [0, 0, 0],                 // where this area's (0,0) sits in the render world, cm [x, y, z]
  "camera": Camera,                    // section 6
  "light": Light,                      // section 6
  "scene": "assets/stages/tidal_lock/gate_walk.json",   // render's scene file for this area
  "surface": "wet_concrete",           // footstep / dust / splash material id (audio + render FX)
  "musicPart": "a",                    // audio section for this area: a | b | c
  "life": [ Life, ... ]                // ambient life cues (section 6)
}
```

Rules the loader checks:
- `spawn[0] < spawn[1]`, both inside `±(halfWidth − 40)`, gap ≤ 520 (camera limit).
- **Mirror-fair**: for every object at `x` there is an object of the same `kind` (same actions) at `−x`, or the object sits at `x = 0`. A wall break uses `"side": "both"`. A floor break zone is symmetric about 0. Neither starting side may have an advantage.

## 3. Break: the wall or floor that breaks

```jsonc
{
  "id": "mitre_deck",
  "part": "floor",                     // wall | floor
  "side": "both",                      // walls only: "both" = either end wall (mirrored). "left"/"right" only in training-only stages
  "zone": [-140, 140],                 // floor: x range (cm) the defender's feet must be in.
                                       // wall: [near, far] distance from the wall face, e.g. [0, 110]; mirrored for the left wall
  "hp": 4,                             // crack points needed before it can give way
  "points": [0, 0, 1, 1, 2],           // crack points per landed hit, by hit strength 0..4 (light, medium, heavy, special, super)
  "countBlocked": false,               // blocked hits add no cracks
  "breakOn": ["hard", "bounce"],       // once cracks >= hp: the next landed hit with one of these knocks, on a defender in the zone, breaks it
  "superBreaks": true,                 // the last hit of a super, landed in the zone, breaks it at any crack level
  "persist": "match",                  // cracks and the broken state last for the whole match
  "transition": Transition
}
```

Where a stage defines a break, the stage's crack rules (`hp`, `points`, `breakOn`) are used instead of the default wall/floor rules in `rules.json`; the transition damage follows `rules.transition`.

How it works in the sim:
1. A hit **lands** (not blocked, unless `countBlocked`) while the defender's feet x is in `zone` → cracks += `points[strength]`. Both players' hits count; the stage doesn't care who. Cracks are capped at `hp`. Cracks send no event; render reads `view.stage.cracks`.
2. When cracks ≥ `hp`, the part is **armed**. A landed hit whose `knock` is in `breakOn`, on a defender in the zone, **breaks** it once that hit's hit stop ends. A super's last hit in the zone breaks it when `superBreaks`, armed or not.
3. If the breaking hit also KOs: the KO stands, the round ends normally, the part counts as broken, and the **next round starts in the new area** (no transition; render shows the break as part of the KO).
4. Otherwise the **transition** plays (below). Each break happens at most once per match; after it, later rounds start in `transition.to` at that area's `spawn`.
5. Cracks persist across rounds (the wall gets weaker over a match). Training: `resetPositions` resets cracks and the area; `setOption(m, 'area', index)` chooses the area.

### Transition: how the fighters get to the second area

```jsonc
{
  "to": "chamber",                     // area id
  "frames": 150,                       // length of the cinematic. Both fighters locked, timer frozen, inputs ignored
  "damage": 900,                       // to the defender. How it is applied is rules.json "transition" (combat):
                                       // today it counts as the next hit of the combo (scaled), capped at damageMax 1000, and can KO
  "meter": [100, 150],                 // meter gained [attacker, defender]
  "arrive": {                          // written for an attacker on the LEFT (facing right); mirrored (x -> -x) otherwise
    "attacker": { "x": -220, "state": "stand" },
    "defender": { "x": 130, "state": "knockdown", "wakeup": 30 }
  },
  "cinematic": "tidal_lock_fall"       // presentation only: camera path + debris + sound cue id
}
```

- At the end of `frames` both fighters are placed at the `arrive` positions in the new area (y = 0), attacker facing the defender and free to act, defender lying down. The defender's wake-up starts after `wakeup` frames and uses the normal wake-up rules (rules.json). The arrival gap must be ≥ 300 cm, so no meaty is free.
- Projectiles, hazards and thrown objects are cleared. The new area's objects start ready.
- Events: `WALL_BREAK` or `FLOOR_BREAK` on the break frame (`player` = attacker, `a` = area index from, `b` = area index to, `d`,`e` = break x, y in cm), then `STAGE_TRANSITION` on the frame the fighters are placed (`a` = new area index).

## 4. Interactable objects

Every area of a finished stage has **three kinds** of object to use (placed mirror-fair: usually one centre object and mirrored pairs). The second area has at least two kinds.

```jsonc
{
  "id": "buoy_post_l",                 // unique in the stage
  "kind": "buoy_post",                 // the same kind = the same actions (mirror pairs share a kind)
  "name": "Buoy post",
  "x": -470,                           // cm, area coordinates (the feet line). The sim ignores z
  "reach": 70,                         // usable when |fighter.x - x| <= reach and the fighter is on the ground
  "users": "all",                      // all | heavy | light   (heavy: fighter body.mass >= rules.interact.heavyMass)
  "actions": {
    "neutral": Action,                 // Interact (also forward + Interact)
    "back": Action                     // back + Interact; optional. Usually the defensive use (escape, cover)
  },

  // presentation only
  "z": -60, "model": "buoy_post", "anim": { "idle": "sway", "used": "snap" }
}
```

**Who uses what**: on an Interact press the sim picks the closest ready object in `reach` (tie: the one in front). With none in reach the press does nothing (or the fighter's own `I` move, if their data defines one). Back + Interact uses the `back` action; with no `back` it uses `neutral`. Interact can't be used in hitstun, blockstun, knockdown, the air, a super, a Vow, or a transition.

### Action

An action is a **Move** from `CONTRACT.md` §4 (same fields, same meaning: `startup`, `active`, `recovery`, `hits`, `motion`, `invuln`, `armor`, `projectile`, `anim`) that the user performs, plus a few stage-only fields. The sim can compile it with the same code it uses for fighter moves.

```jsonc
{
  "type": "throw",                     // throw | vault | hazard | swing | launch | strike  (drives presentation and the checks)
  "startup": 14, "active": 4, "recovery": 18,
  "cancelFrom": ["normal"],            // optional: usable as a cancel from these move kinds, on hit or block (like a special cancel)
  "hits": [ Hit, ... ],                // optional melee hits (the Hit of contract §4; boxes relative to the user, facing right)
  "motion": [[1, 20, 6.0, 7.5]],       // optional self motion [from, to, vx, vy] cm/frame
  "air": [6, 24],                      // optional: frames the user counts as airborne (air hurtbox, throw-immune)
  "land": 6,                           // optional landing recovery (frames) after "air"
  "crossOver": true,                   // optional: push box off during "air", so a vault can pass over the opponent
  "exit": "stand",                     // stand (default) | air: the action ends in a normal jump state (springboards)
  "exitVelocity": [2.0, 11.0],         // with exit "air": [vx forward, vy] cm/frame at the end; the fighter's own jump gravity then applies
  "airLock": 10,                       // with exit "air": frames before air attacks are allowed
  "invuln": [[1, 12, "strike"]],
  "armor": [[3, 10, 1]],
  "projectile": {                      // optional. Thrown objects and hazards are projectiles
    "spawnAt": 14,                     // move frame it appears on
    "origin": "user",                  // user: offset from the user's feet | object: offset from the object's x, y = 0
    "offset": [40, 120],               // x is forward for the user's facing in both cases (mirrored when facing left)
    "speed": 9.0,                      // vx in cm/frame, forward for the user's facing
    "vy": 2.0,                         // optional start vy (default 0)
    "gravity": 0.25,                   // optional (default 0: flies straight)
    "life": 60,                        // frames; with gravity > 0 it also ends when it reaches the floor
    "box": [[-20, -20, 40, 40]],       // [x, y, w, h] relative to the projectile centre
    "hit": Hit,
    "hp": 1,                           // durability vs other projectiles (hazards use 99: they can't be shot out)
    "hitsOwner": false                 // default false
  },
  "consume": true,                     // the object is gone after this action, for "respawn" frames (throwables)
  "respawn": 600,                      // frames until it is back (0 = not this round)
  "cooldown": 240,                     // frames nobody can use the object after this action starts
  "uses": 0,                           // uses per round, 0 = no limit
  "anim": "throw_overhead",
  "onBlock": -6                        // derived by the tools, like fighter moves; the tests check it
}
```

Action types the stages use:

| type | What it does in play | Typical frame data |
|---|---|---|
| `throw` | Pick it up and hurl it. A projectile from the user. Consumed, comes back later | 12–18 startup, mid, 600–900 respawn |
| `vault` | Spring off it, over or away from the opponent. The corner escape. Strike-invulnerable in the air, throwable on landing, punishable on a read | 6–8 startup, 20–30 air, 8–12 landing recovery |
| `hazard` | Pull, kick or turn it and the stage attacks a zone by the object a moment later. A stationary projectile at `origin: "object"`. The user recovers before the hazard ends | 16–24 startup, cooldown 600–900 |
| `swing` | Grab it and swing along an arc with a hit at the end (rope, chain, hook) | 8–10 startup, launch or wallsplat |
| `strike` | Use it as a weapon where it stands: a melee hit with the object (a pole sweep, a shove), no travel | 12–18 startup, long reach, −6 to −12 on block |
| `launch` | A springboard: the user is thrown up into a normal jump (`exit: "air"`) and can attack from the air after `airLock` | 5 startup, `active` and `recovery` 0 |

Fairness rules (the loader warns, qa checks):
- No object action is plus on block (`onBlock ≤ −2`) unless it is a hazard whose user is still recovering when it hits.
- Object hits use juggle points and normal damage scaling. No object hit deals more than 1200 damage.
- A hazard never hits its user and is always blockable (no `unblockable`).
- Cooldowns are shared: using the sluice denies it to the opponent too.
- `vault` and `swing` move the user at most 320 cm and must keep the fighters ≤ 520 cm apart.

## 5. Pull (optional)

`"pull": { "kind": "none" | "tide" | "wind" | "draught" | "current" | "gravity" | "magnet", "strength": 0..3 }` says what the stage itself drags on (the tide at the sea gate, the storm wind in the quarry, the updraught of a fire) and how hard. It has no direction (that would break mirror-fairness) and does nothing by itself. A fighter Trait may read it: Meridian's trait turns the pull of the stage toward her, so a stronger pull can mean a stronger trait. Combat decides what it does; stages only describe it.

## 6. Presentation

### Camera
```jsonc
"camera": {
  "bounds": { "x": [-760, 760], "y": [-20, 460] },   // world rect the art covers: the view never shows outside it
  "fov": 30,                                          // vertical, degrees
  "distance": [560, 820],                             // near (fighters close) .. far (fighters 520 apart), cm from the fight plane
  "height": 135, "lookY": 110,                        // eye height and look-at height at rest, cm
  "pitch": -3,                                        // degrees of down tilt; render adds its living sway on top
  "superDistance": 300                                // closest the camera may come in a super
}
```
Render owns the final camera; these are the limits and the resting framing the art is built for.

### Light (baked stage, fighter light to match)
```jsonc
"light": {
  "key":  { "dir": [-0.4, 0.75, 0.52], "color": "#a9c2ff", "intensity": 1.0, "shadow": true },  // dir points TOWARD the light (z toward camera)
  "rim":  { "dir": [0.6, 0.3, -0.75],  "color": "#ffb066", "intensity": 1.3 },                  // per-fighter rim
  "ambient": { "sky": "#1b2a45", "ground": "#0a1311", "intensity": 0.45 },                       // hemisphere fill for fighters
  "fog": { "color": "#0d1826", "near": 1400, "far": 9000 },
  "exposure": 0.0,                                     // EV offset
  "bloom": 0.55                                        // 0..1, render may clamp
}
```
`key` is the budget's one moving shadowed key light; its direction matches the light baked into the stage so the fighters sit in the scene.

### Life (ambient life cues)
```jsonc
"life": [
  { "id": "gulls",      "where": "far",  "on": "loop",      "period": 900, "note": "a few gulls drift through the floodlights" },
  { "id": "gulls_lift", "where": "far",  "on": "hit_heavy", "note": "gulls lift off the gate rail" },
  { "id": "spray",      "where": "back", "on": "random",    "period": [600, 1400], "note": "a wave breaks over the sea gate" }
]
```
- `where`: `far` (backdrop) | `back` (behind the fight plane) | `mid` (on it: props) | `front` (between camera and fighters; keep thin).
- `on`: `loop` | `random` (render's own RNG, never the sim's) | `round_start` | `hit_heavy` (strength ≥ 2) | `hit_super` | `crack` | `break` | `wall_splat` | `ko` | `time_low` (timer ≤ 10) | `match_end`.
- Cues are cosmetic, driven by the view and events, and paid for from the stage budget.

### Surface ids
`wet_concrete`, `steel_grate`, `stone`, `slate_wet`, `timber`, `glass`, `ice`, `snow`, `paper`, `bronze`, `marble`, `water_shallow`, `gravel`, `carpet`, `rubber_deck`. Audio maps them to footsteps and falls, render to dust, splash and sparks.

## 7. Budget (declared, checked against the real assets)

```jsonc
"budget": {
  "triangles": 176000,      // the whole stage, all areas and break debris: <= 200000 (brief §2). Plan <= 100000 per area
  "drawCalls": 24,          // stage share of the 90 worst-frame draw calls (scene ranges of the live area + objects + life). Max 30
  "textureMB": 16,          // GPU memory of stage textures. Light and albedo are baked into vertices, so this is sky/backdrop. Max 64
  "lightmaps": 0            // 0 while light is baked per vertex (render's scene format); lightmap textures only if render asks
}
```
All areas of a stage stay loaded for the whole match (no load hitch on a break), so the triangle count is the sum of all areas plus the debris. Draw calls count only what is drawn at once: the live area, or both areas during the transition cinematic.

Scene files (`assets/stages/<id>/<area>.json` + `.bin`, render's format): positions in metres, area-local, same axes as the sim; 28-byte vertices (position, normal, albedo with material id in alpha, RGBM baked light); `ranges` with `casts` for the shadow pass; `breakPieces` for debris; `life` emitters. Big surfaces are subdivided to about 0.5 m so the vertex-baked light holds detail.

## 8. What the sim adds to the view (proposal to sim)

`view.stage` grows: `area` (index), `halfWidth`, `cracks`, `armed`, `broken`, `transition` (frames left, 0 when none), and `objects[0..5]`: `{ active, kindIndex, state ('ready'|'busy'|'cooldown'|'gone'), x, timer, user (-1|0|1) }`. Thrown objects and hazards are `ents[]` with `kind` = `'stageObject'` and an object index. `phase` gains `'transition'`.

## 9. Limits (for fixed-size state)

At most 3 areas, 1 break per area, 6 objects per area, 2 actions per object, 4 boxes per hit, 2 hits per action. The loader rejects a file over a limit with a plain message naming the field.

## 10. Examples

- `data/stages/greybox.json`: training room, wall break (either end) into a lower room. The smallest complete file.
- `data/stages/tidal_lock.json`: the first finished stage, floor break into the lock chamber.
