// Tangent (Noor Haddad): architect whose geometry comes true. A precise zoner: glass panes that break into shards, ruled
// bindings, a long drawn cantilever, doors under their feet. Her trait draws two doorways: she steps through them and
// her shards that fly into one come out of the other. Squares and right angles only, never circles.
import { h, m, one, group, applyFx } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 170;
const moves = baseKit({
  h: H, reach: 0.98, spd: 1, lspd: 4, rec: 0, lrec: 1, hs: -1, bs: 1, dmg: 0.87,
  names: {
    c5L: 'Tick mark', f5L: 'Ruled jab', '5LL': 'Second tick', '5LLL': 'Corner strike',
    c5M: 'Square knee', f5M: 'Set square thrust', '5MM': 'Set square swipe', '5MMH': 'Right angle rising',
    c5H: 'Hinged palm', f5H: 'Long rule', '5HH': 'Ruled backhand',
    '2L': 'Low tick', '2LL': 'Low tick again', '2M': 'Footing kick', '2MM': 'Rising footing', '2MH': 'Upright', '2H': 'Ground line',
    dL: 'Drafting jab', dM: 'Drafting knee', dH: 'Entrance',
    'j.L': 'Air tick', 'j.LL': 'Air tick twice', 'j.M': 'Pane elbow', 'j.MM': 'Pane push', 'j.H': 'Square drop', 'j.HH': 'Square drop twice',
    'j.2M': 'Plumb knee', 'j.4H': 'Back corner', 'j.6M': 'Turning square',
  },
  anims: { '5LLL': 'squareCorner', f5M: 'squareThrust', '5MM': 'squareSwipe', '5MMH': 'squareRise', f5H: 'squareRule', '5HH': 'squareBackhand', '2MH': 'squareRise', '2H': 'groundLine', dH: 'doorEntrance', 'j.MM': 'airPanePush', 'j.H': 'airSquareDrop', 'j.HH': 'airSquareDrop', 'j.6M': 'airSquareTurn' },
  over: {
    f5M: { b: [24, 0.6, 96, 22] },
    f5H: { f: [12, 4, 22], b: [30, 0.55, 118, 36] },
    '2H': { b: [26, 0, 116, 20] },
    dH: { motion: [[1, 12, 5, 0]] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Margin flick', 'command', '6L', S, [6, 3, 12], [280, 'high', 14, 12], [20, 120, 70, 24], { s: 0 },
  { cancel: CS, chain: ['6LL'], anim: 'squareFlick', tags: ['poke'] }));
add(one('6LL', 'Margin and corner', 'command', '6L', S, [9, 3, 13], [330, 'mid', 17, 12], [16, 80, 70, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'squareCorner', tags: ['combo'] }));
add(one('4L', 'Raised pane', 'command', '4L', S, [5, 6, 13], [300, 'high', 14, 12], [-6, 140, 74, 60], { s: 0 },
  { invuln: [[3, 10, 'projectile']], cancel: CS, anim: 'paneRaise', tags: ['antiair'] }));
add(one('3L', 'Baseline tap', 'command', '3L', C, [5, 2, 13], [260, 'low', 12, 10], [18, 0, 66, 18], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowTap', tags: ['low'] }));
add(one('3LL', 'Baseline and rise', 'command', '3L', C, [9, 3, 15], [300, 'mid', 15, 11], [14, 50, 60, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'squareRise', tags: ['combo'] }));
// a hop with balanced vertical motion: up 9 x 6, down 9 x 6
add(one('6M', 'Lintel drop', 'command', '6M', S, [20, 3, 15], [620, 'overhead', 17, 14], [8, 80, 74, 90], { s: 1 },
  { motion: [[3, 11, 2, 6], [12, 20, 2, -6]], cancel: SP, anim: 'lintelHop', tags: ['overhead'] }));
add(m('4M', 'Pane pair', 'command', '4M', S, 7, 9, 15,
  [h(8, 3, [16, 90, 64, 50], 280, 'mid', 14, 12, { s: 0 }), h(13, 3, [16, 84, 70, 50], 330, 'mid', 17, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'panePair', tags: ['combo'] }));
add(one('4MM', 'Pane shatter', 'command', '4M', S, [10, 3, 19], [430, 'mid', 21, 12], [16, 80, 74, 50], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'paneShatter', tags: ['combo', 'ender'] }));
add(one('3M', 'Floor line', 'command', '3M', C, [11, 4, 18], [460, 'low', 17, 14], [70, 0, 110, 18], { s: 1 },
  { cancel: SP, anim: 'floorLine', tags: ['low', 'poke'], note: 'A ruled line along the floor, 70 to 180 cm out: a long low that does not reach close up.' }));
add(one('6H', 'Window shove', 'command', '6H', S, [15, 4, 21], [880, 'mid', 24, 16], [20, 50, 86, 100], { s: 2, knock: 'wallsplat', launch: [8, 3], push: [30, 34] },
  { invuln: [[6, 18, 'projectile']], cancel: SP, anim: 'windowShove', tags: ['wallsplat'] }));
add(one('4H', 'Gable', 'command', '4H', S, [10, 5, 22], [780, 'high', 21, 16], [-20, 150, 96, 70], { s: 2, launch: [1, 6] },
  { invuln: [[4, 13, 'projectile']], cancel: CS, chain: ['4HH'], anim: 'gableRaise', tags: ['antiair'] }));
add(one('4HH', 'Gable peak', 'command', '4H', S, [12, 3, 24], [600, 'high', 25, 14], [-20, 170, 96, 70], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'gableRaise', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Elevation', 'command', '3H', S, [11, 3, 25], [740, 'mid', 29, 15], [10, 60, 60, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'elevationRise', tags: ['launcher'] }));
add(one('1H', 'Footing sweep', 'command', '1H', C, [14, 4, 27], [800, 'low', 19, 14], [16, 0, 124, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'groundLine', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Falling pane', 'air', 'j.2H', A, [12, 20, 4], [760, 'overhead', 19, 14], [-14, -50, 84, 40], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 14, anim: 'airPaneDrop', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Pane overhead', 'air', 'j.8H', A, [9, 6, 15], [660, 'mid', 18, 14], [-24, 70, 100, 50], { s: 2 },
  { landing: 6, anim: 'airPaneUp', tags: ['airtoair'] }));

// ---------- specials ----------
// 236: Pane break: a pane of hard light that breaks into shards. L one, M two, H three.
const pane = (b) => {
  if (b === 'O') return m('236LM', 'Pane break, oath', 'oath', '236LM', S, 11, 2, 22, [], {
    projectile: { spawnAt: 12, speed: 7, life: 90, offset: [20, 100], box: [[-40, -60, 80, 120]], hp: 4, hitsMax: 3, hitEvery: 7,
      hit: h(1, 1, [-40, -60, 80, 120], 330, 'mid', 24, 16, { s: 3, chip: 40, knock: 'launch', launch: [2, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'paneDraw', tags: ['projectile'], note: 'A whole window, standing tall: it walks forward, eats projectiles and hits three times.' });
  const n = { L: 1, M: 2, H: 3 }[b];
  return m('236' + b, 'Pane break', 'special', '236' + b, S, { L: 12, M: 13, H: 14 }[b], 2, { L: 20, M: 22, H: 24 }[b], [], {
    projectile: { spawnAt: { L: 13, M: 14, H: 15 }[b], speed: { L: 9, M: 10, H: 11 }[b], life: 60, offset: [50, 110], box: [[-16, -16, 32, 32]], hp: 1,
      ...(n > 1 ? { count: n, spread: n === 2 ? [-1, 1] : [-2, 0, 2] } : {}),
      hit: h(1, 1, [-16, -16, 32, 32], { L: 450, M: 260, H: 190 }[b], 'mid', 20, 15, { s: 3, chip: 40 }) },
    cancel: ['super'], anim: 'paneBreak', tags: ['projectile'],
    note: { L: 'One shard, straight.', M: 'Two shards that fan a little.', H: 'Three shards in a fan: covers jump-ins at range.' }[b] });
};
// 214: Binding line: two ruled lines that lock round the wrists, square and level.
const bind = (b) => {
  if (b === 'O') return m('214LM', 'Binding line, oath', 'oath', '214LM', S, 13, 2, 40, [], {
    projectile: { spawnAt: 14, speed: 9, life: 50, offset: [40, 100], box: [[-20, -50, 40, 100]], hp: 1,
      hit: h(1, 1, [-20, -50, 40, 100], 420, 'mid', 40, 16, { s: 3, chip: 30, push: [0, 10], juggle: 1 }) },
    cancel: ['super'], anim: 'bindDraw', tags: ['projectile'], note: 'A tall binding that holds them standing for 40 frames: she can walk up and start a combo.' });
  return m('214' + b, 'Binding line', 'special', '214' + b, S, 16, 2, { L: 32, M: 34, H: 36 }[b], [], {
    projectile: { spawnAt: 17, speed: { L: 5, M: 7, H: 9 }[b], life: { L: 40, M: 46, H: 54 }[b], offset: [40, 100], box: [[-18, -40, 36, 80]], hp: 1,
      hit: h(1, 1, [-18, -40, 36, 80], 350, 'mid', 30, 14, { s: 3, chip: 30, push: [0, 10], juggle: 1 }) },
    cancel: ['super'], anim: 'bindDraw', tags: ['projectile'], note: 'Slow ruled lines that lock round them and hold them in place (hitstun 30, no push): too slow to combo from up close.' });
};
// 623: Keystone: she rules an arch over her head and the keystone drops into place.
const key = (b) => {
  if (b === 'O') return m('623MH', 'Keystone, oath', 'oath', '623MH', S, 4, 12, 33,
    [h(5, 4, [0, 60, 80, 120], 420, 'mid', 30, 18, { s: 3, chip: 40, launch: [1, 6], juggle: 0 }),
     h(11, 5, [-10, 120, 100, 100], 700, 'mid', 40, 18, { s: 3, chip: 70, knock: 'launch', launch: [1, 12], juggle: 0 })],
    { invuln: [[1, 11, 'all']], motion: [[5, 14, 0, 6], [15, 24, 0, -6]], followOnHit: true, cancel: ['super'], anim: 'keystoneRise', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Keystone', 'special', '623' + b, S, st, 5, { L: 29, M: 33, H: 37 }[b],
    [h(st + 1, 5, [-10, 90, 90, 140], { L: 700, M: 800, H: 900 }[b], 'mid', 32, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 4, M: 6, H: 7 }[b], b === 'L' ? 'strike' : 'all']], cancel: ['super'], anim: 'keystoneRise', tags: ['reversal', 'antiair'],
      note: 'The keystone of a square arch drops into place above her: a hit straight up, no travel.' });
};
// 22: Threshold: a door drawn on the floor under them. They drop through and fall out of the air onto the floor.
const door = (b) => {
  if (b === 'O') return m('22LM', 'Threshold, oath', 'oath', '22LM', S, 18, 6, 22,
    [h(19, 6, [60, 0, 220, 30], 650, 'low', 30, 16, { s: 3, chip: 60, knock: 'bounce', launch: [0, -7], juggle: 1 })],
    { cancel: ['super'], anim: 'thresholdDraw', tags: ['low', 'bounce'], note: 'A long door along the floor from 60 to 280 cm out.' });
  const x = { L: 90, M: 160, H: 230 }[b];
  return m('22' + b, 'Threshold', 'special', '22' + b, S, { L: 20, M: 22, H: 24 }[b], 4, 22,
    [h({ L: 21, M: 23, H: 25 }[b], 4, [x, 0, 70, 30], 600, 'low', 28, 16, { s: 3, chip: 50, knock: 'bounce', launch: [0, -6], juggle: 1 })],
    { cancel: ['super'], anim: 'thresholdDraw', tags: ['low', 'bounce'],
      note: `A door opens in the floor ${x} to ${x + 70} cm out; they drop through it, fall out of a door in the air and bounce off the floor.` });
};
// 41236: Cantilever: a long beam ruled straight out of her hand.
const beam = (b) => {
  if (b === 'O') return m('41236LM', 'Cantilever, oath', 'oath', '41236LM', S, 12, 6, 24,
    [h(13, 3, [20, 80, 260, 40], 450, 'mid', 22, 18, { s: 3, chip: 50, push: [0, 0] }), h(16, 3, [20, 80, 260, 40], 600, 'mid', 26, 18, { s: 3, chip: 60, knock: 'wallsplat', launch: [9, 3] })],
    { invuln: [[1, 12, 'projectile']], cancel: ['super'], anim: 'cantileverRule', tags: ['wallsplat'], note: 'Two beams: the second sends them into the wall.' });
  const p = { L: [14, [20, 20, 230, 30], 'low', ['low']], M: [15, [20, 90, 250, 30], 'mid', []], H: [17, [20, 150, 240, 40], 'high', ['antiair']] }[b];
  return m('41236' + b, 'Cantilever', 'special', '41236' + b, S, p[0], 3, { L: 25, M: 26, H: 28 }[b],
    [h(p[0] + 1, 3, p[1], { L: 550, M: 600, H: 650 }[b], p[2], 22, 16, { s: 3, chip: 50, push: [30, 30], knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [3, 8] : [0, 0] })],
    { cancel: ['super'], anim: 'cantileverRule', tags: p[3], note: { L: 'Low beam along the floor, 250 cm out.', M: 'Beam at chest height, 270 cm out.', H: 'Beam angled up: knocks jumpers down.' }[b] });
};
// j.236: Oblique pane: shards thrown down at an angle from a jump.
const air = (b) => {
  if (b === 'O') return m('j.236LM', 'Oblique pane, oath', 'oath', 'j.236LM', A, 9, 2, 16, [], {
    landing: 6,
    projectile: { spawnAt: 10, speed: 8, vy: -6, gravity: 0, life: 40, offset: [30, 0], box: [[-18, -18, 36, 36]], hp: 1, count: 3, spread: [-8, -6, -4],
      hit: h(1, 1, [-18, -18, 36, 36], 260, 'overhead', 22, 16, { s: 3, chip: 40, knock: 'bounce', launch: [0, -6], juggle: 1 }) },
    cancel: ['super'], anim: 'airPaneBreak', tags: ['projectile', 'air'] });
  return m('j.236' + b, 'Oblique pane', 'special', 'j.236' + b, A, 11, 2, 16, [], {
    landing: 6,
    projectile: { spawnAt: 12, speed: { L: 5, M: 7, H: 9 }[b], vy: { L: -8, M: -6, H: -4 }[b], gravity: 0, life: 40, offset: [30, 0], box: [[-18, -18, 36, 36]], hp: 1,
      hit: h(1, 1, [-18, -18, 36, 36], 400, 'mid', 20, 15, { s: 3, chip: 40 }) },
    cancel: ['super'], anim: 'airPaneBreak', tags: ['projectile', 'air'] });
};
for (const [g, f] of [['pane', pane], ['bind', bind], ['key', key], ['door', door], ['beam', beam], ['air', air]]) add(...group(g, f));

// ---------- supers ----------
add(m('236236H', 'Every door at once', 'super', '236236H', S, 10, 2, 42, [], {
  invuln: [[1, 12, 'all']],
  projectile: { spawnAt: 11, speed: 7, life: 120, offset: [20, 100], box: [[-80, -100, 160, 200]], hp: 9, max: 3, hitsMax: 7, hitEvery: 3,
    hit: h(1, 1, [-80, -100, 160, 200], 470, 'mid', 40, 24, { s: 4, chip: 90, knock: 'none', juggle: 0, meter: [0, 0], push: [6, 6] }) },
  cancel: [], anim: 'superEveryDoor', tags: ['super', 'projectile'],
  note: 'Doors open all across the screen and a storm of shards pours out of every one: seven hits as the storm grinds along with them; the seventh knocks down (trait.hits.lastDoor).' }));
{
  const hits = [h(13, 3, [60, 0, 150, 30], 400, 'low', 60, 22, { s: 4, chip: 80, juggle: 0, meter: [0, 0] })];
  for (let i = 0; i < 6; i++) hits.push(h(20 + i * 4, 2, [-60, 0, 340, 240], 160 + i * 40, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(48, 2, [-60, 0, 340, 240], 1500, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [6, 9], juggle: 0, meter: [0, 0] }));
  add(m('214214H', 'Vanishing point', 'super', '214214H', S, 12, 38, 30, hits,
    { invuln: [[1, 14, 'all']], followOnHit: true, cancel: [], anim: 'superVanishing', tags: ['super', 'low'],
      note: 'A door under their feet 60 to 210 cm out (low). If they drop through: out of a door in the air and back down through the first, faster and faster, six times; a third door folds the loop to a point and drops them.' }));
}

// ---------- trait ----------
add(m('T', 'Draw a door', 'trait', 'T', S, 10, 1, 14, [], {
  requires: { var: 'doors', max: 1 }, cancel: [], anim: 'traitDrawDoor', tags: ['trait'],
  note: 'Draws a doorway: the first at her own spot, the second 240 cm ahead of her. Two at most.' }));
add(m('2T', 'Through here', 'trait', '2T', C, 6, 1, 12, [], {
  requires: { var: 'doors', min: 1 }, invuln: [[1, 12, 'all']], cancel: [], anim: 'traitStepThrough', tags: ['trait', 'teleport'],
  note: 'Steps into the nearer door and out of the other one (with one door: out of that one, wherever she is). Invulnerable while inside.' }));

add(vow('Squared vow', { startup: 16, box: [10, 90, 70, 60], anim: 'vowTangent' }));
add(...throws(['Shown the door', 'Wrong way out'], ['doorThrowForward', 'doorThrowBack'], { damage: 1150, forward: [9, 6], back: [-9, 6] }));

applyFx(moves, [
  [/^236236H$/, [{ name: 'door', color: '#7fe9ff', life: 1 }], { name: 'glass', color: '#e8fbff', size: 1.4 }],
  [/^214214H$/, [{ name: 'door', color: '#7fe9ff', to: 'target', life: 1.2 }], null],
  [/^(236|j\.236)/, null, { name: 'shard', color: '#7fe9ff' }],
  [/^214/, null, { name: 'shard', color: '#bff4ff', size: 0.6 }],
  [/^41236/, { name: 'energyBeam', color: '#7fe9ff', size: 0.45 }, null],
  [/^22/, { name: 'door', color: '#7fe9ff', to: 'target' }, null],
  [/^2?T$/, { name: 'door', color: '#7fe9ff', life: 0.6 }, null],
]);

const b = body(H, 21);
export default {
  id: 'tangent', name: 'Tangent', realName: 'Noor Haddad', health: 9800,
  body: { height: H, build: 'slim', mass: 0.92, colors: ['#f4f4f0', '#c8ccd0', '#7fe9ff'] },
  walk: { forward: 3.6, back: 3.4 },
  dash: { forward: [17, 100], back: [19, 105, 7] },
  jump: { prejump: 4, height: 150, frames: 44, forward: 4.4, back: 3.8 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Doorways',
    desc: 'Trait draws a doorway (two at most). Down+Trait steps through one and out of the other. Your shards and bindings that fly into a door come out of the other one, still flying.',
    vars: { doors: 0, doorA: 1, doorB: 2 }, start: { doors: 0, doorA: 0, doorB: 0 }, max: { doors: 2, doorA: 100000, doorB: 100000 },
    params: { secondDoorAhead: 240, doorLife: 600, doorWidth: 60, doorHeight: 150 },
    hits: {
      lastDoor: { at: 1, len: 1, box: [[-80, -100, 160, 200]], damage: 470, chip: 90, guard: 'mid', hitstun: 40, blockstun: 24, hitstop: 14, push: [30, 40], knock: 'hard', launch: [4, 9], juggle: 0, meter: [0, 0], strength: 4 },
    },
    rules: {
      passThrough: ['236', '214', 'j.236', '236236H'],
      _note: 'doorA/doorB hold the door x positions in cm (stage space). Doors last doorLife frames, then fade (doors -1). Her own projectiles (passThrough inputs) whose box enters a door rectangle leave from the other door with the same speed and direction; each projectile passes once. 2T moves her centre to the far door on frame 6 (from the nearer door to the other; with one door, to it) and turns her to face the opponent. Doors cannot be hit and block nothing. Opponent projectiles are not affected. 236236H: its projectile\'s seventh (last) hit uses trait.hits.lastDoor in place of its own hit record (a hard knockdown).',
      bound: { extraHit: { damage: 260, chip: 0, guard: 'mid', hitstun: 14, blockstun: 12, hitstop: 7, push: [0, 0], knock: 'none', launch: [0, 0], juggle: 1, meter: [0, 0], strength: 3, box: [[-16, 94, 32, 32]] } },
    },
  },
  tag: { entry: 'dH', assist: '41236M' },
  lines: {
    intro: ['Measure twice.', 'Every room has another door.', "Hold still. I'm drawing you.", "Mind the step. There isn't one."],
    win: ['Square. Level. Done.', 'You came in the wrong way.'],
    versus: {
      ninefold: "Don't you dare run from me.", bramble_and_burr: 'Every door goes back where it started.', mirrorjack: "Which one's real? Neither. Good.",
      gravel_saint: 'Beautiful masonry. Shame.', the_regent: "A door on every floor. So nobody's stuck.",
    },
    super: ['Every door at once!'],
    source: 'docs/story/fighters/tangent.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  squareCorner: 'Short chop with the edge of the floating set square, which she grips by its corner; elbow stays in.',
  squareThrust: 'Thrusts the set square straight out at chest height, point first, arm locked; rear foot slides.',
  squareSwipe: 'Flat horizontal swipe of the set square from lead side to rear side at shoulder height.',
  squareRise: 'Brings the set square up vertically from hip to above the head, rising on the toes; a right angle drawn in the air.',
  squareRule: 'Long reach: rules a straight line forward with the set square at full arm extension, lunging on the lead leg.',
  squareBackhand: 'Backhand swing of the set square, rear side to lead side, finishing with a turn of the hips.',
  groundLine: 'Crouched, draws a straight line along the floor with the set square at full reach; free hand on the knee.',
  doorEntrance: 'Steps out of a door drawn in the air in front of her, leading with the shoulder; the door folds shut behind.',
  airPanePush: 'In the air, both palms push a flat pane of light forward.',
  airSquareDrop: 'In the air, the set square brought down point first in a vertical chop.',
  airSquareTurn: 'In the air, a quarter turn of the body with the set square swept round at waist height.',
  squareFlick: 'Small quick flick of the set square forward at face height, wrist only.',
  paneRaise: 'Holds a flat pane of light up over her head at an angle, like a skylight; palms up.',
  lowTap: 'Low tap at the shin with the toe; upright body, set square held back.',
  lintelHop: 'Small hop forward, both hands raising a horizontal beam of light overhead, landing with it brought down in front; lands on frame 20.',
  panePair: 'Two quick palm strikes, each pushing a small square pane: lead hand then rear hand.',
  paneShatter: 'Both hands slam together on a pane in front of her; it shatters forward.',
  floorLine: 'Crouched, flicks the set square forward low so a line shoots out along the floor; head watches it.',
  windowShove: 'Draws a tall rectangle in front of her with the set square, then shoves it forward with both palms, stepping in.',
  gableRaise: 'Raises both arms in an inverted V above her head, drawing a sharp roof gable of light.',
  elevationRise: 'Rising palm from the floor to overhead, body straight; a vertical line of light follows the hand.',
  airPaneDrop: 'In the air, holds a pane flat under her feet and rides it down; it breaks on landing.',
  airPaneUp: 'In the air, pushes a flat pane straight up over her head with both palms.',
  paneDraw: 'Rules a tall rectangle in the air with the set square in four sharp strokes, then pushes it forward with an open palm.',
  paneBreak: 'Draws a small square in the air with two quick strokes and taps its centre with the set square: it breaks into shards that fly forward.',
  bindDraw: 'Rules two parallel lines forward with the set square, a sharp flick at the end of each; rear hand closed in a fist.',
  keystoneRise: 'Rises from a crouch drawing an arch with both hands over her head, the set square slotting into its top like a keystone; jumps up through it.',
  thresholdDraw: 'Points the set square at the floor ahead and rules a rectangle there; snaps her fingers to open it.',
  cantileverRule: 'Plants her feet and rules a long straight beam out from her lead hand, arm fully extended, set square at the end of it.',
  airPaneBreak: 'In the air, draws a square below and ahead of her and taps it so it breaks into shards angled down.',
  superEveryDoor: 'Spins the set square round her once, drawing a dozen door frames in the air all over the screen; arms flung wide as they open.',
  superVanishing: 'Points down at a door drawn under their feet, then calmly draws a second door above them and a third at an angle; closes all three with a flick of the wrist.',
  traitDrawDoor: 'Rules a tall door frame in the air beside her with the set square, four clean strokes.',
  traitStepThrough: 'Steps sideways into a door and is gone; reappears stepping out of the other one, already turning to face them.',
  vowTangent: 'Squares her stance, draws a small right angle in the air with two fingers, then pushes it forward with a flat palm.',
  doorThrowForward: 'Grabs their collar, opens a door beside them with the set square and pushes them through it; they fall out of the air in front.',
  doorThrowBack: 'Grabs, steps back through a door behind her and pulls them in; they come out behind her and fall.',
};
