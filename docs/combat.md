# League of Justice: how a fight works

Owner: combat. Numbers live in `data/rules.json` (shared rules) and `data/fighters/<id>.json` (moves). This page says the same thing in plain words. If this page and the data disagree, the data wins and this page is a bug: tell combat.

Tools: `node tools/framedata.mjs` checks every fighter file, writes `onHit`/`onBlock` back and prints frame tables; `--check` only checks (exit 1 on any problem); `--doc` rewrites the generated move lists at the end of this page. Tests: `node tests/run.mjs combat`.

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
- **Rule from the brief: no combo above 55% without meter.** `tests/combat/combos.test.mjs` searches every chain, cancel, link and juggle in the data with generous assumptions (counter-hit start, wall and stage break always there). Current best meterless: Meridian 48% (4780, includes a stage break worth up to 1000), Gravel Saint 54% vs Meridian (5370, same). With meter: about 46–58%. The real-sim search (qa, `tools/combosearch.mjs`) checks the same.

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

- Four bars of 1000. You gain the hit's `meter` value [on hit, on block]; the fighter being hit gains half of it. Whiffed specials +10. Walking forward +1 every 8 frames. Perfect Guard +80. Throw escape +30. No gain during your own super. Meter carries over between rounds; a match starts at 0.
- **1 bar**: Oath version of a special. Press the special with **two attack buttons** (any pair: LM, MH or LH). Stronger: more hits, armour or invulnerability, wall splats, better on block.
- **2 bars**: Unbind.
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

## 20. The two grey box fighters

### Meridian (all-rounder, 182 cm, 10000 health)
Gets in or stays out as needed. Plays: Brine lance (236, a water spear) at range, Undertow pulls them into her 2M/f5M pokes, Surfacing (623) beats jumps, Pressure bell (22) hangs a bubble trap in the air, Breaching leap (41236) is a jumping overhead, Deep plunge (j.214) a dive kick. Sounding line (214) is a long rush punch; the H version splats on the wall.
Key normals: 2M low poke into 236; f5M/f5H long pokes; 6M overhead; 3M slide; 3H/5MMH/2MH launchers; 4H/4L anti-air; 6H wall splat.

### Gravel Saint (grappler, 201 cm, 11000 health)
Slow walk, huge reach, armour. Blocks to build plates, then throws for big damage. Overburden (63214) is an instant unescapable grab (first active frame 5 on L), Haul road (41236) a running grab, Powder line (236) an armoured shoulder (H splats), Upthrust (623) an anti-air (M has 2 hits of armour), Bench blast (22) a low shockwave, Spall toss (214) an arcing rock. f5H and 6H carry armour of their own.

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

## 22. Animation clips (`anim`)

