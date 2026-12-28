# League of Justice: how a fight works

Owner: combat. Numbers live in `data/rules.json` (shared rules) and `data/fighters/<id>.json` (moves). This page says the same thing in plain words. If this page and the data disagree, the data wins and this page is a bug: tell combat.

Tools: `node tools/framedata.mjs` checks every fighter file, writes `onHit`/`onBlock` back and prints frame tables; `--check` only checks (exit 1 on any problem); `--doc` rewrites the generated move lists at the end of this page. Kits are generated: each fighter's source is `tools/kitgen/fighters/<id>.mjs` (shared templates in `tools/kitgen/kit.mjs`, helpers in `lib.mjs`). `node tools/kitgen/build.mjs` rebuilds every kit from source (or name ids), and `node tools/kitgen/bound.mjs <ids>` checks the no-meter damage cap (55% of 9800). Edit the generator, not the JSON. Tests: `node tests/run.mjs combat`.

Time is in frames (60 a second). Distances in cm. Damage in health points (Meridian has 10000, Gravel Saint 11000). Meter in points: one bar is 1000, four bars is full.

## 1. Reading frame data

- **Startup**: frames before the attack is live. The first live (active) frame is startup + 1. In tables, "first active" is that frame (a 3-startup jab "hits on frame 4").
- **Active**: frames the hit can connect. **Recovery**: frames after, before you can act. **Total** = startup + active + recovery.
- **On hit / on block**: frame advantage once both are free. `+3` means you act 3 frames before them. Formula: stun − (total − frame the hit landed on). Hit stop freezes both, so it cancels out.
- **Links**: after a move with advantage `A`, a move with startup `S` combos only if `S < A` (a +4 jab links into a 3-startup jab, not a 4-startup one).
- **Knockdowns** read `KD+51`: frames you have before they can act after a normal get-up (time to set up a meaty). `HKD` hard knockdown, `LA` launch, `WS` wall splat, `GB` ground bounce, `SP` spin (crumple).
- **Air attacks** show the value when the hit lands just before you land: stun − landing recovery (4 frames unless the move says more).
- **Throws** show advantage after the throw animation; they can't be blocked.

## 2. Moving

| | Meridian | Gravel Saint |
|---|---|---|
| Walk forward / back | 4.2 / 3.4 cm per frame | 3.0 / 2.5 |
| Forward dash | 18 frames, 110 cm | 24 frames, 90 cm |
| Back dash | 22 frames, 90 cm, invulnerable frames 1–8 | 26 frames, 70 cm, 1–6 |
| Jump | 4 prejump, 150 cm high, 42 frames, 4.8 forward / 4.0 back | 5 prejump, 125 cm, 46 frames, 3.8 / 3.2 |

- Prejump frames can be hit but never thrown, so jumping escapes throws.
- Landing from an empty jump: 3 frames. Landing after an air attack: 4 frames unless the move says more.
- Fighters can be at most 520 cm apart (camera).
- Dash attacks (`dL`, `dM`, `dH`) come out of a forward dash.

## 3. Guarding

| Attack | Stand block | Crouch block |
|---|---|---|
| high | yes | yes, and it never hits a crouching fighter |
| mid | yes | yes |
| low | no | yes |
| overhead (all jump-ins) | yes | no |
| unblockable | no | no (Perfect Guard still works) |
| throw | can't be blocked, only escaped | |

- Hold **back** or hold **Guard (G)** to block. Add down to block low. Blocking works on the first frame.
- No blocking in the air.
- Blockstun is never under 6 frames.
- Within 220 cm of an attack, holding back makes you stop and guard instead of walking away.

## 4. Hit stop (the weight of a hit)

Both fighters freeze on contact, the one hit shakes. By strength (0 light, 1 medium, 2 heavy, 3 special, 4 super):

| | light | medium | heavy | special | super |
|---|---|---|---|---|---|
| On hit | 5 | 7 | 10 | 11 | 14 |
| On block | 4 | 6 | 8 | 9 | 10 |
| Shake (cm) | 0 | 1 | 2 | 3 | 4 |

Counter hit +2, punish +1, never above 14. Perfect Guard 12, throw connect 6, wall splat 10, wall or floor break 14, the KO hit 24 then 60 frames at 35% speed.

A heavy hit also pushes harder (18–24 cm on hit, 24–30 on block), carries a sound and spark set by strength, and many knock down. You should feel a heavy with the sound off.

## 5. Pushback

Each hit's `push` is [on hit, on block] in cm, spread over 8 frames, biggest first. If the defender is against a wall, the attacker slides back instead (100%). From the 4th hit of a combo each grounded hit pushes 8% further (up to 200%), so ground loops drift apart. Hits on airborne fighters push half.

## 6. Counter hits and punishes

- **Counter hit**: your hit lands while their move is starting up or active. First hit +20% damage, +2/+4/+6/+6 hitstun (light/medium/heavy/special), +50% meter. A heavy normal from the ground with no knock of its own becomes a **spin** (crumple, 40 frames, one per combo). Announced "Counter".
- **Punish**: your hit lands in their recovery (including landing recovery, a whiffed throw, a whiffed Perfect Guard). First hit +10% damage, +2 hitstun, +100% meter, and a punish throw can't be escaped. Announced "Punish".

## 7. Damage scaling (and why there are no infinites)

Each hit's damage × the percent for its place in the combo:

| hit | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12+ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| % | 100 | 100 | 80 | 70 | 60 | 50 | 45 | 40 | 35 | 30 | 25 | 20 |

- Floors per hit: normals 10%, specials 15%, Oath 20%, super 40%. Throws and Vow damage are never scaled.
- Starter: in a combo that starts with a light hit, every hit after the first is ×85% (×95% after a medium start). A lone hit always does its full damage.
- **Juggles**: each hit has juggle points (usually 1, heavies 2). Six points per airborne combo; past that the falling fighter can't be hit until they land. A launcher costs 1 extra. Each juggle hit makes them fall 8% faster (up to 180%) and launch 6% lower (down to 55%). An airborne fighter hit by something with no launch of its own pops up a little (2 back, 4 up) and falls.
- Once per combo each: a ground bounce, a wall splat, a spin. A second one becomes a plain knockdown.
- No hitting a fighter on the floor (no off-the-ground hits).
- Combo clock: after 180 frames of one combo, hitstun shrinks 1 frame every 30 frames; at 300 frames they recover at once.
- **Rule from the brief: no combo above 55% without meter.** `tests/combat/combos.test.mjs` searches every chain, cancel, link and juggle in the data with generous assumptions (counter-hit start, wall and stage break always there). Current best meterless (of the lowest health, 9800; slots 17–24 measured on this tree): Ossuary 53.7%, Tremolo 53.3%, Tin Prophet 52.7%, the Regent 48.9%, Redline 46.9%, Mirrorjack 44.8%, Svalla 43.6%, Bramble & Burr 39.4%. Slots 1–16: 37–54%. Pass ids to check a few attackers only: `node tests/combat/combos.test.mjs redline ossuary`.
- **No ground loops.** The juggle limit only counts airborne hits, so a ground special (or trait hit) that leaves the opponent standing must not be plus enough to link into that fighter's fastest normal (on hit ≤ its startup). Long-stun hits float or knock down instead (Bramble's Bell arrow floats, Sticky arrow trips; Redline's Nitrous L/M knock down). The real-sim search (qa, `tools/combosearch.mjs`) checks the same.

## 8. Cancels, strings, buffer

- A move may cancel into what its `cancel` list says, only when it hits or is blocked (never on whiff), from the contact frame through its active frames + 2: `chain` (its listed string follow-ups), `special` (any special or Oath version), `super`.
- Strings (`5L > 5LL > 5LLL`, `5M > 5MM > 5MMH`…) are `chain` targets; a string step can't be done on its own. Each move appears once per string, so strings can't loop.
- Specials cancel only into the super.
- Input buffer 8 frames; links buffer 5 frames (a normal pressed up to 5 frames early comes out on your first free frame). Two attack buttons within 2 frames are a pair. Motions get 15 frames (24 for double motions), charge needs 40 frames.
- Close and far versions: `c5L`/`f5L` etc. share a button; the close one comes out when the fighters' centres are within its `closeWithin` (Meridian 75–80 cm, Gravel Saint 85–90 cm).

## 9. Chip and red health

- Only specials, Oath versions and supers deal chip on block. Normals never do.
- Chip and damage taken on armour become **red health**: shown on the bar, it refills at 4 per frame after 2 seconds (120 frames) without being hit or blocking. A clean hit burns all red health away for good.
- Chip can only KO from an Oath version or a super.

## 10. Armour

An armoured frame swallows a hit: both get the hit stop, the move keeps going, the damage turns into red health. A move with "armour 1 hit" breaks on the second. Throws, unblockables and supers go through armour. Projectiles count as hits.

## 11. Throws

- Throw (X) forward, back + Throw (4X) to throw behind. First active frame 5 (Meridian) or 6 (Gravel Saint), reach 60 cm (Meridian) or 70 cm (Gravel Saint) forward from the thrower's centre, 1200 (Meridian) / 1300 (Gravel Saint) damage, never scaled, knockdown.
- **Escape**: press Throw within 7 frames after being grabbed. Both are pushed 80 cm apart and both recover in 20 frames: nobody gains. Two throws at once: both escape.
- A throw can't grab someone in hitstun or blockstun, in the air, knocked down, getting up, or within 4 frames after stun or getting up.
- Command grabs (Gravel Saint's Overburden and Haul road) can't be escaped; they lose to jumps and strikes.

## 12. Knockdowns and getting up

| | on the ground | getting up |
|---|---|---|
| Soft (`down`) | 36 frames | 16 |
| Hard (`hard`) | 54 frames | 18 |

- Getting up is fully invulnerable; your first free frame is not. Throws can't touch you for 4 more frames.
- **Quick rise** (soft only): press an attack button during your first 12 frames on the ground: you stay down 14 frames instead of 36.
- **Back rise** (soft only): hold back as you land: roll back 90 cm over 30 frames, then get up.
- **Delay**: hold down as you land: stay down 14 frames more.
- **Reversal**: a move pressed in the last 8 frames of getting up comes out on your first free frame. Invulnerable specials beat a meaty attack.

## 13. Perfect Guard (tight, gives the turn back, never free)

- Press **Guard (G)**, fresh press, at most **4 frames** before a hit makes contact (6 against projectiles): the press frame and the 3 before contact. Holding G doesn't count; back never does. Works standing or crouching, on strikes, projectiles and unblockables, also while already blocking (from the second hit of a string on, with a fresh press each time). Not on throws.
- **Reward**: no damage, no chip, no blockstun. A shared 12-frame flash. The attacker is pushed 40 cm, can only cancel into the super, and is locked for at least 10 frames after the flash: the turn is yours. You gain 80 meter. A projectile is destroyed.
- **Whiff** (no hit meets the window): you're stuck 18 frames in a guard pose, in the stance you pressed it in (standing guard still blocks high/mid/overhead, crouching guard high/mid/low). You can't move, attack or press Guard. Any hit or throw that lands on you then is a Punish, and you can't escape the throw. No new attempt for 30 frames from the press, so mashing never works.
- So: block with back when unsure; press G only on a read.

## 14. Unbind (combo escape, 2 bars)

(Internal key and event: `breakaway` / `BREAKAWAY`.)

- Press **Guard + Throw** together (within 2 frames) while in hitstun, from the 2nd hit of a combo on. Costs 2 bars. Once per round, and not again for 600 frames.
- Not during blockstun, while being thrown, during a super or the Vow, while knocked down, or in the first 10 frames of a wall splat.
- An 8-frame freeze, then a burst: you are invulnerable for 26 frames and free on frame 26. The attacker is thrown back 180 cm (launch 7 back, 7 up) and stunned 34 frames: you end +8, far away. It never deals damage. The combo ends; the damage already done stands.

## 15. Oath meter

- Four bars of 1000. Every hit carries a `meter` value [on hit, on block] (20/40/60/80 for light/medium/heavy/special by default); the attacker gains it × `meter.hitGainPercent` (**400%**) on hit or × `meter.blockGainPercent` (**300%**) on block, and the fighter who was hit or blocked gains `meter.defenderPercent` (**60%**) of that. So a light hit is worth 80, a heavy 240, a special 320, and a light-medium-heavy-special combo about 800 (480 to the one hit). Counter hit +50%, punish +100% (attacker only). No whiff penalty. Whiffed specials +10. Walking forward +1 every 8 frames. Perfect Guard +80. Throw escape +30. No gain during your own super. Meter carries over between rounds; a match starts at 0.
- **1 bar**: Oath version of a special. Press the special with **two attack buttons** (any pair: LM, MH or LH). Stronger: more hits, armour or invulnerability, wall splats, better on block.
- **2 bars**: Unbind.
- **Tuning target**: a fighter who keeps attacking fills the 4 bars about once a round, so supers show up in most matches. Measured on the CPU ladder (level 6 vs 6, 12 matches, 31 rounds): average peak meter 3770 a round, 4 bars reached in 74% of fighter-rounds, a super in 10 of 12 matches (before the change, 100/100/50%: peak about 2500, no supers). Re-check with `tools/balance.mjs` (`supers` column) after changing these.
- **4 bars**: the super (`236236H`): a 40-frame flash where the opponent can't act, then the hit. Super hits never scale below 40%.

## 16. Trait (T, one per fighter)

**Meridian, Undertow** (trait value `tide`, 0–1000, starts full, refills 5 per frame when not pulling)
- Hold T (needs 200 tide): she pulls the tide toward her. While held, tide drains 10 per frame; a grounded opponent within 520 cm is drawn 1.6 cm per frame toward her (0.8 if they're blocking or in the air); enemy projectiles moving toward her travel 30% faster and bend toward her chest. She can cancel the pull into any special. If the stage area has a tide or current pull (strength 1–3), the drag is 10/20/30% stronger.
- 2T, **Ebb** (150 tide): a wave that pushes the opponent 60 cm away (no damage, can't be blocked, 18 frames of stagger) and makes her next Brine lance within 120 frames fly 50% faster.

**Gravel Saint, Slate layers** (trait value `plates`, 0–3, 0 at round start)
- Every hit he blocks adds a plate (not a Perfect Guard).
- While he has a plate, his heavy normals and specials have 1 hit of armour on their startup frames; an absorbed hit costs a plate.
- Every throw and command grab he lands spends all plates: +15% damage per plate (+45% at 3).
- T, **Bear the face**: brace, frames 4–25 absorb up to 2 hits (not throws), each absorbed hit adds a plate, ends in a shove (600). Cancel into a special after absorbing.
- 2T, **Shed slate** (1 plate): slate bursts off him on both sides, 900, launches.

**Slots 3 to 8.** Short versions below; the exact mechanics, every number and the sim hooks are in [`docs/combat/traits.md`](combat/traits.md).
- **The Curfew, Cordon** (`cable` 0–1000): T spends 500 to fire a cable cordon 180 cm ahead (launches as it rises, then stands 900 frames as a wall only the opponent can't cross; it eats their projectiles; 2 at most). An opponent boxed in (a gap of 300 cm or less between cordons or a wall) builds no meter while she builds 150%. 2T, **Read the move**: a counter stance (frames 3–14) that catches a strike and answers with a launcher; throws and projectiles beat it.
- **Staccato, Tempo** (`groove` 0–4): a beat every 30 frames; landing or being blocked on the beat (±3) adds groove: +3% damage and +5% speed each, +1 block stun at 4; it fades a step after 60 frames off the beat. T, Count in, resets the beat; 2T, Double time (2 groove), halves the beat for 3 s. He springs off walls (up-away near a wall, once per jump).
- **Kiln, Eclipse** (`stance`, `light` 0–1000): radiant (long-reach normals, a floating jump and an air dash; light burns 2 per frame) or void (shorter normals that strike twice, +10% damage dealt and taken, chip, a small pull on hit, a dread aura that slows their walk; light refills 4 per frame). T swaps (rising to light needs 300). At light 0 she falls to void. 2T holds to gather light.
- **Breaker Nine, Field lines** (`charge` 0–1000): T drives a magnetic anchor (2 at most); 2T holds to build charge. While charged, a field line runs along the floor between anchors (or from him to one within 400 cm) and bites a grounded opponent (250 low, 40-frame rehit, costs charge). Rail shots that pass an anchor speed up and hit once more; Field line (236) reaches to an anchor.
- **Understory, Spore beds** (`seeds` 0–3): T sows a bed 60 cm ahead; it arms after 1 s and bursts (400 low, launches) under a grounded opponent. 2T sinks into the moss and rises from the bed nearest them. Charm pollen (236) on hit swaps their left and right for 1 s.
- **Paper Tiger, Decoy** (`props` 0–2): T unfolds a paper decoy that repeats her next move 10 frames late at 30% damage. T during the feint window of 236/214/41236 cancels it (6 frames). 236T throws a dud that looks exactly like Party popper. 2T swaps places with the decoy.

**Slots 17 to 24.** Short versions; the exact mechanics are in [`docs/combat/traits.md`](combat/traits.md) sections 17–24.
- **Ossuary, Marrow** (`frenzy` 0–1000, `marrow`): half the damage he takes is marrow that heals back after 90 frames without being hit; holding T heals it fast. Healing and being hit build frenzy; at full frenzy 2T sends him under for 300 frames: +15% damage, 1 hit of armour on everything, but no guard and no healing.
- **Redline, Redline** (`heat` 0–1000): dashing, specials and T (Rev it, +300) heat her up; hot (500+) she walks 20% faster, dashes 25% further and her specials do +8%; at 1000 she overheats for 120 frames (slow, no dash). 2T (Pit stop) vents it all in a steam burst and turns 30% of it into meter.
- **Tremolo, Resonance** (`flying`, `noteTimer`): T takes off into free flight for up to 300 frames (air normals and an air heat note; `j.T` lands). His special hits leave a note that echoes as a second hit (220) 36 frames later; 2T rings it now at 150%.
- **Tin Prophet, Change ringing** (`module` 0–2): T changes arms (22 frames). Bell: 236 is a palm-blast projectile and his projectiles fly 20% faster. Lamplighter: 236 is a lamp flame and chip is 150%. Mason: 236 is an armoured palm, his heavy normals get a hit of armour, he walks 10% slower. 2T fires the bellows into the air.
- **Svalla, Verglas** (`rime` 0–1000, `patches` 0–2): T spreads an ice patch 170 cm wide (2 at most, 600 frames). On it she walks 50% and dashes 40% faster and builds rime; her opponent walks 30% slower and slides further when knocked down. 2T spends full rime on ice armour: the next 2 hits cause no hit stun and half damage.
- **Mirrorjack, Understudy** (`copies` 0–2): T watches for 20 frames; a special or Oath the opponent starts then is his, twice. 22 becomes Encore: their move on his body at 80% (Oath 120%). 2T is a quick change into their look (300 frames; Encore at 100% while it lasts). His 41236 steals 500 meter.
- **Bramble & Burr, Fetch** (`burrHp` 0–600): Burr hovers at her shoulder. T sends him diving, 6T snatching (pulls them in), 4T calls him back; she is free again before he is, so she can shoot while he attacks. Burr can be hit and goes down for 600 frames at 0 hp; 2T mends him (+250).
- **The Regent, Decree** (`moons` 0–9, `decree`): each round he lays down one rule of the match for both fighters: no guard, the opponent's super locked until he's under half health, heavy gravity, a double-speed timer, no specials, 20% of damage returned, him floating 60 cm up, or no damage on a third repeat. His moon specials spend moons (one back every 4 s; T gathers 3). 2T changes the rule once a round for 2 bars.

## 17. The Vow (once per match)

- Each fighter has a Vow move: **Interact + Throw (IX)**, a slow mid palm (Meridian 15th frame, Gravel Saint 17th). It is only live after the first 10 seconds of a round, and only until a Vow has happened this match.
- If it **hits** (not blocked, not armoured), the clock stops, both freeze, the camera closes in.
- **Stake** (2 seconds): each player secretly stakes 0–3 bars: press L, M or H for 1, 2 or 3 (the last press counts, never more than you have; nothing = 0). The screen shows that a stake was made, never how much.
- **Reveal** (1 second): higher stake wins; a tie goes to the one who landed the Vow. Both lose what they staked.
- **Choose** (1 second): the winner holds L to **mend** (regain health, red health cleared) or H to **strike** (deal damage). No choice: mend if they're behind on health %, else strike.
- Reward = 600 + 400 × (both stakes added), at most 3000. Strike damage is never scaled and can't KO (leaves at least 1).
- Then both are set 260 cm apart, the round goes on, no one has advantage.

## 18. Walls, floors, second areas

- Stage edges are walls. A `wallsplat` hit that carries the fighter into the wall within 20 frames, or any knock hit that slams them in faster than 6 cm per frame, splats them: 34 frames stuck (can be hit, 1 juggle point), then a 16-frame slide to a soft knockdown. 200 extra damage. Once per combo.
- Breakable walls and floors (the stage file says where, how it cracks, `breakOn`): a break deals the stage's damage (800–1000, never over 1000), scaled as the next hit, can KO, leaves a hard knockdown, and both fighters move to the second area (120 frames). Once per match each. Defaults when a stage gives none: 3 cracks; each splat or strength 2+ hit on a splatted fighter cracks a wall; each ground bounce or hard knockdown cracks a floor; a super ending at a breakable wall breaks it at once.
- Every fighter has at least one hard and one bounce knock, so everyone can break every stage.
- Interact (I) uses a stage object within 120 cm (stage file defines them). Objects marked heavy need body mass 1.25+ (Gravel Saint yes, Meridian no).

## 19. Rounds

90-second rounds (5400 frames), best of three. Timeout: higher health % wins. A double KO or equal health gives both a round, unless that would end the match for both; then another round. After 5 rounds the one who dealt more damage in the match wins. 90-frame intro, "Fight" 30 frames, 150 frames between rounds, positions reset 240 cm apart.

### 2 vs 2 Tag (`rules.tag`)
Each side picks two fighters (order matters: the first starts on point). Each keeps its own health; meter is shared by the team (still 4 bars).
- **Red health.** Half of each hit's damage (`redPercent` 50, chip too) is red: lost for now, but the partner waiting off screen gets it back, 4 per frame after 1 s (`recoverPerFrame`, `recoverDelayFrames`). On point, red does not come back, and a new hit burns it first.
- **Tag** (Tag button). In neutral: the partner runs in from your edge at 14 cm per frame, invulnerable until fully on screen, while the outgoing fighter leaves over 24 frames and *can be hit* (the punish). As a cancel from a hit or block it costs 1 bar, and the partner comes in with its entry attack (`tag.entry`, its dash attack) while they are still in hit stun, so it combos. 90 frames between tags.
- **Assist** (Assist button). The partner jumps in (12 frames), does its assist move (`tag.assist`, a free M special) at 80% damage and half meter, and leaves (18 frames). 300 frames between assists (5 s). If the assist is hit, it leaves on the spot and the wait doubles (10 s).
- **KO.** When the point fighter is KO'd, the partner comes in after 1 s, invulnerable for half a second. The round is lost when both are out. 120-second rounds (7200 frames), best of three; timeout goes to the higher team health %. Both fighters come back full between rounds.
- **Duo super**: press Tag during your super once it has hit (defender still in a hit state) and the partner comes in with its first standing super. Free (`tag.duoSuperCost` 0): the first super already spent all 4 bars and meter doesn't grow during your own super. The partner's super is scaled as part of the combo (super minimum 40%).
- **Paid tag cancel** (1 bar, Tag on hit or block): the partner appears in range and starts its entry attack at once. On hit, the defender's stun is topped up to the entry's startup + `tag.cancelStunPad` (2), so it always combos; on block it's a reset.

## 20. The fighters

### Meridian (all-rounder, 182 cm, 10000 health)
Gets in or stays out as needed. Plays: Brine lance (236, a water spear) at range, Undertow pulls them into her 2M/f5M pokes, Surfacing (623) beats jumps, Pressure bell (22) hangs a bubble trap in the air, Breaching leap (41236) is a jumping overhead, Deep plunge (j.214) a dive kick. Sounding line (214) is a long rush punch; the H version splats on the wall.
Key normals: 2M low poke into 236; f5M/f5H long pokes; 6M overhead; 3M slide; 3H/5MMH/2MH launchers; 4H/4L anti-air; 6H wall splat.

### Gravel Saint (grappler, 201 cm, 11000 health)
Slow walk, huge reach, armour. Blocks to build plates, then throws for big damage. Overburden (63214) is an instant unescapable grab (first active frame 5 on L), Haul road (41236) a running grab, Powder line (236) an armoured shoulder (H splats), Upthrust (623) an anti-air (M has 2 hits of armour), Bench blast (22) a low shockwave, Spall toss (214) an arcing rock. f5H and 6H carry armour of their own.

### The Curfew (gadget detective, 176 cm, 10000 health)
No powers: long, slightly slow normals and tools. Stun flare (236) and Caltrops (22, a low trap) control the floor; Smoke canister (41236) rolls along it; Grapple line (63214) hooks them from far away and reels them in for a launch; Coat charge (214) rushes through projectiles (H splats); Collar lift (623) is her reversal. Cordons wall them in; Read the move counters a predictable strike.

### Staccato (stick acrobat, 171 cm, 9800 health)
Rushdown with two sticks: fast, short, many hits, and flips. Stick lunge (236) and Stick flurry (214) end strings; Backflip kick (623) is his reversal and anti-air; Spinning guard (22) a close ring of sticks; Stick throw (j.214) from the air; Handspring (63214) runs in with a strike, a slide (L/M) or an overhead (H). Groove rewards playing on the beat, and wall jumps keep him in the air.

### Kiln (two-stance hero, 165 cm, 10500 health)
Radiant: long beams and pokes, an air dash, a floating jump, Sun orb (236) and Prism burst (214) at range. Void: short double strikes, a dread aura, Void tether (41236) pulls them in, Void pool (63214) a floor trap, Dread guard (22) armour. Corona flare (623) is the reversal in both. Spend the light on offence, drop to void to refill and brawl.

### Breaker Nine (magnetism zoner, 188 cm, 10000 health)
Charge inputs. Rail shot ([4]6) and Lift field ([2]8, anti-air) keep them out; Field line (236) is a long strike (L high, M mid, H low) that reaches an anchor; Polarity burst (22) pops at his anchors; Float back (214) gets away; Repel (623) is his reversal. Anchors plus charge make a live floor they must jump over.

### Understory (trap plant controller, 174 cm, 9800 health)
Low, patient, strong lows. Charm pollen (236) swaps their left and right on hit; Root snare (214) runs along the floor; Thorn rise (623) the reversal; Burrow (22) comes up under them; Vine lash (41236) a long whip that drags them in; Fruiting body (63214) a bursting trap. Spore beds make every step a guess.

### Paper Tiger (chaos trickster, 168 cm, 9800 health)
Quick light hits and gag weapons. Party popper (236), Pratfall slide (214) and Streamer whip (41236) can all be feinted with T; the dud popper looks exactly like the real one; Giggle dust (22) hangs a laughing cloud; Surprise box (623) the reversal; Gift wrap (63214) a hit-grab that ties them up. Her decoy repeats her next move a beat late, so one attack becomes two.

### Ossuary (clawed berserker, 186 cm, 10000 health)
Long arms and bone claws, slower than most, and every hit is big; he trades. Dredge hook (236) is a two-claw lunge (H splats); Silt flurry (214) claws four to seven times and is +2 on hit (L/M); Surface (623) is his reversal; Undertow drag (22) hooks the ankles from 130–170 cm and drags them in; Haul (41236) is an unescapable command grab; Wake (63214) leaps in claws first (overhead). He takes the hit with 4M (armour), heals the marrow back with T, and goes under (2T) when frenzy is full.
Key normals: f5M/f5H long claw pokes; 2M low rake; 6M overhead; 1H hard knockdown; j.2H bounce.

### Redline (speedster, 166 cm, 9800 health)
The fastest walk, dash and jump in the game, and the fastest lights; low damage, low health. Slipstream (236) rushes through with two punches (H splats); Drift (214) slides low into a kick; Apex (623) is a 4-frame rising knee; Nitrous (22) is a flipping overhead heel (L/M knock down, H bounces); Lap (41236) is a 6–10 hit punch-flurry ender; Hot rubber (63214) runs a low burning streak along the floor. Stay hot (heat 500+) for speed and damage, and vent before the redline.
Key normals: c5L/2L fast jabs; 3M long slide; dH dash shoulder; 1H hard knockdown; j.2H bounce.

### Tremolo (flying powerhouse, 177 cm, 10600 health)
A tuning-fork brawler who takes the fight into the air. Heat note (236) is a two-hit beam (j.236 in flight); Frost note (214) is a low wave along the floor; Lift (623) is a reversal; Holding note (22) leaves a humming trap in the air; Load test (41236) carries them up and drops them (command grab, 1500+); Capstone (63214) comes down fork first (overhead). Every special hit echoes 36 frames later; 2T rings it early for combos.
Key normals: f5M/f5H long fork pokes; 4M armour; 6M overhead; 1H hard knockdown; j.2H bounce.

### Tin Prophet (armoured automaton, 222 cm, 11000 health)
The biggest, slowest body: long reach, armour, heavy hits, slow startups. Its 236 depends on the arms: Palm bell (projectile), Lamp flame (three fire hits, chip) or Mason's palm (armoured, H splats). Clapper (214) is a slow overhead (armoured on the Oath); Bellows rise (623) is a reversal; Toll (22) shakes the floor on both sides (low); Belfry (41236) flies them up and drops them; Hour hand (63214) is a 170–230 cm sweep. T changes arms; 2T lifts it into the air.
Key normals: f5H arm sweep; 4M and 6H armour; 6M overhead; 1H hard knockdown; j.2H bounce.

### Svalla (frost controller, 169 cm, 10000 health)
Lays ice and makes the floor hers. Serac (236) bursts an ice spike from the floor at 120/180/240 cm (launches); Verglas slide (214) is a long low slide under projectiles; Calving (623) raises an ice wall as a reversal; Hoarfrost (22) is three close frost hits; Crevasse (41236) drops them into the ice (command grab); Axe fall (63214) is a leaping ice-axe overhead. Ice patches speed her up and slow them; rime armour lets her walk through two hits.
Key normals: f5H axe swing; 3M long ice slide; 6M overhead; 1H hard knockdown; j.2H bounce.

### Mirrorjack (shape-shifter, 183 cm, 9900 health)
Stretch strikes from far away, and your own moves turned on you. Long arm (236) reaches 120–180 cm (H splats); Ripple (214) fans out steel scales; Rising stretch (623) has a very tall anti-air box; Palmed card (22) is a quick palm, and Encore (22 with a copy) throws your special back at you; The mark (41236) is a command grab that steals 500 meter; Stretch drop (63214) is an overhead that lands far out. T to copy, 2T to wear their face.
Key normals: f5M 140 cm stretch jab; f5H 150 cm sweep; 2M long low kick; 6M overhead; 1H hard knockdown; j.2H bounce.

### Bramble & Burr (pair zoner, 140 cm, 9800 health)
Two characters at once: she shoots, he dives. Bell arrow (236) pops them off their feet on hit (a float to juggle from); Sticky arrow (214) is a floor trap that sticks them and trips them (knockdown); Spoke burst (623) fans spokes upward (anti-air; H is a reversal); Dust (22) leaves a cloud that hits several times; Ricochet (41236) bounces off the floor and lands as an overhead; Chain whip (63214) is her get-off-me. Burr: Fetch (T) dives, Snatch (6T) pulls them in, Burr, here (4T) resets him, Mend (2T) heals him. Keep Burr alive.
Key normals: short, weak and fast; 4L/4LL bell anti-air; 3M slide; 1H hard knockdown; j.2H bounce.

### The Regent (final boss, 230 cm, 12000 health)
Slow and huge, with the longest normals and nine iron moons. Moon (236) throws a heavy, slow moon that beats other projectiles; Orbit (214) rings him with moons in front and behind; Eclipse (623) raises a disc of dark (reversal); Edict (22) burns a line of Writ up out of the floor 220–420 cm away; Kneel (41236) is a command grab; Tithe (63214) drops a moon from the sky (overhead). Each round's decree changes how both of you have to fight; plan for it.
Key normals: f5H mantle sweep; 3M long train sweep; 4M armour; 6M overhead; 1H hard knockdown; j.2H bounce.

### Bread-and-butter combos (checked by `tests/combat/combos.test.mjs`)
Damage vs the same fighter, from close range; routes through a wall splat include the worst case stage break.

| Fighter | Route | Damage |
|---|---|---|
| Meridian | c5L > 5LL > 5LLL | 861 |
| Meridian | 2L > 2LL > 2M > 236H | 1219 |
| Meridian | c5M > 5MM > 5MMH > 623H | 2364 |
| Meridian | 3H > 623H | 1900 |
| Meridian | j.H > c5M > c5H > 214H (wall) | 3310 |
| Meridian | c5H > 214H > f5M > f5H > 623M (wall) | 4040 |
| Meridian | c5M > c5H > 214M > 236236H (4 bars) | 4069 |
| Gravel Saint | c5L > 5LL > 5LLL | 1055 |
| Gravel Saint | 2L > 2LL > 2M > 22H | 1379 |
| Gravel Saint | c5M > 5MM > 5MMH > 623H | 2735 |
| Gravel Saint | 3H > 623H | 2150 |
| Gravel Saint | j.H > c5H > 236M | 2800 |
| Gravel Saint | c5H > 236H > dM > c5H > 623L (wall) | 4490 |
| Gravel Saint | c5M > c5H > 236M > 236236H (4 bars) | 5058 |

## 21. Data fields beyond the basic move (contract section 4 lists them)

- `closeWithin` (cm between centres): close variant; the first matching move in file order wins.
- `chainOnly`: a string step, only reachable from its parent's `chain`.
- `hold`: active only while the button is held (Meridian's Undertow).
- `until: "land"` + `landing`: the air move stays active until landing, then `landing` frames of recovery. `landing` on other air moves = their landing recovery.
- `requires: { var, min, spend }`: trait value needed (and spent) to start.
- `hurtExtra: [[from, to, x, y, w, h]]`: the attacking limb can be hit in those frames (whiff punishing). Written automatically for strikes: from the first active frame to halfway through recovery, a little shorter than the hitbox.
- `group`/`version`: a special's L/M/H/oath versions.
- `followOnHit`: later hits only happen if the first one hit (Gravel Saint's super).
- `vow: true`, `tags` (hints for CPU and UI: reversal, antiair, poke, launcher, low, overhead, projectile, commandGrab, armor, wallsplat, bounce, plus, combo, ender…), `note`.
- Projectile extras: `offset` [x, y] spawn point, `vy` + `gravity` (arcing rock), `ground` (runs along the floor), `hitsMax`/`hitEvery` (multi-hit), `count`/`spread` (a fan of rocks), `both` (goes both ways), speed 0 = hangs in place.
- Throw extras: `damageAt` (frame of the throw where damage lands), `swapSides` (back throws), `carry` (run grab carries them), `spends: "plates"`.
- `launch` x sign: in the attacker's frame like every x in move data. Positive = away from the attacker, negative = pulled toward them (grapple lines, tethers, whips). Throw `release` is in the thrower's facing; back throws use negative.
- `requires.max`: a stance pair shares one input (Kiln's radiant `f5L` and void `f5L.q`); the first move whose requires passes wins.
- `feint: [from, to]`: pressing T in those startup frames cancels the move (Paper Tiger).
- `projectile.fake` + `looksLike`: a projectile that looks and sounds like another move's but never hits.
- `counter: {window, strikesOnly, delay, recovery, catchStop, hit}`: a counter stance; `hit` names a record in `trait.hits` (The Curfew's 2T).
- `trait.hits {name: hit}`: named hit records for trait entities (cordon counter, field line, spore burst); the loader compiles them into hidden moves.
- `fx` (on a move or its projectile) and the fighter's `fx`: effect names render draws (`src/render/kitfx.js`).
- Fighter `tag: {entry, assist}`: the move ids used in 2 vs 2 Tag (section 19).
- Fighter `animNotes {clip: motion}`: one-line motion for clips not in the shared table below.
- A ground move whose motion lifts the fighter and that is still airborne on its last frame adds the fall and its landing to its frame advantage (the tool models the sim's jump gravity).

## 22. Animation clips (`anim`)

Render draws one pose sequence per clip id. Clip length = the move's total frames: wind-up through startup, full extension on the first active frame, hold through active, return in recovery. Fighters share these ids; body size and mass make them look different. Clips only one fighter uses are described in that fighter's `animNotes`; the generated clip index at the end of section 23 shows every clip with its motion.

| anim | motion |
|---|---|
| `jab` | lead hand straight, head height |
| `jabLong` | lead straight, leaning in, full reach |
| `cross` | rear straight, head height |
| `hook` | lead hook to chest or head |
| `hookHeavy` | big rear hook, steps in, knocks down |
| `doubleHook` | two quick hooks, lead then rear |
| `backhand` | spinning backfist, knocks down |
| `hammerFist` | fist clubbing down at chest height |
| `overheadChop` | hop forward, arm chops down onto a crouching head |
| `overheadSmash` | both fists raised and smashed down |
| `elbow` | short rear elbow, chest height |
| `knee` | rising knee to the body |
| `risingKnee` | from a crouch, knee up into the chest |
| `straightLong` | long medium straight in a low stance |
| `swingWide` | huge horizontal swing, very long reach |
| `stepJab` | step forward, then jab |
| `palmHigh` | palm swatting upward above the head (anti-jump) |
| `palmPush` | two-hand shove |
| `pullBack` | hooks their arm and drags back |
| `risingPalm` | palm and forearm rising high (anti-air) |
| `risingElbow` | elbow rising above the head (anti-air) |
| `uppercut` | rear uppercut from low, launches |
| `shoulderCharge` | lowered shoulder driving forward |
| `rushPunch` | long lunge forward, straight punch at the end, water chain trailing |
| `risingUppercut` | Meridian 623: leaps up with an uppercut inside a water column |
| `risingShoulder` | Gravel Saint 623: rises with shoulder and forearm, short hop |
| `lowJab` | crouching jab at the shins |
| `lowKick` | crouching kick along the floor |
| `sweep` | crouching spin sweep |
| `sweepSpin` | long slow full-body sweep |
| `slide` | feet-first slide along the floor |
| `airKnee` | knee forward and down |
| `airElbow` | elbow forward |
| `airPunch` | straight punch forward and down |
| `airHammer` | two-hand hammer downward |
| `airKneeDown` | knee straight down while dropping |
| `airStomp` | heel stomp straight down |
| `airBackKick` | kick behind (cross-ups) |
| `airSpin` | spinning two-hit arm swing |
| `axeKick` | Meridian j.2H: heel raised high, drops straight down |
| `bodySplash` | Gravel Saint j.2H: whole body flattens and drops |
| `diveKick` | angled kick down and forward, travelling |
| `leapAxe` | ground special: arcing leap forward, lands in an axe kick |
| `castForward` | both hands thrust forward, projectile leaves at chest height |
| `castUp` | hand raised, sets a hanging bubble ahead |
| `throwRock` | tears up a rock, lobs it overhand |
| `stomp` | big foot stomp, shockwave along the floor |
| `grabSlam` | lifts the opponent overhead, slams them down |
| `runGrab` | runs forward arms out, grabs and carries |
| `throwForward` | grab, turn, toss forward |
| `throwBack` | grab, swing round, toss behind (swaps sides) |
| `traitPull` | Meridian holds a hand out and draws the water in (loops while held) |
| `traitPush` | Meridian sweeps both arms outward, a wave pushes away |
| `traitBrace` | Gravel Saint braces, arms crossed, plates rise; ends in a shove |
| `traitBurst` | Gravel Saint crouches, slate bursts off his body both ways |
| `vowPalm` | slow, deliberate open palm to the chest |
| `superWave` | Meridian super: dashes forward inside a wall of water, ends in an upward crash |
| `superGrab` | Gravel Saint super: palm to the chest, hauls them up and brings them down |

## 23. Move lists (generated)

<!-- framedata:begin (generated by node tools/framedata.mjs --doc; do not edit by hand) -->

### Bramble & Burr (`bramble_and_burr`), health 9800, 78 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Bow jab | normal | 4 | 2 | 9 | 14 | +3 | 0 | 260 | high | close (<= 64 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Bow poke | normal | 5 | 3 | 10 | 17 | +1 | -2 | 260 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Bow jab again | normal | 5 | 2 | 11 | 17 | +2 | -2 | 260 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Sprocket swipe | normal | 7 | 3 | 18 | 27 | KD+51 | -6 | 390 | mid | string only; special-cancel; down |
| c5M | 5M | Elbow out | normal | 6 | 3 | 13 | 21 | +3 | -1 | 470 | mid | close (<= 64 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Bow butt | normal | 8 | 3 | 15 | 25 | +1 | -4 | 520 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Spoke rake | normal | 8 | 3 | 16 | 26 | +2 | -4 | 430 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Freewheel | normal | 11 | 3 | 22 | 35 | LA+65 | -8 | 690 | mid | string only; special-cancel; launch |
| c5H | 5H | Boot stomp | normal | 8 | 3 | 20 | 30 | +1 | -5 | 730 | mid | close (<= 68 cm); chains to 5HH; special-cancel |
| f5H | 5H | Wheel swing | normal | 12 | 4 | 20 | 35 | +1 | -6 | 820 | mid | special-cancel |
| 5HH | 5H | Chainring swing | normal | 10 | 3 | 24 | 36 | KD+48 | -10 | 650 | mid | string only; special-cancel; down |
| 2L | 2L | Low boot | normal | 4 | 2 | 9 | 14 | +2 | -1 | 220 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low boot again | normal | 5 | 2 | 10 | 16 | +2 | -2 | 220 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Pedal kick | normal | 7 | 3 | 15 | 24 | 0 | -4 | 430 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Second pedal | normal | 9 | 3 | 16 | 27 | +1 | -4 | 390 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Kickstand | normal | 12 | 3 | 24 | 38 | LA+66 | -11 | 650 | mid | string only; special-cancel; launch |
| 2H | 2H | Skid sweep | normal | 10 | 3 | 24 | 36 | KD+38 | -12 | 730 | low | special-cancel; down |
| dL | 5L | Dart in | command | 7 | 3 | 12 | 21 | +2 | -2 | 340 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Ram knee | command | 9 | 3 | 15 | 26 | +2 | -3 | 520 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Head down charge | command | 11 | 4 | 20 | 34 | WS+41 | -7 | 770 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air jab | air | 5 | 8 | 8 | 20 | +10 | +6 | 300 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air jab twice | air | 5 | 5 | 10 | 19 | +10 | +6 | 260 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air boot | air | 7 | 5 | 12 | 23 | +13 | +9 | 470 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air turn | air | 7 | 4 | 12 | 22 | KD+58 | +7 | 390 | overhead | string only; down |
| j.H | j.H | Bow slam | air | 9 | 6 | 14 | 28 | +16 | +11 | 730 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Bow slam again | air | 9 | 4 | 14 | 26 | GB+70 | +6 | 520 | overhead | string only; bounce |
| j.2M | j.2M | Puddle stomp | air | 7 | 10 | 10 | 26 | +10 | +6 | 430 | overhead | chains to j.H |
| j.4H | j.4H | Behind kick | air | 10 | 5 | 14 | 28 | +15 | +10 | 690 | overhead |  |
| j.6M | j.6M | Wheelspin | air | 8 | 8 | 12 | 27 | +12 | +8 | 250+310 | overhead | special-cancel |
| 6L | 6L | Nock jab | command | 10 | 2 | 12 | 23 | +2 | -1 | 330 | high | chains to 6LL |
| 6LL | 6L | Nock and draw | command | 8 | 2 | 15 | 24 | +1 | -4 | 310 | mid | string only; special-cancel |
| 4L | 4L | Bell tap | command | 6 | 4 | 13 | 22 | -1 | -5 | 280 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Bell ring | command | 7 | 3 | 15 | 24 | +1 | -6 | 260 | high | string only; special-cancel |
| 3L | 3L | Tyre kick | command | 7 | 2 | 12 | 20 | 0 | -3 | 240 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Tyre and knee | command | 8 | 3 | 14 | 24 | 0 | -5 | 280 | mid | string only; special-cancel |
| 6M | 6M | Brake lever | command | 21 | 3 | 14 | 37 | +2 | -2 | 560 | overhead | chains to 6MM |
| 6MM | 6M | Hand brake | command | 11 | 3 | 18 | 31 | KD+51 | -6 | 470 | mid | string only; special-cancel; down |
| 4M | 4M | Mudguard | command | 11 | 3 | 18 | 31 | 0 | -6 | 520 | mid | armour 1 hit 3-10; chains to 6H; special-cancel |
| 3M | 3M | Puddle slide | command | 10 | 3 | 17 | 29 | +1 | -5 | 430 | low | special-cancel |
| 6H | 6H | Pannier swing | command | 17 | 3 | 20 | 39 | WS+42 | -6 | 860 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Pannier again | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 600 | mid | string only; down |
| 4H | 4H | Handlebar up | command | 10 | 5 | 21 | 35 | -3 | -9 | 730 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Wheelie bow | command | 11 | 3 | 24 | 37 | LA+59 | -12 | 560 | high | string only; special-cancel; launch |
| 3H | 3H | Bunny hop | command | 11 | 3 | 25 | 38 | LA+65 | -12 | 690 | mid | special-cancel; launch |
| 1H | 1H | Chain sweep | command | 16 | 4 | 27 | 46 | HKD+54 | -16 | 770 | low | hard |
| j.2H | j.2H | Mudflap | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 690 | overhead | bounce |
| 236L | 236L | Bell arrow | special | 14 | 2 | 22 | 37 | LA+51 | -7 | 550 | mid | projectile; launch |
| 236M | 236M | Bell arrow | special | 15 | 2 | 22 | 38 | LA+51 | -7 | 550 | mid | projectile; launch |
| 236H | 236H | Bell arrow | special | 16 | 2 | 22 | 39 | LA+51 | -7 | 550 | mid | projectile; launch |
| 236LM | 236LM | Bell arrow, oath | oath | 12 | 2 | 20 | 33 | +5 | -7 | 300 | mid | 1 bar; projectile |
| 214L | 214L | Sticky arrow | special | 16 | 2 | 20 | 37 | KD+43 | -11 | 300 | low | projectile; down |
| 214M | 214M | Sticky arrow | special | 16 | 2 | 20 | 37 | KD+43 | -11 | 300 | low | projectile; down |
| 214H | 214H | Sticky arrow | special | 16 | 2 | 20 | 37 | KD+43 | -11 | 300 | low | projectile; down |
| 214LM | 214LM | Sticky arrow, oath | oath | 13 | 2 | 20 | 34 | KD+43 | -11 | 300 | low | 1 bar; projectile; down |
| 623L | 623L | Spoke burst | special | 8 | 2 | 26 | 35 | LA+55 | -13 | 330 | mid | projectile; launch |
| 623M | 623M | Spoke burst | special | 9 | 2 | 26 | 36 | LA+55 | -13 | 330 | mid | projectile; launch |
| 623H | 623H | Spoke burst | special | 10 | 2 | 26 | 37 | LA+55 | -13 | 330 | mid | strike invuln 1-6; projectile; launch |
| 623MH | 623MH | Spoke burst, oath | oath | 7 | 2 | 26 | 34 | LA+55 | -13 | 260 | mid | 1 bar; strike invuln 1-8; projectile; launch |
| 22L | 22L | Dust | special | 17 | 2 | 22 | 40 | -7 | -13 | 150 x3 | mid | projectile |
| 22M | 22M | Dust | special | 17 | 2 | 22 | 40 | -7 | -13 | 150 x3 | mid | projectile |
| 22H | 22H | Dust | special | 17 | 2 | 22 | 40 | -7 | -13 | 150 x3 | mid | projectile |
| 22LM | 22LM | Dust, oath | oath | 13 | 2 | 20 | 34 | -5 | -11 | 150 x5 | mid | 1 bar; projectile |
| 41236L | 41236L | Ricochet | special | 16 | 2 | 22 | 39 | -1 | -8 | 550 | overhead | projectile |
| 41236M | 41236M | Ricochet | special | 16 | 2 | 22 | 39 | -1 | -8 | 550 | overhead | projectile |
| 41236H | 41236H | Ricochet | special | 16 | 2 | 22 | 39 | -1 | -8 | 550 | overhead | projectile |
| 41236LM | 41236LM | Ricochet, oath | oath | 13 | 2 | 20 | 34 | GB+57 | -5 | 400 | overhead | 1 bar; projectile; bounce |
| 63214L | 63214L | Chain whip | special | 9 | 5 | 24 | 37 | KD+43 | -13 | 700 | mid | down |
| 63214M | 63214M | Chain whip | special | 10 | 5 | 26 | 40 | KD+41 | -15 | 750 | mid | down |
| 63214H | 63214H | Chain whip | special | 11 | 5 | 28 | 43 | KD+39 | -17 | 800 | mid | strike invuln 1-10; down |
| 63214LM | 63214LM | Chain whip, oath | oath | 7 | 10 | 27 | 43 | KD+44 | -12 | 450+550 | mid | 1 bar; strike invuln 1-8; down |
| 236236H | 236236H | Ninth line | super | 9 | 38 | 34 | 80 | HKD+72 | -16 | 250+250+250+250+250+250+250+250+1500 | mid | 4 bars; all invuln 1-10; hard |
| T | T | Fetch | trait | 6 | 1 | 10 | 16 | LA+64 | +6 | 450 | mid | needs burr >= 1; projectile; special-cancel; launch |
| 6T | 6T | Snatch | trait | 7 | 1 | 12 | 19 | LA+62 | +2 | 350 | mid | needs burr >= 1; projectile; special-cancel; launch |
| 4T | 4T | Burr, here | trait | 4 | 1 | 8 | 12 | - | - | - | - | needs burr >= 1; special-cancel |
| 2T | 2T | Mend | trait | 11 | 20 | 6 | 36 | - | - | - | - |  |
| IX | IX | Spoke vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Over | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1100 | throw | escape 7; down |
| 4X | 4X | Over the bars | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1100 | throw | escape 7; down |

### Breaker Nine (`breaker_nine`), health 10000, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Iron jab | normal | 5 | 2 | 8 | 14 | +4 | +1 | 290 | high | close (<= 84 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Rod poke | normal | 6 | 3 | 9 | 17 | +2 | -1 | 290 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second poke | normal | 6 | 2 | 10 | 17 | +3 | -1 | 290 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Repel palm | normal | 8 | 3 | 19 | 29 | KD+50 | -7 | 430 | mid | string only; special-cancel; down |
| c5M | 5M | Plated elbow | normal | 7 | 3 | 14 | 23 | +3 | -2 | 520 | mid | close (<= 84 cm); chains to 5MM, c5H, f5H, 2H, 3H, 4M; special-cancel |
| f5M | 5M | Rod reach | normal | 10 | 3 | 17 | 29 | 0 | -6 | 570 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Rod again | normal | 9 | 3 | 17 | 28 | +2 | -5 | 480 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Uplift | normal | 12 | 3 | 23 | 37 | LA+64 | -9 | 760 | mid | string only; special-cancel; launch |
| c5H | 5H | Girder hammer | normal | 9 | 3 | 21 | 32 | +1 | -6 | 810 | mid | close (<= 90 cm); chains to 5HH; special-cancel |
| f5H | 5H | Girder swing | normal | 14 | 4 | 22 | 39 | 0 | -8 | 900 | mid | special-cancel |
| 5HH | 5H | Scrap swing | normal | 11 | 3 | 25 | 38 | KD+47 | -11 | 710 | mid | string only; special-cancel; down |
| 2L | 2L | Rivet tap | normal | 5 | 2 | 8 | 14 | +3 | 0 | 240 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Rivet again | normal | 6 | 2 | 9 | 16 | +3 | -1 | 240 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Low rod | normal | 9 | 3 | 17 | 28 | -1 | -6 | 480 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Flux knee | normal | 10 | 3 | 17 | 29 | +1 | -5 | 430 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Upward pull | normal | 13 | 3 | 25 | 40 | LA+65 | -12 | 710 | mid | string only; special-cancel; launch |
| 2H | 2H | Filings sweep | normal | 11 | 3 | 25 | 38 | KD+37 | -13 | 810 | low | special-cancel; down |
| dL | 5L | Glide step | command | 8 | 3 | 13 | 23 | +2 | -3 | 380 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Glide knee | command | 10 | 3 | 16 | 28 | +2 | -4 | 570 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Plate shoulder | command | 12 | 4 | 21 | 36 | WS+40 | -8 | 860 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Static knee | air | 6 | 8 | 9 | 22 | +11 | +6 | 330 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Static twice | air | 6 | 5 | 11 | 21 | +11 | +6 | 290 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Hover elbow | air | 8 | 5 | 13 | 25 | +14 | +9 | 520 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Hover turn | air | 8 | 4 | 13 | 24 | KD+58 | +7 | 430 | overhead | string only; down |
| j.H | j.H | Iron drop | air | 10 | 6 | 15 | 30 | +17 | +11 | 810 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Iron drop twice | air | 10 | 4 | 15 | 28 | GB+70 | +6 | 570 | overhead | string only; bounce |
| j.2M | j.2M | Lodestone knee | air | 8 | 10 | 11 | 28 | +11 | +6 | 480 | overhead | chains to j.H |
| j.4H | j.4H | Back plate | air | 11 | 5 | 15 | 30 | +16 | +10 | 760 | overhead |  |
| j.6M | j.6M | Orbiting scrap | air | 9 | 8 | 13 | 29 | +13 | +8 | 280+340 | overhead | special-cancel |
| 6L | 6L | Bolt flick | command | 9 | 2 | 12 | 22 | +2 | -1 | 360 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Bolt flick twice | command | 9 | 2 | 14 | 24 | +2 | -3 | 340 | mid | string only; special-cancel |
| 4L | 4L | Rod up | command | 7 | 4 | 12 | 22 | 0 | -4 | 320 | high | special-cancel |
| 3L | 3L | Low rivet | command | 7 | 2 | 11 | 19 | +1 | -2 | 270 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Rivet and rise | command | 9 | 3 | 13 | 24 | +1 | -4 | 320 | mid | string only; special-cancel |
| 6M | 6M | Falling girder | command | 22 | 3 | 14 | 38 | +2 | -2 | 680 | overhead | special-cancel |
| 4M | 4M | North and south | command | 8 | 9 | 15 | 31 | 0 | -4 | 300+350 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Snap together | command | 10 | 3 | 18 | 30 | KD+51 | -8 | 450 | mid | string only; special-cancel; down |
| 3M | 3M | Long rod low | command | 11 | 3 | 18 | 31 | 0 | -6 | 520 | low | special-cancel |
| 6H | 6H | Plate ram | command | 18 | 3 | 21 | 41 | WS+41 | -7 | 1000 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Plate fold | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 700 | mid | string only; down |
| 4H | 4H | Hoist | command | 11 | 5 | 21 | 36 | -3 | -9 | 850 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Hoist higher | command | 12 | 3 | 24 | 38 | LA+59 | -12 | 650 | high | string only; special-cancel; launch |
| 3H | 3H | Levitate up | command | 12 | 3 | 25 | 39 | LA+65 | -12 | 780 | mid | special-cancel; launch |
| 1H | 1H | Scrap drag | command | 17 | 4 | 27 | 47 | HKD+54 | -16 | 880 | low | hard |
| j.2H | j.2H | Magnet drop | air | 13 | 20 | 4 | 36 | GB+64 | 0 | 800 | overhead | bounce |
| j.8H | j.8H | Overhead girder | air | 10 | 5 | 15 | 29 | +13 | +8 | 700 | mid |  |
| [4]6L | [4]6L | Rail shot | special | 12 | 2 | 22 | 35 | +1 | -5 | 650 | mid | projectile |
| [4]6M | [4]6M | Rail shot | special | 12 | 2 | 22 | 35 | +1 | -5 | 650 | mid | projectile |
| [4]6H | [4]6H | Rail shot | special | 12 | 2 | 22 | 35 | +1 | -5 | 650 | mid | projectile |
| [4]6LM | [4]6LM | Rail shot, oath | oath | 10 | 2 | 20 | 31 | LA+61 | -3 | 500 x2 | mid | 1 bar; projectile; launch |
| [2]8L | [2]8L | Lift field | special | 6 | 8 | 26 | 39 | LA+52 | -15 | 850 | mid | strike invuln 1-3; launch |
| [2]8M | [2]8M | Lift field | special | 7 | 8 | 29 | 43 | LA+53 | -18 | 950 | mid | strike invuln 1-5; launch |
| [2]8H | [2]8H | Lift field | special | 8 | 8 | 32 | 47 | LA+53 | -21 | 1050 | mid | all invuln 1-6; launch |
| [2]8LM | [2]8LM | Lift field, oath | oath | 6 | 14 | 32 | 51 | LA+59 | -19 | 600+700 | mid | 1 bar; all invuln 1-10; launch |
| 236L | 236L | Field line | special | 14 | 3 | 24 | 40 | -4 | -12 | 600 | high |  |
| 236M | 236M | Field line | special | 15 | 3 | 24 | 41 | -4 | -12 | 600 | mid |  |
| 236H | 236H | Field line | special | 16 | 3 | 24 | 42 | -4 | -12 | 600 | low |  |
| 236LM | 236LM | Field line, oath | oath | 13 | 6 | 22 | 40 | KD+43 | -6 | 450+500 | high/low | 1 bar; down |
| 22L | 22L | Polarity burst | special | 11 | 2 | 20 | 32 | +1 | -5 | 550 | mid | projectile |
| 22M | 22M | Polarity burst | special | 15 | 2 | 20 | 36 | LA+61 | -5 | 550 | mid | projectile; launch |
| 22H | 22H | Polarity burst | special | 19 | 2 | 20 | 40 | LA+61 | -5 | 550 | mid | projectile; launch |
| 22LM | 22LM | Polarity burst, oath | oath | 11 | 2 | 20 | 32 | LA+64 | -3 | 450 x2 | mid | 1 bar; projectile; launch |
| 214L | 214L | Float back | special | 15 | 3 | 12 | 29 | 0 | -4 | 300 | low | projectile invuln 2-8 |
| 214M | 214M | Float back | special | 17 | 3 | 14 | 33 | 0 | -4 | 400 | mid | projectile invuln 2-8 |
| 214H | 214H | Float back | special | 21 | 3 | 16 | 39 | 0 | -4 | 600 | overhead | projectile invuln 2-8 |
| 214LM | 214LM | Float back, oath | oath | 17 | 4 | 14 | 34 | GB+61 | -1 | 750 | overhead | 1 bar; strike invuln 1-12; bounce |
| 623L | 623L | Repel | special | 6 | 5 | 30 | 40 | LA+44 | -16 | 700 | mid | strike invuln 1-5; launch |
| 623M | 623M | Repel | special | 7 | 5 | 33 | 44 | LA+45 | -19 | 800 | mid | all invuln 1-6; launch |
| 623H | 623H | Repel | special | 8 | 5 | 36 | 48 | LA+45 | -22 | 900 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Repel, oath | oath | 5 | 12 | 32 | 48 | LA+53 | -18 | 550+700 | mid | 1 bar; all invuln 1-12; launch |
| 236236H | 236236H | Scrapstorm | super | 10 | 31 | 36 | 76 | HKD+72 | -16 | 450+450+450+450+450+1100 | mid | 4 bars; all invuln 1-12; hard |
| T | T | Drop an anchor | trait | 15 | 1 | 14 | 29 | - | - | - | - |  |
| 2T | 2T | Build the field | trait | 7 | 60 | 10 | 76 | - | - | - | - | special-cancel |
| IX | IX | Lodestone vow | vow | 16 | 3 | 22 | 40 | +6 | -10 | 200 | mid |  |
| X | X | Pinned | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1150 | throw | escape 7; down |
| 4X | 4X | Reverse polarity | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1150 | throw | escape 7; down |

### Caber (`caber`), health 12000, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Barn jab | normal | 5 | 2 | 8 | 14 | +4 | +1 | 290 | high | close (<= 92 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Barn door jab | normal | 6 | 3 | 9 | 17 | +2 | -1 | 290 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Knuckle rap | normal | 6 | 2 | 10 | 17 | +3 | -1 | 290 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Big swing | normal | 10 | 3 | 20 | 32 | KD+49 | -6 | 440 | mid | string only; special-cancel; down |
| c5M | 5M | Knee to the belly | normal | 9 | 3 | 15 | 26 | +3 | -1 | 540 | mid | close (<= 92 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Long arm | normal | 11 | 3 | 17 | 30 | +1 | -4 | 590 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Brace hook | normal | 11 | 3 | 18 | 31 | +2 | -4 | 490 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Up the glen | normal | 14 | 3 | 24 | 40 | LA+63 | -8 | 780 | mid | string only; special-cancel; launch |
| c5H | 5H | Hammer fist down | normal | 11 | 3 | 22 | 35 | +1 | -5 | 830 | mid | close (<= 98 cm); chains to 5HH; special-cancel |
| f5H | 5H | Timber | normal | 17 | 4 | 24 | 44 | -1 | -8 | 930 | mid | special-cancel |
| 5HH | 5H | Second timber | normal | 13 | 3 | 26 | 41 | KD+46 | -10 | 740 | mid | string only; special-cancel; down |
| 2L | 2L | Shin tap | normal | 5 | 2 | 8 | 14 | +3 | 0 | 250 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Shin tap again | normal | 6 | 2 | 9 | 16 | +3 | -1 | 250 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Low boot | normal | 10 | 3 | 17 | 29 | 0 | -4 | 490 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Rising boot | normal | 12 | 3 | 18 | 32 | +1 | -4 | 440 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Off the floor | normal | 15 | 3 | 26 | 43 | LA+64 | -11 | 740 | mid | string only; special-cancel; launch |
| 2H | 2H | Kilt sweep | normal | 13 | 3 | 26 | 41 | KD+36 | -12 | 830 | low | special-cancel; down |
| dL | 5L | Lumbering jab | command | 10 | 3 | 14 | 26 | +2 | -2 | 390 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Lumbering knee | command | 12 | 3 | 17 | 31 | +2 | -3 | 590 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Barn door shoulder | command | 14 | 4 | 22 | 39 | WS+39 | -7 | 880 | mid | from a dash; armour 1 hit 3-11; special-cancel; wallsplat |
| j.L | j.L | Big air knee | air | 8 | 8 | 10 | 25 | +12 | +8 | 340 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Big air knee twice | air | 8 | 5 | 12 | 24 | +12 | +8 | 290 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Falling elbow | air | 10 | 5 | 14 | 28 | +15 | +11 | 540 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Falling forearm | air | 10 | 4 | 14 | 27 | KD+58 | +9 | 440 | overhead | string only; down |
| j.H | j.H | Cairn drop | air | 12 | 6 | 16 | 33 | +18 | +13 | 830 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Cairn drop twice | air | 12 | 4 | 16 | 31 | GB+70 | +8 | 590 | overhead | string only; bounce |
| j.2M | j.2M | Knee like a boulder | air | 10 | 10 | 12 | 31 | +12 | +8 | 490 | overhead | chains to j.H |
| j.4H | j.4H | Back of the hand | air | 13 | 5 | 16 | 33 | +17 | +12 | 780 | overhead |  |
| j.6M | j.6M | Turning clout | air | 11 | 8 | 14 | 32 | +14 | +10 | 290+350 | overhead | special-cancel |
| 6L | 6L | Brace knock | command | 8 | 3 | 13 | 23 | +1 | -3 | 360 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Brace knock twice | command | 11 | 3 | 15 | 28 | +2 | -4 | 400 | mid | string only; special-cancel |
| 4L | 4L | Hand up | command | 6 | 5 | 14 | 24 | -3 | -6 | 340 | high | special-cancel |
| 3L | 3L | Toe poke | command | 7 | 3 | 13 | 22 | -2 | -5 | 300 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Toe poke and lift | command | 11 | 3 | 15 | 28 | -1 | -5 | 360 | mid | string only; special-cancel |
| 6M | 6M | Overhand clout | command | 22 | 4 | 16 | 41 | 0 | -4 | 780 | overhead | special-cancel |
| 4M | 4M | Left and right | command | 9 | 10 | 16 | 34 | 0 | -4 | 360+420 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | And the other one | command | 12 | 3 | 20 | 34 | KD+49 | -9 | 540 | mid | string only; special-cancel; down |
| 3M | 3M | Sliding boot | command | 12 | 3 | 19 | 33 | KD+46 | -6 | 600 | low | special-cancel; down |
| 6H | 6H | Tug | command | 15 | 4 | 22 | 40 | +1 | -9 | 820 | mid | special-cancel |
| 4H | 4H | Sheaf toss | command | 11 | 5 | 23 | 38 | -5 | -10 | 900 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Sheaf over the bar | command | 13 | 3 | 25 | 40 | LA+58 | -12 | 680 | high | string only; special-cancel; launch |
| 3H | 3H | Toss up | command | 14 | 3 | 26 | 42 | LA+64 | -12 | 880 | mid | special-cancel; launch |
| 1H | 1H | Timber sweep | command | 17 | 4 | 28 | 48 | HKD+53 | -16 | 960 | low | hard |
| j.2H | j.2H | Rockfall | air | 13 | 20 | 4 | 36 | GB+62 | -1 | 900 | overhead | bounce |
| j.8H | j.8H | Overhead clout in the air | air | 11 | 5 | 16 | 31 | +11 | +7 | 780 | mid |  |
| 236L | 236L | Caber toss | special | 18 | 2 | 26 | 45 | KD+44 | -9 | 800 | mid | projectile; down |
| 236M | 236M | Caber toss | special | 18 | 2 | 26 | 45 | KD+44 | -9 | 800 | mid | projectile; down |
| 236H | 236H | Caber toss | special | 18 | 2 | 26 | 45 | KD+44 | -9 | 800 | mid | projectile; down |
| 236LM | 236LM | Caber toss, oath | oath | 16 | 2 | 26 | 43 | GB+51 | -9 | 600 x2 | mid | 1 bar; armour 1 hit 3-15; projectile; bounce |
| 623L | 623L | Up she goes | special | 7 | 6 | 30 | 42 | LA+50 | -17 | 850 | mid | strike invuln 1-4; armour 1 hit 1-12; launch |
| 623M | 623M | Up she goes | special | 8 | 6 | 34 | 47 | LA+50 | -21 | 950 | mid | armour 1 hit 1-13; launch |
| 623H | 623H | Up she goes | special | 9 | 6 | 38 | 52 | LA+49 | -25 | 1050 | mid | armour 2 hits 1-14; launch |
| 623MH | 623MH | Up she goes, oath | oath | 6 | 12 | 34 | 51 | LA+57 | -27 | 600+900 | mid | 1 bar; all invuln 1-10; launch |
| 63214L | 63214L | Heave | special | 6 | 3 | 36 | 44 | KD+105 | - | 1800 | throw | no escape; hard |
| 63214M | 63214M | Heave | special | 8 | 3 | 38 | 48 | KD+105 | - | 1950 | throw | no escape; hard |
| 63214H | 63214H | Heave | special | 10 | 3 | 40 | 52 | KD+105 | - | 2100 | throw | no escape; hard |
| 63214LM | 63214LM | Heave, oath | oath | 6 | 3 | 38 | 46 | KD+109 | - | 2300 | throw | 1 bar; strike invuln 1-5; no escape; hard |
| 214L | 214L | Stone put | special | 14 | 2 | 22 | 37 | -1 | -5 | 650 | mid | projectile |
| 214M | 214M | Stone put | special | 15 | 2 | 24 | 40 | -3 | -7 | 700 | mid | projectile |
| 214H | 214H | Stone put | special | 17 | 2 | 26 | 44 | KD+40 | -9 | 800 | mid | projectile; down |
| 214LM | 214LM | Stone put, oath | oath | 13 | 2 | 24 | 38 | WS+42 | -7 | 800 | mid | 1 bar; projectile; wallsplat |
| 22L | 22L | Cairn stomp | special | 16 | 3 | 22 | 40 | 0 | -8 | 600 | low |  |
| 22M | 22M | Cairn stomp | special | 18 | 3 | 24 | 44 | -2 | -10 | 650 | low |  |
| 22H | 22H | Cairn stomp | special | 20 | 3 | 26 | 48 | LA+54 | -12 | 700 | low | launch |
| 22LM | 22LM | Cairn stomp, oath | oath | 15 | 8 | 22 | 44 | LA+61 | -8 | 450+600 | low | 1 bar; armour 1 hit 1-14; launch |
| 41236L | 41236L | Glen charge | special | 15 | 4 | 22 | 40 | KD+42 | -9 | 850 | mid | armour 1 hit 3-14; down |
| 41236M | 41236M | Glen charge | special | 18 | 4 | 24 | 45 | KD+40 | -11 | 950 | mid | armour 1 hit 3-17; down |
| 41236H | 41236H | Glen charge | special | 21 | 4 | 26 | 50 | KD+38 | -13 | 1000 | mid | armour 1 hit 3-20; down |
| 41236LM | 41236LM | Glen charge, oath | oath | 13 | 6 | 22 | 40 | WS+40 | -5 | 1200 | mid | 1 bar; projectile invuln 1-18; armour 3 hits 1-18; wallsplat |
| 236236H | 236236H | That's enough | super | 10 | 40 | 30 | 79 | HKD+72 | -43 | 600+260+340+420+500+1700 | mid/unblockable | 4 bars; all invuln 1-9; armour 9 hits 10-49; hard |
| 214214H | 214214H | Nineteen times | super | 7 | 3 | 44 | 53 | KD+116 | - | 3000 | throw | 4 bars; all invuln 1-8; no escape; hard |
| T | T | Grit teeth | trait | 5 | 60 | 14 | 78 | - | - | - | - | armour 3 hits 1-64 |
| 2T | 2T | Boil over | trait | 11 | 4 | 24 | 38 | KD+47 | -9 | 600 | mid | needs rage >= 250, spends 250; all invuln 1-14; down |
| IX | IX | Glen vow | vow | 19 | 3 | 22 | 43 | +6 | -10 | 200 | mid |  |
| X | X | Last orders | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1400 | throw | escape 7; down |
| 4X | 4X | Out the window | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1400 | throw | escape 7; down |

### Drydock (`drydock`), health 11000, 77 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Shackle jab | normal | 5 | 2 | 8 | 14 | +4 | +1 | 310 | high | close (<= 86 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Chain flick | normal | 6 | 3 | 9 | 17 | +2 | -1 | 310 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second link | normal | 6 | 2 | 10 | 17 | +3 | -1 | 310 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Hook swing | normal | 9 | 3 | 20 | 31 | KD+49 | -7 | 460 | mid | string only; special-cancel; down |
| c5M | 5M | Rigger knee | normal | 8 | 3 | 15 | 25 | +3 | -2 | 570 | mid | close (<= 86 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Slack chain | normal | 12 | 3 | 19 | 33 | -1 | -7 | 620 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Chain back | normal | 10 | 3 | 18 | 30 | +2 | -5 | 520 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Hoist up | normal | 13 | 3 | 24 | 39 | LA+63 | -9 | 820 | mid | string only; special-cancel; launch |
| c5H | 5H | Hook hammer | normal | 10 | 3 | 22 | 34 | +1 | -6 | 880 | mid | close (<= 92 cm); chains to 5HH; special-cancel |
| f5H | 5H | Slew swing | normal | 16 | 4 | 24 | 43 | -1 | -9 | 980 | mid | special-cancel |
| 5HH | 5H | Jib round | normal | 12 | 3 | 26 | 40 | KD+46 | -11 | 770 | mid | string only; special-cancel; down |
| 2L | 2L | Deck tap | normal | 5 | 2 | 8 | 14 | +3 | 0 | 260 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Deck tap twice | normal | 6 | 2 | 9 | 16 | +3 | -1 | 260 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Low chain | normal | 11 | 3 | 19 | 32 | -2 | -7 | 520 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Chain rise | normal | 11 | 3 | 18 | 31 | +1 | -5 | 460 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Haul up | normal | 14 | 3 | 26 | 42 | LA+64 | -12 | 770 | mid | string only; special-cancel; launch |
| 2H | 2H | Chain sweep | normal | 12 | 3 | 26 | 40 | KD+36 | -13 | 880 | low | special-cancel; down |
| dL | 5L | Charging jab | command | 9 | 3 | 14 | 25 | +2 | -3 | 410 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Charging knee | command | 11 | 3 | 17 | 30 | +2 | -4 | 620 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Bollard shoulder | command | 13 | 4 | 22 | 38 | WS+39 | -8 | 930 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Rigging knee | air | 7 | 8 | 10 | 24 | +12 | +7 | 360 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Rigging knee twice | air | 7 | 5 | 12 | 23 | +12 | +7 | 310 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Hook elbow | air | 9 | 5 | 14 | 27 | +15 | +10 | 570 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Hook down | air | 9 | 4 | 14 | 26 | KD+58 | +8 | 460 | overhead | string only; down |
| j.H | j.H | Shackle drop | air | 11 | 6 | 16 | 32 | +18 | +12 | 880 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Shackle drop twice | air | 11 | 4 | 16 | 30 | GB+70 | +7 | 620 | overhead | string only; bounce |
| j.2M | j.2M | Mooring knee | air | 9 | 10 | 12 | 30 | +12 | +7 | 520 | overhead | chains to j.H |
| j.4H | j.4H | Chain behind | air | 12 | 5 | 16 | 32 | +17 | +11 | 820 | overhead |  |
| j.6M | j.6M | Chain spin | air | 10 | 8 | 14 | 31 | +14 | +9 | 300+370 | overhead | special-cancel |
| 6L | 6L | Link punch | command | 10 | 2 | 12 | 23 | +3 | -1 | 400 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Link and shove | command | 10 | 3 | 15 | 27 | +1 | -5 | 420 | mid | string only; special-cancel |
| 4L | 4L | Lantern up | command | 8 | 4 | 13 | 24 | 0 | -5 | 360 | high | special-cancel |
| 3L | 3L | Boot heel | command | 8 | 2 | 12 | 21 | +1 | -3 | 300 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Heel and lift | command | 10 | 3 | 14 | 26 | +1 | -4 | 350 | mid | string only; special-cancel |
| 6M | 6M | Hook overhead | command | 23 | 3 | 15 | 40 | +2 | -3 | 720 | overhead | special-cancel |
| 4M | 4M | Tow and tug | command | 9 | 10 | 16 | 34 | 0 | -5 | 330+380 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Cast off | command | 11 | 3 | 19 | 32 | KD+50 | -9 | 500 | mid | string only; special-cancel; down |
| 3M | 3M | Chain along the deck | command | 13 | 3 | 19 | 34 | 0 | -7 | 560 | low | special-cancel |
| 6H | 6H | Ram the quay | command | 19 | 3 | 22 | 43 | WS+40 | -8 | 1080 | mid | armour 1 hit 6-16; chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Over the rail | command | 14 | 4 | 23 | 40 | KD+45 | -12 | 760 | mid | string only; down |
| 4H | 4H | Hook up | command | 12 | 5 | 22 | 38 | -3 | -10 | 900 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Hook higher | command | 13 | 3 | 25 | 40 | LA+58 | -13 | 700 | high | string only; special-cancel; launch |
| 3H | 3H | Lift the load | command | 13 | 3 | 26 | 41 | LA+64 | -13 | 840 | mid | special-cancel; launch |
| 1H | 1H | Wake sweep | command | 18 | 4 | 28 | 49 | HKD+53 | -17 | 950 | low | hard |
| j.2H | j.2H | Anchor drop | air | 14 | 20 | 4 | 37 | GB+63 | -1 | 880 | overhead | bounce |
| j.8H | j.8H | Chain overhead | air | 11 | 5 | 16 | 31 | +13 | +7 | 760 | mid |  |
| [4]6L | [4]6L | Ride the Gull | special | 13 | 10 | 22 | 44 | KD+40 | -13 | 850 | mid | armour 1 hit 6-22; down |
| [4]6M | [4]6M | Ride the Gull | special | 13 | 16 | 22 | 50 | KD+34 | -19 | 950 | mid | armour 1 hit 6-28; down |
| [4]6H | [4]6H | Ride the Gull | special | 13 | 22 | 22 | 56 | WS+21 | -25 | 1000 | mid | armour 2 hits 6-34; wallsplat |
| [4]6LM | [4]6LM | Ride the Gull, oath | oath | 11 | 26 | 20 | 56 | WS+34 | -13 | 600+800 | mid | 1 bar; armour 2 hits 1-36; wallsplat |
| 236L | 236L | Chain lash | special | 16 | 3 | 26 | 44 | -4 | -14 | 800 | high |  |
| 236M | 236M | Chain lash | special | 18 | 3 | 26 | 46 | -4 | -14 | 850 | mid |  |
| 236H | 236H | Chain lash | special | 20 | 3 | 26 | 48 | KD+43 | -14 | 900 | mid | down |
| 236MH | 236MH | Chain lash, oath | oath | 15 | 8 | 20 | 42 | LA+67 | -11 | 500+700 | mid | 1 bar; launch |
| 623L | 623L | Mast-light rise | special | 7 | 7 | 30 | 43 | LA+49 | -18 | 900 | mid | strike invuln 1-7; launch |
| 623M | 623M | Mast-light rise | special | 8 | 7 | 33 | 47 | LA+46 | -21 | 1000 | mid | armour 2 hits 1-13; launch |
| 623H | 623H | Mast-light rise | special | 9 | 7 | 37 | 52 | LA+49 | -25 | 1100 | mid | all invuln 1-9; launch |
| 623MH | 623MH | Mast-light rise, oath | oath | 6 | 14 | 34 | 53 | LA+56 | -29 | 700+900 | mid | 1 bar; all invuln 1-12; launch |
| 63214L | 63214L | Shackle and haul | special | 7 | 3 | 34 | 43 | KD+102 | - | 1500 | throw | no escape; hard |
| 63214M | 63214M | Shackle and haul | special | 10 | 3 | 36 | 48 | KD+102 | - | 1600 | throw | no escape; hard |
| 63214H | 63214H | Shackle and haul | special | 13 | 3 | 38 | 53 | KD+102 | - | 1700 | throw | no escape; hard |
| 63214LM | 63214LM | Shackle and haul, oath | oath | 7 | 3 | 36 | 45 | KD+109 | - | 2200 | throw | 1 bar; strike invuln 1-6; no escape; hard |
| 22L | 22L | Deck fire | special | 18 | 2 | 22 | 41 | LA+51 | -7 | 700 | low | projectile; launch |
| 22M | 22M | Deck fire | special | 18 | 2 | 22 | 41 | LA+51 | -7 | 700 | low | projectile; launch |
| 22H | 22H | Deck fire | special | 18 | 2 | 22 | 41 | LA+51 | -7 | 700 | low | projectile; launch |
| 22LM | 22LM | Deck fire, oath | oath | 15 | 2 | 22 | 38 | LA+62 | -7 | 600 | low | 1 bar; armour 1 hit 1-14; projectile; launch |
| 214L | 214L | Load drop | special | 21 | 4 | 22 | 46 | KD+46 | -7 | 1000 | overhead | down |
| 214M | 214M | Load drop | special | 24 | 4 | 22 | 49 | KD+46 | -7 | 1100 | overhead | down |
| 214H | 214H | Load drop | special | 27 | 4 | 22 | 52 | GB+53 | -7 | 1200 | overhead | bounce |
| 214LM | 214LM | Load drop, oath | oath | 19 | 4 | 20 | 42 | GB+55 | -1 | 1300 | overhead | 1 bar; armour 2 hits 4-18; bounce |
| 236236H | 236236H | Every light on the mast | super | 10 | 30 | 30 | 69 | HKD+86 | -33 | 600+900+2000 | mid/unblockable | 4 bars; all invuln 1-12; hard |
| 214214H | 214214H | Full throttle | super | 8 | 31 | 30 | 68 | HKD+75 | -10 | 420+420+420+420+420+1500 | mid | 4 bars; all invuln 1-10; hard |
| T | T | Hook and tow | trait | 14 | 2 | 24 | 39 | +5 | -11 | 200 | mid | projectile; special-cancel |
| 2T | 2T | Stoke the chain | trait | 7 | 60 | 12 | 78 | - | - | - | - | special-cancel |
| IX | IX | Harbour-light vow | vow | 18 | 3 | 22 | 42 | +6 | -10 | 200 | mid |  |
| X | X | Over the side | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1300 | throw | escape 7; down |
| 4X | 4X | Slewed round | throw | 5 | 2 | 22 | 28 | KD+94 | - | 1300 | throw | escape 7; hard |

### Carillon (`glasswing`), health 9800, 77 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Quick jab | normal | 4 | 2 | 8 | 13 | +4 | +1 | 250 | high | close (<= 68 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Reach jab | normal | 5 | 3 | 9 | 16 | +2 | -1 | 250 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Bell tap | normal | 5 | 2 | 10 | 16 | +3 | -1 | 250 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Tolling hook | normal | 6 | 3 | 17 | 25 | KD+52 | -6 | 370 | mid | string only; special-cancel; down |
| c5M | 5M | Climber's knee | normal | 5 | 3 | 12 | 19 | +4 | -1 | 450 | mid | close (<= 68 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Steeplejack kick | normal | 7 | 3 | 14 | 23 | +2 | -4 | 490 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Swing heel | normal | 7 | 3 | 15 | 24 | +3 | -4 | 410 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Upswing | normal | 10 | 3 | 21 | 33 | LA+66 | -8 | 660 | mid | string only; special-cancel; launch |
| c5H | 5H | Clapper strike | normal | 7 | 3 | 19 | 28 | +2 | -5 | 700 | mid | close (<= 72 cm); chains to 5HH; special-cancel |
| f5H | 5H | Bell on a line | normal | 10 | 4 | 19 | 32 | +2 | -6 | 780 | mid | special-cancel |
| 5HH | 5H | Bell coming back | normal | 9 | 3 | 23 | 34 | KD+49 | -10 | 620 | mid | string only; special-cancel; down |
| 2L | 2L | Knee-high jab | normal | 4 | 2 | 8 | 13 | +3 | 0 | 210 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Knee-high jab again | normal | 5 | 2 | 9 | 15 | +3 | -1 | 210 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Low heel | normal | 6 | 3 | 14 | 22 | +1 | -4 | 410 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Rising knee | normal | 8 | 3 | 15 | 25 | +2 | -4 | 370 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Rope uppercut | normal | 11 | 3 | 23 | 36 | LA+67 | -11 | 620 | mid | string only; special-cancel; launch |
| 2H | 2H | Sweep on the line | normal | 9 | 3 | 23 | 34 | KD+39 | -12 | 700 | low | special-cancel; down |
| dL | 5L | Rooftop jab | command | 6 | 3 | 11 | 19 | +3 | -2 | 330 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Rooftop knee | command | 8 | 3 | 14 | 24 | +3 | -3 | 490 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Swing in | command | 10 | 4 | 19 | 32 | WS+42 | -7 | 740 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air heel | air | 4 | 8 | 7 | 18 | +10 | +5 | 290 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air heel twice | air | 4 | 5 | 9 | 17 | +10 | +5 | 250 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air bell | air | 6 | 5 | 11 | 21 | +13 | +8 | 450 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air bell twice | air | 6 | 4 | 11 | 20 | KD+58 | +6 | 370 | overhead | string only; down |
| j.H | j.H | Two-bell drop | air | 8 | 6 | 13 | 26 | +16 | +10 | 700 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Two-bell drop again | air | 8 | 4 | 13 | 24 | GB+70 | +5 | 490 | overhead | string only; bounce |
| j.2M | j.2M | Stomp down | air | 6 | 10 | 9 | 24 | +10 | +5 | 410 | overhead | chains to j.H |
| j.4H | j.4H | Back bell | air | 9 | 5 | 13 | 26 | +15 | +9 | 660 | overhead |  |
| j.6M | j.6M | Turning kick | air | 7 | 8 | 11 | 25 | +12 | +7 | 240+290 | overhead | special-cancel |
| 6L | 6L | Bell flick | command | 7 | 3 | 13 | 22 | -2 | -4 | 260 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Flick and catch | command | 9 | 3 | 14 | 25 | 0 | -4 | 300 | mid | string only; special-cancel |
| 4L | 4L | Bell overhead | command | 5 | 5 | 12 | 21 | -3 | -5 | 260 | high | special-cancel |
| 3L | 3L | Heel tap | command | 5 | 2 | 11 | 17 | 0 | -2 | 230 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Heel and up | command | 8 | 3 | 13 | 23 | 0 | -4 | 270 | mid | string only; special-cancel |
| 6M | 6M | Leapfrog | command | 18 | 3 | 13 | 33 | +1 | -2 | 560 | overhead | special-cancel |
| 4M | 4M | Double clapper | command | 6 | 9 | 13 | 27 | +1 | -3 | 240+290 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Ring out | command | 10 | 3 | 17 | 29 | KD+52 | -7 | 400 | mid | string only; special-cancel; down |
| 3M | 3M | Slide under | command | 9 | 4 | 17 | 29 | KD+47 | -7 | 450 | low | special-cancel; down |
| 6H | 6H | Dropkick | command | 15 | 4 | 22 | 40 | WS+39 | -10 | 760 | mid | special-cancel; wallsplat |
| 4H | 4H | Spire kick | command | 9 | 5 | 20 | 33 | -3 | -9 | 700 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Spire kick higher | command | 11 | 3 | 22 | 35 | LA+61 | -10 | 540 | high | string only; special-cancel; launch |
| 3H | 3H | Rope launch | command | 10 | 3 | 23 | 35 | LA+67 | -11 | 680 | mid | special-cancel; launch |
| 1H | 1H | Low swing | command | 14 | 4 | 24 | 41 | HKD+57 | -13 | 740 | low | hard |
| j.2H | j.2H | Bell drop | air | 11 | 20 | 4 | 34 | GB+67 | +3 | 700 | overhead | bounce |
| j.8H | j.8H | Upward clapper | air | 8 | 5 | 14 | 26 | +12 | +8 | 600 | mid |  |
| 236L | 236L | Clapper shot | special | 11 | 2 | 19 | 31 | 0 | -5 | 420 | mid | projectile |
| 236M | 236M | Clapper shot | special | 12 | 2 | 20 | 33 | -1 | -6 | 420 | mid | projectile |
| 236H | 236H | Clapper shot | special | 13 | 2 | 21 | 35 | -2 | -7 | 420 | mid | projectile |
| 236LM | 236LM | Clapper shot, oath | oath | 10 | 2 | 20 | 31 | LA+64 | -5 | 600 | mid | 1 bar; projectile; launch |
| 214L | 214L | Zip kick | special | 10 | 6 | 18 | 33 | -3 | -9 | 600 | mid |  |
| 214M | 214M | Zip kick | special | 12 | 6 | 20 | 37 | -5 | -11 | 650 | mid |  |
| 214H | 214H | Zip kick | special | 14 | 6 | 22 | 41 | KD+44 | -13 | 700 | mid | down |
| 214LM | 214LM | Zip kick, oath | oath | 9 | 14 | 18 | 40 | WS+41 | -7 | 380+520 | mid | 1 bar; projectile invuln 1-8; wallsplat |
| 623L | 623L | Steeple rise | special | 4 | 6 | 27 | 36 | LA+53 | -14 | 650 | mid | strike invuln 1-3; launch |
| 623M | 623M | Steeple rise | special | 5 | 6 | 31 | 41 | LA+53 | -18 | 750 | mid | all invuln 1-5; launch |
| 623H | 623H | Steeple rise | special | 6 | 6 | 35 | 46 | LA+52 | -22 | 850 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Steeple rise, oath | oath | 4 | 14 | 31 | 48 | LA+59 | -26 | 400+600 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Pitch snare | special | 14 | 2 | 18 | 33 | KD+45 | -7 | 350 | low | projectile; down |
| 22M | 22M | Pitch snare | special | 14 | 2 | 18 | 33 | KD+45 | -7 | 350 | low | projectile; down |
| 22H | 22H | Pitch snare | special | 14 | 2 | 18 | 33 | KD+45 | -7 | 350 | low | projectile; down |
| 22LM | 22LM | Pitch snare, oath | oath | 13 | 2 | 18 | 32 | LA+66 | -5 | 450 | low | 1 bar; projectile; launch |
| j.236L | j.236L | Swing kick | special | 10 | 6 | 12 | 27 | +14 | +9 | 550 | overhead |  |
| j.236M | j.236M | Swing kick | special | 10 | 6 | 12 | 27 | +14 | +9 | 600 | overhead |  |
| j.236H | j.236H | Swing kick | special | 10 | 6 | 12 | 27 | KD+65 | +9 | 650 | overhead | down |
| j.236LM | j.236LM | Swing kick, oath | oath | 9 | 12 | 12 | 32 | KD+68 | +10 | 380+500 | overhead/mid | 1 bar; down |
| 41236L | 41236L | Bell rope toss | special | 12 | 3 | 32 | 46 | KD+92 | - | 900 | throw | no escape; launch |
| 41236M | 41236M | Bell rope toss | special | 14 | 3 | 34 | 50 | KD+92 | - | 950 | throw | no escape; launch |
| 41236H | 41236H | Bell rope toss | special | 16 | 3 | 36 | 54 | KD+92 | - | 1000 | throw | no escape; launch |
| 41236LM | 41236LM | Bell rope toss, oath | oath | 11 | 3 | 34 | 47 | KD+100 | - | 1300 | throw | 1 bar; projectile invuln 1-10; no escape; launch |
| 236236H | 236236H | Full peal | super | 10 | 37 | 28 | 74 | HKD+79 | -40 | 400+150+185+220+255+290+325+1400 | mid/unblockable | 4 bars; all invuln 1-12; hard |
| 214214H | 214214H | Seven spires | super | 16 | 35 | 26 | 76 | GB+50 | -36 | 700+220+280+340+400+1400 | overhead/unblockable | 4 bars; all invuln 1-18; bounce |
| T | T | Swing out | trait | 5 | 22 | 8 | 34 | +3 | -3 | 450 | mid | special-cancel |
| j.T | j.T | Zip up | trait | 4 | 12 | 6 | 21 | - | - | - | - |  |
| 2T | 2T | Pitch line | trait | 12 | 2 | 20 | 33 | -5 | -9 | 200 | mid | needs pitchCd <= 0; projectile |
| IX | IX | Steeple vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Going up | throw | 5 | 2 | 22 | 28 | KD+82 | - | 1100 | throw | escape 7; down |
| 4X | 4X | Rope burn | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1100 | throw | escape 7; down |

### Gravel Saint (`gravel_saint`), health 11000, 78 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Knuckle tick | normal | 5 | 2 | 9 | 15 | +3 | 0 | 350 | high | close (<= 85 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long tick | normal | 6 | 3 | 10 | 18 | +1 | -2 | 350 | high | chains to 5LL, f5M; special-cancel |
| 5LL | 5L | Tick again | normal | 6 | 2 | 11 | 18 | +2 | -2 | 350 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Pick handle | normal | 9 | 3 | 20 | 31 | KD+49 | -8 | 600 | mid | string only; special-cancel; down |
| c5M | 5M | Lintel elbow | normal | 7 | 3 | 15 | 24 | +3 | -3 | 650 | mid | close (<= 85 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Crowbar reach | normal | 9 | 3 | 17 | 28 | 0 | -5 | 700 | mid | chains to 5MM, f5H; special-cancel |
| 5MM | 5M | Prybar | normal | 9 | 3 | 18 | 29 | +1 | -6 | 600 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Lever up | normal | 13 | 3 | 24 | 39 | LA+59 | -10 | 900 | mid | string only; special-cancel; launch |
| c5H | 5H | Gravel hammer | normal | 10 | 3 | 22 | 34 | 0 | -7 | 1000 | mid | close (<= 90 cm); chains to 5HH; special-cancel |
| f5H | 5H | Sledge swing | normal | 14 | 4 | 22 | 39 | 0 | -7 | 1100 | mid | armour 1 hit 6-13; special-cancel |
| 5HH | 5H | Rock dropping | normal | 13 | 3 | 26 | 41 | KD+36 | -12 | 950 | mid | string only; special-cancel; down |
| 2L | 2L | Boot scuff | normal | 5 | 2 | 9 | 15 | +2 | -1 | 300 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Scuff twice | normal | 6 | 2 | 10 | 17 | +2 | -2 | 300 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Shovel kick | normal | 8 | 3 | 16 | 26 | 0 | -5 | 600 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Shovel lift | normal | 10 | 3 | 18 | 30 | 0 | -6 | 550 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Dig and lift | normal | 13 | 3 | 26 | 41 | LA+61 | -13 | 850 | mid | string only; special-cancel; launch |
| 2H | 2H | Rubble sweep | normal | 12 | 4 | 26 | 41 | KD+35 | -15 | 1000 | low | special-cancel; down |
| 6L | 6L | Brass knuckle | command | 9 | 2 | 11 | 21 | +4 | +1 | 400 | high | chains to 6LL |
| 6LL | 6L | Knuckle and shove | command | 9 | 3 | 14 | 25 | +2 | -4 | 400 | mid | string only; special-cancel |
| 4L | 4L | Cuff | command | 6 | 3 | 11 | 19 | +1 | -2 | 350 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Cuff twice | command | 7 | 3 | 13 | 22 | -1 | -5 | 350 | high | string only; special-cancel |
| 3L | 3L | Toe cap | command | 7 | 2 | 12 | 20 | 0 | -3 | 320 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Toe and knee | command | 8 | 3 | 13 | 23 | 0 | -4 | 380 | mid | string only; special-cancel |
| 6M | 6M | Header stone | command | 21 | 3 | 15 | 38 | +2 | -3 | 750 | overhead | chains to 6MM |
| 6MM | 6M | Header and drop | command | 12 | 3 | 20 | 34 | KD+45 | -8 | 650 | mid | string only; special-cancel; down |
| 4M | 4M | Wedge elbow | command | 8 | 4 | 16 | 27 | +1 | -4 | 650 | high | chains to 4MM; special-cancel |
| 4MM | 4M | Wedge and pry | command | 10 | 3 | 20 | 32 | +4 | -10 | 550 | mid | string only; special-cancel |
| 3M | 3M | Haul low | command | 13 | 8 | 18 | 38 | KD+42 | -11 | 700 | low | chains to 3MH; special-cancel; down |
| 3MH | 3H | Haul and heave | command | 13 | 3 | 26 | 41 | LA+57 | -13 | 800 | mid | string only; special-cancel; launch |
| 6H | 6H | Quarry gate | command | 19 | 3 | 22 | 43 | WS+40 | -8 | 1200 | mid | armour 1 hit 5-18; chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Gate falls | command | 15 | 4 | 24 | 42 | HKD+60 | -13 | 800 | mid | string only; hard |
| 4H | 4H | Hoist uppercut | command | 11 | 4 | 22 | 36 | -1 | -9 | 1000 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Hoist and toss | command | 13 | 3 | 26 | 41 | LA+57 | -14 | 700 | high | string only; special-cancel; launch |
| 3H | 3H | Breaking bar | command | 12 | 3 | 26 | 40 | LA+61 | -13 | 900 | mid | special-cancel; launch |
| 1H | 1H | Spoilbank sweep | command | 17 | 4 | 28 | 48 | HKD+53 | -17 | 1100 | low | hard |
| dL | 5L | Barrow nudge | command | 8 | 3 | 13 | 23 | +1 | -3 | 450 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Barrow knee | command | 10 | 3 | 16 | 28 | +2 | -4 | 700 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Shoulder load | command | 13 | 4 | 22 | 38 | WS+39 | -9 | 1000 | mid | from a dash; armour 1 hit 1-12; special-cancel; wallsplat |
| j.L | j.L | Slate knee | air | 6 | 7 | 9 | 21 | +10 | +6 | 400 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Slate knee twice | air | 6 | 5 | 10 | 20 | +10 | +6 | 350 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Slab elbow | air | 8 | 5 | 13 | 25 | +13 | +9 | 650 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Slab and drop | air | 8 | 4 | 13 | 24 | KD+58 | +7 | 500 | overhead | string only; down |
| j.H | j.H | Avalanche fist | air | 10 | 6 | 15 | 30 | +16 | +11 | 1000 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Avalanche follow | air | 10 | 4 | 15 | 28 | GB+70 | +6 | 700 | overhead | string only; bounce |
| j.2M | j.2M | Hob stomp | air | 8 | 10 | 10 | 27 | +10 | +6 | 600 | overhead | chains to j.H |
| j.2H | j.2H | Talus drop | air | 10 | 24 | 4 | 37 | GB+64 | 0 | 900 | overhead | bounce |
| j.4H | j.4H | Backfill | air | 11 | 5 | 15 | 30 | +15 | +10 | 900 | overhead |  |
| j.6M | j.6M | Spoil swing | air | 9 | 8 | 13 | 29 | +12 | +8 | 350+400 | overhead | special-cancel |
| X | X | Tailings toss | throw | 6 | 2 | 24 | 31 | KD+74 | - | 1300 | throw | escape 7; down |
| 4X | 4X | Spoil heap | throw | 6 | 2 | 24 | 31 | KD+87 | - | 1300 | throw | escape 7; hard |
| 63214L | 63214L | Overburden | special | 5 | 2 | 32 | 38 | KD+102 | - | 1500 | throw | no escape; hard |
| 63214M | 63214M | Overburden | special | 7 | 2 | 36 | 44 | KD+102 | - | 1650 | throw | no escape; hard |
| 63214H | 63214H | Overburden | special | 9 | 2 | 40 | 50 | KD+102 | - | 1800 | throw | no escape; hard |
| 63214MH | 63214MH | Overburden, oath | oath | 5 | 2 | 36 | 42 | KD+109 | - | 2300 | throw | 1 bar; strike invuln 1-5; no escape; hard |
| 41236L | 41236L | Haul road | special | 13 | 14 | 22 | 48 | KD+71 | - | 1200 | throw | no escape; down |
| 41236M | 41236M | Haul road | special | 13 | 20 | 22 | 54 | KD+71 | - | 1300 | throw | no escape; down |
| 41236H | 41236H | Haul road | special | 13 | 26 | 22 | 60 | KD+71 | - | 1400 | throw | no escape; down |
| 41236MH | 41236MH | Haul road, oath | oath | 11 | 24 | 20 | 54 | KD+67 | - | 2000 | throw | 1 bar; armour 2 hits 1-34; no escape; wallsplat |
| 236L | 236L | Powder line | special | 15 | 4 | 22 | 40 | +1 | -7 | 900 | mid | armour 1 hit 4-14 |
| 236M | 236M | Powder line | special | 18 | 4 | 24 | 45 | -1 | -9 | 1000 | mid | armour 1 hit 4-17 |
| 236H | 236H | Powder line | special | 21 | 4 | 26 | 50 | WS+35 | -11 | 1100 | mid | armour 1 hit 4-20; wallsplat |
| 236MH | 236MH | Powder line, oath | oath | 15 | 6 | 18 | 38 | WS+44 | -1 | 1500 | mid | 1 bar; armour 2 hits 1-20; wallsplat |
| 623L | 623L | Upthrust | special | 6 | 8 | 30 | 43 | LA+48 | -19 | 1000 | mid | strike invuln 1-7; launch |
| 623M | 623M | Upthrust | special | 7 | 8 | 32 | 46 | LA+46 | -21 | 1100 | mid | armour 2 hits 1-12; launch |
| 623H | 623H | Upthrust | special | 8 | 8 | 36 | 51 | LA+49 | -25 | 1250 | mid | strike invuln 1-9; launch |
| 623MH | 623MH | Upthrust, oath | oath | 6 | 12 | 36 | 53 | LA+55 | -29 | 800+1000 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Bench blast | special | 17 | 2 | 22 | 40 | LA+51 | -7 | 700 | low | projectile; launch |
| 22M | 22M | Bench blast | special | 17 | 2 | 22 | 40 | LA+51 | -7 | 700 | low | projectile; launch |
| 22H | 22H | Bench blast | special | 17 | 2 | 22 | 40 | LA+51 | -7 | 700 | low | projectile; launch |
| 22LM | 22LM | Bench blast, oath | oath | 15 | 2 | 22 | 38 | LA+62 | -7 | 600 | low | 1 bar; armour 1 hit 1-14; projectile; launch |
| 214L | 214L | Spall toss | special | 19 | 2 | 24 | 44 | -3 | -9 | 800 | mid | projectile |
| 214M | 214M | Spall toss | special | 19 | 2 | 24 | 44 | -3 | -9 | 800 | mid | projectile |
| 214H | 214H | Spall toss | special | 19 | 2 | 24 | 44 | -3 | -9 | 800 | mid | projectile |
| 214LM | 214LM | Spall toss, oath | oath | 17 | 2 | 22 | 40 | KD+48 | -7 | 500 | mid | 1 bar; projectile; down |
| 236236H | 236236H | Cave-in sermon | super | 8 | 4 | 40 | 51 | HKD+81 | -17 | 600+3200 | mid/unblockable | 4 bars; all invuln 1-11; hard |
| T | T | Bear the face | trait | 4 | 24 | 12 | 39 | +9 | +3 | 600 | mid | armour 2 hits 4-25; special-cancel |
| 2T | 2T | Shed slate | trait | 9 | 4 | 20 | 32 | LA+55 | -5 | 900 | mid | needs plates >= 1, spends 1; projectile invuln 1-9; launch |
| IX | IX | Shift-bell vow | vow | 17 | 3 | 24 | 43 | +4 | -12 | 200 | mid |  |

### Kiln (`kiln`), health 10500, 77 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Glint jab | normal | 5 | 2 | 8 | 14 | +4 | +1 | 300 | high | close (<= 75 cm); chains to 5LL, c5M, f5M, f5M.q, 2M, 2M.q; special-cancel |
| f5L | 5L | Light thread | normal | 6 | 3 | 10 | 18 | +1 | -2 | 300 | high | needs stance <= 0; chains to 5LL, f5M, f5M.q, 2M, 2M.q; special-cancel |
| 5LL | 5L | Second glint | normal | 6 | 2 | 10 | 17 | +3 | -1 | 300 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Halo push | normal | 8 | 3 | 19 | 29 | KD+50 | -6 | 450 | mid | string only; special-cancel; down |
| c5M | 5M | Corona elbow | normal | 7 | 3 | 14 | 23 | +3 | -1 | 550 | mid | close (<= 75 cm); chains to 5MM, c5H, f5H, f5H.q, 2H, 2H.q, 3H; special-cancel |
| f5M | 5M | Lance of light | normal | 10 | 3 | 17 | 29 | 0 | -5 | 600 | mid | needs stance <= 0; chains to 5MM, f5H, f5H.q, 2H, 2H.q; special-cancel |
| 5MM | 5M | Dawn hook | normal | 9 | 3 | 17 | 28 | +2 | -4 | 500 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Sunrise | normal | 12 | 3 | 23 | 37 | LA+64 | -8 | 800 | mid | string only; special-cancel; launch |
| c5H | 5H | Noon hammer | normal | 9 | 3 | 21 | 32 | +1 | -5 | 850 | mid | close (<= 80 cm); chains to 5HH; special-cancel |
| f5H | 5H | Long beam | normal | 15 | 4 | 22 | 40 | 0 | -7 | 950 | mid | needs stance <= 0; special-cancel |
| 5HH | 5H | Sunset | normal | 11 | 3 | 25 | 38 | KD+47 | -10 | 750 | mid | string only; special-cancel; down |
| 2L | 2L | Low glint | normal | 5 | 2 | 8 | 14 | +3 | 0 | 250 | low | chains to 2LL, c5L, f5L, f5L.q, 2M, 2M.q; special-cancel |
| 2LL | 2L | Low glint again | normal | 6 | 2 | 9 | 16 | +3 | -1 | 250 | low | string only; chains to 2M, 2M.q; special-cancel |
| 2M | 2M | Low beam | normal | 9 | 3 | 17 | 28 | -1 | -5 | 500 | low | needs stance <= 0; chains to 2MM, 2H, 2H.q; special-cancel |
| 2MM | 2M | Rising glint | normal | 10 | 3 | 17 | 29 | +1 | -4 | 450 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Ascend | normal | 13 | 3 | 25 | 40 | LA+65 | -11 | 750 | mid | string only; special-cancel; launch |
| 2H | 2H | Sweeping beam | normal | 13 | 3 | 26 | 41 | KD+36 | -13 | 850 | low | needs stance <= 0; special-cancel; down |
| dL | 5L | Bright step | command | 8 | 3 | 13 | 23 | +2 | -2 | 400 | mid | from a dash; chains to c5M, f5M, f5M.q, 2M, 2M.q; special-cancel |
| dM | 5M | Bright knee | command | 10 | 3 | 16 | 28 | +2 | -3 | 600 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Comet shoulder | command | 12 | 4 | 21 | 36 | WS+40 | -7 | 900 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air glint | air | 6 | 8 | 9 | 22 | +11 | +7 | 350 | overhead | chains to j.LL, j.M, j.H, j.H.q |
| j.LL | j.L | Air glint twice | air | 6 | 5 | 11 | 21 | +11 | +7 | 300 | overhead | string only; chains to j.M, j.H, j.H.q |
| j.M | j.M | Halo elbow | air | 8 | 5 | 13 | 25 | +14 | +10 | 550 | overhead | chains to j.MM, j.H, j.H.q; special-cancel |
| j.MM | j.M | Halo turn | air | 8 | 4 | 13 | 24 | KD+58 | +8 | 450 | overhead | string only; down |
| j.H | j.H | Falling beam | air | 11 | 6 | 15 | 31 | +17 | +12 | 850 | overhead | needs stance <= 0; chains to j.HH; special-cancel |
| j.HH | j.H | Falling star | air | 10 | 4 | 15 | 28 | GB+70 | +7 | 600 | overhead | string only; bounce |
| j.2M | j.2M | Diving knee | air | 8 | 10 | 11 | 28 | +11 | +7 | 500 | overhead | chains to j.H |
| j.4H | j.4H | Back flare | air | 11 | 5 | 15 | 30 | +16 | +11 | 800 | overhead |  |
| j.6M | j.6M | Corona spin | air | 9 | 8 | 13 | 29 | +13 | +9 | 290+360 | overhead | special-cancel |
| f5L.q | 5L | Hollow flick | normal | 6 | 4 | 8 | 17 | +4 | +1 | 260+80 | high | needs stance >= 1; chains to 5LL, f5M, f5M.q, 2M, 2M.q; special-cancel |
| f5M.q | 5M | Umbra strike | normal | 8 | 4 | 15 | 26 | +2 | -2 | 480+140 | mid | needs stance >= 1; chains to 5MM, f5H, f5H.q, 2H, 2H.q; special-cancel |
| f5H.q | 5H | Eclipse swing | normal | 12 | 4 | 21 | 36 | +2 | -5 | 780+220 | mid | needs stance >= 1; special-cancel |
| 2M.q | 2M | Low hollow | normal | 7 | 4 | 15 | 25 | +1 | -3 | 420+120 | low | needs stance >= 1; chains to 2MM, 2H, 2H.q; special-cancel |
| 2H.q | 2H | Dread sweep | normal | 10 | 4 | 24 | 37 | KD+39 | -11 | 700+220 | low | needs stance >= 1; special-cancel; down |
| j.H.q | j.H | Falling dark | air | 9 | 6 | 14 | 28 | +16 | +11 | 700+220 | overhead | needs stance >= 1; chains to j.HH; special-cancel |
| 6H.q | 6H | Null ram | command | 16 | 4 | 20 | 39 | WS+43 | -5 | 800+250 | mid | needs stance >= 1; special-cancel; wallsplat |
| 4H.q | 4H | Dark lift | command | 9 | 4 | 21 | 33 | 0 | -6 | 700+200 | high | needs stance >= 1; special-cancel |
| 6L | 6L | Pinpoint | command | 8 | 2 | 12 | 21 | +2 | -1 | 340 | high | chains to c5M; special-cancel |
| 3L | 3L | Ankle glint | command | 7 | 2 | 11 | 19 | +1 | -2 | 280 | low | chains to 2M, 2M.q; special-cancel |
| 6M | 6M | Noon drop | command | 21 | 3 | 15 | 38 | +1 | -3 | 700 | overhead | special-cancel |
| 4M | 4M | Twin halos | command | 8 | 9 | 15 | 31 | 0 | -4 | 300+380 | mid | chains to 6H, 6H.q; special-cancel |
| 6H | 6H | Sunbreak | command | 18 | 3 | 21 | 41 | WS+41 | -7 | 1050 | mid | needs stance <= 0; special-cancel; wallsplat |
| 4H | 4H | Rising halo | command | 10 | 5 | 21 | 35 | -3 | -9 | 850 | high | needs stance <= 0; special-cancel |
| 3H | 3H | Daybreak | command | 11 | 3 | 25 | 38 | LA+65 | -12 | 820 | mid | special-cancel; launch |
| 1H | 1H | Shadow drag | command | 16 | 4 | 27 | 46 | HKD+54 | -16 | 950 | low | hard |
| j.2H | j.2H | Meteor drop | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 850 | overhead | bounce |
| 236L | 236L | Sun orb | special | 16 | 2 | 24 | 41 | +1 | -7 | 650 | mid | projectile |
| 236M | 236M | Sun orb | special | 16 | 2 | 24 | 41 | +1 | -7 | 650 | mid | projectile |
| 236H | 236H | Sun orb | special | 16 | 2 | 24 | 41 | +1 | -7 | 650 | mid | projectile |
| 236LM | 236LM | Sun orb, oath | oath | 14 | 2 | 22 | 37 | LA+59 | -5 | 450 | mid | 1 bar; projectile; launch |
| 214L | 214L | Prism burst | special | 11 | 2 | 22 | 34 | -6 | -9 | 280 | mid | projectile |
| 214M | 214M | Prism burst | special | 13 | 2 | 22 | 36 | -6 | -9 | 280 | mid | projectile |
| 214H | 214H | Prism burst | special | 15 | 2 | 22 | 38 | -6 | -9 | 280 | mid | projectile |
| 214LM | 214LM | Prism burst, oath | oath | 10 | 2 | 22 | 33 | KD+48 | -7 | 220 | mid | 1 bar; projectile; down |
| 623L | 623L | Corona flare | special | 5 | 6 | 28 | 38 | LA+49 | -15 | 950 | mid | strike invuln 1-4; launch |
| 623M | 623M | Corona flare | special | 6 | 6 | 31 | 42 | LA+49 | -18 | 1050 | mid | strike invuln 1-6; launch |
| 623H | 623H | Corona flare | special | 7 | 6 | 34 | 46 | LA+50 | -21 | 1150 | mid | all invuln 1-6; launch |
| 623MH | 623MH | Corona flare, oath | oath | 6 | 12 | 34 | 51 | LA+54 | -20 | 650+800 | mid | 1 bar; all invuln 1-12; launch |
| 41236L | 41236L | Void tether | special | 17 | 4 | 24 | 44 | -3 | -13 | 700 | mid |  |
| 41236M | 41236M | Void tether | special | 19 | 4 | 24 | 46 | -3 | -13 | 700 | mid |  |
| 41236H | 41236H | Void tether | special | 21 | 4 | 24 | 48 | LA+40 | -13 | 700 | mid | launch |
| 41236LM | 41236LM | Void tether, oath | oath | 15 | 8 | 22 | 44 | LA+50 | -6 | 600+500 | mid | 1 bar; launch |
| 22L | 22L | Dread guard | special | 13 | 4 | 20 | 36 | -1 | -5 | 850 | mid | armour 1 hit 1-12 |
| 22M | 22M | Dread guard | special | 16 | 4 | 22 | 41 | -3 | -7 | 950 | mid | armour 2 hits 1-15 |
| 22H | 22H | Dread guard | special | 19 | 4 | 24 | 46 | WS+37 | -9 | 1050 | mid | armour 2 hits 1-18; wallsplat |
| 22LM | 22LM | Dread guard, oath | oath | 15 | 4 | 20 | 38 | WS+44 | -3 | 1100 | mid | 1 bar; armour 3 hits 1-15; wallsplat |
| 63214L | 63214L | Void pool | special | 19 | 2 | 22 | 42 | -5 | -9 | 350 x2 | low | projectile |
| 63214M | 63214M | Void pool | special | 19 | 2 | 22 | 42 | -5 | -9 | 350 x2 | low | projectile |
| 63214H | 63214H | Void pool | special | 19 | 2 | 22 | 42 | -5 | -9 | 350 x2 | low | projectile |
| 63214LM | 63214LM | Void pool, oath | oath | 15 | 2 | 20 | 36 | KD+43 | -7 | 350 x3 | low | 1 bar; projectile; down |
| 236236H | 236236H | Total eclipse | super | 11 | 30 | 34 | 74 | HKD+78 | -14 | 600+600+700+1300 | mid | 4 bars; all invuln 1-14; hard |
| T | T | Fall to void | trait | 4 | 1 | 16 | 20 | - | - | - | - | needs stance <= 0 |
| T.r | T | Rise to light | trait | 4 | 1 | 22 | 26 | - | - | - | - | needs stance >= 1 |
| 2T | 2T | Gather light | trait | 7 | 60 | 10 | 76 | - | - | - | - |  |
| IX | IX | Dawn vow | vow | 16 | 3 | 22 | 40 | +6 | -10 | 200 | mid |  |
| X | X | Sun toss | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1300 | throw | escape 7; down |
| 4X | 4X | Into the dark | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1300 | throw | escape 7; down |

### Ledger (`ledger`), health 10400, 77 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Courteous jab | normal | 4 | 2 | 8 | 13 | +4 | +1 | 290 | high | close (<= 75 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Measured jab | normal | 5 | 3 | 9 | 16 | +2 | -1 | 290 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second jab | normal | 5 | 2 | 10 | 16 | +3 | -1 | 290 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Door edge | normal | 7 | 3 | 18 | 27 | KD+51 | -5 | 440 | mid | string only; special-cancel; down |
| c5M | 5M | Drill knee | normal | 6 | 3 | 13 | 21 | +4 | 0 | 540 | mid | close (<= 75 cm); chains to 5MM, c5H, f5H, 2H, 3H, 4M; special-cancel |
| f5M | 5M | Parade straight | normal | 8 | 3 | 15 | 25 | +2 | -3 | 590 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Parade hook | normal | 8 | 3 | 16 | 26 | +3 | -3 | 490 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Door lift | normal | 11 | 3 | 22 | 35 | LA+65 | -7 | 780 | mid | string only; special-cancel; launch |
| c5H | 5H | Dial boss | normal | 8 | 3 | 20 | 30 | +2 | -4 | 830 | mid | close (<= 80 cm); chains to 5HH; special-cancel |
| f5H | 5H | Swinging door | normal | 12 | 4 | 21 | 36 | +1 | -6 | 930 | mid | special-cancel |
| 5HH | 5H | Hinge backhand | normal | 10 | 3 | 24 | 36 | KD+48 | -9 | 740 | mid | string only; special-cancel; down |
| 2L | 2L | Low jab | normal | 4 | 2 | 8 | 13 | +3 | 0 | 250 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low jab again | normal | 5 | 2 | 9 | 15 | +3 | -1 | 250 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Barrack kick | normal | 7 | 3 | 15 | 24 | +1 | -3 | 490 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Rising knee strike | normal | 9 | 3 | 16 | 27 | +2 | -3 | 440 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Upward door | normal | 12 | 3 | 24 | 38 | LA+66 | -10 | 740 | mid | string only; special-cancel; launch |
| 2H | 2H | Door sweep | normal | 10 | 3 | 24 | 36 | KD+38 | -11 | 830 | low | special-cancel; down |
| dL | 5L | Marching jab | command | 7 | 3 | 12 | 21 | +3 | -1 | 390 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Marching knee | command | 9 | 3 | 15 | 26 | +3 | -2 | 590 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Door shoulder | command | 11 | 4 | 20 | 34 | WS+41 | -6 | 880 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air knee | air | 5 | 8 | 8 | 20 | +11 | +7 | 340 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air knee twice | air | 5 | 5 | 10 | 19 | +11 | +7 | 290 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air elbow strike | air | 7 | 5 | 12 | 23 | +14 | +10 | 540 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air door | air | 7 | 4 | 12 | 22 | KD+58 | +8 | 440 | overhead | string only; down |
| j.H | j.H | Door from above | air | 9 | 6 | 14 | 28 | +17 | +12 | 830 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Door from above twice | air | 9 | 4 | 14 | 26 | GB+70 | +7 | 590 | overhead | string only; bounce |
| j.2M | j.2M | Kneeling drop | air | 7 | 10 | 10 | 26 | +11 | +7 | 490 | overhead | chains to j.H |
| j.4H | j.4H | Door behind | air | 10 | 5 | 14 | 28 | +16 | +11 | 780 | overhead |  |
| j.6M | j.6M | Turning door | air | 8 | 8 | 12 | 27 | +13 | +9 | 290+350 | overhead | special-cancel |
| 6L | 6L | Rim tap | command | 8 | 2 | 12 | 21 | +2 | -1 | 380 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Rim and boss | command | 9 | 3 | 14 | 25 | +2 | -4 | 380 | mid | string only; special-cancel |
| 4L | 4L | Door raised | command | 6 | 5 | 12 | 22 | -1 | -5 | 330 | high | projectile invuln 3-9; special-cancel |
| 3L | 3L | Boot to the shin | command | 7 | 2 | 12 | 20 | 0 | -3 | 290 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Shin and rise | command | 9 | 3 | 14 | 25 | 0 | -5 | 330 | mid | string only; special-cancel |
| 6M | 6M | Door comes down | command | 20 | 3 | 14 | 36 | +2 | -2 | 700 | overhead | special-cancel |
| 4M | 4M | Boss and rim | command | 7 | 9 | 14 | 29 | +1 | -3 | 310+360 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Interest due | command | 10 | 3 | 18 | 30 | KD+51 | -8 | 470 | mid | string only; special-cancel; down |
| 3M | 3M | Door slid low | command | 10 | 3 | 17 | 29 | KD+48 | -5 | 520 | low | special-cancel; down |
| 6H | 6H | Bolt home | command | 17 | 3 | 20 | 39 | WS+42 | -6 | 1000 | mid | armour 1 hit 5-15; chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Bolt and turn | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 720 | mid | string only; down |
| 4H | 4H | Door overhead | command | 10 | 5 | 21 | 35 | -3 | -9 | 860 | high | projectile invuln 3-12; chains to 4HH; special-cancel |
| 4HH | 4H | Door higher | command | 12 | 3 | 24 | 38 | LA+59 | -12 | 660 | high | string only; special-cancel; launch |
| 3H | 3H | Soldier uppercut | command | 11 | 3 | 24 | 37 | LA+66 | -11 | 800 | mid | special-cancel; launch |
| 1H | 1H | Low door spin | command | 16 | 4 | 26 | 45 | HKD+55 | -15 | 880 | low | hard |
| j.2H | j.2H | Door drop | air | 12 | 20 | 4 | 35 | GB+65 | +1 | 820 | overhead | bounce |
| j.8H | j.8H | Door up top | air | 9 | 5 | 15 | 28 | +13 | +8 | 720 | mid |  |
| 236L | 236L | Door cast | special | 12 | 2 | 20 | 33 | +3 | -3 | 600 | mid | needs shield >= 1, spends 1; projectile |
| 236M | 236M | Door cast | special | 13 | 2 | 21 | 35 | +2 | -4 | 600 | mid | needs shield >= 1, spends 1; projectile |
| 236H | 236H | Door cast | special | 14 | 2 | 22 | 37 | +1 | -5 | 600 | mid | needs shield >= 1, spends 1; projectile |
| 236LM | 236LM | Door cast, oath | oath | 11 | 2 | 20 | 32 | LA+61 | -3 | 450 x2 | mid | needs shield >= 1, spends 1; 1 bar; projectile; launch |
| 214L | 214L | Bank shot | special | 16 | 2 | 22 | 39 | -1 | -7 | 550 | low | needs shield >= 1, spends 1; projectile |
| 214M | 214M | Bank shot | special | 16 | 2 | 22 | 39 | LA+59 | -7 | 600 | mid | needs shield >= 1, spends 1; projectile; launch |
| 214H | 214H | Bank shot | special | 16 | 2 | 22 | 39 | -1 | -7 | 650 | mid | needs shield >= 1, spends 1; projectile |
| 214LM | 214LM | Bank shot, oath | oath | 14 | 2 | 22 | 37 | LA+62 | -5 | 450 x2 | mid | needs shield >= 1, spends 1; 1 bar; projectile; launch |
| 623L | 623L | Bolt upward | special | 5 | 6 | 28 | 38 | LA+52 | -15 | 800 | mid | strike invuln 1-4; launch |
| 623M | 623M | Bolt upward | special | 6 | 6 | 32 | 43 | LA+52 | -19 | 900 | mid | all invuln 1-6; launch |
| 623H | 623H | Bolt upward | special | 7 | 6 | 36 | 48 | LA+51 | -23 | 1000 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Bolt upward, oath | oath | 5 | 13 | 32 | 49 | LA+59 | -26 | 550+750 | mid | 1 bar; all invuln 1-12; launch |
| 41236L | 41236L | Breach | special | 13 | 4 | 20 | 36 | -3 | -7 | 850 | mid | projectile invuln 1-12 |
| 41236M | 41236M | Breach | special | 16 | 4 | 22 | 41 | -5 | -9 | 950 | mid | projectile invuln 1-15; armour 1 hit 4-15 |
| 41236H | 41236H | Breach | special | 19 | 4 | 24 | 46 | WS+37 | -11 | 1050 | mid | projectile invuln 1-18; armour 1 hit 4-18; wallsplat |
| 41236LM | 41236LM | Breach, oath | oath | 15 | 5 | 20 | 39 | WS+43 | -2 | 1100 | mid | 1 bar; projectile invuln 1-19; armour 2 hits 1-14; wallsplat |
| 22L | 22L | Floor the door | special | 15 | 3 | 22 | 39 | -2 | -10 | 600 | low | needs shield >= 1 |
| 22M | 22M | Floor the door | special | 15 | 3 | 22 | 39 | LA+54 | -10 | 650 | low | needs shield >= 1; launch |
| 22H | 22H | Floor the door | special | 15 | 3 | 22 | 39 | LA+54 | -10 | 700 | low | needs shield >= 1; launch |
| 22LM | 22LM | Floor the door, oath | oath | 13 | 3 | 22 | 37 | LA+61 | -8 | 900 | low | needs shield >= 1; 1 bar; armour 1 hit 1-12; launch |
| j.236L | j.236L | Air cast | special | 11 | 2 | 16 | 28 | +16 | +10 | 550 | mid | needs shield >= 1, spends 1; projectile |
| j.236M | j.236M | Air cast | special | 11 | 2 | 16 | 28 | +16 | +10 | 550 | mid | needs shield >= 1, spends 1; projectile |
| j.236H | j.236H | Air cast | special | 11 | 2 | 16 | 28 | +16 | +10 | 550 | mid | needs shield >= 1, spends 1; projectile |
| j.236LM | j.236LM | Air cast, oath | oath | 10 | 2 | 16 | 27 | GB+72 | +12 | 450 x2 | overhead | needs shield >= 1, spends 1; 1 bar; projectile; bounce |
| 236236H | 236236H | Paid in full | super | 10 | 2 | 40 | 51 | -1 | -17 | 520 x6 | mid | 4 bars; all invuln 1-12; projectile |
| 214214H | 214214H | Compound interest | super | 8 | 38 | 26 | 71 | HKD+75 | -37 | 500+180+240+300+360+420+1500 | mid/unblockable | 4 bars; all invuln 1-10; hard |
| T | T | Settle up | trait | 3 | 4 | 16 | 22 | -18 | -1 | 0 | mid | needs credit >= 1, spends 1; strike invuln 1-6 |
| 2T | 2T | Call it home | trait | 7 | 1 | 12 | 19 | - | - | - | - | needs shield <= 0; special-cancel |
| IX | IX | Bonded vow | vow | 16 | 3 | 22 | 40 | +6 | -10 | 200 | mid |  |
| X | X | Sign here | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |
| 4X | 4X | Countersigned | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |

### Meridian (`meridian`), health 10000, 78 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Short stroke | normal | 4 | 2 | 8 | 13 | +4 | +1 | 300 | high | close (<= 75 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Reaching stroke | normal | 5 | 3 | 9 | 16 | +2 | -1 | 300 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second stroke | normal | 5 | 2 | 10 | 16 | +3 | -1 | 300 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Breaking stroke | normal | 7 | 3 | 18 | 27 | KD+51 | -6 | 450 | mid | string only; special-cancel; down |
| c5M | 5M | Keel knee | normal | 6 | 3 | 13 | 21 | +3 | -1 | 550 | mid | close (<= 75 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Long tow | normal | 8 | 3 | 15 | 25 | +1 | -4 | 600 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Double tow | normal | 8 | 3 | 16 | 26 | +2 | -4 | 500 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Tow and haul | normal | 11 | 3 | 22 | 35 | LA+65 | -8 | 800 | mid | string only; special-cancel; launch |
| c5H | 5H | Hull breaker | normal | 8 | 3 | 20 | 30 | +1 | -5 | 850 | mid | close (<= 80 cm); chains to 5HH; special-cancel |
| f5H | 5H | Breaker swing | normal | 12 | 4 | 20 | 35 | +1 | -6 | 950 | mid | special-cancel |
| 5HH | 5H | Following sea | normal | 10 | 3 | 24 | 36 | KD+48 | -10 | 750 | mid | string only; special-cancel; down |
| 2L | 2L | Ankle tap | normal | 4 | 2 | 8 | 13 | +3 | 0 | 250 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Second tap | normal | 5 | 2 | 9 | 15 | +3 | -1 | 250 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Silt kick | normal | 7 | 3 | 15 | 24 | 0 | -4 | 500 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Silt flick | normal | 9 | 3 | 16 | 27 | +1 | -4 | 450 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Silt rise | normal | 12 | 3 | 24 | 38 | LA+66 | -11 | 750 | mid | string only; special-cancel; launch |
| 2H | 2H | Seabed sweep | normal | 10 | 3 | 24 | 36 | KD+38 | -12 | 850 | low | special-cancel; down |
| 6L | 6L | Wading step | command | 8 | 2 | 10 | 19 | +4 | +2 | 350 | high | chains to 6LL |
| 6LL | 6L | Wading step twice | command | 8 | 2 | 12 | 21 | +3 | -1 | 350 | mid | string only; special-cancel |
| 4L | 4L | Slap water | command | 5 | 3 | 10 | 17 | +2 | -1 | 300 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Slap twice | command | 6 | 3 | 12 | 20 | 0 | -4 | 300 | high | string only; special-cancel |
| 3L | 3L | Shin skim | command | 6 | 2 | 11 | 18 | +1 | -2 | 280 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Skim and rise | command | 7 | 3 | 12 | 21 | +1 | -3 | 320 | mid | string only; special-cancel |
| 6M | 6M | Crest overhead | command | 19 | 3 | 14 | 35 | +2 | -2 | 650 | overhead | chains to 6MM |
| 6MM | 6M | Crest twice | command | 11 | 3 | 18 | 31 | KD+51 | -6 | 550 | mid | string only; special-cancel; down |
| 4M | 4M | Mooring hook | command | 7 | 8 | 14 | 28 | +3 | -1 | 300+350 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Mooring pull | command | 10 | 3 | 18 | 30 | +6 | -8 | 450 | mid | string only; special-cancel |
| 3M | 3M | Sliding line | command | 11 | 8 | 16 | 34 | KD+44 | -9 | 600 | low | chains to 3MH; special-cancel; down |
| 3MH | 3H | Slide up | command | 11 | 3 | 24 | 37 | LA+63 | -11 | 700 | mid | string only; special-cancel; launch |
| 6H | 6H | Sea anchor | command | 17 | 3 | 20 | 39 | WS+42 | -6 | 1000 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Anchor chain | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 700 | mid | string only; down |
| 4H | 4H | Breakwater | command | 9 | 4 | 20 | 32 | -1 | -7 | 850 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Breakwater rise | command | 11 | 3 | 24 | 37 | LA+59 | -12 | 650 | high | string only; special-cancel; launch |
| 3H | 3H | Spring tide | command | 10 | 3 | 24 | 36 | LA+66 | -11 | 800 | mid | special-cancel; launch |
| 1H | 1H | Riverbed drag | command | 15 | 4 | 26 | 44 | HKD+55 | -15 | 900 | low | hard |
| dL | 5L | Rip current | command | 7 | 3 | 12 | 21 | +2 | -2 | 400 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Undercurrent knee | command | 9 | 3 | 15 | 26 | +2 | -3 | 600 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Breaching shoulder | command | 11 | 4 | 20 | 34 | WS+41 | -7 | 900 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Spray knee | air | 5 | 8 | 8 | 20 | +10 | +6 | 350 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Spray twice | air | 5 | 5 | 10 | 19 | +10 | +6 | 300 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Drift elbow | air | 7 | 5 | 12 | 23 | +13 | +9 | 550 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Drift and turn | air | 7 | 4 | 12 | 22 | KD+58 | +7 | 450 | overhead | string only; down |
| j.H | j.H | Breaker fall | air | 9 | 6 | 14 | 28 | +16 | +11 | 850 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Breaker follow | air | 9 | 4 | 14 | 26 | GB+70 | +6 | 600 | overhead | string only; bounce |
| j.2M | j.2M | Diving knee | air | 7 | 10 | 10 | 26 | +10 | +6 | 500 | overhead | chains to j.H |
| j.2H | j.2H | Plummet heel | air | 11 | 20 | 4 | 34 | GB+66 | +2 | 800 | overhead | bounce |
| j.4H | j.4H | Backwash | air | 10 | 5 | 14 | 28 | +15 | +10 | 800 | overhead |  |
| j.6M | j.6M | Spindrift | air | 8 | 8 | 12 | 27 | +12 | +8 | 300+350 | overhead | special-cancel |
| X | X | Lifeline toss | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |
| 4X | 4X | Turnover | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |
| 236L | 236L | Brine lance | special | 12 | 2 | 26 | 39 | -1 | -7 | 700 | mid | projectile |
| 236M | 236M | Brine lance | special | 12 | 2 | 26 | 39 | -1 | -7 | 700 | mid | projectile |
| 236H | 236H | Brine lance | special | 12 | 2 | 26 | 39 | -1 | -7 | 700 | mid | projectile |
| 236LM | 236LM | Brine lance, oath | oath | 11 | 2 | 24 | 36 | LA+57 | -7 | 550 x2 | mid | 1 bar; projectile; launch |
| 623L | 623L | Surfacing | special | 4 | 10 | 26 | 39 | LA+50 | -17 | 900 | mid | strike invuln 1-5; launch |
| 623M | 623M | Surfacing | special | 5 | 10 | 30 | 44 | LA+53 | -21 | 1000 | mid | strike invuln 1-6; launch |
| 623H | 623H | Surfacing | special | 6 | 10 | 34 | 49 | LA+53 | -25 | 1100 | mid | strike invuln 1-8; launch |
| 623MH | 623MH | Surfacing, oath | oath | 6 | 16 | 34 | 55 | LA+57 | -31 | 600+500+700 | mid | 1 bar; all invuln 1-12; launch |
| 214L | 214L | Sounding line | special | 13 | 4 | 18 | 34 | +3 | -3 | 800 | mid |  |
| 214M | 214M | Sounding line | special | 16 | 4 | 20 | 39 | +1 | -5 | 850 | mid |  |
| 214H | 214H | Sounding line | special | 19 | 4 | 20 | 42 | WS+41 | -3 | 900 | mid | wallsplat |
| 214MH | 214MH | Sounding line, oath | oath | 13 | 10 | 18 | 40 | WS+46 | +1 | 600+700 | mid | 1 bar; armour 1 hit 1-14; wallsplat |
| 22L | 22L | Pressure bell | special | 17 | 2 | 18 | 36 | LA+66 | -1 | 600 | mid | projectile; launch |
| 22M | 22M | Pressure bell | special | 17 | 2 | 18 | 36 | LA+66 | -1 | 600 | mid | projectile; launch |
| 22H | 22H | Pressure bell | special | 17 | 2 | 18 | 36 | LA+66 | -1 | 600 | mid | projectile; launch |
| 22LM | 22LM | Pressure bell, oath | oath | 15 | 2 | 16 | 32 | LA+72 | +1 | 450 x2 | mid | 1 bar; projectile; launch |
| 41236L | 41236L | Breaching leap | special | 19 | 3 | 16 | 37 | +2 | -3 | 700 | overhead | throw invuln 3-14 |
| 41236M | 41236M | Breaching leap | special | 23 | 3 | 16 | 41 | +2 | -3 | 750 | overhead | throw invuln 3-18 |
| 41236H | 41236H | Breaching leap | special | 27 | 3 | 16 | 45 | +2 | -3 | 800 | overhead | throw invuln 3-22 |
| 41236LM | 41236LM | Breaching leap, oath | oath | 17 | 6 | 18 | 40 | GB+59 | -1 | 600+600 | overhead/mid | 1 bar; bounce |
| j.214L | j.214L | Deep plunge | special | 7 | 30 | 4 | 40 | +6 | +1 | 600 | overhead |  |
| j.214M | j.214M | Deep plunge | special | 7 | 30 | 4 | 40 | +6 | +1 | 650 | overhead |  |
| j.214H | j.214H | Deep plunge | special | 7 | 30 | 4 | 40 | +4 | -1 | 700 | overhead |  |
| j.214LM | j.214LM | Deep plunge, oath | oath | 7 | 30 | 4 | 40 | GB+68 | +6 | 500+600 | overhead | 1 bar; bounce |
| 236236H | 236236H | Fathom crush | super | 8 | 30 | 36 | 73 | HKD+77 | -15 | 700+600+600+700+900 | mid | 4 bars; all invuln 1-14; hard |
| T | T | Undertow | trait | 5 | 60 | 10 | 74 | - | - | - | - | needs tide >= 200; special-cancel |
| 2T | 2T | Ebb | trait | 9 | 6 | 16 | 30 | -3 | - | 0 | unblockable | needs tide >= 150, spends 150; special-cancel |
| IX | IX | Tidemark vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |

### Mirrorjack (`mirrorjack`), health 9900, 80 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Palm jab | normal | 4 | 2 | 8 | 13 | +4 | +1 | 280 | high | close (<= 84 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long palm | normal | 5 | 3 | 9 | 16 | +2 | -1 | 280 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Sleight | normal | 5 | 2 | 10 | 16 | +3 | -1 | 280 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Sleight again | normal | 7 | 3 | 19 | 28 | KD+50 | -7 | 410 | mid | string only; special-cancel; down |
| c5M | 5M | Elbow switch | normal | 6 | 3 | 14 | 22 | +2 | -2 | 510 | mid | close (<= 84 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Stretch jab | normal | 10 | 3 | 18 | 30 | -2 | -7 | 550 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Ripple hook | normal | 8 | 3 | 17 | 27 | +1 | -5 | 460 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Voilà | normal | 11 | 3 | 23 | 36 | LA+64 | -9 | 740 | mid | string only; special-cancel; launch |
| c5H | 5H | Mark knee | normal | 8 | 3 | 21 | 31 | 0 | -6 | 780 | mid | close (<= 90 cm); chains to 5HH; special-cancel |
| f5H | 5H | Long arm sweep | normal | 14 | 4 | 23 | 40 | -2 | -9 | 870 | mid | special-cancel |
| 5HH | 5H | Mirror turn | normal | 10 | 3 | 25 | 37 | KD+47 | -11 | 690 | mid | string only; special-cancel; down |
| 2L | 2L | Low palm | normal | 4 | 2 | 8 | 13 | +3 | 0 | 230 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low palm again | normal | 5 | 2 | 9 | 15 | +3 | -1 | 230 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Stretch kick | normal | 7 | 3 | 16 | 25 | -1 | -5 | 460 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Second kick | normal | 9 | 3 | 17 | 28 | 0 | -5 | 410 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Up the sleeve | normal | 12 | 3 | 25 | 39 | LA+65 | -12 | 690 | mid | string only; special-cancel; launch |
| 2H | 2H | Rug pull | normal | 10 | 3 | 25 | 37 | KD+37 | -13 | 780 | low | special-cancel; down |
| dL | 5L | Cut in | command | 7 | 3 | 13 | 22 | +1 | -3 | 370 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Barge | command | 9 | 3 | 16 | 27 | +1 | -4 | 550 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Make way | command | 11 | 4 | 21 | 35 | WS+40 | -8 | 830 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air palm | air | 5 | 8 | 9 | 21 | +10 | +6 | 320 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air palm twice | air | 5 | 5 | 11 | 20 | +10 | +6 | 280 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air knee | air | 7 | 5 | 13 | 24 | +13 | +9 | 510 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air twirl | air | 7 | 4 | 13 | 23 | KD+58 | +7 | 410 | overhead | string only; down |
| j.H | j.H | Long drop | air | 9 | 6 | 15 | 29 | +16 | +11 | 780 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Long drop again | air | 9 | 4 | 15 | 27 | GB+70 | +6 | 550 | overhead | string only; bounce |
| j.2M | j.2M | Stretch stomp | air | 7 | 10 | 11 | 27 | +10 | +6 | 460 | overhead | chains to j.H |
| j.4H | j.4H | Behind you | air | 10 | 5 | 15 | 29 | +15 | +10 | 740 | overhead |  |
| j.6M | j.6M | Coat spin | air | 8 | 8 | 13 | 28 | +12 | +8 | 270+330 | overhead | special-cancel |
| 6L | 6L | Flourish | command | 10 | 2 | 11 | 22 | +3 | 0 | 350 | high | chains to 6LL |
| 6LL | 6L | Flourish and cut | command | 8 | 2 | 14 | 23 | +2 | -3 | 330 | mid | string only; special-cancel |
| 4L | 4L | Coin flick | command | 6 | 4 | 12 | 21 | 0 | -4 | 290 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Coin toss | command | 7 | 3 | 14 | 23 | +2 | -5 | 280 | high | string only; special-cancel |
| 3L | 3L | Trip wire | command | 7 | 2 | 11 | 19 | +1 | -2 | 260 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Trip and switch | command | 8 | 3 | 13 | 23 | +1 | -4 | 290 | mid | string only; special-cancel |
| 6M | 6M | Hat trick | command | 21 | 3 | 15 | 38 | +1 | -3 | 600 | overhead | chains to 6MM |
| 6MM | 6M | Hat down | command | 11 | 3 | 19 | 32 | KD+50 | -7 | 510 | mid | string only; special-cancel; down |
| 4M | 4M | Scale guard | command | 11 | 3 | 19 | 32 | -1 | -7 | 550 | mid | armour 1 hit 3-11; chains to 6H; special-cancel |
| 3M | 3M | Card slide | command | 10 | 3 | 18 | 30 | 0 | -6 | 460 | low | special-cancel |
| 6H | 6H | Barge in | command | 17 | 3 | 21 | 40 | WS+41 | -7 | 920 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Shove off | command | 13 | 4 | 23 | 39 | KD+45 | -12 | 640 | mid | string only; down |
| 4H | 4H | Reach up | command | 10 | 5 | 22 | 36 | -4 | -10 | 780 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Reach higher | command | 11 | 3 | 25 | 38 | LA+58 | -13 | 600 | high | string only; special-cancel; launch |
| 3H | 3H | Upsy-daisy | command | 11 | 3 | 26 | 39 | LA+64 | -13 | 740 | mid | special-cancel; launch |
| 1H | 1H | Rug sweep | command | 16 | 4 | 28 | 47 | HKD+53 | -17 | 830 | low | hard |
| j.2H | j.2H | Drop the act | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 740 | overhead | bounce |
| 236L | 236L | Long arm | special | 12 | 4 | 21 | 36 | 0 | -9 | 750 | mid |  |
| 236M | 236M | Long arm | special | 14 | 4 | 23 | 40 | -2 | -11 | 800 | mid |  |
| 236H | 236H | Long arm | special | 16 | 4 | 25 | 44 | WS+36 | -13 | 850 | mid | wallsplat |
| 236LM | 236LM | Long arm, oath | oath | 11 | 16 | 22 | 48 | WS+41 | -8 | 350+350+550 | mid | 1 bar; wallsplat |
| 214L | 214L | Ripple | special | 13 | 2 | 22 | 36 | -1 | -9 | 260 | mid | projectile |
| 214M | 214M | Ripple | special | 14 | 2 | 22 | 37 | -1 | -9 | 260 | mid | projectile |
| 214H | 214H | Ripple | special | 15 | 2 | 22 | 38 | -1 | -9 | 260 | mid | projectile |
| 214LM | 214LM | Ripple, oath | oath | 11 | 2 | 20 | 32 | -1 | -7 | 220 | mid | 1 bar; projectile |
| 623L | 623L | Rising stretch | special | 7 | 8 | 29 | 43 | LA+49 | -18 | 950 | mid | strike invuln 1-5; launch |
| 623M | 623M | Rising stretch | special | 8 | 8 | 32 | 47 | LA+50 | -21 | 1050 | mid | strike invuln 1-7; launch |
| 623H | 623H | Rising stretch | special | 9 | 8 | 35 | 51 | LA+50 | -24 | 1150 | mid | all invuln 1-8; launch |
| 623MH | 623MH | Rising stretch, oath | oath | 6 | 14 | 34 | 53 | LA+56 | -29 | 600+800 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Palmed card | special | 9 | 3 | 16 | 27 | +2 | -4 | 550 | mid | needs copies <= 0 |
| 22M | 22M | Palmed card | special | 11 | 3 | 18 | 31 | 0 | -6 | 600 | mid | needs copies <= 0 |
| 22H | 22H | Palmed card | special | 13 | 3 | 20 | 35 | -2 | -8 | 650 | mid | needs copies <= 0 |
| 22LM | 22LM | Palmed card, oath | oath | 8 | 3 | 18 | 28 | LA+65 | -6 | 800 | mid | needs copies <= 0; 1 bar; launch |
| 22L.c | 22L | Encore | special | 11 | 4 | 20 | 34 | -1 | -7 | 600 | mid | needs copies >= 1, spends 1 |
| 22M.c | 22M | Encore | special | 11 | 4 | 20 | 34 | -1 | -7 | 650 | mid | needs copies >= 1, spends 1 |
| 22H.c | 22H | Encore | special | 11 | 4 | 20 | 34 | -1 | -7 | 700 | mid | needs copies >= 1, spends 1 |
| 22LM.c | 22LM | Encore, oath | oath | 9 | 4 | 20 | 32 | -1 | -7 | 900 | mid | needs copies >= 1, spends 1; 1 bar |
| 41236L | 41236L | The mark | special | 7 | 2 | 40 | 48 | KD+74 | - | 1200 | throw | no escape; down |
| 41236M | 41236M | The mark | special | 9 | 2 | 40 | 50 | KD+74 | - | 1300 | throw | no escape; down |
| 41236H | 41236H | The mark | special | 11 | 2 | 40 | 52 | KD+74 | - | 1400 | throw | no escape; down |
| 41236LM | 41236LM | The mark, oath | oath | 6 | 2 | 40 | 47 | KD+98 | - | 1800 | throw | 1 bar; strike invuln 1-6; no escape; hard |
| 63214L | 63214L | Stretch drop | special | 23 | 3 | 18 | 43 | 0 | -5 | 700 | overhead |  |
| 63214M | 63214M | Stretch drop | special | 26 | 3 | 20 | 48 | -2 | -7 | 750 | overhead |  |
| 63214H | 63214H | Stretch drop | special | 29 | 3 | 22 | 53 | GB+54 | -9 | 800 | overhead | bounce |
| 63214LM | 63214LM | Stretch drop, oath | oath | 19 | 8 | 20 | 46 | GB+56 | -4 | 600+600 | overhead/mid | 1 bar; bounce |
| 236236H | 236236H | Hall of mirrors | super | 8 | 37 | 34 | 78 | HKD+65 | -45 | 260+260+260+260+260+260+260+260+1450 | mid | 4 bars; all invuln 1-10; hard |
| T | T | Mirror | trait | 5 | 20 | 10 | 34 | - | - | - | - |  |
| 2T | 2T | Quick change | trait | 19 | 1 | 10 | 29 | - | - | - | - |  |
| IX | IX | Understudy vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Pickpocket | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1150 | throw | escape 7; down |
| 4X | 4X | Switcheroo | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1150 | throw | escape 7; down |

### Ninefold (`ninefold`), health 9800, 77 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Short push | normal | 5 | 2 | 8 | 14 | +4 | +1 | 260 | high | close (<= 78 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Fingertip push | normal | 6 | 3 | 9 | 17 | +2 | -1 | 260 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second push | normal | 6 | 2 | 10 | 17 | +3 | -1 | 260 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Mind shove | normal | 7 | 3 | 19 | 28 | KD+50 | -6 | 400 | mid | string only; special-cancel; down |
| c5M | 5M | Close drift | normal | 6 | 3 | 14 | 22 | +2 | -1 | 480 | mid | close (<= 78 cm); chains to 5MM, c5H, f5H, 2H, 3H, 4M; special-cancel |
| f5M | 5M | Reaching drift | normal | 9 | 3 | 16 | 27 | 0 | -4 | 530 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Drift again | normal | 8 | 3 | 17 | 27 | +1 | -4 | 440 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Lift off | normal | 11 | 3 | 23 | 36 | LA+64 | -8 | 700 | mid | string only; special-cancel; launch |
| c5H | 5H | Held palm | normal | 8 | 3 | 21 | 31 | 0 | -5 | 750 | mid | close (<= 83 cm); chains to 5HH; special-cancel |
| f5H | 5H | Orbiting plate | normal | 13 | 4 | 22 | 38 | -1 | -7 | 840 | mid | special-cancel |
| 5HH | 5H | Plate comes round | normal | 10 | 3 | 25 | 37 | KD+47 | -10 | 660 | mid | string only; special-cancel; down |
| 2L | 2L | Low tap | normal | 5 | 2 | 8 | 14 | +3 | 0 | 220 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low tap twice | normal | 6 | 2 | 9 | 16 | +3 | -1 | 220 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Sliding push | normal | 7 | 3 | 16 | 25 | -1 | -4 | 440 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Rising drift | normal | 9 | 3 | 17 | 28 | 0 | -4 | 400 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Upward lift | normal | 12 | 3 | 25 | 39 | LA+65 | -11 | 660 | mid | string only; special-cancel; launch |
| 2H | 2H | Floor sweep | normal | 10 | 3 | 25 | 37 | KD+37 | -12 | 750 | low | special-cancel; down |
| dL | 5L | Glide in | command | 7 | 3 | 13 | 22 | +1 | -2 | 350 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Drifting knee | command | 9 | 3 | 16 | 27 | +1 | -3 | 530 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Pushed ahead | command | 11 | 4 | 21 | 35 | WS+40 | -7 | 790 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Floating knee | air | 5 | 8 | 9 | 21 | +10 | +7 | 310 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Floating knee twice | air | 5 | 5 | 11 | 20 | +10 | +7 | 260 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Still elbow | air | 7 | 5 | 13 | 24 | +13 | +10 | 480 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Still push | air | 7 | 4 | 13 | 23 | KD+58 | +8 | 400 | overhead | string only; down |
| j.H | j.H | Pressing palm | air | 9 | 6 | 15 | 29 | +16 | +12 | 750 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Pressing down | air | 9 | 4 | 15 | 27 | GB+70 | +7 | 530 | overhead | string only; bounce |
| j.2M | j.2M | Sinking knee | air | 7 | 10 | 11 | 27 | +10 | +7 | 440 | overhead | chains to j.H |
| j.4H | j.4H | Behind you, sorry | air | 10 | 5 | 15 | 29 | +15 | +11 | 700 | overhead |  |
| j.6M | j.6M | Orbit spin | air | 8 | 8 | 13 | 28 | +12 | +9 | 260+310 | overhead | special-cancel |
| 6L | 6L | Two-finger flick | command | 9 | 2 | 12 | 22 | +2 | -1 | 330 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Flick and drop | command | 10 | 2 | 14 | 25 | +2 | -3 | 330 | mid | string only; special-cancel |
| 4L | 4L | Raised hand | command | 7 | 4 | 12 | 22 | 0 | -4 | 310 | high | special-cancel |
| 3L | 3L | Ankle nudge | command | 7 | 2 | 11 | 19 | +1 | -2 | 260 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Nudge and lift | command | 9 | 3 | 13 | 24 | +1 | -4 | 310 | mid | string only; special-cancel |
| 6M | 6M | Falling plate | command | 21 | 3 | 14 | 37 | +2 | -2 | 640 | overhead | special-cancel |
| 4M | 4M | Push and pull | command | 8 | 9 | 15 | 31 | 0 | -4 | 280+330 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Let go | command | 10 | 3 | 18 | 30 | KD+51 | -8 | 430 | mid | string only; special-cancel; down |
| 3M | 3M | Drift low | command | 11 | 3 | 18 | 31 | 0 | -6 | 500 | low | special-cancel |
| 6H | 6H | Plate shove | command | 17 | 3 | 21 | 40 | WS+41 | -7 | 940 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Plate folds over | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 660 | mid | string only; down |
| 4H | 4H | Up and away | command | 11 | 5 | 21 | 36 | -3 | -9 | 800 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Further up | command | 12 | 3 | 24 | 38 | LA+59 | -12 | 620 | high | string only; special-cancel; launch |
| 3H | 3H | Levity | command | 12 | 3 | 25 | 39 | LA+65 | -12 | 740 | mid | special-cancel; launch |
| 1H | 1H | Floor pulled away | command | 17 | 4 | 27 | 47 | HKD+54 | -16 | 840 | low | hard |
| j.2H | j.2H | Dropped weight | air | 13 | 20 | 4 | 36 | GB+64 | 0 | 780 | overhead | bounce |
| j.8H | j.8H | Overhead orbit | air | 10 | 5 | 15 | 29 | +13 | +8 | 680 | mid |  |
| 236L | 236L | Survey plate | special | 13 | 2 | 20 | 34 | +3 | -3 | 600 | mid | projectile |
| 236M | 236M | Survey plate | special | 14 | 2 | 21 | 36 | +2 | -4 | 600 | mid | projectile |
| 236H | 236H | Survey plate | special | 15 | 2 | 22 | 38 | +1 | -5 | 600 | mid | projectile |
| 236LM | 236LM | Survey plate, oath | oath | 12 | 2 | 20 | 33 | LA+61 | -3 | 450 | mid | 1 bar; projectile; launch |
| 214L | 214L | Far hold | special | 15 | 2 | 22 | 38 | LA+59 | -7 | 650 | mid | projectile; launch |
| 214M | 214M | Far hold | special | 17 | 2 | 22 | 40 | LA+59 | -7 | 650 | mid | projectile; launch |
| 214H | 214H | Far hold | special | 19 | 2 | 22 | 42 | LA+59 | -7 | 650 | mid | projectile; launch |
| 214LM | 214LM | Far hold, oath | oath | 14 | 2 | 22 | 37 | LA+66 | -5 | 450 x2 | mid | 1 bar; projectile; launch |
| 623L | 623L | Foresight | special | 6 | 5 | 30 | 40 | LA+44 | -16 | 650 | mid | strike invuln 1-5; launch |
| 623M | 623M | Foresight | special | 7 | 5 | 33 | 44 | LA+45 | -19 | 750 | mid | all invuln 1-6; launch |
| 623H | 623H | Foresight | special | 8 | 5 | 36 | 48 | LA+45 | -22 | 850 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Foresight, oath | oath | 5 | 12 | 32 | 48 | LA+53 | -25 | 500+650 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Still point | special | 15 | 2 | 18 | 34 | +1 | -3 | 500 | mid | projectile |
| 22M | 22M | Still point | special | 15 | 2 | 18 | 34 | +1 | -3 | 500 | mid | projectile |
| 22H | 22H | Still point | special | 15 | 2 | 18 | 34 | +1 | -3 | 500 | mid | projectile |
| 22LM | 22LM | Still point, oath | oath | 13 | 2 | 18 | 32 | LA+66 | -1 | 400 x2 | mid | 1 bar; projectile; launch |
| 421L | 421L | Parallax step | special | 15 | 3 | 18 | 35 | 0 | -6 | 500 | mid | all invuln 1-10 |
| 421M | 421M | Parallax step | special | 15 | 3 | 20 | 37 | -2 | -8 | 550 | low | all invuln 1-10 |
| 421H | 421H | Parallax step | special | 22 | 4 | 20 | 45 | -1 | -7 | 650 | overhead | all invuln 1-12 |
| 421LM | 421LM | Parallax step, oath | oath | 15 | 6 | 18 | 38 | GB+58 | -2 | 400+500 | low/overhead | 1 bar; all invuln 1-12; bounce |
| 41236L | 41236L | Drawn in | special | 14 | 3 | 24 | 40 | 0 | -12 | 450 | low |  |
| 41236M | 41236M | Drawn in | special | 16 | 3 | 24 | 42 | 0 | -12 | 450 | low |  |
| 41236H | 41236H | Drawn in | special | 18 | 3 | 24 | 44 | 0 | -12 | 450 | low |  |
| 41236LM | 41236LM | Drawn in, oath | oath | 13 | 6 | 22 | 40 | LA+66 | -11 | 350+550 | low/mid | 1 bar; launch |
| 236236H | 236236H | The ninth beat | super | 10 | 31 | 34 | 74 | HKD+74 | -14 | 380+380+380+380+380+380+1300 | mid | 4 bars; all invuln 1-12; hard |
| 214214H | 214214H | Nine moments | super | 8 | 34 | 24 | 65 | HKD+84 | -31 | 500+250+250+250+250+250+250+250+1300 | mid/unblockable | 4 bars; all invuln 1-10; hard |
| T | T | Leave an echo | trait | 11 | 1 | 12 | 23 | - | - | - | - |  |
| 2T | 2T | Catch up | trait | 5 | 1 | 14 | 19 | - | - | - | - | needs echo >= 1, spends 1; all invuln 1-10; special-cancel |
| IX | IX | Nine-beat vow | vow | 16 | 3 | 22 | 40 | +6 | -10 | 200 | mid |  |
| X | X | Lift and drop | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1100 | throw | escape 7; down |
| 4X | 4X | Turned round | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1100 | throw | escape 7; down |

### Ossuary (`ossuary`), health 10000, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Hook jab | normal | 5 | 2 | 9 | 15 | +3 | 0 | 320 | high | close (<= 86 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long hook | normal | 6 | 3 | 10 | 18 | +1 | -2 | 320 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second hook | normal | 6 | 2 | 11 | 18 | +2 | -2 | 320 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Drag down | normal | 8 | 3 | 19 | 29 | KD+50 | -7 | 470 | mid | string only; special-cancel; down |
| c5M | 5M | Diver's elbow | normal | 7 | 3 | 14 | 23 | +2 | -2 | 580 | mid | close (<= 86 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Claw reach | normal | 10 | 3 | 17 | 29 | -1 | -6 | 630 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Rake | normal | 9 | 3 | 17 | 28 | +1 | -5 | 530 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Surface hook | normal | 12 | 3 | 23 | 37 | LA+64 | -9 | 840 | mid | string only; special-cancel; launch |
| c5H | 5H | Anchor drop | normal | 9 | 3 | 21 | 32 | 0 | -6 | 890 | mid | close (<= 92 cm); chains to 5HH; special-cancel |
| f5H | 5H | Wide rake | normal | 14 | 4 | 22 | 39 | -1 | -8 | 1000 | mid | special-cancel |
| 5HH | 5H | Haul over | normal | 11 | 3 | 25 | 38 | KD+47 | -11 | 790 | mid | string only; special-cancel; down |
| 2L | 2L | Silt jab | normal | 5 | 2 | 9 | 15 | +2 | -1 | 260 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Silt again | normal | 6 | 2 | 10 | 17 | +2 | -2 | 260 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Low rake | normal | 8 | 3 | 16 | 26 | -1 | -5 | 530 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Rising rake | normal | 10 | 3 | 17 | 29 | 0 | -5 | 470 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Up from under | normal | 13 | 3 | 25 | 40 | LA+65 | -12 | 790 | mid | string only; special-cancel; launch |
| 2H | 2H | Dredge sweep | normal | 11 | 3 | 25 | 38 | KD+37 | -13 | 890 | low | special-cancel; down |
| dL | 5L | Wade in | command | 8 | 3 | 13 | 23 | +1 | -3 | 420 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Wading knee | command | 10 | 3 | 16 | 28 | +1 | -4 | 630 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Undertow charge | command | 12 | 4 | 21 | 36 | WS+40 | -8 | 950 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Drop knee | air | 6 | 8 | 9 | 22 | +10 | +6 | 370 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Drop knee twice | air | 6 | 5 | 11 | 21 | +10 | +6 | 320 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Falling elbow | air | 8 | 5 | 13 | 25 | +13 | +9 | 580 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Falling turn | air | 8 | 4 | 13 | 24 | KD+58 | +7 | 470 | overhead | string only; down |
| j.H | j.H | Claws down | air | 10 | 6 | 15 | 30 | +16 | +11 | 890 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Claws again | air | 10 | 4 | 15 | 28 | GB+70 | +6 | 630 | overhead | string only; bounce |
| j.2M | j.2M | Sinking knee | air | 8 | 10 | 11 | 28 | +10 | +6 | 530 | overhead | chains to j.H |
| j.4H | j.4H | Back rake | air | 11 | 5 | 15 | 30 | +15 | +10 | 840 | overhead |  |
| j.6M | j.6M | Spinning claws | air | 9 | 8 | 13 | 29 | +12 | +8 | 310+370 | overhead | special-cancel |
| 6L | 6L | Bone flick | command | 11 | 2 | 12 | 24 | +2 | -1 | 360 | high | chains to 6LL |
| 6LL | 6L | Flick and hook | command | 9 | 2 | 15 | 25 | +1 | -4 | 380 | mid | string only; special-cancel |
| 4L | 4L | Gaff up | command | 7 | 4 | 13 | 23 | -1 | -5 | 340 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Gaff and lift | command | 8 | 3 | 15 | 25 | +1 | -6 | 320 | high | string only; special-cancel |
| 3L | 3L | Ankle rake | command | 8 | 2 | 12 | 21 | 0 | -3 | 290 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Rake and rise | command | 9 | 3 | 14 | 25 | 0 | -5 | 340 | mid | string only; special-cancel |
| 6M | 6M | Dropping claw | command | 22 | 3 | 15 | 39 | +1 | -3 | 680 | overhead | chains to 6MM |
| 6MM | 6M | Pin them | command | 12 | 3 | 19 | 33 | KD+50 | -7 | 580 | mid | string only; special-cancel; down |
| 4M | 4M | Take it | command | 12 | 3 | 19 | 33 | -1 | -7 | 630 | mid | armour 1 hit 3-12; chains to 6H; special-cancel |
| 3M | 3M | Silt slide | command | 11 | 3 | 18 | 31 | 0 | -6 | 530 | low | special-cancel |
| 6H | 6H | Shoulder through | command | 18 | 3 | 21 | 41 | WS+41 | -7 | 1050 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Throw them off | command | 14 | 4 | 23 | 40 | KD+45 | -12 | 740 | mid | string only; down |
| 4H | 4H | Rising claws | command | 11 | 5 | 22 | 37 | -4 | -10 | 890 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Hoisted | command | 12 | 3 | 25 | 39 | LA+58 | -13 | 680 | high | string only; special-cancel; launch |
| 3H | 3H | Wake up | command | 12 | 3 | 26 | 40 | LA+64 | -13 | 840 | mid | special-cancel; launch |
| 1H | 1H | Dredge drag | command | 17 | 4 | 28 | 48 | HKD+53 | -17 | 950 | low | hard |
| j.2H | j.2H | Sinker | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 840 | overhead | bounce |
| 236L | 236L | Dredge hook | special | 12 | 8 | 21 | 40 | +1 | -7 | 450+400 | mid |  |
| 236M | 236M | Dredge hook | special | 14 | 8 | 21 | 42 | +1 | -7 | 450+450 | mid |  |
| 236H | 236H | Dredge hook | special | 16 | 8 | 21 | 44 | WS+41 | -7 | 450+500 | mid | wallsplat |
| 236LM | 236LM | Dredge hook, oath | oath | 11 | 14 | 20 | 44 | WS+44 | -17 | 450+400+600 | mid | 1 bar; armour 1 hit 1-12; wallsplat |
| 214L | 214L | Silt flurry | special | 9 | 17 | 12 | 37 | +2 | -4 | 130+130+130+280 | mid |  |
| 214M | 214M | Silt flurry | special | 11 | 21 | 13 | 44 | +2 | -5 | 130+130+130+130+300 | mid |  |
| 214H | 214H | Silt flurry | special | 13 | 25 | 24 | 61 | KD+43 | -16 | 130+130+130+130+130+320 | mid | down |
| 214LM | 214LM | Silt flurry, oath | oath | 8 | 29 | 22 | 58 | LA+63 | -12 | 130+130+130+130+130+130+420 | mid | 1 bar; strike invuln 1-8; launch |
| 623L | 623L | Surface | special | 6 | 8 | 28 | 41 | LA+50 | -17 | 950 | mid | strike invuln 1-5; launch |
| 623M | 623M | Surface | special | 7 | 8 | 31 | 45 | LA+51 | -20 | 1050 | mid | strike invuln 1-7; launch |
| 623H | 623H | Surface | special | 8 | 8 | 34 | 49 | LA+51 | -23 | 1150 | mid | all invuln 1-8; launch |
| 623MH | 623MH | Surface, oath | oath | 6 | 14 | 34 | 53 | LA+56 | -29 | 650+850 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Undertow drag | special | 13 | 4 | 24 | 40 | KD+40 | -12 | 700 | low | down |
| 22M | 22M | Undertow drag | special | 15 | 4 | 24 | 42 | KD+40 | -12 | 700 | low | down |
| 22H | 22H | Undertow drag | special | 17 | 4 | 24 | 44 | KD+40 | -12 | 700 | low | down |
| 22LM | 22LM | Undertow drag, oath | oath | 11 | 4 | 22 | 36 | LA+57 | -9 | 800 | low | 1 bar; launch |
| 41236L | 41236L | Haul | special | 7 | 2 | 42 | 50 | KD+102 | - | 1400 | throw | no escape; hard |
| 41236M | 41236M | Haul | special | 9 | 2 | 42 | 52 | KD+102 | - | 1550 | throw | no escape; hard |
| 41236H | 41236H | Haul | special | 11 | 2 | 42 | 54 | KD+102 | - | 1700 | throw | no escape; hard |
| 41236LM | 41236LM | Haul, oath | oath | 6 | 2 | 40 | 47 | KD+105 | - | 2100 | throw | 1 bar; strike invuln 1-6; no escape; hard |
| 63214L | 63214L | Wake | special | 19 | 3 | 16 | 37 | +2 | -3 | 700 | overhead | throw invuln 3-14 |
| 63214M | 63214M | Wake | special | 23 | 3 | 16 | 41 | +2 | -3 | 750 | overhead | throw invuln 3-18 |
| 63214H | 63214H | Wake | special | 27 | 3 | 16 | 45 | +2 | -3 | 800 | overhead | throw invuln 3-22 |
| 63214LM | 63214LM | Wake, oath | oath | 17 | 6 | 18 | 40 | GB+59 | -1 | 600+650 | overhead/mid | 1 bar; bounce |
| 236236H | 236236H | Requiem | super | 8 | 34 | 34 | 75 | HKD+69 | -43 | 450+450+450+450+500+1300 | mid | 4 bars; all invuln 1-12; hard |
| T | T | Let it close | trait | 5 | 90 | 12 | 106 | - | - | - | - |  |
| 2T | 2T | Going under | trait | 7 | 1 | 20 | 27 | - | - | - | - | needs frenzy >= 1000, spends 1000; all invuln 1-26 |
| IX | IX | Vigil vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Into the water | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1250 | throw | escape 7; down |
| 4X | 4X | Drag under | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1250 | throw | escape 7; down |

### Paper Tiger (`paper_tiger`), health 9800, 77 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Cheap shot | normal | 4 | 2 | 8 | 13 | +4 | +1 | 260 | high | close (<= 71 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Sucker jab | normal | 5 | 3 | 9 | 16 | +2 | -1 | 260 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Another one | normal | 5 | 2 | 10 | 16 | +3 | -1 | 260 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Ta-da | normal | 6 | 3 | 19 | 27 | KD+50 | -7 | 380 | mid | string only; special-cancel; down |
| c5M | 5M | Elbow nudge | normal | 5 | 3 | 14 | 21 | +3 | -2 | 470 | mid | close (<= 71 cm); chains to 5MM, c5H, f5H, 2H, 3H, 4M; special-cancel |
| f5M | 5M | Long poke | normal | 7 | 3 | 16 | 25 | +1 | -5 | 510 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Poke again | normal | 7 | 3 | 17 | 26 | +2 | -5 | 430 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Pop goes | normal | 10 | 3 | 23 | 35 | LA+64 | -9 | 680 | mid | string only; special-cancel; launch |
| c5H | 5H | Bonk | normal | 7 | 3 | 21 | 30 | +1 | -6 | 720 | mid | close (<= 76 cm); chains to 5HH; special-cancel |
| f5H | 5H | Wide swing | normal | 11 | 4 | 21 | 35 | +1 | -7 | 810 | mid | special-cancel |
| 5HH | 5H | Second bonk | normal | 9 | 3 | 25 | 36 | KD+47 | -11 | 640 | mid | string only; special-cancel; down |
| 2L | 2L | Toe stomp | normal | 4 | 2 | 8 | 13 | +3 | 0 | 210 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Toe stomp twice | normal | 5 | 2 | 9 | 15 | +3 | -1 | 210 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Shin kick | normal | 6 | 3 | 16 | 24 | 0 | -5 | 430 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Up you get | normal | 8 | 3 | 17 | 27 | +1 | -5 | 380 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Rising giggle | normal | 11 | 3 | 25 | 38 | LA+65 | -12 | 640 | mid | string only; special-cancel; launch |
| 2H | 2H | Banana sweep | normal | 9 | 3 | 25 | 36 | KD+37 | -13 | 720 | low | special-cancel; down |
| dL | 5L | Skip in | command | 6 | 3 | 13 | 21 | +2 | -3 | 340 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Skipping knee | command | 8 | 3 | 16 | 26 | +2 | -4 | 510 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Cannonball | command | 10 | 4 | 21 | 34 | WS+40 | -8 | 770 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Hop knee | air | 4 | 8 | 9 | 20 | +11 | +6 | 300 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Hop knee twice | air | 4 | 5 | 11 | 19 | +11 | +6 | 260 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Flailing elbow | air | 6 | 5 | 13 | 23 | +14 | +9 | 470 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Flail and turn | air | 6 | 4 | 13 | 22 | KD+58 | +7 | 380 | overhead | string only; down |
| j.H | j.H | Pratfall | air | 8 | 6 | 15 | 28 | +17 | +11 | 720 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Second pratfall | air | 8 | 4 | 15 | 26 | GB+70 | +6 | 510 | overhead | string only; bounce |
| j.2M | j.2M | Dropping knee | air | 6 | 10 | 11 | 26 | +11 | +6 | 430 | overhead | chains to j.H |
| j.4H | j.4H | Behind you! | air | 9 | 5 | 15 | 28 | +16 | +10 | 680 | overhead |  |
| j.6M | j.6M | Pinwheel | air | 7 | 8 | 13 | 27 | +13 | +8 | 250+300 | overhead | special-cancel |
| 6L | 6L | Sleight | command | 7 | 2 | 11 | 19 | +2 | -1 | 300 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Sleight twice | command | 7 | 2 | 13 | 21 | +2 | -3 | 300 | mid | string only; special-cancel |
| 4L | 4L | Yo-yo up | command | 6 | 5 | 11 | 21 | -1 | -4 | 280 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Yo-yo snap | command | 7 | 3 | 13 | 22 | +2 | -4 | 280 | high | string only; special-cancel |
| 3L | 3L | Shoelace trip | command | 6 | 2 | 10 | 17 | +2 | -1 | 240 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Trip and rise | command | 7 | 3 | 13 | 22 | +1 | -4 | 300 | mid | string only; special-cancel |
| 6M | 6M | Rubber chicken | command | 18 | 3 | 13 | 33 | +2 | -2 | 580 | overhead | chains to 6MM |
| 6MM | 6M | Chicken again | command | 10 | 3 | 18 | 30 | KD+51 | -6 | 480 | mid | string only; special-cancel; down |
| 4M | 4M | Double take | command | 7 | 8 | 15 | 29 | +1 | -3 | 260+300 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Triple take | command | 9 | 3 | 18 | 29 | +1 | -8 | 420 | mid | string only; special-cancel |
| 3M | 3M | Banana slide | command | 10 | 6 | 15 | 30 | KD+47 | -7 | 480 | low | special-cancel; down |
| 6H | 6H | Cream pie | command | 15 | 3 | 20 | 37 | WS+42 | -6 | 880 | mid | special-cancel; wallsplat |
| 4H | 4H | Balloon pop | command | 9 | 4 | 20 | 32 | -1 | -7 | 760 | high | special-cancel |
| 3H | 3H | Jack-up | command | 10 | 3 | 24 | 36 | LA+66 | -11 | 720 | mid | special-cancel; launch |
| 1H | 1H | Rug pull | command | 14 | 4 | 26 | 43 | HKD+55 | -15 | 820 | low | hard |
| j.2H | j.2H | Anvil drop | air | 11 | 20 | 4 | 34 | GB+66 | +2 | 720 | overhead | bounce |
| j.8M | j.8M | Upward flail | air | 7 | 5 | 12 | 23 | +12 | +8 | 450 | mid |  |
| 236L | 236L | Party popper | special | 13 | 2 | 24 | 38 | -1 | -7 | 600 | mid | feint with T on frames 3-9; projectile |
| 236M | 236M | Party popper | special | 13 | 2 | 24 | 38 | -1 | -7 | 600 | mid | feint with T on frames 3-9; projectile |
| 236H | 236H | Party popper | special | 13 | 2 | 24 | 38 | -1 | -7 | 600 | mid | feint with T on frames 3-9; projectile |
| 236LM | 236LM | Party popper, oath | oath | 11 | 2 | 22 | 34 | LA+55 | -5 | 350 | mid | 1 bar; projectile; launch |
| 214L | 214L | Pratfall slide | special | 13 | 3 | 14 | 29 | 0 | -4 | 400 | mid | feint with T on frames 2-6; projectile invuln 3-12 |
| 214M | 214M | Pratfall slide | special | 16 | 3 | 20 | 38 | -2 | -8 | 550 | low | feint with T on frames 2-6; projectile invuln 3-15 |
| 214H | 214H | Pratfall slide | special | 19 | 3 | 22 | 43 | KD+50 | -10 | 650 | mid | feint with T on frames 2-6; projectile invuln 3-18; down |
| 214LM | 214LM | Pratfall slide, oath | oath | 13 | 12 | 16 | 40 | LA+65 | -2 | 350+450 | low/mid | 1 bar; projectile invuln 2-14; launch |
| 623L | 623L | Surprise box | special | 6 | 6 | 26 | 37 | LA+51 | -13 | 700 | mid | strike invuln 1-6; launch |
| 623M | 623M | Surprise box | special | 7 | 6 | 29 | 41 | LA+51 | -16 | 800 | mid | all invuln 1-8; launch |
| 623H | 623H | Surprise box | special | 8 | 6 | 32 | 45 | LA+52 | -19 | 900 | mid | all invuln 1-10; launch |
| 623MH | 623MH | Surprise box, oath | oath | 5 | 12 | 30 | 46 | LA+58 | -23 | 500+600 | mid | 1 bar; all invuln 1-14; launch |
| 41236L | 41236L | Streamer whip | special | 15 | 9 | 22 | 45 | -2 | -10 | 260+420 | mid | feint with T on frames 3-10 |
| 41236M | 41236M | Streamer whip | special | 17 | 9 | 22 | 47 | -2 | -10 | 260+420 | mid | feint with T on frames 3-10 |
| 41236H | 41236H | Streamer whip | special | 19 | 9 | 22 | 49 | -2 | -10 | 260+420 | mid/low | feint with T on frames 3-10 |
| 41236LM | 41236LM | Streamer whip, oath | oath | 13 | 14 | 20 | 46 | LA+59 | -5 | 300+300+450 | mid | 1 bar; launch |
| 22L | 22L | Giggle dust | special | 17 | 2 | 20 | 38 | -3 | -9 | 250 x3 | mid | projectile |
| 22M | 22M | Giggle dust | special | 17 | 2 | 20 | 38 | -3 | -9 | 250 x3 | mid | projectile |
| 22H | 22H | Giggle dust | special | 17 | 2 | 20 | 38 | -3 | -9 | 250 x3 | mid | projectile |
| 22LM | 22LM | Giggle dust, oath | oath | 15 | 2 | 18 | 34 | KD+48 | -7 | 300 x3 | mid | 1 bar; projectile; down |
| 63214L | 63214L | Gift wrap | special | 9 | 20 | 22 | 50 | KD+50 | -27 | 250+300+550 | mid | down |
| 63214M | 63214M | Gift wrap | special | 11 | 20 | 22 | 52 | KD+50 | -27 | 250+300+550 | mid | down |
| 63214H | 63214H | Gift wrap | special | 13 | 20 | 22 | 54 | KD+50 | -27 | 250+300+550 | mid | down |
| 63214LM | 63214LM | Gift wrap, oath | oath | 8 | 26 | 22 | 55 | HKD+78 | -33 | 300+300+300+700 | mid | 1 bar; hard |
| 236236H | 236236H | Party's over | super | 9 | 37 | 30 | 75 | HKD+82 | -10 | 380+380+380+380+380+380+1000 | mid | 4 bars; all invuln 1-12; hard |
| T | T | Send in a decoy | trait | 11 | 1 | 12 | 23 | - | - | - | - | needs props >= 1, spends 1 |
| 236T | 236T | Dud popper | trait | 13 | 2 | 14 | 28 | - | - | - | - | fake: looks like 236M, deals nothing; projectile |
| 2T | 2T | Switcheroo | trait | 4 | 1 | 6 | 10 | - | - | - | - | needs decoy >= 1; all invuln 1-6 |
| IX | IX | Pinky swear vow | vow | 14 | 3 | 22 | 38 | +6 | -10 | 200 | mid |  |
| X | X | Whoopee | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1100 | throw | escape 7; down |
| 4X | 4X | Switch places | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1100 | throw | escape 7; down |

### Redline (`redline`), health 9800, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Tap | normal | 3 | 2 | 8 | 12 | +4 | +1 | 260 | high | close (<= 69 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long tap | normal | 4 | 3 | 9 | 15 | +2 | -1 | 260 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Double tap | normal | 4 | 2 | 10 | 15 | +3 | -1 | 260 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Triple tap | normal | 6 | 3 | 17 | 25 | KD+52 | -5 | 380 | mid | string only; special-cancel; down |
| c5M | 5M | Elbow in | normal | 5 | 3 | 12 | 19 | +4 | 0 | 470 | mid | close (<= 69 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Straight line | normal | 7 | 3 | 14 | 23 | +2 | -3 | 510 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Shift up | normal | 7 | 3 | 15 | 24 | +3 | -3 | 430 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Top gear | normal | 10 | 3 | 21 | 33 | LA+66 | -7 | 680 | mid | string only; special-cancel; launch |
| c5H | 5H | Hairpin knee | normal | 7 | 3 | 19 | 28 | +2 | -4 | 720 | mid | close (<= 74 cm); chains to 5HH; special-cancel |
| f5H | 5H | Full lock | normal | 11 | 4 | 19 | 33 | +2 | -5 | 810 | mid | special-cancel |
| 5HH | 5H | Spin out | normal | 9 | 3 | 23 | 34 | KD+49 | -9 | 640 | mid | string only; special-cancel; down |
| 2L | 2L | Low tap | normal | 3 | 2 | 8 | 12 | +3 | 0 | 210 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low again | normal | 4 | 2 | 9 | 14 | +3 | -1 | 210 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Shin kick | normal | 6 | 3 | 14 | 22 | +1 | -3 | 430 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Kerb kick | normal | 8 | 3 | 15 | 25 | +2 | -3 | 380 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Launch knee | normal | 11 | 3 | 23 | 36 | LA+67 | -10 | 640 | mid | string only; special-cancel; launch |
| 2H | 2H | Grid sweep | normal | 9 | 3 | 23 | 34 | KD+39 | -11 | 720 | low | special-cancel; down |
| dL | 5L | Pass | command | 6 | 3 | 11 | 19 | +3 | -1 | 340 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Overtake | command | 8 | 3 | 14 | 24 | +3 | -2 | 510 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Slingshot | command | 10 | 4 | 19 | 32 | WS+42 | -6 | 770 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air tap | air | 4 | 8 | 7 | 18 | +10 | +6 | 300 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air tap twice | air | 4 | 5 | 9 | 17 | +10 | +6 | 260 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air elbow | air | 6 | 5 | 11 | 21 | +13 | +9 | 470 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air spin | air | 6 | 4 | 11 | 20 | KD+58 | +7 | 380 | overhead | string only; down |
| j.H | j.H | Dive kick | air | 8 | 6 | 13 | 26 | +16 | +11 | 720 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Second dive | air | 8 | 4 | 13 | 24 | GB+70 | +6 | 510 | overhead | string only; bounce |
| j.2M | j.2M | Drop knee | air | 6 | 10 | 9 | 24 | +10 | +6 | 430 | overhead | chains to j.H |
| j.4H | j.4H | Back flip kick | air | 9 | 5 | 13 | 26 | +15 | +10 | 680 | overhead |  |
| j.6M | j.6M | Corkscrew | air | 7 | 8 | 11 | 25 | +12 | +8 | 250+300 | overhead | special-cancel |
| 6L | 6L | Flick | command | 9 | 2 | 11 | 21 | +3 | 0 | 320 | high | chains to 6LL |
| 6LL | 6L | Flick and cross | command | 7 | 2 | 14 | 22 | +2 | -3 | 310 | mid | string only; special-cancel |
| 4L | 4L | Wheelie | command | 5 | 4 | 12 | 20 | 0 | -4 | 270 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Wheelie up | command | 6 | 3 | 14 | 22 | +2 | -5 | 260 | high | string only; special-cancel |
| 3L | 3L | Toe tap | command | 6 | 2 | 11 | 18 | +1 | -2 | 240 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Heel and toe | command | 7 | 3 | 13 | 22 | +1 | -4 | 270 | mid | string only; special-cancel |
| 6M | 6M | Speed bump | command | 20 | 3 | 13 | 35 | +3 | -1 | 550 | overhead | chains to 6MM |
| 6MM | 6M | Brake | command | 10 | 3 | 17 | 29 | KD+52 | -5 | 470 | mid | string only; special-cancel; down |
| 4M | 4M | Crash barrier | command | 10 | 3 | 17 | 29 | +1 | -5 | 510 | mid | armour 1 hit 3-10; chains to 6H; special-cancel |
| 3M | 3M | Gravel trap | command | 9 | 3 | 16 | 27 | +2 | -4 | 430 | low | special-cancel |
| 6H | 6H | Ram | command | 16 | 3 | 19 | 37 | WS+43 | -5 | 850 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Shunt | command | 12 | 4 | 21 | 36 | KD+47 | -10 | 600 | mid | string only; down |
| 4H | 4H | Ramp | command | 9 | 5 | 20 | 33 | -2 | -8 | 720 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Jump the ramp | command | 10 | 3 | 23 | 35 | LA+60 | -11 | 550 | high | string only; special-cancel; launch |
| 3H | 3H | Lift off | command | 10 | 3 | 24 | 36 | LA+66 | -11 | 680 | mid | special-cancel; launch |
| 1H | 1H | Spinout sweep | command | 15 | 4 | 26 | 44 | HKD+55 | -15 | 770 | low | hard |
| j.2H | j.2H | Hard landing | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 680 | overhead | bounce |
| 236L | 236L | Slipstream | special | 10 | 7 | 20 | 36 | +2 | -7 | 380+380 | mid |  |
| 236M | 236M | Slipstream | special | 12 | 7 | 20 | 38 | +2 | -7 | 380+420 | mid |  |
| 236H | 236H | Slipstream | special | 14 | 7 | 21 | 41 | WS+41 | -8 | 380+460 | mid | wallsplat |
| 236LM | 236LM | Slipstream, oath | oath | 9 | 14 | 18 | 40 | WS+48 | -16 | 300+300+300+550 | mid | 1 bar; strike invuln 1-6; wallsplat |
| 214L | 214L | Drift | special | 9 | 10 | 17 | 35 | +2 | -7 | 420+400 | low/mid |  |
| 214M | 214M | Drift | special | 11 | 10 | 17 | 37 | +2 | -7 | 420+440 | low/mid |  |
| 214H | 214H | Drift | special | 13 | 10 | 24 | 46 | KD+44 | -14 | 420+480 | low/mid | down |
| 214LM | 214LM | Drift, oath | oath | 9 | 14 | 22 | 44 | LA+65 | -21 | 400+350+600 | low/mid | 1 bar; launch |
| 623L | 623L | Apex | special | 5 | 7 | 26 | 37 | LA+53 | -14 | 850 | mid | strike invuln 1-4; launch |
| 623M | 623M | Apex | special | 6 | 7 | 29 | 41 | LA+54 | -17 | 950 | mid | strike invuln 1-6; launch |
| 623H | 623H | Apex | special | 7 | 7 | 32 | 45 | LA+54 | -20 | 1050 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Apex, oath | oath | 5 | 14 | 32 | 50 | LA+58 | -27 | 550+750 | mid | 1 bar; all invuln 1-11; launch |
| 22L | 22L | Nitrous | special | 17 | 3 | 15 | 34 | KD+47 | -2 | 650 | overhead | throw invuln 2-12; down |
| 22M | 22M | Nitrous | special | 20 | 3 | 15 | 37 | KD+47 | -2 | 700 | overhead | throw invuln 2-15; down |
| 22H | 22H | Nitrous | special | 23 | 3 | 15 | 40 | GB+61 | -2 | 750 | overhead | throw invuln 2-18; bounce |
| 22LM | 22LM | Nitrous, oath | oath | 14 | 6 | 16 | 35 | GB+61 | +1 | 500+550 | overhead/mid | 1 bar; bounce |
| 41236L | 41236L | Lap | special | 7 | 19 | 22 | 47 | KD+46 | -11 | 90+90+90+90+90+300 | mid | down |
| 41236M | 41236M | Lap | special | 8 | 22 | 23 | 52 | KD+45 | -12 | 90+90+90+90+90+90+330 | mid | down |
| 41236H | 41236H | Lap | special | 9 | 25 | 24 | 57 | KD+44 | -13 | 90+90+90+90+90+90+90+360 | mid | down |
| 41236LM | 41236LM | Lap, oath | oath | 6 | 31 | 24 | 60 | HKD+75 | -13 | 90+90+90+90+90+90+90+90+90+500 | mid | 1 bar; hard |
| 63214L | 63214L | Hot rubber | special | 15 | 2 | 24 | 40 | +1 | -9 | 650 | low | projectile |
| 63214M | 63214M | Hot rubber | special | 16 | 2 | 24 | 41 | +1 | -9 | 650 | low | projectile |
| 63214H | 63214H | Hot rubber | special | 17 | 2 | 24 | 42 | +1 | -9 | 650 | low | projectile |
| 63214LM | 63214LM | Hot rubber, oath | oath | 13 | 2 | 20 | 34 | LA+61 | -5 | 450 x2 | low | 1 bar; projectile; launch |
| 236236H | 236236H | Pit lane | super | 8 | 38 | 30 | 75 | HKD+70 | -43 | 300+300+300+300+300+300+300+300+300+1400 | mid | 4 bars; all invuln 1-10; hard |
| T | T | Rev it | trait | 5 | 1 | 14 | 19 | - | - | - | - |  |
| 2T | 2T | Pit stop | trait | 7 | 3 | 20 | 29 | - | - | - | - | needs heat >= 200 |
| IX | IX | Grid vow | vow | 13 | 3 | 22 | 37 | +6 | -10 | 200 | mid |  |
| X | X | Burnout | throw | 5 | 2 | 22 | 28 | KD+71 | - | 1150 | throw | escape 7; down |
| 4X | 4X | Hairpin | throw | 5 | 2 | 22 | 28 | KD+71 | - | 1150 | throw | escape 7; down |

### Sable Choir (`sable_choir`), health 10200, 77 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Bracer jab | normal | 5 | 2 | 8 | 14 | +4 | +2 | 290 | high | close (<= 90 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Spear tip | normal | 6 | 3 | 9 | 17 | +2 | 0 | 290 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Butt of the spear | normal | 6 | 2 | 10 | 17 | +3 | 0 | 290 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Haft across | normal | 8 | 3 | 18 | 28 | KD+51 | -6 | 430 | mid | string only; special-cancel; down |
| c5M | 5M | Rampart knee | normal | 7 | 3 | 13 | 22 | +3 | -1 | 530 | mid | close (<= 90 cm); chains to 5MM, c5H, f5H, 2H, 3H, 4M; special-cancel |
| f5M | 5M | Long thrust | normal | 9 | 3 | 16 | 27 | 0 | -5 | 580 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Thrust again | normal | 9 | 3 | 16 | 27 | +2 | -4 | 480 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Spear lift | normal | 12 | 3 | 22 | 36 | LA+65 | -8 | 770 | mid | string only; special-cancel; launch |
| c5H | 5H | Haft hammer | normal | 9 | 3 | 20 | 31 | +1 | -5 | 820 | mid | close (<= 96 cm); chains to 5HH; special-cancel |
| f5H | 5H | Full reach | normal | 13 | 4 | 21 | 37 | 0 | -7 | 910 | mid | special-cancel |
| 5HH | 5H | Spinning haft | normal | 11 | 3 | 24 | 37 | KD+48 | -10 | 720 | mid | string only; special-cancel; down |
| 2L | 2L | Low spear tip | normal | 5 | 2 | 8 | 14 | +3 | +1 | 240 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low tip twice | normal | 6 | 2 | 9 | 16 | +3 | 0 | 240 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Spear along the floor | normal | 9 | 3 | 16 | 27 | -1 | -5 | 480 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Rising haft | normal | 10 | 3 | 16 | 28 | +1 | -4 | 430 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Upward spear | normal | 13 | 3 | 24 | 39 | LA+66 | -11 | 720 | mid | string only; special-cancel; launch |
| 2H | 2H | Ankle sweep | normal | 11 | 3 | 24 | 37 | KD+38 | -12 | 820 | low | special-cancel; down |
| dL | 5L | Advancing tip | command | 8 | 3 | 12 | 22 | +2 | -2 | 380 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Advancing knee | command | 10 | 3 | 15 | 27 | +2 | -3 | 580 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Rampart shoulder | command | 12 | 4 | 20 | 35 | WS+41 | -7 | 860 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Skirt knee | air | 6 | 8 | 8 | 21 | +10 | +6 | 340 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Skirt knee twice | air | 6 | 5 | 10 | 20 | +10 | +6 | 290 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Bracer elbow | air | 8 | 5 | 12 | 24 | +13 | +9 | 530 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Bracer down | air | 8 | 4 | 12 | 23 | KD+58 | +7 | 430 | overhead | string only; down |
| j.H | j.H | Spear down | air | 10 | 6 | 14 | 29 | +16 | +11 | 820 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Spear down again | air | 10 | 4 | 14 | 27 | GB+70 | +6 | 580 | overhead | string only; bounce |
| j.2M | j.2M | Falling knee | air | 8 | 10 | 10 | 27 | +10 | +6 | 480 | overhead | chains to j.H |
| j.4H | j.4H | Spear behind | air | 11 | 5 | 14 | 29 | +15 | +10 | 770 | overhead |  |
| j.6M | j.6M | Twirl in the air | air | 9 | 8 | 12 | 28 | +12 | +8 | 280+340 | overhead | special-cancel |
| 6L | 6L | Pointed lead | command | 8 | 2 | 12 | 21 | +2 | -1 | 340 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Lead and turn | command | 9 | 2 | 15 | 25 | +1 | -4 | 340 | mid | string only; special-cancel |
| 4L | 4L | Bracer high | command | 6 | 4 | 12 | 21 | 0 | -4 | 320 | high | special-cancel |
| 3L | 3L | Shin tip | command | 7 | 2 | 12 | 20 | 0 | -3 | 270 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Tip and rise | command | 9 | 3 | 14 | 25 | 0 | -5 | 320 | mid | string only; special-cancel |
| 6M | 6M | Crescendo chop | command | 21 | 3 | 14 | 37 | +2 | -2 | 660 | overhead | special-cancel |
| 4M | 4M | Two notes | command | 7 | 9 | 15 | 30 | 0 | -4 | 300+350 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Held note | command | 10 | 3 | 18 | 30 | KD+51 | -8 | 460 | mid | string only; special-cancel; down |
| 3M | 3M | Lunging low spear | command | 11 | 3 | 18 | 31 | 0 | -6 | 540 | low | special-cancel |
| 6H | 6H | Rampart charge | command | 17 | 3 | 21 | 40 | WS+41 | -7 | 980 | mid | projectile invuln 5-16; chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Spear over | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 720 | mid | string only; down |
| 4H | 4H | Spear wheel | command | 10 | 5 | 21 | 35 | -3 | -9 | 840 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Wheel again | command | 12 | 3 | 24 | 38 | LA+59 | -12 | 640 | high | string only; special-cancel; launch |
| 3H | 3H | Lifting spear | command | 12 | 3 | 25 | 39 | LA+65 | -12 | 800 | mid | special-cancel; launch |
| 1H | 1H | Curtain sweep | command | 16 | 4 | 27 | 46 | HKD+54 | -16 | 880 | low | hard |
| j.2H | j.2H | Spear-first drop | air | 12 | 20 | 4 | 35 | GB+65 | +1 | 800 | overhead | bounce |
| j.8H | j.8H | High spear | air | 9 | 5 | 15 | 28 | +13 | +8 | 700 | mid |  |
| 236L | 236L | Spear lunge | special | 12 | 3 | 18 | 32 | +4 | -2 | 750 | mid |  |
| 236M | 236M | Spear lunge | special | 14 | 3 | 22 | 38 | 0 | -6 | 850 | mid |  |
| 236H | 236H | Spear lunge | special | 16 | 3 | 26 | 44 | WS+36 | -10 | 950 | mid | wallsplat |
| 236LM | 236LM | Spear lunge, oath | oath | 11 | 10 | 20 | 40 | WS+45 | -2 | 500+700 | mid | 1 bar; projectile invuln 1-10; wallsplat |
| 214L | 214L | Leaping slam | special | 21 | 4 | 20 | 44 | KD+48 | -5 | 900 | overhead | throw invuln 4-12; down |
| 214M | 214M | Leaping slam | special | 24 | 4 | 20 | 47 | KD+48 | -5 | 1000 | overhead | throw invuln 4-13; down |
| 214H | 214H | Leaping slam | special | 27 | 4 | 20 | 50 | GB+55 | -5 | 1100 | overhead | throw invuln 4-15; bounce |
| 214LM | 214LM | Leaping slam, oath | oath | 23 | 4 | 18 | 44 | GB+57 | +1 | 1200 | overhead | 1 bar; strike invuln 4-16; bounce |
| 623L | 623L | Rising aria | special | 5 | 6 | 28 | 38 | LA+52 | -15 | 750 | mid | strike invuln 1-4; launch |
| 623M | 623M | Rising aria | special | 6 | 6 | 32 | 43 | LA+52 | -19 | 850 | mid | all invuln 1-6; launch |
| 623H | 623H | Rising aria | special | 7 | 6 | 36 | 48 | LA+51 | -23 | 950 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Rising aria, oath | oath | 5 | 13 | 32 | 49 | LA+59 | -26 | 550+700 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Spear vault | special | 19 | 3 | 18 | 39 | +2 | -4 | 650 | overhead | throw invuln 3-12 |
| 22M | 22M | Spear vault | special | 19 | 3 | 18 | 39 | +2 | -4 | 700 | overhead | throw invuln 3-12 |
| 22H | 22H | Spear vault | special | 19 | 3 | 18 | 39 | +2 | -4 | 750 | overhead | throw invuln 3-12 |
| 22LM | 22LM | Spear vault, oath | oath | 19 | 8 | 16 | 42 | LA+67 | 0 | 450+600 | overhead/mid | 1 bar; strike invuln 3-18; launch |
| 41236L | 41236L | Rampart rush | special | 14 | 4 | 22 | 39 | -1 | -9 | 800 | mid | projectile invuln 1-15 |
| 41236M | 41236M | Rampart rush | special | 17 | 4 | 22 | 42 | -1 | -9 | 900 | mid | projectile invuln 1-18 |
| 41236H | 41236H | Rampart rush | special | 20 | 4 | 22 | 45 | -1 | -9 | 1000 | mid | projectile invuln 1-21; armour 1 hit 4-19 |
| 41236LM | 41236LM | Rampart rush, oath | oath | 17 | 4 | 20 | 40 | WS+44 | -1 | 1000 | mid | 1 bar; projectile invuln 1-20; armour 2 hits 1-16; wallsplat |
| j.214L | j.214L | Falling spear | special | 7 | 30 | 4 | 40 | +8 | +2 | 650 | overhead |  |
| j.214M | j.214M | Falling spear | special | 7 | 30 | 4 | 40 | +7 | +1 | 700 | overhead |  |
| j.214H | j.214H | Falling spear | special | 7 | 30 | 4 | 40 | +6 | 0 | 750 | overhead |  |
| j.214LM | j.214LM | Falling spear, oath | oath | 6 | 30 | 4 | 39 | GB+68 | +8 | 800 | overhead | 1 bar; bounce |
| 236236H | 236236H | Full chorus | super | 12 | 27 | 34 | 72 | HKD+74 | -14 | 450+450+450+450+1400 | mid | 4 bars; all invuln 1-14; hard |
| 214214H | 214214H | Act three | super | 8 | 40 | 24 | 71 | HKD+91 | -37 | 500+220+220+220+220+220+220+1700 | mid/unblockable | 4 bars; all invuln 1-10; hard |
| T | T | Bracers up | trait | 2 | 12 | 14 | 27 | - | - | - | - | counter on frames 2-12: answers with 300 (none) |
| 2T | 2T | War cry | trait | 11 | 20 | 12 | 42 | - | - | - | - | needs valor >= 1; strike invuln 1-12 |
| IX | IX | Princess vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Exit, stage left | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |
| 4X | 4X | Turned on her heel | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |

### Staccato (`staccato`), health 9800, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Stick tap | normal | 4 | 2 | 8 | 13 | +4 | +1 | 260 | high | close (<= 69 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Stick flick | normal | 5 | 3 | 9 | 16 | +2 | -1 | 260 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Double tap | normal | 5 | 2 | 10 | 16 | +3 | -1 | 260 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Triple tap | normal | 5 | 2 | 13 | 19 | +3 | -2 | 390 | mid | string only; chains to 5LLLL; special-cancel |
| c5M | 5M | Stick elbow | normal | 5 | 3 | 12 | 19 | +3 | -1 | 470 | mid | close (<= 69 cm); chains to 5MM, c5H, f5H, 2H, 3H, 4M; special-cancel |
| f5M | 5M | Long stick | normal | 7 | 3 | 14 | 23 | +1 | -4 | 520 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Long stick again | normal | 7 | 3 | 15 | 24 | +2 | -4 | 430 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Rising stick | normal | 10 | 3 | 21 | 33 | LA+66 | -8 | 690 | mid | string only; special-cancel; launch |
| c5H | 5H | Two-stick hammer | normal | 7 | 3 | 19 | 28 | +1 | -5 | 730 | mid | close (<= 74 cm); chains to 5HH; special-cancel |
| f5H | 5H | Stick sweep | normal | 11 | 4 | 19 | 33 | +1 | -6 | 820 | mid | special-cancel |
| 5HH | 5H | Cross strike | normal | 9 | 3 | 23 | 34 | KD+49 | -10 | 650 | mid | string only; special-cancel; down |
| 2L | 2L | Ankle tap | normal | 4 | 2 | 8 | 13 | +3 | 0 | 220 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Ankle tap twice | normal | 5 | 2 | 9 | 15 | +3 | -1 | 220 | low | string only; chains to 2LLL, 2M; special-cancel |
| 2M | 2M | Low stick | normal | 6 | 3 | 14 | 22 | 0 | -4 | 430 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Coiled knee | normal | 8 | 3 | 15 | 25 | +1 | -4 | 390 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Spring up | normal | 11 | 3 | 23 | 36 | LA+67 | -11 | 650 | mid | string only; special-cancel; launch |
| 2H | 2H | Leg sweep | normal | 9 | 3 | 23 | 34 | KD+39 | -12 | 730 | low | special-cancel; down |
| dL | 5L | Running tap | command | 6 | 3 | 11 | 19 | +2 | -2 | 340 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Running knee | command | 8 | 3 | 14 | 24 | +2 | -3 | 520 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Diving shoulder | command | 10 | 4 | 19 | 32 | WS+42 | -7 | 770 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air tap | air | 4 | 8 | 7 | 18 | +9 | +5 | 300 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air tap twice | air | 4 | 5 | 9 | 17 | +9 | +5 | 260 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Tuck elbow | air | 6 | 5 | 11 | 21 | +12 | +8 | 470 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Tuck and turn | air | 6 | 4 | 11 | 20 | KD+58 | +6 | 390 | overhead | string only; down |
| j.H | j.H | Overhead sticks | air | 8 | 6 | 13 | 26 | +15 | +10 | 730 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Second overhead | air | 8 | 4 | 13 | 24 | GB+70 | +5 | 520 | overhead | string only; bounce |
| j.2M | j.2M | Dropping heel | air | 6 | 10 | 9 | 24 | +9 | +5 | 430 | overhead | chains to j.H |
| j.4H | j.4H | Back stick | air | 9 | 5 | 13 | 26 | +14 | +9 | 690 | overhead |  |
| j.6M | j.6M | Stick twirl | air | 7 | 8 | 11 | 25 | +11 | +7 | 250+310 | overhead | special-cancel |
| 5LLLL | 5L | Four count | normal | 7 | 3 | 17 | 26 | KD+52 | -6 | 360 | mid | string only; special-cancel; down |
| 2LLL | 2L | Ankle roll | normal | 5 | 4 | 10 | 18 | +1 | -4 | 190 | low | string only; special-cancel |
| 6L | 6L | Twin taps | command | 7 | 6 | 10 | 22 | +3 | -1 | 200+200 | high/mid | chains to 6LL; special-cancel |
| 6LL | 6L | Twin taps again | command | 7 | 3 | 13 | 22 | +2 | -3 | 330 | mid | string only; special-cancel |
| 4L | 4L | Stick check | command | 5 | 3 | 11 | 18 | +1 | -3 | 280 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Stick check twice | command | 6 | 3 | 13 | 21 | +2 | -5 | 280 | high | string only; special-cancel |
| 3L | 3L | Low hook kick | command | 6 | 2 | 10 | 17 | +2 | -1 | 260 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Low hook twice | command | 6 | 2 | 12 | 19 | +1 | -2 | 260 | low | string only; special-cancel |
| 6M | 6M | Vault strike | command | 19 | 3 | 13 | 34 | +2 | -2 | 600 | overhead | chains to 6MM |
| 6MM | 6M | Vault and roll | command | 9 | 8 | 16 | 32 | KD+53 | -5 | 250+300 | mid | string only; special-cancel; down |
| 4M | 4M | Flurry | command | 8 | 9 | 14 | 30 | +2 | -2 | 180+180+200 | mid | chains to 6H; special-cancel |
| 3M | 3M | Cartwheel kick | command | 9 | 7 | 15 | 30 | +1 | -4 | 250+300 | low | chains to 2H; special-cancel |
| 6H | 6H | Springboard knee | command | 15 | 3 | 20 | 37 | WS+42 | -6 | 900 | mid | special-cancel; wallsplat |
| 4H | 4H | Rising sticks | command | 8 | 4 | 20 | 31 | -1 | -7 | 750 | high | special-cancel |
| 3H | 3H | Launch kick | command | 10 | 3 | 23 | 35 | LA+67 | -10 | 720 | mid | special-cancel; launch |
| 1H | 1H | Low spin sweep | command | 14 | 4 | 25 | 42 | HKD+56 | -14 | 820 | low | hard |
| j.2H | j.2H | Somersault heel | air | 10 | 20 | 4 | 33 | GB+66 | +2 | 720 | overhead | bounce |
| 236L | 236L | Stick lunge | special | 11 | 3 | 18 | 31 | +1 | -4 | 650 | mid |  |
| 236M | 236M | Stick lunge | special | 14 | 3 | 20 | 36 | +1 | -6 | 700 | mid |  |
| 236H | 236H | Stick lunge | special | 17 | 3 | 22 | 41 | KD+47 | -8 | 750 | mid | down |
| 236LM | 236LM | Stick lunge, oath | oath | 10 | 10 | 16 | 35 | +1 | +1 | 450+550 | mid | 1 bar |
| 214L | 214L | Stick flurry | special | 9 | 11 | 10 | 29 | +2 | -1 | 120+120+120+260 | mid |  |
| 214M | 214M | Stick flurry | special | 9 | 14 | 13 | 35 | +1 | -3 | 120+120+120+120+260 | mid |  |
| 214H | 214H | Stick flurry | special | 9 | 17 | 16 | 41 | KD+54 | -5 | 120+120+120+120+120+260 | mid | down |
| 214LM | 214LM | Stick flurry, oath | oath | 9 | 23 | 14 | 45 | LA+74 | -2 | 120+120+120+120+120+120+120+400 | mid | 1 bar; launch |
| 623L | 623L | Backflip kick | special | 5 | 9 | 25 | 38 | LA+52 | -15 | 800 | mid | strike invuln 1-3; launch |
| 623M | 623M | Backflip kick | special | 6 | 9 | 28 | 42 | LA+53 | -18 | 900 | mid | strike invuln 1-5; launch |
| 623H | 623H | Backflip kick | special | 7 | 9 | 31 | 46 | LA+53 | -21 | 1000 | mid | strike invuln 1-6; launch |
| 623MH | 623MH | Backflip kick, oath | oath | 5 | 16 | 32 | 52 | LA+59 | -29 | 500+400+600 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Spinning guard | special | 10 | 4 | 16 | 29 | +3 | -1 | 450 | mid |  |
| 22M | 22M | Spinning guard | special | 12 | 4 | 16 | 31 | +3 | -1 | 500 | mid |  |
| 22H | 22H | Spinning guard | special | 14 | 4 | 16 | 33 | +3 | -1 | 550 | mid |  |
| 22LM | 22LM | Spinning guard, oath | oath | 9 | 14 | 14 | 36 | LA+68 | +3 | 400+500 | mid | 1 bar; projectile invuln 1-8; launch |
| j.214L | j.214L | Stick throw | special | 10 | 2 | 16 | 27 | +12 | +4 | 500 | mid | projectile |
| j.214M | j.214M | Stick throw | special | 10 | 2 | 16 | 27 | +12 | +4 | 500 | mid | projectile |
| j.214H | j.214H | Stick throw | special | 10 | 2 | 16 | 27 | +12 | +4 | 500 | mid | projectile |
| j.214LM | j.214LM | Stick throw, oath | oath | 8 | 2 | 14 | 23 | KD+59 | +6 | 400 | mid | 1 bar; projectile; down |
| 63214L | 63214L | Handspring | special | 15 | 3 | 12 | 29 | 0 | -2 | 300 | high | projectile invuln 2-10 |
| 63214M | 63214M | Handspring | special | 19 | 3 | 20 | 41 | -2 | -8 | 550 | low | projectile invuln 2-14 |
| 63214H | 63214H | Handspring | special | 23 | 3 | 20 | 45 | -2 | -8 | 600 | overhead | projectile invuln 2-18 |
| 63214LM | 63214LM | Handspring, oath | oath | 13 | 14 | 16 | 42 | KD+56 | 0 | 300+350+450 | low/overhead/mid | 1 bar; projectile invuln 2-10; down |
| 236236H | 236236H | Curtain call | super | 8 | 30 | 32 | 69 | HKD+79 | -9 | 300+300+300+300+300+300+300+900 | mid | 4 bars; all invuln 1-12; hard |
| T | T | Count in | trait | 5 | 1 | 26 | 31 | - | - | - | - |  |
| 2T | 2T | Double time | trait | 4 | 1 | 10 | 14 | - | - | - | - | needs groove >= 2, spends 2 |
| IX | IX | Partner's vow | vow | 14 | 3 | 22 | 38 | +6 | -10 | 200 | mid |  |
| X | X | Flip over | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1100 | throw | escape 7; down |
| 4X | 4X | Rolling throw | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1100 | throw | escape 7; down |

### Svalla (`svalla`), health 10000, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Rime jab | normal | 4 | 2 | 8 | 13 | +4 | +1 | 280 | high | close (<= 75 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long rime | normal | 5 | 3 | 9 | 16 | +2 | -1 | 280 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Rime again | normal | 5 | 2 | 10 | 16 | +3 | -1 | 280 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Sleet | normal | 7 | 3 | 17 | 26 | KD+52 | -5 | 420 | mid | string only; special-cancel; down |
| c5M | 5M | Firn elbow | normal | 6 | 3 | 12 | 20 | +4 | 0 | 520 | mid | close (<= 75 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Axe handle | normal | 8 | 3 | 14 | 24 | +2 | -3 | 560 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Axe hook | normal | 8 | 3 | 15 | 25 | +3 | -3 | 470 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Upward pick | normal | 11 | 3 | 21 | 34 | LA+66 | -7 | 750 | mid | string only; special-cancel; launch |
| c5H | 5H | Glacier knee | normal | 8 | 3 | 19 | 29 | +2 | -4 | 800 | mid | close (<= 80 cm); chains to 5HH; special-cancel |
| f5H | 5H | Axe swing | normal | 12 | 4 | 19 | 34 | +2 | -5 | 890 | mid | special-cancel |
| 5HH | 5H | Back swing | normal | 10 | 3 | 23 | 35 | KD+49 | -9 | 710 | mid | string only; special-cancel; down |
| 2L | 2L | Frost toe | normal | 4 | 2 | 8 | 13 | +3 | 0 | 240 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Frost toe again | normal | 5 | 2 | 9 | 15 | +3 | -1 | 240 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Crampon kick | normal | 7 | 3 | 14 | 23 | +1 | -3 | 470 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Scree kick | normal | 9 | 3 | 15 | 26 | +2 | -3 | 420 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Serac rise | normal | 12 | 3 | 23 | 37 | LA+67 | -10 | 710 | mid | string only; special-cancel; launch |
| 2H | 2H | Moraine sweep | normal | 10 | 3 | 23 | 35 | KD+39 | -11 | 800 | low | special-cancel; down |
| dL | 5L | Skate jab | command | 7 | 3 | 11 | 20 | +3 | -1 | 380 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Skate knee | command | 9 | 3 | 14 | 25 | +3 | -2 | 560 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Avalanche | command | 11 | 4 | 19 | 33 | WS+42 | -6 | 850 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air rime | air | 5 | 8 | 7 | 19 | +10 | +6 | 330 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air rime twice | air | 5 | 5 | 9 | 18 | +10 | +6 | 280 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air crampon | air | 7 | 5 | 11 | 22 | +13 | +9 | 520 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air twist | air | 7 | 4 | 11 | 21 | KD+58 | +7 | 420 | overhead | string only; down |
| j.H | j.H | Axe drop | air | 9 | 6 | 13 | 27 | +16 | +11 | 800 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Axe drop again | air | 9 | 4 | 13 | 25 | GB+70 | +6 | 560 | overhead | string only; bounce |
| j.2M | j.2M | Icefall knee | air | 7 | 10 | 9 | 25 | +10 | +6 | 470 | overhead | chains to j.H |
| j.4H | j.4H | Behind the axe | air | 10 | 5 | 13 | 27 | +15 | +10 | 750 | overhead |  |
| j.6M | j.6M | Spindrift | air | 8 | 8 | 11 | 26 | +12 | +8 | 270+340 | overhead | special-cancel |
| 6L | 6L | Ice pick | command | 10 | 2 | 11 | 22 | +3 | 0 | 360 | high | chains to 6LL |
| 6LL | 6L | Pick and turn | command | 8 | 2 | 14 | 23 | +2 | -3 | 340 | mid | string only; special-cancel |
| 4L | 4L | Snow guard | command | 6 | 4 | 12 | 21 | 0 | -4 | 300 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Snow and lift | command | 7 | 3 | 14 | 23 | +2 | -5 | 280 | high | string only; special-cancel |
| 3L | 3L | Black ice | command | 7 | 2 | 11 | 19 | +1 | -2 | 260 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Black ice rising | command | 8 | 3 | 13 | 23 | +1 | -4 | 300 | mid | string only; special-cancel |
| 6M | 6M | Ice hammer | command | 21 | 3 | 13 | 36 | +3 | -1 | 610 | overhead | chains to 6MM |
| 6MM | 6M | Hammer into ice | command | 11 | 3 | 17 | 30 | KD+52 | -5 | 520 | mid | string only; special-cancel; down |
| 4M | 4M | Brace the shelf | command | 11 | 3 | 17 | 30 | +1 | -5 | 560 | mid | armour 1 hit 3-10; chains to 6H; special-cancel |
| 3M | 3M | Sastrugi slide | command | 10 | 3 | 16 | 28 | +2 | -4 | 470 | low | special-cancel |
| 6H | 6H | Calving shoulder | command | 17 | 3 | 19 | 38 | WS+43 | -5 | 940 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Glacier push | command | 13 | 4 | 21 | 37 | KD+47 | -10 | 660 | mid | string only; down |
| 4H | 4H | Icicle | command | 10 | 5 | 20 | 34 | -2 | -8 | 800 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Icicle higher | command | 11 | 3 | 23 | 36 | LA+60 | -11 | 610 | high | string only; special-cancel; launch |
| 3H | 3H | Pressure ridge | command | 11 | 3 | 24 | 37 | LA+66 | -11 | 750 | mid | special-cancel; launch |
| 1H | 1H | Meltwater sweep | command | 16 | 4 | 26 | 45 | HKD+55 | -15 | 850 | low | hard |
| j.2H | j.2H | Icefall | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 750 | overhead | bounce |
| 236L | 236L | Serac | special | 17 | 2 | 22 | 40 | LA+59 | -7 | 800 | mid | projectile; launch |
| 236M | 236M | Serac | special | 19 | 2 | 22 | 42 | LA+59 | -7 | 800 | mid | projectile; launch |
| 236H | 236H | Serac | special | 21 | 2 | 22 | 44 | LA+59 | -7 | 800 | mid | projectile; launch |
| 236LM | 236LM | Serac, oath | oath | 13 | 2 | 22 | 36 | LA+66 | -5 | 750 | mid | 1 bar; projectile; launch |
| 214L | 214L | Verglas slide | special | 10 | 8 | 17 | 34 | -2 | -10 | 750 | low | projectile invuln 3-17 |
| 214M | 214M | Verglas slide | special | 12 | 8 | 18 | 37 | -3 | -11 | 800 | low | projectile invuln 3-19 |
| 214H | 214H | Verglas slide | special | 14 | 8 | 22 | 43 | KD+38 | -15 | 850 | low | projectile invuln 3-21; down |
| 214LM | 214LM | Verglas slide, oath | oath | 8 | 16 | 20 | 43 | LA+64 | -21 | 550+550 | low/mid | 1 bar; projectile invuln 1-18; launch |
| 623L | 623L | Calving | special | 7 | 9 | 27 | 42 | LA+50 | -17 | 950 | mid | strike invuln 1-6; launch |
| 623M | 623M | Calving | special | 8 | 9 | 30 | 46 | LA+51 | -20 | 1050 | mid | strike invuln 1-7; launch |
| 623H | 623H | Calving | special | 9 | 9 | 33 | 50 | LA+51 | -23 | 1150 | mid | all invuln 1-8; launch |
| 623MH | 623MH | Calving, oath | oath | 6 | 14 | 32 | 51 | LA+58 | -27 | 600+800 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Hoarfrost | special | 11 | 12 | 16 | 38 | +3 | -4 | 200+200+320 | mid |  |
| 22M | 22M | Hoarfrost | special | 13 | 12 | 17 | 41 | +2 | -5 | 200+200+320 | mid |  |
| 22H | 22H | Hoarfrost | special | 15 | 12 | 18 | 44 | +1 | -6 | 200+200+320 | mid |  |
| 22LM | 22LM | Hoarfrost, oath | oath | 10 | 20 | 20 | 49 | KD+48 | -8 | 200+200+200+200+450 | mid | 1 bar; down |
| 41236L | 41236L | Crevasse | special | 8 | 2 | 42 | 51 | KD+102 | - | 1350 | throw | no escape; hard |
| 41236M | 41236M | Crevasse | special | 10 | 2 | 42 | 53 | KD+102 | - | 1500 | throw | no escape; hard |
| 41236H | 41236H | Crevasse | special | 12 | 2 | 42 | 55 | KD+102 | - | 1650 | throw | no escape; hard |
| 41236LM | 41236LM | Crevasse, oath | oath | 6 | 2 | 40 | 47 | KD+102 | - | 2000 | throw | 1 bar; strike invuln 1-6; no escape; hard |
| 63214L | 63214L | Axe fall | special | 18 | 3 | 16 | 36 | +2 | -3 | 700 | overhead | throw invuln 3-13 |
| 63214M | 63214M | Axe fall | special | 22 | 3 | 16 | 40 | +2 | -3 | 750 | overhead | throw invuln 3-17 |
| 63214H | 63214H | Axe fall | special | 26 | 3 | 16 | 44 | GB+60 | -3 | 800 | overhead | throw invuln 3-21; bounce |
| 63214LM | 63214LM | Axe fall, oath | oath | 16 | 6 | 18 | 39 | GB+59 | -1 | 600+600 | overhead/mid | 1 bar; bounce |
| 236236H | 236236H | Whiteout | super | 9 | 38 | 34 | 80 | HKD+69 | -16 | 260+260+260+260+260+260+260+1500 | mid | 4 bars; all invuln 1-10; hard |
| T | T | Spread ice | trait | 15 | 1 | 10 | 25 | - | - | - | - |  |
| 2T | 2T | Rime armour | trait | 11 | 1 | 12 | 23 | - | - | - | - | needs rime >= 1000, spends 1000 |
| IX | IX | Firn vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Down you go | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |
| 4X | 4X | Moraine | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |

### Tangent (`tangent`), health 9800, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Tick mark | normal | 5 | 2 | 9 | 15 | +3 | 0 | 260 | high | close (<= 74 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Ruled jab | normal | 6 | 3 | 10 | 18 | +1 | -2 | 260 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second tick | normal | 6 | 2 | 11 | 18 | +2 | -2 | 260 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Corner strike | normal | 8 | 3 | 18 | 28 | KD+51 | -5 | 390 | mid | string only; special-cancel; down |
| c5M | 5M | Square knee | normal | 7 | 3 | 13 | 22 | +2 | 0 | 480 | mid | close (<= 74 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Set square thrust | normal | 9 | 3 | 15 | 26 | 0 | -3 | 520 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Set square swipe | normal | 9 | 3 | 16 | 27 | +1 | -3 | 440 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Right angle rising | normal | 12 | 3 | 22 | 36 | LA+65 | -7 | 700 | mid | string only; special-cancel; launch |
| c5H | 5H | Hinged palm | normal | 9 | 3 | 20 | 31 | 0 | -4 | 740 | mid | close (<= 78 cm); chains to 5HH; special-cancel |
| f5H | 5H | Long rule | normal | 14 | 4 | 22 | 39 | -2 | -7 | 830 | mid | special-cancel |
| 5HH | 5H | Ruled backhand | normal | 11 | 3 | 24 | 37 | KD+48 | -9 | 650 | mid | string only; special-cancel; down |
| 2L | 2L | Low tick | normal | 5 | 2 | 9 | 15 | +2 | -1 | 220 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low tick again | normal | 6 | 2 | 10 | 17 | +2 | -2 | 220 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Footing kick | normal | 8 | 3 | 15 | 25 | -1 | -3 | 440 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Rising footing | normal | 10 | 3 | 16 | 28 | 0 | -3 | 390 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Upright | normal | 13 | 3 | 24 | 39 | LA+66 | -10 | 650 | mid | string only; special-cancel; launch |
| 2H | 2H | Ground line | normal | 11 | 3 | 24 | 37 | KD+38 | -11 | 740 | low | special-cancel; down |
| dL | 5L | Drafting jab | command | 8 | 3 | 12 | 22 | +1 | -1 | 350 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Drafting knee | command | 10 | 3 | 15 | 27 | +1 | -2 | 520 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Entrance | command | 12 | 4 | 20 | 35 | WS+41 | -6 | 780 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air tick | air | 6 | 8 | 8 | 21 | +9 | +7 | 300 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air tick twice | air | 6 | 5 | 10 | 20 | +9 | +7 | 260 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Pane elbow | air | 8 | 5 | 12 | 24 | +12 | +10 | 480 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Pane push | air | 8 | 4 | 12 | 23 | KD+58 | +8 | 390 | overhead | string only; down |
| j.H | j.H | Square drop | air | 10 | 6 | 14 | 29 | +15 | +12 | 740 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Square drop twice | air | 10 | 4 | 14 | 27 | GB+70 | +7 | 520 | overhead | string only; bounce |
| j.2M | j.2M | Plumb knee | air | 8 | 10 | 10 | 27 | +9 | +7 | 440 | overhead | chains to j.H |
| j.4H | j.4H | Back corner | air | 11 | 5 | 14 | 29 | +14 | +11 | 700 | overhead |  |
| j.6M | j.6M | Turning square | air | 9 | 8 | 12 | 28 | +11 | +9 | 260+310 | overhead | special-cancel |
| 6L | 6L | Margin flick | command | 7 | 3 | 12 | 21 | 0 | -2 | 280 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Margin and corner | command | 10 | 3 | 13 | 25 | +2 | -3 | 330 | mid | string only; special-cancel |
| 4L | 4L | Raised pane | command | 6 | 6 | 13 | 24 | -4 | -6 | 300 | high | projectile invuln 3-10; special-cancel |
| 3L | 3L | Baseline tap | command | 6 | 2 | 13 | 20 | -2 | -4 | 260 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Baseline and rise | command | 10 | 3 | 15 | 27 | -2 | -6 | 300 | mid | string only; special-cancel |
| 6M | 6M | Lintel drop | command | 21 | 3 | 15 | 38 | 0 | -3 | 620 | overhead | special-cancel |
| 4M | 4M | Pane pair | command | 8 | 9 | 15 | 31 | -1 | -4 | 280+330 | mid | chains to 4MM; special-cancel |
| 4MM | 4M | Pane shatter | command | 11 | 3 | 19 | 32 | KD+50 | -9 | 430 | mid | string only; special-cancel; down |
| 3M | 3M | Floor line | command | 12 | 4 | 18 | 33 | -4 | -7 | 460 | low | special-cancel |
| 6H | 6H | Window shove | command | 16 | 4 | 21 | 40 | WS+40 | -8 | 880 | mid | projectile invuln 6-18; special-cancel; wallsplat |
| 4H | 4H | Gable | command | 11 | 5 | 22 | 37 | -5 | -10 | 780 | high | projectile invuln 4-13; chains to 4HH; special-cancel |
| 4HH | 4H | Gable peak | command | 13 | 3 | 24 | 39 | LA+59 | -12 | 600 | high | string only; special-cancel; launch |
| 3H | 3H | Elevation | command | 12 | 3 | 25 | 39 | LA+65 | -12 | 740 | mid | special-cancel; launch |
| 1H | 1H | Footing sweep | command | 15 | 4 | 27 | 45 | HKD+54 | -16 | 800 | low | hard |
| j.2H | j.2H | Falling pane | air | 13 | 20 | 4 | 36 | GB+64 | 0 | 760 | overhead | bounce |
| j.8H | j.8H | Pane overhead | air | 10 | 6 | 15 | 30 | +12 | +8 | 660 | mid |  |
| 236L | 236L | Pane break | special | 13 | 2 | 20 | 34 | -1 | -6 | 450 | mid | projectile |
| 236M | 236M | Pane break | special | 14 | 2 | 22 | 37 | -3 | -8 | 260 | mid | projectile |
| 236H | 236H | Pane break | special | 15 | 2 | 24 | 40 | -5 | -10 | 190 | mid | projectile |
| 236LM | 236LM | Pane break, oath | oath | 12 | 2 | 22 | 35 | LA+59 | -7 | 330 x3 | mid | 1 bar; projectile; launch |
| 214L | 214L | Binding line | special | 17 | 2 | 32 | 50 | -3 | -19 | 350 | mid | projectile |
| 214M | 214M | Binding line | special | 17 | 2 | 34 | 52 | -5 | -21 | 350 | mid | projectile |
| 214H | 214H | Binding line | special | 17 | 2 | 36 | 54 | -7 | -23 | 350 | mid | projectile |
| 214LM | 214LM | Binding line, oath | oath | 14 | 2 | 40 | 55 | -1 | -25 | 420 | mid | 1 bar; projectile |
| 623L | 623L | Keystone | special | 5 | 5 | 29 | 38 | LA+52 | -15 | 700 | mid | strike invuln 1-4; launch |
| 623M | 623M | Keystone | special | 6 | 5 | 33 | 43 | LA+52 | -19 | 800 | mid | all invuln 1-6; launch |
| 623H | 623H | Keystone | special | 7 | 5 | 37 | 48 | LA+51 | -23 | 900 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Keystone, oath | oath | 5 | 12 | 33 | 49 | LA+58 | -26 | 420+700 | mid | 1 bar; all invuln 1-11; launch |
| 22L | 22L | Threshold | special | 21 | 4 | 22 | 46 | GB+53 | -9 | 600 | low | bounce |
| 22M | 22M | Threshold | special | 23 | 4 | 22 | 48 | GB+53 | -9 | 600 | low | bounce |
| 22H | 22H | Threshold | special | 25 | 4 | 22 | 50 | GB+53 | -9 | 600 | low | bounce |
| 22LM | 22LM | Threshold, oath | oath | 19 | 6 | 22 | 46 | GB+51 | -11 | 650 | low | 1 bar; bounce |
| 41236L | 41236L | Cantilever | special | 15 | 3 | 25 | 42 | -5 | -11 | 550 | low |  |
| 41236M | 41236M | Cantilever | special | 16 | 3 | 26 | 44 | -6 | -12 | 600 | mid |  |
| 41236H | 41236H | Cantilever | special | 18 | 3 | 28 | 48 | KD+52 | -14 | 650 | high | down |
| 41236LM | 41236LM | Cantilever, oath | oath | 13 | 6 | 24 | 42 | WS+38 | -8 | 450+600 | mid | 1 bar; projectile invuln 1-12; wallsplat |
| j.236L | j.236L | Oblique pane | special | 12 | 2 | 16 | 29 | +14 | +9 | 400 | mid | projectile |
| j.236M | j.236M | Oblique pane | special | 12 | 2 | 16 | 29 | +14 | +9 | 400 | mid | projectile |
| j.236H | j.236H | Oblique pane | special | 12 | 2 | 16 | 29 | +14 | +9 | 400 | mid | projectile |
| j.236LM | j.236LM | Oblique pane, oath | oath | 10 | 2 | 16 | 27 | GB+72 | +10 | 260 | overhead | 1 bar; projectile; bounce |
| 236236H | 236236H | Every door at once | super | 11 | 2 | 42 | 54 | -3 | -19 | 470 x7 | mid | 4 bars; all invuln 1-12; projectile |
| 214214H | 214214H | Vanishing point | super | 13 | 38 | 30 | 80 | HKD+73 | -45 | 400+160+200+240+280+320+360+1500 | low/unblockable | 4 bars; all invuln 1-14; hard |
| T | T | Draw a door | trait | 11 | 1 | 14 | 25 | - | - | - | - | needs doors <= 1 |
| 2T | 2T | Through here | trait | 7 | 1 | 12 | 19 | - | - | - | - | needs doors >= 1; all invuln 1-12 |
| IX | IX | Squared vow | vow | 17 | 3 | 22 | 41 | +6 | -10 | 200 | mid |  |
| X | X | Shown the door | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1150 | throw | escape 7; down |
| 4X | 4X | Wrong way out | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1150 | throw | escape 7; down |

### The Curfew (`the_curfew`), health 10000, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Shoulder tap | normal | 5 | 2 | 8 | 14 | +4 | +1 | 300 | high | close (<= 83 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Lead jab | normal | 6 | 3 | 9 | 17 | +2 | -1 | 300 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Follow-up | normal | 6 | 2 | 10 | 17 | +3 | -1 | 300 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Collared | normal | 8 | 3 | 19 | 29 | KD+50 | -7 | 450 | mid | string only; special-cancel; down |
| c5M | 5M | Alley elbow | normal | 7 | 3 | 14 | 23 | +3 | -2 | 550 | mid | close (<= 83 cm); chains to 5MM, c5H, f5H, 2H, 3H, 6M; special-cancel |
| f5M | 5M | Stakeout jab | normal | 10 | 3 | 16 | 28 | +1 | -5 | 600 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Tail them | normal | 9 | 3 | 17 | 28 | +2 | -5 | 500 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Lifting hook | normal | 12 | 3 | 23 | 37 | LA+64 | -9 | 800 | mid | string only; special-cancel; launch |
| c5H | 5H | Gauntlet drop | normal | 9 | 3 | 21 | 32 | +1 | -6 | 850 | mid | close (<= 88 cm); chains to 5HH; special-cancel |
| f5H | 5H | Coat swing | normal | 14 | 4 | 21 | 38 | +1 | -7 | 950 | mid | special-cancel |
| 5HH | 5H | Case closed | normal | 11 | 3 | 25 | 38 | KD+47 | -11 | 750 | mid | string only; special-cancel; down |
| 2L | 2L | Kerb tap | normal | 5 | 2 | 8 | 14 | +3 | 0 | 250 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Kerb again | normal | 6 | 2 | 9 | 16 | +3 | -1 | 250 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Shin check | normal | 8 | 3 | 16 | 26 | 0 | -5 | 500 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Under the arm | normal | 10 | 3 | 17 | 29 | +1 | -5 | 450 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Dead to rights | normal | 13 | 3 | 25 | 40 | LA+65 | -12 | 750 | mid | string only; special-cancel; launch |
| 2H | 2H | Dragnet sweep | normal | 11 | 3 | 25 | 38 | KD+37 | -13 | 850 | low | special-cancel; down |
| dL | 5L | Night step | command | 8 | 3 | 13 | 23 | +2 | -3 | 400 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Patrol knee | command | 10 | 3 | 16 | 28 | +2 | -4 | 600 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Doorway charge | command | 12 | 4 | 21 | 36 | WS+40 | -8 | 900 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Cold knee | air | 6 | 8 | 9 | 22 | +11 | +6 | 350 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Cold knee twice | air | 6 | 5 | 11 | 21 | +11 | +6 | 300 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Rooftop elbow | air | 8 | 5 | 13 | 25 | +14 | +9 | 550 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Rooftop turn | air | 8 | 4 | 13 | 24 | KD+58 | +7 | 450 | overhead | string only; down |
| j.H | j.H | Drop in | air | 10 | 6 | 15 | 30 | +17 | +11 | 850 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Drop again | air | 10 | 4 | 15 | 28 | GB+70 | +6 | 600 | overhead | string only; bounce |
| j.2M | j.2M | Steep knee | air | 8 | 10 | 11 | 28 | +11 | +6 | 500 | overhead | chains to j.H |
| j.4H | j.4H | Behind you | air | 11 | 5 | 15 | 30 | +16 | +10 | 800 | overhead |  |
| j.6M | j.6M | Coat spin | air | 9 | 8 | 13 | 29 | +13 | +8 | 290+360 | overhead | special-cancel |
| 6L | 6L | Pocket jab | command | 10 | 2 | 11 | 22 | +3 | 0 | 380 | high | chains to 6LL |
| 6LL | 6L | Pocket twice | command | 8 | 2 | 14 | 23 | +2 | -3 | 360 | mid | string only; special-cancel |
| 4L | 4L | Raised gauntlet | command | 6 | 4 | 12 | 21 | 0 | -4 | 320 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Gauntlet lock | command | 7 | 3 | 14 | 23 | +2 | -5 | 300 | high | string only; special-cancel |
| 3L | 3L | Ankle check | command | 7 | 2 | 11 | 19 | +1 | -2 | 280 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Check and rise | command | 8 | 3 | 13 | 23 | +1 | -4 | 320 | mid | string only; special-cancel |
| 6M | 6M | Overhand | command | 21 | 3 | 14 | 37 | +2 | -2 | 650 | overhead | chains to 6MM |
| 6MM | 6M | Book them | command | 11 | 3 | 18 | 31 | KD+51 | -6 | 550 | mid | string only; special-cancel; down |
| 4M | 4M | Brace | command | 11 | 3 | 18 | 31 | 0 | -6 | 600 | mid | armour 1 hit 3-10; chains to 6H; special-cancel |
| 3M | 3M | Sweep the street | command | 10 | 3 | 17 | 29 | +1 | -5 | 500 | low | special-cancel |
| 6H | 6H | Door breaker | command | 17 | 3 | 20 | 39 | WS+42 | -6 | 1000 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Off its hinges | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 700 | mid | string only; down |
| 4H | 4H | Rising arc | command | 10 | 5 | 21 | 35 | -3 | -9 | 850 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Arc and lift | command | 11 | 3 | 24 | 37 | LA+59 | -12 | 650 | high | string only; special-cancel; launch |
| 3H | 3H | Confession | command | 11 | 3 | 25 | 38 | LA+65 | -12 | 800 | mid | special-cancel; launch |
| 1H | 1H | Grate drag | command | 16 | 4 | 27 | 46 | HKD+54 | -16 | 900 | low | hard |
| j.2H | j.2H | Rooftop stomp | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 800 | overhead | bounce |
| 236L | 236L | Stun flare | special | 16 | 2 | 22 | 39 | +5 | -5 | 750 | mid | projectile |
| 236M | 236M | Stun flare | special | 16 | 2 | 22 | 39 | +5 | -5 | 750 | mid | projectile |
| 236H | 236H | Stun flare | special | 16 | 2 | 22 | 39 | +5 | -5 | 750 | mid | projectile |
| 236LM | 236LM | Stun flare, oath | oath | 13 | 2 | 20 | 34 | LA+64 | -3 | 600 | mid | 1 bar; projectile; launch |
| 214L | 214L | Coat charge | special | 13 | 6 | 20 | 38 | -1 | -7 | 800 | mid | projectile invuln 1-18 |
| 214M | 214M | Coat charge | special | 15 | 6 | 20 | 40 | -1 | -7 | 850 | mid | projectile invuln 1-20 |
| 214H | 214H | Coat charge | special | 17 | 6 | 20 | 42 | WS+39 | -7 | 900 | mid | projectile invuln 1-22; wallsplat |
| 214LM | 214LM | Coat charge, oath | oath | 12 | 12 | 18 | 41 | WS+45 | 0 | 550+700 | mid | 1 bar; projectile invuln 1-18; armour 1 hit 1-14; wallsplat |
| 623L | 623L | Collar lift | special | 5 | 8 | 28 | 40 | LA+50 | -17 | 900 | mid | strike invuln 1-4; launch |
| 623M | 623M | Collar lift | special | 6 | 8 | 31 | 44 | LA+51 | -20 | 1000 | mid | strike invuln 1-6; launch |
| 623H | 623H | Collar lift | special | 7 | 8 | 34 | 48 | LA+51 | -23 | 1100 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Collar lift, oath | oath | 6 | 14 | 34 | 53 | LA+57 | -21 | 650+800 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Caltrops | special | 19 | 2 | 20 | 40 | +1 | -5 | 500 | low | projectile |
| 22M | 22M | Caltrops | special | 19 | 2 | 20 | 40 | +1 | -5 | 500 | low | projectile |
| 22H | 22H | Caltrops | special | 19 | 2 | 20 | 40 | +1 | -5 | 500 | low | projectile |
| 22LM | 22LM | Caltrops, oath | oath | 16 | 2 | 18 | 35 | KD+48 | -3 | 450 x2 | low | 1 bar; projectile; down |
| 41236L | 41236L | Smoke canister | special | 18 | 2 | 22 | 41 | +1 | -5 | 600 | mid | projectile |
| 41236M | 41236M | Smoke canister | special | 18 | 2 | 22 | 41 | +1 | -5 | 600 | mid | projectile |
| 41236H | 41236H | Smoke canister | special | 18 | 2 | 22 | 41 | +1 | -5 | 600 | mid | projectile |
| 41236LM | 41236LM | Smoke canister, oath | oath | 15 | 2 | 18 | 34 | WS+45 | -1 | 400 x3 | mid | 1 bar; projectile; wallsplat |
| 63214L | 63214L | Grapple line | special | 17 | 2 | 24 | 42 | LA+39 | -9 | 400 | mid | projectile; launch |
| 63214M | 63214M | Grapple line | special | 17 | 2 | 24 | 42 | LA+39 | -9 | 400 | mid | projectile; launch |
| 63214H | 63214H | Grapple line | special | 17 | 2 | 24 | 42 | LA+39 | -9 | 400 | mid | projectile; launch |
| 63214LM | 63214LM | Grapple line, oath | oath | 14 | 2 | 22 | 37 | LA+51 | -7 | 500 | mid | 1 bar; projectile; launch |
| 236236H | 236236H | The long night | super | 9 | 26 | 34 | 68 | HKD+68 | -17 | 700+600+600+1200 | mid | 4 bars; all invuln 1-12; hard |
| T | T | Cordon | trait | 19 | 2 | 12 | 32 | LA+69 | +1 | 300 | mid | needs cable >= 500, spends 500; projectile; special-cancel; launch |
| 2T | 2T | Read the move | trait | 3 | 12 | 18 | 32 | - | - | - | - | counter on frames 3-14: answers with 500 (launch) |
| IX | IX | Sundown vow | vow | 16 | 3 | 22 | 40 | +6 | -10 | 200 | mid |  |
| X | X | Cuffed | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |
| 4X | 4X | Over the shoulder | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |

### The Regent (`the_regent`), health 12000, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Finger | normal | 5 | 2 | 8 | 14 | +4 | +1 | 330 | high | close (<= 94 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long finger | normal | 6 | 3 | 9 | 17 | +2 | -1 | 330 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second finger | normal | 6 | 2 | 10 | 17 | +3 | -1 | 330 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Dismissal | normal | 8 | 3 | 18 | 28 | KD+51 | -5 | 500 | mid | string only; special-cancel; down |
| c5M | 5M | Knuckle | normal | 7 | 3 | 13 | 22 | +3 | 0 | 610 | mid | close (<= 94 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Long reach | normal | 9 | 3 | 15 | 26 | +1 | -3 | 660 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Rebuke | normal | 9 | 3 | 16 | 27 | +2 | -3 | 550 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Rise for me | normal | 12 | 3 | 22 | 36 | LA+65 | -7 | 880 | mid | string only; special-cancel; launch |
| c5H | 5H | Judgement | normal | 9 | 3 | 20 | 31 | +1 | -4 | 940 | mid | close (<= 100 cm); chains to 5HH; special-cancel |
| f5H | 5H | Mantle sweep | normal | 13 | 4 | 20 | 36 | +1 | -5 | 1050 | mid | special-cancel |
| 5HH | 5H | Train sweep | normal | 11 | 3 | 24 | 37 | KD+48 | -9 | 830 | mid | string only; special-cancel; down |
| 2L | 2L | Low finger | normal | 5 | 2 | 8 | 14 | +3 | 0 | 280 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low finger again | normal | 6 | 2 | 9 | 16 | +3 | -1 | 280 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Hem kick | normal | 8 | 3 | 15 | 25 | 0 | -3 | 550 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Train flick | normal | 10 | 3 | 16 | 28 | +1 | -3 | 500 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Rise, child | normal | 13 | 3 | 24 | 39 | LA+66 | -10 | 830 | mid | string only; special-cancel; launch |
| 2H | 2H | Floor of the court | normal | 11 | 3 | 24 | 37 | KD+38 | -11 | 940 | low | special-cancel; down |
| dL | 5L | Glide | command | 8 | 3 | 12 | 22 | +2 | -1 | 440 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Measured knee | command | 10 | 3 | 15 | 27 | +2 | -2 | 660 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Procession | command | 12 | 4 | 20 | 35 | WS+41 | -6 | 990 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air finger | air | 6 | 8 | 8 | 21 | +10 | +7 | 390 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air finger twice | air | 6 | 5 | 10 | 20 | +10 | +7 | 330 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air knee | air | 8 | 5 | 12 | 24 | +13 | +10 | 610 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air turn | air | 8 | 4 | 12 | 23 | KD+58 | +8 | 500 | overhead | string only; down |
| j.H | j.H | Descend | air | 10 | 6 | 14 | 29 | +16 | +12 | 940 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Descend again | air | 10 | 4 | 14 | 27 | GB+70 | +7 | 660 | overhead | string only; bounce |
| j.2M | j.2M | Heel of state | air | 8 | 10 | 10 | 27 | +10 | +7 | 550 | overhead | chains to j.H |
| j.4H | j.4H | Behind the throne | air | 11 | 5 | 14 | 29 | +15 | +11 | 880 | overhead |  |
| j.6M | j.6M | Mantle spin | air | 9 | 8 | 12 | 28 | +12 | +9 | 320+400 | overhead | special-cancel |
| 6L | 6L | Point | command | 11 | 2 | 11 | 23 | +3 | 0 | 420 | high | chains to 6LL |
| 6LL | 6L | Point and turn | command | 9 | 2 | 14 | 24 | +2 | -3 | 400 | mid | string only; special-cancel |
| 4L | 4L | Raise a hand | command | 7 | 4 | 12 | 22 | 0 | -4 | 350 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Raise higher | command | 8 | 3 | 14 | 24 | +2 | -5 | 330 | high | string only; special-cancel |
| 3L | 3L | Trodden | command | 8 | 2 | 11 | 20 | +1 | -2 | 310 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Trodden and lifted | command | 9 | 3 | 13 | 24 | +1 | -4 | 350 | mid | string only; special-cancel |
| 6M | 6M | Gavel | command | 22 | 3 | 14 | 38 | +2 | -2 | 720 | overhead | chains to 6MM |
| 6MM | 6M | Gavel down | command | 12 | 3 | 18 | 32 | KD+51 | -6 | 610 | mid | string only; special-cancel; down |
| 4M | 4M | Mantle wall | command | 12 | 3 | 18 | 32 | 0 | -6 | 660 | mid | armour 1 hit 2-14; chains to 6H; special-cancel |
| 3M | 3M | Long train | command | 11 | 3 | 17 | 30 | +1 | -5 | 550 | low | special-cancel |
| 6H | 6H | Sovereign push | command | 18 | 3 | 20 | 40 | WS+42 | -6 | 1100 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Banish | command | 14 | 4 | 22 | 39 | KD+46 | -11 | 770 | mid | string only; down |
| 4H | 4H | Ascend | command | 11 | 5 | 21 | 36 | -3 | -9 | 940 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Ascend higher | command | 12 | 3 | 24 | 38 | LA+59 | -12 | 720 | high | string only; special-cancel; launch |
| 3H | 3H | Consent | command | 12 | 3 | 25 | 39 | LA+65 | -12 | 880 | mid | special-cancel; launch |
| 1H | 1H | Regency sweep | command | 17 | 4 | 27 | 47 | HKD+54 | -16 | 990 | low | hard |
| j.2H | j.2H | Mandate | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 880 | overhead | bounce |
| 236L | 236L | Moon | special | 16 | 2 | 24 | 41 | +3 | -7 | 850 | mid | needs moons >= 1, spends 1; projectile |
| 236M | 236M | Moon | special | 17 | 2 | 24 | 42 | +3 | -7 | 850 | mid | needs moons >= 1, spends 1; projectile |
| 236H | 236H | Moon | special | 18 | 2 | 24 | 43 | KD+46 | -7 | 850 | mid | needs moons >= 1, spends 1; projectile; down |
| 236LM | 236LM | Moon, oath | oath | 13 | 2 | 20 | 34 | +5 | -3 | 420 | mid | needs moons >= 1, spends 1; 1 bar; projectile |
| 214L | 214L | Orbit | special | 10 | 2 | 26 | 37 | -5 | -11 | 330 x2 | mid | projectile |
| 214M | 214M | Orbit | special | 11 | 2 | 26 | 38 | -5 | -11 | 330 x2 | mid | projectile |
| 214H | 214H | Orbit | special | 12 | 2 | 26 | 39 | -5 | -11 | 330 x2 | mid | projectile |
| 214LM | 214LM | Orbit, oath | oath | 8 | 2 | 27 | 36 | -6 | -12 | 300 x3 | mid | 1 bar; strike invuln 1-9; projectile |
| 623L | 623L | Eclipse | special | 8 | 9 | 30 | 46 | LA+47 | -20 | 1050 | mid | strike invuln 1-7; launch |
| 623M | 623M | Eclipse | special | 9 | 9 | 33 | 50 | LA+48 | -23 | 1150 | mid | strike invuln 1-8; launch |
| 623H | 623H | Eclipse | special | 10 | 9 | 36 | 54 | LA+48 | -26 | 1250 | mid | all invuln 1-9; launch |
| 623MH | 623MH | Eclipse, oath | oath | 7 | 14 | 34 | 54 | LA+56 | -29 | 650+850 | mid | 1 bar; all invuln 1-13; launch |
| 22L | 22L | Edict | special | 25 | 2 | 22 | 48 | LA+62 | -5 | 800 | mid | projectile; launch |
| 22M | 22M | Edict | special | 25 | 2 | 22 | 48 | LA+62 | -5 | 800 | mid | projectile; launch |
| 22H | 22H | Edict | special | 25 | 2 | 22 | 48 | LA+62 | -5 | 800 | mid | projectile; launch |
| 22LM | 22LM | Edict, oath | oath | 19 | 2 | 22 | 42 | LA+66 | -5 | 700 | mid | 1 bar; projectile; launch |
| 41236L | 41236L | Kneel | special | 8 | 2 | 44 | 53 | KD+98 | - | 1550 | throw | no escape; hard |
| 41236M | 41236M | Kneel | special | 10 | 2 | 44 | 55 | KD+98 | - | 1700 | throw | no escape; hard |
| 41236H | 41236H | Kneel | special | 12 | 2 | 44 | 57 | KD+98 | - | 1850 | throw | no escape; hard |
| 41236LM | 41236LM | Kneel, oath | oath | 7 | 2 | 42 | 50 | KD+98 | - | 2300 | throw | 1 bar; strike invuln 1-7; no escape; hard |
| 63214L | 63214L | Tithe | special | 19 | 2 | 22 | 42 | +1 | -7 | 750 | overhead | needs moons >= 1, spends 1; projectile |
| 63214M | 63214M | Tithe | special | 19 | 2 | 22 | 42 | +1 | -7 | 750 | overhead | needs moons >= 1, spends 1; projectile |
| 63214H | 63214H | Tithe | special | 19 | 2 | 22 | 42 | +1 | -7 | 750 | overhead | needs moons >= 1, spends 1; projectile |
| 63214LM | 63214LM | Tithe, oath | oath | 15 | 2 | 20 | 36 | GB+57 | -5 | 400 | overhead | needs moons >= 1, spends 1; 1 bar; projectile; bounce |
| 236236H | 236236H | Nine moons | super | 9 | 38 | 34 | 80 | HKD+69 | -16 | 240+240+240+240+240+240+240+240+240+1500 | mid | 4 bars; all invuln 1-10; hard |
| T | T | Gather | trait | 21 | 1 | 10 | 31 | - | - | - | - |  |
| 2T | 2T | A new rule | trait | 31 | 1 | 10 | 41 | - | - | - | - |  |
| IX | IX | Regency vow | vow | 17 | 3 | 22 | 41 | +6 | -10 | 200 | mid |  |
| X | X | Come here, child | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1400 | throw | escape 7; down |
| 4X | 4X | Bow | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1400 | throw | escape 7; down |

### Tin Prophet (`tin_prophet`), health 11000, 84 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Rivet jab | normal | 5 | 2 | 9 | 15 | +3 | 0 | 340 | high | close (<= 90 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long rivet | normal | 6 | 3 | 10 | 18 | +1 | -2 | 340 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Tick | normal | 6 | 2 | 11 | 18 | +2 | -2 | 340 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Tock | normal | 9 | 3 | 19 | 30 | KD+50 | -6 | 500 | mid | string only; special-cancel; down |
| c5M | 5M | Plate elbow | normal | 8 | 3 | 14 | 24 | +2 | -1 | 620 | mid | close (<= 90 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Verge thrust | normal | 10 | 3 | 16 | 28 | 0 | -4 | 670 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Second chime | normal | 10 | 3 | 17 | 29 | +1 | -4 | 560 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Third chime | normal | 13 | 3 | 23 | 38 | LA+64 | -8 | 900 | mid | string only; special-cancel; launch |
| c5H | 5H | Mainspring | normal | 10 | 3 | 21 | 33 | 0 | -5 | 950 | mid | close (<= 96 cm); chains to 5HH; special-cancel |
| f5H | 5H | Minute hand | normal | 14 | 4 | 21 | 38 | 0 | -6 | 1060 | mid | special-cancel |
| 5HH | 5H | Wound up | normal | 12 | 3 | 25 | 39 | KD+47 | -10 | 840 | mid | string only; special-cancel; down |
| 2L | 2L | Low rivet | normal | 5 | 2 | 9 | 15 | +2 | -1 | 280 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low tick | normal | 6 | 2 | 10 | 17 | +2 | -2 | 280 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Gear kick | normal | 9 | 3 | 16 | 27 | -1 | -4 | 560 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Cog sweep | normal | 11 | 3 | 17 | 30 | 0 | -4 | 500 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Rising gear | normal | 14 | 3 | 25 | 41 | LA+65 | -11 | 840 | mid | string only; special-cancel; launch |
| 2H | 2H | Pendulum sweep | normal | 12 | 3 | 25 | 39 | KD+37 | -12 | 950 | low | special-cancel; down |
| dL | 5L | Bellows jab | command | 9 | 3 | 13 | 24 | +1 | -2 | 450 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Bellows knee | command | 11 | 3 | 16 | 29 | +1 | -3 | 670 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Bellows ram | command | 13 | 4 | 21 | 37 | WS+40 | -7 | 1010 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air rivet | air | 7 | 8 | 9 | 23 | +10 | +7 | 390 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air tick | air | 7 | 5 | 11 | 22 | +10 | +7 | 340 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air plate | air | 9 | 5 | 13 | 26 | +13 | +10 | 620 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air gears | air | 9 | 4 | 13 | 25 | KD+58 | +8 | 500 | overhead | string only; down |
| j.H | j.H | Bell drop | air | 11 | 6 | 15 | 31 | +16 | +12 | 950 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Bell again | air | 11 | 4 | 15 | 29 | GB+70 | +7 | 670 | overhead | string only; bounce |
| j.2M | j.2M | Weighted knee | air | 9 | 10 | 11 | 29 | +10 | +7 | 560 | overhead | chains to j.H |
| j.4H | j.4H | Back plate | air | 12 | 5 | 15 | 31 | +15 | +11 | 900 | overhead |  |
| j.6M | j.6M | Pendulum | air | 10 | 8 | 13 | 30 | +12 | +9 | 330+400 | overhead | special-cancel |
| 6L | 6L | Wind-up jab | command | 11 | 2 | 12 | 24 | +2 | -1 | 430 | high | chains to 6LL |
| 6LL | 6L | Wind and strike | command | 9 | 2 | 15 | 25 | +1 | -4 | 400 | mid | string only; special-cancel |
| 4L | 4L | Escapement | command | 7 | 4 | 13 | 23 | -1 | -5 | 360 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Escapement up | command | 8 | 3 | 15 | 25 | +1 | -6 | 340 | high | string only; special-cancel |
| 3L | 3L | Ratchet | command | 8 | 2 | 12 | 21 | 0 | -3 | 310 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Ratchet up | command | 9 | 3 | 14 | 25 | 0 | -5 | 360 | mid | string only; special-cancel |
| 6M | 6M | Striker | command | 23 | 3 | 15 | 40 | +1 | -3 | 730 | overhead | chains to 6MM |
| 6MM | 6M | Strike the hour | command | 13 | 3 | 19 | 34 | KD+50 | -7 | 620 | mid | string only; special-cancel; down |
| 4M | 4M | Bronze guard | command | 13 | 3 | 19 | 34 | -1 | -7 | 670 | mid | armour 1 hit 2-14; chains to 6H; special-cancel |
| 3M | 3M | Low pendulum | command | 12 | 3 | 18 | 32 | 0 | -6 | 560 | low | special-cancel |
| 6H | 6H | Bell press | command | 19 | 3 | 21 | 42 | WS+41 | -7 | 1120 | mid | armour 1 hit 2-14; chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Bell ram | command | 15 | 4 | 23 | 41 | KD+45 | -12 | 780 | mid | string only; down |
| 4H | 4H | Chime up | command | 12 | 5 | 22 | 38 | -4 | -10 | 950 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Chime higher | command | 13 | 3 | 25 | 40 | LA+58 | -13 | 730 | high | string only; special-cancel; launch |
| 3H | 3H | Spring loaded | command | 13 | 3 | 26 | 41 | LA+64 | -13 | 900 | mid | special-cancel; launch |
| 1H | 1H | Counterweight | command | 18 | 4 | 28 | 49 | HKD+53 | -17 | 1010 | low | hard |
| j.2H | j.2H | Dead weight | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 900 | overhead | bounce |
| 236L | 236L | Palm bell | special | 15 | 2 | 24 | 40 | +1 | -9 | 750 | mid | needs module <= 0; projectile |
| 236M | 236M | Palm bell | special | 16 | 2 | 24 | 41 | +1 | -9 | 750 | mid | needs module <= 0; projectile |
| 236H | 236H | Palm bell | special | 17 | 2 | 24 | 42 | +1 | -9 | 750 | mid | needs module <= 0; projectile |
| 236LM | 236LM | Palm bell, oath | oath | 13 | 2 | 20 | 34 | +1 | -5 | 330 x3 | mid | needs module <= 0; 1 bar; projectile |
| 236L.l | 236L | Lamp flame | special | 12 | 12 | 20 | 43 | +1 | -7 | 220+220+330 | mid | needs module <= 1 |
| 236M.l | 236M | Lamp flame | special | 14 | 12 | 21 | 46 | 0 | -8 | 220+220+330 | mid | needs module <= 1 |
| 236H.l | 236H | Lamp flame | special | 16 | 12 | 22 | 49 | -1 | -9 | 220+220+330 | mid | needs module <= 1 |
| 236LM.l | 236LM | Lamp flame, oath | oath | 11 | 20 | 22 | 52 | KD+46 | -9 | 220+220+220+220+400 | mid | needs module <= 1; 1 bar; down |
| 236L.m | 236L | Mason's palm | special | 14 | 4 | 22 | 39 | +1 | -7 | 950 | mid | needs module >= 2; armour 1 hit 1-13 |
| 236M.m | 236M | Mason's palm | special | 16 | 4 | 23 | 42 | 0 | -8 | 1000 | mid | needs module >= 2; armour 1 hit 1-15 |
| 236H.m | 236H | Mason's palm | special | 18 | 4 | 24 | 45 | WS+40 | -9 | 1050 | mid | needs module >= 2; armour 1 hit 1-17; wallsplat |
| 236LM.m | 236LM | Mason's palm, oath | oath | 13 | 4 | 22 | 38 | WS+42 | -7 | 1200 | mid | needs module >= 2; 1 bar; armour 2 hits 1-12; wallsplat |
| 214L | 214L | Clapper | special | 21 | 4 | 16 | 40 | +3 | -3 | 850 | overhead |  |
| 214M | 214M | Clapper | special | 24 | 4 | 16 | 43 | +3 | -3 | 900 | overhead |  |
| 214H | 214H | Clapper | special | 27 | 4 | 16 | 46 | GB+59 | -3 | 950 | overhead | bounce |
| 214LM | 214LM | Clapper, oath | oath | 17 | 8 | 20 | 44 | GB+56 | -4 | 600+700 | overhead/mid | 1 bar; armour 1 hit 1-15; bounce |
| 623L | 623L | Bellows rise | special | 8 | 8 | 30 | 45 | LA+48 | -19 | 1050 | mid | strike invuln 1-7; launch |
| 623M | 623M | Bellows rise | special | 9 | 8 | 33 | 49 | LA+49 | -22 | 1150 | mid | strike invuln 1-8; launch |
| 623H | 623H | Bellows rise | special | 10 | 8 | 36 | 53 | LA+49 | -25 | 1250 | mid | all invuln 1-9; launch |
| 623MH | 623MH | Bellows rise, oath | oath | 7 | 15 | 36 | 57 | LA+53 | -32 | 650+900 | mid | 1 bar; all invuln 1-13; launch |
| 22L | 22L | Toll | special | 16 | 5 | 20 | 40 | -2 | -9 | 700 | low |  |
| 22M | 22M | Toll | special | 18 | 5 | 20 | 42 | -2 | -9 | 750 | low |  |
| 22H | 22H | Toll | special | 20 | 5 | 20 | 44 | KD+43 | -9 | 800 | low | down |
| 22LM | 22LM | Toll, oath | oath | 13 | 6 | 22 | 40 | LA+58 | -11 | 750 | low | 1 bar; armour 1 hit 1-12; launch |
| 41236L | 41236L | Belfry | special | 8 | 2 | 46 | 55 | KD+84 | - | 1600 | throw | no escape; hard |
| 41236M | 41236M | Belfry | special | 10 | 2 | 46 | 57 | KD+84 | - | 1750 | throw | no escape; hard |
| 41236H | 41236H | Belfry | special | 12 | 2 | 46 | 59 | KD+84 | - | 1900 | throw | no escape; hard |
| 41236LM | 41236LM | Belfry, oath | oath | 7 | 2 | 44 | 52 | KD+84 | - | 2300 | throw | 1 bar; strike invuln 1-7; no escape; hard |
| 63214L | 63214L | Hour hand | special | 17 | 4 | 22 | 42 | -1 | -9 | 850 | mid |  |
| 63214M | 63214M | Hour hand | special | 19 | 4 | 24 | 46 | -3 | -11 | 900 | mid |  |
| 63214H | 63214H | Hour hand | special | 21 | 4 | 26 | 50 | WS+35 | -13 | 950 | mid | wallsplat |
| 63214LM | 63214LM | Hour hand, oath | oath | 15 | 10 | 20 | 44 | WS+44 | -5 | 600+650 | mid | 1 bar; armour 1 hit 1-14; wallsplat |
| 236236H | 236236H | Grandsire | super | 9 | 36 | 36 | 80 | HKD+67 | -47 | 380+380+380+380+380+1600 | mid | 4 bars; all invuln 1-10; armour 9 hits 11-30; hard |
| T | T | Change arms | trait | 23 | 1 | 6 | 29 | - | - | - | - |  |
| 2T | 2T | Bellows | trait | 9 | 1 | 14 | 23 | - | - | - | - |  |
| IX | IX | Clockwork vow | vow | 17 | 3 | 22 | 41 | +6 | -10 | 200 | mid |  |
| X | X | Carry | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1350 | throw | escape 7; down |
| 4X | 4X | Turn of the hour | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1350 | throw | escape 7; down |

### Tremolo (`tremolo`), health 10600, 81 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Tine tap | normal | 4 | 2 | 8 | 13 | +4 | +2 | 320 | high | close (<= 79 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Long tine | normal | 5 | 3 | 9 | 16 | +2 | 0 | 320 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second tine | normal | 5 | 2 | 10 | 16 | +3 | 0 | 320 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Overtone | normal | 8 | 3 | 18 | 28 | KD+51 | -5 | 490 | mid | string only; special-cancel; down |
| c5M | 5M | Fork butt | normal | 7 | 3 | 13 | 22 | +3 | 0 | 590 | mid | close (<= 79 cm); chains to 5MM, c5H, f5H, 2H, 3H; special-cancel |
| f5M | 5M | Fork thrust | normal | 9 | 3 | 15 | 26 | +1 | -3 | 650 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Harmonic | normal | 9 | 3 | 16 | 27 | +2 | -3 | 540 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Upper harmonic | normal | 12 | 3 | 22 | 36 | LA+65 | -7 | 860 | mid | string only; special-cancel; launch |
| c5H | 5H | Shear | normal | 9 | 3 | 20 | 31 | +1 | -4 | 920 | mid | close (<= 84 cm); chains to 5HH; special-cancel |
| f5H | 5H | Wide swing | normal | 13 | 4 | 20 | 36 | +1 | -5 | 1030 | mid | special-cancel |
| 5HH | 5H | Full swing | normal | 11 | 3 | 24 | 37 | KD+48 | -9 | 810 | mid | string only; special-cancel; down |
| 2L | 2L | Low tine | normal | 4 | 2 | 8 | 13 | +3 | +1 | 270 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Low tine again | normal | 5 | 2 | 9 | 15 | +3 | 0 | 270 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Shin strike | normal | 8 | 3 | 15 | 25 | 0 | -3 | 540 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Sweeping tine | normal | 10 | 3 | 16 | 28 | +1 | -3 | 490 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Rising fork | normal | 13 | 3 | 24 | 39 | LA+66 | -10 | 810 | mid | string only; special-cancel; launch |
| 2H | 2H | Floor sweep | normal | 11 | 3 | 24 | 37 | KD+38 | -11 | 920 | low | special-cancel; down |
| dL | 5L | Hover jab | command | 8 | 3 | 12 | 22 | +2 | -1 | 430 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Hover knee | command | 10 | 3 | 15 | 27 | +2 | -2 | 650 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Span charge | command | 12 | 4 | 20 | 35 | WS+41 | -6 | 970 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air tine | air | 6 | 8 | 8 | 21 | +10 | +7 | 380 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air tine twice | air | 6 | 5 | 10 | 20 | +10 | +7 | 320 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air knee | air | 8 | 5 | 12 | 24 | +13 | +10 | 590 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air turn | air | 8 | 4 | 12 | 23 | KD+58 | +8 | 490 | overhead | string only; down |
| j.H | j.H | Downstroke | air | 10 | 6 | 14 | 29 | +16 | +12 | 920 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Second stroke | air | 10 | 4 | 14 | 27 | GB+70 | +7 | 650 | overhead | string only; bounce |
| j.2M | j.2M | Falling knee | air | 8 | 10 | 10 | 27 | +10 | +7 | 540 | overhead | chains to j.H |
| j.4H | j.4H | Back stroke | air | 11 | 5 | 14 | 29 | +15 | +11 | 860 | overhead |  |
| j.6M | j.6M | Air spin swing | air | 9 | 8 | 12 | 28 | +12 | +9 | 320+390 | overhead | special-cancel |
| 6L | 6L | Tuning tap | command | 10 | 2 | 11 | 22 | +3 | 0 | 410 | high | chains to 6LL |
| 6LL | 6L | Tap and turn | command | 8 | 2 | 14 | 23 | +2 | -3 | 390 | mid | string only; special-cancel |
| 4L | 4L | Fork guard | command | 6 | 4 | 12 | 21 | 0 | -4 | 350 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Guard and lift | command | 7 | 3 | 14 | 23 | +2 | -5 | 320 | high | string only; special-cancel |
| 3L | 3L | Ankle tap | command | 7 | 2 | 11 | 19 | +1 | -2 | 300 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Tap and rise | command | 8 | 3 | 13 | 23 | +1 | -4 | 350 | mid | string only; special-cancel |
| 6M | 6M | Hammer note | command | 22 | 3 | 14 | 38 | +2 | -2 | 700 | overhead | chains to 6MM |
| 6MM | 6M | Hammer down | command | 12 | 3 | 18 | 32 | KD+51 | -6 | 590 | mid | string only; special-cancel; down |
| 4M | 4M | Brace the span | command | 12 | 3 | 18 | 32 | 0 | -6 | 650 | mid | armour 1 hit 3-12; chains to 6H; special-cancel |
| 3M | 3M | Low glide | command | 11 | 3 | 17 | 30 | +1 | -5 | 540 | low | special-cancel |
| 6H | 6H | Load bearing | command | 18 | 3 | 20 | 40 | WS+42 | -6 | 1080 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Overload | command | 14 | 4 | 22 | 39 | KD+46 | -11 | 760 | mid | string only; down |
| 4H | 4H | Uplift | command | 11 | 5 | 21 | 36 | -3 | -9 | 920 | high | chains to 4HH; special-cancel |
| 4HH | 4H | Lift higher | command | 12 | 3 | 24 | 38 | LA+59 | -12 | 700 | high | string only; special-cancel; launch |
| 3H | 3H | Keystone up | command | 12 | 3 | 25 | 39 | LA+65 | -12 | 860 | mid | special-cancel; launch |
| 1H | 1H | Shear sweep | command | 17 | 4 | 27 | 47 | HKD+54 | -16 | 970 | low | hard |
| j.2H | j.2H | Plumb line | air | 12 | 20 | 4 | 35 | GB+64 | 0 | 860 | overhead | bounce |
| j.236L | j.236L | Air heat note | special | 12 | 8 | 16 | 35 | +18 | +10 | 330+330 | mid |  |
| j.236M | j.236M | Air heat note | special | 14 | 8 | 16 | 37 | +18 | +10 | 330+360 | mid |  |
| j.236H | j.236H | Air heat note | special | 16 | 8 | 16 | 39 | +18 | +10 | 330+390 | mid |  |
| j.236LM | j.236LM | Air heat note, oath | oath | 10 | 12 | 14 | 35 | KD+58 | +12 | 300+300+450 | mid | 1 bar; down |
| 236L | 236L | Heat note | special | 13 | 8 | 22 | 42 | 0 | -8 | 350+350 | mid |  |
| 236M | 236M | Heat note | special | 15 | 8 | 23 | 45 | -1 | -9 | 350+380 | mid |  |
| 236H | 236H | Heat note | special | 17 | 8 | 24 | 48 | -2 | -10 | 350+420 | mid |  |
| 236LM | 236LM | Heat note, oath | oath | 11 | 12 | 20 | 42 | WS+44 | -5 | 300+300+500 | mid | 1 bar; wallsplat |
| 214L | 214L | Frost note | special | 15 | 6 | 16 | 36 | +1 | -6 | 650 | low |  |
| 214M | 214M | Frost note | special | 17 | 6 | 17 | 39 | 0 | -7 | 700 | low |  |
| 214H | 214H | Frost note | special | 19 | 6 | 22 | 46 | KD+40 | -12 | 750 | low | down |
| 214LM | 214LM | Frost note, oath | oath | 13 | 8 | 20 | 40 | LA+63 | -6 | 450+450 | low | 1 bar; launch |
| 623L | 623L | Lift | special | 7 | 8 | 28 | 42 | LA+50 | -17 | 1000 | mid | strike invuln 1-6; launch |
| 623M | 623M | Lift | special | 8 | 8 | 31 | 46 | LA+51 | -20 | 1100 | mid | strike invuln 1-7; launch |
| 623H | 623H | Lift | special | 9 | 8 | 34 | 50 | LA+51 | -23 | 1200 | mid | all invuln 1-8; launch |
| 623MH | 623MH | Lift, oath | oath | 6 | 15 | 34 | 54 | LA+55 | -30 | 600+850 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Holding note | special | 16 | 2 | 22 | 39 | +3 | -7 | 650 | mid | projectile |
| 22M | 22M | Holding note | special | 16 | 2 | 22 | 39 | +3 | -7 | 650 | mid | projectile |
| 22H | 22H | Holding note | special | 16 | 2 | 22 | 39 | +3 | -7 | 650 | mid | projectile |
| 22LM | 22LM | Holding note, oath | oath | 13 | 2 | 20 | 34 | LA+61 | -3 | 550 | mid | 1 bar; projectile; launch |
| 41236L | 41236L | Load test | special | 7 | 2 | 44 | 52 | KD+84 | - | 1500 | throw | no escape; hard |
| 41236M | 41236M | Load test | special | 9 | 2 | 44 | 54 | KD+84 | - | 1650 | throw | no escape; hard |
| 41236H | 41236H | Load test | special | 11 | 2 | 44 | 56 | KD+84 | - | 1800 | throw | no escape; hard |
| 41236LM | 41236LM | Load test, oath | oath | 6 | 2 | 42 | 49 | KD+84 | - | 2200 | throw | 1 bar; strike invuln 1-6; no escape; hard |
| 63214L | 63214L | Capstone | special | 20 | 3 | 17 | 39 | +1 | -4 | 750 | overhead | throw invuln 3-15 |
| 63214M | 63214M | Capstone | special | 24 | 3 | 17 | 43 | +1 | -4 | 800 | overhead | throw invuln 3-19 |
| 63214H | 63214H | Capstone | special | 28 | 3 | 17 | 47 | GB+59 | -4 | 850 | overhead | throw invuln 3-23; bounce |
| 63214LM | 63214LM | Capstone, oath | oath | 17 | 6 | 18 | 40 | GB+59 | -1 | 600+650 | overhead/mid | 1 bar; bounce |
| 236236H | 236236H | Every stone | super | 9 | 34 | 34 | 76 | HKD+69 | -16 | 280+280+280+280+280+280+1500 | mid | 4 bars; all invuln 1-10; hard |
| T | T | Take off | trait | 13 | 1 | 4 | 17 | - | - | - | - | needs flying <= 0 |
| j.T | j.T | Land | trait | 7 | 1 | 6 | 13 | - | - | - | - | needs flying >= 1 |
| 2T | 2T | Strike the fork | trait | 9 | 3 | 16 | 27 | -2 | -6 | 200 | mid |  |
| IX | IX | Span vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Lift and drop | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1300 | throw | escape 7; down |
| 4X | 4X | Over the span | throw | 5 | 2 | 22 | 28 | KD+78 | - | 1300 | throw | escape 7; down |

### Understory (`understory`), health 9800, 76 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Palm brush | normal | 4 | 2 | 8 | 13 | +4 | +1 | 290 | high | close (<= 77 cm); chains to 5LL, c5M, f5M, 2M; special-cancel |
| f5L | 5L | Vine flick | normal | 5 | 3 | 9 | 16 | +2 | -1 | 290 | high | chains to 5LL, f5M, 2M; special-cancel |
| 5LL | 5L | Second vine | normal | 5 | 2 | 10 | 16 | +3 | -1 | 290 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Root graft | normal | 7 | 3 | 17 | 26 | KD+52 | -5 | 430 | mid | string only; special-cancel; down |
| c5M | 5M | Knot elbow | normal | 6 | 3 | 12 | 20 | +3 | 0 | 520 | mid | close (<= 77 cm); chains to 5MM, c5H, f5H, 2H, 3H, 1M; special-cancel |
| f5M | 5M | Vine strike | normal | 8 | 3 | 15 | 25 | 0 | -4 | 570 | mid | chains to 5MM, f5H, 2H; special-cancel |
| 5MM | 5M | Vine again | normal | 8 | 3 | 15 | 25 | +2 | -3 | 480 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Spring up | normal | 11 | 3 | 21 | 34 | LA+66 | -7 | 760 | mid | string only; special-cancel; launch |
| c5H | 5H | Stump hammer | normal | 8 | 3 | 19 | 29 | +1 | -4 | 810 | mid | close (<= 82 cm); chains to 5HH; special-cancel |
| f5H | 5H | Cloak swing | normal | 12 | 4 | 19 | 34 | +1 | -5 | 900 | mid | special-cancel |
| 5HH | 5H | Cloak turn | normal | 10 | 3 | 23 | 35 | KD+49 | -9 | 710 | mid | string only; special-cancel; down |
| 2L | 2L | Moss tap | normal | 4 | 3 | 8 | 14 | +2 | -1 | 240 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Moss again | normal | 5 | 2 | 9 | 15 | +3 | -1 | 240 | low | string only; chains to 2M, 3M; special-cancel |
| 2M | 2M | Leaf litter kick | normal | 7 | 3 | 14 | 23 | 0 | -3 | 480 | low | chains to 2MM, 2H; special-cancel |
| 2MM | 2M | Loam knee | normal | 9 | 3 | 15 | 26 | +1 | -3 | 430 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Root rise | normal | 12 | 3 | 23 | 37 | LA+67 | -10 | 710 | mid | string only; special-cancel; launch |
| 2H | 2H | Undergrowth sweep | normal | 11 | 4 | 23 | 37 | KD+38 | -12 | 810 | low | special-cancel; down |
| dL | 5L | Track step | command | 7 | 3 | 11 | 20 | +2 | -1 | 380 | mid | from a dash; chains to c5M, f5M, 2M; special-cancel |
| dM | 5M | Ranger knee | command | 9 | 3 | 14 | 25 | +2 | -2 | 570 | mid | from a dash; chains to c5H, 3H; special-cancel |
| dH | 5H | Deadfall shoulder | command | 11 | 4 | 19 | 33 | WS+42 | -6 | 860 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Seed knee | air | 5 | 8 | 7 | 19 | +9 | +6 | 330 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Seed twice | air | 5 | 5 | 9 | 18 | +9 | +6 | 290 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Canopy elbow | air | 7 | 5 | 11 | 22 | +12 | +9 | 520 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Canopy turn | air | 7 | 4 | 11 | 21 | KD+58 | +7 | 430 | overhead | string only; down |
| j.H | j.H | Windfall | air | 9 | 6 | 13 | 27 | +15 | +11 | 810 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Second windfall | air | 9 | 4 | 13 | 25 | GB+70 | +6 | 570 | overhead | string only; bounce |
| j.2M | j.2M | Steep descent | air | 7 | 10 | 9 | 25 | +9 | +6 | 480 | overhead | chains to j.H |
| j.4H | j.4H | Back heel | air | 10 | 5 | 13 | 27 | +14 | +10 | 760 | overhead |  |
| j.6M | j.6M | Spore twirl | air | 8 | 8 | 11 | 26 | +11 | +8 | 280+340 | overhead | special-cancel |
| 6L | 6L | Thorn jab | command | 7 | 3 | 11 | 20 | +1 | -2 | 320 | high | chains to 2M; special-cancel |
| 4L | 4L | Bramble guard | command | 6 | 4 | 12 | 21 | 0 | -4 | 300 | high | chains to 4LL; special-cancel |
| 4LL | 4L | Bramble lift | command | 7 | 3 | 14 | 23 | +2 | -5 | 300 | high | string only; special-cancel |
| 3L | 3L | Root tap | command | 6 | 2 | 10 | 17 | +2 | -1 | 260 | low | chains to 3LL; special-cancel |
| 3LL | 3L | Root and rise | command | 8 | 3 | 13 | 23 | +1 | -4 | 320 | mid | string only; special-cancel |
| 6M | 6M | Falling log | command | 20 | 3 | 14 | 36 | +2 | -2 | 650 | overhead | chains to 6MM |
| 6MM | 6M | Nurse log | command | 11 | 3 | 18 | 31 | KD+51 | -6 | 520 | mid | string only; special-cancel; down |
| 4M | 4M | Moss pull | command | 8 | 8 | 15 | 30 | +2 | -3 | 300+360 | mid | chains to 6H; special-cancel |
| 3M | 3M | Belly crawl | command | 13 | 6 | 16 | 34 | -1 | -8 | 520 | low | chains to 2H; special-cancel |
| 1M | 1M | Ankle root | command | 9 | 3 | 15 | 26 | +1 | -4 | 460 | low | chains to 2H; special-cancel |
| 6H | 6H | Deadwood ram | command | 17 | 3 | 20 | 39 | WS+42 | -6 | 980 | mid | chains to 6HH; special-cancel; wallsplat |
| 6HH | 6H | Deadwood fall | command | 13 | 4 | 22 | 38 | KD+46 | -11 | 700 | mid | string only; down |
| 4H | 4H | Canopy reach | command | 10 | 5 | 21 | 35 | -3 | -9 | 820 | high | special-cancel |
| 3H | 3H | Sprout | command | 11 | 3 | 24 | 37 | LA+66 | -11 | 780 | mid | special-cancel; launch |
| 1H | 1H | Mud drag | command | 15 | 4 | 26 | 44 | HKD+55 | -15 | 880 | low | hard |
| j.2H | j.2H | Rotfall | air | 12 | 20 | 4 | 35 | GB+66 | +2 | 780 | overhead | bounce |
| j.8M | j.8M | Canopy catch | air | 7 | 5 | 13 | 24 | +12 | +8 | 480 | mid |  |
| 236L | 236L | Charm pollen | special | 15 | 2 | 22 | 38 | -3 | -9 | 300 x2 | mid | projectile |
| 236M | 236M | Charm pollen | special | 15 | 2 | 22 | 38 | -3 | -9 | 300 x2 | mid | projectile |
| 236H | 236H | Charm pollen | special | 15 | 2 | 22 | 38 | -3 | -9 | 300 x2 | mid | projectile |
| 236LM | 236LM | Charm pollen, oath | oath | 13 | 2 | 20 | 34 | LA+57 | -5 | 300 x2 | mid | 1 bar; projectile; launch |
| 214L | 214L | Root snare | special | 21 | 2 | 20 | 42 | LA+61 | -5 | 550 | low | projectile; launch |
| 214M | 214M | Root snare | special | 21 | 2 | 20 | 42 | LA+61 | -5 | 550 | low | projectile; launch |
| 214H | 214H | Root snare | special | 21 | 2 | 20 | 42 | LA+61 | -5 | 550 | low | projectile; launch |
| 214LM | 214LM | Root snare, oath | oath | 17 | 2 | 20 | 38 | LA+64 | -5 | 450 | low | 1 bar; projectile; launch |
| 623L | 623L | Thorn rise | special | 5 | 10 | 26 | 40 | LA+55 | -12 | 400+450 | mid | strike invuln 1-3; launch |
| 623M | 623M | Thorn rise | special | 6 | 10 | 29 | 44 | LA+56 | -15 | 450+500 | mid | strike invuln 1-5; launch |
| 623H | 623H | Thorn rise | special | 7 | 10 | 32 | 48 | LA+56 | -18 | 500+550 | mid | all invuln 1-6; launch |
| 623MH | 623MH | Thorn rise, oath | oath | 6 | 16 | 32 | 53 | LA+59 | -19 | 450+450+600 | mid | 1 bar; all invuln 1-12; launch |
| 22L | 22L | Burrow | special | 23 | 4 | 20 | 46 | LA+62 | -5 | 750 | mid | all invuln 5-20; launch |
| 22M | 22M | Burrow | special | 27 | 4 | 20 | 50 | LA+62 | -5 | 750 | mid | all invuln 5-24; launch |
| 22H | 22H | Burrow | special | 31 | 4 | 20 | 54 | LA+62 | -5 | 750 | mid | all invuln 5-28; launch |
| 22LM | 22LM | Burrow, oath | oath | 23 | 4 | 18 | 44 | LA+68 | -3 | 800 | mid | 1 bar; all invuln 5-21; launch |
| 41236L | 41236L | Vine lash | special | 14 | 8 | 22 | 43 | KD+43 | -10 | 350+400 | low | down |
| 41236M | 41236M | Vine lash | special | 16 | 8 | 22 | 45 | KD+43 | -10 | 350+400 | low | down |
| 41236H | 41236H | Vine lash | special | 18 | 8 | 22 | 47 | KD+43 | -10 | 350+400 | low | down |
| 41236LM | 41236LM | Vine lash, oath | oath | 13 | 12 | 20 | 44 | LA+61 | -3 | 400+400+500 | low/mid | 1 bar; launch |
| 63214L | 63214L | Fruiting body | special | 13 | 5 | 22 | 39 | -2 | -10 | 450 | mid |  |
| 63214M | 63214M | Fruiting body | special | 15 | 5 | 22 | 41 | -2 | -10 | 450 | mid |  |
| 63214H | 63214H | Fruiting body | special | 17 | 5 | 22 | 43 | LA+56 | -10 | 450 | mid | launch |
| 63214LM | 63214LM | Fruiting body, oath | oath | 11 | 6 | 22 | 38 | LA+58 | -9 | 550 | mid | 1 bar; projectile invuln 1-10; launch |
| 236236H | 236236H | Old growth | super | 10 | 30 | 34 | 73 | HKD+77 | -19 | 600+600+600+1200 | low/mid | 4 bars; all invuln 1-12; hard |
| T | T | Sow | trait | 13 | 1 | 12 | 25 | - | - | - | - | needs seeds >= 1, spends 1; special-cancel |
| 2T | 2T | Walk the roots | trait | 11 | 14 | 10 | 34 | - | - | - | - | needs beds >= 1; all invuln 10-24 |
| IX | IX | Rootbound vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |
| X | X | Lie down | throw | 5 | 2 | 22 | 28 | KD+71 | - | 1150 | throw | escape 7; down |
| 4X | 4X | Leaf litter | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1150 | throw | escape 7; down |

### Velvet Hammer (`velvet_hammer`), health 10500, 82 moves

| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| c5L | 5L | Guard-up jab | normal | 4 | 2 | 8 | 13 | +4 | +1 | 280 | high | close (<= 80 cm); chains to 5LL, c5M, f5M, f5M.f, 2M; special-cancel |
| f5L | 5L | Stepping jab | normal | 5 | 3 | 9 | 16 | +2 | -1 | 280 | high | chains to 5LL, f5M, f5M.f, 2M; special-cancel |
| 5LL | 5L | Double jab | normal | 5 | 2 | 10 | 16 | +3 | -1 | 280 | high | string only; chains to 5LLL; special-cancel |
| 5LLL | 5L | Triple jab | normal | 6 | 3 | 18 | 26 | KD+51 | -6 | 420 | mid | string only; special-cancel; down |
| c5M | 5M | Inside elbow | normal | 5 | 3 | 13 | 20 | +4 | -1 | 520 | mid | close (<= 80 cm); chains to 5MM, c5H, c5H.f, f5H, f5H.f, 2H, 2H.f, 3H; special-cancel |
| f5M | 5M | Maul push | normal | 7 | 3 | 15 | 24 | +2 | -4 | 560 | mid | needs maul >= 1; chains to 5MM, f5H, f5H.f, 2H, 2H.f; special-cancel |
| 5MM | 5M | Short hook | normal | 7 | 3 | 16 | 25 | +3 | -4 | 470 | mid | string only; chains to 5MMH; special-cancel |
| 5MMH | 5H | Rising uppercut | normal | 10 | 3 | 22 | 34 | LA+65 | -8 | 750 | mid | string only; special-cancel; launch |
| c5H | 5H | Head-down maul | normal | 7 | 3 | 20 | 29 | +2 | -5 | 800 | mid | close (<= 85 cm); needs maul >= 1; chains to 5HH, 5HH.f; special-cancel |
| f5H | 5H | Long maul | normal | 12 | 5 | 21 | 37 | 0 | -8 | 890 | mid | needs maul >= 1; special-cancel |
| 5HH | 5H | Maul back across | normal | 9 | 3 | 24 | 35 | KD+48 | -10 | 710 | mid | needs maul >= 1; string only; special-cancel; down |
| 2L | 2L | Body jab | normal | 4 | 2 | 8 | 13 | +3 | 0 | 240 | low | chains to 2LL, c5L, f5L, 2M; special-cancel |
| 2LL | 2L | Body jab again | normal | 5 | 2 | 9 | 15 | +3 | -1 | 240 | low | string only; chains to 2M; special-cancel |
| 2M | 2M | Boot to the shin | normal | 6 | 3 | 15 | 23 | +1 | -4 | 470 | low | chains to 2MM, 2H, 2H.f; special-cancel |
| 2MM | 2M | Rising hook | normal | 8 | 3 | 16 | 26 | +2 | -4 | 420 | mid | string only; chains to 2MH; special-cancel |
| 2MH | 2H | Uppercut off the floor | normal | 11 | 3 | 24 | 37 | LA+66 | -11 | 710 | mid | string only; special-cancel; launch |
| 2H | 2H | Maul sweep | normal | 9 | 3 | 24 | 35 | KD+38 | -12 | 800 | low | needs maul >= 1; special-cancel; down |
| dL | 5L | Stepping-in jab | command | 6 | 3 | 12 | 20 | +3 | -2 | 380 | mid | from a dash; chains to c5M, f5M, f5M.f, 2M; special-cancel |
| dM | 5M | Stepping-in hook | command | 8 | 3 | 15 | 25 | +3 | -3 | 560 | mid | from a dash; chains to c5H, c5H.f, 3H; special-cancel |
| dH | 5H | Out of the corner | command | 10 | 4 | 20 | 33 | WS+41 | -7 | 850 | mid | from a dash; special-cancel; wallsplat |
| j.L | j.L | Air jab | air | 4 | 8 | 8 | 19 | +11 | +6 | 330 | overhead | chains to j.LL, j.M, j.H |
| j.LL | j.L | Air jab twice | air | 4 | 5 | 10 | 18 | +11 | +6 | 280 | overhead | string only; chains to j.M, j.H |
| j.M | j.M | Air hook | air | 6 | 5 | 12 | 22 | +14 | +9 | 520 | overhead | chains to j.MM, j.H; special-cancel |
| j.MM | j.M | Air hook twice | air | 6 | 4 | 12 | 21 | KD+58 | +7 | 420 | overhead | string only; down |
| j.H | j.H | Hammer fist from above | air | 8 | 6 | 14 | 27 | +17 | +11 | 800 | overhead | chains to j.HH; special-cancel |
| j.HH | j.H | Hammer fist again | air | 8 | 4 | 14 | 25 | GB+70 | +6 | 560 | overhead | string only; bounce |
| j.2M | j.2M | Knee off the top rope | air | 6 | 10 | 10 | 25 | +11 | +6 | 470 | overhead | chains to j.H |
| j.4H | j.4H | Back elbow in the air | air | 9 | 5 | 14 | 27 | +16 | +10 | 750 | overhead |  |
| j.6M | j.6M | Turning hook | air | 7 | 8 | 12 | 26 | +13 | +8 | 270+340 | overhead | special-cancel |
| f5M.f | 5M | Slip and cross | normal | 6 | 3 | 15 | 23 | +2 | -2 | 480 | mid | needs maul <= 0; chains to 5MM, f5H, f5H.f, 2H, 2H.f; special-cancel |
| c5H.f | 5H | Liver shot | normal | 7 | 3 | 20 | 29 | +2 | -4 | 700 | mid | close (<= 85 cm); needs maul <= 0; chains to 5HH.f; special-cancel |
| 5HH.f | 5H | Hook to the head | normal | 10 | 3 | 18 | 30 | KD+51 | -6 | 620 | mid | needs maul <= 0; string only; special-cancel; down |
| f5H.f | 5H | Overhand right | normal | 10 | 3 | 21 | 33 | +1 | -6 | 780 | mid | needs maul <= 0; special-cancel |
| 2H.f | 2H | Crouching hook | normal | 8 | 3 | 20 | 30 | KD+49 | -7 | 720 | mid | needs maul <= 0; special-cancel; down |
| 6L | 6L | Stiff jab | command | 7 | 3 | 12 | 21 | +1 | -2 | 320 | high | chains to 6LL; special-cancel |
| 6LL | 6L | Jab and cross | command | 9 | 3 | 13 | 24 | +3 | -3 | 360 | mid | string only; special-cancel |
| 4L | 4L | Lean-back jab | command | 6 | 4 | 13 | 22 | -2 | -5 | 300 | high | special-cancel |
| 3L | 3L | Toe tap with the head | command | 7 | 3 | 12 | 21 | -1 | -4 | 280 | low | needs maul >= 1; chains to 3LL; special-cancel |
| 3LL | 3L | Tap and lift | command | 10 | 3 | 14 | 26 | 0 | -5 | 320 | mid | string only; special-cancel |
| 6M | 6M | Over the top | command | 19 | 3 | 15 | 36 | +1 | -3 | 620 | overhead | special-cancel |
| 4M | 4M | One-two | command | 6 | 9 | 14 | 28 | +1 | -3 | 300+360 | high/mid | chains to 4MM; special-cancel |
| 4MM | 4M | And the hook | command | 10 | 3 | 18 | 30 | KD+51 | -8 | 460 | mid | string only; special-cancel; down |
| 3M | 3M | Haft along the floor | command | 11 | 3 | 18 | 31 | KD+47 | -6 | 540 | low | needs maul >= 1; special-cancel; down |
| 6H | 6H | Piston drive | command | 17 | 4 | 22 | 42 | WS+39 | -9 | 1000 | mid | needs maul >= 1; armour 1 hit 6-16; special-cancel; wallsplat |
| 4H | 4H | Elbow up | command | 10 | 5 | 21 | 35 | -3 | -9 | 800 | high | projectile invuln 3-12; chains to 4HH; special-cancel |
| 4HH | 4H | And the other elbow | command | 12 | 3 | 24 | 38 | LA+59 | -12 | 620 | high | string only; special-cancel; launch |
| 3H | 3H | Uppercut from the stool | command | 11 | 3 | 24 | 37 | LA+66 | -11 | 780 | mid | special-cancel; launch |
| 1H | 1H | Low maul swing | command | 16 | 4 | 26 | 45 | HKD+55 | -15 | 880 | low | needs maul >= 1; hard |
| j.2H | j.2H | Both fists down | air | 12 | 20 | 4 | 35 | GB+65 | +1 | 820 | overhead | bounce |
| j.8H | j.8H | Upward hook | air | 9 | 5 | 15 | 28 | +13 | +8 | 720 | mid |  |
| 41236L | 41236L | Storm rush | special | 13 | 4 | 20 | 36 | -1 | -7 | 750 | mid | projectile invuln 1-12 |
| 41236M | 41236M | Storm rush | special | 15 | 4 | 22 | 40 | -3 | -9 | 850 | mid | projectile invuln 1-14 |
| 41236H | 41236H | Storm rush | special | 17 | 4 | 24 | 44 | KD+44 | -11 | 950 | mid | projectile invuln 1-16; down |
| 41236LM | 41236LM | Storm rush, oath | oath | 13 | 10 | 20 | 42 | WS+40 | -6 | 450+650 | mid | 1 bar; projectile invuln 1-14; armour 1 hit 1-12; wallsplat |
| 214L | 214L | Thunderclap | special | 18 | 4 | 20 | 41 | +1 | -7 | 600 | mid |  |
| 214M | 214M | Thunderclap | special | 20 | 4 | 20 | 43 | +1 | -7 | 600 | mid |  |
| 214H | 214H | Thunderclap | special | 22 | 4 | 20 | 45 | LA+59 | -7 | 600 | mid | launch |
| 214LM | 214LM | Thunderclap, oath | oath | 17 | 8 | 20 | 44 | LA+67 | -6 | 450+600 | mid | 1 bar; launch |
| 623L | 623L | Storm uppercut | special | 5 | 5 | 28 | 37 | LA+53 | -14 | 750 | mid | strike invuln 1-4; launch |
| 623M | 623M | Storm uppercut | special | 6 | 5 | 32 | 42 | LA+53 | -18 | 850 | mid | all invuln 1-6; launch |
| 623H | 623H | Storm uppercut | special | 7 | 5 | 36 | 47 | LA+52 | -22 | 950 | mid | all invuln 1-7; launch |
| 623MH | 623MH | Storm uppercut, oath | oath | 5 | 12 | 32 | 48 | LA+59 | -25 | 500+700 | mid | 1 bar; all invuln 1-11; launch |
| 236L | 236L | Squall throw | special | 13 | 2 | 21 | 35 | +2 | -4 | 650 | mid | needs maul >= 1, spends 1; projectile |
| 236M | 236M | Squall throw | special | 14 | 2 | 22 | 37 | +1 | -5 | 650 | mid | needs maul >= 1, spends 1; projectile |
| 236H | 236H | Squall throw | special | 15 | 2 | 23 | 39 | 0 | -6 | 650 | mid | needs maul >= 1, spends 1; projectile |
| 236LM | 236LM | Squall throw, oath | oath | 12 | 2 | 22 | 35 | +3 | -5 | 380 x3 | mid | needs maul >= 1, spends 1; 1 bar; projectile |
| 22L | 22L | Rolling thunder | special | 17 | 2 | 24 | 42 | -3 | -11 | 550 | low | needs maul >= 1; projectile |
| 22M | 22M | Rolling thunder | special | 17 | 2 | 24 | 42 | -3 | -11 | 550 | low | needs maul >= 1; projectile |
| 22H | 22H | Rolling thunder | special | 17 | 2 | 24 | 42 | KD+42 | -11 | 550 | low | needs maul >= 1; projectile; down |
| 22LM | 22LM | Rolling thunder, oath | oath | 15 | 2 | 22 | 38 | LA+62 | -7 | 400 x2 | low | needs maul >= 1; 1 bar; armour 1 hit 1-14; projectile; launch |
| j.214L | j.214L | Thunder dive | special | 8 | 20 | 4 | 31 | +8 | +2 | 600 | overhead |  |
| j.214M | j.214M | Thunder dive | special | 8 | 20 | 4 | 31 | +7 | +1 | 650 | overhead |  |
| j.214H | j.214H | Thunder dive | special | 8 | 20 | 4 | 31 | GB+62 | 0 | 700 | overhead | bounce |
| j.214LM | j.214LM | Thunder dive, oath | oath | 7 | 20 | 4 | 30 | GB+66 | +6 | 750 | overhead | 1 bar; projectile invuln 1-8; bounce |
| 236236H | 236236H | Last round | super | 8 | 37 | 26 | 70 | HKD+81 | -36 | 450+150+190+230+270+310+350+1500 | mid/unblockable | 4 bars; all invuln 1-9; hard |
| 214214H | 214214H | Ten count | super | 14 | 42 | 30 | 85 | HKD+76 | -13 | 260+260+260+260+260+260+260+260+260+1100 | mid | 4 bars; all invuln 1-16; hard |
| T | T | Back to me | trait | 5 | 1 | 12 | 17 | - | - | - | - | needs maul <= 0; special-cancel |
| T.c | T | Storm charge | trait | 7 | 60 | 12 | 78 | - | - | - | - | needs maul >= 1; special-cancel |
| 2T | 2T | Ride the lightning | trait | 7 | 20 | 24 | 50 | KD+41 | -12 | 300 | mid | all invuln 4-22; down |
| IX | IX | Corner vow | vow | 16 | 3 | 22 | 40 | +6 | -10 | 200 | mid |  |
| X | X | Clinch | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1250 | throw | escape 7; down |
| 4X | 4X | Turned in the corner | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1250 | throw | escape 7; down |

### Animation clips used (630)

Motion: the fighter's own note (`animNotes` in its data file), or the shared description in section 22.

| clip | used by | motion |
|---|---|---|
| `airAxeDrop` | svalla:j.H svalla:j.HH | in the air, brings the axe straight down |
| `airBackBell` | glasswing:j.4H | In the air, a bell swung behind her on a short line, looking back over the shoulder. |
| `airBackElbow` | velvet_hammer:j.4H | In the air, twists and drives an elbow behind her. |
| `airBackKick` | bramble_and_burr:j.4H breaker_nine:j.4H gravel_saint:j.4H kiln:j.4H meridian:j.4H mirrorjack:j.4H ninefold:j.4H ossuary:j.4H paper_tiger:j.4H redline:j.4H sable_choir:j.4H staccato:j.4H svalla:j.4H tangent:j.4H the_curfew:j.4H the_regent:j.4H tin_prophet:j.4H tremolo:j.4H understory:j.4H | kick behind (cross-ups) |
| `airBackhandGiant` | caber:j.4H | In the air, a big backhand swing of the arm behind him. |
| `airBeam` | kiln:j.H | in the air, a beam angled down from both hands |
| `airBell` | glasswing:j.M glasswing:j.MM | In the air, a bell on a short line swung out in front at chest height. |
| `airBellDrop` | glasswing:j.H glasswing:j.HH tin_prophet:j.H tin_prophet:j.HH | In the air, two bells swung down together in front of her. |
| `airBellDropDown` | glasswing:j.2H | In the air, holds both bells together over her head and comes straight down with them. |
| `airBowSlam` | bramble_and_burr:j.H bramble_and_burr:j.HH | in the air, brings the bow down two-handed |
| `airCairnDrop` | caber:j.H caber:j.HH | In the air, both fists brought down together from overhead. |
| `airChainBehind` | drydock:j.4H | in the air, the chain swung out behind her |
| `airChainSpin` | drydock:j.6M drydock:j.8H | in the air, the chain whirled once round her in a circle |
| `airClawSpin` | ossuary:j.6M | in the air, spins with blades out |
| `airClaws` | ossuary:j.H | in the air, both claws slash down |
| `airCoatSpin` | mirrorjack:j.6M | in the air, spins with the coat flared like a blade |
| `airCoronaSpin` | kiln:j.6M | in the air, spins inside a ring of light |
| `airDoubleFist` | velvet_hammer:j.2H | In the air, both fists together over her head and straight down with them. |
| `airDropWeight` | ninefold:j.2H | in the air, both hands pressed down; he drops like a stone |
| `airElbow` | bramble_and_burr:j.M breaker_nine:j.M caber:j.M drydock:j.M gravel_saint:j.M kiln:j.M ledger:j.M meridian:j.M mirrorjack:j.M ninefold:j.M ossuary:j.M paper_tiger:j.M redline:j.M sable_choir:j.M staccato:j.M svalla:j.M tangent:j.M the_curfew:j.M the_regent:j.M tin_prophet:j.M tremolo:j.M understory:j.M velvet_hammer:j.M | elbow forward |
| `airForkDown` | tremolo:j.H tremolo:j.HH | in the air, swings the fork straight down |
| `airForkHeatNote` | tremolo:j.236L tremolo:j.236M tremolo:j.236H tremolo:j.236LM | in the air, holds still and fires the heat note angled slightly down |
| `airForkPlumb` | tremolo:j.2H | in the air, drops straight down fork-first like a plumb line |
| `airForkSpin` | tremolo:j.6M | in the air, spins with the fork held out |
| `airGirder` | breaker_nine:j.8H | in the air, an overhead girder swing |
| `airHammer` | breaker_nine:j.H breaker_nine:j.HH drydock:j.H drydock:j.HH gravel_saint:j.H gravel_saint:j.HH kiln:j.HH meridian:j.H meridian:j.HH mirrorjack:j.HH ninefold:j.H ninefold:j.HH ossuary:j.HH paper_tiger:j.H paper_tiger:j.HH redline:j.H redline:j.HH staccato:j.H staccato:j.HH the_curfew:j.H the_curfew:j.HH the_regent:j.H the_regent:j.HH understory:j.H understory:j.HH | two-hand hammer downward |
| `airHammerFist` | velvet_hammer:j.H velvet_hammer:j.HH | In the air, both fists clubbed together and brought down in front of her. |
| `airKnee` | bramble_and_burr:j.L bramble_and_burr:j.LL breaker_nine:j.L breaker_nine:j.LL caber:j.L caber:j.LL drydock:j.L drydock:j.LL glasswing:j.L glasswing:j.LL gravel_saint:j.L gravel_saint:j.LL kiln:j.L kiln:j.LL ledger:j.L ledger:j.LL meridian:j.L meridian:j.LL mirrorjack:j.L mirrorjack:j.LL ninefold:j.L ninefold:j.LL ossuary:j.L ossuary:j.LL paper_tiger:j.L paper_tiger:j.LL redline:j.L redline:j.LL sable_choir:j.L sable_choir:j.LL staccato:j.L staccato:j.LL svalla:j.L svalla:j.LL tangent:j.L tangent:j.LL the_curfew:j.L the_curfew:j.LL the_regent:j.L the_regent:j.LL tin_prophet:j.L tin_prophet:j.LL tremolo:j.L tremolo:j.LL understory:j.L understory:j.LL velvet_hammer:j.L velvet_hammer:j.LL | knee forward and down |
| `airKneeDown` | bramble_and_burr:j.2M breaker_nine:j.2M caber:j.2M drydock:j.2M glasswing:j.2M kiln:j.2M ledger:j.2M meridian:j.2M mirrorjack:j.2M ninefold:j.2M ossuary:j.2M paper_tiger:j.2M redline:j.2M sable_choir:j.2M staccato:j.2M svalla:j.2M tangent:j.2M the_curfew:j.2M the_regent:j.2M tin_prophet:j.2M tremolo:j.2M understory:j.2M velvet_hammer:j.2M | knee straight down while dropping |
| `airMantleSpin` | the_regent:j.6M | in the air, turns with the mantle spread |
| `airOrbit` | ninefold:j.6M ninefold:j.8H | in the air, one hand circles; small debris orbits him once |
| `airOverhandClout` | caber:j.8H | In the air, a big overhand arm swing upward and over. |
| `airPaneBreak` | tangent:j.236L tangent:j.236M tangent:j.236H tangent:j.236LM | In the air, draws a square below and ahead of her and taps it so it breaks into shards angled down. |
| `airPaneDrop` | tangent:j.2H | In the air, holds a pane flat under her feet and rides it down; it breaks on landing. |
| `airPanePush` | tangent:j.MM | In the air, both palms push a flat pane of light forward. |
| `airPaneUp` | tangent:j.8H | In the air, pushes a flat pane straight up over her head with both palms. |
| `airPendulum` | tin_prophet:j.6M | in the air, swings its whole lower body like a pendulum |
| `airPinwheel` | paper_tiger:j.6M | in the air, spins a toy pinwheel that hits |
| `airPunch` | bramble_and_burr:j.MM breaker_nine:j.MM caber:j.MM drydock:j.MM gravel_saint:j.MM kiln:j.MM meridian:j.MM mirrorjack:j.MM ninefold:j.MM ossuary:j.MM paper_tiger:j.MM redline:j.MM sable_choir:j.MM staccato:j.MM svalla:j.MM the_curfew:j.MM the_regent:j.MM tin_prophet:j.MM tremolo:j.MM understory:j.MM velvet_hammer:j.MM | straight punch forward and down |
| `airReachUp` | paper_tiger:j.8M understory:j.8M | in the air, flails both arms upward |
| `airRockfall` | caber:j.2H | In the air, curls into a ball and drops like a boulder, landing seat first with a thump. |
| `airScrapOrbit` | breaker_nine:j.6M | in the air, scrap orbits him fast |
| `airShieldBehind` | ledger:j.4H | In the air, he twists and swings the door behind him at hip height, looking over the shoulder. |
| `airShieldCast` | ledger:j.236L ledger:j.236M ledger:j.236H ledger:j.236LM | In the air, throws the door downward at an angle with a backhand release; body rotates a quarter turn. |
| `airShieldDown` | ledger:j.H ledger:j.HH ledger:j.2H | In the air, the door brought down from overhead in a vertical chop, rim leading; knees tucked. |
| `airShieldPush` | ledger:j.MM | In the air, the door shoved straight forward from the chest with both arms. |
| `airShieldTurn` | ledger:j.6M ledger:j.8H | In the air, the door swung upward in a half circle over the head, front to top. |
| `airSpearDive` | sable_choir:j.214L sable_choir:j.214M sable_choir:j.214H sable_choir:j.214LM | in the air, dives down at an angle spear first |
| `airSpearDown` | sable_choir:j.H sable_choir:j.HH | in the air, spear stabbed down and forward |
| `airSpearPlunge` | sable_choir:j.2H | in the air, turns the spear point down and drops straight onto it |
| `airSpearTwirl` | sable_choir:j.6M sable_choir:j.8H | in the air, the spear twirled once in front of her |
| `airSpin` | bramble_and_burr:j.6M caber:j.6M glasswing:j.6M gravel_saint:j.6M meridian:j.6M svalla:j.6M the_curfew:j.6M | spinning two-hit arm swing |
| `airSquareDrop` | tangent:j.H tangent:j.HH | In the air, the set square brought down point first in a vertical chop. |
| `airSquareTurn` | tangent:j.6M | In the air, a quarter turn of the body with the set square swept round at waist height. |
| `airStickThrow` | staccato:j.214L staccato:j.214M staccato:j.214H staccato:j.214LM | in the air, throws one stick spinning downward, catches the rebound |
| `airStomp` | bramble_and_burr:j.2H gravel_saint:j.2M mirrorjack:j.2H ossuary:j.2H redline:j.2H svalla:j.2H the_regent:j.2H tin_prophet:j.2H | heel stomp straight down |
| `airStretchDown` | mirrorjack:j.H | in the air, stretches an arm straight down |
| `airTurnHook` | velvet_hammer:j.6M | In the air, turns her hips and throws a wide hook. |
| `airUpwardClapper` | glasswing:j.8H | In the air, a bell swung straight up over her head on a short line. |
| `airUpwardHook` | velvet_hammer:j.8H | In the air, a hook thrown straight up over her head. |
| `airVoid` | kiln:j.H.q | in the air, drops a fist trailed by a dark copy |
| `anchorDrop` | ossuary:c5H | both fists locked together and dropped like an anchor |
| `anvilDrop` | paper_tiger:j.2H | in the air, drops a tiny anvil downward |
| `apexKnee` | redline:623L redline:623M redline:623H redline:623MH | rising knee straight up, hands back |
| `armSweep` | tin_prophet:f5H | one arm locked straight, swept round at chest height |
| `armSweepBack` | tin_prophet:5HH | carries the sweep back the other way with the other arm |
| `armThrust` | the_curfew:f5M | long straight jab from a bladed stance, coat tails swing back |
| `axeBackSwing` | svalla:5HH | swings the axe back the other way |
| `axeHammer` | svalla:6M svalla:6MM | hop forward, the axe's flat hammer face comes down overhead |
| `axeHandle` | svalla:f5M | short jab with the ice axe's handle end |
| `axeHook` | svalla:5MM | hooks the axe head round from the side |
| `axeKick` | meridian:j.2H | Meridian j.2H: heel raised high, drops straight down |
| `axeLeap` | svalla:63214L svalla:63214M svalla:63214H svalla:63214LM | a leap and the axe comes down pick-first |
| `axePick` | svalla:6L | quick straight peck with the pick |
| `axeSwing` | svalla:f5H | big horizontal swing of the ice axe |
| `axeUpPick` | svalla:5MMH | brings the pick up from low to high |
| `backflipKick` | staccato:623L staccato:623M staccato:623H staccato:623MH | standing backflip, the rising foot kicks up through them |
| `backhand` | kiln:5HH meridian:5HH staccato:5HH the_curfew:5HH | spinning backfist, knocks down |
| `balloonPop` | paper_tiger:4H | a balloon pops upward in a burst over her head |
| `bananaSlide` | paper_tiger:3M | slides on a banana peel feet first |
| `bananaSweep` | paper_tiger:2H | tosses a banana peel, sweep follows as they slip |
| `beamLong` | kiln:f5H | side-on, palm forward: a long horizontal beam |
| `beamLow` | kiln:2M | crouched, palm down: a low beam skims the floor |
| `beamSweep` | kiln:2H | crouched spin, a beam sweeps along the ground |
| `belfryCarry` | tin_prophet:41236L tin_prophet:41236M tin_prophet:41236H tin_prophet:41236LM | takes hold of them, bellows roar, both rise off screen; it comes down and drops them |
| `bellFlick` | glasswing:6L glasswing:6LL | A quick underhand flick of a bell on a short line straight forward, wrist only. |
| `bellHook` | glasswing:5LLL glasswing:4MM | A hook punch with a brass hand bell gripped in the fist; it rings on contact. |
| `bellLine` | glasswing:f5H | Throws a bell out on a long line with an underhand flick, then snaps it back; reach far in front. |
| `bellLineBack` | glasswing:5HH | Snaps the line back so the bell swings round and strikes again on its way home. |
| `bellOverhead` | glasswing:4L | Whips a bell up in an arc over her head on a short line. |
| `bellRopeToss` | glasswing:41236L glasswing:41236M glasswing:41236H glasswing:41236LM | Swings a bell on a long line round her head once at shoulder height, casts it at them; on a catch, braces and yanks them straight up. |
| `bellowsRam` | tin_prophet:dH tin_prophet:6H | bellows puff behind it, it lurches forward shoulder first |
| `bellowsRise` | tin_prophet:623L tin_prophet:623M tin_prophet:623H tin_prophet:623MH | the bellows fire and it rises behind an uppercut |
| `bigHook` | velvet_hammer:5HH.f velvet_hammer:4MM | A full-weight left hook, pivot on the lead foot, to finish the combination. |
| `bikeCharge` | drydock:[4]6L drydock:[4]6M drydock:[4]6H drydock:[4]6LM | the Gull, her old shipyard motorbike in green fire, roars in under her; she rides forward and leaves fire behind |
| `bindDraw` | tangent:214L tangent:214M tangent:214H tangent:214LM | Rules two parallel lines forward with the set square, a sharp flick at the end of each; rear hand closed in a fist. |
| `bodySplash` | drydock:j.2H gravel_saint:j.2H | Gravel Saint j.2H: whole body flattens and drops |
| `boltFlick` | breaker_nine:6L breaker_nine:6LL | flicks a bolt off his palm, quick |
| `boltUpward` | ledger:623L ledger:623M ledger:623H ledger:623MH | From a crouch, jumps straight up with the door held over the head on the forearm, driving it upward; lands crouched. |
| `boneFlick` | ossuary:6L | quick flick of the forearm blade at head height |
| `bonk` | paper_tiger:c5H paper_tiger:5HH | a big rubber mallet bonks down on the head |
| `bootStomp` | bramble_and_burr:c5H | stamps hard with a big rubber boot |
| `bowBell` | bramble_and_burr:4L bramble_and_burr:4LL | rings the bell on the bow and swings it up |
| `bowButt` | bramble_and_burr:f5M | drives the bow's handlebar grip forward like a club |
| `bowGuard` | bramble_and_burr:4M | holds the bow across like a shield, then shoves |
| `bowLoose` | bramble_and_burr:236L bramble_and_burr:236M bramble_and_burr:236H bramble_and_burr:236LM bramble_and_burr:22L bramble_and_burr:22M bramble_and_burr:22H bramble_and_burr:22LM | draws a spoke arrow and looses it level |
| `bowLooseDown` | bramble_and_burr:214L bramble_and_burr:214M bramble_and_burr:214H bramble_and_burr:214LM bramble_and_burr:41236L bramble_and_burr:41236M bramble_and_burr:41236H bramble_and_burr:41236LM | draws and looses down at the floor ahead |
| `bowLooseUp` | bramble_and_burr:623L bramble_and_burr:623M bramble_and_burr:623H bramble_and_burr:623MH | draws and looses steeply upward |
| `bowPoke` | bramble_and_burr:f5L bramble_and_burr:6L | jabs with the end of the bicycle bow |
| `bowSwing` | bramble_and_burr:5MM | swings the bow round by the grip |
| `bowSwingBack` | bramble_and_burr:5HH | swings the bow back the other way |
| `bowSwingWide` | bramble_and_burr:f5H | big two-handed swing of the bow |
| `boxerUppercut` | velvet_hammer:5MMH velvet_hammer:2MH velvet_hammer:3H | Dips at the knees and throws a rising right uppercut, rear foot pushing. |
| `braceHook` | caber:5MM | Short hook with the right arm, leading with the carved oak brace on the forearm. |
| `braceKnock` | caber:6L caber:6LL | Quick knock forward with the oak brace at head height, like rapping on a door. |
| `bracerCharge` | sable_choir:dH sable_choir:6H | rushes in behind a raised bracer, shoulder and forearm forward |
| `bracerHigh` | sable_choir:4L | bracer snapped up above her head to swat a jumper |
| `bronzeGuard` | tin_prophet:4M | crosses its forearms, plates ring as they take the hit, then shoves |
| `burnoutSpin` | redline:63214L redline:63214M redline:63214H redline:63214LM | spins her heels on the spot; a streak of burning rubber shoots along the floor |
| `burrowRise` | understory:22L understory:22M understory:22H understory:22LM | sinks into the ground and bursts up under them |
| `caberToss` | caber:236L caber:236M caber:236H caber:236LM | Crouches, hugs a log as tall as he is from the floor, runs two steps and heaves it end over end up into the air; watches it go with one eye closed. |
| `cairnStomp` | caber:22L caber:22M caber:22H caber:22LM | Raises one bare foot knee-high and stamps it into the floor; the ground cracks and jumps. |
| `caltropToss` | the_curfew:22L the_curfew:22M the_curfew:22H the_curfew:22LM | scatters a handful of caltrops low across the floor ahead |
| `canisterRoll` | the_curfew:41236L the_curfew:41236M the_curfew:41236H the_curfew:41236LM | bowls a smoke canister along the floor; smoke trails behind it |
| `cantileverRule` | tangent:41236L tangent:41236M tangent:41236H tangent:41236LM | Plants her feet and rules a long straight beam out from her lead hand, arm fully extended, set square at the end of it. |
| `cartwheelKick` | staccato:3M | low cartwheel, heel strikes near the floor |
| `castForward` | meridian:236L meridian:236M meridian:236H meridian:236LM | both hands thrust forward, projectile leaves at chest height |
| `castOrb` | kiln:236L kiln:236M kiln:236H kiln:236LM | gathers a small sun between her palms and pushes it out |
| `castUp` | meridian:22L meridian:22M meridian:22H meridian:22LM | hand raised, sets a hanging bubble ahead |
| `chainFlick` | drydock:f5L | a short length of burning chain flicked out from the fist |
| `chainGrab` | drydock:63214L drydock:63214M drydock:63214H drydock:63214LM | chain thrown out, wraps them, she hauls them in hand over hand and swings them over |
| `chainLash` | drydock:f5M | the chain thrown straight out at chest height, green fire along it |
| `chainLashFull` | drydock:236L drydock:236M drydock:236H drydock:236MH | whole-body throw of the chain at full length, a line of green fire |
| `chainLow` | drydock:2M drydock:3M | crouched, the chain whips out along the floor |
| `chainReturn` | drydock:5MM | snaps the chain back toward her; the hook catches them on the way |
| `chainRound` | drydock:5HH drydock:4MM | swings the chain round her body once and lets it hit on the way past |
| `chainSlam` | drydock:22L drydock:22M drydock:22H drydock:22LM | chain slammed into the floor; green fire runs along the floor ahead |
| `chainSweep` | bramble_and_burr:1H drydock:2H drydock:1H | low sweep with a length of bicycle chain |
| `chainSwingWide` | drydock:f5H drydock:6HH | full turn of the shoulders; the burning chain sweeps very wide at waist height |
| `chainThrowBack` | drydock:4X | grabs, slews round, flings them behind her |
| `chainThrowForward` | drydock:X | grabs the collar, swings them round on the chain, lets go forward |
| `chainTug` | drydock:4M | chain thrown and yanked back, twice |
| `chainWhirl` | bramble_and_burr:63214L bramble_and_burr:63214M bramble_and_burr:63214H bramble_and_burr:63214LM | whirls Burr's spare chain round her head |
| `cheapShot` | paper_tiger:c5L | tiny poke with a wink, hand back fast |
| `clapperDrop` | tin_prophet:6M tin_prophet:6MM | a short step and one arm comes down overhead like a clapper |
| `clapperStrike` | glasswing:c5H | Short overhead strike swinging a bell on a hand-length of rope, like ringing a hand bell hard. |
| `clapperSwing` | tin_prophet:214L tin_prophet:214M tin_prophet:214H tin_prophet:214LM | one arm swung up and right over the top like a bell's clapper |
| `clapperThrow` | glasswing:236L glasswing:236M glasswing:236H glasswing:236LM | Pulls a bell off the hip reel and throws it overhand on its line; the reel spins out and back. |
| `clawDive` | ossuary:63214L ossuary:63214M ossuary:63214H ossuary:63214LM | long leap, comes down claws first |
| `clawDrop` | ossuary:6M ossuary:6MM | hop forward, claw comes down overhead |
| `clawFlurry` | ossuary:214L ossuary:214M ossuary:214H ossuary:214LM | a flurry of claw strikes too fast to count, then a bigger one |
| `clawHaul` | ossuary:5HH ossuary:41236L ossuary:41236M ossuary:41236H ossuary:41236LM | hooks them on both blades and hauls them over his shoulder |
| `clawLow` | ossuary:2M | low crouched rake along the shins |
| `clawLunge` | ossuary:236L ossuary:236M ossuary:236H ossuary:236LM | lunges forward, two claw strikes in quick succession |
| `clawPoke` | ossuary:f5L | bone blade flicks out past the fist, quick poke |
| `clawRake` | ossuary:5MM | downward diagonal rake with the lead claw |
| `clawRakeWide` | ossuary:f5H | big horizontal rake, both claws, body turning |
| `clawReach` | ossuary:f5M | long-armed straight, the blade extends the reach |
| `clawUppercut` | ossuary:5MMH ossuary:2MH | low crouch, rising claw uppercut |
| `climberKick` | glasswing:f5M | Long front kick with a soft climbing boot, body leaning back, arms out for balance. |
| `clinchThrowBack` | velvet_hammer:4X | Clinches, pivots and swings them round into the corner behind her. |
| `clinchThrowForward` | velvet_hammer:X | Ties them up in a clinch, turns them and shoves them off into the far ropes. |
| `cloakSpinAir` | understory:j.6M | in the air, cloak spins and spores puff out |
| `cloakSwing` | understory:f5H | leaf cloak swings wide, heavy |
| `cloakTurn` | understory:5HH | turning swing of the cloak, knocks down |
| `coatBrace` | the_curfew:4M | turns side-on behind the coat, shoulder forward, braced |
| `coatCharge` | the_curfew:214L the_curfew:214M the_curfew:214H the_curfew:214LM | coat pulled across like a shield, low rush forward |
| `coatGuard` | mirrorjack:4M | pulls the coat across; the scales take the hit, then he shoves |
| `coatRipple` | mirrorjack:214L mirrorjack:214M mirrorjack:214H mirrorjack:214LM | his coat ripples and flings a fan of steel scales |
| `coatSwing` | the_curfew:f5H the_curfew:6HH | full-body turn, long coat flares out and sweeps wide at chest height |
| `coatTurn` | mirrorjack:5HH | turns on the spot, coat flaring, a stretched backhand |
| `corkscrew` | redline:j.6M | in the air, a corkscrew spin with a kick out |
| `cornerRush` | velvet_hammer:dH | Comes off the ropes: three quick steps forward behind a raised guard and a shoulder. |
| `coronaFlare` | kiln:623L kiln:623M kiln:623H kiln:623MH | rises with a burst of light all around her body |
| `counterweightSweep` | tin_prophet:1H | drops low and swings one leg round like a counterweight |
| `cramponKick` | svalla:2M | low kick with the crampon-spiked boot |
| `crawl` | understory:3M | drops flat and slides forward on her belly |
| `creamPie` | paper_tiger:6H | shoves a cream pie into their face, sends them flying |
| `crevasseStamp` | svalla:41236L svalla:41236M svalla:41236H svalla:41236LM | stamps with the crampons; a crack opens and they drop into it to the waist |
| `cross` | bramble_and_burr:5LL bramble_and_burr:6LL breaker_nine:5LL caber:5LL drydock:5LL glasswing:5LL gravel_saint:5LL kiln:5LL ledger:5LL meridian:5LL mirrorjack:5LL mirrorjack:6LL ninefold:5LL ossuary:5LL ossuary:6LL paper_tiger:5LL redline:6LL sable_choir:5LL svalla:5LL svalla:6LL tangent:5LL the_curfew:5LL the_regent:5LL the_regent:6LL tin_prophet:5LL tin_prophet:6LL tremolo:5LL tremolo:6LL understory:5LL velvet_hammer:5LL | rear straight, head height |
| `crouchHook` | velvet_hammer:2H.f | From a crouch, a hook to the body that comes up off the legs. |
| `diveKick` | meridian:j.214L meridian:j.214M meridian:j.214H meridian:j.214LM | angled kick down and forward, travelling |
| `doorCharge` | the_curfew:6H | two steps and a lowered shoulder, as if through a door |
| `doorEntrance` | tangent:dH | Steps out of a door drawn in the air in front of her, leading with the shoulder; the door folds shut behind. |
| `doorThrowBack` | tangent:4X | Grabs, steps back through a door behind her and pulls them in; they come out behind her and fall. |
| `doorThrowForward` | tangent:X | Grabs their collar, opens a door beside them with the set square and pushes them through it; they fall out of the air in front. |
| `doubleClapper` | glasswing:4M | Two fast hits with bells gripped in each fist: lead then rear. |
| `doubleHook` | breaker_nine:4M meridian:4M paper_tiger:4M | two quick hooks, lead then rear |
| `doublePalmDrop` | tin_prophet:c5H | both palms brought down together on their head |
| `doubleTake` | mirrorjack:22L mirrorjack:22M mirrorjack:22H mirrorjack:22LM | a quick palm, then he looks at his own hand in surprise |
| `dreadGuard` | kiln:22L kiln:22M kiln:22H kiln:22LM | wraps herself in dark, braced; the dark absorbs a hit |
| `dredgeDrag` | ossuary:1H | low, long claw drag along the floor, knocks them down |
| `driftSlide` | redline:3M redline:214L redline:214M redline:214H redline:214LM | long low slide on one hip, spinning up into a kick at the end |
| `dropkick` | glasswing:6H | A short running jump and a two-footed dropkick at chest height, landing on her back and rolling up. |
| `dustCanister` | paper_tiger:22L paper_tiger:22M paper_tiger:22H paper_tiger:22LM | pops open a canister; a pink cloud of laughing dust puffs out |
| `eclipseRise` | the_regent:623L the_regent:623M the_regent:623H the_regent:623MH | lifts a hand; a disc of dark rises out of the floor in front of him |
| `edictWrite` | the_regent:22L the_regent:22M the_regent:22H the_regent:22LM | writes in the air with one finger; far away a line of gold burns up out of the floor |
| `elbow` | gravel_saint:c5M | short rear elbow, chest height |
| `elevationRise` | tangent:3H | Rising palm from the floor to overhead, body straight; a vertical line of light follows the hand. |
| `encore` | mirrorjack:22L.c mirrorjack:22M.c mirrorjack:22H.c mirrorjack:22LM.c | a bow, then he does their move back to them (stand-in pose if none) |
| `fieldLine` | breaker_nine:236L breaker_nine:236M breaker_nine:236H breaker_nine:236LM | traces a line in the air; metal snaps along it to the target |
| `fingerFlick` | the_regent:c5L the_regent:f5L the_regent:6L | a long thin finger flicked out, barely moving the rest of him |
| `flipKick` | redline:22L redline:22M redline:22H redline:22LM | burst hop, front flip, heel coming down |
| `floatBack` | breaker_nine:214L breaker_nine:214M | floats backward off the ground, feet dangling |
| `floatDrop` | breaker_nine:214H breaker_nine:214LM | floats up and back, then drops with a stomp |
| `floorLine` | tangent:3M | Crouched, flicks the set square forward low so a line shoots out along the floor; head watches it. |
| `foresightBurst` | ninefold:623L ninefold:623M ninefold:623H ninefold:623MH | eyes shut, hands spread; a white-gold burst of force flares round him |
| `forkBrace` | tremolo:4M | plants the fork and braces behind it, then shoves |
| `forkFrostNote` | tremolo:214L tremolo:214M tremolo:214H tremolo:214LM | strikes the fork down on the floor, frost runs out along it |
| `forkHammer` | tremolo:6M tremolo:6MM | hop forward, fork comes down like a hammer |
| `forkHeatNote` | tremolo:236L tremolo:236M tremolo:236H tremolo:236LM | strikes the fork, the tines glow orange and a beam of heat leaves them |
| `forkHoldNote` | tremolo:22L tremolo:22M tremolo:22H tremolo:22LM | flicks the fork; a pale green note hangs in the air ahead, humming |
| `forkKeystone` | tremolo:63214L tremolo:63214M tremolo:63214H tremolo:63214LM | rises on the note and comes down fork-first |
| `forkLift` | tremolo:623L tremolo:623M tremolo:623H tremolo:623MH | rises straight up on the note, fork first |
| `forkLoadTest` | tremolo:41236L tremolo:41236M tremolo:41236H tremolo:41236LM | catches them between the tines, flies up with them and drops them |
| `forkPoke` | tremolo:f5L | quick straight poke with the fork's tines |
| `forkRise` | tremolo:2MH tremolo:4H tremolo:4HH | drives the fork straight up from low to high |
| `forkShear` | tremolo:c5H | short sharp downward chop with the fork's edge |
| `forkSweep` | tremolo:1H | low full sweep with the fork along the floor |
| `forkSwing` | tremolo:5MM | one-handed diagonal swing of the fork |
| `forkSwingFull` | tremolo:5HH | carries the swing all the way round, turning his back |
| `forkSwingWide` | tremolo:f5H | big horizontal swing, the fork at full reach |
| `forkThrust` | tremolo:f5M | two-handed long thrust with the fork |
| `frostBreathAxe` | svalla:22L svalla:22M svalla:22H svalla:22LM | breathes over the axe head; frost rolls out in three bursts |
| `fullLockKick` | redline:f5H | turning roundhouse kick, the whole body swung round like a full-lock turn |
| `gableRaise` | tangent:4H tangent:4HH | Raises both arms in an inverted V above her head, drawing a sharp roof gable of light. |
| `gauntletDrop` | the_curfew:c5H | armoured forearm raised high, dropped like a bar onto the head |
| `gauntletRaise` | the_curfew:4L the_curfew:4LL | forearm snapped up in front of the face to swat a jumper |
| `giantHammerFist` | caber:c5H | Both fists clasped overhead and brought straight down in front of him, knees bending. |
| `giantHandUp` | caber:4L caber:4H | Throws one huge open hand straight up above his head to swat jumpers. |
| `giantLeftRight` | caber:4M | Left jab, then a right cross, small step between, a pub fighter's rhythm. |
| `giantShoulder` | caber:dH | Head down, lead shoulder forward, three thumping steps of a charge; belly first. |
| `giantSweep` | caber:2H caber:1H | Drops to one knee and sweeps a whole leg along the floor in a wide arc. |
| `giantSwing` | caber:5LLL caber:4MM | A huge looping hook from the rear side, whole torso turning; he nearly overbalances at the end. |
| `giantThrowBack` | caber:4X | Grabs, turns on the spot and slings them behind him by the collar, like throwing someone out of a pub. |
| `giantThrowForward` | caber:X | Grabs them under the arms, lifts them like a child and throws them overhand across the room. |
| `giantUppercut` | caber:5MMH caber:2MH caber:3LL caber:4HH caber:3H | Dips low and drives an open-handed uppercut up past his own head, rising on his toes. |
| `giftWrap` | paper_tiger:63214L paper_tiger:63214M paper_tiger:63214H paper_tiger:63214LM | wraps them in ribbon with a flourish and a bow |
| `girderDrop` | breaker_nine:6M | raises his hand, a girder drops from above onto them |
| `girderSwing` | breaker_nine:f5H breaker_nine:6HH | swings a floating girder in a wide arc |
| `glenCharge` | caber:41236L caber:41236M caber:41236H caber:41236LM | Bends low and charges forward at a run, both arms spread wide, head down; the floor shakes with each step. |
| `grabSlam` | gravel_saint:63214L gravel_saint:63214M gravel_saint:63214H gravel_saint:63214MH | lifts the opponent overhead, slams them down |
| `grappleFire` | the_curfew:63214L the_curfew:63214M the_curfew:63214H the_curfew:63214LM | aims the grapple gun from the hip, line fires and reels back in |
| `groundLine` | tangent:2H tangent:1H | Crouched, draws a straight line along the floor with the set square at full reach; free hand on the knee. |
| `haftAcross` | sable_choir:5LLL sable_choir:6LL | turns the spear and strikes across with the butt end |
| `haftHammer` | sable_choir:c5H | spear held across, the haft brought down on them like a bar |
| `haftRise` | velvet_hammer:3LL | Brings the haft up vertically from low to high in front of her. |
| `haftSpin` | sable_choir:5HH sable_choir:4MM sable_choir:6HH | spear spun once round her body, the haft hits on the way past |
| `haftSweep` | sable_choir:2H | crouched, the haft swept round along the floor |
| `haftSweepSpin` | sable_choir:1H | drops low and spins a full circle with the spear along the floor |
| `hammerFist` | bramble_and_burr:6MM breaker_nine:c5H gravel_saint:5LLL gravel_saint:c5H gravel_saint:6MM meridian:c5H meridian:6MM mirrorjack:c5H redline:c5H redline:6MM svalla:c5H tangent:c5H the_curfew:6MM the_regent:6MM understory:c5H understory:6MM | fist clubbing down at chest height |
| `handToGround` | understory:214L understory:214M understory:214H understory:214LM | palm to the floor; roots snake out ahead |
| `handspring` | staccato:63214LM | run of handsprings, each landing strikes, last one flips up |
| `handspringOverhead` | staccato:63214H | higher handspring arcing over, sticks come down on the head |
| `handspringSlide` | staccato:63214M | handspring into a low slide along the floor |
| `handspringStrike` | staccato:63214L | forward handspring, lands into a low stick strike |
| `hatTrick` | mirrorjack:6M mirrorjack:6MM | tips an invisible hat, then brings the hand down overhead |
| `heaveGrab` | caber:63214L caber:63214M caber:63214H caber:63214LM | Grabs them by the belt and collar, hoists them straight up overhead, walks two steps and heaves them across the screen. |
| `heelTap` | glasswing:3L | Tiny low kick at the shin with the heel, almost a stamp. |
| `hoist` | breaker_nine:4H breaker_nine:4HH | magnetic palm lifts them up off the ground |
| `hook` | breaker_nine:5MM gravel_saint:5MM kiln:5MM ledger:5MM meridian:5MM mirrorjack:5MM ninefold:5MM paper_tiger:5MM redline:5MM staccato:5MM the_curfew:5MM the_regent:5MM tin_prophet:5MM understory:5MM | lead hook to chest or head |
| `hookHammer` | drydock:c5H | the hook in her fist brought down like a hammer at chest height |
| `hookHeavy` | bramble_and_burr:5LLL breaker_nine:5LLL drydock:5LLL kiln:5LLL meridian:5LLL mirrorjack:5LLL ninefold:5LLL ossuary:5LLL paper_tiger:5LLL svalla:5LLL the_curfew:5LLL the_regent:5LLL tin_prophet:5LLL tremolo:5LLL understory:5LLL | big rear hook, steps in, knocks down |
| `hookOverhead` | drydock:6M | chain swung over her shoulder; the hook drops on the head of someone ahead |
| `hookUp` | drydock:4L drydock:4H drydock:4HH | the hook swung straight up over her head on a short chain |
| `hookWhirlDrop` | drydock:214L drydock:214M drydock:214H drydock:214LM | the hook whirls overhead two turns, then drops onto the floor ahead |
| `hourHandSweep` | tin_prophet:63214L tin_prophet:63214M tin_prophet:63214H tin_prophet:63214LM | one arm locked straight out, swept round slowly like the hand of a clock |
| `iceSkateRam` | svalla:dH | skates in on a strip of ice, shoulder first |
| `iceSlide` | svalla:3M svalla:214L svalla:214M svalla:214H svalla:214LM | drops to one hip and slides a long way on a strip of ice |
| `iceSpikeCall` | svalla:236L svalla:236M svalla:236H svalla:236LM | stabs the axe down; a spike of ice bursts from the floor ahead |
| `iceSweep` | svalla:1H | low sweep with a spray of meltwater |
| `iceWallRise` | svalla:623L svalla:623M svalla:623H svalla:623MH | sweeps the axe upward; a wall of ice calves up in front of her |
| `jab` | bramble_and_burr:c5L breaker_nine:c5L caber:c5L drydock:c5L glasswing:c5L gravel_saint:c5L kiln:c5L ledger:c5L meridian:c5L mirrorjack:c5L ninefold:c5L ossuary:c5L sable_choir:c5L svalla:c5L tangent:c5L the_curfew:c5L tin_prophet:c5L tremolo:c5L understory:c5L velvet_hammer:c5L | lead hand straight, head height |
| `jabLong` | caber:f5L glasswing:f5L gravel_saint:f5L ledger:f5L meridian:f5L paper_tiger:f5L redline:f5L redline:6L svalla:f5L tangent:f5L the_curfew:f5L tin_prophet:f5L tin_prophet:6L tremolo:6L understory:f5L velvet_hammer:f5L | lead straight, leaning in, full reach |
| `judgementPalm` | the_regent:c5H the_regent:6H the_regent:6HH | raises one hand and brings the palm down flat, slowly, heavily |
| `keystoneRise` | tangent:623L tangent:623M tangent:623H tangent:623MH | Rises from a crouch drawing an arch with both hands over her head, the set square slotting into its top like a keystone; jumps up through it. |
| `knee` | bramble_and_burr:c5M bramble_and_burr:dM breaker_nine:c5M breaker_nine:dM caber:c5M caber:dM drydock:c5M drydock:dM glasswing:c5M glasswing:dM gravel_saint:dM kiln:c5M kiln:dM ledger:c5M ledger:dM meridian:c5M meridian:dM mirrorjack:c5M mirrorjack:dM ninefold:c5M ninefold:dM ossuary:c5M ossuary:dM paper_tiger:c5M paper_tiger:dM redline:c5M redline:dM sable_choir:c5M sable_choir:dM staccato:c5M staccato:dM svalla:c5M svalla:dM tangent:c5M tangent:dM the_curfew:c5M the_curfew:dM the_regent:c5M the_regent:dM tin_prophet:c5M tin_prophet:dM tremolo:c5M tremolo:dM understory:c5M understory:dM velvet_hammer:c5M velvet_hammer:dM | rising knee to the body |
| `kneelGrab` | the_regent:41236L the_regent:41236M the_regent:41236H the_regent:41236LM | one hand on their head; they go down on their knees before him |
| `lampFlame` | tin_prophet:236L.l tin_prophet:236M.l tin_prophet:236H.l tin_prophet:236LM.l | lamplighter arms: the palm opens on a wick and a short gout of flame pours out |
| `lapFlurry` | redline:41236L redline:41236M redline:41236H redline:41236LM | stands and punches so fast her arms blur (6 to 10 hits), then a last straight that sends them off |
| `launchKick` | staccato:3H | from a crouch, a straight-up kick that launches |
| `leanBackJab` | velvet_hammer:4L | Leans back away from a strike (head off the line) and pops a jab up high. |
| `leapAxe` | meridian:41236L meridian:41236M meridian:41236H meridian:41236LM | ground special: arcing leap forward, lands in an axe kick |
| `leapfrogKick` | glasswing:6M | Small hop forward, both knees tucked, landing with a double stamp of the heels in front. |
| `leapingSlam` | sable_choir:214L sable_choir:214M sable_choir:214H sable_choir:214LM | arcing leap forward, spear raised in both hands, brought down onto the floor ahead |
| `levitateUppercut` | breaker_nine:3H | he levitates upward with a rising fist |
| `liftField` | breaker_nine:[2]8L breaker_nine:[2]8M breaker_nine:[2]8H breaker_nine:[2]8LM | palm up, a field lifts scrap and them upward |
| `liftingHook` | the_curfew:5MMH the_curfew:2MH the_curfew:3H | low crouch, then a rising hook that lifts them off their feet |
| `lightLance` | kiln:f5M | a spear of light forms in her lead hand and thrusts |
| `lightThread` | kiln:f5L | reaches out; a thin thread of light extends from her fingertips |
| `lineSweep` | glasswing:2H | Crouches and whips a line along the floor in an arc at ankle height. |
| `lineThrowBack` | glasswing:4X | Grabs, ducks under their arm, wraps a line round them and spins them out behind her. |
| `lineThrowForward` | glasswing:X | Grabs them, loops a line round their waist, throws the bell up to the ceiling and hauls them up; lets go and they drop. |
| `lintelHop` | tangent:6M | Small hop forward, both hands raising a horizontal beam of light overhead, landing with it brought down in front; lands on frame 20. |
| `liverShot` | velvet_hammer:c5H.f | Dips and digs a short left hook into the body, elbow tight. |
| `longPalm` | the_regent:f5M | a long-armed open palm, unhurried |
| `lowJab` | bramble_and_burr:2L bramble_and_burr:2LL breaker_nine:2L breaker_nine:2LL caber:2L caber:2LL drydock:2L drydock:2LL glasswing:2L glasswing:2LL gravel_saint:2L gravel_saint:2LL kiln:2L kiln:2LL ledger:2L ledger:2LL meridian:2L meridian:2LL mirrorjack:2L mirrorjack:2LL ninefold:2L ninefold:2LL ossuary:2L ossuary:2LL paper_tiger:2L paper_tiger:2LL redline:2L redline:2LL sable_choir:2L sable_choir:2LL staccato:2L staccato:2LL staccato:2LLL svalla:2L svalla:2LL tangent:2L tangent:2LL the_curfew:2L the_curfew:2LL the_regent:2L the_regent:2LL tin_prophet:2L tin_prophet:2LL tremolo:2L tremolo:2LL understory:2L understory:2LL understory:3L velvet_hammer:2L velvet_hammer:2LL | crouching jab at the shins |
| `lowKick` | bramble_and_burr:2M bramble_and_burr:3L breaker_nine:2M breaker_nine:3L caber:2M drydock:3L glasswing:2M gravel_saint:2M gravel_saint:3L kiln:3L ledger:2M ledger:3L meridian:2M meridian:3L mirrorjack:3L ninefold:3L ossuary:3L paper_tiger:2M paper_tiger:3L redline:2M redline:3L staccato:2M staccato:3L staccato:3LL svalla:3L tangent:2M the_curfew:2M the_curfew:3L the_regent:2M the_regent:3L tin_prophet:2M tin_prophet:3L tremolo:2M tremolo:3L understory:1M | crouching kick along the floor |
| `lowKickLong` | understory:2M | crouched long kick through the leaf litter |
| `lowSweepLong` | the_curfew:3M | drops to one knee, long leg sweep along the floor |
| `lowSwing` | glasswing:1H | Throws a line up, swings low and fast across the floor feet first, and lets go. |
| `lowTap` | tangent:3L | Low tap at the shin with the toe; upright body, set square held back. |
| `mantleSweep` | the_regent:f5H | sweeps the squared mantle round like a wall |
| `mantleWall` | the_regent:4M | pulls the mantle closed in front of him; it takes the hit, then he pushes |
| `masonPalm` | tin_prophet:236L.m tin_prophet:236M.m tin_prophet:236H.m tin_prophet:236LM.m | mason arms: steps in and drives the palm forward like a mallet on a chisel |
| `mastLightRise` | drydock:623L drydock:623M drydock:623H drydock:623MH | spins the chain straight up over her head inside a column of green mast-fire |
| `maulBackhand` | velvet_hammer:5HH | Swings the maul back across the other way, lead hand sliding up the haft. |
| `maulLong` | velvet_hammer:f5H | A long horizontal two-handed swing of the maul at full reach, hips turning through. |
| `maulOverhead` | velvet_hammer:c5H | Brings the maul straight down from over her head in a short two-handed chop, head first. |
| `maulPush` | velvet_hammer:f5M | Pushes the maul forward horizontally in both hands, haft first, a step in behind it. |
| `maulSlam` | velvet_hammer:22L velvet_hammer:22M velvet_hammer:22H velvet_hammer:22LM | Raises the maul overhead and slams it head first into the floor; thunder rolls away along the ground. |
| `maulSweep` | velvet_hammer:2H velvet_hammer:3M velvet_hammer:1H | Crouched, sweeps the maul head along the floor in a wide flat arc. |
| `maulThrow` | velvet_hammer:236L velvet_hammer:236M velvet_hammer:236H velvet_hammer:236LM | Swings the maul round once beside her and lets it fly end over end with a two-handed release: "Go on!" |
| `maulToeTap` | velvet_hammer:3L | Crouched, taps the maul head down on their toes. |
| `moonOrbit` | the_regent:214L the_regent:214M the_regent:214H the_regent:214LM | the moons swing out from his head and circle him, front and back |
| `moonThrow` | the_regent:236L the_regent:236M the_regent:236H the_regent:236LM | takes one iron moon out of the crown's orbit and throws it, naming its city |
| `noonDrop` | kiln:6M | small hop, both hands come down as a bar of light |
| `noonHammer` | kiln:c5H | both glowing fists brought down overhead |
| `oneTwo` | velvet_hammer:4M | Jab then right cross, the oldest combination in boxing; feet planted. |
| `overTheTop` | velvet_hammer:6M | A big looping overhand that comes down over the top of the guard, a small step in with it. |
| `overhandClout` | caber:6M | Raises his whole right arm high behind his head and brings it down overhand in a slow, enormous arc. |
| `overhandRight` | velvet_hammer:f5H.f | A looping overhand right, weight rolling over the lead foot. |
| `overheadChop` | bramble_and_burr:6M gravel_saint:6M meridian:6M the_curfew:6M the_regent:6M understory:6M | hop forward, arm chops down onto a crouching head |
| `overheadSmash` | gravel_saint:5HH gravel_saint:6HH | both fists raised and smashed down |
| `palmBlast` | tin_prophet:236L tin_prophet:236M tin_prophet:236H tin_prophet:236LM | thrusts the palm out; a bronze ring of sound leaves it |
| `palmHigh` | gravel_saint:4L gravel_saint:4LL meridian:4L meridian:4LL mirrorjack:4L ossuary:4L redline:4L svalla:4L the_regent:4L tin_prophet:4L tremolo:4L understory:4L understory:4LL | palm swatting upward above the head (anti-jump) |
| `palmPush` | drydock:6LL gravel_saint:6LL redline:4M svalla:4M | two-hand shove |
| `palmThrust` | tin_prophet:f5M | long straight palm strike, the bell-palm leading |
| `paneBreak` | tangent:236L tangent:236M tangent:236H | Draws a small square in the air with two quick strokes and taps its centre with the set square: it breaks into shards that fly forward. |
| `paneDraw` | tangent:236LM | Rules a tall rectangle in the air with the set square in four sharp strokes, then pushes it forward with an open palm. |
| `panePair` | tangent:4M | Two quick palm strikes, each pushing a small square pane: lead hand then rear hand. |
| `paneRaise` | tangent:4L | Holds a flat pane of light up over her head at an angle, like a skylight; palms up. |
| `paneShatter` | tangent:4MM | Both hands slam together on a pane in front of her; it shatters forward. |
| `panniersSwing` | bramble_and_burr:6H bramble_and_burr:6HH | swings her heavy tool pack round on its strap |
| `parallaxDrop` | ninefold:421H | fades, reappears high and ahead, drops with both palms down |
| `parallaxStep` | ninefold:421L ninefold:421M ninefold:421LM | he fades into three offset copies and steps out of the air somewhere else, then strikes |
| `partyPopper` | paper_tiger:236L paper_tiger:236M paper_tiger:236H paper_tiger:236LM paper_tiger:236T | pulls a party popper; streamers shoot out as a projectile |
| `pickpocketLift` | mirrorjack:41236L mirrorjack:41236M mirrorjack:41236H mirrorjack:41236LM | a friendly pat on the shoulder, a spin, and his hand comes away holding their purse |
| `pinpointJab` | kiln:6L | one finger jab with a tiny star at the tip |
| `pistonDrive` | velvet_hammer:6H | Steps in and drives the maul head forward like a battering ram; the piston fires a jet of steam on contact. |
| `pocketJab` | the_curfew:6L the_curfew:6LL | short jab from the hip pocket, hand back to the pocket |
| `polarityBurst` | breaker_nine:22L breaker_nine:22M breaker_nine:22H breaker_nine:22LM | claps hands, a magnetic pulse ring bursts out |
| `pollenPuff` | understory:236L understory:236M understory:236H understory:236LM | blows a cloud of pink pollen from cupped hands |
| `pratfallSlide` | paper_tiger:214L paper_tiger:214M paper_tiger:214H paper_tiger:214LM | deliberate pratfall slide along the floor |
| `prismBurst` | kiln:214L kiln:214M kiln:214H kiln:214LM | opens both hands: light splits into a fan of rays |
| `procession` | the_regent:dH | glides forward without walking, robe trailing |
| `pullBack` | breaker_nine:4MM gravel_saint:4MM meridian:4MM paper_tiger:4MM understory:4M | hooks their arm and drags back |
| `quickTap` | redline:c5L redline:5LL | tiny fast jab from a low crouch, the other hand on the gauge |
| `quickTapTriple` | redline:5LLL | third quick jab, a step in with it |
| `railShot` | breaker_nine:[4]6L breaker_nine:[4]6M breaker_nine:[4]6H breaker_nine:[4]6LM | two hands, a rail of metal fires forward at speed |
| `rampartRush` | sable_choir:41236L sable_choir:41236M sable_choir:41236H sable_choir:41236LM | advances quickly behind both bracers crossed in front of her face, then a bracer strike |
| `repelBurst` | breaker_nine:623L breaker_nine:623M breaker_nine:623H breaker_nine:623MH | both palms out, a repelling shock throws them off |
| `risingArc` | the_curfew:4H | upward backhand arc with the gauntlet over her head |
| `risingAria` | sable_choir:623L sable_choir:623M sable_choir:623H sable_choir:623MH | spear swung up from the floor in a full rising arc, she rises a little with it |
| `risingClaws` | ossuary:4H ossuary:4HH ossuary:623L ossuary:623M ossuary:623H ossuary:623MH | rises out of a crouch with both claws sweeping upward |
| `risingCollar` | the_curfew:623L the_curfew:623M the_curfew:623H the_curfew:623MH | grabs at the collar height and rises with an uppercut, coat trailing |
| `risingElbow` | bramble_and_burr:4H gravel_saint:4M redline:4H svalla:4H the_regent:4H tin_prophet:4H velvet_hammer:4H velvet_hammer:4HH | Drives an elbow straight up over her head, then the other one, knees bending. |
| `risingHalo` | kiln:4H | a halo rises over her head and cuts upward |
| `risingHook` | velvet_hammer:2MM | From a crouch, a hook that rises from waist to head height. |
| `risingKnee` | bramble_and_burr:2MM bramble_and_burr:3LL breaker_nine:2MM breaker_nine:3LL caber:2MM drydock:2MM drydock:3LL glasswing:2MM glasswing:3LL gravel_saint:2MM gravel_saint:3LL kiln:2MM ledger:2MM ledger:3LL meridian:2MM meridian:3LL mirrorjack:2MM mirrorjack:3LL ninefold:2MM ossuary:2MM ossuary:3LL paper_tiger:2MM paper_tiger:3LL redline:2MM redline:3LL sable_choir:2MM staccato:2MM svalla:2MM svalla:3LL tangent:2MM the_curfew:2MM the_curfew:3LL the_regent:3LL tin_prophet:2MM tin_prophet:3LL tremolo:2MM tremolo:3LL understory:2MM understory:3LL | from a crouch, knee up into the chest |
| `risingPalm` | gravel_saint:4H meridian:4H mirrorjack:4LL ossuary:4LL redline:4LL svalla:4LL the_regent:4LL tin_prophet:4LL tremolo:4LL understory:4H | palm and forearm rising high (anti-air) |
| `risingShoulder` | gravel_saint:623L gravel_saint:623M gravel_saint:623H gravel_saint:623MH | Gravel Saint 623: rises with shoulder and forearm, short hop |
| `risingUppercut` | bramble_and_burr:3H meridian:623L meridian:623M meridian:623H meridian:623MH mirrorjack:3H ossuary:3H redline:3H svalla:3H the_regent:3H tin_prophet:3H tremolo:3H | Meridian 623: leaps up with an uppercut inside a water column |
| `rodLow` | breaker_nine:3M | low long rod thrust skimming the floor |
| `rodPoke` | breaker_nine:f5L | short metal rod in hand, quick poke |
| `rodReach` | breaker_nine:f5M | rod extends magnetically to full reach, thrust |
| `rodUp` | breaker_nine:4L | rod snaps up above his head |
| `ropeUppercut` | glasswing:5MMH glasswing:2MH glasswing:3H | Crouches and drives up with a rope wrapped round the fist, rising onto her toes. |
| `rubberChicken` | paper_tiger:6M paper_tiger:6MM | hop forward and swat down with a rubber chicken |
| `rugPull` | paper_tiger:1H | pulls a rug out from under them low |
| `runGrab` | gravel_saint:41236L gravel_saint:41236M gravel_saint:41236H gravel_saint:41236MH | runs forward arms out, grabs and carries |
| `rushPunch` | meridian:214L meridian:214M meridian:214H meridian:214MH | long lunge forward, straight punch at the end, water chain trailing |
| `scrapSwing` | breaker_nine:5HH | scrap metal clumps on his arm, heavy swing, knocks down |
| `shadowDrag` | kiln:1H | low reach, her shadow grabs their ankles and drags |
| `shieldBackhand` | ledger:5HH ledger:4MM | Return swing of the door, lead side back across, rim first; weight shifts to the back foot. |
| `shieldBank` | ledger:214L ledger:214M ledger:214H ledger:214LM | Throws the door with a low sidearm release angled at the floor or a wall; head watches it go; empty hand. |
| `shieldBoss` | ledger:c5H ledger:6LL | Short straight punch with the shield arm: the round dial boss in the middle of the door leads, elbow tight. |
| `shieldBreach` | ledger:41236L ledger:41236M ledger:41236H ledger:41236LM | Leans behind the raised door and charges forward at a run, legs pumping, head down behind the rim. |
| `shieldCast` | ledger:236L ledger:236M ledger:236H ledger:236LM | Steps in and throws the door flat and spinning from the rear hip across the body, a discus release at chest height; empty hand follows through. |
| `shieldDropHop` | ledger:6M | Small hop forward with the door lifted high, landing with the door brought down flat in front; lands on frame 18. |
| `shieldEdge` | ledger:5LLL | Lead-arm jab that turns into a short forward chop with the shield rim; shield stays on the forearm. |
| `shieldFloor` | ledger:22L ledger:22M ledger:22H ledger:22LM | Raises the door overhead in both hands and drives it edge-down into the floor in front of him; a shock ring spreads along the floor both ways. |
| `shieldLift` | ledger:5MMH ledger:2MH ledger:4HH | Shield held flat on the forearm, driven upward from hip to above the head in one rising push; legs straighten. |
| `shieldRaise` | ledger:4L ledger:4H | Door snapped up overhead at an angle like a roof, both feet planted; the top rim strikes. |
| `shieldRimTap` | ledger:6L | Quick flick of the shield rim forward at face height, wrist turn only; body stays square. |
| `shieldShoulder` | ledger:dH ledger:6H | Two steps forward, lead shoulder lowered behind the raised door, body braced; contact at the second step. |
| `shieldSlide` | ledger:3M | Drops to one knee and slides forward, the door held edge-down along the floor in front like a plough. |
| `shieldSweep` | ledger:2H ledger:1H | Crouched, the door swept low along the floor in a flat arc at ankle height; rear hand on the floor. |
| `shieldSwing` | ledger:f5H ledger:6HH | Wide horizontal swing of the door from the rear side across the body, hips turn fully; follow-through to the lead side. |
| `shieldThrowBack` | ledger:4X | Grabs, turns them under his arm and swings them round behind him off the edge of the door. |
| `shieldThrowForward` | ledger:X | Grabs the collar with the free hand, pins them on the face of the door, then shoves them off it with the door. |
| `shieldTwoStrike` | ledger:4M | Boss punch then a short rim chop on the same arm, two beats, small step forward between. |
| `shinKick` | velvet_hammer:2M | Crouched, a short stamping kick at the shin with the boot. |
| `shortHook` | velvet_hammer:5MM | A short tight hook to the head, elbow at shoulder height, no wind-up. |
| `shoulderCharge` | bramble_and_burr:dH breaker_nine:dH breaker_nine:6H drydock:dH drydock:6H gravel_saint:6H gravel_saint:dH gravel_saint:236L gravel_saint:236M gravel_saint:236H gravel_saint:236MH kiln:dH kiln:6H.q meridian:6H meridian:dH mirrorjack:dH mirrorjack:6H ossuary:dH ossuary:6H paper_tiger:dH redline:6H staccato:dH svalla:6H the_curfew:dH tremolo:6H understory:dH understory:6H | lowered shoulder driving forward |
| `slide` | bramble_and_burr:3M gravel_saint:3M meridian:3M mirrorjack:3M ossuary:3M tin_prophet:3M tremolo:3M | feet-first slide along the floor |
| `slideUnder` | glasswing:3M | Drops into a baseball slide forward, one leg out, low to the floor. |
| `slidingBoot` | caber:3M | Leans back and slides forward on one hip with a boot out in front. |
| `slingshot` | redline:dH | burst forward out of the dash, shoulder first |
| `slipCross` | velvet_hammer:f5M.f velvet_hammer:6LL | Slips her head to the side and fires a straight right cross; maul-free hands taped. |
| `slipJab` | paper_tiger:6L paper_tiger:6LL | sleight-of-hand jab, a card appears in her fingers |
| `snareLay` | glasswing:22L glasswing:22M glasswing:22H glasswing:22LM | Kneels and flicks a resin-darkened rope loop along the floor ahead; it lies flat. |
| `somersaultHeel` | staccato:j.2H | front flip in the air, heel drops onto them |
| `spanCharge` | tremolo:dH | flies in low and level, fork held out in front |
| `spearChopLeap` | sable_choir:6M | small hop forward, spear chopped down from overhead |
| `spearDoubleThrust` | sable_choir:4M | two short spear thrusts, one high, one middle |
| `spearLift` | sable_choir:5MMH sable_choir:2MH sable_choir:3LL sable_choir:3H | spear blade scooped up from low to over her head, lifting them |
| `spearLow` | sable_choir:2M sable_choir:3L | crouched, spear thrust low along the floor at the shins |
| `spearLowLunge` | sable_choir:3M | drops into a deep low lunge, spear skimming the floor |
| `spearLunge` | sable_choir:236L sable_choir:236M sable_choir:236H sable_choir:236LM | long running lunge, spear level, war skirt flaring behind |
| `spearThrowBack` | sable_choir:4X | grabs, turns on her heel and flings them behind her |
| `spearThrowForward` | sable_choir:X | hooks them with the spear haft, turns and throws them forward |
| `spearThrust` | sable_choir:f5M sable_choir:5MM | two-handed straight spear thrust at chest height, back foot planted |
| `spearThrustLong` | sable_choir:f5H | deep lunge, spear held at the very end of the haft, maximum reach |
| `spearTip` | sable_choir:f5L sable_choir:6L | quick one-handed jab with the leaf-bladed spear tip at head height |
| `spearVault` | sable_choir:22L sable_choir:22M sable_choir:22H sable_choir:22LM | plants the spear butt and vaults over it feet first, kicks down as she lands |
| `spearWheel` | sable_choir:4H sable_choir:4HH | spear wheeled overhead in a full vertical circle in front of her |
| `speedBump` | redline:6M | skip forward and a heel comes down overhead |
| `speedRush` | redline:236L redline:236M redline:236H redline:236LM | a red blur forward: two punches on the way through |
| `spinOutKick` | redline:5HH | spinning back kick off the roundhouse |
| `spinOutSweep` | redline:1H | low spinning sweep from a deep crouch |
| `spinningSticks` | staccato:22L staccato:22M staccato:22H staccato:22LM | spins in place, sticks blurring around him in a circle |
| `spireKick` | glasswing:4H glasswing:4HH | A straight-up kick high over her head, body leaning back, one hand on the floor. |
| `sporeBurst` | understory:63214L understory:63214M understory:63214H understory:63214LM | a fungus bulb swells on the floor ahead and bursts |
| `springKnee` | staccato:6H | springs forward off both feet, flying knee to the chest |
| `squareBackhand` | tangent:5HH | Backhand swing of the set square, rear side to lead side, finishing with a turn of the hips. |
| `squareCorner` | tangent:5LLL tangent:6LL | Short chop with the edge of the floating set square, which she grips by its corner; elbow stays in. |
| `squareFlick` | tangent:6L | Small quick flick of the set square forward at face height, wrist only. |
| `squareRise` | tangent:5MMH tangent:2MH tangent:3LL | Brings the set square up vertically from hip to above the head, rising on the toes; a right angle drawn in the air. |
| `squareRule` | tangent:f5H | Long reach: rules a straight line forward with the set square at full arm extension, lunging on the lead leg. |
| `squareSwipe` | tangent:5MM | Flat horizontal swipe of the set square from lead side to rear side at shoulder height. |
| `squareThrust` | tangent:f5M | Thrusts the set square straight out at chest height, point first, arm locked; rear foot slides. |
| `steepleRise` | glasswing:623L glasswing:623M glasswing:623H glasswing:623MH | Throws a line straight up, is yanked up it with one knee raised; lets go at the top and drops. |
| `stepJab` | bramble_and_burr:dL breaker_nine:dL caber:dL drydock:dL drydock:6L glasswing:dL gravel_saint:6L gravel_saint:dL kiln:dL ledger:dL meridian:6L meridian:6LL meridian:dL mirrorjack:dL ninefold:dL ossuary:dL paper_tiger:dL redline:dL sable_choir:dL staccato:dL svalla:dL tangent:dL the_curfew:dL the_regent:dL tin_prophet:dL tremolo:dL understory:dL understory:6L velvet_hammer:dL | step forward, then jab |
| `stickCross` | staccato:5LLLL | both sticks cross-strike in an X at chest height, knocks down |
| `stickFlick` | staccato:f5L | long flick of the lead stick at head height |
| `stickFlurry` | staccato:6MM staccato:4M staccato:214L staccato:214M staccato:214H staccato:214LM | rapid alternating stick hits, like a drum roll, last hit bigger |
| `stickHammer` | staccato:c5H | both sticks raised together and brought down hard |
| `stickLunge` | staccato:236L staccato:236M staccato:236H staccato:236LM | long lunge with both sticks thrust forward together |
| `stickSweep` | staccato:f5H | wide horizontal sweep with both sticks, body turning |
| `stickTap` | staccato:c5L staccato:5LL staccato:5LLL | quick single-stick tap from the wrist, close |
| `stickTwin` | staccato:6L staccato:6LL | two fast alternating taps, left then right |
| `stickTwirl` | staccato:j.6M | in the air, both sticks spinning like rotor blades |
| `stickUp` | staccato:4L staccato:4LL staccato:4H | lead stick snaps upward above the head |
| `stiffJab` | velvet_hammer:6L | A long stiff jab, lead arm locked, rear hand by the chin. |
| `stomp` | breaker_nine:j.2H gravel_saint:22L gravel_saint:22M gravel_saint:22H gravel_saint:22LM kiln:j.2H the_curfew:j.2H understory:j.2H | big foot stomp, shockwave along the floor |
| `stonePut` | caber:214L caber:214M caber:214H caber:214LM | Holds a round field stone tucked at his neck, then shoves it off the shoulder with a hop and full arm extension. |
| `stormRush` | velvet_hammer:41236L velvet_hammer:41236M velvet_hammer:41236H velvet_hammer:41236LM | Guard up, chin down, slips forward fast with small steps, then throws a big hook at the end. |
| `stormUppercut` | velvet_hammer:623L velvet_hammer:623M velvet_hammer:623H velvet_hammer:623MH | Slips, then explodes up with a rising uppercut, lightning crawling up her arm. |
| `straightLong` | caber:f5M gravel_saint:f5M ledger:f5M meridian:f5M paper_tiger:f5M redline:f5M staccato:f5M understory:f5M | long medium straight in a low stance |
| `streamerWhip` | paper_tiger:41236L paper_tiger:41236M paper_tiger:41236H paper_tiger:41236LM | a long party streamer whips out and drags back |
| `stretchJab` | mirrorjack:f5L mirrorjack:f5M mirrorjack:6L | a jab whose arm keeps stretching out well past arm's length, then snaps back |
| `stretchKick` | mirrorjack:2M | a low kick with the leg stretching along the floor |
| `stretchOverhead` | mirrorjack:63214L mirrorjack:63214M mirrorjack:63214H mirrorjack:63214LM | plants his feet; one arm goes up and over in a long arc and comes down far out |
| `stretchPunch` | mirrorjack:236L mirrorjack:236M mirrorjack:236H mirrorjack:236LM | a straight punch, the arm stretching far across the floor |
| `stretchSweep` | mirrorjack:f5H | one arm stretched long and swept round at waist height |
| `stretchUppercut` | mirrorjack:5MMH mirrorjack:4H mirrorjack:4HH mirrorjack:623L mirrorjack:623M mirrorjack:623H mirrorjack:623MH | an uppercut whose arm keeps going up, very tall |
| `sunbreakRam` | kiln:6H | charges, the light behind her bursting forward |
| `sunriseUppercut` | kiln:5MMH kiln:3H | crouches, then rises with an uppercut trailing a sunrise arc |
| `superActThree` | sable_choir:214214H | running thrust, six fast thrusts, then a high leap and the spear brought down |
| `superCompound` | ledger:214214H | Charging strike behind the door, then a flurry of five strikes alternating boss punch, rim chop and shoulder, each one bigger, ending in a full-body overhead door swing. |
| `superCurtainCall` | staccato:236236H | eight strikes from every side, bouncing off both walls, then a crash down |
| `superEclipse` | kiln:236236H | light and dark close around them like an eclipse, then burst |
| `superEveryDoor` | tangent:236236H | Spins the set square round her once, drawing a dozen door frames in the air all over the screen; arms flung wide as they open. |
| `superEveryStone` | tremolo:236236H | strikes the fork on the air itself; a wall of sound rolls across the stage, then breaks |
| `superForest` | understory:236236H | roots, vines and fungus erupt in a line, then the whole floor lifts |
| `superFullChorus` | sable_choir:236236H | plants the spear, the organ-pipe war horns on her armour blare; visible waves of sound roll across the stage |
| `superFullPeal` | glasswing:236236H tin_prophet:236236H | Throws seven lines in seven directions in quick succession, then swings round and round the opponent wrapping them; ties a knot and swings up to sit on the top line. |
| `superFullThrottle` | drydock:214214H | the Gull in full green fire runs them the length of the stage and wheelies into the wall |
| `superGrab` | gravel_saint:236236H | Gravel Saint super: palm to the chest, hauls them up and brings them down |
| `superHallOfMirrors` | mirrorjack:236236H | mirrors rise all round; copies of him step out of the glass from every side, then the real one bows and punches |
| `superLastRound` | velvet_hammer:236236H | A stepping jab, then six old combinations (jab-cross, hook, body, uppercut, hook, cross); she catches the returning maul and swings it round with lightning behind it. |
| `superLongNight` | the_curfew:236236H | grapples off screen, three lit strikes from different angles, drops down behind them |
| `superMastFire` | drydock:236236H | chain lashes out, wraps them, she hauls them high up the burning chain, every mast-light flares, she brings them down |
| `superMuirTemper` | caber:236236H | Charges with a roar; on contact, four blows that get bigger (jab, hook, hammer fist, headbutt), then a two-handed overhead swing that sends them away. |
| `superNineMoments` | ninefold:214214H | a short palm, then eight see-through copies of him step out of the air one after another and strike |
| `superNineMoons` | the_regent:236236H | lifts one finger and everything stops; the nine moons leave his head one by one and pass through them; the crown flares gold |
| `superNineteen` | caber:214214H | Grabs their ankles and hoists them upright over his head like a caber, runs three steps at the camera, plants and heaves; checks the angle with one eye closed. |
| `superNinthBeat` | ninefold:236236H | hands lowered, every watch on his sleeve chimes; white-gold fire pours out across the stage in waves |
| `superNinthLine` | bramble_and_burr:236236H | Burr dives through them again and again while she looses arrow after arrow; then he catches them, climbs, drops them |
| `superPaidInFull` | ledger:236236H | Plants the rear foot, winds the door far back over the shoulder and throws it with his whole body; then stands upright, one hand raised to catch it as it comes home. |
| `superPartysOver` | paper_tiger:236236H | paper decoys pile in from every side with gag weapons, then a cake explodes |
| `superPitLane` | redline:236236H | time stops: everyone greys out; she laps them leaving afterimages, nine hits, then a last kick as time restarts |
| `superRequiem` | ossuary:236236H | stage floods dark; he comes through the water in a blur of hooked bone, five strikes, then a final rake |
| `superScrapstorm` | breaker_nine:236236H | all the scrap on the stage tears loose and sweeps across five times, then slams down |
| `superSevenSpires` | glasswing:214214H | Zips straight up off screen; drops back down feet first onto them; then swings from spire to spire across the screen four times, striking each pass. |
| `superTenCount` | velvet_hammer:214214H | Raises the maul (or her fist) to the sky and counts with the other hand; bolts walk up and down the floor in front of her, the tenth all at once. |
| `superVanishing` | tangent:214214H | Points down at a door drawn under their feet, then calmly draws a second door above them and a third at an angle; closes all three with a flick of the wrist. |
| `superWave` | meridian:236236H | Meridian super: dashes forward inside a wall of water, ends in an upward crash |
| `superWhiteout` | svalla:236236H | snow fills the stage until only silhouettes show; then they are frozen and she shatters the ice |
| `surpriseBox` | paper_tiger:623L paper_tiger:623M paper_tiger:623H paper_tiger:623MH | a jack-in-the-box springs up from the floor in front of her |
| `sweep` | bramble_and_burr:2H breaker_nine:2H gravel_saint:2H meridian:2H mirrorjack:2H ossuary:2H redline:2H staccato:2H svalla:2H the_curfew:2H the_regent:2H tin_prophet:2H tremolo:2H | crouching spin sweep |
| `sweepLow` | understory:2H | crouched spin sweep, leaves fly |
| `sweepSpin` | breaker_nine:1H gravel_saint:1H meridian:1H mirrorjack:1H staccato:1H the_curfew:1H understory:1H | long slow full-body sweep |
| `swingHeel` | glasswing:5MM | Spins on the lead foot and swings the rear heel round at waist height. |
| `swingIn` | glasswing:dH | Comes in on a swinging line from above and behind, feet first, landing in a crouch. |
| `swingKick` | glasswing:j.236L glasswing:j.236M glasswing:j.236H glasswing:j.236LM | In the air, throws a line up and ahead, swings down and through in a low arc, both feet forward. |
| `swingWide` | gravel_saint:f5H meridian:f5H meridian:6HH mirrorjack:6HH ossuary:6HH redline:6HH svalla:6HH tin_prophet:6HH tremolo:6HH understory:6HH | huge horizontal swing, very long reach |
| `takeTheHit` | ossuary:4M | chest out, arms wide: he takes the hit and swipes back |
| `thornRise` | understory:623L understory:623M understory:623H understory:623MH | a thorn column erupts as she rises with it |
| `thresholdDraw` | tangent:22L tangent:22M tangent:22H tangent:22LM | Points the set square at the floor ahead and rules a rectangle there; snaps her fingers to open it. |
| `throwBack` | bramble_and_burr:4X breaker_nine:4X gravel_saint:4X kiln:4X meridian:4X mirrorjack:4X ossuary:4X paper_tiger:4X redline:4X staccato:4X svalla:4X the_curfew:4X the_regent:4X tin_prophet:4X tremolo:4X understory:4X | grab, swing round, toss behind (swaps sides) |
| `throwFlare` | the_curfew:236L the_curfew:236M the_curfew:236H the_curfew:236LM | flicks a flare from the belt underhand; it pops in a bright burst |
| `throwForward` | bramble_and_burr:X breaker_nine:X gravel_saint:X kiln:X meridian:X mirrorjack:X ossuary:X paper_tiger:X redline:X staccato:X svalla:X the_curfew:X the_regent:X tin_prophet:X tremolo:X understory:X | grab, turn, toss forward |
| `throwRock` | gravel_saint:214L gravel_saint:214M gravel_saint:214H gravel_saint:214LM | tears up a rock, lobs it overhand |
| `thunderDive` | velvet_hammer:j.214L velvet_hammer:j.214M velvet_hammer:j.214H velvet_hammer:j.214LM | In the air, rolls over and comes down at an angle riding a lightning stroke, fist or maul leading. |
| `thunderclapPoint` | velvet_hammer:214L velvet_hammer:214M velvet_hammer:214H velvet_hammer:214LM | Points at a spot ahead with two fingers like calling a foul; a bolt comes down there. |
| `timberChop` | caber:f5H caber:5HH | A long diagonal chop with the edge of his forearm, high to low, like felling a tree; steps in on it. |
| `titheCall` | the_regent:63214L the_regent:63214M the_regent:63214H the_regent:63214LM | points upward; a moon falls out of the sky on them |
| `tkDrawIn` | ninefold:41236L ninefold:41236M ninefold:41236H ninefold:41236LM | crouched, hand reaches out along the floor and drags back; the floor slides toward him |
| `tkFlick` | ninefold:f5L ninefold:6L | two fingers flick forward from the chest; the air in front of him ripples out to arm length |
| `tkFlickDown` | ninefold:6LL | second flick, fingers pointed downward; the ripple drops onto their head |
| `tkFloorSweep` | ninefold:2H ninefold:1H | crouched, arm swept wide and low; the floor dust whips round in an arc |
| `tkGrip` | ninefold:214L ninefold:214M ninefold:214H ninefold:214LM | arm out, fingers close slowly into a fist; a grip of air closes far ahead |
| `tkHurl` | ninefold:236L ninefold:236M ninefold:236H ninefold:236LM | reaches back as a plate lifts beside him, then throws it with a sweep of the arm |
| `tkLift` | ninefold:5MMH ninefold:3LL ninefold:4HH ninefold:3H | palm turned up and raised from the hip to above the head; the target rises with it |
| `tkLowPush` | ninefold:2M ninefold:3M | crouched, palm pushed out low along the floor; dust skids ahead |
| `tkPalm` | ninefold:c5H | short heavy palm at chest height, the air in front of it dents inward |
| `tkPalmUp` | ninefold:4L ninefold:4H | standing, palm snapped straight up above his head to catch a jumper |
| `tkPlateDrop` | ninefold:6M | he looks up and lowers one hand; a plate falls from above onto the space ahead |
| `tkPlateRam` | ninefold:6H | arm thrust forward; a floating plate rams ahead of him at arm length |
| `tkPlateReturn` | ninefold:5HH | backhand the other way; the plate swings back across |
| `tkPlateSwing` | ninefold:f5H ninefold:6HH | hand sweeps wide; a floating survey plate swings round in front of him at chest height |
| `tkPush` | ninefold:f5M | open palm pushed straight out, no step; a pane of rippling air shoves forward |
| `tkPushPull` | ninefold:4M | pushes out, then closes the hand and draws it back, two pulses |
| `tkRelease` | ninefold:4MM | opens the hand and turns away; whatever he held is flung off |
| `tkShove` | ninefold:dH | glides forward, both palms thrust out; a wall of air shoves ahead of him |
| `tkStill` | ninefold:22L ninefold:22M ninefold:22H ninefold:22LM | two fingers pointed ahead; a small knot of still, shimmering air hangs where he points |
| `tkThrowBehind` | ninefold:4X | grabs, they float up and drift over his head, dropped behind him |
| `tkThrowLift` | ninefold:X | grabs the collar, lifts them with his mind above head height, drops them ahead |
| `toePoke` | caber:3L | Bare toe flicked out at the shin, almost dainty for his size. |
| `tollStomp` | tin_prophet:22L tin_prophet:22M tin_prophet:22H tin_prophet:22LM | stamps; the whole body rings and the floor shakes to both sides |
| `trainSweep` | the_regent:5HH the_regent:2MM the_regent:3M the_regent:1H | the long train of the robe whips along the floor |
| `traitAnchor` | breaker_nine:T | slams a magnetic anchor spike into the floor ahead |
| `traitArmSwap` | tin_prophet:T | forearms unlock with a clank, turn, and lock again on new hands |
| `traitBellows` | tin_prophet:2T | the back opens, bellows heave and it lifts into the air |
| `traitBerserk` | ossuary:2T | a long breath out, shoulders drop, every wound lights up: berserk |
| `traitBoilOver` | caber:2T | Throws his arms wide and roars at the sky; a shock wave of air bursts out on both sides. |
| `traitBrace` | gravel_saint:T | Gravel Saint braces, arms crossed, plates rise; ends in a shove |
| `traitBracers` | sable_choir:T | both bracers crossed in front of her, braced; on contact they flare and she smashes forward with one |
| `traitBurst` | gravel_saint:2T | Gravel Saint crouches, slate bursts off his body both ways |
| `traitCallBack` | bramble_and_burr:4T | whistles; Burr flies back to her shoulder |
| `traitCatchUp` | ninefold:2T | blinks out and is standing where his echo was; the echo is gone |
| `traitCordon` | the_curfew:T | fires an anchor into the floor ahead; a taut cable barrier snaps up |
| `traitCount` | staccato:T | clicks the sticks together four times, nodding the count |
| `traitCounter` | the_curfew:2T | still, notebook closed, weight back: on a touch she slips and answers with a rising palm |
| `traitDecoy` | paper_tiger:T | a paper decoy of her unfolds ahead, life-size |
| `traitDecree` | the_regent:2T | speaks; the words hang in the air in gold, and the rule changes |
| `traitDouble` | staccato:2T | spins both sticks fast, grins, bounces on his toes |
| `traitDrawDoor` | tangent:T | Rules a tall door frame in the air beside her with the set square, four clean strokes. |
| `traitEcho` | ninefold:T | touches a watch on his sleeve; a see-through copy of him stays where he stood |
| `traitField` | breaker_nine:2T | arms raised, scrap lifts off the floor around him (hold) |
| `traitGather` | kiln:2T the_regent:T | hands cupped at the chest, light collects and grows (hold) |
| `traitGritTeeth` | caber:T | Plants his feet wide, fists clenched, teeth gritted, shoulders hunched; veins rise; he leans into any hit he takes. |
| `traitHeal` | ossuary:T | stands still, head down, wounds glowing as they close (hold) |
| `traitHookThrow` | drydock:T | throws the burning hook straight out; on a catch she reels them in |
| `traitLand` | tremolo:j.T | lets the note go and drops to the floor |
| `traitMaulRecall` | velvet_hammer:T | Holds out an open taped hand, palm up; the maul flies back into it and she catches it two-handed. |
| `traitMendBurr` | bramble_and_burr:2T | Burr lands on her arm; she spins a wrench on him |
| `traitMirror` | mirrorjack:T | holds his coat open; the scales turn to mirrors and he watches |
| `traitPitchLine` | glasswing:2T | Crouched, flicks a short line forward from the hip; the tip drips dark resin. |
| `traitPointFetch` | bramble_and_burr:T | points and shouts "Fetch!"; Burr stoops from his hover spot |
| `traitPointSnatch` | bramble_and_burr:6T | points straight ahead; Burr flies out at head height and snatches |
| `traitPull` | meridian:T | Meridian holds a hand out and draws the water in (loops while held) |
| `traitPush` | meridian:2T | Meridian sweeps both arms outward, a wave pushes away |
| `traitQuickChange` | mirrorjack:2T | a ripple of scales across his whole body and he is someone else |
| `traitRecall` | ledger:2T | Raises the empty hand, palm open, toward the thrown door; a slight crouch, then the catch on the forearm. |
| `traitRev` | redline:T | stamps twice on the spot, the forearm gauge needle jumps |
| `traitRideLightning` | velvet_hammer:2T | Crouches, a bolt hits her and she rides it up in a flash, arms wrapped round herself, and comes down with the thunder in a three-point landing. |
| `traitRimeArmour` | svalla:2T | holds her breath; ice grows over her parka in plates |
| `traitRootWalk` | understory:2T | sinks into moss, rises from a bed elsewhere |
| `traitSettleUp` | ledger:T | Short sharp shove of the door forward with both arms from a guard stance; feet do not move. |
| `traitSow` | understory:T | kneels and presses seeds into the floor; moss spreads |
| `traitSpreadIce` | svalla:T | drives the axe into the floor; ice spreads out ahead in a sheet |
| `traitStepThrough` | tangent:2T | Steps sideways into a door and is gone; reappears stepping out of the other one, already turning to face them. |
| `traitStoke` | drydock:2T | braces and draws the chain through her fist; green fire climbs it link by link |
| `traitStormCharge` | velvet_hammer:T.c | Plants the maul head down and leans on the haft; lightning crawls up it while she glares. |
| `traitStrikeFork` | tremolo:2T | flicks the fork with a knuckle; it rings |
| `traitSwap` | paper_tiger:2T | puff of confetti, she and her paper decoy swap |
| `traitSwingOut` | glasswing:T | Throws a line up and ahead to the ceiling and swings forward in a big arc, legs together; kicks at the bottom and lets go. |
| `traitTakeOff` | tremolo:T | taps the fork, holds the note and lifts off the floor |
| `traitToRadiant` | kiln:T.r | she breathes in, light floods back from the core outward |
| `traitToVoid` | kiln:T | her glow goes out, hair and eyes go dark, a cold pulse |
| `traitVent` | redline:2T | slaps the gauge, steam bursts out of her collar and sleeves |
| `traitWarCry` | sable_choir:2T | throws her head back and shouts; the war horns on her shoulders blare |
| `traitZipUp` | glasswing:j.T | In the air, throws a line straight up and is pulled up it fast, then lets go. |
| `tripleJab` | velvet_hammer:5LLL | Three jabs in a row, the third stepping in, rear hand at the chin. |
| `tugPull` | caber:6H | Reaches out, grabs a fistful of the opponent's front and yanks back with his whole body weight, like a tug of war. |
| `twinHalos` | kiln:4M | two halos spin out from her hands at chest height |
| `undertowDrag` | ossuary:22L ossuary:22M ossuary:22H ossuary:22LM | drops low, a claw hooks the ankles and drags them in |
| `upSheGoes` | caber:623L caber:623M caber:623H caber:623MH | Plants both feet and drives a rising open-palm uppercut straight up, body uncoiling from a deep crouch; armour shimmer on the windup. |
| `uppercut` | bramble_and_burr:5MMH bramble_and_burr:2MH bramble_and_burr:4HH breaker_nine:5MMH breaker_nine:2MH drydock:5MMH drydock:2MH drydock:3H gravel_saint:5MMH gravel_saint:2MH gravel_saint:3MH gravel_saint:4HH gravel_saint:3H kiln:2MH ledger:3H meridian:5MMH meridian:2MH meridian:3MH meridian:4HH meridian:3H mirrorjack:2MH ninefold:2MH paper_tiger:5MMH paper_tiger:2MH paper_tiger:3H redline:5MMH redline:2MH redline:4HH staccato:5MMH staccato:2MH svalla:2MH svalla:4HH the_curfew:4HH the_regent:5MMH the_regent:2MH the_regent:4HH tin_prophet:5MMH tin_prophet:2MH tin_prophet:4HH tremolo:5MMH understory:5MMH understory:2MH | rear uppercut from low, launches |
| `uppercutLow` | understory:3H | from a crouch, sprouting upward fist |
| `vaultStrike` | staccato:6M | plants a stick, vaults over it and strikes down on the head |
| `vineLash` | understory:41236L understory:41236M understory:41236H understory:41236LM | a long vine whips out from her sleeve and snaps back |
| `voidFlick` | kiln:f5L.q | short flick; a black afterimage snaps back a beat later |
| `voidLift` | kiln:4H.q | rising palm; shadow claws up after it |
| `voidLow` | kiln:2M.q | low hollow jab, its shadow lashes along the floor |
| `voidPool` | kiln:63214L kiln:63214M kiln:63214H kiln:63214LM | pours darkness onto the floor ahead; it boils up |
| `voidStrike` | kiln:f5M.q | short straight with a dark echo striking again |
| `voidSweep` | kiln:2H.q | low sweep, the dark ripples out and trips |
| `voidSwing` | kiln:f5H.q | heavy swing, the shadow of it follows through a second time |
| `voidTether` | kiln:41236L kiln:41236M kiln:41236H kiln:41236LM | flings a dark tether that hooks them and yanks them in |
| `vowBow` | mirrorjack:IX | a deep showman's bow, one arm sweeping |
| `vowCaber` | caber:IX | Plants his feet, puts a hand over his heart, then delivers one slow open-palm shove forward. |
| `vowCarillon` | glasswing:IX | Stands still, rings a hand bell once held high, then steps in with a slow palm strike. |
| `vowClaw` | ossuary:IX | taps the brass collar twice, blades click out |
| `vowClockwork` | tin_prophet:IX | opens its chest plate and winds the mainspring with a key |
| `vowCrown` | the_regent:IX | touches the crown; all nine moons stop turning for a moment |
| `vowDrydock` | drydock:IX | slow open palm, the hook held back in the other hand with a mast-light flame on it |
| `vowFork` | tremolo:IX | holds the fork to his ear and listens |
| `vowGauntlet` | the_curfew:IX | raises the gauntlet, clenches it once, sets her stance |
| `vowGrid` | redline:IX | drops into a sprinter's start, two fingers touch the floor |
| `vowGround` | understory:IX | presses her palm into the ground and holds it |
| `vowHalo` | kiln:IX | a halo forms over her head, she touches it and it fades |
| `vowIceAxe` | svalla:IX | plants the axe and rests both hands on it, head down |
| `vowLedger` | ledger:IX | Plants both feet, door held flat in front; taps the dial boss twice with two fingers, then drives a slow straight boss punch forward. |
| `vowLodestone` | breaker_nine:IX | holds up a lodestone, it hums, he pockets it |
| `vowNinefold` | ninefold:IX | slow open palm toward their chest, nine watch faces ticking in the air around the hand |
| `vowPalm` | gravel_saint:IX meridian:IX | slow, deliberate open palm to the chest |
| `vowPinky` | paper_tiger:IX | holds up a pinky, kisses it, grins |
| `vowSpear` | sable_choir:IX | slow open palm to their chest, spear held upright in the other hand |
| `vowSpoke` | bramble_and_burr:IX | Burr lands on her shoulder; she holds up one spoke like a candle |
| `vowStick` | staccato:IX | taps one stick to his chest twice, points it forward |
| `vowTangent` | tangent:IX | Squares her stance, draws a small right angle in the air with two fingers, then pushes it forward with a flat palm. |
| `vowVelvet` | velvet_hammer:IX | Touches her gloves together twice like at the opening bell, then throws one slow straight right. |
| `wideSwing` | paper_tiger:f5H | swings a giant lollipop in a wide arc |
| `windowShove` | tangent:6H | Draws a tall rectangle in front of her with the set square, then shoves it forward with both palms, stepping in. |
| `yoyoUp` | paper_tiger:4L paper_tiger:4LL | a yo-yo shoots straight up and snaps back |
| `zipKick` | glasswing:214L glasswing:214M glasswing:214H glasswing:214LM | Throws a bell ahead to the far wall, gets yanked along the line feet first, kick extended. |

<!-- framedata:end -->
