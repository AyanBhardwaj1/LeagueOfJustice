// Velvet Hammer (Dolores Quinn): retired middleweight champion with her father's steam-piston pile maul and the storm in
// it. A counter-puncher: guard up, slip, counter. With the maul in hand her heavies are long, slow maul swings; thrown
// (it flies like a squall and always comes home), she fights with her fists: four normals switch to quick boxing
// versions until it is back. Claret-violet lightning; she rides a stroke of it when she must (she hates it).
import { h, m, one, group, applyFx } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 172;
const IN = { var: 'maul', min: 1 }, OUT = { var: 'maul', max: 0 };
const moves = baseKit({
  h: H, reach: 1.06, spd: -1, lspd: 3, rec: 0, hs: 1, bs: 0, dmg: 0.94,
  names: {
    c5L: 'Guard-up jab', f5L: 'Stepping jab', '5LL': 'Double jab', '5LLL': 'Triple jab',
    c5M: 'Inside elbow', f5M: 'Maul push', '5MM': 'Short hook', '5MMH': 'Rising uppercut',
    c5H: 'Head-down maul', f5H: 'Long maul', '5HH': 'Maul back across',
    '2L': 'Body jab', '2LL': 'Body jab again', '2M': 'Boot to the shin', '2MM': 'Rising hook', '2MH': 'Uppercut off the floor', '2H': 'Maul sweep',
    dL: 'Stepping-in jab', dM: 'Stepping-in hook', dH: 'Out of the corner',
    'j.L': 'Air jab', 'j.LL': 'Air jab twice', 'j.M': 'Air hook', 'j.MM': 'Air hook twice', 'j.H': 'Hammer fist from above', 'j.HH': 'Hammer fist again',
    'j.2M': 'Knee off the top rope', 'j.4H': 'Back elbow in the air', 'j.6M': 'Turning hook',
  },
  anims: { '5LLL': 'tripleJab', f5M: 'maulPush', '5MM': 'shortHook', '5MMH': 'boxerUppercut', c5H: 'maulOverhead', f5H: 'maulLong', '5HH': 'maulBackhand', '2M': 'shinKick', '2MM': 'risingHook', '2MH': 'boxerUppercut', '2H': 'maulSweep', dH: 'cornerRush', 'j.H': 'airHammerFist', 'j.HH': 'airHammerFist', 'j.4H': 'airBackElbow', 'j.6M': 'airTurnHook' },
  over: {
    f5M: { requires: IN, b: [22, 0.6, 92, 26] },
    c5H: { requires: IN },
    '5HH': { requires: IN },
    f5H: { requires: IN, f: [12, 5, 21], b: [30, 0.52, 120, 50] },
    '2H': { requires: IN, b: [24, 0, 116, 24] },
  },
});
// fists: the same buttons while the maul is away (stance twins; chains list both)
const FIST = { f5M: 'f5M.f', c5H: 'c5H.f', '5HH': '5HH.f', f5H: 'f5H.f', '2H': '2H.f' };
for (const mv of moves) mv.chain = [...new Set((mv.chain || []).flatMap((c) => (FIST[c] ? [c, FIST[c]] : [c])))];
const c5Hclose = moves.find((x) => x.id === 'c5H').closeWithin;
moves.push(
  m('f5M.f', 'Slip and cross', 'normal', '5M', S, 5, 3, 15, [h(6, 3, [18, 100, 74, 22], 480, 'mid', 19, 15, { s: 1, push: [16, 18] })],
    { requires: OUT, cancel: CS, chain: ['5MM', 'f5H', 'f5H.f', '2H', '2H.f'], anim: 'slipCross', tags: ['poke', 'fists'] }),
  m('c5H.f', 'Liver shot', 'normal', '5H', S, 6, 3, 20, [h(7, 3, [12, 70, 60, 50], 700, 'mid', 24, 18, { s: 2 })],
    { closeWithin: c5Hclose, requires: OUT, cancel: CS, chain: ['5HH.f'], anim: 'liverShot', tags: ['combo', 'fists'] }),
  m('5HH.f', 'Hook to the head', 'normal', '5H', S, 9, 3, 18, [h(10, 3, [14, 110, 70, 40], 620, 'mid', 22, 14, { s: 2, knock: 'down', launch: [5, 5] })],
    { chainOnly: true, requires: OUT, cancel: SP, anim: 'bigHook', tags: ['combo', 'ender', 'fists'] }),
  m('f5H.f', 'Overhand right', 'normal', '5H', S, 9, 3, 21, [h(10, 3, [20, 110, 80, 40], 780, 'mid', 24, 17, { s: 2, push: [22, 26] })],
    { requires: OUT, cancel: SP, anim: 'overhandRight', tags: ['poke', 'fists'] }),
  m('2H.f', 'Crouching hook', 'normal', '2H', C, 7, 3, 20, [h(8, 3, [16, 40, 70, 50], 720, 'mid', 20, 15, { s: 2, knock: 'down', launch: [4, 5] })],
    { requires: OUT, cancel: SP, anim: 'crouchHook', tags: ['knockdown', 'fists'] }),
);
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Stiff jab', 'command', '6L', S, [6, 3, 12], [320, 'high', 15, 12], [22, 130, 76, 24], { s: 0 },
  { cancel: CS, chain: ['6LL'], anim: 'stiffJab', tags: ['poke'] }));