Render draws one pose sequence per clip id. Clip length = the move's total frames: wind-up through startup, full extension on the first active frame, hold through active, return in recovery. Both fighters use the same ids; body size and mass make them look different.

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
| 214L | 214L | Prism burst | special | 11 | 2 | 22 | 34 | -1 | -7 | 280 | mid | projectile |
| 214M | 214M | Prism burst | special | 13 | 2 | 22 | 36 | -1 | -7 | 280 | mid | projectile |
| 214H | 214H | Prism burst | special | 15 | 2 | 22 | 38 | -1 | -7 | 280 | mid | projectile |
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
| 236L | 236L | Party popper | special | 13 | 2 | 24 | 38 | -1 | -7 | 600 | mid | projectile |
| 236M | 236M | Party popper | special | 13 | 2 | 24 | 38 | -1 | -7 | 600 | mid | projectile |
| 236H | 236H | Party popper | special | 13 | 2 | 24 | 38 | -1 | -7 | 600 | mid | projectile |
| 236LM | 236LM | Party popper, oath | oath | 11 | 2 | 22 | 34 | LA+55 | -5 | 350 | mid | 1 bar; projectile; launch |
| 214L | 214L | Pratfall slide | special | 13 | 3 | 14 | 29 | 0 | -4 | 400 | mid | projectile invuln 3-12 |
| 214M | 214M | Pratfall slide | special | 16 | 3 | 20 | 38 | -2 | -8 | 550 | low | projectile invuln 3-15 |
| 214H | 214H | Pratfall slide | special | 19 | 3 | 22 | 43 | KD+50 | -10 | 650 | mid | projectile invuln 3-18; down |
| 214LM | 214LM | Pratfall slide, oath | oath | 13 | 12 | 16 | 40 | LA+65 | -2 | 350+450 | low/mid | 1 bar; projectile invuln 2-14; launch |
| 623L | 623L | Surprise box | special | 6 | 6 | 26 | 37 | LA+51 | -13 | 700 | mid | strike invuln 1-6; launch |
| 623M | 623M | Surprise box | special | 7 | 6 | 29 | 41 | LA+51 | -16 | 800 | mid | all invuln 1-8; launch |
| 623H | 623H | Surprise box | special | 8 | 6 | 32 | 45 | LA+52 | -19 | 900 | mid | all invuln 1-10; launch |
| 623MH | 623MH | Surprise box, oath | oath | 5 | 12 | 30 | 46 | LA+58 | -23 | 500+600 | mid | 1 bar; all invuln 1-14; launch |
| 41236L | 41236L | Streamer whip | special | 15 | 9 | 22 | 45 | -2 | -10 | 260+420 | mid |  |
| 41236M | 41236M | Streamer whip | special | 17 | 9 | 22 | 47 | -2 | -10 | 260+420 | mid |  |
| 41236H | 41236H | Streamer whip | special | 19 | 9 | 22 | 49 | -2 | -10 | 260+420 | mid/low |  |
| 41236LM | 41236LM | Streamer whip, oath | oath | 13 | 14 | 20 | 46 | LA+59 | -5 | 300+300+450 | mid | 1 bar; launch |
| 22L | 22L | Giggle gas | special | 17 | 2 | 20 | 38 | -3 | -9 | 250 x3 | mid | projectile |
| 22M | 22M | Giggle gas | special | 17 | 2 | 20 | 38 | -3 | -9 | 250 x3 | mid | projectile |
| 22H | 22H | Giggle gas | special | 17 | 2 | 20 | 38 | -3 | -9 | 250 x3 | mid | projectile |
| 22LM | 22LM | Giggle gas, oath | oath | 15 | 2 | 18 | 34 | KD+48 | -7 | 300 x3 | mid | 1 bar; projectile; down |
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
| 2T | 2T | Read the move | trait | 3 | 12 | 18 | 32 | - | - | - | - |  |
| IX | IX | Sundown vow | vow | 16 | 3 | 22 | 40 | +6 | -10 | 200 | mid |  |
| X | X | Cuffed | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |
| 4X | 4X | Over the shoulder | throw | 5 | 2 | 22 | 28 | KD+74 | - | 1200 | throw | escape 7; down |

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

### Animation clips used (201)

