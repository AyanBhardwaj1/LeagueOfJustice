# Stages

Owner: **stages**. Files: `docs/stages/*`, `data/stages/*.json`, `assets/stages/*`, `tools/stagebuild/*`, `tools/stagecheck.mjs`, `tests/stages/*`.

- Data format: [`schema.md`](schema.md) (agreed with sim). Check every file: `node tools/stagecheck.mjs --table` (also run by `node tests/run.mjs stages`).
- First finished stage: [`tidal_lock.md`](tidal_lock.md) and its art brief [`tidal_lock_art.md`](tidal_lock_art.md).
- Scene files (what render draws): [`scene-format.md`](scene-format.md), built by `node tools/stagebuild/build.mjs [id]` from `tools/stagebuild/scenes/<id>.mjs`, checked by `node tests/stages/scenes.test.mjs`, shot through render's own loader by `node tools/stagebuild/view/shoot.cjs [outDir] [id]` (shots in [`shots/`](shots/)). Neon freight yard and opera house are built by the **stages2** desk with the same tools.

## The twelve

| Stage | City | Home of | Break | Second area | Pull | Key / rim | Status |
|---|---|---|---|---|---|---|---|
| [Tidal lock](tidal_lock.md), at night | Saltmarrow | Meridian, Drydock, Velvet Hammer | floor: mitre deck | below: drained lock chamber | tide 2 / 3 | sodium / moon | **scene built** (51.8k tris) |
| [Slate quarry](slate_quarry.md), in a storm | Cairnmoor | Gravel Saint, Bramble & Burr | floor: undercut terrace | below: the old gallery | wind 2 | tungsten / storm | **scene built** (36.5k tris) |
| [Opera house](opera_house.md), on fire | Vesperine | Staccato, Sable Choir | floor: burning boards | below: the trap room | draught 2 | follow spot / fire | planned |
| [Forest of glass](forest_of_glass.md) | Hollowglass | Kiln, Understory | floor: glass crust | below: the roots | none | teal sky / amber glow | **scene built** (56.4k tris) |
| [Orbital elevator](orbital_elevator.md) | Spindle | Ninefold, Tangent | wall: boarding gates | behind: Halfway platform | gravity 1 | hard sun / sky blue | planned |
| [Drowned crypt](drowned_crypt.md) | Orison | Ossuary, Mirrorjack | wall: name stones | behind: the drowned street | current 2 | candle / water teal | planned |
| [Neon freight yard](neon_freight_yard.md) | Halogen | Breaker Nine, Redline | wall: end containers | below: moving freight train | magnet 1 | mercury / magenta neon | planned |
| [Glacier station](glacier_station.md) | Rimeholt | The Curfew, Svalla | floor: deck over a crevasse | below: the blue crevasse | wind 1 | work light / aurora | **scene built** (51.7k tris) |
| [Paper city](paper_city.md) | Vellum | Paper Tiger, Ledger | wall: night screens | behind: the Roe vault | draught 1 | lantern paper / safelight | planned |
| [Bronze cathedral](bronze_cathedral.md) | Orison | Tin Prophet, Glasswing | floor: bell frame | below: ringing chamber | wind 1 | dawn sun / morning sky | planned |
| [Highland bridge](highland_bridge.md) | Cairnmoor | Caber, Tremolo | floor: central arch | below: gorge ledge | wind 2 / current 3 | morning sun / mist | planned |
| [The Regent's court](regents_court.md) | above Spindle | The Regent | wall: star-map walls | behind: the crown room | gravity 3 | moon-lamps / gold | planned |
| Training room (`greybox`) | — | — | wall: end panels | below: basement | none | neutral | **scene built** (11.0k tris) |

Breaks: 7 floors, 5 walls. Every second area is below or behind the first (brief §3). Combat's rule: Meridian's trait reads tide and current pull only (strength 1–3 → +10/20/30% pull speed).

## Rules every stage follows

1. **Mirror-fair:** objects in mirrored pairs or at the centre, wall breaks on both ends, floor zones centred, spawns ±150. Neither side starts with an advantage.
2. **Three kinds of object in the first area, at least two in the second**, in the same pattern: a **corner pair** near both walls (always gives a corner escape on back + Interact), a **mid-screen pair** (usually a throwable), a **centre object** (usually a hazard on a shared 15 s cooldown).
3. **Object numbers fit combat's scale:** 450–800 damage, hitstop 7–10, strength 1–2, never plus on block (hazards at most −1 to +2 when the user is still recovering).
4. **The break** cracks in visible steps (4 for floors, 3 for walls), breaks on a heavy knock (floors: hard or bounce; walls: wallsplat, hard or launch) or any super in the zone, and moves the fight once per match. Transition damage follows `rules.transition` (800–1000 here).
5. **Fighters read first:** the band behind the bodies (0.8–2.2 m) stays darker and cooler than the fighters; bright landmarks sit high or far.
6. **Every city's fallen strand** appears where the story bible says it fell (§7), as a soft background light.
7. **Music:** each stage track contains the game's four-note **oath motif** (audio writes it) in its own instrument; part `b` (the second area) shifts up a gear; the Regent's court plays it inverted until its second area.
8. **Budget per stage:** ≤ 200k triangles with every area and the debris loaded (plan ≤ 100k per area), ≤ 30 stage draw calls in the worst frame (live area ≤ 24, transition ≤ 30), ≤ 16 MB textures (light and albedo are baked into vertices; a stage asks render before it adds a detail texture). Life ≤ 0.4 ms GPU, measured on the founder's Mac.
9. **Original:** every place, sign, brand, statue and painting is invented for this world. No real landmarks, no real logos, no existing artworks.

## Requests out to other desks

- render: material id 7 "glass" (forest of glass trunks, star-map walls); one detail-texture slot on material 0 (carved names in the crypt, printed patterns in paper city).
- audio: the oath motif, then the tracks and ambience beds named in each stage doc.
- story: chapter scripts follow the second areas in this table (agreed).
