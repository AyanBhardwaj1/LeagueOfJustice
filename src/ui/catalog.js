// League of Justice UI: what the select screens show about each fighter and stage.
// Facts (names, heights, roles, status) come from data/roster.json (owner: story); this file only
// adds what the screens need to look right: accent colours, silhouette hints, stage moods.
// Owner: ui.

// Accent colours for cards (from the looks in the brief): [main, second, light]
export const FIGHTER_LOOK = {
  meridian:         { c: ['#2d6f7a', '#8c3b22', '#c9b79c'], build: 'broad', extra: 'water' },
  gravel_saint:     { c: ['#5b6470', '#b8893a', '#6b4a32'], build: 'slab', extra: 'slate' },
  the_curfew:       { c: ['#8a8f98', '#e0a030', '#c4c9d1'], build: 'tall', extra: 'coat' },
  staccato:         { c: ['#c8743c', '#d9dee5', '#efe9dc'], build: 'lean', extra: 'sticks' },
  kiln:             { c: ['#ff7a2a', '#7fd0c8', '#3a2a24'], build: 'compact', extra: 'apron' },
  breaker_nine:     { c: ['#f2c230', '#1d1d22', '#e8e2d0'], build: 'broad', extra: 'discs' },
  understory:       { c: ['#5f7a3a', '#e8e0c8', '#4a3626'], build: 'average', extra: 'cloak' },
  paper_tiger:      { c: ['#efe8d8', '#b8312f', '#2a2a33'], build: 'slim', extra: 'folds' },
  ninefold:         { c: ['#5a7fd0', '#cfae6a', '#7c808a'], build: 'tall', extra: 'watches' },
  drydock:          { c: ['#c8582a', '#e8c040', '#6d7680'], build: 'heavy', extra: 'frame' },
  sable_choir:      { c: ['#6a4a8c', '#b9a77a', '#16131c'], build: 'tall', extra: 'gown' },
  ledger:           { c: ['#6e1f2e', '#c9a24a', '#1a1626'], build: 'tall', extra: 'suit' },
  tangent:          { c: ['#3a6ad0', '#f0f0ec', '#40444c'], build: 'slim', extra: 'square' },
  caber:            { c: ['#2f5a3a', '#9c2a2a', '#8a5a32'], build: 'giant', extra: 'sash' },
  glasswing:        { c: ['#3fb8a0', '#cfeff0', '#a8b4bc'], build: 'slight', extra: 'wings' },
  velvet_hammer:    { c: ['#6a2a5a', '#d8d8e0', '#8890a0'], build: 'average', extra: 'gloves' },
  tremolo:          { c: ['#ff8a20', '#9aa4ae', '#22304a'], build: 'average', extra: 'staff' },
  svalla:           { c: ['#7fc4e8', '#dbeefa', '#ffffff'], build: 'compact', extra: 'parka' },
  mirrorjack:       { c: ['#4ac0c8', '#c8d0da', '#14161c'], build: 'lean', extra: 'scales' },
  tin_prophet:      { c: ['#a8743a', '#2a5aa0', '#c03a3a'], build: 'automaton', extra: 'arms' },
  ossuary:          { c: ['#e8e2d2', '#f0b040', '#3a4a40'], build: 'slight', extra: 'puppet' },
  redline:          { c: ['#c0281e', '#4a8aff', '#1a1414'], build: 'lean', extra: 'exhaust' },
  bramble_and_burr: { c: ['#d8b030', '#a04a3a', '#9aa0a8'], build: 'child', extra: 'hound' },
  the_regent:       { c: ['#e8c870', '#5a3a8a', '#141a3a'], build: 'tall', extra: 'crown' },
};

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
    look: FIGHTER_LOOK[f.id] || { c: ['#8f97b8', '#f3b54a', '#d7dcef'], build: 'average', extra: '' },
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