| anim | used by |
|---|---|
| `airBackKick` | breaker_nine:j.4H gravel_saint:j.4H kiln:j.4H meridian:j.4H paper_tiger:j.4H staccato:j.4H the_curfew:j.4H understory:j.4H |
| `airBeam` | kiln:j.H |
| `airCoronaSpin` | kiln:j.6M |
| `airElbow` | breaker_nine:j.M gravel_saint:j.M kiln:j.M meridian:j.M paper_tiger:j.M staccato:j.M the_curfew:j.M understory:j.M |
| `airGirder` | breaker_nine:j.8H |
| `airHammer` | breaker_nine:j.H breaker_nine:j.HH gravel_saint:j.H gravel_saint:j.HH kiln:j.HH meridian:j.H meridian:j.HH paper_tiger:j.H paper_tiger:j.HH staccato:j.H staccato:j.HH the_curfew:j.H the_curfew:j.HH understory:j.H understory:j.HH |
| `airKnee` | breaker_nine:j.L breaker_nine:j.LL gravel_saint:j.L gravel_saint:j.LL kiln:j.L kiln:j.LL meridian:j.L meridian:j.LL paper_tiger:j.L paper_tiger:j.LL staccato:j.L staccato:j.LL the_curfew:j.L the_curfew:j.LL understory:j.L understory:j.LL |
| `airKneeDown` | breaker_nine:j.2M kiln:j.2M meridian:j.2M paper_tiger:j.2M staccato:j.2M the_curfew:j.2M understory:j.2M |
| `airPinwheel` | paper_tiger:j.6M |
| `airPunch` | breaker_nine:j.MM gravel_saint:j.MM kiln:j.MM meridian:j.MM paper_tiger:j.MM staccato:j.MM the_curfew:j.MM understory:j.MM |
| `airReachUp` | paper_tiger:j.8M understory:j.8M |
| `airScrapOrbit` | breaker_nine:j.6M |
| `airSpin` | gravel_saint:j.6M meridian:j.6M the_curfew:j.6M |
| `airStickThrow` | staccato:j.214L staccato:j.214M staccato:j.214H staccato:j.214LM |
| `airStomp` | gravel_saint:j.2M |
| `airVoid` | kiln:j.H.q |
| `anvilDrop` | paper_tiger:j.2H |
| `armThrust` | the_curfew:f5M |
| `axeKick` | meridian:j.2H |
| `backflipKick` | staccato:623L staccato:623M staccato:623H staccato:623MH |
| `backhand` | kiln:5HH meridian:5HH staccato:5HH the_curfew:5HH |
| `balloonPop` | paper_tiger:4H |
| `bananaSlide` | paper_tiger:3M |
| `bananaSweep` | paper_tiger:2H |
| `beamLong` | kiln:f5H |
| `beamLow` | kiln:2M |
| `beamSweep` | kiln:2H |
| `bodySplash` | gravel_saint:j.2H |
| `boltFlick` | breaker_nine:6L breaker_nine:6LL |
| `bonk` | paper_tiger:c5H paper_tiger:5HH |
| `burrowRise` | understory:22L understory:22M understory:22H understory:22LM |
| `caltropToss` | the_curfew:22L the_curfew:22M the_curfew:22H the_curfew:22LM |
| `canisterRoll` | the_curfew:41236L the_curfew:41236M the_curfew:41236H the_curfew:41236LM |
| `cartwheelKick` | staccato:3M |
| `castForward` | meridian:236L meridian:236M meridian:236H meridian:236LM |
| `castOrb` | kiln:236L kiln:236M kiln:236H kiln:236LM |
| `castUp` | meridian:22L meridian:22M meridian:22H meridian:22LM |
| `cheapShot` | paper_tiger:c5L |
| `cloakSpinAir` | understory:j.6M |
| `cloakSwing` | understory:f5H |
| `cloakTurn` | understory:5HH |
| `coatBrace` | the_curfew:4M |
| `coatCharge` | the_curfew:214L the_curfew:214M the_curfew:214H the_curfew:214LM |
| `coatSwing` | the_curfew:f5H the_curfew:6HH |
| `coronaFlare` | kiln:623L kiln:623M kiln:623H kiln:623MH |
| `crawl` | understory:3M |
| `creamPie` | paper_tiger:6H |
| `cross` | breaker_nine:5LL gravel_saint:5LL kiln:5LL meridian:5LL paper_tiger:5LL the_curfew:5LL understory:5LL |
| `diveKick` | meridian:j.214L meridian:j.214M meridian:j.214H meridian:j.214LM |
| `doorCharge` | the_curfew:6H |
| `doubleHook` | breaker_nine:4M meridian:4M paper_tiger:4M |
| `dreadGuard` | kiln:22L kiln:22M kiln:22H kiln:22LM |
| `elbow` | gravel_saint:c5M |
| `fieldLine` | breaker_nine:236L breaker_nine:236M breaker_nine:236H breaker_nine:236LM |
| `floatBack` | breaker_nine:214L breaker_nine:214M |
| `floatDrop` | breaker_nine:214H breaker_nine:214LM |
| `gasCanister` | paper_tiger:22L paper_tiger:22M paper_tiger:22H paper_tiger:22LM |
| `gauntletDrop` | the_curfew:c5H |
| `gauntletRaise` | the_curfew:4L the_curfew:4LL |
| `giftWrap` | paper_tiger:63214L paper_tiger:63214M paper_tiger:63214H paper_tiger:63214LM |
| `girderDrop` | breaker_nine:6M |
| `girderSwing` | breaker_nine:f5H breaker_nine:6HH |
| `grabSlam` | gravel_saint:63214L gravel_saint:63214M gravel_saint:63214H gravel_saint:63214MH |
| `grappleFire` | the_curfew:63214L the_curfew:63214M the_curfew:63214H the_curfew:63214LM |
| `hammerFist` | breaker_nine:c5H gravel_saint:5LLL gravel_saint:c5H gravel_saint:6MM meridian:c5H meridian:6MM the_curfew:6MM understory:c5H understory:6MM |
| `handToGround` | understory:214L understory:214M understory:214H understory:214LM |
| `handspring` | staccato:63214LM |
| `handspringOverhead` | staccato:63214H |
| `handspringSlide` | staccato:63214M |
| `hoist` | breaker_nine:4H breaker_nine:4HH |
| `hook` | breaker_nine:5MM gravel_saint:5MM kiln:5MM meridian:5MM paper_tiger:5MM staccato:5MM the_curfew:5MM understory:5MM |
| `hookHeavy` | breaker_nine:5LLL kiln:5LLL meridian:5LLL paper_tiger:5LLL the_curfew:5LLL understory:5LLL |
| `jab` | breaker_nine:c5L gravel_saint:c5L kiln:c5L meridian:c5L the_curfew:c5L understory:c5L |
| `jabLong` | gravel_saint:f5L meridian:f5L paper_tiger:f5L the_curfew:f5L understory:f5L |
| `knee` | breaker_nine:c5M breaker_nine:dM gravel_saint:dM kiln:c5M kiln:dM meridian:c5M meridian:dM paper_tiger:c5M paper_tiger:dM staccato:c5M staccato:dM the_curfew:c5M the_curfew:dM understory:c5M understory:dM |
| `launchKick` | staccato:3H |
| `leapAxe` | meridian:41236L meridian:41236M meridian:41236H meridian:41236LM |
| `levitateUppercut` | breaker_nine:3H |
| `liftField` | breaker_nine:[2]8L breaker_nine:[2]8M breaker_nine:[2]8H breaker_nine:[2]8LM |
| `liftingHook` | the_curfew:5MMH the_curfew:2MH the_curfew:3H |
| `lightLance` | kiln:f5M |
| `lightThread` | kiln:f5L |
| `lowJab` | breaker_nine:2L breaker_nine:2LL gravel_saint:2L gravel_saint:2LL kiln:2L kiln:2LL meridian:2L meridian:2LL paper_tiger:2L paper_tiger:2LL staccato:2L staccato:2LL staccato:2LLL the_curfew:2L the_curfew:2LL understory:2L understory:2LL understory:3L |
| `lowKick` | breaker_nine:2M breaker_nine:3L gravel_saint:2M gravel_saint:3L kiln:3L meridian:2M meridian:3L paper_tiger:2M paper_tiger:3L staccato:2M staccato:3L staccato:3LL the_curfew:2M the_curfew:3L understory:1M |
| `lowKickLong` | understory:2M |
| `lowSweepLong` | the_curfew:3M |
| `noonDrop` | kiln:6M |
| `noonHammer` | kiln:c5H |
| `overheadChop` | gravel_saint:6M meridian:6M the_curfew:6M understory:6M |
| `overheadSmash` | gravel_saint:5HH gravel_saint:6HH |
| `palmHigh` | gravel_saint:4L gravel_saint:4LL meridian:4L meridian:4LL understory:4L understory:4LL |
| `palmPush` | gravel_saint:6LL |
| `partyPopper` | paper_tiger:236L paper_tiger:236M paper_tiger:236H paper_tiger:236LM paper_tiger:236T |
| `pinpointJab` | kiln:6L |
| `pocketJab` | the_curfew:6L the_curfew:6LL |
| `polarityBurst` | breaker_nine:22L breaker_nine:22M breaker_nine:22H breaker_nine:22LM |
| `pollenPuff` | understory:236L understory:236M understory:236H understory:236LM |
| `pratfallSlide` | paper_tiger:214L paper_tiger:214M paper_tiger:214H paper_tiger:214LM |
| `prismBurst` | kiln:214L kiln:214M kiln:214H kiln:214LM |
| `pullBack` | breaker_nine:4MM gravel_saint:4MM meridian:4MM paper_tiger:4MM understory:4M |
| `railShot` | breaker_nine:[4]6L breaker_nine:[4]6M breaker_nine:[4]6H breaker_nine:[4]6LM |
| `repelBurst` | breaker_nine:623L breaker_nine:623M breaker_nine:623H breaker_nine:623MH |
| `risingArc` | the_curfew:4H |
| `risingCollar` | the_curfew:623L the_curfew:623M the_curfew:623H the_curfew:623MH |
| `risingElbow` | gravel_saint:4M |
| `risingHalo` | kiln:4H |
| `risingKnee` | breaker_nine:2MM breaker_nine:3LL gravel_saint:2MM gravel_saint:3LL kiln:2MM meridian:2MM meridian:3LL paper_tiger:2MM paper_tiger:3LL staccato:2MM the_curfew:2MM the_curfew:3LL understory:2MM understory:3LL |
| `risingPalm` | gravel_saint:4H meridian:4H understory:4H |
| `risingShoulder` | gravel_saint:623L gravel_saint:623M gravel_saint:623H gravel_saint:623MH |
| `risingUppercut` | meridian:623L meridian:623M meridian:623H meridian:623MH |
| `rodLow` | breaker_nine:3M |
| `rodPoke` | breaker_nine:f5L |
| `rodReach` | breaker_nine:f5M |
| `rodUp` | breaker_nine:4L |
| `rubberChicken` | paper_tiger:6M paper_tiger:6MM |
| `rugPull` | paper_tiger:1H |
| `runGrab` | gravel_saint:41236L gravel_saint:41236M gravel_saint:41236H gravel_saint:41236MH |
| `runStrike` | staccato:63214L |
| `rushPunch` | meridian:214L meridian:214M meridian:214H meridian:214MH |
| `scrapSwing` | breaker_nine:5HH |
| `shadowDrag` | kiln:1H |
| `shoulderCharge` | breaker_nine:dH breaker_nine:6H gravel_saint:6H gravel_saint:dH gravel_saint:236L gravel_saint:236M gravel_saint:236H gravel_saint:236MH kiln:dH kiln:6H.q meridian:6H meridian:dH paper_tiger:dH staccato:dH the_curfew:dH understory:dH understory:6H |
| `slide` | gravel_saint:3M meridian:3M |
| `slipJab` | paper_tiger:6L paper_tiger:6LL |
| `somersaultHeel` | staccato:j.2H |
| `spinningSticks` | staccato:22L staccato:22M staccato:22H staccato:22LM |
| `sporeBurst` | understory:63214L understory:63214M understory:63214H understory:63214LM |
| `springKnee` | staccato:6H |
| `stepJab` | breaker_nine:dL gravel_saint:6L gravel_saint:dL kiln:dL meridian:6L meridian:6LL meridian:dL paper_tiger:dL staccato:dL the_curfew:dL understory:dL understory:6L |
| `stickCross` | staccato:5LLLL |
| `stickFlick` | staccato:f5L |
| `stickFlurry` | staccato:6MM staccato:4M staccato:214L staccato:214M staccato:214H staccato:214LM |
| `stickHammer` | staccato:c5H |
| `stickLunge` | staccato:236L staccato:236M staccato:236H staccato:236LM |
| `stickSweep` | staccato:f5H |
| `stickTap` | staccato:c5L staccato:5LL staccato:5LLL |
| `stickTwin` | staccato:6L staccato:6LL |
| `stickTwirl` | staccato:j.6M |
| `stickUp` | staccato:4L staccato:4LL staccato:4H |
| `stomp` | breaker_nine:j.2H gravel_saint:22L gravel_saint:22M gravel_saint:22H gravel_saint:22LM kiln:j.2H the_curfew:j.2H understory:j.2H |
| `straightLong` | gravel_saint:f5M meridian:f5M paper_tiger:f5M staccato:f5M understory:f5M |
| `streamerWhip` | paper_tiger:41236L paper_tiger:41236M paper_tiger:41236H paper_tiger:41236LM |
| `sunbreakRam` | kiln:6H |
| `sunriseUppercut` | kiln:5MMH kiln:3H |
| `superCurtainCall` | staccato:236236H |
| `superEclipse` | kiln:236236H |
| `superForest` | understory:236236H |
| `superGrab` | gravel_saint:236236H |
| `superLongNight` | the_curfew:236236H |
| `superPartysOver` | paper_tiger:236236H |
| `superScrapstorm` | breaker_nine:236236H |
| `superWave` | meridian:236236H |
| `surpriseBox` | paper_tiger:623L paper_tiger:623M paper_tiger:623H paper_tiger:623MH |
| `sweep` | breaker_nine:2H gravel_saint:2H meridian:2H staccato:2H the_curfew:2H |
| `sweepLow` | understory:2H |
| `sweepSpin` | breaker_nine:1H gravel_saint:1H meridian:1H staccato:1H the_curfew:1H understory:1H |
| `swingWide` | gravel_saint:f5H meridian:f5H meridian:6HH understory:6HH |
| `thornRise` | understory:623L understory:623M understory:623H understory:623MH |
| `throwBack` | breaker_nine:4X gravel_saint:4X kiln:4X meridian:4X paper_tiger:4X staccato:4X the_curfew:4X understory:4X |
| `throwFlare` | the_curfew:236L the_curfew:236M the_curfew:236H the_curfew:236LM |
| `throwForward` | breaker_nine:X gravel_saint:X kiln:X meridian:X paper_tiger:X staccato:X the_curfew:X understory:X |
| `throwRock` | gravel_saint:214L gravel_saint:214M gravel_saint:214H gravel_saint:214LM |
| `traitAnchor` | breaker_nine:T |
| `traitBrace` | gravel_saint:T |
| `traitBurst` | gravel_saint:2T |
| `traitCordon` | the_curfew:T |
| `traitCount` | staccato:T |
| `traitCounter` | the_curfew:2T |
| `traitDecoy` | paper_tiger:T |
| `traitDouble` | staccato:2T |
| `traitField` | breaker_nine:2T |
| `traitGather` | kiln:2T |
| `traitPull` | meridian:T |
| `traitPush` | meridian:2T |
| `traitRootWalk` | understory:2T |
| `traitSow` | understory:T |
| `traitSwap` | paper_tiger:2T |
| `traitToRadiant` | kiln:T.r |
| `traitToVoid` | kiln:T |
| `twinHalos` | kiln:4M |
| `uppercut` | breaker_nine:5MMH breaker_nine:2MH gravel_saint:5MMH gravel_saint:2MH gravel_saint:3MH gravel_saint:4HH gravel_saint:3H kiln:2MH meridian:5MMH meridian:2MH meridian:3MH meridian:4HH meridian:3H paper_tiger:5MMH paper_tiger:2MH paper_tiger:3H staccato:5MMH staccato:2MH the_curfew:4HH understory:5MMH understory:2MH |
| `uppercutLow` | understory:3H |
| `vaultStrike` | staccato:6M |
| `vineLash` | understory:41236L understory:41236M understory:41236H understory:41236LM |
| `voidFlick` | kiln:f5L.q |
| `voidLift` | kiln:4H.q |
| `voidLow` | kiln:2M.q |
| `voidPool` | kiln:63214L kiln:63214M kiln:63214H kiln:63214LM |
| `voidStrike` | kiln:f5M.q |
| `voidSweep` | kiln:2H.q |
| `voidSwing` | kiln:f5H.q |
| `voidTether` | kiln:41236L kiln:41236M kiln:41236H kiln:41236LM |
| `vowGauntlet` | the_curfew:IX |
| `vowGround` | understory:IX |
| `vowHalo` | kiln:IX |
| `vowLodestone` | breaker_nine:IX |
| `vowPalm` | gravel_saint:IX meridian:IX |
| `vowPinky` | paper_tiger:IX |
| `vowStick` | staccato:IX |
| `wideSwing` | paper_tiger:f5H |
| `yoyoUp` | paper_tiger:4L paper_tiger:4LL |

<!-- framedata:end -->
