# Kits 9–16

Owner: combat2. Each kit's source is `tools/kitgen/fighters/<id>.mjs`, built with combat's shared `tools/kitgen/build.mjs`
into `data/fighters/<id>.json`. Units, notation and every field follow `docs/combat.md` and `docs/CONTRACT.md` section 4.
Each trait's full spec is in its JSON under `trait.rules._note`, and each move's intent is in its `note`.

Rebuild and check one kit:

```
node tools/kitgen/build.mjs <id>          # writes data/fighters/<id>.json
node tools/framedata.mjs --check --quiet  # 0 errors, 0 warnings
node tools/framedata.mjs --doc            # refreshes the generated tables in docs/combat.md
node tools/kitgen/names.mjs <id>          # no name clashes, no frame-data twins above 25%
node tools/kitgen/bound.mjs <id>          # best meterless combo must stay <= 55% of the lowest health (9800)
```

All eight have health 9800 or more, so no kit's bound depends on a lower-health defender.

| # | id | Name | Health | Height | Moves | Plays as | Meterless bound |
|---|---|---|---|---|---|---|---|
| 9 | ninefold | Ninefold | 9800 | 185 | 77 | psychic setup: an echo that repeats his specials | 45.6% |
| 10 | drydock | Drydock | 11000 | 196 | 77 | big chain fighter on a hellfire motorbike | 51.5% |
| 11 | sable_choir | Sable Choir | 10200 | 180 | 77 | long spear, deflect-and-answer, war cry | 52.6% |
| 12 | ledger | Ledger | 10400 | 190 | 77 | all-rounder with a thrown shield that comes back | 48.2% |
| 13 | tangent | Tangent | 9800 | 170 | 76 | zoner: shards, bindings, beams, doorways | 41.7% |
| 14 | caber | Caber | 12000 | 215 | 76 | slow giant grappler who grows with his temper | 48.3% (with +15% top rage) |
| 15 | glasswing | Carillon | 9800 | 160 | 77 | small fast swinger: lines, zips, wall cling | 37.1% |
| 16 | velvet_hammer | Velvet Hammer | 10500 | 172 | 82 | boxer with a thrown maul; fists while it is away | 48.9% (worse of the two maul stances) |

**Multi-hit projectiles.** A shot faster than the defender's pushback overtakes them and drops hits. All of
these were checked in the real sim with a hit counter, at point blank, at 300 to 400 cm, and with the defender at the wall:
Ledger 236236H, Tangent 236236H and 236LM, Velvet 236LM. Each lands every hit its data promises.

Bounds are from `tools/kitgen/bound.mjs`, which runs the same search as `tests/combat/combos.test.mjs`: widest defender,
nearest start, counter-hit start. The trait hints in `trait.rules.bound` are counted.

## Every kit has

- **Normals:** the 29 base normals from `kit.mjs` (`baseKit`). Their numbers come from each fighter's own
  reach/spd/lspd/rec/hs/bs/dmg profile, so no two kits share frame data.
- **Command normals:** about 16 written per fighter: two-hit 6L and 4M strings, a 4L anti-air, a 3L low, a 6M overhead,
  a 3M low knockdown, a 6H, 4H/4HH anti-airs, a 3H launcher, a 1H hard knockdown, a j.2H bounce and a j.8H.
- **Specials:** six groups in L/M/H plus an Oath version (button pair, 1000 meter).
- **The rest:** two supers (236236H and 214214H, 4000), a trait on T and 2T, one Vow (IX), and throws X and 4X.
- **Tag:** `tag.entry` is dH for every kit. `tag.assist` is a free M special that hits.
- **Reversal:** each kit's 623 group is the reversal. It is invulnerable or armoured from frame 1 and −12 or worse on
  block. Rising multi-hit Oaths use `followOnHit`.
- **Launch sign:** positive x is away from the attacker. Pulls use a negative `push`.

## 9 Ninefold: Mind echo

