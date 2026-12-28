// Understory (Ngaire Cole): plant controller. Traps: vines, roots, spore beds that burst and that she travels between,
// and pollen that charms. Low, patient, strong lows.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 174;
const moves = baseKit({
  h: H, reach: 1.02, spd: 0, lspd: 3, rec: -1, hs: -1, bs: 0, dmg: 0.95,
  names: {
    c5L: 'Palm brush', f5L: 'Vine flick', '5LL': 'Second vine', '5LLL': 'Root graft',
    c5M: 'Knot elbow', f5M: 'Vine strike', '5MM': 'Vine again', '5MMH': 'Spring up',
    c5H: 'Stump hammer', f5H: 'Cloak swing', '5HH': 'Cloak turn',
    '2L': 'Moss tap', '2LL': 'Moss again', '2M': 'Leaf litter kick', '2MM': 'Loam knee', '2MH': 'Root rise', '2H': 'Undergrowth sweep',
    dL: 'Track step', dM: 'Ranger knee', dH: 'Deadfall shoulder',
    'j.L': 'Seed knee', 'j.LL': 'Seed twice', 'j.M': 'Canopy elbow', 'j.MM': 'Canopy turn', 'j.H': 'Windfall', 'j.HH': 'Second windfall',
    'j.2M': 'Steep descent', 'j.4H': 'Back heel', 'j.6M': 'Spore twirl',
  },
  anims: { f5H: 'cloakSwing', '5HH': 'cloakTurn', '2M': 'lowKickLong', '2H': 'sweepLow', 'j.6M': 'cloakSpinAir' },
  over: {
    '2L': { f: [3, 3, 8], b: [16, 0, 56, 20] },
    '2M': { f: [6, 3, 15], b: [20, 0, 92, 20] },
    '2H': { f: [10, 4, 24], b: [20, 0, 112, 18] },
    f5M: { f: [7, 3, 16], b: [20, 0.55, 84, 26] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '1M'] },
    '2LL': { chain: ['2M', '3M'] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Thorn jab', 'command', '6L', S, [6, 3, 11], [320, 'high', 14, 11], [18, 112, 66, 20], { s: 0 },
  { motion: [[1, 6, 3, 0]], cancel: CS, chain: ['2M'], anim: 'stepJab', tags: ['poke'] }));
add(one('4L', 'Bramble guard', 'command', '4L', S, [5, 4, 12], [300, 'high', 15, 11], [2, 130, 50, 56], { s: 0 },
  { cancel: CS, chain: ['4LL'], anim: 'palmHigh', tags: ['antiair', 'fast'] }));
add(one('4LL', 'Bramble lift', 'command', '4L', S, [6, 3, 14], [300, 'high', 18, 11], [2, 140, 52, 56], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'palmHigh', tags: ['combo'] }));
add(one('3L', 'Root tap', 'command', '3L', C, [5, 2, 10], [260, 'low', 13, 10], [18, 0, 60, 18], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowJab', tags: ['low'] }));
add(one('3LL', 'Root and rise', 'command', '3L', C, [7, 3, 13], [320, 'mid', 16, 11], [14, 56, 56, 44], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(one('6M', 'Falling log', 'command', '6M', S, [19, 3, 14], [650, 'overhead', 18, 14], [14, 90, 60, 80], { s: 1 },
  { motion: [[4, 19, 2, 0]], cancel: ['chain', 'super'], chain: ['6MM'], anim: 'overheadChop', tags: ['overhead'] }));
add(one('6MM', 'Nurse log', 'command', '6M', S, [10, 3, 18], [520, 'mid', 22, 14], [14, 70, 60, 60], { s: 1, knock: 'down', launch: [4, 5] },
  { chainOnly: true, cancel: SP, anim: 'hammerFist', tags: ['combo', 'ender'] }));
add(m('4M', 'Moss pull', 'command', '4M', S, 7, 8, 15,
  [h(8, 2, [14, 60, 54, 50], 300, 'mid', 15, 12, { s: 0, push: [2, 6] }), h(13, 2, [10, 40, 58, 60], 360, 'mid', 19, 14, { s: 1, push: [2, 8] })],
  { cancel: CS, chain: ['6H'], anim: 'pullBack', tags: ['combo'] }));
add(one('3M', 'Belly crawl', 'command', '3M', C, [12, 6, 16], [520, 'low', 20, 13], [10, 0, 66, 20], { s: 1 },
  { motion: [[2, 18, 5, 0]], cancel: CS, chain: ['2H'], anim: 'crawl', tags: ['low', 'lowprofile'], note: 'Frames 2 to 18 use her crouch hurtbox cut to 40 cm tall: high attacks and many projectiles pass over.' }));
add(one('1M', 'Ankle root', 'command', '1M', C, [8, 3, 15], [460, 'low', 18, 13], [12, 0, 72, 16], { s: 1 },
  { cancel: CS, chain: ['2H'], anim: 'lowKick', tags: ['low', 'combo'] }));
add(one('6H', 'Deadwood ram', 'command', '6H', S, [16, 3, 20], [980, 'mid', 26, 16], [16, 70, 72, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[6, 16, 3, 0]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'shoulderCharge', tags: ['wallsplat'] }));
add(one('6HH', 'Deadwood fall', 'command', '6H', S, [12, 4, 22], [700, 'mid', 26, 14], [12, 50, 80, 60], { s: 2, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: ['super'], anim: 'swingWide', tags: ['ender'] }));
add(one('4H', 'Canopy reach', 'command', '4H', S, [9, 5, 21], [820, 'high', 22, 16], [0, 130, 64, 90], { s: 2, launch: [1, 6] },
  { cancel: CS, anim: 'risingPalm', tags: ['antiair'] }));
add(one('3H', 'Sprout', 'command', '3H', C, [10, 3, 24], [780, 'mid', 30, 15], [8, 50, 56, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'uppercutLow', tags: ['launcher'] }));
add(one('1H', 'Mud drag', 'command', '1H', C, [14, 4, 26], [880, 'low', 20, 14], [10, 0, 116, 18], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'sweepSpin', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Rotfall', 'air', 'j.2H', A, [11, 20, 4], [780, 'overhead', 20, 14], [-4, -50, 50, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 12, anim: 'stomp', tags: ['overhead', 'bounce'] }));
add(one('j.8M', 'Canopy catch', 'air', 'j.8M', A, [6, 5, 13], [480, 'mid', 17, 13], [-10, 60, 70, 50], { s: 1 },
  { landing: 5, anim: 'airReachUp', tags: ['airtoair'] }));

// ---------- specials ----------
const drift = (b) => b === 'O'
  ? m('236LM', 'Charm pollen, oath', 'oath', '236LM', S, 12, 2, 20, [], {
    projectile: { spawnAt: 13, speed: 2.5, life: 180, offset: [60, 110], count: 2, spread: 50, box: [[-40, -40, 80, 80]], hp: 1, hitsMax: 2, hitEvery: 20,
      hit: h(1, 1, [-40, -40, 80, 80], 300, 'mid', 24, 16, { s: 3, chip: 30, knock: 'launch', launch: [0, 7], juggle: 1 }) },
    cancel: ['super'], anim: 'pollenPuff', tags: ['projectile', 'slow', 'zone'] })
  : m('236' + b, 'Charm pollen', 'special', '236' + b, S, 14, 2, 22, [], {
    projectile: { spawnAt: 15, speed: { L: 1.5, M: 2, H: 2.5 }[b], life: 150, offset: [60, 110], box: [[-36, -36, 72, 72]], hp: 1, hitsMax: 2, hitEvery: 20,
      hit: h(1, 1, [-36, -36, 72, 72], 300, 'mid', 20, 14, { s: 3, chip: 30 }) },
    cancel: ['super'], anim: 'pollenPuff', tags: ['projectile', 'slow', 'zone'] });
const mycel = (b) => b === 'O'
  ? m('214LM', 'Root snare, oath', 'oath', '214LM', S, 16, 2, 20, [], {
    projectile: { spawnAt: 17, speed: 0, life: 8, offset: [140, 0], count: 3, spread: 70, ground: true, box: [[-30, 0, 60, 90]], hp: 9,
      hit: h(1, 1, [-30, 0, 60, 90], 450, 'low', 26, 16, { s: 3, chip: 40, knock: 'launch', launch: [0, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'handToGround', tags: ['projectile', 'low', 'zone'] })
  : m('214' + b, 'Root snare', 'special', '214' + b, S, 20, 2, 20, [], {
    projectile: { spawnAt: 21, speed: 0, life: 6, offset: [{ L: 120, M: 200, H: 280 }[b], 0], ground: true, box: [[-30, 0, 60, 80]], hp: 9,
      hit: h(1, 1, [-30, 0, 60, 80], 550, 'low', 26, 16, { s: 3, chip: 50, knock: 'launch', launch: [0, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'handToGround', tags: ['projectile', 'low', 'zone'] });
const bracket = (b) => {
  if (b === 'O') return m('623MH', 'Thorn rise, oath', 'oath', '623MH', S, 5, 16, 32,
    [h(6, 3, [6, 0, 60, 60], 450, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 40 }),
     h(11, 3, [6, 50, 60, 70], 450, 'mid', 30, 18, { s: 3, launch: [1, 7], juggle: 0, chip: 40 }),
     h(16, 4, [6, 100, 60, 80], 600, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 60 })],
    { invuln: [[1, 12, 'all']], cancel: ['super'], anim: 'thornRise', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Thorn rise', 'special', '623' + b, S, st, 10, { L: 26, M: 29, H: 32 }[b],
    [h(st + 1, 4, [6, 0, 58, 70], { L: 400, M: 450, H: 500 }[b], 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 1 }),
     h(st + 6, 5, [6, 60, 58, 90], { L: 450, M: 500, H: 550 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1.5, { L: 9, M: 10, H: 11 }[b]], juggle: 1 })],
    { invuln: [[1, { L: 3, M: 5, H: 6 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'thornRise', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
const burrow = (b) => {
  if (b === 'O') return m('22LM', 'Burrow, oath', 'oath', '22LM', S, 22, 4, 18,
    [h(23, 4, [-20, 0, 70, 130], 800, 'mid', 30, 18, { s: 3, chip: 80, knock: 'launch', launch: [2, 10] })],
    { invuln: [[5, 21, 'all']], motion: [[6, 20, 18, 0]], cancel: ['super'], anim: 'burrowRise', tags: ['teleport', 'crossup'], note: 'Emerges behind the opponent if they are within 260 cm.' });
  const st = { L: 22, M: 26, H: 30 }[b];
  return m('22' + b, 'Burrow', 'special', '22' + b, S, st, 4, 20,
    [h(st + 1, 4, [0, 0, 64, 130], 750, 'mid', 30, 18, { s: 3, chip: 70, knock: 'launch', launch: [1, 9] })],
    { invuln: [[5, st - 2, 'all']], motion: [[6, st - 2, { L: 120, M: 200, H: 280 }[b] / (st - 7), 0]], cancel: ['super'], anim: 'burrowRise', tags: ['teleport'] });
};
const frond = (b) => {
  if (b === 'O') return m('41236LM', 'Vine lash, oath', 'oath', '41236LM', S, 12, 12, 20,
    [h(13, 3, [50, 0, 170, 30], 400, 'low', 18, 14, { s: 3, chip: 40 }), h(18, 3, [50, 0, 180, 30], 400, 'low', 20, 16, { s: 3, chip: 40 }),
     h(23, 2, [30, 0, 180, 60], 500, 'mid', 30, 18, { s: 3, chip: 50, knock: 'launch', launch: [-3, 8] })],
    { cancel: ['super'], anim: 'vineLash', tags: ['low', 'long'] });
  const st = { L: 13, M: 15, H: 17 }[b];
  return m('41236' + b, 'Vine lash', 'special', '41236' + b, S, st, 8, 22,
    [h(st + 1, 3, [50, 0, { L: 130, M: 150, H: 170 }[b], 28], 350, 'low', 16, 12, { s: 3, chip: 30 }),
     h(st + 6, 3, [50, 0, { L: 140, M: 160, H: 180 }[b], 28], 400, 'low', 22, 14, { s: 3, chip: 40, knock: 'down', launch: [-1, 4] })],
    { cancel: ['super'], anim: 'vineLash', tags: ['low', 'long'] });
};
const fruit = (b) => {
  if (b === 'O') return m('63214LM', 'Fruiting body, oath', 'oath', '63214LM', S, 10, 6, 22,
    [h(11, 6, [-80, 0, 180, 140], 550, 'mid', 30, 18, { s: 3, chip: 60, knock: 'launch', launch: [2, 9] })],
    { invuln: [[1, 10, 'projectile']], cancel: ['super'], anim: 'sporeBurst', tags: ['trap', 'detonate'], note: 'Bursts every spore bed at once; each burst counts as an oath hit.' });
  const st = { L: 12, M: 14, H: 16 }[b];
  return m('63214' + b, 'Fruiting body', 'special', '63214' + b, S, st, 5, 22,
    [h(st + 1, 5, [-60, 0, { L: 130, M: 150, H: 170 }[b], 130], 450, 'mid', 24, 16, { s: 3, chip: 40, knock: b === 'H' ? 'launch' : 'none', launch: b === 'H' ? [2, 8] : [0, 0], push: [30, 40] })],
    { cancel: ['super'], anim: 'sporeBurst', tags: ['trap', 'detonate'], note: 'Bursts every armed spore bed at once (trait code), and a puff around her.' });
};
for (const [g, f] of [['pollen', drift], ['snare', mycel], ['thorn', bracket], ['burrow', burrow], ['vine', frond], ['fruit', fruit]]) add(...group(g, f));

// ---------- super ----------
add(m('236236H', 'Old growth', 'super', '236236H', S, 9, 30, 34,
  [h(10, 4, [20, 0, 80, 120], 600, 'low', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0], launch: [0, 4] }),
   h(16, 4, [80, 0, 80, 140], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0], launch: [0, 4] }),
   h(22, 4, [140, 0, 80, 160], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0], launch: [0, 4] }),
   h(30, 6, [20, 0, 220, 220], 1200, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [3, 13], juggle: 0, meter: [0, 0] })],
  { invuln: [[1, 12, 'all']], cancel: [], anim: 'superForest', tags: ['super', 'reversal'], note: 'Roots, vines and fungus erupt in a line, then the whole floor lifts. Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Sow', 'trait', 'T', S, 12, 1, 12, [], {
  requires: { var: 'seeds', min: 1, spend: 1 }, cancel: ['special'], anim: 'traitSow', tags: ['trait', 'trap'],
  note: 'Spends a seed: a spore bed takes root 60 cm ahead. It arms after 60 frames.' }));
add(m('2T', 'Walk the roots', 'trait', '2T', C, 10, 14, 10, [], {
  requires: { var: 'beds', min: 1 }, invuln: [[10, 24, 'all']], cancel: [], anim: 'traitRootWalk', tags: ['trait', 'teleport'],
  note: 'Sinks into the moss and rises from the spore bed nearest the opponent, which is used up.' }));

add(vow('Rootbound vow', { startup: 14, box: [12, 60, 60, 70], anim: 'vowGround' }));
add(...throws(['Lie down', 'Leaf litter'], ['throwForward', 'throwBack'], { damage: 1150, forward: [8, 5], back: [-8, 6] }));

const b = body(H, 20, { crouch: 0.48 });
export default {
  id: 'understory', name: 'Understory', realName: 'Ngaire Cole', health: 9800,
  body: { height: H, build: 'wiry', mass: 0.95, colors: ['#4f6a2e', '#5b5a3e', '#b8f04a'] },
  walk: { forward: 3.9, back: 3.6 },
  dash: { forward: [18, 115], back: [20, 100, 8] },
  jump: { prejump: 4, height: 150, frames: 42, forward: 4.6, back: 4.0 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Spore beds',
    desc: 'Sow spore beds on the floor. An armed bed bursts when your opponent stands on it, and you can sink into the moss and rise from any bed. Your pollen charms: for a moment their forward and back swap.',
    vars: { seeds: 0, beds: 1 }, start: { seeds: 2, beds: 0 }, max: { seeds: 3, beds: 3 },
    hits: {
      burst: h(1, 2, [-30, 0, 60, 40], 400, 'low', 26, 16, { s: 1, stop: 7, push: [0, 10], knock: 'launch', launch: [0, 7], juggle: 1, meter: [40, 0] }),
    },
    params: { seedEvery: 300, armFrames: 60, bedLife: 900 },
    rules: {
      maxBeds: 3, sowAhead: 60, bedWidth: 60, emergeRecovery: 10,
      charm: { moves: ['236L', '236M', '236H', '236LM'], frames: 60, swapsLeftRight: true, notWhileBlocking: true },
      bound: { extraHit: { damage: 400, chip: 0, guard: 'low', hitstun: 26, blockstun: 16, hitstop: 7, push: [0, 0], knock: 'launch', launch: [0, 7], juggle: 1, meter: [0, 0], strength: 1, box: [[-30, 0, 60, 30]] } },
    },
  },
  lines: {
    intro: ['Easy now.', 'Mind where you step.', 'The forest was here first.', "You're standing on someone."],
    win: ["Rest. You'll grow back.", 'Slow down. Everything does, in the end.'],
    versus: { kiln: 'Here we go again.', the_curfew: "You can't lock a forest.", svalla: 'Listen first. Then fight.', the_regent: 'You burned my valley. It grew back. So will we.' },
    super: ['Wake up, forest.'],
    source: 'docs/story/fighters/understory.md',
  },
};
