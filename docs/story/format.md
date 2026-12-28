# Story scene format (`data/story/chapterNN.json`)

Owner: story. Read by story mode (`src/modes/story.js`, owner cse) when it exists. The format is deliberately small: a chapter is a list of **scenes** and **fights** played in order; a scene is a list of **beats**; a beat is one line, one action, or one title card. Everything a beat can carry is optional except what makes it a beat.

Plain JSON, UTF-8, no comments. Validated by `node tests/story/story.test.mjs`.

## 1. Chapter file

```jsonc
{
  "format": "loj-story",          // always this
  "version": 1,
  "chapter": 1,
  "id": "chapter01",
  "title": "The Three-Hundredth Weighing",
  "playAs": "meridian",           // fighter id from data/roster.json
  "city": "saltmarrow",           // city id from data/roster.json, or null
  "minutes": 16,                  // rough running time, for the chapter menu
  "summary": "One line for the chapter menu.",
  "cast": { ... },                // section 2
  "sequence": [ Scene | Fight, ... ],   // section 3 and 5, played in order
  "complete": "The Corner is open."     // shown on the chapter-complete card
}
```

## 2. Cast

Every `speaker`, every camera subject that is a person, and every key in `place` or `anim` must be a key of `cast`. Keys are short lowercase story names (`adaeze`, `dolores`), not fighter ids, because one fighter can appear as two people (Ninefold and his echo) and many speakers are not fighters.

```jsonc
"cast": {
  "adaeze":  { "name": "Adaeze",  "fighter": "meridian" },          // drawn with that fighter's model
  "dolores": { "name": "Dolores", "fighter": "velvet_hammer" },
  "chidi":   { "name": "Chidi",   "fighter": null, "extra": "man" },  // background figure, no fighter model
  "clerk":   { "name": "Clerk",   "fighter": null, "extra": "man" },
  "regent":  { "name": "The Regent", "fighter": "the_regent", "costume": "court" }
}
```

| Field | Meaning |
|---|---|
| `name` | Name shown on the subtitle. |
| `fighter` | Fighter id whose model plays this person, or `null`. |
| `extra` | For `fighter: null`: `"man"`, `"woman"`, `"child"`, `"crowd"` or `"voice"` (heard, never seen). Render may draw a simple stand-in figure or nothing. |
| `costume` | Optional costume id (art). Default costume when absent. |
| `writBound` | Optional `true`: gold in the eyes from this point in the file. |

## 3. Scene

```jsonc
{
  "type": "scene",
  "id": "1.2",                         // unique in the file
  "title": "Forty Metres",
  "stage": "tidal_lock",               // stage id; the scene is staged on this stage
  "area": 1,                           // stage area 1 or 2
  "view": "underwater",                // optional hint for render: a part of the stage or a look
  "setting": "EXT./UNDERWATER. THE TIDAL LOCK · NIGHT",   // for the script, not shown
  "sky": [0,0,0,0,0,0,0,0,0],          // optional: brightness of the nine moons (see section 6)
  "skippable": true,                   // default true; Start skips to the next fight card
  "beats": [ Beat, ... ]
}
```

`view` values used in chapters 1 to 12: `arrieta_kitchen`, `auditorium`, `bell_frame`, `bridge_deck`, `car`, `car_roof`, `control_room`, `court_interior`, `crevasse`, `crown_room`, `crypt_water`, `freight_yard`, `furnace_street`, `gallery`, `gate_walk`, `glacier`, `gorge_ledge`, `great_press`, `halfway_platform`, `hall_of_weights`, `lock_floor`, `maintenance_level`, `opera_steps`, `orison_canals`, `paper_roofs`, `quarry_rim`, `quay`, `ring_road`, `ringing_chamber`, `ringing_grove`, `roe_vault`, `roots`, `shutter_hall`, `stage_fire`, `station_door`, `terrace_storm`, `tether_top`, `the_corner`, `throne_room`, `town_hall`, `train_roof`, `trap_room`, `underwater`, `weighing_night`, `wens_room`. Unknown values mean "the stage as usual." Render decides how much of a view it can show; a wide shot of the stage is always an acceptable fallback.

## 4. Beat

A beat is **a line** (has `line`), **an action** (has `action`, no `line`), or **a card** (has `card`). It may also carry camera, placement and timing.

```jsonc
{ "id": "1.2.03", "speaker": "adaeze", "line": "Nearly there. Breathe. Nearly there.",
  "voice": "muffled", "expression": "calm", "camera": "close:adaeze push-in" }

{ "action": "A sea-green light falls into the water and touches her shoulder.",
  "camera": "underwater:adaeze push-in", "duration": 3.0 }

{ "card": "SALTMARROW. THE SAME MOMENT.", "duration": 2.5 }
```

