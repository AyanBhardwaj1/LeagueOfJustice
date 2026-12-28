// Breaker Nine (Dev Raman): magnetism master. Zoner: long, slower normals, charge-input specials that throw and pull
// metal, levitation, and magnetic anchors with a field line between them.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 188;
const moves = baseKit({
  h: H, reach: 1.12, spd: 1, lspd: 4, rec: 1, hs: 1, bs: 0, dmg: 0.95,
  names: {
    c5L: 'Iron jab', f5L: 'Rod poke', '5LL': 'Second poke', '5LLL': 'Repel palm',
    c5M: 'Plated elbow', f5M: 'Rod reach', '5MM': 'Rod again', '5MMH': 'Uplift',
    c5H: 'Girder hammer', f5H: 'Girder swing', '5HH': 'Scrap swing',
    '2L': 'Rivet tap', '2LL': 'Rivet again', '2M': 'Low rod', '2MM': 'Flux knee', '2MH': 'Upward pull', '2H': 'Filings sweep',
    dL: 'Glide step', dM: 'Glide knee', dH: 'Plate shoulder',
    'j.L': 'Static knee', 'j.LL': 'Static twice', 'j.M': 'Hover elbow', 'j.MM': 'Hover turn', 'j.H': 'Iron drop', 'j.HH': 'Iron drop twice',
    'j.2M': 'Lodestone knee', 'j.4H': 'Back plate', 'j.6M': 'Orbiting scrap',
  },
  anims: { f5L: 'rodPoke', f5M: 'rodReach', f5H: 'girderSwing', '5HH': 'scrapSwing', 'j.6M': 'airScrapOrbit' },
  over: {
    f5L: { b: [18, 0.66, 70, 16] },
    f5M: { f: [8, 3, 16], b: [20, 0.6, 100, 18] },
    f5H: { f: [12, 4, 21], b: [20, 0.55, 112, 40] },
    '2M': { f: [7, 3, 16], b: [20, 0, 92, 22] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '4M'] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Bolt flick', 'command', '6L', S, [8, 2, 12], [360, 'high', 15, 12], [20, 125, 86, 16], { s: 0 },
  { cancel: ['chain', 'special', 'super'], chain: ['6LL'], anim: 'boltFlick', tags: ['poke'] }));
add(one('6LL', 'Bolt flick twice', 'command', '6L', S, [8, 2, 14], [340, 'mid', 17, 12], [20, 110, 86, 20], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'boltFlick', tags: ['combo'] }));
add(one('4L', 'Rod up', 'command', '4L', S, [6, 4, 12], [320, 'high', 15, 11], [0, 150, 60, 70], { s: 0 },
  { cancel: CS, anim: 'rodUp', tags: ['antiair'] }));
