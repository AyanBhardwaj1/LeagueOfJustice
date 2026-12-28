// League of Justice UI: what the select screens show about each fighter and stage.
// Facts (names, heights, roles, status) come from data/roster.json (owner: story); this file only
// adds what the screens need to look right: accent colours, silhouette hints, stage moods.
// Owner: ui.

// Accent colours for cards: [main, second, light]; build and extra shape the silhouette;
// type is the play fantasy from docs/RECAST.md, shown until the roster carries its own line.
// Slots 3-24 follow the re-cast (founder's call, 2026-12-28). Colours and shapes are our own:
// no costume colour scheme, emblem or weapon design from any existing character.
// Looks are keyed by slot so a slot keeps its look if story gives it a new id.
export const SLOT_LOOK = [
  /*  1 */ { id: 'meridian',         type: 'Ocean champion',            c: ['#2d6f7a', '#8c3b22', '#c9b79c'], build: 'broad',     extra: 'water' },
  /*  2 */ { id: 'gravel_saint',     type: 'Stone-skinned strongman',   c: ['#5b6470', '#b8893a', '#6b4a32'], build: 'slab',      extra: 'slate' },
  /*  3 */ { id: 'the_curfew',       type: 'Night detective',           c: ['#33404e', '#6fd3c0', '#c9c2b4'], build: 'tall',      extra: 'coat' },
  /*  4 */ { id: 'staccato',         type: 'Stick acrobat',             c: ['#c8743c', '#d9dee5', '#efe9dc'], build: 'lean',      extra: 'sticks' },
  /*  5 */ { id: 'kiln',             type: 'Golden hero with a dark half', c: ['#e8b040', '#5a3a8c', '#fff0c8'], build: 'average', extra: 'halo' },
  /*  6 */ { id: 'breaker_nine',     type: 'Magnetism master',          c: ['#c8a020', '#3a3f4a', '#e8e2d0'], build: 'tall',      extra: 'discs' },
  /*  7 */ { id: 'understory',       type: 'Plant controller',          c: ['#5f7a3a', '#e0a8c8', '#4a3626'], build: 'slim',      extra: 'vines' },
  /*  8 */ { id: 'paper_tiger',      type: 'Chaos trickster',           c: ['#efe8d8', '#e0602a', '#2a2a33'], build: 'slim',      extra: 'folds' },
  /*  9 */ { id: 'ninefold',         type: 'Psychic',                   c: ['#5a7fd0', '#ff9a4a', '#cfd6e8'], build: 'tall',      extra: 'orbit' },
  /* 10 */ { id: 'drydock',          type: 'Hellfire rider',            c: ['#5a3a2a', '#ff6a1a', '#9aa0a8'], build: 'heavy',     extra: 'chain' },
  /* 11 */ { id: 'sable_choir',      type: 'Warrior princess',          c: ['#1e4a52', '#c8a860', '#e8dcc4'], build: 'tall',      extra: 'spear' },
  /* 12 */ { id: 'ledger',           type: 'Super-soldier with a shield', c: ['#3a4a3a', '#c9a24a', '#d8d4c4'], build: 'broad',   extra: 'shield' },
  /* 13 */ { id: 'tangent',          type: 'Sorcerer',                  c: ['#2a3a7a', '#5ae0d0', '#e8e4f8'], build: 'slim',      extra: 'portal' },
  /* 14 */ { id: 'caber',            type: 'Rage giant',                c: ['#6a3a2a', '#d84a2a', '#8a7a5a'], build: 'giant',     extra: 'rage' },
  /* 15 */ { id: 'glasswing',        type: 'Line-swinging wall-crawler', c: ['#3fb8a0', '#cfeff0', '#2a3440'], build: 'slight',   extra: 'line' },
  /* 16 */ { id: 'velvet_hammer',    type: 'Thunder god',               c: ['#6a2a5a', '#a8d8ff', '#8890a0'], build: 'broad',     extra: 'hammer' },
  /* 17 */ { id: 'tremolo',          type: 'Flying powerhouse',         c: ['#e0a020', '#7a8a9a', '#22304a'], build: 'broad',     extra: 'flight' },
  /* 18 */ { id: 'svalla',           type: 'Frost elemental',           c: ['#7fc4e8', '#dbeefa', '#ffffff'], build: 'compact',   extra: 'ice' },
  /* 19 */ { id: 'mirrorjack',       type: 'Shape-shifter',             c: ['#4ac0c8', '#c8d0da', '#14161c'], build: 'lean',      extra: 'scales' },
  /* 20 */ { id: 'tin_prophet',      type: 'Armoured genius',           c: ['#7a8490', '#40d8ff', '#2a2e36'], build: 'automaton', extra: 'pods' },
  /* 21 */ { id: 'ossuary',          type: 'Clawed berserker',          c: ['#e8e2d2', '#c04030', '#3a4a40'], build: 'broad',     extra: 'claws' },
  /* 22 */ { id: 'redline',          type: 'Speedster',                 c: ['#e8e8f0', '#40e0ff', '#1a1c24'], build: 'lean',      extra: 'streak' },
  /* 23 */ { id: 'bramble_and_burr', type: 'Trick archer and a hunting bird', c: ['#8a6a3a', '#d8b030', '#9aa0a8'], build: 'lean', extra: 'bow' },
  /* 24 */ { id: 'the_regent',       type: 'Cosmic tyrant',             c: ['#e8c870', '#5a3a8a', '#141a3a'], build: 'tall',      extra: 'crown' },
];
export const FIGHTER_LOOK = Object.fromEntries(SLOT_LOOK.map((l) => [l.id, l]));
const PLAIN_LOOK = { type: '', c: ['#8f97b8', '#f3b54a', '#d7dcef'], build: 'average', extra: '' };

