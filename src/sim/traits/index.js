// League of Justice: trait registry. Owner: traits (meridian.js and gravel_saint.js: sim).
// A trait module exports hooks the sim calls. Every hook is optional and allocates nothing. p is a fighter block
// (0/1 point fighters; in tag 2/3 are partners, hooks run for points only); the opponent is (p & 1) ^ 1.
//   setup(m, p, F, T)                   once per match: per-fighter constants into m.tc[p] (not state)
//   init(m, p)                          round start (after the generic trait.start values are written)
//   update(m, p)                        every fight frame the fighter is not frozen (after input, before physics)
//   afterPositions(m, p)                live frames, after pushboxes and walls are resolved (may move either fighter)
//   onMoveStart(m, p, move)             a move started
//   canStart(m, p, move) -> bool        may this move start now (after the data's requires check)
//   onStruck(m, d, a, h, ent) -> 1      the strike on d does nothing (top of the hit, before Perfect Guard)
//   onHit(m, a, d, h, ent)              a's strike / projectile (ent >= 0) / trap (ent -2) hit d (not blocked)
//   onBlockHit(m, a, d, h, ent)         a's hit was blocked by d (attacker side)
//   onBlocked(m, p, attacker)           p blocked a hit (not a perfect guard)
//   damageOut(m, a, d, dmg, isProj)     -> damage a deals; damageIn(m, d, a, dmg) -> damage d takes
//   chipOut(m, a, d, chip, base)        -> chip a deals on a blocked hit (base = the hit's damage)
//   meterPercent(m, self, p)            -> % on p's meter gains (asked of both traits)
//   walkPercent(m, self, p)             -> % on p's walk and dash speed (asked of both traits)
//   gravityPercent(m, p, p)             -> % on p's jump gravity, at jump start
//   inputFilter(m, self, p, bits)       -> p's raw bits this frame (asked of both traits, before history)
//   extraArmor(m, p, move, frame)       -> extra armour hits available on this frame of the move (0)
//   onArmor(m, p, fromTrait)            p absorbed a hit with armour (fromTrait = 1 if extraArmor paid for it)
//   throwBonus(m, p, move)              -> extra damage percent for this throw; may spend trait vars
//   onProjectile(m, p, ent)             a projectile of p spawned (entity index)
// Helpers for traits: import { traitApi } from '../sim.js' (also m.fx): touches, hit, hitIndex, ghost, startMove.
//
// Each trait module may also export VARS (names of its 16 trait vars, view.p[i].trait) and EVENTS (names of its
// TRAIT event codes, field a). TRAIT_VARS / TRAIT_EVENTS below collect them by fighter id for ui, render and audio.
import meridian from './meridian.js';
import gravelSaint from './gravel_saint.js';
import staccato, { VARS as STACCATO_VARS, EVENTS as STACCATO_EVENTS } from './staccato.js';
import kiln, { VARS as KILN_VARS, EVENTS as KILN_EVENTS } from './kiln.js';
import theCurfew, { VARS as CURFEW_VARS, EVENTS as CURFEW_EVENTS } from './the_curfew.js';
import breakerNine, { VARS as BREAKER_VARS, EVENTS as BREAKER_EVENTS } from './breaker_nine.js';
import understory, { VARS as UNDERSTORY_VARS, EVENTS as UNDERSTORY_EVENTS } from './understory.js';
import paperTiger, { VARS as PAPER_VARS, EVENTS as PAPER_EVENTS } from './paper_tiger.js';
import ninefold, { VARS as NINEFOLD_VARS, EVENTS as NINEFOLD_EVENTS } from './ninefold.js';
import sableChoir, { VARS as SABLE_VARS, EVENTS as SABLE_EVENTS } from './sable_choir.js';
import drydock, { VARS as DRYDOCK_VARS, EVENTS as DRYDOCK_EVENTS } from './drydock.js';
import ledger, { VARS as LEDGER_VARS, EVENTS as LEDGER_EVENTS } from './ledger.js';
import tangent, { VARS as TANGENT_VARS, EVENTS as TANGENT_EVENTS } from './tangent.js';
import velvetHammer, { VARS as VELVET_VARS, EVENTS as VELVET_EVENTS } from './velvet_hammer.js';
import caber, { VARS as CABER_VARS, EVENTS as CABER_EVENTS } from './caber.js';
import glasswing, { VARS as GLASSWING_VARS, EVENTS as GLASSWING_EVENTS } from './glasswing.js';

const NONE = {};
export const TRAITS = { meridian, gravel_saint: gravelSaint, the_curfew: theCurfew, staccato, kiln, breaker_nine: breakerNine, understory, paper_tiger: paperTiger, ninefold, drydock, sable_choir: sableChoir, ledger, tangent, caber, glasswing, velvet_hammer: velvetHammer };
export function traitFor(id) { return TRAITS[id] || NONE; }

export const TRAIT_VARS = {
  meridian: ['tide', 'ebbBoost'],
  gravel_saint: ['plates'],
  the_curfew: CURFEW_VARS,
  staccato: STACCATO_VARS,
  kiln: KILN_VARS,
  breaker_nine: BREAKER_VARS,
  understory: UNDERSTORY_VARS,
  paper_tiger: PAPER_VARS,
  ninefold: NINEFOLD_VARS,
  drydock: DRYDOCK_VARS,
  sable_choir: SABLE_VARS,
  ledger: LEDGER_VARS,
  tangent: TANGENT_VARS,
  caber: CABER_VARS,
  glasswing: GLASSWING_VARS,
  velvet_hammer: VELVET_VARS,
};
export const TRAIT_EVENTS = {
  meridian: ['', '', '', 'ebb'],
  gravel_saint: ['', 'plateGained', 'plateSpent', 'platesThrown'],
  the_curfew: CURFEW_EVENTS,
  staccato: STACCATO_EVENTS,
  kiln: KILN_EVENTS,
  breaker_nine: BREAKER_EVENTS,
  understory: UNDERSTORY_EVENTS,
  paper_tiger: PAPER_EVENTS,
  ninefold: NINEFOLD_EVENTS,
  drydock: DRYDOCK_EVENTS,
  sable_choir: SABLE_EVENTS,
  ledger: LEDGER_EVENTS,
  tangent: TANGENT_EVENTS,
  caber: CABER_EVENTS,
  glasswing: GLASSWING_EVENTS,
  velvet_hammer: VELVET_EVENTS,
};