add(one('6LL', 'Jab and cross', 'command', '6L', S, [8, 3, 13], [360, 'mid', 18, 12], [18, 110, 76, 30], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'slipCross', tags: ['combo'] }));
add(one('4L', 'Lean-back jab', 'command', '4L', S, [5, 4, 13], [300, 'high', 14, 11], [-6, 140, 74, 60], { s: 0 },
  { motion: [[1, 5, -3, 0]], cancel: CS, anim: 'leanBackJab', tags: ['antiair'] }));
add(one('3L', 'Toe tap with the head', 'command', '3L', C, [6, 3, 12], [280, 'low', 13, 10], [20, 0, 70, 20], { s: 0 },
  { requires: IN, cancel: CS, chain: ['3LL'], anim: 'maulToeTap', tags: ['low'] }));
add(one('3LL', 'Tap and lift', 'command', '3L', C, [9, 3, 14], [320, 'mid', 16, 11], [14, 60, 64, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'haftRise', tags: ['combo'] }));
add(one('6M', 'Over the top', 'command', '6M', S, [18, 3, 15], [620, 'overhead', 18, 14], [14, 50, 76, 110], { s: 1 },
  { motion: [[2, 10, 2, 0]], cancel: SP, anim: 'overTheTop', tags: ['overhead'], note: 'A looping overhand right that comes down over the guard: an overhead from her feet.' }));
add(m('4M', 'One-two', 'command', '4M', S, 5, 9, 14,
  [h(6, 3, [16, 120, 64, 30], 300, 'high', 15, 12, { s: 0 }), h(11, 3, [16, 110, 74, 30], 360, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'oneTwo', tags: ['combo'] }));
add(one('4MM', 'And the hook', 'command', '4M', S, [9, 3, 18], [460, 'mid', 21, 12], [16, 100, 74, 40], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'bigHook', tags: ['combo', 'ender'] }));
add(one('3M', 'Haft along the floor', 'command', '3M', C, [10, 3, 18], [540, 'low', 18, 14], [22, 0, 116, 22], { s: 1, knock: 'down', launch: [1, 4] },
  { requires: IN, cancel: SP, anim: 'maulSweep', tags: ['low', 'knockdown'] }));
add(one('6H', 'Piston drive', 'command', '6H', S, [16, 4, 22], [1000, 'mid', 26, 16], [18, 70, 90, 80], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { requires: IN, armor: [[6, 16, 1]], motion: [[4, 16, 3, 0]], cancel: SP, anim: 'pistonDrive', tags: ['wallsplat', 'armor'],
    note: 'The maul head driven forward and the piston fires on contact.' }));