| Field | Type | Meaning |
|---|---|---|
| `id` | string | Required on lines. `"<scene>.<nn>"`. Used for subtitles, voice (`audio.say(id)`) and saves. Never reuse or renumber a shipped id. |
| `speaker` | cast key | Who says the line. |
| `line` | string | The words, as the subtitle shows them. Short: one breath. |
| `voice` | string | Optional delivery: `normal` (default), `shout`, `whisper`, `radio`, `muffled`, `sung`, `echo`, `offscreen`. |
| `expression` | string | Optional face: on a line, the speaker's; on an action, the first cast key in `camera`. See the list below. |
| `action` | string | What happens, in plain words. Render/modes use `anim`, `place` and `camera`; the text is a note for people and a fallback subtitle in debug builds. |
| `card` | string | A full-screen title card. |
| `camera` | string | Camera hint (grammar below). Absent = keep the last camera. |
| `cut` | object | Optional: `{ "stage": id, "area": 1 or 2, "view": hint }`, any subset. A hard cut to another place within the scene from this beat on (for example from the Hall of Weights to the top of the Tether). Absent fields keep their current value. |
| `place` | object | Optional: `{ castKey: [x, facing] }`, x in cm from stage centre, facing `1` right or `-1` left. Moves the person there at the start of the beat (cut) or walks them there if `"walk": true`. |
| `walk` | bool | With `place`: walk instead of cut. |
| `anim` | object | Optional: `{ castKey: clipId }`. Clip ids are render's (`idle`, `walk`, `guard`, `hurt`, `knockdown`, `getup`, `intro`, `win1`, `win2`, `taunt`, `point`, `kneel`, `sit`, `talk`; the scenes also ask for `coat_on`, `hug`, `sleeves`, `stand`). Unknown clip = `idle`. |
| `duration` | number | Seconds. Lines without it are timed by text length: `max(1.4, 0.9 + 0.055 × characters)`. Actions default to 2.0, cards to 2.5. |
| `sfx` | string | Optional sound cue id for audio (`bell`, `crack`, `fireworks`, `crowd_gasp`, …). Unknown = silent. |
| `music` | string | Optional: `"start:<cue>"`, `"stop"`, `"swell"`. |
| `fx` | string | Optional effect hint for render. Chapters 1 to 12 use: `arc`, `arc_crackle`, `blackout_wave`, `broadcast`, `cable_shiver`, `costume_real`, `court_close`, `court_shadow`, `court_shape`, `crown_unbound`, `door_draw`, `echo_merge`, `echo_trail`, `exhaust_flare`, `fire`, `fire_out`, `flashback`, `fold_flat`, `frost`, `glass_burst`, `glass_set`, `gold_drain`, `gold_eyes`, `gold_light`, `gold_pin`, `gold_release`, `halo_on`, `heal`, `heat_shimmer`, `ink_crawl`, `ink_fade`, `ink_lift`, `ink_still`, `light_stair`, `lights_fall`, `lights_hold`, `lights_on`, `memory`, `memory_end`, `mirror_copy`, `molten`, `moon_dark`, `moons_brighten`, `moons_to_stars`, `moons_turn`, `moons_wake`, `nine_knots`, `paper_avalanche`, `paper_blades`, `paper_rustle`, `scale_ripple`, `shadow_fall`, `slate_skin`, `sparks`, `spores`, `star_fall`, `steam`, `strand_fall`, `strand_glow`, `water_rise`, `writ_seal`, `writ_snow`, `writ_tear`. Unknown = nothing. `flashback` on a beat means: wash the colours out for that beat. |

The player advances a line early with any attack button; holding Start for half a second skips the scene.

### Expressions
A fixed list so chartech's face rig can map each to a pose. Anything else falls back to `neutral`.

`neutral` · `calm` · `determined` · `grim` · `angry` · `furious` · `afraid` · `terrified` · `sad` · `crying` · `surprised` · `confused` · `sheepish` · `grinning` · `laughing` · `smug` · `tender` · `tired` · `pained` · `effort` · `triumphant` · `contempt` · `empty` (Writ-bound politeness) · `fond`

### Camera hint grammar

```
<shot>[:<subject>[,<subject>]] [<move>] [<move>]
```

