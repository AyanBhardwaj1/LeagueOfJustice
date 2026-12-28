// League of Justice: trait registry. Owner: sim.
// A trait module exports hooks the sim calls. Every hook is optional; all take (m, p, ...) and allocate nothing.
//   init(m, p)                          round start (after the generic trait.start values are written)
//   update(m, p)                        every fight frame the fighter is not frozen (after input, before physics)
//   onMoveStart(m, p, move)             a move started
//   onBlocked(m, p, attacker)           p blocked a hit (not a perfect guard)
//   extraArmor(m, p, move, frame)       -> extra armour hits available on this frame of the move (0)
//   onArmor(m, p, fromTrait)            p absorbed a hit with armour (fromTrait = 1 if extraArmor paid for it)
//   throwBonus(m, p, move)              -> extra damage percent for this throw; may spend trait vars
//   onProjectile(m, p, ent)             a projectile of p spawned (entity index)
import meridian from './meridian.js';
import gravelSaint from './gravel_saint.js';

const NONE = {};
export const TRAITS = { meridian, gravel_saint: gravelSaint };
export function traitFor(id) { return TRAITS[id] || NONE; }
