// League of Justice: state layout. Owner: sim.
// Every byte of the match state lives in one Int32Array (m.S). This file names the offsets.
// Distances: units (1 m = 10000, 1 cm = 100). Time: frames (60/s). Meter: points (1 bar = 1000).

let o = 0;
const g = () => o++;

// ---------- globals ----------
export const G_FRAME = g();        // frames since createMatch
export const G_PHASE = g();        // PH_*
export const G_PHASE_T = g();      // frames spent in this phase
export const G_ROUND = g();        // 1..
export const G_TIMER = g();        // round frames left
export const G_WINS0 = g();
export const G_WINS1 = g();
export const G_RNG = g();          // xorshift32 state (never 0)
export const G_FREEZE = g();       // global freeze frames left (super flash, breakaway flash)
export const G_FREEZE_KIND = g();  // 0 none, 1 super flash, 2 breakaway, 3 transition
export const G_SUPER_BY = g();     // -1 or player using a super (until the super ends)
export const G_HIST = g();         // input history write index 0..31 (shared by both players)
export const G_MODE = g();         // 0 versus, 1 training
export const G_OPT_INF_HEALTH = g();
export const G_OPT_INF_METER = g();
export const G_OPT_DUMMY_GUARD = g(); // 0 none, 1 all, 2 after-first, 3 random
export const G_OPT_COUNTER_ALL = g();
export const G_OPT_SHOW_BOXES = g();
export const G_OPT_DUMMY = g();    // dummy player index (training)
export const G_VOW_STAGE = g();    // 0 none, 1 start, 2 stake, 3 reveal, 4 choose, 5 resolve
export const G_VOW_T = g();
export const G_VOW_BY = g();       // initiator
export const G_VOW_STAKE0 = g();
export const G_VOW_STAKE1 = g();
export const G_VOW_LOCK0 = g();    // 1 if a stake was pressed
export const G_VOW_LOCK1 = g();
export const G_VOW_WINNER = g();   // -1 none
export const G_VOW_CHOICE = g();   // 0 none, 1 mend, 2 strike
export const G_VOW_AMOUNT = g();
export const G_VOW_USED = g();     // 1 once a vow happened this match
export const G_AREA = g();         // stage area index
export const G_HALFW = g();        // half width of the current area (units)
export const G_CRACKS = g();       // cracks on the current area's break
export const G_BROKEN = g();       // bit per area whose break has given way
export const G_TRANS_T = g();      // stage transition frames left
export const G_TRANS_BY = g();     // attacker of the transition
export const G_TRANS_TO = g();     // area index we go to
export const G_TRANS_KIND = g();   // 1 wall, 2 floor
export const G_TRANS_SIDE = g();   // wall side -1/1, floor: attacker side sign
export const G_ROUND_WINNER = g(); // -1 none/draw
export const G_MATCH_WINNER = g(); // -2 undecided, -1 draw, 0/1
export const G_FIRST_ATTACK = g(); // 1 once the first hit of the round landed
export const G_DEALT0 = g();       // total damage dealt this match (tiebreak)
export const G_DEALT1 = g();
export const G_SLOW_ACC = g();     // KO slow motion accumulator
export const G_KO_BY = g();        // -1, or the player who scored the KO, 2 = double
export const G_ROUND_FLAGS = g();  // 1 perfect, 2 timeout, 4 double KO
export const G_FIGHT_T = g();      // frames of fighting this round (vow availability)
export const G_NEXT_AREA = g();    // area the next round starts in
export const G_PENDING_BREAK = g();// 1 + defender: a break waits for hitstop to end
export const G_TAG = g();          // 1 in tag mode (2v2)
export const G_TAGKO_T0 = g();     // side 0: frames until the partner comes in after the point's KO
export const G_TAGKO_T1 = g();
// match rule switches (the Regent's decrees), read each frame; set at round start or by traitApi.decree
export const G_DECREE = g();       // active decree: index + 1 into the decree owner's F.decrees, 0 none
export const G_DECREE_BY = g();    // the fighter (block) whose decree it is, -1 none
export const G_DECREE_LAST = g();  // last round's decree (index + 1), never picked twice in a row at random
export const G_RULE_FLAGS = g();   // 1 blocking off, 2 Perfect Guard off, 4 the owner can't be thrown
export const G_RULE_KINDS = g();   // bit (1 << kind): moves of these kinds can't start
export const G_RULE_TIMER = g();   // round timer speed percent (0 = 100)
export const G_TIMER_ACC = g();
export const G_RULE_GRAV = g();    // jump gravity percent (0 = 100)
export const G_RULE_JUMPVY = g();  // jump take-off speed percent (from the gravity and the jump height percent)
export const G_RULE_REFLECT = g(); // percent of the damage the owner takes that goes back to the attacker (can't KO)
export const G_RULE_LIFT = g();    // the owner's hurt and push boxes lifted by this (units)
export const G_RULE_REPEAT = g();  // a move used this many times in a row deals G_RULE_REPEAT_PCT %
export const G_RULE_REPEAT_PCT = g();
export const G_RULE_SUPERLOCK = g(); // the owner's opponent can't super until the owner's health is below this %
export const G_SIZE = o;