add(one('3L', 'Low rivet', 'command', '3L', C, [6, 2, 11], [270, 'low', 13, 10], [18, 0, 62, 20], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(one('3LL', 'Rivet and rise', 'command', '3L', C, [8, 3, 13], [320, 'mid', 16, 11], [14, 60, 56, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(one('6M', 'Falling girder', 'command', '6M', S, [21, 3, 14], [680, 'overhead', 18, 14], [16, 100, 70, 90], { s: 1 },
  { motion: [[4, 21, 1.5, 0]], cancel: ['special', 'super'], anim: 'girderDrop', tags: ['overhead'] }));
add(m('4M', 'North and south', 'command', '4M', S, 7, 9, 15,
  [h(8, 3, [16, 100, 66, 30], 300, 'mid', 15, 12, { s: 0 }), h(13, 3, [16, 94, 72, 30], 350, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'doubleHook', tags: ['combo'] }));
add(one('4MM', 'Snap together', 'command', '4M', S, [9, 3, 18], [450, 'mid', 22, 12], [14, 90, 66, 40], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'pullBack', tags: ['combo', 'ender'] }));
add(one('3M', 'Long rod low', 'command', '3M', C, [10, 3, 18], [520, 'low', 20, 14], [26, 0, 124, 18], { s: 1 },
  { cancel: ['special', 'super'], anim: 'rodLow', tags: ['low', 'poke'] }));
add(one('6H', 'Plate ram', 'command', '6H', S, [17, 3, 21], [1000, 'mid', 26, 16], [16, 80, 76, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[6, 17, 3, 0]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'shoulderCharge', tags: ['wallsplat'] }));
add(one('6HH', 'Plate fold', 'command', '6H', S, [12, 4, 22], [700, 'mid', 26, 14], [12, 60, 86, 60], { s: 2, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: ['super'], anim: 'girderSwing', tags: ['ender'] }));
add(one('4H', 'Hoist', 'command', '4H', S, [10, 5, 21], [850, 'high', 22, 16], [-10, 140, 90, 80], { s: 2, launch: [1, 6] },
  { cancel: CS, chain: ['4HH'], anim: 'hoist', tags: ['antiair'] }));
add(one('4HH', 'Hoist higher', 'command', '4H', S, [11, 3, 24], [650, 'high', 26, 14], [-10, 150, 90, 80], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'hoist', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Levitate up', 'command', '3H', S, [11, 3, 25], [780, 'mid', 30, 15], [8, 70, 60, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'levitateUppercut', tags: ['launcher'] }));
add(one('1H', 'Scrap drag', 'command', '1H', C, [16, 4, 27], [880, 'low', 20, 14], [12, 0, 130, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'sweepSpin', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Magnet drop', 'air', 'j.2H', A, [12, 20, 4], [800, 'overhead', 20, 14], [-4, -50, 56, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 14, anim: 'stomp', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Overhead girder', 'air', 'j.8H', A, [9, 5, 15], [700, 'mid', 19, 14], [-20, 60, 100, 50], { s: 2 },
  { landing: 6, anim: 'airGirder', tags: ['airtoair'] }));

// ---------- specials ----------
const shot = (b) => b === 'O'
  ? m('[4]6LM', 'Rail shot, oath', 'oath', '[4]6LM', S, 9, 2, 20, [], {
    projectile: { spawnAt: 10, speed: 14, life: 60, offset: [60, 110], box: [[-60, -7, 120, 14]], hp: 2, hitsMax: 2, hitEvery: 6,
      hit: h(1, 1, [-60, -7, 120, 14], 500, 'mid', 26, 18, { s: 3, chip: 60, knock: 'launch', launch: [3, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'railShot', tags: ['projectile', 'charge'] })
  : m('[4]6' + b, 'Rail shot', 'special', '[4]6' + b, S, 11, 2, 22, [], {
    projectile: { spawnAt: 12, speed: { L: 9, M: 12, H: 15 }[b], life: 60, offset: [60, 110], box: [[-50, -6, 100, 12]], hp: 1,
      hit: h(1, 1, [-50, -6, 100, 12], 650, 'mid', 24, 18, { s: 3, chip: 70 }) },
    cancel: ['super'], anim: 'railShot', tags: ['projectile', 'charge'] });
const uplink = (b) => {
  if (b === 'O') return m('[2]8LM', 'Lift field, oath', 'oath', '[2]8LM', S, 5, 14, 32,
    [h(6, 6, [-10, 90, 70, 170], 600, 'mid', 30, 18, { s: 3, launch: [0, 7], juggle: 0, chip: 60 }),
     h(14, 6, [-10, 90, 70, 200], 700, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [1, 12], juggle: 0, chip: 70 })],
    { invuln: [[1, 10, 'all']], cancel: ['super'], anim: 'liftField', tags: ['reversal', 'antiair', 'charge'] });
  const st = { L: 5, M: 6, H: 7 }[b];
  return m('[2]8' + b, 'Lift field', 'special', '[2]8' + b, S, st, 8, { L: 26, M: 29, H: 32 }[b],
    [h(st + 1, 8, [-10, 90, 66, 180], { L: 850, M: 950, H: 1050 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 3, M: 5, H: 6 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'liftField', tags: b === 'L' ? ['antiair', 'charge'] : ['reversal', 'antiair', 'charge'] });
};
const span = (b) => {
  if (b === 'O') return m('236LM', 'Field line, oath', 'oath', '236LM', S, 12, 6, 22,
    [h(13, 3, [20, 120, 280, 14], 450, 'high', 22, 16, { s: 3, chip: 50 }), h(16, 3, [20, 4, 280, 16], 500, 'low', 26, 18, { s: 3, chip: 50, knock: 'down', launch: [2, 4] })],
    { cancel: ['super'], anim: 'fieldLine', tags: ['long', 'zone'] });
  const st = { L: 13, M: 14, H: 15 }[b];
  const box = { L: [20, 130, 260, 12], M: [20, 100, 260, 12], H: [20, 4, 260, 14] }[b];
  return m('236' + b, 'Field line', 'special', '236' + b, S, st, 3, 24,
    [h(st + 1, 3, box, 600, { L: 'high', M: 'mid', H: 'low' }[b], 22, 14, { s: 3, chip: 60, push: [10, 14] })],
    { cancel: ['super'], anim: 'fieldLine', tags: ['long', 'zone'], note: 'Reaches to his nearest anchor ahead when one stands within 400 cm (trait code stretches the box).' });
};
const flash = (b) => b === 'O'
  ? m('22LM', 'Polarity burst, oath', 'oath', '22LM', S, 10, 2, 20, [], {
    projectile: { spawnAt: 11, speed: 0, life: 8, offset: [0, 0], box: [[-70, 0, 140, 160]], hp: 9, hitsMax: 2, hitEvery: 4, both: true,
      hit: h(1, 1, [-70, 0, 140, 160], 450, 'mid', 30, 18, { s: 3, chip: 50, knock: 'launch', launch: [0, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'polarityBurst', tags: ['projectile', 'zone'], note: 'Bursts at every anchor and around himself.' })
  : m('22' + b, 'Polarity burst', 'special', '22' + b, S, { L: 10, M: 14, H: 18 }[b], 2, 20, [], {
    projectile: { spawnAt: { L: 11, M: 15, H: 19 }[b], speed: 0, life: 6, offset: [0, 0], box: [[-{ L: 50, M: 60, H: 70 }[b], 0, { L: 100, M: 120, H: 140 }[b], 150]], hp: 9,
      hit: h(1, 1, [-60, 0, 120, 150], 550, 'mid', 22, 16, { s: 3, chip: 60, knock: b === 'L' ? 'none' : 'launch', launch: b === 'L' ? [0, 0] : [0, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'polarityBurst', tags: ['projectile', 'zone'], note: 'Bursts at the anchor nearest the opponent; with no anchor, around himself.' });
const stepdown = (b) => {
  if (b === 'O') return m('214LM', 'Float back, oath', 'oath', '214LM', S, 16, 4, 14,
    [h(17, 4, [10, 0, 70, 120], 750, 'overhead', 24, 16, { s: 3, chip: 70, knock: 'bounce', launch: [1, -7] })],
    { invuln: [[1, 12, 'strike']], motion: [[2, 9, -9, 8], [10, 17, 6, -8]], cancel: ['super'], anim: 'floatDrop', tags: ['escape', 'overhead', 'bounce'] });
  const hit = { L: [12, 0, 70, 22, 'low', 300, 14, 10], M: [12, 60, 66, 50, 'mid', 400, 16, 12], H: [10, 40, 70, 90, 'overhead', 600, 18, 14] }[b];
  const st = { L: 14, M: 16, H: 20 }[b];
  return m('214' + b, 'Float back', 'special', '214' + b, S, st, 3, { L: 12, M: 14, H: 16 }[b],
    [h(st + 1, 3, hit.slice(0, 4), hit[5], hit[4], hit[6], hit[7], { s: 3, chip: 30 })],
    { motion: b === 'H' ? [[2, 9, -5, 8], [10, 17, -5, -8]] : [[2, st - 2, { L: -10, M: -8, H: -5 }[b], 0]], invuln: [[2, 8, 'projectile']], cancel: ['super'], anim: b === 'H' ? 'floatDrop' : 'floatBack', tags: ['escape'] });
};
const circuit = (b) => {
  if (b === 'O') return m('623MH', 'Repel, oath', 'oath', '623MH', S, 4, 12, 32,
    [h(5, 4, [-60, 0, 150, 170], 550, 'mid', 30, 18, { s: 3, launch: [3, 6], juggle: 0, chip: 50, push: [40, 50] }),
     h(12, 4, [-70, 0, 170, 190], 700, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [5, 10], juggle: 0, chip: 70 })],
    { invuln: [[1, 12, 'all']], cancel: ['super'], anim: 'repelBurst', tags: ['reversal'] });
  const st = { L: 5, M: 6, H: 7 }[b];
  return m('623' + b, 'Repel', 'special', '623' + b, S, st, 5, { L: 30, M: 33, H: 36 }[b],
    [h(st + 1, 5, [-60, 0, 150, 170], { L: 700, M: 800, H: 900 }[b], 'mid', 32, 18, { s: 3, knock: 'launch', launch: [5, { L: 7, M: 8, H: 9 }[b]], juggle: 2, push: [40, 50] })],
    { invuln: [[1, { L: 5, M: 6, H: 7 }[b], b === 'L' ? 'strike' : 'all']], cancel: ['super'], anim: 'repelBurst', tags: ['reversal'] });
};
for (const [g, f] of [['rail', shot], ['lift', uplink], ['field', span], ['polarity', flash], ['float', stepdown], ['repel', circuit]]) add(...group(g, f));

// ---------- super ----------
{
  const hits = [];
  for (let i = 0; i < 5; i++) hits.push(h(10 + i * 5, 3, [20, 60, 640, 70], 450, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0], push: [2, 4] }));
  hits.push(h(36, 4, [20, 0, 640, 200], 1100, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [5, 11], juggle: 0, meter: [0, 0] }));
  add(m('236236H', 'Scrapstorm', 'super', '236236H', S, 9, 31, 36, hits,
    { invuln: [[1, 12, 'all']], cancel: [], anim: 'superScrapstorm', tags: ['super', 'reversal', 'fullscreen'], note: 'Every scrap of metal in the stage tears loose and sweeps across it five times, then slams down. Super flash 40 frames before frame 1.' }));
}

// ---------- trait ----------
add(m('T', 'Drop an anchor', 'trait', 'T', S, 14, 1, 14, [], {
  cancel: [], anim: 'traitAnchor', tags: ['trait', 'zone'],
  note: 'Drives a magnetic anchor into the floor 100 cm ahead (at most 2; a third pulls up the oldest).' }));
add(m('2T', 'Build the field', 'trait', '2T', C, 6, 60, 10, [], {
  hold: true, cancel: ['special'], anim: 'traitField', tags: ['trait'],
  note: 'Hold: charge rises 8 per frame while held; scrap lifts off the floor around him.' }));

add(vow('Lodestone vow', { startup: 15, box: [14, 100, 70, 60], anim: 'vowLodestone' }));
add(...throws(['Pinned', 'Reverse polarity'], ['throwForward', 'throwBack'], { damage: 1150, forward: [10, 6], back: [-9, 6] }));

const b = body(H, 22);
export default {
  id: 'breaker_nine', name: 'Breaker Nine', realName: 'Dev Raman', health: 10000,
  body: { height: H, build: 'rangy', mass: 1.0, colors: ['#1d1d1f', '#f2c200', '#3a7bff'] },
  walk: { forward: 3.5, back: 3.3 },
  dash: { forward: [22, 105], back: [20, 110, 7] },
  jump: { prejump: 5, height: 145, frames: 46, forward: 4.0, back: 3.8 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Field lines',
    desc: 'Drive magnetic anchors into the floor and build charge. While charged, a field line runs along the floor between your anchors, or from you to your anchor: step on it and it bites. Rail shots that pass an anchor speed up.',
    vars: { charge: 0, anchors: 1 }, start: { charge: 300, anchors: 0 }, max: { charge: 1000, anchors: 2 },
    hits: {
      line: h(1, 1, [-10, 0, 20, 30], 250, 'low', 18, 12, { s: 0, stop: 5, push: [6, 8], juggle: 1, meter: [30, 0] }),
    },
    params: { bankPerFrame: 8, liveDrain: 2, contactCost: 150, liveMin: 100 },
    rules: {
      maxAnchors: 2, anchorAhead: 100, anchorBox: [-10, 0, 20, 120], anchorHp: 1, soloReach: 400, lineHeight: 30, rehitFrames: 40,
      shotStepUp: { speedPercent: 125, extraHits: 1 },
      bound: { extraHit: { damage: 250, chip: 0, guard: 'low', hitstun: 18, blockstun: 12, hitstop: 5, push: [0, 0], knock: 'none', launch: [0, 0], juggle: 1, meter: [0, 0], strength: 0, box: [[-200, 0, 400, 30]] } },
    },
  },
  lines: {
    intro: ['Stand clear of the line, please.', "Safety briefing. You're in danger.", 'This is going to be a shock. To you.', "Live line. Don't touch."],
    win: ["Power's back on. You're welcome.", 'Watt did you expect?'],
    versus: { redline: 'Bea. Get off my pylon.', ninefold: "Let's talk wavelengths. After.", the_regent: "You're not on the grid, pal. You're off it." },
    super: ['Stand clear! Rolling blackout!'],
    source: 'docs/story/fighters/breaker_nine.md',
  },
};