add(one('4H', 'Elbow up', 'command', '4H', S, [9, 5, 21], [800, 'high', 22, 16], [-16, 150, 90, 70], { s: 2, launch: [1, 6] },
  { invuln: [[3, 12, 'projectile']], cancel: CS, chain: ['4HH'], anim: 'risingElbow', tags: ['antiair'] }));
add(one('4HH', 'And the other elbow', 'command', '4H', S, [11, 3, 24], [620, 'high', 26, 14], [-16, 170, 90, 70], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'risingElbow', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Uppercut from the stool', 'command', '3H', S, [10, 3, 24], [780, 'mid', 30, 15], [8, 70, 56, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'boxerUppercut', tags: ['launcher'] }));
add(one('1H', 'Low maul swing', 'command', '1H', C, [15, 4, 26], [880, 'low', 20, 14], [12, 0, 128, 22], { s: 2, knock: 'hard', launch: [2, 2] },
  { requires: IN, cancel: ['super'], anim: 'maulSweep', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Both fists down', 'air', 'j.2H', A, [11, 20, 4], [820, 'overhead', 20, 14], [-10, -50, 74, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 13, anim: 'airDoubleFist', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Upward hook', 'air', 'j.8H', A, [8, 5, 15], [720, 'mid', 19, 14], [-20, 70, 96, 60], { s: 2 },
  { landing: 6, anim: 'airUpwardHook', tags: ['airtoair'] }));

// ---------- specials ----------
// 236: Maul throw: "Go on!" It flies like a squall and always comes home.
const toss = (b) => {
  if (b === 'O') return m('236LM', 'Squall throw, oath', 'oath', '236LM', S, 11, 2, 22, [], {
    requires: { ...IN, spend: 1 },
    projectile: { spawnAt: 12, speed: 7, life: 90, offset: [30, 110], box: [[-34, -34, 68, 68]], hp: 3, hitsMax: 3, hitEvery: 3,
      hit: h(1, 1, [-34, -34, 68, 68], 380, 'mid', 26, 18, { s: 3, chip: 50, push: [6, 6], juggle: 1 }) },
    cancel: ['super'], anim: 'maulThrow', tags: ['projectile', 'maul'], note: 'Thrown with the storm in it, slower and heavier: it grinds along with them for three hits, then comes home.' });
  return m('236' + b, 'Squall throw', 'special', '236' + b, S, { L: 12, M: 13, H: 14 }[b], 2, { L: 21, M: 22, H: 23 }[b], [], {
    requires: { ...IN, spend: 1 },
    projectile: { spawnAt: { L: 13, M: 14, H: 15 }[b], speed: { L: 9, M: 11, H: 13 }[b], life: { L: 26, M: 32, H: 40 }[b], offset: [50, 110], box: [[-32, -32, 64, 64]], hp: 2,
      hit: h(1, 1, [-32, -32, 64, 64], 650, 'mid', 24, 18, { s: 3, chip: 70 }) },
    cancel: ['super'], anim: 'maulThrow', tags: ['projectile', 'maul'],
    note: `The maul flies about ${{ L: 230, M: 350, H: 520 }[b]} cm end over end, then comes home (it can hit on the way back). Until it is back she fights with her fists.` });
};
// 214: Thunderclap: she points and the storm answers: a bolt out of the sky at a distance.
const clap = (b) => {
  if (b === 'O') return m('214LM', 'Thunderclap, oath', 'oath', '214LM', S, 16, 8, 20,
    [h(17, 3, [60, 0, 120, 300], 450, 'mid', 24, 16, { s: 3, chip: 60, push: [0, 0] }), h(22, 3, [160, 0, 120, 300], 600, 'mid', 30, 16, { s: 3, chip: 70, knock: 'launch', launch: [1, 10], juggle: 1 })],
    { cancel: ['super'], anim: 'thunderclapPoint', tags: ['antiair', 'zoning'], note: 'Two bolts, near then far; the second launches.' });
  const x = { L: 100, M: 180, H: 260 }[b];
  return m('214' + b, 'Thunderclap', 'special', '214' + b, S, { L: 17, M: 19, H: 21 }[b], 4, 20,
    [h({ L: 18, M: 20, H: 22 }[b], 4, [x, 0, 70, 300], 600, 'mid', 24, 16, { s: 3, chip: 60, push: [0, 0], knock: b === 'H' ? 'launch' : 'none', launch: b === 'H' ? [1, 8] : [0, 0], juggle: 1 })],
    { cancel: ['super'], anim: 'thunderclapPoint', tags: ['antiair', 'zoning'], note: `A bolt from the sky ${x} to ${x + 70} cm out, floor to 3 m: it catches jumpers too.` });
};
// 623: Storm uppercut: the counter-puncher's answer, lightning up the arm (with or without the maul).
const upper = (b) => {
  if (b === 'O') return m('623MH', 'Storm uppercut, oath', 'oath', '623MH', S, 4, 12, 32,
    [h(5, 4, [0, 60, 70, 130], 500, 'mid', 30, 18, { s: 3, chip: 50, launch: [1, 6], juggle: 0 }),
     h(11, 5, [0, 110, 70, 160], 700, 'mid', 40, 18, { s: 3, chip: 70, knock: 'launch', launch: [1, 12], juggle: 0 })],
    { invuln: [[1, 11, 'all']], motion: [[5, 15, 1, 7], [16, 26, 0, -7]], followOnHit: true, cancel: ['super'], anim: 'stormUppercut', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Storm uppercut', 'special', '623' + b, S, st, 5, { L: 28, M: 32, H: 36 }[b],
    [h(st + 1, 5, [0, 70, 70, 150], { L: 750, M: 850, H: 950 }[b], 'mid', 34, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 4, M: 6, H: 7 }[b], b === 'L' ? 'strike' : 'all']], motion: [[st + 1, st + 5, 0, 6], [st + 6, st + 10, 0, -6]], cancel: ['super'], anim: 'stormUppercut', tags: ['reversal', 'antiair'] });
};
// 22: Rolling thunder: the maul slammed into the quay; thunder rolls along the floor.
const roll = (b) => {
  if (b === 'O') return m('22LM', 'Rolling thunder, oath', 'oath', '22LM', S, 14, 2, 22, [], {
    requires: IN, armor: [[1, 14, 1]],
    projectile: { spawnAt: 15, speed: 8, life: 50, offset: [50, 0], box: [[-30, 0, 60, 50]], hp: 3, ground: true, hitsMax: 2, hitEvery: 8,
      hit: h(1, 1, [-30, 0, 60, 50], 400, 'low', 24, 16, { s: 3, chip: 50, knock: 'launch', launch: [1, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'maulSlam', tags: ['projectile', 'low', 'armor', 'maul'] });
  return m('22' + b, 'Rolling thunder', 'special', '22' + b, S, 16, 2, 24, [], {
    requires: IN,
    projectile: { spawnAt: 17, speed: { L: 5, M: 6.5, H: 8 }[b], life: 50, offset: [50, 0], box: [[-30, 0, 60, 40]], hp: 2, ground: true,
      hit: h(1, 1, [-30, 0, 60, 40], 550, 'low', 22, 14, { s: 3, chip: 50, knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [2, 4] : [0, 0], juggle: 1 }) },
    cancel: ['super'], anim: 'maulSlam', tags: ['projectile', 'low', 'maul'], note: 'Thunder rolling along the floor (low).' });
};
// j.214: Thunder dive: from a jump she comes down on a lightning stroke, fist or maul first.
const dive = (b) => {
  if (b === 'O') return m('j.214LM', 'Thunder dive, oath', 'oath', 'j.214LM', A, 6, 20, 4,
    [h(7, 20, [0, -60, 70, 80], 750, 'overhead', 26, 18, { s: 3, chip: 70, knock: 'bounce', launch: [0, -7], juggle: 1 })],
    { invuln: [[1, 8, 'projectile']], motion: [[3, 26, 10, -14]], until: 'land', landing: 12, cancel: ['super'], anim: 'thunderDive', tags: ['air', 'overhead', 'bounce'] });
  return m('j.214' + b, 'Thunder dive', 'special', 'j.214' + b, A, 7, 20, 4,
    [h(8, 20, [0, -60, 66, 80], { L: 600, M: 650, H: 700 }[b], 'overhead', 22, 16, { s: 3, chip: 60, knock: b === 'H' ? 'bounce' : 'none', launch: b === 'H' ? [0, -6] : [0, 0], juggle: 1 })],
    { motion: [[3, 27, { L: 5, M: 8, H: 11 }[b], -14]], until: 'land', landing: { L: 14, M: 15, H: 16 }[b], cancel: ['super'], anim: 'thunderDive', tags: ['air', 'overhead'],
      note: `Comes straight down on a lightning stroke at a ${{ L: 'steep', M: 'medium', H: 'shallow' }[b]} angle.` });
};
// 41236: Storm rush: guard up, she slips forward through shots into a hook.
const rush = (b) => {
  if (b === 'O') return m('41236LM', 'Storm rush, oath', 'oath', '41236LM', S, 12, 10, 20,
    [h(13, 3, [10, 60, 70, 90], 450, 'mid', 22, 16, { s: 3, chip: 50, push: [0, 0] }), h(18, 4, [10, 60, 74, 90], 650, 'mid', 30, 18, { s: 3, chip: 70, knock: 'wallsplat', launch: [9, 3] })],
    { invuln: [[1, 14, 'projectile']], armor: [[1, 12, 1]], motion: [[2, 14, 9, 0]], cancel: ['super'], anim: 'stormRush', tags: ['wallsplat', 'antizone'] });
  const st = { L: 12, M: 14, H: 16 }[b];
  return m('41236' + b, 'Storm rush', 'special', '41236' + b, S, st, 4, { L: 20, M: 22, H: 24 }[b],
    [h(st + 1, 4, [10, 60, 70, 90], { L: 750, M: 850, H: 950 }[b], 'mid', 22, 16, { s: 3, chip: 80, push: [26, 32], knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [6, 5] : [0, 0] })],
    { invuln: [[1, st, 'projectile']], motion: [[2, st + 1, { L: 6, M: 7, H: 8 }[b], 0]], cancel: ['super'], anim: 'stormRush', tags: b === 'H' ? ['antizone', 'knockdown'] : ['antizone'] });
};
// rush first: the first ground special must work with or without the maul (qa cancels the fist normals into it)
for (const [g, f] of [['rush', rush], ['clap', clap], ['upper', upper], ['toss', toss], ['roll', roll], ['dive', dive]]) add(...group(g, f));

// ---------- supers ----------
{
  const hits = [h(8, 3, [10, 60, 80, 100], 450, 'mid', 60, 26, { s: 4, chip: 100, juggle: 0, meter: [0, 0] })];
  for (let i = 0; i < 6; i++) hits.push(h(14 + i * 4, 2, [-40, 0, 160, 220], 150 + i * 40, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(42, 2, [-40, 0, 160, 220], 1500, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [8, 10], juggle: 0, meter: [0, 0] }));
  add(m('236236H', 'Last round', 'super', '236236H', S, 7, 37, 26, hits,
    { invuln: [[1, 9, 'all']], motion: [[2, 8, 8, 0]], followOnHit: true, cancel: [], anim: 'superLastRound', tags: ['super'],
      note: 'A stepping jab (frame 8). If it lands: the old combinations, six of them, then the maul (it flies home to her hand if it is out) brought round with the whole storm behind it.' }));
}
{
  const hits = [];
  for (let i = 0; i < 9; i++) hits.push(h(14 + i * 4, 2, [40 + (i % 3) * 60, 0, 120, 320], 260, 'mid', 30, 18, { s: 4, chip: 60, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(52, 3, [40, 0, 280, 320], 1100, 'mid', 40, 20, { s: 4, chip: 120, knock: 'hard', launch: [3, 10], juggle: 0, meter: [0, 0] }));
  add(m('214214H', 'Ten count', 'super', '214214H', S, 13, 42, 30, hits,
    { invuln: [[1, 16, 'all']], cancel: [], anim: 'superTenCount', tags: ['super', 'zoning'],
      note: 'She raises the maul (or a fist) and the storm comes down: nine bolts walking up and down the ground 40 to 320 cm in front of her, and the tenth all at once. Blockable, heavy chip.' }));
}

// ---------- trait ----------
add(m('T', 'Back to me', 'trait', 'T', S, 4, 1, 12, [], {
  requires: OUT, cancel: ['special'], anim: 'traitMaulRecall', tags: ['trait', 'maul'],
  note: 'Only while the maul is out: it flies straight home from wherever it is, hitting anything on the way (from behind if they are between).' }));
add(m('T.c', 'Storm charge', 'trait', 'T', S, 6, 60, 12, [], {
  requires: IN, hold: true, cancel: ['special'], anim: 'traitStormCharge', tags: ['trait'],
  note: 'Maul in hand, hold: lightning crawls up the haft. One storm every 20 frames held, up to 3 (a full hold banks 3). Her next special spends it all: one extra lightning hit per storm.' }));
add(m('2T', 'Ride the lightning', 'trait', '2T', C, 6, 20, 24,
  [h(24, 3, [-60, 0, 120, 40], 300, 'mid', 20, 14, { s: 1, chip: 0, push: [40, 40], knock: 'down', launch: [3, 4], juggle: 0 })],
  { invuln: [[4, 22, 'all']], motion: [[4, 13, 9, 12], [14, 23, 9, -12]], cancel: [], anim: 'traitRideLightning', tags: ['trait', 'movement'],
    note: 'Rides a stroke of lightning up and over, about 180 cm forward, invulnerable while in the air (frames 4 to 22, not from frame 1, so not a reversal); the thunder comes down with her on landing (a small hit around her, -12 on block). "Ooh, I hate this."' }));

add(vow('Corner vow', { startup: 15, box: [12, 100, 70, 60], anim: 'vowVelvet' }));
add(...throws(['Clinch', 'Turned in the corner'], ['clinchThrowForward', 'clinchThrowBack'], { damage: 1250, forward: [10, 6], back: [-9, 6] }));

const BOLT = '#c04a9a';
applyFx(moves, [
  [/^236236H$/, [{ name: 'lightningArc', color: BOLT, to: 'target' }], null],
  [/^214214H$/, [{ name: 'lightningStrike', color: BOLT, to: 'target' }], null],
  [/^236/, null, { name: 'hammerThrow', color: '#b08a3a', recall: true }],
  [/^214/, { name: 'lightningStrike', color: BOLT, to: 'target' }, null],
  [/^623/, { name: 'lightningArc', color: BOLT, from: 'hand', to: 'ceiling' }, null],
  [/^22/, null, { name: 'bolt', color: BOLT }],
  [/^j\.214/, { name: 'lightningDash', color: BOLT }, null],
  [/^41236/, { name: 'lightningDash', color: BOLT }, null],
  [/^T$/, { name: 'lightningArc', color: BOLT, to: 'forward' }, null],
  [/^T\.c$/, { name: 'lightningArc', color: BOLT, from: 'hand', to: 'ceiling' }, null],
  [/^2T$/, [{ name: 'lightningStrike', color: BOLT }, { name: 'lightningDash', color: BOLT }], null],
]);

const b = body(H, 24);
export default {
  id: 'velvet_hammer', name: 'Velvet Hammer', realName: 'Dolores Quinn', health: 10500,
  body: { height: H, build: 'broad', mass: 1.05, colors: ['#6a1f4a', '#f0ece4', '#b08a3a'] },
  walk: { forward: 3.9, back: 3.7 },
  dash: { forward: [16, 105], back: [18, 105, 7] },
  jump: { prejump: 4, height: 140, frames: 44, forward: 4.4, back: 3.8 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'The storm and the tide',
    desc: 'Throw the maul and it always comes home, hitting on the way back; while it is out you fight with your fists (quicker versions of five normals). Trait calls it home. Maul in hand, hold Trait to charge the storm into your next special. Down+Trait rides the lightning.',
    vars: { maul: 0, storm: 1, outT: 2 }, start: { maul: 1, storm: 0, outT: 0 }, max: { maul: 1, storm: 3, outT: 150 },
    params: { returnSpeed: 13, maxOut: 150, stormFrames: 20 },
    hits: {
      returnHit: h(1, 1, [-32, -32, 64, 64], 280, 'mid', 16, 14, { s: 3, chip: 30, knock: 'launch', launch: [1, 6], juggle: 1, push: [10, 14], meter: [30, 15] }),
      recallHit: h(1, 1, [-32, -32, 64, 64], 400, 'mid', 20, 14, { s: 3, chip: 40, juggle: 1, push: [10, 14], meter: [40, 20] }),
      stormBolt: h(1, 2, [-30, 0, 60, 300], 150, 'mid', 16, 12, { s: 3, chip: 30, juggle: 1, push: [0, 0], meter: [10, 0] }),
    },
    rules: {
      maulMoves: ['236', '22', '3L', '3M', '6H', '1H', 'f5M', 'c5H', '5HH', 'f5H', '2H'],
      fists: { 'f5M.f': 'f5M', 'c5H.f': 'c5H', '5HH.f': '5HH', 'f5H.f': 'f5H', '2H.f': '2H' },
      _note: 'maul 1 = in hand. 236 spends it (maul 0): the maul flies its course, then turns and flies home at returnSpeed, able to hit once on the way (trait.hits.returnHit); she catches it on arrival (maul 1). After maxOut frames it comes home by itself. T while it is out sends it straight home (recallHit). A maul hit by a strength 3+ strike or projectile drops and slides home along the floor (no hit). While maul is 0 the .f versions answer those buttons (requires). Storm: T.c held adds 1 storm every stormFrames (max 3); her next special or oath spends all of it and adds one stormBolt per storm on the opponent, 6 frames apart, starting on the special\'s first hit (on hit or block). 236236H: if the maul is out it is recalled first.',
      bound: { stance: { var: 'maul', values: [1, 0] }, extraHit: { damage: 280, chip: 0, guard: 'mid', hitstun: 16, blockstun: 14, hitstop: 7, push: [0, 0], knock: 'launch', launch: [1, 6], juggle: 1, meter: [0, 0], strength: 3, box: [[-32, 78, 64, 64]] }, damagePercent: 8 },
    },
  },
  tag: { entry: 'dH', assist: '214M' },
  lines: {
    intro: ['Hammer up, love.', "Sit down. You'll want to.", "I've seen your type. Usually from the stool.", "Storm's in. Mind your feet."],
    win: ['Ten. Stay down, pet.', "Kettle's on. You're buying."],
    versus: {
      meridian: 'Right. Whatever you are. Put those lads down.', drydock: 'Hanne Solberg, put that hook down.', caber: 'Fergus. Temper.',
      ledger: "You're in the wrong corner, son.", the_regent: "What's your name, love?",
    },
    super: ["Bell's gone! Round's over!"],
    source: 'docs/story/fighters/velvet_hammer.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  maulPush: 'Pushes the maul forward horizontally in both hands, haft first, a step in behind it.',
  maulOverhead: 'Brings the maul straight down from over her head in a short two-handed chop, head first.',
  maulLong: 'A long horizontal two-handed swing of the maul at full reach, hips turning through.',
  tripleJab: 'Three jabs in a row, the third stepping in, rear hand at the chin.',
  shortHook: 'A short tight hook to the head, elbow at shoulder height, no wind-up.',
  shinKick: 'Crouched, a short stamping kick at the shin with the boot.',
  risingHook: 'From a crouch, a hook that rises from waist to head height.',
  airHammerFist: 'In the air, both fists clubbed together and brought down in front of her.',
  airBackElbow: 'In the air, twists and drives an elbow behind her.',
  airTurnHook: 'In the air, turns her hips and throws a wide hook.',
  risingElbow: 'Drives an elbow straight up over her head, then the other one, knees bending.',
  airDoubleFist: 'In the air, both fists together over her head and straight down with them.',
  airUpwardHook: 'In the air, a hook thrown straight up over her head.',
  maulBackhand: 'Swings the maul back across the other way, lead hand sliding up the haft.',
  haftRise: 'Brings the haft up vertically from low to high in front of her.',
  maulSweep: 'Crouched, sweeps the maul head along the floor in a wide flat arc.',
  cornerRush: 'Comes off the ropes: three quick steps forward behind a raised guard and a shoulder.',
  slipCross: 'Slips her head to the side and fires a straight right cross; maul-free hands taped.',
  liverShot: 'Dips and digs a short left hook into the body, elbow tight.',
  overhandRight: 'A looping overhand right, weight rolling over the lead foot.',
  crouchHook: 'From a crouch, a hook to the body that comes up off the legs.',
  stiffJab: 'A long stiff jab, lead arm locked, rear hand by the chin.',
  leanBackJab: 'Leans back away from a strike (head off the line) and pops a jab up high.',
  maulToeTap: 'Crouched, taps the maul head down on their toes.',
  overTheTop: 'A big looping overhand that comes down over the top of the guard, a small step in with it.',
  oneTwo: 'Jab then right cross, the oldest combination in boxing; feet planted.',
  bigHook: 'A full-weight left hook, pivot on the lead foot, to finish the combination.',
  pistonDrive: 'Steps in and drives the maul head forward like a battering ram; the piston fires a jet of steam on contact.',
  boxerUppercut: 'Dips at the knees and throws a rising right uppercut, rear foot pushing.',
  maulThrow: 'Swings the maul round once beside her and lets it fly end over end with a two-handed release: "Go on!"',
  thunderclapPoint: 'Points at a spot ahead with two fingers like calling a foul; a bolt comes down there.',
  stormUppercut: 'Slips, then explodes up with a rising uppercut, lightning crawling up her arm.',
  maulSlam: 'Raises the maul overhead and slams it head first into the floor; thunder rolls away along the ground.',
  thunderDive: 'In the air, rolls over and comes down at an angle riding a lightning stroke, fist or maul leading.',
  stormRush: 'Guard up, chin down, slips forward fast with small steps, then throws a big hook at the end.',
  superLastRound: 'A stepping jab, then six old combinations (jab-cross, hook, body, uppercut, hook, cross); she catches the returning maul and swings it round with lightning behind it.',
  superTenCount: 'Raises the maul (or her fist) to the sky and counts with the other hand; bolts walk up and down the floor in front of her, the tenth all at once.',
  traitMaulRecall: 'Holds out an open taped hand, palm up; the maul flies back into it and she catches it two-handed.',
  traitStormCharge: 'Plants the maul head down and leans on the haft; lightning crawls up it while she glares.',
  traitRideLightning: 'Crouches, a bolt hits her and she rides it up in a flash, arms wrapped round herself, and comes down with the thunder in a three-point landing.',
  vowVelvet: 'Touches her gloves together twice like at the opening bell, then throws one slow straight right.',
  clinchThrowForward: 'Ties them up in a clinch, turns them and shoves them off into the far ropes.',
  clinchThrowBack: 'Clinches, pivots and swings them round into the corner behind her.',
};
