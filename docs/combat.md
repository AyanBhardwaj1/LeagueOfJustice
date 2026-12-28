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
| 623MH | 623MH | Upthrust, oath | oath | 6 | 12 | 36 | 53 | LA+55 | -23 | 800+1000 | mid | 1 bar; all invuln 1-12; launch |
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
| 2T | 2T | Shed slate | trait | 9 | 4 | 20 | 32 | LA+55 | -5 | 900 | mid | projectile invuln 1-9; launch |
| IX | IX | Shift-bell vow | vow | 17 | 3 | 24 | 43 | +4 | -12 | 200 | mid |  |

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
| 623MH | 623MH | Surfacing, oath | oath | 6 | 16 | 34 | 55 | LA+57 | -21 | 600+500+700 | mid | 1 bar; all invuln 1-12; launch |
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
| T | T | Undertow | trait | 5 | 60 | 10 | 74 | - | - | - | - | special-cancel |
| 2T | 2T | Ebb | trait | 9 | 6 | 16 | 30 | -3 | - | 0 | unblockable | special-cancel |
| IX | IX | Tidemark vow | vow | 15 | 3 | 22 | 39 | +6 | -10 | 200 | mid |  |

### Animation clips used (58)

| anim | used by |
|---|---|
| `airBackKick` | gravel_saint:j.4H meridian:j.4H |
| `airElbow` | gravel_saint:j.M meridian:j.M |
| `airHammer` | gravel_saint:j.H gravel_saint:j.HH meridian:j.H meridian:j.HH |
| `airKnee` | gravel_saint:j.L gravel_saint:j.LL meridian:j.L meridian:j.LL |
| `airKneeDown` | meridian:j.2M |
| `airPunch` | gravel_saint:j.MM meridian:j.MM |
| `airSpin` | gravel_saint:j.6M meridian:j.6M |
| `airStomp` | gravel_saint:j.2M |
| `axeKick` | meridian:j.2H |
| `backhand` | meridian:5HH |
| `bodySplash` | gravel_saint:j.2H |
| `castForward` | meridian:236L meridian:236M meridian:236H meridian:236LM |
| `castUp` | meridian:22L meridian:22M meridian:22H meridian:22LM |
| `cross` | gravel_saint:5LL meridian:5LL |
| `diveKick` | meridian:j.214L meridian:j.214M meridian:j.214H meridian:j.214LM |
| `doubleHook` | meridian:4M |
| `elbow` | gravel_saint:c5M |
| `grabSlam` | gravel_saint:63214L gravel_saint:63214M gravel_saint:63214H gravel_saint:63214MH |
| `hammerFist` | gravel_saint:5LLL gravel_saint:c5H gravel_saint:6MM meridian:c5H meridian:6MM |
| `hook` | gravel_saint:5MM meridian:5MM |
| `hookHeavy` | meridian:5LLL |
| `jab` | gravel_saint:c5L meridian:c5L |
| `jabLong` | gravel_saint:f5L meridian:f5L |
| `knee` | gravel_saint:dM meridian:c5M meridian:dM |
| `leapAxe` | meridian:41236L meridian:41236M meridian:41236H meridian:41236LM |
| `lowJab` | gravel_saint:2L gravel_saint:2LL meridian:2L meridian:2LL |
| `lowKick` | gravel_saint:2M gravel_saint:3L meridian:2M meridian:3L |
| `overheadChop` | gravel_saint:6M meridian:6M |
| `overheadSmash` | gravel_saint:5HH gravel_saint:6HH |
| `palmHigh` | gravel_saint:4L gravel_saint:4LL meridian:4L meridian:4LL |
| `palmPush` | gravel_saint:6LL |
| `pullBack` | gravel_saint:4MM meridian:4MM |
| `risingElbow` | gravel_saint:4M |
| `risingKnee` | gravel_saint:2MM gravel_saint:3LL meridian:2MM meridian:3LL |
| `risingPalm` | gravel_saint:4H meridian:4H |
| `risingShoulder` | gravel_saint:623L gravel_saint:623M gravel_saint:623H gravel_saint:623MH |
| `risingUppercut` | meridian:623L meridian:623M meridian:623H meridian:623MH |
| `runGrab` | gravel_saint:41236L gravel_saint:41236M gravel_saint:41236H gravel_saint:41236MH |
| `rushPunch` | meridian:214L meridian:214M meridian:214H meridian:214MH |
| `shoulderCharge` | gravel_saint:6H gravel_saint:dH gravel_saint:236L gravel_saint:236M gravel_saint:236H gravel_saint:236MH meridian:6H meridian:dH |
| `slide` | gravel_saint:3M meridian:3M |
| `stepJab` | gravel_saint:6L gravel_saint:dL meridian:6L meridian:6LL meridian:dL |
| `stomp` | gravel_saint:22L gravel_saint:22M gravel_saint:22H gravel_saint:22LM |
| `straightLong` | gravel_saint:f5M meridian:f5M |
| `superGrab` | gravel_saint:236236H |
| `superWave` | meridian:236236H |
| `sweep` | gravel_saint:2H meridian:2H |
| `sweepSpin` | gravel_saint:1H meridian:1H |
| `swingWide` | gravel_saint:f5H meridian:f5H meridian:6HH |
| `throwBack` | gravel_saint:4X meridian:4X |
| `throwForward` | gravel_saint:X meridian:X |
| `throwRock` | gravel_saint:214L gravel_saint:214M gravel_saint:214H gravel_saint:214LM |
| `traitBrace` | gravel_saint:T |
| `traitBurst` | gravel_saint:2T |
| `traitPull` | meridian:T |
| `traitPush` | meridian:2T |
| `uppercut` | gravel_saint:5MMH gravel_saint:2MH gravel_saint:3MH gravel_saint:4HH gravel_saint:3H meridian:5MMH meridian:2MH meridian:3MH meridian:4HH meridian:3H |
| `vowPalm` | gravel_saint:IX meridian:IX |

<!-- framedata:end -->
