// League of Justice: CPU skill by level (owner: ai). Index 0 = level 1 ... 5 = level 6.
// Reaction times are in frames (60 per second): level 1 about half a second, level 6 about 0.22 s,
// which is a fast human. Every chance is per situation (per attack seen, per jump seen), never per frame.

export const LEVELS = [
  // level 1: new player
  {
    delay: 30, jitterLo: -3, jitterHi: 8,
    blockReact: 0.55, missBlock: 0.32, mashOnThreat: 0.18, crouchBias: 0.5,
    punish: 0.12, whiffPunish: 0.04, antiAir: 0.18, aaErr: 7,
    comboDrop: 0.4, maxRoute: 2, maxLinks: 0, confirm: 0, commitUnsafe: 0.95, cancelJitter: 5,
    tech: 0.05, randomJump: 0.22, randomSpecial: 0.12, meterUse: 0.15, breakaway: 0.0, super: 0.3,
    adapt: 0, pg: 0, pgErr: 4, wakeReversal: 0.25, wakeMash: 0.35, wakeTech: 0.05, wakeBackdash: 0.05,
    spacing: 60, pokeReact: 0.12, replan: 26, throwChance: 0.08, okiSkill: 0.15, pressure: 0.3,
    zoning: 0.25, dashIn: 0.06, walkJitter: 0.45, guardHold: 0.3, techDelay: 12, tagLow: 15, tagRed: 60, tagSkill: 0.15, tagCombo: 0.0, assistUse: 0.15, assistCombo: 0.05,
    vowSkill: 0, vowUse: 0.3, superRev: 0, superConfirm: 0, armorUse: 0,
  },
  // level 2
  {
    delay: 26, jitterLo: -3, jitterHi: 7,
    blockReact: 0.64, missBlock: 0.22, mashOnThreat: 0.12, crouchBias: 0.55,
    punish: 0.3, whiffPunish: 0.12, antiAir: 0.32, aaErr: 6,
    comboDrop: 0.28, maxRoute: 2, maxLinks: 0, confirm: 0, commitUnsafe: 0.85, cancelJitter: 4,
    tech: 0.12, randomJump: 0.15, randomSpecial: 0.08, meterUse: 0.35, breakaway: 0.2, super: 0.5,
    adapt: 0, pg: 0, pgErr: 4, wakeReversal: 0.2, wakeMash: 0.2, wakeTech: 0.1, wakeBackdash: 0.08,
    spacing: 45, pokeReact: 0.25, replan: 22, throwChance: 0.12, okiSkill: 0.3, pressure: 0.45,
    zoning: 0.35, dashIn: 0.08, walkJitter: 0.35, guardHold: 0.4, techDelay: 6, tagLow: 20, tagRed: 50, tagSkill: 0.3, tagCombo: 0.05, assistUse: 0.25, assistCombo: 0.15,
    vowSkill: 0.2, vowUse: 0.4, superRev: 0.1, superConfirm: 0.15, armorUse: 0.05,
  },
  // level 3
  {
    delay: 22, jitterLo: -2, jitterHi: 6,
    blockReact: 0.74, missBlock: 0.13, mashOnThreat: 0.07, crouchBias: 0.6,
    punish: 0.5, whiffPunish: 0.25, antiAir: 0.5, aaErr: 4,
    comboDrop: 0.16, maxRoute: 3, maxLinks: 1, confirm: 0.3, commitUnsafe: 0.6, cancelJitter: 3,
    tech: 0.25, randomJump: 0.1, randomSpecial: 0.05, meterUse: 0.6, breakaway: 0.45, super: 0.75,
    adapt: 0, pg: 0, pgErr: 3, wakeReversal: 0.15, wakeMash: 0.08, wakeTech: 0.18, wakeBackdash: 0.1,
    spacing: 32, pokeReact: 0.4, replan: 18, throwChance: 0.16, okiSkill: 0.5, pressure: 0.6,
    zoning: 0.45, dashIn: 0.1, walkJitter: 0.25, guardHold: 0.5, techDelay: 6, tagLow: 25, tagRed: 40, tagSkill: 0.5, tagCombo: 0.2, assistUse: 0.35, assistCombo: 0.3,
    vowSkill: 0.5, vowUse: 0.55, superRev: 0.25, superConfirm: 0.4, armorUse: 0.15,
  },
  // level 4
  {
    delay: 19, jitterLo: -2, jitterHi: 5,
    blockReact: 0.84, missBlock: 0.07, mashOnThreat: 0.03, crouchBias: 0.62,
    punish: 0.7, whiffPunish: 0.4, antiAir: 0.66, aaErr: 3,
    comboDrop: 0.08, maxRoute: 4, maxLinks: 1, confirm: 0.6, commitUnsafe: 0.4, cancelJitter: 2,
    tech: 0.4, randomJump: 0.07, randomSpecial: 0.02, meterUse: 0.8, breakaway: 0.7, super: 0.9,
    adapt: 0.3, pg: 0.04, pgErr: 3, wakeReversal: 0.12, wakeMash: 0.02, wakeTech: 0.25, wakeBackdash: 0.1,
    spacing: 22, pokeReact: 0.55, replan: 15, throwChance: 0.2, okiSkill: 0.7, pressure: 0.7,
    zoning: 0.55, dashIn: 0.12, walkJitter: 0.18, guardHold: 0.58, techDelay: 6, tagLow: 30, tagRed: 32, tagSkill: 0.7, tagCombo: 0.4, assistUse: 0.45, assistCombo: 0.5,
    vowSkill: 0.75, vowUse: 0.7, superRev: 0.45, superConfirm: 0.65, armorUse: 0.3,
  },
  // level 5
  {
    delay: 16, jitterLo: -1, jitterHi: 4,
    blockReact: 0.92, missBlock: 0.035, mashOnThreat: 0.0, crouchBias: 0.62,
    punish: 0.87, whiffPunish: 0.6, antiAir: 0.84, aaErr: 2,
    comboDrop: 0.03, maxRoute: 6, maxLinks: 2, confirm: 0.85, commitUnsafe: 0.25, cancelJitter: 1,
    tech: 0.62, randomJump: 0.05, randomSpecial: 0.0, meterUse: 0.95, breakaway: 0.9, super: 1,
    adapt: 0.8, pg: 0.1, pgErr: 2, wakeReversal: 0.1, wakeMash: 0, wakeTech: 0.3, wakeBackdash: 0.1,
    spacing: 14, pokeReact: 0.7, replan: 12, throwChance: 0.22, okiSkill: 0.85, pressure: 0.8,
    zoning: 0.6, dashIn: 0.14, walkJitter: 0.12, guardHold: 0.66, techDelay: 6, tagLow: 33, tagRed: 28, tagSkill: 0.85, tagCombo: 0.6, assistUse: 0.55, assistCombo: 0.7,
    vowSkill: 0.9, vowUse: 0.8, superRev: 0.6, superConfirm: 0.85, armorUse: 0.45,
  },
  // level 6: strong human (reaction 13 frames at best, never better)
  {
    delay: 13, jitterLo: 0, jitterHi: 3,
    blockReact: 0.97, missBlock: 0.012, mashOnThreat: 0.0, crouchBias: 0.62,
    punish: 0.96, whiffPunish: 0.78, antiAir: 0.94, aaErr: 1,
    comboDrop: 0.01, maxRoute: 6, maxLinks: 3, confirm: 1, commitUnsafe: 0.15, cancelJitter: 1,
    tech: 0.82, randomJump: 0.04, randomSpecial: 0.0, meterUse: 1, breakaway: 1, super: 1,
    adapt: 1, pg: 0.18, pgErr: 1, wakeReversal: 0.1, wakeMash: 0, wakeTech: 0.32, wakeBackdash: 0.1,
    spacing: 8, pokeReact: 0.82, replan: 10, throwChance: 0.24, okiSkill: 0.95, pressure: 0.85,
    zoning: 0.65, dashIn: 0.15, walkJitter: 0.08, guardHold: 0.72, techDelay: 5, tagLow: 35, tagRed: 25, tagSkill: 0.95, tagCombo: 0.75, assistUse: 0.6, assistCombo: 0.85,
    vowSkill: 1, vowUse: 0.9, superRev: 0.75, superConfirm: 0.95, armorUse: 0.55,
  },
];