// ---------- players ----------
o = 0;
export const P_X = g();
export const P_Y = g();
export const P_VX = g();
export const P_VY = g();
export const P_FACING = g();
export const P_STATE = g();        // ST_*
export const P_STATE_T = g();      // frames in state
export const P_HEALTH = g();
export const P_HEALTH_MAX = g();
export const P_RED = g();          // red (recoverable) health above health
export const P_RED_T = g();        // frames since last hit/block (red regen delay)
export const P_METER = g();
export const P_MOVE = g();         // move index or -1
export const P_MOVE_T = g();       // move frame (1 = first frame)
export const P_MOVE_LEN = g();     // total frames of the current move
export const P_CONTACT = g();      // 0 none, 1 hit, 2 block, 3 perfect guarded, 4 armoured
export const P_HITMASK = g();      // bit per hit index already connected
export const P_CANCEL_OK = g();    // 1 while the cancel window is open
export const P_CHAIN0 = g();       // chain-once bitmask (move index 0..31)
export const P_CHAIN1 = g();       // (32..63)
export const P_HITSTUN = g();
export const P_BLOCKSTUN = g();
export const P_HITSTOP = g();
export const P_AIR = g();          // 1 airborne
export const P_GRAV = g();         // gravity units/frame^2 now
export const P_COMBO = g();        // hits in the combo I am landing (attacker side)
export const P_COMBO_DMG = g();
export const P_STARTER = g();      // starter percent of the combo I am landing
export const P_COMBO_T = g();      // frames since my combo started
export const P_JUGGLE = g();       // juggle points used on me (defender side)
export const P_JUGGLE_HITS = g();  // airborne hits taken (gravity scaling)
export const P_COMBO_FLAGS = g();  // CB_* on me (defender side)
export const P_COUNTER_T = g();    // frames left to show "counter" (attacker side)
export const P_PUNISH_T = g();
export const P_KNOCK = g();        // knock pending on landing (KN_*)
export const P_KD_T = g();         // knockdown / wake frames left
export const P_WAKE_OPT = g();     // WAKE_*
export const P_PUSH_TOTAL = g();   // pushback slide total (units, signed)
export const P_PUSH_K = g();       // pushback frame index (0..N)
export const P_PUSH_N = g();
export const P_INVULN = g();       // IV_* this frame
export const P_THROW_IMMUNE = g(); // frames left
export const P_ARMOR = g();        // hits of armour left in the current armour window
export const P_ARMOR_SEG = g();    // which armour segment of the move is loaded (+1)
export const P_GUARDING = g();     // 0 no, 1 stand, 2 crouch (this frame)
export const P_PG_T = g();         // frames since a fresh G press (big = none)
export const P_PG_LOCK = g();      // frames left before another PG attempt
export const P_PG_WHIFF = g();     // frames left stuck after a whiffed PG
export const P_PG_CROUCH = g();    // stance of the PG attempt
export const P_PG_PENDING = g();   // 1 while a PG attempt has not met a hit
export const P_BUF_BTN = g();
export const P_BUF_AGE = g();
export const P_BUF_MOT = g();
export const P_BUF_DIR = g();
export const P_PREV = g();         // input bits last frame
export const P_BITS = g();         // input bits this frame
export const P_PRESS = g();        // pressed this frame
export const P_CHARGE_B = g();     // frames back held
export const P_CHARGE_D = g();     // frames down held
export const P_CHARGE_BK = g();    // frames since a full back charge was released (grace)
export const P_CHARGE_DK = g();
export const P_LAST_STARTUP = g();
export const P_LAST_ADV = g();
export const P_ADV_STATE = g();    // 0 idle, 1 waiting for both to be free
export const P_ADV_FREE = g();     // frame I became free (attacker side)
export const P_THROW_T = g();      // thrown: frames into the throw
export const P_THROW_BY = g();
export const P_THROW_MOVE = g();
export const P_THROW_NOESC = g();
export const P_BREAKS = g();       // breakaways used this round
export const P_BREAK_CD = g();
export const P_LAND_T = g();
export const P_LOCK_T = g();       // cannot act (after being perfect guarded)
export const P_SUPER_ONLY = g();   // 1: only super cancels allowed (after PG)
export const P_STUN_KIND = g();    // 0 high, 1 low, 2 crouch (reel)
export const P_SPAWNED = g();      // projectile already spawned by this move
export const P_IDLE_T = g();       // frames since last hit taken (training refill)
export const P_ROLL_DIR = g();
export const P_SPLAT_T = g();      // frames left in which a wall contact splats me
export const P_WALK_T = g();       // walk forward meter tick
export const P_DMG_ROUND = g();    // damage taken this round
export const P_FROM_CANCEL = g();  // 1 if current move started as a cancel
export const P_WHIFFED = g();      // whiff event sent for this move
export const P_KO = g();           // 1 knocked out
export const P_LAST_STR = g();     // strength of the last hit taken
export const P_JUMP_DIR = g();
export const P_WAS_FREE = g();     // free last frame (advantage meter)
export const P_OBJ = g();          // stage object index + 1 used by the current action move
export const P_PUNISHABLE = g();   // frames left in which any hit on me is a punish
export const P_HELPLESS = g();     // 1: falling after a move ended in the air (no air actions)
export const P_PUSH_XFER = g();    // 1: pushback blocked by a wall goes to the attacker
export const P_AIRLOCK = g();      // frames before air attacks are allowed (springboards)
export const P_GUARD_HOLD = g();   // frames G or back has been held (training display)
export const P_LAND_KIND = g();    // 0 empty jump landing, 1 attack landing
export const P_KD_HARD = g();      // 1 hard knockdown in progress
export const P_SUPER_MOVE = g();   // 1 if the current move is a super (SUPER_END)
export const P_DASH_T = g();       // frames left of a dash
export const P_LAST_MOVE = g();    // move index of the last move started (for lastStartup), -1 none
export const P_MOVE_F0 = g();     // G_FRAME when the current move started (motions only count inputs after it in cancels)
export const P_PCXL = g();       // frames left of the cancel window opened by this move's projectile connecting
// tag (2v2): blocks 0/1 are the point fighters of side 0/1, blocks 2/3 their partners
export const P_MEMBER = g();     // which team member this block holds (0 first pick, 1 second)
export const P_PRESENT = g();    // partner blocks: 1 while on screen (leaving or assisting)
export const P_PT = g();         // partner action: 0 none, 1 leaving after a tag, 2 assist
export const P_PT_T = g();       // frames into the partner action
export const P_PT_HIT = g();     // 1 if hit during the partner action (assist cooldown doubles)
export const P_OUT = g();        // 1 knocked out and out of this round
export const P_ASSIST_CD = g();  // assist cooldown frames left
export const P_TAG_INV = g();    // entry invulnerability frames left
export const P_TAG_CD = g();     // point slot: frames before this side may tag again
export const P_TAG_BUF = g();    // point slot: buffered TAG / ASSIST press bits
export const P_TAG_BUF_T = g();  // point slot: frames left on that buffer
export const P_CTR_T = g();      // counter: frames until the answer (after a catch)
export const P_FEINTED = g();    // 1 while a feinted move plays its short recovery
export const P_OFF_T = g();      // partner: frames since it left the screen (red recovers after a delay)
export const P_FLY = g();        // 1 in flight (traitApi.fly): no gravity, 8-way control between hover and ceiling
export const P_REPEAT_MOVE = g(); // last move started (decree 'remember'), and how many times in a row
export const P_REPEAT_N = g();
export const P_NO_GUARD = g();   // nonzero: this fighter can't block, guard or Perfect Guard (a trait writes it; Ossuary)
export const P_SIZE_PCT = g();   // body size percent (100; a trait may write it): hurt and push boxes scale around the feet
export const P_TRAIT = o; o += 16; // fighter-defined trait vars
export const P_SIZE = o;