- **Trait:**
  - T leaves a see-through echo where he stands. It lasts 300 frames and has no hurtbox.
  - Every special he starts while it stands is repeated by the echo 36 frames later, from its own spot, at 50% damage.
  - 2T *Catch up* swaps him with the echo and ends it.
  - Bound hint: `bestMovePercent 50`.
- **Specials:** Survey plate (236 projectile), Far hold (214, a grip at a fixed distance), Foresight (623), Still point
  (22, a hanging trap), Parallax step (421 teleports: L back, M forward low, H an overhead drop), Drawn in (41236, a long
  low pull).
- **Supers:** The ninth beat, Nine moments.
- **Plan:** set the echo, then make them block two of everything.

## 10 Drydock: Drowned fire

- **Trait:**
  - T *Hook and tow* throws the hook up to about 330 cm; on hit it tows them to 70 cm in front of her.
  - Holding 2T stokes fire, up to 3. She starts each round with 0 fire. With fire, a patch laid under a blocked
    chain move bites as blockstun ends, so her block advantage is better than the data says.
  - While fire burns, her chain moves leave patches of green fire on the floor (`trait.hits.trail`). Each patch bites
    on touch and again every 30 frames.
  - Bound hint: one trail hit.
- **Specials:** Ride the Gull (charge [4]6, an armoured bike run; H wallsplats), Chain lash (236), Mast-light rise (623),
  Shackle and haul (63214, a chain command grab at range), Deck fire (22, a floor projectile), Load drop (214, an
  overhead; H bounces).
- **Supers:** Every light on the mast, Full throttle.

## 11 Sable Choir: Bracers and war cry

- **Trait:**
  - T *Bracers up* is a counter stance on frames 2–12. It answers strikes (not lows or throws) with a 300 bracer smash
    and reflects projectiles. Each deflect gives 1 valor.
  - 2T *War cry* spends all valor: pushes them 70 cm away, then +10% damage and armoured special startups for
    3 s + 1 s per valor.
  - Bound hints: `damagePercent 10` and `counterHit`.
- **Specials:** Spear lunge (236; H wallsplats), Leaping slam (214; H bounces), Rising aria (623), Spear vault (22; H
  crosses up), Rampart rush (41236, projectile invulnerable), Falling spear (j.214).
- **Supers:** Full chorus, Act three.

## 12 Ledger: The vault door

- **Trait:**
  - The shield is thrown (236/214/j.236 need it in hand and spend it) and always comes back, hitting once on the way
    home (`trait.hits.returnHit`, a small pop-up).
  - 2T *Call it home* recalls it, hitting on the way (`recallHit`).
  - Blocking banks credit, up to 3. T *Settle up* spends 1 on a 110 cm shove that also works out of blockstun, as a
    guard cancel.
  - Bound hint: one return hit.
- **Specials:** Door cast (236), Bank shot (214: L skims low, M angles up, H banks off the far wall and hits from
  behind), Bolt upward (623), Breach (41236, armour and projectile invulnerability; H wallsplats), Floor the door (22, a
  low on both sides), Air cast (j.236).
- **Supers:**
  - Paid in full is a slow door that grinds along with them for six hits. Speed 8, hitEvery 3 and a wide box land
    all six from point blank to full screen and in the corner, checked in the real sim. Its sixth hit uses
    `trait.hits.paidLast` (a hard knockdown). It has `max: 3`, so it starts even while the door is out.
  - Compound interest.

## 13 Tangent: Doorways

- **Trait:**
  - T draws a door: the first at her spot, the second 240 cm ahead, two at most.
  - 2T steps through one door and out of the other.
  - Her shards and bindings that fly into one door come out of the other.
  - Squares and right angles only.
  - Bound hint: one shard hit.
- **Specials:** Pane break (236: 1, 2 or 3 shards; the Oath is a walking window), Binding line (214, slow lines that
  hold them 30 frames; recovery is too long to combo from up close), Keystone (623), Threshold (22, a door in the floor
  at a distance: low, they fall through and bounce), Cantilever (41236, a ruled beam out to 270 cm: L low, M mid, H up),
  Oblique pane (j.236).