/** Names and one-line descriptions for the difficulty select (ui may restyle them). */
export const LEVEL_INFO = [
  { level: 1, name: 'Rookie', about: 'Slow to react, rarely blocks or punishes, drops combos, mashes when hit.' },
  { level: 2, name: 'Brawler', about: 'Blocks some, punishes the obvious, short combos, jumps a lot.' },
  { level: 3, name: 'Contender', about: 'Solid basics: anti-airs half the time, real combos, techs some throws.' },
  { level: 4, name: 'Veteran', about: 'Punishes unsafe moves, confirms combos, starts reading your habits.' },
  { level: 5, name: 'Champion', about: 'Fast reactions, few mistakes, techs most throws, supers on a full bar, adapts to you.' },
  { level: 6, name: 'Legend', about: 'Human-fast (13 frames): blocks what it sees, punishes unsafe moves, anti-airs, techs throws, spends every bar.' },
];

/** Fastest possible reaction at a level, in frames (what the delay test checks). */
export function minDelay(level) {
  const L = LEVELS[Math.max(1, Math.min(6, level | 0)) - 1];
  return L.delay + L.jitterLo;
}

// Fields that are counts, frames or percents (tagLow, tagRed: health percent); every other field is a chance in 0..1.
// Tag mode (contract 11): tagLow = tag out below this health %, tagRed = or when this much of it is red,
// techDelay = frames from being grabbed to the escape press (window 7: level 1 is too slow),
// tagSkill = waits for a safe moment, tagCombo = tag-cancels a hit into the partner, assist* = calls assists.
// superRev = with a full bar, a super as wake-up reversal or anti-air; superConfirm = a confirmed combo ends in a
// super when the bar is full; armorUse = an armoured move into an attack seen coming (scaled by the hero type).
const INT_FIELDS = new Set(['delay', 'jitterLo', 'jitterHi', 'aaErr', 'maxRoute', 'maxLinks', 'cancelJitter', 'pgErr', 'spacing', 'replan',
  'tagLow', 'tagRed', 'techDelay']);

/**
 * The level's numbers as small integers, which is what think() uses so that no number is ever boxed:
 * chances become parts of 4096 (0.25 -> 1024), counts and frames stay as they are.
 */
export function levelInts(level) {
  const L = LEVELS[Math.max(1, Math.min(6, level | 0)) - 1];
  // Built as JSON text and parsed: a fast object (keyed stores of ~50 names would leave it in dictionary
  // mode) whose fields hold small integers. The leading "ints" key matters: V8 shares hidden classes
  // between objects with the same keys in the same order, and LEVELS (fractions) would make every field
  // a boxed double, so each P.x read in think() would allocate.
  let text = '{"ints":1';
  for (const k of Object.keys(L)) text += `,"${k}":${INT_FIELDS.has(k) ? Math.round(L[k]) : Math.round(L[k] * 4096)}`;
  return JSON.parse(text + '}');
}
