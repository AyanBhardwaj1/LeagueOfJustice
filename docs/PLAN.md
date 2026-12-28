# League of Justice: one-page design and technical plan

## The game in one breath
A 2.5D one-on-one superhero fighter in a browser tab. Side view, a living slightly-perspective camera, weighty hits with 4–14 frames of hit stop, stages that break into a second area. Seven buttons: Light, Medium, Heavy, Trait, Throw, Guard, Interact. A four-bar **Oath meter** (1 bar: stronger special, 2: **Unbind**, the combo escape, 4: super). **Trait**: one button unique to each fighter. **Vow**: once a match, a staked-meter guessing exchange. **Perfect Guard**: tight timing, returns the turn, a whiffed attempt is punished. Best of three, 90-second rounds.

## What makes it ours
Nine cities swore an oath that held powers in balance; somebody broke it. 24 original fighters (README), 12 stages, a 12-chapter story. Originality rule: if a stranger can name a known character from a silhouette, a costume, a move name or a line, we redesign it.

## Technology
- Plain WebGL2 + ES modules, no engine, no bundler, no server. Runs as static files and inside a sandboxed hosted page.
- **Simulation**: fixed 60 Hz, integer-only (fixed point, 1 m = 10000 units), every byte of state in one `Int32Array`. Save/restore is one `set()` call (well under 1 ms). No `Math.random`, no floats, no allocation inside `step()`. Same inputs, same result, on every browser.
- **Rendering**: decoupled from the sim, interpolates between the last two states. Internal render target starts at 0.9 MP, climbs after 10 stable seconds, drops within 0.5 s of a long frame. Buffers allocated once. Baked stage light, one shadowed key light, one rim light per fighter.
- **Data**: one JSON file per fighter holds every move's frame data and boxes. The game, training mode and the test tools read the same files.
- **Headless**: sim, data loader and AI run in Node, so determinism, combo search and the 276-pairing balance run are scripts, not opinions.

## Budgets (the rules of what is allowed)
Script ≤ 4 ms, graphics ≤ 10 ms, ≤ 90 draw calls worst frame, fighter ≤ 45k triangles near / 12k far, stage ≤ 200k, ≤ 250 MB GPU, first playable ≤ 8 s, next match ≤ 3 s, zero garbage in a round. A frame counter and *Copy speed report* ship in settings from the first build. This build machine has **no GPU** (software rendering), so its frame rates are never presented as real; the founder's M1 Air report is the truth.

## Studio
Chief of staff (main session) plans, merges and commits. Leads own an area and its files; one owner per file (see `CONTRACT.md`). Quality checks others' work, never its own. The founder watches and steers from the Agent Office.

## Order of work
1. Office live, this plan, the contract.
2. **Grey box**: two figures with the Meridian and Gravel Saint kits in grey, full rules, training mode, CPU opponent. Must already be fun.
3. **Speed build** to the founder for an M1 measurement.
4. Meridian and Gravel Saint finished completely (looks, moves, sound, CPU) on one finished stage (Tidal Lock).
5. 8 fighters, 4 stages, ladder, versus.
6. 16 fighters, 8 stages, first half of the story.
7. All 24, all 12 stages, whole story, lessons, trials.
8. Balance, polish, long tests, release.

Every step ends with a playable link. Never leave the game broken overnight.

## Biggest risks, said plainly
- **Lifelike faces and bodies in plain WebGL inside a 45k-triangle, 250 MB budget** is the hardest part of the brief. Plan: procedural sculpt pipeline (Python, offline) producing skinned meshes, normal and detail maps, with a skin shader (wrap diffuse, subsurface tint, specular lobes, wet eye shader). We finish one fighter properly before scaling.
- **Scale**: 24 fighters × 45+ moves × animation is enormous. Frame data is data; animation is authored as compact procedural/keyframed clips per move, generated per fighter.
- **Measuring**: no GPU here. Every performance claim waits for the founder's report.
