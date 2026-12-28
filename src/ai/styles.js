// League of Justice: how each hero type plays when the CPU drives it (owner: ai). Hero types follow
// docs/RECAST.md: zoners zone, grapplers close in, rushdown never stops coming. A style only reweights
// the CPU's choices; the level (levels.js) still decides how well those choices are carried out.
//
// Numbers are whole percents (100 = unchanged) so think() stays integer-only:
//   footsie, approach, retreat, turtle, zone, jump, dash, throw, poke, low, special: weights of the neutral
//     plans in cpu.js replan() (walk-and-poke, walk in, back off, hold guard, projectiles, jump in, dash in,
//     walk-up throw, poke, low starter, a random special)
//   range: cm added to the distance the CPU likes to keep in footsies (+ = further out)
//   grab: command grabs and throws up close in pressure; armor: armoured moves against pokes
//   tagOut / assist: how readily it tags out when hurt and calls its partner (tag mode)

const BASE = { footsie: 100, approach: 100, retreat: 100, turtle: 100, zone: 100, jump: 100, dash: 100, throw: 100,
  poke: 100, low: 100, special: 100, range: 0, grab: 100, armor: 100, tagOut: 100, assist: 100 };

export const ARCHETYPES = {
  allround: {},
  rushdown: { footsie: 70, approach: 160, retreat: 40, turtle: 50, zone: 45, jump: 140, dash: 230, throw: 120, poke: 150,
    low: 140, range: -25, assist: 130, tagOut: 80 },
  grappler: { footsie: 80, approach: 170, retreat: 40, turtle: 120, zone: 30, jump: 110, dash: 160, throw: 260, poke: 80,
    low: 70, range: -40, grab: 260, armor: 200, tagOut: 90 },
  zoner: { footsie: 110, approach: 35, retreat: 190, turtle: 90, zone: 340, jump: 50, dash: 40, throw: 60, poke: 90,
    low: 60, range: 90, grab: 60, assist: 140, tagOut: 120 },
  trapper: { footsie: 110, approach: 60, retreat: 140, turtle: 120, zone: 230, jump: 60, dash: 60, throw: 80, poke: 90,
    low: 90, range: 50, assist: 130 },
  counter: { footsie: 130, approach: 60, retreat: 110, turtle: 170, zone: 120, jump: 50, dash: 60, throw: 90, poke: 100,
    low: 80, range: 15, tagOut: 110 },
  trickster: { footsie: 90, approach: 90, retreat: 90, turtle: 70, zone: 160, jump: 130, dash: 120, throw: 110, poke: 100,
    low: 140, special: 400, range: 10, assist: 150 },
  heavy: { footsie: 110, approach: 120, retreat: 60, turtle: 110, zone: 80, jump: 70, dash: 90, throw: 160, poke: 120,
    low: 80, range: -10, grab: 150, armor: 160, tagOut: 80 },
  footsies: { footsie: 170, approach: 80, retreat: 80, turtle: 90, zone: 90, jump: 60, dash: 80, throw: 90, poke: 170,
    low: 110, range: 10 },
};

// The 24 of docs/RECAST.md by id (later slots may arrive with new ids: they fall back to the data).
export const STYLE_OF = {
  meridian: 'allround', gravel_saint: 'grappler', the_curfew: 'counter', staccato: 'rushdown', kiln: 'allround',
  breaker_nine: 'zoner', understory: 'trapper', paper_tiger: 'trickster', ninefold: 'trapper', drydock: 'heavy',
  sable_choir: 'footsies', ledger: 'counter', tangent: 'zoner', caber: 'grappler', glasswing: 'rushdown',
  velvet_hammer: 'heavy', tremolo: 'heavy', svalla: 'trapper', mirrorjack: 'allround', tin_prophet: 'zoner',
  ossuary: 'rushdown', redline: 'rushdown', bramble_and_burr: 'zoner', the_regent: 'allround',
};

/** Archetype name for a fighter: its listed type, else a guess from its kit (K from know.js). */
export function archetypeOf(fighter, K) {
  const id = fighter && fighter.id;
  if (id && STYLE_OF[id]) return STYLE_OF[id];
  if (fighter && typeof fighter.archetype === 'string' && ARCHETYPES[fighter.archetype]) return fighter.archetype;
  if (!K) return 'allround';
  if (K.cmdGrabs && K.cmdGrabs.length > 0) return 'grappler';
  if (K.projectiles && K.projectiles.length >= 2) return 'zoner';
  if (typeof K.walkF === 'number' && K.walkF >= 4.4) return 'rushdown';
  return 'allround';
}

/** The full style (every field present, whole numbers) for an archetype name. */
export function styleFor(name) {
  const a = ARCHETYPES[name] || ARCHETYPES.allround;
  let text = `{"name":${JSON.stringify(ARCHETYPES[name] ? name : 'allround')}`;
  for (const k of Object.keys(BASE)) text += `,"${k}":${Math.round(a[k] !== undefined ? a[k] : BASE[k])}`;
  // parsed from text: same key order for every style (one hidden class) and small-integer fields
  return JSON.parse(text + '}');
}