// ---------- entities (projectiles, thrown objects) ----------
o = 0;
export const E_ACTIVE = g();
export const E_KIND = g();     // 1 projectile, 2 stage object, 3 ghost (a move's strike hits played from a fixed spot; traits),
                               // 4 companion (Burr: follows its owner, own hurtbox and E_HP; E_MOVE = ridden projectile + 1)
export const E_OWNER = g();
export const E_MOVE = g();     // move index of the owner (projectile data)
export const E_X = g();
export const E_Y = g();
export const E_VX = g();
export const E_VY = g();
export const E_FACING = g();
export const E_FRAME = g();
export const E_LIFE = g();
export const E_HP = g();
export const E_HITSTOP = g();
export const E_GRAV = g();
export const E_FLAGS = g();    // 1 boosted (trait), 4 a ghost's projectile (damage E_PCT %, not counted against the limit), 8 ghost spawned its projectile, 16 reflected, 32 companion down
export const E_OBJ = g();      // stage object index (+1) for kind 2
export const E_HITS = g();     // hits landed so far (multi-hit projectiles)
export const E_COOL = g();     // frames before it may hit again
export const E_HITMAX = g();
export const E_EVERY = g();
export const E_PCT = g();      // ghost: damage percent
export const E_MASK = g();     // ghost: hit indices already landed
export const E_DATA = g();     // the block whose move table holds E_MOVE (= E_OWNER unless reflected)
export const E_SIZE = o;
export const N_ENTS = 16;

