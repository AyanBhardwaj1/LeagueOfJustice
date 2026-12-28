// League of Justice: sim event names (contract section 6). Owner: sim.
// The sim writes m.events each step: m.events.count records in m.events.data (Int32Array(8 * 64)).
// Record layout: [type, frame, player, a, b, c, d, e]  (EV_* offsets below).
// Positions d/e are centimetres (world, integer). player = -1 when the event is global.
//
// Field meanings per type:
//   HIT, BLOCK         player = attacker. a damage, b strength 0-4, c flags (FLAG_*), d x cm, e y cm
//                      (BLOCK: a = chip damage). The defender is 1 - player.
//   PERFECT_GUARD      player = defender. a strength of the guarded hit, b 1 if projectile, d x, e y
//   WHIFF              player = attacker. a move index, b strength (sent when a move's last active frame passes with no contact)
//   MOVE_START         player. a move index, b strength 0-4 (strongest hit of the move), c kind (KIND_*), d 1 if it was a cancel, e 1 if it costs meter
//   THROW              player = thrower. a move index, b escape window frames (0 = cannot be escaped)
//   THROW_ESCAPE       player = the one who escaped (defender). a thrower
//   BREAKAWAY          player = who broke out. a meter spent
//   KO                 player = the fighter knocked out. a winner (-1 double KO), b 1 if perfect, c 1 if double KO, d 1 if chip KO
//   ROUND_START        player -1. a round number (1..)
//   ROUND_END          player -1. a winner (-1 draw), b 1 if perfect, c 1 if timeout, d 1 if double KO
//   MATCH_END          player -1. a winner (-1 draw), b wins of p0, c wins of p1
//   TIMEOUT            player -1. a winner (-1 draw)
//   WALL_SPLAT         player = defender. a side (-1 left, 1 right), b strength of the hit
//   WALL_BREAK         player = attacker. a area index from, b area index to, c side (-1/1), d x, e y (cm)
//   FLOOR_BREAK        player = attacker. a area index from, b area index to, d x, e y (cm)
//   GROUND_BOUNCE      player = defender. a fall speed cm/frame, b strength
//   KNOCKDOWN          player = defender. a 0 soft 1 hard, b fall speed cm/frame
//   WAKEUP             player. a option (WAKE_*)
//   SUPER_FLASH        player = super user. a move index, b freeze frames
//   SUPER_END          player = super user. a move index
//   VOW_START          player = initiator. a stake frames
//   VOW_RESULT         player = winner (-1 none). a winner, b stake p0 (bars), c stake p1 (bars), d reward kind (0 none 1 mend 2 strike), e amount
//   JUMP               player. a -1 back, 0 neutral, 1 forward
//   LAND               player. a fall speed cm/frame, b 1 if landing out of an air attack
//   DASH               player. a 1 forward, -1 back
//   TRAIT              player. a fighter-defined code (see src/sim/traits/<id>.js), b c values
//   INTERACT           player. a object index, b object kind (OBJ_* in layout.js)
//   PROJECTILE_SPAWN   player = owner. a entity slot, b move index, d x, e y
//   PROJECTILE_HIT     player = owner. a entity slot, b 1 hit, 2 blocked, 3 clash, 4 destroyed by a strike, 5 perfect guarded,
//                      6 a fake vanished on contact, 7 caught by a counter, c the fighter touched (or -1), d x, e y
//   STAGE_TRANSITION   player = the breaker (attacker). a new area index, b from area, c 1 wall 2 floor (sent when the fighters are placed)
//   ANNOUNCE           player = who it is about (-1 global). a code (ANN_*), b value (round number, winner…)

export const HIT = 1;
export const BLOCK = 2;
export const PERFECT_GUARD = 3;
export const WHIFF = 4;
export const MOVE_START = 5;
export const THROW = 6;
export const THROW_ESCAPE = 7;
export const BREAKAWAY = 8;
export const KO = 9;
export const ROUND_START = 10;
export const ROUND_END = 11;
export const MATCH_END = 12;
export const TIMEOUT = 13;
export const WALL_SPLAT = 14;
export const WALL_BREAK = 15;
export const FLOOR_BREAK = 16;
export const GROUND_BOUNCE = 17;
export const KNOCKDOWN = 18;
export const WAKEUP = 19;
export const SUPER_FLASH = 20;
export const SUPER_END = 21;
export const VOW_START = 22;
export const VOW_RESULT = 23;
export const JUMP = 24;
export const LAND = 25;
export const DASH = 26;
export const TRAIT = 27;
export const INTERACT = 28;
export const PROJECTILE_SPAWN = 29;
export const PROJECTILE_HIT = 30;
export const STAGE_TRANSITION = 31;
export const ANNOUNCE = 32;
// tag (2v2). player = side 0/1.
//   TAG_OUT     a member leaving, b 1 if paid tag cancel, c 1 if forced by the point's KO
//   TAG_IN      a member entering, b its entry move index (its super for a duo), c 1 paid tag cancel, 2 duo super,
//               d 1 if forced by the point's KO
//   ASSIST_IN   a member, b its assist move index
//   ASSIST_OUT  a member, b 1 if it was hit
//   PARTNER_KO  a member knocked out, b 1 if it was on point (the partner comes in), 0 if hit while assisting/leaving
export const TAG_OUT = 33;
export const TAG_IN = 34;
export const ASSIST_IN = 35;
export const ASSIST_OUT = 36;
export const PARTNER_KO = 37;
//   FEINT       player cancelled a move with T during its feint frames. a move index, b move frame
//   COUNTER     player's counter stance caught a hit. a the attacker, b counter move index, c 1 if a projectile was caught
//   COMPANION_HIT  player = the companion's side (Burr). a entity slot, b damage, c hp left (0: down), d attacker side
export const FEINT = 38;
export const COUNTER = 39;
export const COMPANION_HIT = 40;
//   RULE        a match rule (decree) acted. player = the decree owner's side. a 1 'owed' reflect: b damage, c the side hit
export const RULE = 41;

