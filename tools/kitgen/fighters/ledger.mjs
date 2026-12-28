// Ledger (Cassius Roe): super-soldier with a thrown shield, the Roe vault door. Solid all-rounder: the shield is thrown
// and always comes back (a second hit on the way home), blocking banks credit that he spends on a guard-cancel shove.
// While the door is out, his shield specials are gone until it returns or he recalls it.
import { h, m, one, group, applyFx } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 190;
const moves = baseKit({
  h: H, reach: 1.0, spd: 0, lspd: 3, rec: 0, hs: 1, bs: 1, dmg: 0.98,
  names: {
    c5L: 'Courteous jab', f5L: 'Measured jab', '5LL': 'Second jab', '5LLL': 'Door edge',
    c5M: 'Drill knee', f5M: 'Parade straight', '5MM': 'Parade hook', '5MMH': 'Door lift',
    c5H: 'Dial boss', f5H: 'Swinging door', '5HH': 'Hinge backhand',
    '2L': 'Low jab', '2LL': 'Low jab again', '2M': 'Barrack kick', '2MM': 'Rising knee strike', '2MH': 'Upward door', '2H': 'Door sweep',
    dL: 'Marching jab', dM: 'Marching knee', dH: 'Door shoulder',
    'j.L': 'Air knee', 'j.LL': 'Air knee twice', 'j.M': 'Air elbow strike', 'j.MM': 'Air door', 'j.H': 'Door from above', 'j.HH': 'Door from above twice',
    'j.2M': 'Kneeling drop', 'j.4H': 'Door behind', 'j.6M': 'Turning door',
  },
  anims: { '5LLL': 'shieldEdge', '5MMH': 'shieldLift', c5H: 'shieldBoss', f5H: 'shieldSwing', '5HH': 'shieldBackhand', '2MH': 'shieldLift', '2H': 'shieldSweep', dH: 'shieldShoulder', 'j.MM': 'airShieldPush', 'j.H': 'airShieldDown', 'j.HH': 'airShieldDown', 'j.4H': 'airShieldBehind', 'j.6M': 'airShieldTurn' },
  over: {
    f5H: { f: [11, 4, 21], b: [24, 0.5, 96, 60] },
    '2H': { b: [20, 0, 104, 26] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '4M'] },
  },
});
const add = (...a) => moves.push(...a);
const SHIELD = (spend) => ({ var: 'shield', min: 1, ...(spend ? { spend: 1 } : {}) });

// ---------- command normals ----------
add(one('6L', 'Rim tap', 'command', '6L', S, [7, 2, 12], [380, 'high', 15, 12], [18, 130, 60, 22], { s: 0 },
  { cancel: CS, chain: ['6LL'], anim: 'shieldRimTap', tags: ['poke'] }));
add(one('6LL', 'Rim and boss', 'command', '6L', S, [8, 3, 14], [380, 'mid', 18, 12], [14, 90, 62, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'shieldBoss', tags: ['combo'] }));
add(one('4L', 'Door raised', 'command', '4L', S, [5, 5, 12], [330, 'high', 15, 11], [-10, 150, 70, 60], { s: 0 },
  { invuln: [[3, 9, 'projectile']], cancel: CS, anim: 'shieldRaise', tags: ['antiair'] }));