// ---------- stage objects (current area) ----------
o = 0;
export const O_STATE = g();    // 0 ready, 1 busy, 2 cooldown, 3 gone
export const O_T = g();        // timer
export const O_USER = g();     // -1 or player
export const O_USES = g();     // uses this round
export const O_SIZE = o;
export const N_OBJS = 6;

export const HIST_LEN = 32;

// ---------- blocks ----------
export const OFF_G = 0;
export const OFF_P0 = G_SIZE;
export const OFF_P1 = OFF_P0 + P_SIZE;
export const OFF_P2 = OFF_P1 + P_SIZE;   // tag partners (unused in versus)
export const OFF_P3 = OFF_P2 + P_SIZE;
export const OFF_E = OFF_P3 + P_SIZE;
export const OFF_O = OFF_E + E_SIZE * N_ENTS;
export const OFF_HIST = OFF_O + O_SIZE * N_OBJS; // 2 * 32 raw input bits
export const STATE_SIZE = OFF_HIST + 2 * HIST_LEN;

// ---------- enums ----------
export const PH_INTRO = 0, PH_FIGHT = 1, PH_SUPER = 2, PH_VOW = 3, PH_KO = 4, PH_ROUND_END = 5, PH_MATCH_END = 6, PH_TRANSITION = 7;
export const PHASE_NAMES = ['intro', 'fight', 'super', 'vow', 'ko', 'roundEnd', 'matchEnd', 'transition'];