// Computer levels (src/ai/levels.js, owner ai): a name and one line each, from what the level does.
export const CPU_LEVELS = [
  { n: 1, name: 'Learning', line: 'Reacts in half a second and rarely punishes. Try your moves in peace.' },
  { n: 2, name: 'Easy', line: 'Blocks some of the time and punishes only the big mistakes.' },
  { n: 3, name: 'Steady', line: 'Blocks most attacks, stops some jumps and spends its meter.' },
  { n: 4, name: 'Sharp', line: 'Punishes unsafe moves, finishes its combos and starts to read you.' },
  { n: 5, name: 'Hard', line: 'Quick reactions, perfect guards and very few dropped combos.' },
  { n: 6, name: 'Relentless', line: 'Reacts like a fast human and learns your habits as you play.' },
];

export const STAGE_LOOK = {
  tidal_lock:        { mood: 'At night', g: ['#0a1a2e', '#123a4e', '#e0b060'], line: 'Sea gates, cranes and black water' },
  slate_quarry:      { mood: 'In a storm', g: ['#1a1d24', '#3a4250', '#c8d2e0'], line: 'Wet stone terraces under lightning' },
  opera_house:       { mood: 'On fire', g: ['#2a0a0a', '#7a1e10', '#ffb347'], line: 'Velvet seats and a burning stage' },
  forest_of_glass:   { mood: 'At dawn', g: ['#0e2420', '#2a6a5a', '#bff0e0'], line: 'Trees of green glass that ring when hit' },
  orbital_elevator:  { mood: 'Climbing', g: ['#05060e', '#1a2048', '#9ab0ff'], line: 'A car on the Tether, the city falling away' },
  drowned_crypt:     { mood: 'By candle', g: ['#0a120e', '#20342a', '#f0c060'], line: 'Flooded tombs under the bells of Orison' },
  neon_freight_yard: { mood: 'After hours', g: ['#0a0614', '#3a0a4a', '#ff4ab0'], line: 'Rail cars, pylons and humming signs' },
  glacier_station:   { mood: 'In a whiteout', g: ['#0e1a24', '#4a7a9a', '#e8f6ff'], line: 'A research hut on moving ice' },
  paper_city:        { mood: 'At press time', g: ['#1a1610', '#5a4a30', '#f0e6c8'], line: 'Printing halls and streets of folded paper' },
  bronze_cathedral:  { mood: 'At vespers', g: ['#140c06', '#5a3410', '#ffcf7a'], line: 'Bell ropes, bronze saints and stained glass' },
  highland_bridge:   { mood: 'In high wind', g: ['#0c1410', '#2e4a3a', '#d8e8c8'], line: 'A stone bridge over a long drop' },
  regents_court:     { mood: 'Above the world', g: ['#06050e', '#1e1440', '#e8c870'], line: 'A throne room in the night sky' },
};

const FALLBACK_ROSTER = [
  { id: 'meridian', name: 'Meridian', realName: 'Adaeze Okoro', height: 182, status: 'greybox', role: 'Rescue diver who came back carrying a tide', style: 'All-rounder; her Trait pulls the stage towards her' },
  { id: 'gravel_saint', name: 'Gravel Saint', realName: 'Tomás Arrieta', height: 201, status: 'greybox', role: 'Quarry foreman whose skin is layering into slate', style: 'Grappler; every blocked hit adds armour, throws spend it' },
];

/** Fighters in select order, each with .look and .selectable. */
export function rosterOf(json) {
  const list = (json && (Array.isArray(json) ? json : json.fighters)) || FALLBACK_ROSTER;
  const cities = new Map(((json && json.cities) || []).map((c) => [c.id, c]));
  return list.map((f, i) => ({
    ...f,
    index: i,
    look: FIGHTER_LOOK[f.id] || SLOT_LOOK[i] || PLAIN_LOOK,
    // the hero type, from the roster when story adds it, else from the re-cast table
    type: f.archetype || f.fantasy || f.type || (FIGHTER_LOOK[f.id] || SLOT_LOOK[i] || PLAIN_LOOK).type,
    city: f.city && cities.get(f.city) ? cities.get(f.city).name : '',
    selectable: f.status === 'playable' || f.status === 'greybox',
  }));
}

/**
 * Stages in select order. ctxStages = the stages main can load now ([{id,name}]); a stage is
 * selectable only if it is in that list. Loadable stages that are not among the twelve (a grey
 * box room) come first.
 */
export function stagesOf(json, ctxStages) {
  const list = (json && json.stages) || Object.keys(STAGE_LOOK).map((id) => ({ id, name: id }));
  const cities = new Map(((json && json.cities) || []).map((c) => [c.id, c.name]));
  const loadable = new Map((ctxStages || []).map((s) => [s.id, s]));
  const out = [];
  for (const s of loadable.values()) {
    if (!list.some((x) => x.id === s.id)) {
      out.push({ id: s.id, name: s.name || 'Grey box room', city: '', look: { mood: 'Grey box', g: ['#14141c', '#2a2a36', '#c8c8d0'], line: 'A plain room for testing the fight' }, selectable: true });
    }
  }
  for (const s of list) {
    out.push({
      ...s,
      city: s.city ? cities.get(s.city) || '' : '',
      look: STAGE_LOOK[s.id] || { mood: s.mood || '', g: ['#101018', '#2a2a40', '#d7dcef'], line: '' },
      selectable: ctxStages ? loadable.has(s.id) : false,
    });
  }
  return out;
}