add(one('3L', 'Boot to the shin', 'command', '3L', C, [6, 2, 12], [290, 'low', 13, 10], [16, 0, 60, 20], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(one('3LL', 'Shin and rise', 'command', '3L', C, [8, 3, 14], [330, 'mid', 16, 11], [12, 60, 56, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(one('6M', 'Door comes down', 'command', '6M', S, [19, 3, 14], [700, 'overhead', 18, 14], [12, 90, 70, 90], { s: 1 },
  { motion: [[3, 10, 2, 6], [11, 18, 2, -6]], cancel: SP, anim: 'shieldDropHop', tags: ['overhead'] }));
add(m('4M', 'Boss and rim', 'command', '4M', S, 6, 9, 14,
  [h(7, 3, [14, 100, 60, 40], 310, 'mid', 15, 12, { s: 0 }), h(12, 3, [14, 94, 66, 40], 360, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'shieldTwoStrike', tags: ['combo'] }));
add(one('4MM', 'Interest due', 'command', '4M', S, [9, 3, 18], [470, 'mid', 22, 12], [14, 90, 66, 40], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'shieldBackhand', tags: ['combo', 'ender'] }));
add(one('3M', 'Door slid low', 'command', '3M', C, [9, 3, 17], [520, 'low', 19, 14], [20, 0, 110, 22], { s: 1, knock: 'down', launch: [1, 4] },
  { motion: [[1, 12, 5, 0]], cancel: SP, anim: 'shieldSlide', tags: ['low', 'knockdown'] }));
add(one('6H', 'Bolt home', 'command', '6H', S, [16, 3, 20], [1000, 'mid', 26, 16], [12, 70, 70, 90], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[5, 16, 3, 0]], armor: [[5, 15, 1]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'shieldShoulder', tags: ['wallsplat', 'armor'] }));
add(one('6HH', 'Bolt and turn', 'command', '6H', S, [12, 4, 22], [720, 'mid', 26, 14], [12, 60, 80, 60], { s: 2, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: ['super'], anim: 'shieldSwing', tags: ['ender'] }));
add(one('4H', 'Door overhead', 'command', '4H', S, [9, 5, 21], [860, 'high', 22, 16], [-14, 150, 84, 70], { s: 2, launch: [1, 6] },
  { invuln: [[3, 12, 'projectile']], cancel: CS, chain: ['4HH'], anim: 'shieldRaise', tags: ['antiair'] }));
add(one('4HH', 'Door higher', 'command', '4H', S, [11, 3, 24], [660, 'high', 26, 14], [-14, 160, 84, 70], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'shieldLift', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Soldier uppercut', 'command', '3H', S, [10, 3, 24], [800, 'mid', 30, 15], [8, 70, 56, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'uppercut', tags: ['launcher'] }));
add(one('1H', 'Low door spin', 'command', '1H', C, [15, 4, 26], [880, 'low', 20, 14], [12, 0, 120, 22], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'shieldSweep', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Door drop', 'air', 'j.2H', A, [11, 20, 4], [820, 'overhead', 20, 14], [-10, -50, 70, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 13, anim: 'airShieldDown', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Door up top', 'air', 'j.8H', A, [8, 5, 15], [720, 'mid', 19, 14], [-20, 70, 90, 60], { s: 2 },
  { landing: 6, anim: 'airShieldTurn', tags: ['airtoair'] }));

// ---------- specials ----------
// 236: Door cast, the vault door thrown flat; it always comes back.
const cast = (b) => {
  if (b === 'O') return m('236LM', 'Door cast, oath', 'oath', '236LM', S, 10, 2, 20, [], {
    requires: SHIELD(true),
    projectile: { spawnAt: 11, speed: 13, life: 40, offset: [50, 110], box: [[-36, -36, 72, 72]], hp: 3, hitsMax: 2, hitEvery: 8,
      hit: h(1, 1, [-36, -36, 72, 72], 450, 'mid', 26, 18, { s: 3, chip: 50, knock: 'launch', launch: [3, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'shieldCast', tags: ['projectile', 'shield'], note: 'Thrown hard: it hits twice going out, beats most projectiles, and comes back.' });
  return m('236' + b, 'Door cast', 'special', '236' + b, S, { L: 11, M: 12, H: 13 }[b], 2, { L: 20, M: 21, H: 22 }[b], [], {
    requires: SHIELD(true),
    projectile: { spawnAt: { L: 12, M: 13, H: 14 }[b], speed: { L: 8, M: 10, H: 12 }[b], life: { L: 30, M: 34, H: 44 }[b], offset: [50, 110], box: [[-34, -34, 68, 68]], hp: 2,
      hit: h(1, 1, [-34, -34, 68, 68], 600, 'mid', 24, 18, { s: 3, chip: 60 }) },
    cancel: ['super'], anim: 'shieldCast', tags: ['projectile', 'shield'], note: `Flies about ${{ L: 240, M: 340, H: 530 }[b]} cm, then turns and comes home; it can hit again on the way back.` });
};
// 214: Bank shot: L skips off the floor, M angles up at jumpers, H banks off the far wall and comes from behind.
const bank = (b) => {
  if (b === 'O') return m('214LM', 'Bank shot, oath', 'oath', '214LM', S, 13, 2, 22, [], {
    requires: SHIELD(true),
    projectile: { spawnAt: 14, speed: 11, life: 60, offset: [40, 30], box: [[-32, -32, 64, 64]], hp: 2, vy: 4, gravity: 0, hitsMax: 2, hitEvery: 10,
      hit: h(1, 1, [-32, -32, 64, 64], 450, 'mid', 26, 18, { s: 3, chip: 50, knock: 'launch', launch: [1, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'shieldBank', tags: ['projectile', 'shield', 'antiair'], note: 'Skips off the floor and rises; banks off walls twice.' });
  const p = {
    L: { offset: [40, 10], vy: 0, ground: true, guard: 'low', dmg: 550, box: [[-32, 0, 64, 34]], tags: ['low'] },
    M: { offset: [40, 120], vy: 5, ground: false, guard: 'mid', dmg: 600, box: [[-32, -32, 64, 64]], tags: ['antiair'] },
    H: { offset: [40, 110], vy: 0, ground: false, guard: 'mid', dmg: 650, box: [[-32, -32, 64, 64]], tags: ['crossup'] },
  }[b];
  return m('214' + b, 'Bank shot', 'special', '214' + b, S, 15, 2, 22, [], {
    requires: SHIELD(true),
    projectile: { spawnAt: 16, speed: { L: 9, M: 10, H: 14 }[b], life: { L: 40, M: 40, H: 70 }[b], offset: p.offset, box: p.box, hp: 1, ...(p.vy ? { vy: p.vy, gravity: 0 } : {}), ...(p.ground ? { ground: true } : {}),
      hit: h(1, 1, p.box[0], p.dmg, p.guard, 22, 16, { s: 3, chip: 60, knock: b === 'M' ? 'launch' : 'none', launch: b === 'M' ? [1, 8] : [0, 0], juggle: 1 }) },
    cancel: ['super'], anim: 'shieldBank', tags: ['projectile', 'shield', ...p.tags],
    note: { L: 'Skims along the floor (low) and comes back.', M: 'Thrown up at 30 degrees to catch jumpers.', H: 'Flies past them, banks off the far wall and comes back through them from behind.' }[b] });
};
// 623: Bolt upward, rising shield uppercut.
const bolt = (b) => {
  if (b === 'O') return m('623MH', 'Bolt upward, oath', 'oath', '623MH', S, 4, 13, 32,
    [h(5, 4, [0, 60, 70, 140], 550, 'mid', 30, 18, { s: 3, chip: 50, launch: [1, 6], juggle: 0 }),
     h(12, 5, [0, 110, 70, 160], 750, 'mid', 40, 18, { s: 3, chip: 70, knock: 'launch', launch: [1, 12], juggle: 0 })],
    { invuln: [[1, 12, 'all']], motion: [[5, 16, 1, 7], [17, 28, 0, -7]], followOnHit: true, cancel: ['super'], anim: 'boltUpward', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Bolt upward', 'special', '623' + b, S, st, 6, { L: 28, M: 32, H: 36 }[b],
    [h(st + 1, 6, [0, 70, 70, 160], { L: 800, M: 900, H: 1000 }[b], 'mid', 34, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 4, M: 6, H: 7 }[b], b === 'L' ? 'strike' : 'all']], cancel: ['super'], anim: 'boltUpward', tags: ['reversal', 'antiair'] });
};
// 41236: Breach, the soldier's charge behind the door (works with or without it: without, he lowers a shoulder).
const breach = (b) => {
  if (b === 'O') return m('41236LM', 'Breach, oath', 'oath', '41236LM', S, 14, 5, 20,
    [h(15, 5, [10, 30, 66, 150], 1100, 'mid', 30, 22, { s: 3, chip: 110, knock: 'wallsplat', launch: [9, 4] })],
    { invuln: [[1, 19, 'projectile']], armor: [[1, 14, 2]], motion: [[3, 18, 9, 0]], cancel: ['super'], anim: 'shieldBreach', tags: ['armor', 'wallsplat'] });
  const st = { L: 12, M: 15, H: 18 }[b];
  return m('41236' + b, 'Breach', 'special', '41236' + b, S, st, 4, { L: 20, M: 22, H: 24 }[b],
    [h(st + 1, 4, [10, 30, 62, 150], { L: 850, M: 950, H: 1050 }[b], 'mid', b === 'H' ? 24 : 20, 16, { s: 3, chip: 90, push: [26, 34], knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [8, 3] : [0, 0] })],
    { invuln: [[1, st, 'projectile']], armor: b === 'L' ? [] : [[4, st, 1]], motion: [[3, st + 1, { L: 6, M: 7, H: 8 }[b], 0]], cancel: ['super'], anim: 'shieldBreach', tags: b === 'H' ? ['armor', 'wallsplat'] : ['antizone'] });
};
// 22: Floor the door, slams the shield down: a shock along the floor both ways.
const floor = (b) => {
  if (b === 'O') return m('22LM', 'Floor the door, oath', 'oath', '22LM', S, 12, 3, 22,
    [h(13, 3, [-90, 0, 180, 44], 900, 'low', 26, 16, { s: 3, chip: 80, knock: 'launch', launch: [0, 9], juggle: 1 })],
    { requires: SHIELD(false), armor: [[1, 12, 1]], cancel: ['super'], anim: 'shieldFloor', tags: ['low', 'armor', 'shield'],
      note: 'Drives the door into the floor so hard the shock reaches 90 cm both ways: a low that pops them up.' });
  return m('22' + b, 'Floor the door', 'special', '22' + b, S, 14, 3, 22,
    [h(15, 3, [-50, 0, 100, 40], { L: 600, M: 650, H: 700 }[b], 'low', 22, 14, { s: 3, chip: 60, knock: b === 'L' ? 'none' : 'launch', launch: b === 'L' ? [0, 0] : [0, 7], juggle: 1 })],
    { requires: SHIELD(false), cancel: ['super'], anim: 'shieldFloor', tags: ['low', 'shield'], note: 'Slams the door edge-down into the floor: hits low on both sides of him.' });
};
// j.236: Air cast, the door thrown down at an angle from a jump.
const air = (b) => {
  if (b === 'O') return m('j.236LM', 'Air cast, oath', 'oath', 'j.236LM', A, 9, 2, 16, [], {
    requires: SHIELD(true), landing: 6,
    projectile: { spawnAt: 10, speed: 10, vy: -8, gravity: 0, life: 40, offset: [30, 0], box: [[-32, -32, 64, 64]], hp: 2, hitsMax: 2, hitEvery: 8,
      hit: h(1, 1, [-32, -32, 64, 64], 450, 'overhead', 26, 18, { s: 3, chip: 50, knock: 'bounce', launch: [0, -6], juggle: 1 }) },
    cancel: ['super'], anim: 'airShieldCast', tags: ['projectile', 'shield', 'air'] });
  return m('j.236' + b, 'Air cast', 'special', 'j.236' + b, A, 10, 2, 16, [], {
    requires: SHIELD(true), landing: 6,
    projectile: { spawnAt: 11, speed: { L: 6, M: 8, H: 10 }[b], vy: { L: -9, M: -7, H: -5 }[b], gravity: 0, life: 40, offset: [30, 0], box: [[-32, -32, 64, 64]], hp: 1,
      hit: h(1, 1, [-32, -32, 64, 64], 550, 'mid', 22, 16, { s: 3, chip: 50 }) },
    cancel: ['super'], anim: 'airShieldCast', tags: ['projectile', 'shield', 'air'] });
};
for (const [g, f] of [['cast', cast], ['bank', bank], ['bolt', bolt], ['breach', breach], ['floor', floor], ['air', air]]) add(...group(g, f));

// ---------- supers ----------
add(m('236236H', 'Paid in full', 'super', '236236H', S, 9, 2, 40, [], {
  invuln: [[1, 12, 'all']],
  projectile: { spawnAt: 10, speed: 8, life: 110, offset: [20, 100], box: [[-70, -60, 140, 120]], hp: 9, max: 3, hitsMax: 6, hitEvery: 3,
    hit: h(1, 1, [-70, -60, 140, 120], 520, 'mid', 40, 24, { s: 4, chip: 100, knock: 'none', juggle: 0, meter: [0, 0], push: [8, 8] }) },
  cancel: [], anim: 'superPaidInFull', tags: ['super', 'projectile'],
  note: 'If the door is out, it is recalled first. He hurls it end over end: it grinds into them and keeps going, six hits (it moves with them, slower than his normal throw), then comes home. The sixth and last hit knocks down (trait.hits.paidLast).' }));
{
  const hits = [h(8, 3, [10, 50, 80, 120], 500, 'mid', 60, 26, { s: 4, chip: 120, juggle: 0, meter: [0, 0] })];
  for (let i = 0; i < 5; i++) hits.push(h(14 + i * 5, 2, [-40, 0, 160, 200], 180 + i * 60, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(44, 2, [-40, 0, 160, 220], 1500, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [9, 8], juggle: 0, meter: [0, 0] }));
  add(m('214214H', 'Compound interest', 'super', '214214H', S, 7, 38, 26, hits,
    { invuln: [[1, 10, 'all']], motion: [[2, 8, 8, 0]], followOnHit: true, cancel: [], anim: 'superCompound', tags: ['super'],
      note: 'A charging door strike (frame 8). If it hits: five strikes, each harder than the last, and a last swing of the door that sends them into the wall. Blocked, nothing follows.' }));
}

// ---------- trait ----------
add(m('T', 'Settle up', 'trait', 'T', S, 2, 4, 16,
  [h(3, 4, [10, 40, 70, 130], 0, 'mid', 0, 18, { s: 1, push: [110, 110], juggle: 0, meter: [0, 0] })],
  { requires: { var: 'credit', min: 1, spend: 1 }, invuln: [[1, 6, 'strike']], cancel: [], anim: 'traitSettleUp', tags: ['trait', 'guardcancel'],
    note: 'Spends 1 credit. A shove behind the door that pushes them 110 cm away and does no damage. It works from blockstun too (a guard cancel): pressing T while blocking starts it on the next frame. Needs the door in hand when used from blockstun.' }));
add(m('2T', 'Call it home', 'trait', '2T', C, 6, 1, 12, [], {
  requires: { var: 'shield', max: 0 }, cancel: ['special'], anim: 'traitRecall', tags: ['trait', 'shield'],
  note: 'Only while the door is out: it flies straight back to his hand from wherever it is, hitting anything on the way (450, from behind if they are between).' }));

add(vow('Bonded vow', { startup: 15, box: [12, 100, 70, 60], anim: 'vowLedger' }));
add(...throws(['Sign here', 'Countersigned'], ['shieldThrowForward', 'shieldThrowBack'], { damage: 1200, forward: [10, 6], back: [-9, 6] }));

applyFx(moves, [
  [/^(236|214|j\.236)/, null, { name: 'shield', recall: true }],
  [/^236236H$/, null, { name: 'shield', recall: true, size: 1.2 }],
  [/^2T$/, { name: 'magnetField', color: '#d8c690', len: 8 }, null],
]);

const b = body(H, 23);
export default {
  id: 'ledger', name: 'Ledger', realName: 'Cassius Roe', health: 10400,
  body: { height: H, build: 'broad', mass: 1.1, colors: ['#6a1f2b', '#7c8288', '#d8c690'] },
  walk: { forward: 3.9, back: 3.5 },
  dash: { forward: [18, 110], back: [20, 100, 7] },
  jump: { prejump: 4, height: 145, frames: 43, forward: 4.6, back: 3.9 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'The vault door',
    desc: 'Your shield is thrown and always comes back, hitting again on the way home. While it is out, its moves are gone: down+Trait calls it home. Every hit you block banks credit; Trait spends it on a shove, even out of blockstun.',
    vars: { shield: 0, credit: 1, outT: 2 }, start: { shield: 1, credit: 0, outT: 0 }, max: { shield: 1, credit: 3, outT: 120 },
    params: { returnSpeed: 14, maxOut: 180, creditPerBlock: 1, returnHeight: 110 },
    hits: {
      returnHit: { at: 1, len: 1, box: [[-34, -34, 68, 68]], damage: 300, chip: 30, guard: 'mid', hitstun: 16, blockstun: 14, hitstop: 7, push: [10, 14], knock: 'launch', launch: [1, 6], juggle: 1, meter: [30, 15], strength: 3 },
      recallHit: { at: 1, len: 1, box: [[-34, -34, 68, 68]], damage: 450, chip: 40, guard: 'mid', hitstun: 22, blockstun: 14, hitstop: 8, push: [10, 14], knock: 'none', launch: [0, 0], juggle: 1, meter: [40, 20], strength: 3 },
      paidLast: { at: 1, len: 1, box: [[-70, -60, 140, 120]], damage: 520, chip: 100, guard: 'mid', hitstun: 40, blockstun: 24, hitstop: 14, push: [30, 40], knock: 'hard', launch: [6, 8], juggle: 0, meter: [0, 0], strength: 4 },
    },
    rules: {
      shieldMoves: ['236', '214', 'j.236', '22'],
      _note: 'A thrown door (shield 0) flies its course, then turns and flies back to him at returnSpeed; on the way back it can hit once (trait.hits.returnHit). It is caught when it reaches him (shield 1). After maxOut frames it returns on its own. 2T sends it straight home (recallHit). A door hit by a strength 3+ strike or projectile drops and slides back along the floor (no hit). Guard cancel: T pressed during blockstun with credit >= 1 and the door in hand starts T on the next frame. The shove itself is T\'s own hit record (box 10 to 80 cm ahead, 40 to 170 cm up, push 110, no damage): no trait code needed for it. The door flies home to his hand height (returnHeight). 236236H: its projectile\'s sixth hit uses trait.hits.paidLast in place of its own hit record (same numbers, but a hard knockdown).',
      bound: { extraHit: { damage: 300, chip: 0, guard: 'mid', hitstun: 16, blockstun: 14, hitstop: 7, push: [0, 0], knock: 'launch', launch: [1, 6], juggle: 1, meter: [0, 0], strength: 1, box: [[-34, 76, 68, 68]] } },
    },
  },
  tag: { entry: 'dH', assist: '41236M' },
  lines: {
    intro: ['Shall we settle this properly?', "I'll give you the first move. I always do.", "Nothing personal. It's on account.", "Guard up. I'm told it helps."],
    win: ['Paid in full.', 'Well fought. Truly. Stay down.'],
    versus: {
      gravel_saint: 'The Cairnmoor way, then, Mr Arrieta.', paper_tiger: 'Miss Liu. Tea first?', caber: "That's enough of the story.",
      velvet_hammer: 'Go back, Mrs Quinn. Please.', the_regent: "We're square. The door is shut.",
    },
    super: ['Mind the door.'],
    source: 'docs/story/fighters/ledger.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  "shieldEdge": "Lead-arm jab that turns into a short forward chop with the shield rim; shield stays on the forearm.",
  "shieldLift": "Shield held flat on the forearm, driven upward from hip to above the head in one rising push; legs straighten.",
  "shieldBoss": "Short straight punch with the shield arm: the round dial boss in the middle of the door leads, elbow tight.",
  "shieldSwing": "Wide horizontal swing of the door from the rear side across the body, hips turn fully; follow-through to the lead side.",
  "shieldBackhand": "Return swing of the door, lead side back across, rim first; weight shifts to the back foot.",
  "shieldSweep": "Crouched, the door swept low along the floor in a flat arc at ankle height; rear hand on the floor.",
  "shieldShoulder": "Two steps forward, lead shoulder lowered behind the raised door, body braced; contact at the second step.",
  "airShieldPush": "In the air, the door shoved straight forward from the chest with both arms.",
  "airShieldDown": "In the air, the door brought down from overhead in a vertical chop, rim leading; knees tucked.",
  "airShieldBehind": "In the air, he twists and swings the door behind him at hip height, looking over the shoulder.",
  "airShieldTurn": "In the air, the door swung upward in a half circle over the head, front to top.",
  "shieldRimTap": "Quick flick of the shield rim forward at face height, wrist turn only; body stays square.",
  "shieldRaise": "Door snapped up overhead at an angle like a roof, both feet planted; the top rim strikes.",
  "shieldDropHop": "Small hop forward with the door lifted high, landing with the door brought down flat in front; lands on frame 18.",
  "shieldTwoStrike": "Boss punch then a short rim chop on the same arm, two beats, small step forward between.",
  "shieldSlide": "Drops to one knee and slides forward, the door held edge-down along the floor in front like a plough.",
  "shieldCast": "Steps in and throws the door flat and spinning from the rear hip across the body, a discus release at chest height; empty hand follows through.",
  "shieldBank": "Throws the door with a low sidearm release angled at the floor or a wall; head watches it go; empty hand.",
  "boltUpward": "From a crouch, jumps straight up with the door held over the head on the forearm, driving it upward; lands crouched.",
  "shieldBreach": "Leans behind the raised door and charges forward at a run, legs pumping, head down behind the rim.",
  "shieldFloor": "Raises the door overhead in both hands and drives it edge-down into the floor in front of him; a shock ring spreads along the floor both ways.",
  "airShieldCast": "In the air, throws the door downward at an angle with a backhand release; body rotates a quarter turn.",
  "superPaidInFull": "Plants the rear foot, winds the door far back over the shoulder and throws it with his whole body; then stands upright, one hand raised to catch it as it comes home.",
  "superCompound": "Charging strike behind the door, then a flurry of five strikes alternating boss punch, rim chop and shoulder, each one bigger, ending in a full-body overhead door swing.",
  "traitSettleUp": "Short sharp shove of the door forward with both arms from a guard stance; feet do not move.",
  "traitRecall": "Raises the empty hand, palm open, toward the thrown door; a slight crouch, then the catch on the forearm.",
  "vowLedger": "Plants both feet, door held flat in front; taps the dial boss twice with two fingers, then drives a slow straight boss punch forward.",
  "shieldThrowForward": "Grabs the collar with the free hand, pins them on the face of the door, then shoves them off it with the door.",
  "shieldThrowBack": "Grabs, turns them under his arm and swings them round behind him off the edge of the door."
};