// view.p[i].state names (interned constants). For attacks read view.move / moveFrame / movePhase.
export const ST_INTRO = 0, ST_IDLE = 1, ST_WALK_F = 2, ST_WALK_B = 3, ST_CROUCH = 4, ST_GUARD = 5,
  ST_GUARD_CROUCH = 6, ST_PREJUMP = 7, ST_JUMP = 8, ST_LAND = 9, ST_DASH_F = 10, ST_DASH_B = 11,
  ST_ATTACK = 12, ST_BLOCK = 13, ST_BLOCK_CROUCH = 14, ST_HIT_HIGH = 15, ST_HIT_LOW = 16, ST_HIT_CROUCH = 17,
  ST_HIT_AIR = 18, ST_CRUMPLE = 19, ST_WALL_SPLAT = 20, ST_KNOCKDOWN = 21, ST_WAKEUP = 22, ST_BACK_ROLL = 23,
  ST_THROWN = 24, ST_THROWING = 25, ST_THROW_TECH = 26, ST_BREAKAWAY = 27, ST_PG_WHIFF = 28, ST_KO = 29,
  ST_WIN = 30, ST_LOSE = 31, ST_VOW = 32, ST_TAG_LEAVE = 33, ST_OFF = 34;
export const STATE_NAMES = ['intro', 'idle', 'walkF', 'walkB', 'crouch', 'guard', 'guardCrouch', 'prejump', 'jump',
  'land', 'dashF', 'dashB', 'attack', 'block', 'blockCrouch', 'hitHigh', 'hitLow', 'hitCrouch', 'hitAir', 'crumple',
  'wallSplat', 'knockdown', 'wakeup', 'backRoll', 'thrown', 'throwing', 'throwTech', 'breakaway', 'pgWhiff', 'ko',
  'win', 'lose', 'vow', 'tagLeave', 'off'];

// knock types
export const KN_NONE = 0, KN_DOWN = 1, KN_HARD = 2, KN_LAUNCH = 3, KN_WALLSPLAT = 4, KN_BOUNCE = 5, KN_SPIN = 6;
export const KNOCK_NAMES = ['none', 'down', 'hard', 'launch', 'wallsplat', 'bounce', 'spin'];

// guard levels
export const GU_HIGH = 0, GU_MID = 1, GU_LOW = 2, GU_OVERHEAD = 3, GU_UNBLOCKABLE = 4, GU_THROW = 5;
export const GUARD_NAMES = ['high', 'mid', 'low', 'overhead', 'unblockable', 'throw'];

// invulnerability bits
export const IV_STRIKE = 1, IV_THROW = 2, IV_PROJECTILE = 4, IV_ALL = 7;

// cancel flags (compiled move cancel list)
export const CF_CHAIN = 1, CF_SPECIAL = 2, CF_SUPER = 4, CF_JUMP = 8, CF_TRAIT = 16, CF_DASH = 32, CF_THROW = 64, CF_INTERACT = 128;

// combo flags (defender side)
export const CB_BOUNCED = 1, CB_SPLATTED = 2, CB_SPUN = 4, CB_THROWN = 8, CB_AIRHIT = 16;

// object states
export const OS_READY = 0, OS_BUSY = 1, OS_COOLDOWN = 2, OS_GONE = 3;
export const OBJ_STATE_NAMES = ['ready', 'busy', 'cooldown', 'gone'];

export const NONE = 32767; // "unknown" for lastStartup / lastAdvantage

export function pOff(p) { return OFF_P0 + p * P_SIZE; }
export function eOff(i) { return OFF_E + i * E_SIZE; }
export function oOff(i) { return OFF_O + i * O_SIZE; }