- **shot:** `wide`, `med`, `close`, `ecu`, `ots` (over the first subject's shoulder onto the second), `2shot`, `low`, `high`, `insert` (subject is a prop or a cast key), `underwater`, `pov` (from the subject's eyes), `track` (a moving shot following the subject), `fight` (settle into the fight camera).
- **subject:** a cast key, or a prop word for inserts (`strand`, `hand`, `sleeve`, `writ`, `moons`, `sky`, `rope`, `gloves`, `cutter`, `note`, `plates`).
- **move:** `static` (default), `push-in`, `pull-out`, `track`, `orbit`, `crane-up`, `crane-down`, `tilt-up`, `tilt-down`, `handheld`, `snap` (fast whip to this shot), `slow` (half speed).

Examples: `wide crane-down slow` · `close:adaeze push-in` · `ots:dolores,adaeze` · `2shot:adaeze,hanne` · `insert:strand` · `fight`.

The camera is a hint. Render may simplify (for example treat `orbit` as `static`) but must always honour `fight`, and the last beat before a fight should be `"camera": "fight"` with both fighters placed at their start marks.

## 5. Fight

```jsonc
{
  "type": "fight",
  "id": "1.1",
  "p1": "meridian",              // the player, normally playAs
  "p2": "velvet_hammer",         // the computer
  "stage": "tidal_lock",
  "area": 1,                     // area the fight starts in
  "cpuLevel": 1,                 // optional, 1..6; default from the difficulty setting
  "writBound": false,            // optional: p2 is Writ-bound (see below)
  "mirror": false,               // optional: same fighter both sides (render may tint p2 as an echo)
  "rules": null,                 // optional: the Regent's rule for each round, e.g. [null, "no_guard", null]; passed to the match as `decrees`
  "hint": "Trait: pull the tide to you.",   // optional teaching hint shown once
  "forceAreaChange": null,       // optional: round number at which the stage breaks into area 2
  "onLose": "retry"              // "retry" (default): back to this fight card
}
```

Story fights are always best of three with normal timers unless `rules` says otherwise. After the fight the next scene starts with both fighters where they ended; scenes may `place` them again.

- **`writBound`.** The opponent has signed the Regent's Writ and is fighting for him against their will. Render shows gold in their eyes; ui gives their health bar a gold edge; their intro and win lines are the flat, empty "Writ-bound" ones from their fighter file if combat has them. It changes nothing in the sim. The cast entry for that character also carries `"writBound": true`, so scenes before the fight can show the gold eyes too. When a scene tears up the Writ, the gold drains (`fx: "gold_drain"`).
- **`rules`.** Only in fights against `the_regent`. One entry per round, in order (round 1, 2, 3); `null` means no rule that round. Ids are the eight in `docs/story/fighters/the_regent.md`: `no_guard`, `not_yet`, `heavy_court`, `short_day`, `plain_speech`, `owed`, `above_it_all`, `remember`. Combat owns what each one does (docs/combat/traits.md section 24, where they are called decrees; the names and lines are in the Regent's `trait.params.decrees`). The story player passes the whole list once, when it starts the match, as the match option `decrees: fight.rules`; the sim reads entry `round - 1` itself at each round start. An entry is a rule id (forces it), `null` (no decree that round, nothing announced) or `"random"` (a seeded random pick). Rounds past the end of the list use the last entry. Without `rules`, every round is random, as in versus.
- **`forceAreaChange`.** A round number (1 to 3): at the start of that round the stage breaks from area 1 into area 2, whatever the fighters are doing. The scene after the fight then opens in area 2.
- **`hint`.** At most 100 characters, shown once on the fight card.

## 6. Moons (`sky`)
Nine numbers, `0` dark, `0.5` half, `1` bright, in the order of `cities` in `data/roster.json`: saltmarrow, cairnmoor, vesperine, vellum, hollowglass, halogen, rimeholt, orison, spindle. Chapter 1 starts with all nine at `0.15` ("dim, just woken"). The values per chapter are in `chapters.md` ("The nine moons tracker"). Each chapter opens on the sky the chapter before it ended on; tests/story checks this. A beat may carry its own `sky` to change the moons from that beat on (a moon going dark, say). At the very end of chapter 12 all nine are `0`: the moons are gone, and `fx: "moons_to_stars"` shows them becoming nine new stars.

## 7. Rules for writers
- One `line` per beat; one breath per line.
- Every `speaker`, every camera subject that isn't a prop word, and every `place`/`anim` key is in `cast`.
- Every scene that comes right before a fight ends with a beat whose camera is `fight` and places both fighters.
- Ids are permanent once shipped.