export const EVENT_NAMES = [
  '', 'HIT', 'BLOCK', 'PERFECT_GUARD', 'WHIFF', 'MOVE_START', 'THROW', 'THROW_ESCAPE', 'BREAKAWAY', 'KO',
  'ROUND_START', 'ROUND_END', 'MATCH_END', 'TIMEOUT', 'WALL_SPLAT', 'WALL_BREAK', 'FLOOR_BREAK',
  'GROUND_BOUNCE', 'KNOCKDOWN', 'WAKEUP', 'SUPER_FLASH', 'SUPER_END', 'VOW_START', 'VOW_RESULT',
  'JUMP', 'LAND', 'DASH', 'TRAIT', 'INTERACT', 'PROJECTILE_SPAWN', 'PROJECTILE_HIT', 'STAGE_TRANSITION', 'ANNOUNCE',
  'TAG_OUT', 'TAG_IN', 'ASSIST_IN', 'ASSIST_OUT', 'PARTNER_KO', 'FEINT', 'COUNTER', 'COMPANION_HIT', 'RULE',
];
export const NAMES = EVENT_NAMES;

// Record offsets
export const EV_TYPE = 0, EV_FRAME = 1, EV_PLAYER = 2, EV_A = 3, EV_B = 4, EV_C = 5, EV_D = 6, EV_E = 7;
export const EVENT_STRIDE = 8;
export const EVENT_MAX = 64;

// HIT / BLOCK flags (field c)
export const FLAG_COUNTER = 1;
export const FLAG_PUNISH = 2;
export const FLAG_LAUNCH = 4;
export const FLAG_WALLSPLAT = 8;
export const FLAG_KNOCKDOWN = 16;
export const FLAG_PROJECTILE = 32;
export const FLAG_SUPER = 64;
export const FLAG_CHIP_KO = 128;
export const FLAG_THROW = 256;   // extra: the hit is a throw's damage
export const FLAG_ARMOR = 512;   // extra: the hit was absorbed by armour (HIT event, no hitstun)
export const FLAG_KO = 1024;     // extra: this hit knocked out

// Move kinds (MOVE_START c)
export const KIND_NORMAL = 0, KIND_COMMAND = 1, KIND_SPECIAL = 2, KIND_OATH = 3, KIND_SUPER = 4,
  KIND_THROW = 5, KIND_TRAIT = 6, KIND_VOW = 7, KIND_AIR = 8, KIND_INTERACT = 9;
export const KIND_NAMES = ['normal', 'command', 'special', 'oath', 'super', 'throw', 'trait', 'vow', 'air', 'interact'];

// Wake-up options (WAKEUP a)
export const WAKE_NORMAL = 0, WAKE_QUICK = 1, WAKE_DELAY = 2, WAKE_BACK = 3;

// ANNOUNCE codes (a)
export const ANN_ROUND = 1;        // b = round number
export const ANN_FINAL_ROUND = 2;  // b = round number
export const ANN_FIGHT = 3;
export const ANN_KO = 4;
export const ANN_DOUBLE_KO = 5;
export const ANN_TIME = 6;
export const ANN_PERFECT = 7;
export const ANN_DRAW = 8;
export const ANN_WINS = 9;         // b = winner
export const ANN_COUNTER = 10;     // player = attacker
export const ANN_PUNISH = 11;      // player = attacker
export const ANN_FIRST_ATTACK = 12;// player = attacker
export const ANN_REVERSAL = 13;    // player = attacker
export const ANN_BREAK = 14;       // wall or floor broke
export const ANN_VOW = 15;
export const ANNOUNCE_NAMES = ['', 'round', 'finalRound', 'fight', 'ko', 'doubleKo', 'time', 'perfect', 'draw', 'wins',
  'counter', 'punish', 'firstAttack', 'reversal', 'break', 'vow'];
