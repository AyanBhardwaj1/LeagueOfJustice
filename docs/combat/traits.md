# Traits, slots 3 to 8: the exact mechanics

Owner: combat. The sim side lives in `src/sim/traits/<id>.js` (owner: traits desk, on sim's hook interface in `src/sim/traits/index.js`).

**Where the numbers live.** Every number below is in the fighter's `data/fighters/<id>.json`, under `trait.params`, `trait.rules`, `trait.hits` (named hit records the loader compiles into hidden moves), or on a move. Read them from there and never hard-code them; this page names each key in `code`.

- Trait vars are in `trait.vars` (name → slot), starting values in `trait.start`, and caps in `trait.max`.
- Vars reset to `trait.start` at each round start.
- `trait.rules.bound` is only a hint for `tests/combat/bound.mjs`. The sim ignores it.

**Shared conventions**
- Frames are at 60 per second. Distances are in cm (×100 for sim units). "Ahead" is in the owner's facing direction, from the feet centre.
- **Entities** (cordons, spore beds, anchors, decoys) are trait entities:
  - they have no hurtbox unless stated;
  - they are cleared at round start;
  - at the cap, the oldest goes first;
  - spawn spots are clamped at least 20 cm inside the stage walls.
- **Trait hits** (from entities) use the hit fields given on this page. They:
  - scale as combo hits, with the `trait` minimum (10%);
  - use their strength for hit stop;
  - count toward the juggle limit;
  - give no meter unless stated;
  - are blocked like any hit of their guard.
- **Hooks needed beyond today's interface.** Each fighter lists its own; the traits desk agrees them with sim. Across the six they are:
  - `onHit(m, p, defender, move, blocked)`, for the attacker side;
  - `onHurt(m, p, attacker, move)`, which can cancel the hit;
  - `damagePercent(m, p, move, outgoing)`;
  - `meterPercent(m, p)`;
  - `moveAllowed(m, p, move)`, for checks beyond `requires`;
  - an entity pool stepped in `update`.
- **Launch x sign.** Positive = away from the attacker, negative = pulled toward them (`docs/CONTRACT.md` section 4).

---

## 3. The Curfew: **Cordon** (night detective: gadget traps and a counter)

Vars:
- `cable`: 0–1000, starts 1000.
- `cordons`: the number standing, 0–2.

**Cable regen.** `params.regenPerFrame` (2) per frame, up to `max.cable`.

**T, Cordon.** Requires and spends 500 cable, through the move's `requires`.
- She fires an anchor `projectile.offset[0]` (180) cm ahead. The move's own projectile is the cable rising: frames 19–26, `rules.riseFrames` (8). It hits as a launcher: 300, mid, launch `[0, 8]`.
- When it ends, a **cordon** entity stands on that spot:
  - box `[-cordonWidth/2, 0, cordonWidth, cordonHeight]` = 30 × 100;
  - lasts `rules.cordonLife` (900) frames;
  - has `rules.cordonHp` (3). Each enemy strike hit or enemy projectile touching it costs 1; an enemy super removes it.
- **A cordon is a wall for the opponent only.** Their push box can't cross it. It counts as a wall for wall splats, but not for wall breaks.
- **It stops shots.** Enemy projectiles that touch it are destroyed, costing it 1 hp each. The Curfew and her projectiles pass through.
- **Cap.** `rules.maxCordons` (2); a third removes the oldest.

**Boxed in.** Checked each frame. If the opponent stands between two cordons, or between a cordon and a stage wall, with a gap of at most `rules.boxedWithin` (300) cm:
- their meter gain is `rules.boxedMeterPercent` (0)%;
- hers is `100 + rules.boxingMeterBonusPercent` (150)%.

The HUD may show it.

**2T, Read the move** (counter). The numbers are in the move's `counter` block.
- **Trigger.** An enemy strike touches her hurtbox on frames `counter.window` [3, 14]. Strikes only: not throws, not projectiles (`counter.strikesOnly`).
- **Catch.** She takes no damage or stun, and both sides get `counter.catchStop` (6) frames of hit stop.
- **Answer.** `counter.delay` (4) frames later she hits back with the record `counter.hit` names, `trait.hits.counter`: 500, unblockable, launch `[3, 7]`, box `[10, 40, 70, 110]`. It connects if the attacker is inside that box, and it ignores their guard (they are mid-attack).
- **After.** `counter.recovery` (16) frames.
- **On a whiff,** the move plays out (2 + 12 + 18) and is punishable. Throws beat it.

Hooks: `update` (regen, entities, boxed check), `onMoveStart` (T), `onHurt` (counter), `meterPercent`. From sim: entity walls for push boxes, and deleting enemy projectiles.

---

## 4. Staccato: **Tempo** (stick acrobat, fights to a beat)

Vars:
- `groove`: 0–4.
- `beatT`: frames since the last beat.
- `doubleT`: double-time frames left.

**The beat.** A beat falls every `params.beatFrames` (30) frames, or every `params.doubleBeatFrames` (15) while `doubleT > 0`. It runs from round start, and the HUD pulses on each beat.

**On-beat contact.** One of his strikes or projectiles **hits or is blocked** within ±`params.window` (3) frames of a beat. That gives groove +1, up to `max.groove`, at most once per beat.

**Decay.** If `params.decayFrames` (60) frames pass with no on-beat contact, groove drops by 1 and the decay clock restarts.

**Groove effects:**
- damage +`rules.damagePercentPerGroove` (3)% per groove;
- walk and dash speed +`rules.movePercentPerGroove` (5)% per groove;
- at groove `rules.pocketGroove` (4), "in the pocket": his hits add `rules.pocketBlockstun` (+1) block stun.

**T, Count in** (4 + 1 + 26 frames). Restarts the beat so the next beat falls `rules.countInLead` (6) frames after the move ends. If he isn't hit during it, he gains 1 groove.

**2T, Double time.** Requires and spends 2 groove. Sets `doubleT` = `params.doubleFrames` (180).

**Wall jump.** All four conditions must hold:
- he is airborne;
- he is within `rules.wallJump.within` (40) cm of a stage wall;
- he is moving toward it;
- he presses up-away (7 or 9, away from the wall).

He springs off with vx `wallJump.vx` (6) away from the wall and vy `wallJump.vy` (9). He can act at once, and gets `perJump` (1) per jump.

Hooks: `update` (beat, decay, wall jump), `onHit` (on-beat check, attacker side, hit or block), `damagePercent`, a walk-speed percent, a blockstun bonus.

---

## 5. Kiln: **Eclipse** (golden hero with a dark half: radiant and void)

Vars:
- `stance`: 0 radiant, 1 void.
- `light`: 0–1000, starts 1000.

**Stance pairs.** Eight normals have two versions on the same input:
- radiant: `requires {stance, max: 0}`;
- void: `requires {stance, min: 1}`, id ends in `.q`.

The sim starts whichever one's requires passes, so it needs `requires.max`.

**Radiant (stance 0):**
- **Drain.** Light drains `params.radiantDrain` (2) per frame.
- **Floating jump.** Jump gravity at `rules.radiantJumpGravityPercent` (80)%.
- **Air dash.** 66 or 44 in the air dashes flat at `radiantAirDash.speed` (12) cm/frame for `radiantAirDash.frames` (10) frames. Once per jump (`perJump` 1); air normals can cancel it from frame 6.
- **Forced fall.** At light 0, with `rules.forcedFallAtZero` set, she plays **T, Fall to void** at the next free frame.

**Void (stance 1):**
- **Regen.** Light regenerates `params.voidRegen` (4) per frame.
- **Damage.** Hers ×`rules.voidDamagePercent` (110)%; damage she **takes** ×`rules.voidTakenPercent` (110)%.
- **Chip.** Her blocked normals deal `rules.voidChipPercent` (10)% of their damage as chip.
- **Pull.** Each void hit (not on block) pulls the defender `rules.voidPullOnHit` (20) cm toward her.
- **Dread.** An opponent within `rules.dreadRange` (150) cm walks at `rules.dreadWalkPercent` (85)%.

**Moves:**
- **T, Fall to void** (requires stance 0): stance → 1 on its last frame.
- **T.r, Rise to light** (input T, requires stance 1): starts only with light ≥ `params.riseMin` (300) (`moveAllowed`). Stance → 0 on its last frame.
- **2T, Gather light** (hold): light +`params.gatherGain` (6) per frame held, in either stance.

Hooks: `update` (drain, regen, forced fall, air dash, dread), `moveAllowed`, `damagePercent` both ways, chip percent, `onHit` (pull), a jump-gravity percent.

---

## 6. Breaker Nine: **Field lines** (magnetism master)

Vars:
- `charge`: 0–1000, starts 300.
- `anchors`: count, 0–2.

**T, Drop an anchor.** An anchor entity goes into the floor `rules.anchorAhead` (100) cm ahead on frame 15.
- box `rules.anchorBox` [-10, 0, 20, 120];
- `rules.anchorHp` (1): any enemy strike hit destroys it;
- cap `rules.maxAnchors` (2); a third pulls up the oldest.

**2T, Build the field** (hold). Charge +`params.bankPerFrame` (8) per frame held.

**The field line** is live while charge ≥ `params.liveMin` (100). It runs:
- between his two anchors, if he has two;
- otherwise from him to his one anchor, if it is within `rules.soloReach` (400) cm.

It lies along the floor, `rules.lineHeight` (30) high. While live, charge drains `params.liveDrain` (2) per frame.

**Contact.** An opponent whose hurtbox touches the live line while **grounded** takes `trait.hits.line` (its box is stretched along the line):
- 250, low, hit stun 18, block stun 12, hit stop 5;
- costs `params.contactCost` (150) charge;
- no rehit on the same opponent for `rules.rehitFrames` (40) frames.

Blocking low blocks it; jumping avoids it.

**Rail shot boost.** A `[4]6` projectile passing an anchor speeds to `rules.shotStepUp.speedPercent` (125)% and gains `extraHits` (1) extra hit, once per shot.

**Field line special (236).** With an anchor ahead within 400 cm, the hitbox's far edge stretches to the anchor's x.

Hooks: `update` (entities, line contact, drain), `onMoveStart` (T, 236 stretch), `onProjectile` (shot boost).

---

## 7. Understory: **Spore beds** (plant controller: vines, spores, charm)

Vars:
- `seeds`: 0–3, starts 2.
- `beds`: count, 0–3.

**Seeds** come back 1 per `params.seedEvery` (300) frames, up to `max.seeds`.

**T, Sow** (requires and spends 1 seed). A spore bed takes root `rules.sowAhead` (60) cm ahead on frame 13.
- width `rules.bedWidth` (60), flat on the floor;
- arms after `params.armFrames` (60) frames;
- lasts `params.bedLife` (900);
- cap `rules.maxBeds` (3).

**Burst.** An armed bed bursts when the opponent is **grounded** with their feet over it. It deals `trait.hits.burst` (400, low, hit stun 26, block stun 16, launch [0, 7]) and is used up. Blocking low blocks it; an airborne opponent passes over.

**2T, Walk the roots** (requires 1 bed).
- She sinks on frame 11 and is invulnerable to everything on frames 10–24 (data: invuln [10, 24]).
- She rises at the bed nearest the opponent, facing them. That bed is used up.
- `rules.emergeRecovery` (10) frames of recovery follow.

**Charm.** A move in `rules.charm.moves` (Charm pollen, 236 L/M/H/oath) that **hits** swaps the defender's left and right for `rules.charm.frames` (60) frames.
- Not on block (`notWhileBlocking`).
- Their directions are mirrored before motion reading, so guarding follows the swapped input.
- The HUD shows pollen hearts over them.

Hooks: `update` (seeds, beds, burst), `onMoveStart` (T, 2T), `onHit` (charm). From sim: a per-fighter input-mirror flag.

---

## 8. Paper Tiger: **Decoy** (chaos trickster: gag props, paper decoys, duds, feints, laughing dust)

Vars:
- `props`: 0–2, starts 1.
- `decoy`: 0 or 1, whether a decoy is out.

**Props** come back 1 per `params.propEvery` (360) frames, up to `max.props`.

**T, Send in a decoy** (requires and spends 1 prop).
- A paper decoy entity unfolds `params.stepOut` (40) cm ahead on frame 11, and `decoy` = 1.
- It lasts `params.decoyLife` (240) frames.
- No hurtbox: hits pass through it.
- Not allowed while a decoy is out (`moveAllowed`).

**The copy.** Her next move whose kind is in `rules.copies` (normal, command, special, air) is **repeated by the decoy** `params.copyDelay` (10) frames later.
- It is played from the decoy's spot, facing the opponent.
- It uses the same hits, projectiles and motion, at `params.copyPercent` (30)% damage.
- Each of its hits is a trait hit, and the combo counter counts it.
- Then the decoy crumples, and `decoy` = 0.

**Feints.** Moves with `feint: [from, to]` can be cancelled by pressing T on those frames:
- 236 Party popper [3, 9];
- 214 Pratfall slide [2, 6];
- 41236 Streamer whip [3, 10].

The move stops, and she has `params.feintRecovery` (6) frames of recovery. It costs nothing and plays a "psych" pose.

**236T, Dud popper.** A fake projectile (`projectile.fake`, `looksLike: "236M"`).
- It looks and sounds exactly like 236M.
- On touching anyone or anything, it vanishes with a little flag, and does no hit or block.
- The data gives it 10 frames less recovery than 236M.

**2T, Switcheroo** (requires decoy 1). She and the decoy swap places on frame 4, and the decoy crumples.

Hooks: `update` (props, decoy life, the delayed copy), `onMoveStart` (copy capture, feint cancel), `moveAllowed`. From sim: hit playback from an entity's spot, and ending a move early (feints).

---

### Freeze status

All six trait blocks are **frozen** for the recast as of this page. Implement them in order 3 → 8. If a number has to change, combat changes the JSON and this page together and tells the traits desk.

---

# Slots 17 to 24

Same conventions as above. Generators: `tools/kitgen/fighters/<id>.mjs`, rebuilt with `node tools/kitgen/build.mjs <id>`. Where a move is "stand-in data" (Mirrorjack's Encore), it plays as written until the trait replaces it.

**New hooks these need** (beyond the list at the top; the traits desk agrees them with sim):
- `gravityPercent(m, p)` and a **flight** state (no gravity, 8-way control, air normals) — Tremolo, and the Regent's `heavy_court`;
- `onOpponentMoveStart(m, p, foe, move)` — Mirrorjack's copy;
- **run a copied move**: start the opponent's move index on this fighter at a damage percent (the assist path already runs a partner's move) — Mirrorjack's Encore;
- `onRoundStart(m, p, round)` plus **match rule switches** the sim reads each frame (block off, a move kind disabled, timer speed, gravity, damage reflect, hurtbox lift, repeat limit) — the Regent;
- a **companion** entity with its own hurtbox and hp that follows the owner, spawns the owner's T/6T projectiles from its own spot (`projectile.origin: "burr"`), and is drawn by render — Bramble & Burr;
- `walkPercent(m, p)` / `dashPercent(m, p)` — Redline, Svalla, Tin Prophet (Mason).

---

## 17. Ossuary: **Marrow** (clawed berserker who heals)

Vars: `frenzy` 0–1000 (starts 0), `under` (berserk frames left), `marrow` 0–10000 (healable damage).

- **Marrow.** `rules.marrowPercent` (50)% of every hit's damage he takes is marked as marrow (drawn like red health).
  - Marrow heals back at `params.healPerFrame` (3) per frame once `params.healDelay` (90) frames pass without him being hit.
  - A KO clears it.
- **T, Let it close** (`hold`). While held, from frame 4 on, marrow heals `params.holdHealPerFrame` (12) per frame. Any hit ends it.
- **Frenzy.** +`params.frenzyPerHeal` (1) per point healed, +`params.frenzyPerHitTaken` (40) per hit taken. Cap 1000.
- **2T, Going under** (`requires` frenzy ≥ 1000, spends 1000; invulnerable 1–26). For `params.underFrames` (300):
  - his damage is ×`rules.underDamagePercent` (115)%;
  - every normal and special gets `rules.underArmorHits` (1) hit of armour over its startup and active frames;
  - he can't block (`underNoGuard`);
  - marrow doesn't heal (`underNoHeal`).
- Hooks: `onHurt` (marrow, frenzy, ends T), `update` (heal, timers), `damagePercent`, `extraArmor`, a block lock.

## 18. Redline: **Redline** (speedster, heat gauge)

Vars: `heat` 0–1000, `overheat` (frames left).

- **Heat in:**
  - dash or run: +`params.dashHeatPerFrame` (3) per frame;
  - each special started: +`params.specialHeat` (80); each Oath: +`params.oathHeat` (150);
  - **T, Rev it**: +`params.revHeat` (300). It can dash-cancel from frame 6.
- **Cooling.** After `params.coolDelay` (45) frames with no heat gain, −`params.coolPerFrame` (4) per frame.
- **Hot** (heat ≥ `params.hotAt`, 500):
  - walk ×`rules.hotWalkPercent` (120)%;
  - dash distance ×`rules.hotDashPercent` (125)%;
  - specials and Oaths deal `rules.hotSpecialDamagePercent` (108)%.
- **Overheat** (heat reaches `params.overheatAt`, 1000). For `params.overheatFrames` (120):
  - walk ×`rules.overheatWalkPercent` (70)%;
  - no dash (`overheatNoDash`) and no trait moves (`overheatNoTrait`);
  - heat drains to 0 over the 120 frames;
  - TRAIT event a=1 ("Too hot, too hot!").
- **2T, Pit stop** (`requires` heat ≥ 200). On frame `params.ventAt` (7):
  - `trait.hits.vent` plays around her (300, mid, push 40);
  - she gains meter = heat × `rules.ventMeterPercent` (30)%;
  - heat goes to 0.
- Hooks: `update`, `onMoveStart`, `walkPercent`, `dashPercent`, `damagePercent`, `moveAllowed`.

## 19. Tremolo: **Resonance** (flying powerhouse)

Vars: `flying` 0/1, `flightLeft`, `noteTimer`, `cooldown`.

- **T, Take off** (`requires` flying max 0). On frame 12, flying = 1 and flightLeft = `params.flightFrames` (300).
  - **In flight:**
    - no gravity (`rules.flightNoGravity`);
    - 8-way movement at `params.flySpeed` (4.5) cm/f, up at `params.flyUpSpeed` (4);
    - he stays between `params.flyHover` (26) and `params.flyCeiling` (260) cm;
    - he uses his air normals and `j.236` (Air heat note);
    - he blocks as in the air (`flightBlock`).
  - **Flight ends** in three ways:
    - `j.T` (Land, `requires` flying min 1): he falls at `params.landFallSpeed` (9), then lands normally;
    - flightLeft runs out;
    - any hit (`flightEndsOnHit`): he falls as a juggled fighter.
  - After landing, `params.flightCooldown` (120) frames before the next take-off.
- **The note.** A hit (not blocked) from a move of a kind in `params.echoFromKinds` (special, oath, super) starts noteTimer = `params.echoDelay` (36). When it reaches 0, `trait.hits.echo` plays on the opponent:
  - 220, mid, hit stun 16, block stun 12;
  - blockable (`echoBlockable`);
  - TRAIT a=1;
  - one note at a time (`echoOneAtATime`); a new special hit restarts the timer (`echoRefreshOnHit`);
  - render: the delayed hit is the signal colour #d8ffc0.
- **2T, Strike the fork.** With a note pending, it rings now at `rules.ringNowDamagePercent` (150)%. Otherwise it is just the move's own small hit.
- The **super** rings any pending note at once (`superRingsNote`).
- Hooks: flight state and `gravityPercent`, `onHit`, `update`, `onMoveStart`, `moveAllowed`.

## 20. Tin Prophet: **Change ringing** (armoured automaton, arm modules)

Vars: `module` 0 Bell / 1 Lamplighter / 2 Mason (starts 0).

- **T, Change arms.** On frame `params.changeAt` (22), module → (module + 1) mod 3. TRAIT a = new module + 1.
- **The 236 group per module** (stance twins on one input):
  - module 0: `236x`, Palm bell (a projectile);
  - module 1: `236x.l`, Lamp flame (3 fire hits, 5 on the Oath);
  - module 2: `236x.m`, Mason's palm (armoured).
- **Module passives:**
  - **Bell:** his projectiles fly at `rules.bellProjectileSpeedPercent` (120)%.
  - **Lamplighter:** his chip is `rules.lamplighterChipPercent` (150)%.
  - **Mason:** `rules.masonArmorMoves` (c5H, f5H, 5HH, 6HH) get `rules.masonArmorHits` (1) hit of armour from frame `masonArmorFrom` (2) to their first active frame. Walk is `rules.masonWalkPercent` (90)%.
- **2T, Bellows** is a plain move (motion up and forward). No trait logic.
- Bound: `stance` over module 0–2.
- Hooks: `onMoveStart` (T), `extraArmor`, `walkPercent`, a projectile speed hook, a chip hook.

## 21. Svalla: **Verglas** (frost, ice floors)

Vars: `rime` 0–1000, `patches` 0–2, `armour` (hits left).

- **T, Spread ice.** On frame `params.iceAt` (14), an ice patch entity appears:
  - centred `rules.iceAhead` (90) cm ahead, `rules.iceWidth` (170) wide, flat on the floor;
  - it lasts `params.iceLife` (600) frames;
  - cap `rules.maxPatches` (2); the oldest melts first;
  - no hurtbox. TRAIT a=1 on spawn.
- **On her ice** (her feet centre over a patch, grounded):
  - walk ×`rules.ownWalkPercent` (150)%, dash ×`rules.ownDashPercent` (140)%;
  - rime +`params.rimePerFrameOnIce` (4) per frame.
- **Opponent on her ice:**
  - walk ×`rules.foeWalkPercent` (70)%, dash ×`rules.foeDashPercent` (75)%;
  - a knockdown slides them `rules.foeKnockdownSlide` (60) cm further away.
- **Rime from hits:** +`params.rimePerHit` (60) per hit she lands.
- **2T, Rime armour** (`requires` rime ≥ 1000, spends 1000). The next `rules.armourHits` (2) hits she takes within `params.armourFrames` (360):
  - cause no hit stun (`armourNoHitstun`);
  - deal `rules.armourDamagePercent` (50)%;
  - TRAIT a=2 when a plate breaks.
- Hooks: entity pool, `walkPercent` / `dashPercent`, `onHurt`, `onHit`, a knockdown slide.

## 22. Mirrorjack: **Understudy** (shape-shifter, copies specials)

Vars: `copies` 0–2, `copied` (opponent move index + 1), `disguise` (frames left).

- **T, Mirror.** If the opponent starts a move of a kind in `rules.copyKinds` (special, oath) on frames `params.watchFrom`–`params.watchTo` (4–24) of T:
  - copied = that move's group;
  - copies = `params.copyUses` (2);
  - TRAIT a=1 ("Ooh, I'll have that."), b = the copied move's index in the opponent's move table.
- **22x.c, Encore** (`requires` copies ≥ 1, spends 1). It is the stance twin of `22x` Palmed card, which needs copies = 0.
  - The trait swaps in the copied group's version for the button pressed: L/M/H, and the Oath on `22LM.c`.
  - The copy runs on his body, from his position.
  - Damage: `rules.encoreDamagePercent` (80)%, Oath `encoreOathDamagePercent` (120)%, and 100% while disguised (`disguiseEncorePercent`).
  - If the copied move has no such version, the nearest one plays.
  - Without the hook, the stand-in data plays as written.
- **2T, Quick change.** disguise = `params.disguiseFrames` (300). Render draws the opponent's model and palette, edged in #dfe3e8. The only mechanical change is the Encore percent.
- **41236, The mark.** On the throw's damage frame, he takes `rules.liftStealMeter` (500) meter from the opponent (or all they have) and adds it to his own.
- Hooks: `onOpponentMoveStart`, a "run copied move" path, `onHit` (throw meter steal), `damagePercent`.

## 23. Bramble & Burr: **Fetch** (girl and robot hawk)

Vars: `burr` (1 present, 0 down), `burrHp` 0–600, `burrCool`, `burrDown` (frames).

- **Burr** is a companion entity.
  - He hovers at `params.hover` [104, 138] from her feet, facing with her, and follows her at `params.followSpeed` (6) cm/f.
  - After `params.perchEvery` (240) idle frames he perches on her shoulder for 30 frames (render only).
  - His hurtbox is `params.hurt` [-28, -12, 56, 24] around his spot. Strikes and projectiles that touch it hit him (`burrTakesStrikes`, `burrTakesProjectiles`). He never blocks.
  - Each hit costs burrHp its damage. At 0: burr = 0, he falls, and he is down for `params.downFrames` (600).
- **T Fetch / 6T Snatch** (`requires` burr ≥ 1 and burrCool = 0):
  - the projectile spawns from his live spot (`origin: "burr"`), and he is drawn flying along it;
  - afterwards he flies back to his hover spot over `params.returnFrames` (20);
  - burrCool = `params.cooldown` (50) from the end of the return;
  - she can act again on her move's last frame. That is the point: she shoots while he attacks;
  - Snatch on hit pulls them toward her (negative launch x).
- **4T, Burr, here.** Ends his current attack. He is back at the hover spot on frame 4, and burrCool = 0.
- **2T, Mend.** +`params.mendHp` (250) burrHp, up to the cap. If he is down, burr = 1 at 250.
- Burr's attack damage depends on his hp (`rules.burrDamagePercentWhenHurt`): 100% at 300 hp or more, 80% below.
- Render: Burr's look at 66% and 33% hp (art: a snapped spoke, a broken chain tail).
- Hooks: companion entity (spawn point, hurtbox, follow, down state), `onProjectile` (origin), `moveAllowed`, `damagePercent`.

## 24. The Regent: **Decree** (final boss, changes a rule each round)

Vars: `moons` 0–9 (starts 9), `decree` (0 none, else index + 1 into `params.decrees`), `amended`, `moonTimer`.

- **Moons.** 236x and 63214x need and spend a moon (`requires` moons ≥ 1, spend 1).
  - +1 moon every `params.moonRegenFrames` (240) while below 9.
  - **T, Gather**: +`params.gatherMoons` (3).
  - The super refills them to 9 (`superRefillsMoons`).
  - Render: the crown shows `moons` iron moons turning.
- **Decree at round start.** With no match option, it is random from the match seed (`params.pick`), and never last round's. A story fight sets it per round with the match option `decrees`, passed once at match start as a list indexed by round − 1:
  - an id (`"no_guard"`) forces that decree;
  - `null` means no decree that round (decree 0, nothing announced);
  - `"random"` is a seeded random pick.
  - Rounds past the end of the list use the last entry.
  - `decrees: null` (the whole option, as passed for fights without rules) is the same as no key: random every round.
  - Example: `decrees: [null, "no_guard", null]`.
  - Input: `createMatch({ ..., decrees })`. The sim applies `decrees[round - 1]` itself at each round start, so it is deterministic and replay-safe, and no mode hook is needed.
  - Output for the HUD: `view.decree` is the active decree id (an interned string, `''` when none). It changes when he lays one down (round start or 2T). The event is TRAIT on his side with a = index + 1.
  - It is announced for `rules.announceFrames` (120): his line from `params.decrees[i].line`, its name on screen, and TRAIT a = index + 1.
  - It applies to both fighters unless marked `him: true`.
- **The decrees** (`rules.<id>`):
  - `no_guard`: blocking and Perfect Guard are disabled.
  - `not_yet`: the opponent's super is locked until his health is below `foeSuperLockedUntilRegentHealthBelowPercent` (50)%.
  - `heavy_court`: gravity ×`gravityPercent` (200)%, jump height `jumpHeightPercent` (60)%.
  - `short_day`: the round timer runs at `timerSpeedPercent` (200)%.
  - `plain_speech`: moves of a kind in `disabledKinds` (special, oath, super) can't start. Normals, command normals, throws, traits and the vow still work.
  - `owed` (him): `reflectDamagePercent` (20)% of the damage he takes goes back to the attacker as plain damage, with no hit stun. It can't KO (`reflectCannotKo`; it stops at 1).
  - `above_it_all` (him): his hurt and push boxes are lifted `liftCm` (60) cm, and he can't be thrown (`notThrowable`). His own hitboxes are not lifted.
  - `remember`: a move id the same fighter uses `repeatLimit` (3) or more times in a row deals `repeatDamagePercent` (0)%. Any other move resets the count.
- **2T, A new rule.** Once per round (`amendPerRound`), and only with `amendCost` (2000) meter, which the trait spends. The current decree ends and a new one (not the same) is announced at once.
- Hooks: `onRoundStart`, match rule switches (block, kind lock, gravity, timer, reflect, lift, repeat), `moveAllowed`, `update`.

### TRAIT event a-codes, slots 17 to 24

| Fighter | a = 1 | a = 2 | a = 3 | a = 4 | other |
|---|---|---|---|---|---|
| ossuary | going under starts | berserk ends | | | |
| redline | overheat | pit stop vent | hot threshold crossed | | |
| tremolo | echo rings | take off | land | | |
| tin_prophet | now Bell | now Lamplighter | now Mason | | |
| svalla | ice patch spawned | armour plate breaks | rime armour on | | |
| mirrorjack | move copied | Encore used | disguise on | disguise ends | a = 1 and 2 carry b = the copied move's index in the opponent's move table (audio plays its sound) |
| bramble_and_burr | Burr hit | Burr down | Burr mended or back | Burr recalled | |
| the_regent | decree no_guard | not_yet | heavy_court | short_day | 5 plain_speech, 6 owed, 7 above_it_all, 8 remember (a = decree index + 1), 9 moon gathered |

### Freeze status, slots 17 to 24

**Frozen** as of this page. Priority order: Ossuary, Redline, Tremolo, Tin Prophet, then Svalla, Mirrorjack, Bramble & Burr, the Regent.