- **Supers:** Every door at once (a slow storm of shards that grinds through seven hits; the seventh uses
  `trait.hits.lastDoor`, a hard knockdown; `max: 3`), Vanishing point (a low door, then the fall loop).

## 14 Caber: The Muir temper

- **Trait:**
  - Damage he takes builds rage (0–1000) in three steps of 250. Each step gives +5% damage.
  - From step 2, heavies and specials have 1 armoured hit on their startup.
  - He grows by 10% a step, up to 280 cm, and his boxes grow too.
  - Holding T *Grit teeth* gives armour for 3 hits and builds rage.
  - 2T *Boil over* spends a step on an invulnerable roar on both sides.
  - Bound hint: `damagePercent 15`.
- **Specials:** Caber toss (236, an arcing log; the Oath lands, then topples and bounces), Up she goes (623, armour from
  frame 1), Heave (63214 command grab, 1800–2100), Stone put (214, short and heavy), Cairn stomp (22, a low on both
  sides), Glen charge (41236, armoured; the Oath wallsplats).
- **Supers:** That's enough (an armoured charge into the temper), Nineteen times (a super grab).
- **Tuning:** his normal charges don't wallsplat. Wallsplat routes took him over 55% once rage was counted.

## 15 Carillon (id glasswing): Bell-rope

- **Trait:**
  - T *Swing out* is a forward swing arc, about 190 cm, with a kick on the way down.
  - j.T *Zip up* zips up once per jump.
  - 2T *Pitch line* is a resin line that slows them to 70% for 120 frames, on a 180-frame cooldown.
  - Wall cling (rules): hold toward a wall in the air, up to 90 frames, then wall jump.
- **Specials:** Clapper shot (236, a fast bell on a line), Zip kick (214), Steeple rise (623), Pitch snare (22, a floor
  trap that trips), Swing kick (j.236, an air overhead), Bell rope toss (41236, a ranged command grab that yanks them up
  into a juggle).
- **Supers:** Full peal, Seven spires (an overhead drop).
- **Rules for render:** lines are thrown by hand and rope-coloured, never wrist-fired or white.

## 16 Velvet Hammer: The storm and the tide

- **Trait:**
  - The maul (236 spends it) flies out and always comes home, hitting on the way back. T *Back to me* recalls it.
  - While the maul is out, five buttons switch to fist versions (`f5M.f`, `c5H.f`, `5HH.f`, `f5H.f`, `2H.f`, stance
    twins on `maul` 0), and the maul moves (22, 3L, 3M, 6H, 1H) are unavailable. Every other normal is a punch,
    elbow or kick, so it reads right with or without the maul in her hands.
  - Maul in hand, holding T (`T.c` *Storm charge*) banks up to 3 storm. Her next special spends it all for one extra
    lightning bolt per storm.
  - 2T *Ride the lightning* is a 180 cm leap, invulnerable in the air (frames 4–22, so not a reversal), with a
    landing hit; −12 on block.
  - Bound hints: `stance` maul [1, 0], one return hit, `damagePercent 8` for storm bolts.
- **Specials:** Squall throw (236), Thunderclap (214, a bolt from the sky at a distance), Storm uppercut (623, works
  with or without the maul), Rolling thunder (22, a floor projectile), Thunder dive (j.214), Storm rush (41236,
  projectile invulnerable).
- **Supers:** Last round, Ten count (bolts walking the floor; blockable, heavy chip).

## Not done or untested

- **The traits are data and spec only.** The sim has no trait modules for these eight yet (the traits desk is building
  them), so echo copies, doors, rage, the shield and maul return, and so on aren't simulated. The bound covers them
  only through the hints above.
- **Sable Choir's T counter can't be checked yet.** `tests/qa/moves.test.mjs` fails "fakes, feints and counters"
  until sim and traits add counter stances.
- **Missing render effects:** Tangent's doors still render as round portals, and there are no bell, log or stone
  projectile kinds. render has been asked for all of these.
