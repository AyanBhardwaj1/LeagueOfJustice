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
