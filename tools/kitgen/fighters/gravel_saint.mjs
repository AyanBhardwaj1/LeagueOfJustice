import { h, m } from '../lib.mjs';

const S = 'stand', C = 'crouch', A = 'air', D = 'dash';
const CS = ['chain', 'special', 'super'];
const SP = ['special', 'super'];
const moves = [];
const add = (...a) => moves.push(...a);
const P = 'plates'; // trait var

// ---------- standing lights ----------
add(m('c5L', 'Knuckle tick', 'normal', '5L', S, 4, 2, 9,
  [h(5, 2, [20, 150, 50, 20], 350, 'high', 13, 10, { s: 0 })],
  { closeWithin: 85, cancel: CS, chain: ['5LL', 'c5M', 'f5M', '2M'], anim: 'jab', tags: ['combo', 'fast'] }));
add(m('f5L', 'Long tick', 'normal', '5L', S, 5, 3, 10,
  [h(6, 3, [22, 146, 66, 20], 350, 'high', 13, 10, { s: 0 })],
  { cancel: CS, chain: ['5LL', 'f5M'], anim: 'jabLong', tags: ['poke'] }));
add(m('5LL', 'Tick again', 'normal', '5L', S, 5, 2, 11,
  [h(6, 2, [20, 140, 56, 24], 350, 'high', 14, 10, { s: 0 })],
  { chainOnly: true, cancel: CS, chain: ['5LLL'], anim: 'cross', tags: ['combo'] }));
add(m('5LLL', 'Pick handle', 'normal', '5L', S, 8, 3, 20,
  [h(9, 3, [16, 110, 66, 50], 600, 'mid', 22, 14, { s: 1, knock: 'down', launch: [3, 5], push: [22, 24] })],
  { chainOnly: true, cancel: SP, anim: 'hammerFist', tags: ['combo', 'ender'] }));

// ---------- standing mediums ----------
add(m('c5M', 'Lintel elbow', 'normal', '5M', S, 6, 3, 15,
  [h(7, 3, [16, 120, 50, 40], 650, 'mid', 20, 14, { s: 1 })],
  { closeWithin: 85, cancel: CS, chain: ['5MM', 'c5H', 'f5H', '2H', '3H'], anim: 'elbow', tags: ['combo'] }));
add(m('f5M', 'Crowbar reach', 'normal', '5M', S, 8, 3, 17,
  [h(9, 3, [24, 120, 94, 24], 700, 'mid', 19, 14, { s: 1 })],
  { cancel: CS, chain: ['5MM', 'f5H'], anim: 'straightLong', tags: ['poke'] }));
add(m('5MM', 'Prybar', 'normal', '5M', S, 8, 3, 18,
  [h(9, 3, [18, 100, 70, 40], 600, 'mid', 21, 14, { s: 1 })],
  { chainOnly: true, cancel: CS, chain: ['5MMH'], anim: 'hook', tags: ['combo'] }));
add(m('5MMH', 'Lever up', 'normal', '5H', S, 12, 3, 24,
  [h(13, 3, [10, 100, 60, 90], 900, 'mid', 30, 16, { s: 2, knock: 'launch', launch: [1, 9] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher', 'combo'] }));

// ---------- standing heavies ----------
add(m('c5H', 'Gravel hammer', 'normal', '5H', S, 9, 3, 22,
  [h(10, 3, [14, 90, 60, 90], 1000, 'mid', 24, 17, { s: 2 })],
  { closeWithin: 90, cancel: CS, chain: ['5HH'], anim: 'hammerFist', tags: ['combo'] }));
add(m('f5H', 'Sledge swing', 'normal', '5H', S, 13, 4, 22,
  [h(14, 4, [26, 100, 116, 46], 1100, 'mid', 25, 18, { s: 2, push: [24, 30] })],
  { armor: [[6, 13, 1]], cancel: SP, anim: 'swingWide', tags: ['poke', 'armor'] }));
add(m('5HH', 'Rock dropping', 'normal', '5H', S, 12, 3, 26,
  [h(13, 3, [14, 60, 70, 110], 950, 'mid', 26, 16, { s: 2, knock: 'down', launch: [4, 3] })],
  { chainOnly: true, cancel: SP, anim: 'overheadSmash', tags: ['combo', 'ender'] }));

// ---------- crouching ----------
add(m('2L', 'Boot scuff', 'normal', '2L', C, 4, 2, 9,
  [h(5, 2, [20, 0, 54, 26], 300, 'low', 12, 9, { s: 0 })],
  { cancel: CS, chain: ['2LL', 'c5L', 'f5L', '2M'], anim: 'lowJab', tags: ['low', 'fast', 'combo'] }));
add(m('2LL', 'Scuff twice', 'normal', '2L', C, 5, 2, 10,
  [h(6, 2, [20, 0, 56, 26], 300, 'low', 13, 9, { s: 0 })],
  { chainOnly: true, cancel: CS, chain: ['2M'], anim: 'lowJab', tags: ['low', 'combo'] }));
add(m('2M', 'Shovel kick', 'normal', '2M', C, 7, 3, 16,
  [h(8, 3, [24, 0, 88, 28], 600, 'low', 18, 13, { s: 1 })],
  { cancel: CS, chain: ['2MM', '2H'], anim: 'lowKick', tags: ['low', 'poke', 'combo'] }));
add(m('2MM', 'Shovel lift', 'normal', '2M', C, 9, 3, 18,
  [h(10, 3, [16, 60, 64, 60], 550, 'mid', 20, 14, { s: 1 })],
  { chainOnly: true, cancel: CS, chain: ['2MH'], anim: 'risingKnee', tags: ['combo'] }));
add(m('2MH', 'Dig and lift', 'normal', '2H', C, 12, 3, 26,
  [h(13, 3, [10, 80, 60, 100], 850, 'mid', 30, 15, { s: 2, knock: 'launch', launch: [0, 10] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher', 'combo'] }));
add(m('2H', 'Rubble sweep', 'normal', '2H', C, 11, 4, 26,
  [h(12, 4, [22, 0, 116, 24], 1000, 'low', 20, 14, { s: 2, knock: 'down', launch: [0, 3] })],
  { cancel: SP, anim: 'sweep', tags: ['low', 'knockdown'] }));

// ---------- command normals ----------
add(m('6L', 'Brass knuckle', 'command', '6L', S, 8, 2, 11,
  [h(9, 2, [20, 140, 54, 26], 400, 'high', 16, 13, { s: 0 })],
  { motion: [[1, 8, 4, 0]], cancel: ['chain', 'super'], chain: ['6LL'], anim: 'stepJab', tags: ['plus'] }));
add(m('6LL', 'Knuckle and shove', 'command', '6L', S, 8, 3, 14,
  [h(9, 3, [16, 100, 60, 50], 400, 'mid', 18, 12, { s: 0, push: [30, 34] })],
  { chainOnly: true, cancel: SP, anim: 'palmPush', tags: ['combo'] }));
add(m('4L', 'Cuff', 'command', '4L', S, 5, 3, 11,
  [h(6, 3, [12, 140, 50, 50], 350, 'high', 14, 11, { s: 0 })],
  { cancel: CS, chain: ['4LL'], anim: 'palmHigh', tags: ['antiair', 'fast'] }));
add(m('4LL', 'Cuff twice', 'command', '4L', S, 6, 3, 13,
  [h(7, 3, [12, 140, 54, 50], 350, 'high', 14, 10, { s: 0 })],
  { chainOnly: true, cancel: SP, anim: 'palmHigh', tags: ['combo'] }));
add(m('3L', 'Toe cap', 'command', '3L', C, 6, 2, 12,
  [h(7, 2, [22, 0, 62, 22], 320, 'low', 13, 10, { s: 0 })],
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(m('3LL', 'Toe and knee', 'command', '3L', C, 7, 3, 13,
  [h(8, 3, [16, 70, 60, 50], 380, 'mid', 15, 11, { s: 0 })],
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(m('6M', 'Header stone', 'command', '6M', S, 20, 3, 15,
  [h(21, 3, [16, 100, 64, 100], 750, 'overhead', 19, 14, { s: 1 })],
  { motion: [[4, 20, 1.5, 0]], cancel: ['chain', 'super'], chain: ['6MM'], anim: 'overheadChop', tags: ['overhead'] }));
add(m('6MM', 'Header and drop', 'command', '6M', S, 11, 3, 20,
  [h(12, 3, [14, 80, 62, 70], 650, 'mid', 22, 14, { s: 1, knock: 'down', launch: [4, 4] })],
  { chainOnly: true, cancel: SP, anim: 'hammerFist', tags: ['combo', 'ender'] }));
add(m('4M', 'Wedge elbow', 'command', '4M', S, 7, 4, 16,
  [h(8, 4, [8, 130, 54, 80], 650, 'high', 20, 15, { s: 1, launch: [1, 5] })],
  { cancel: CS, chain: ['4MM'], anim: 'risingElbow', tags: ['antiair'] }));
add(m('4MM', 'Wedge and pry', 'command', '4M', S, 9, 3, 20,
  [h(10, 3, [10, 100, 60, 60], 550, 'mid', 26, 12, { s: 1, push: [4, 10] })],
  { chainOnly: true, cancel: SP, anim: 'pullBack', tags: ['combo'] }));
add(m('3M', 'Haul low', 'command', '3M', C, 12, 8, 18,
  [h(13, 8, [10, 0, 80, 34], 700, 'low', 22, 14, { s: 1, knock: 'down', launch: [1, 4] })],
  { motion: [[4, 20, 5, 0]], cancel: CS, chain: ['3MH'], anim: 'slide', tags: ['low', 'knockdown'] }));
add(m('3MH', 'Haul and heave', 'command', '3H', C, 12, 3, 26,
  [h(13, 3, [8, 60, 60, 110], 800, 'mid', 30, 15, { s: 2, knock: 'launch', launch: [0, 9] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher'] }));
add(m('6H', 'Quarry gate', 'command', '6H', S, 18, 3, 22,
  [h(19, 3, [14, 80, 80, 120], 1200, 'mid', 26, 16, { s: 2, knock: 'wallsplat', launch: [8, 2] })],
  { armor: [[5, 18, 1]], motion: [[6, 18, 2.5, 0]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'shoulderCharge', tags: ['wallsplat', 'armor'] }));
add(m('6HH', 'Gate falls', 'command', '6H', S, 14, 4, 24,
  [h(15, 4, [14, 40, 84, 110], 800, 'mid', 26, 14, { s: 2, knock: 'hard', launch: [4, 4] })],
  { chainOnly: true, cancel: ['super'], anim: 'overheadSmash', tags: ['ender'] }));
add(m('4H', 'Hoist uppercut', 'command', '4H', S, 10, 4, 22,
  [h(11, 4, [6, 130, 60, 90], 1000, 'high', 24, 16, { s: 2, launch: [1, 6] })],
  { cancel: CS, chain: ['4HH'], anim: 'risingPalm', tags: ['antiair'] }));
add(m('4HH', 'Hoist and toss', 'command', '4H', S, 12, 3, 26,
  [h(13, 3, [6, 150, 56, 90], 700, 'high', 26, 14, { s: 2, knock: 'launch', launch: [1, 9] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['antiair', 'launcher'] }));
add(m('3H', 'Breaking bar', 'command', '3H', S, 11, 3, 26,
  [h(12, 3, [10, 70, 60, 110], 900, 'mid', 30, 15, { s: 2, knock: 'launch', launch: [1, 10] })],
  { cancel: SP, anim: 'uppercut', tags: ['launcher'] }));
add(m('1H', 'Spoilbank sweep', 'command', '1H', C, 16, 4, 28,
  [h(17, 4, [12, 0, 126, 24], 1100, 'low', 20, 14, { s: 2, knock: 'hard', launch: [2, 2] })],
  { cancel: ['super'], anim: 'sweepSpin', tags: ['low', 'knockdown'] }));

// ---------- dash attacks ----------
add(m('dL', 'Barrow nudge', 'command', '5L', D, 7, 3, 13,
  [h(8, 3, [18, 120, 58, 34], 450, 'mid', 16, 12, { s: 0 })],
  { motion: [[1, 9, 3, 0]], cancel: CS, chain: ['c5M', 'f5M', '2M'], anim: 'stepJab', tags: ['combo'] }));
add(m('dM', 'Barrow knee', 'command', '5M', D, 9, 3, 16,
  [h(10, 3, [14, 60, 58, 70], 700, 'mid', 20, 14, { s: 1 })],
  { motion: [[1, 10, 4, 0]], cancel: CS, chain: ['c5H', '3H'], anim: 'knee', tags: ['combo'] }));
add(m('dH', 'Shoulder load', 'command', '5H', D, 12, 4, 22,
  [h(13, 4, [10, 80, 66, 100], 1000, 'mid', 24, 16, { s: 2, knock: 'wallsplat', launch: [7, 3] })],
  { armor: [[1, 12, 1]], motion: [[1, 14, 5, 0]], cancel: SP, anim: 'shoulderCharge', tags: ['wallsplat', 'armor'] }));

// ---------- air ----------
add(m('j.L', 'Slate knee', 'air', 'j.L', A, 5, 7, 9,
  [h(6, 7, [6, -20, 46, 56], 400, 'overhead', 14, 10, { s: 0 })],
  { cancel: ['chain'], chain: ['j.LL', 'j.M', 'j.H'], landing: 4, anim: 'airKnee', tags: ['jumpin', 'fast'] }));
add(m('j.LL', 'Slate knee twice', 'air', 'j.L', A, 5, 5, 10,
  [h(6, 5, [6, -20, 48, 56], 350, 'overhead', 14, 10, { s: 0 })],
  { chainOnly: true, cancel: ['chain'], chain: ['j.M', 'j.H'], landing: 4, anim: 'airKnee', tags: ['air'] }));
add(m('j.M', 'Slab elbow', 'air', 'j.M', A, 7, 5, 13,
  [h(8, 5, [8, -10, 54, 56], 650, 'overhead', 17, 13, { s: 1 })],
  { cancel: ['chain', 'special'], chain: ['j.MM', 'j.H'], landing: 4, anim: 'airElbow', tags: ['jumpin', 'airtoair'] }));
add(m('j.MM', 'Slab and drop', 'air', 'j.M', A, 7, 4, 13,
  [h(8, 4, [8, -10, 56, 56], 500, 'overhead', 17, 13, { s: 1, knock: 'down', launch: [3, -4] })],
  { chainOnly: true, landing: 6, anim: 'airPunch', tags: ['air'] }));
add(m('j.H', 'Avalanche fist', 'air', 'j.H', A, 9, 6, 15,
  [h(10, 6, [0, -44, 66, 66], 1000, 'overhead', 20, 15, { s: 2 })],
  { cancel: ['chain', 'special'], chain: ['j.HH'], landing: 4, anim: 'airHammer', tags: ['jumpin'] }));
add(m('j.HH', 'Avalanche follow', 'air', 'j.H', A, 9, 4, 15,
  [h(10, 4, [0, -34, 60, 66], 700, 'overhead', 20, 14, { s: 2, knock: 'bounce', launch: [1, -8] })],
  { chainOnly: true, landing: 8, anim: 'airHammer', tags: ['air', 'bounce'] }));
add(m('j.2M', 'Hob stomp', 'air', 'j.2M', A, 7, 10, 10,
  [h(8, 10, [-4, -46, 46, 50], 600, 'overhead', 16, 12, { s: 1 })],
  { motion: [[1, 17, 0.5, -3]], cancel: ['chain'], chain: ['j.H'], landing: 6, anim: 'airStomp', tags: ['jumpin'] }));
add(m('j.2H', 'Talus drop', 'air', 'j.2H', A, 9, 24, 4,
  [h(10, 24, [-30, -40, 80, 60], 900, 'overhead', 20, 14, { s: 2, knock: 'bounce', launch: [0, -6] })],
  { motion: [[6, 33, 0, -11]], until: 'land', landing: 14, anim: 'bodySplash', tags: ['overhead', 'crossup', 'bounce'] }));
add(m('j.4H', 'Backfill', 'air', 'j.4H', A, 10, 5, 15,
  [h(11, 5, [-66, -20, 66, 56], 900, 'overhead', 19, 14, { s: 2 })],
  { landing: 4, anim: 'airBackKick', tags: ['crossup'] }));
add(m('j.6M', 'Spoil swing', 'air', 'j.6M', A, 8, 8, 13,
  [h(9, 3, [12, 0, 58, 44], 350, 'overhead', 15, 11, { s: 0 }), h(14, 3, [12, -10, 58, 44], 400, 'overhead', 16, 12, { s: 0 })],
  { cancel: ['special'], landing: 4, anim: 'airSpin', tags: ['airtoair'] }));

// ---------- throws ----------
add(m('X', 'Tailings toss', 'throw', 'X', S, 5, 2, 24,
  [h(6, 2, [18, 40, 52, 140], 1300, 'throw', 0, 0, { s: 2, knock: 'down', launch: [10, 6], juggle: 0, meter: [120, 0], stop: 6 })],
  { throw: { frames: 46, release: [10, 6], escape: 7, damageAt: 42, spends: P }, anim: 'throwForward', tags: ['throw'] }));
add(m('4X', 'Spoil heap', 'throw', '4X', S, 5, 2, 24,
  [h(6, 2, [18, 40, 52, 140], 1300, 'throw', 0, 0, { s: 2, knock: 'hard', launch: [-6, 4], juggle: 0, meter: [120, 0], stop: 6 })],
  { throw: { frames: 52, release: [-6, 4], escape: 7, damageAt: 46, swapSides: true, spends: P }, anim: 'throwBack', tags: ['throw'] }));

// ---------- specials ----------
const overburden = (b) => {
  if (b === 'O') {
    return m('63214MH', 'Overburden, oath', 'oath', '63214MH', S, 4, 2, 36,
      [h(5, 2, [16, 0, 100, 160], 2300, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [4, 10], juggle: 0, meter: [0, 0], stop: 8 })],
      { invuln: [[1, 5, 'strike']], throw: { frames: 70, release: [4, 10], escape: 0, damageAt: 64, spends: P }, cancel: [], anim: 'grabSlam', tags: ['commandGrab'] });
  }
  const st = { L: 4, M: 6, H: 8 }[b], rng = { L: 60, M: 78, H: 96 }[b];
  return m('63214' + b, 'Overburden', 'special', '63214' + b, S, st, 2, { L: 32, M: 36, H: 40 }[b],
    [h(st + 1, 2, [16, 0, rng, 160], { L: 1500, M: 1650, H: 1800 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, 8], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 60, release: [3, 8], escape: 0, damageAt: 54, spends: P }, cancel: [], anim: 'grabSlam', tags: ['commandGrab'] });
};
const haulroad = (b) => {
  if (b === 'O') {
    return m('41236MH', 'Haul road, oath', 'oath', '41236MH', S, 10, 24, 20,
      [h(11, 24, [10, 0, 60, 170], 2000, 'throw', 0, 0, { s: 3, knock: 'wallsplat', launch: [10, 4], juggle: 0, meter: [0, 0], stop: 8 })],
      { armor: [[1, 34, 2]], motion: [[6, 34, 10, 0]], throw: { frames: 56, release: [10, 4], escape: 0, damageAt: 50, carry: true, spends: P }, anim: 'runGrab', tags: ['commandGrab', 'armor'] });
  }
  const run = { L: 14, M: 20, H: 26 }[b];
  return m('41236' + b, 'Haul road', 'special', '41236' + b, S, 12, run, 22,
    [h(13, run, [10, 0, 50, 170], { L: 1200, M: 1300, H: 1400 }[b], 'throw', 0, 0, { s: 3, knock: 'down', launch: [9, 5], juggle: 0, meter: [120, 0], stop: 8 })],
    { motion: [[6, 12 + run, 9, 0]], throw: { frames: 48, release: [9, 5], escape: 0, damageAt: 42, carry: true, spends: P }, anim: 'runGrab', tags: ['commandGrab'] });
};
const powder = (b) => {
  if (b === 'O') {
    return m('236MH', 'Powder line, oath', 'oath', '236MH', S, 14, 6, 18,
      [h(15, 6, [10, 40, 70, 130], 1500, 'mid', 30, 22, { s: 3, chip: 150, knock: 'wallsplat', launch: [9, 4] })],
      { armor: [[1, 20, 2]], motion: [[4, 20, 11, 0]], cancel: ['super'], anim: 'shoulderCharge', tags: ['armor', 'wallsplat', 'plus'] });
  }
  const st = { L: 14, M: 17, H: 20 }[b];
  return m('236' + b, 'Powder line', 'special', '236' + b, S, st, 4, { L: 22, M: 24, H: 26 }[b],
    [h(st + 1, 4, [10, 40, 66, 130], { L: 900, M: 1000, H: 1100 }[b], 'mid', 26, 18,
      { s: 3, chip: 100, knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [8, 3] : [0, 0], push: [26, 34] })],
    { armor: [[4, st, 1]], motion: [[4, st + 2, { L: 6, M: 8, H: 10 }[b], 0]], cancel: ['super'], anim: 'shoulderCharge', tags: ['armor'] });
};
const upthrust = (b) => {
  if (b === 'O') {
    return m('623MH', 'Upthrust, oath', 'oath', '623MH', S, 5, 12, 36,
      [h(6, 4, [4, 80, 60, 120], 800, 'mid', 30, 18, { s: 3, chip: 80, launch: [1, 6], juggle: 0 }),
       h(12, 5, [4, 120, 60, 130], 1000, 'mid', 40, 18, { s: 3, chip: 100, knock: 'launch', launch: [1, 12], juggle: 0 })],
      { invuln: [[1, 12, 'all']], motion: [[5, 18, 1, 6]], landing: 12, followOnHit: true, cancel: ['super'], anim: 'risingShoulder', tags: ['reversal', 'antiair', 'launcher'] });
  }
  const st = { L: 5, M: 6, H: 7 }[b];
  const x = {
    L: { invuln: [[1, 7, 'strike']], tags: ['antiair'] },
    M: { armor: [[1, 12, 2]], tags: ['reversal', 'armor'] },
    H: { invuln: [[1, 9, 'strike']], tags: ['reversal', 'antiair'] },
  }[b];
  return m('623' + b, 'Upthrust', 'special', '623' + b, S, st, 8, { L: 30, M: 32, H: 36 }[b],
    [h(st + 1, 8, [4, 90, 60, 130], { L: 1000, M: 1100, H: 1250 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 9, H: 11 }[b]], juggle: 2 })],
    { ...x, motion: [[st, st + 10, 1, 5]], landing: 12, cancel: ['super'], anim: 'risingShoulder' });
};
const bench = (b) => {
  if (b === 'O') {
    return m('22LM', 'Bench blast, oath', 'oath', '22LM', S, 14, 2, 22, [
      h(15, 2, [-60, 0, 120, 40], 600, 'low', 24, 16, { s: 3, chip: 60, knock: 'launch', launch: [0, 9], juggle: 1 })], {
      armor: [[1, 14, 1]],
      projectile: { spawnAt: 15, speed: 6, life: 50, offset: [60, 0], box: [[-30, 0, 60, 34]], hp: 2, both: true, ground: true,
        hit: h(1, 1, [-30, 0, 60, 34], 600, 'low', 24, 16, { s: 3, chip: 60, knock: 'launch', launch: [0, 9], juggle: 1 }) },
      cancel: ['super'], anim: 'stomp', tags: ['projectile', 'low', 'armor'] });
  }
  const life = { L: 20, M: 32, H: 44 }[b];
  return m('22' + b, 'Bench blast', 'special', '22' + b, S, 16, 2, 22, [], {
    projectile: { spawnAt: 17, speed: 6, life, offset: [50, 0], box: [[-28, 0, 56, 30]], hp: 1, ground: true,
      hit: h(1, 1, [-28, 0, 56, 30], 700, 'low', 22, 16, { s: 3, chip: 70, knock: 'launch', launch: [0, 6], juggle: 1 }) },
    cancel: ['super'], anim: 'stomp', tags: ['projectile', 'low'] });
};
const spall = (b) => {
  if (b === 'O') {
    return m('214LM', 'Spall toss, oath', 'oath', '214LM', S, 16, 2, 22, [], {
      projectile: { spawnAt: 17, speed: 6, vy: 8, gravity: 0.5, life: 80, offset: [30, 170], box: [[-24, -24, 48, 48]], hp: 3, count: 3, spread: [4, 6, 8],
        hit: h(1, 1, [-24, -24, 48, 48], 500, 'mid', 22, 16, { s: 3, chip: 50, knock: 'down', launch: [2, 5], juggle: 1 }) },
      cancel: ['super'], anim: 'throwRock', tags: ['projectile'] });
  }
  return m('214' + b, 'Spall toss', 'special', '214' + b, S, 18, 2, 24, [], {
    projectile: { spawnAt: 19, speed: { L: 3.5, M: 5.5, H: 7.5 }[b], vy: 8, gravity: 0.5, life: 80, offset: [30, 170], box: [[-24, -24, 48, 48]], hp: 1,
      hit: h(1, 1, [-24, -24, 48, 48], 800, 'mid', 22, 16, { s: 3, chip: 80, knock: 'none', juggle: 1 }) },
    cancel: ['super'], anim: 'throwRock', tags: ['projectile'] });
};
for (const [g, f] of [['overburden', overburden], ['haulroad', haulroad], ['powder', powder], ['upthrust', upthrust], ['bench', bench], ['spall', spall]]) {
  for (const b of ['L', 'M', 'H', 'O']) { const mv = f(b); mv.group = g; mv.version = b === 'O' ? 'oath' : b; add(mv); }
}

// ---------- super ----------
add(m('236236H', 'Cave-in sermon', 'super', '236236H', S, 7, 4, 40,
  [h(8, 4, [10, 40, 80, 140], 600, 'mid', 60, 26, { s: 4, chip: 200, juggle: 0, meter: [0, 0] }),
   h(9, 1, [10, 40, 80, 140], 3200, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [2, 14], juggle: 0, meter: [0, 0] })],
  { invuln: [[1, 11, 'all']], motion: [[3, 8, 6, 0]], cancel: [], anim: 'superGrab', tags: ['super', 'reversal'], followOnHit: true,
    note: 'Palm strike (frame 8). If it hits, the cinematic plays: he hauls the opponent into the quarry face and brings it down (second hit, 3200, unblockable, only follows a hit). Blocked: the second hit does not happen; the palm is punishable.' }));

// ---------- trait ----------
add(m('T', 'Bear the face', 'trait', 'T', S, 3, 24, 12,
  [h(26, 2, [14, 60, 70, 120], 600, 'mid', 22, 16, { s: 2, push: [40, 40] })],
  { armor: [[4, 25, 2]], cancel: ['special', 'super'], anim: 'traitBrace', tags: ['trait', 'armor'],
    note: 'Brace: frames 4-25 absorb up to 2 hits (any height, not throws); each absorbed hit adds a plate. Ends in a shove on frame 26. Cancel into a special after an absorb.' }));
add(m('2T', 'Shed slate', 'trait', '2T', C, 8, 4, 20,
  [h(9, 4, [[-60, 0, 120, 180]], 900, 'mid', 26, 18, { s: 3, chip: 90, knock: 'launch', launch: [5, 7], juggle: 1 })],
  { requires: { var: 'plates', min: 1, spend: 1 }, invuln: [[1, 9, 'projectile']], cancel: ['super'], anim: 'traitBurst', tags: ['trait'],
    note: 'Spends 1 plate: the slate on his skin bursts outward and hits both sides. With no plates the move does not start.' }));

// ---------- vow ----------
add(m('IX', 'Shift-bell vow', 'vow', 'IX', S, 16, 3, 24,
  [h(17, 3, [14, 100, 64, 70], 200, 'mid', 30, 14, { s: 3, juggle: 0, meter: [0, 0] })],
  { vow: true, anim: 'vowPalm', tags: ['vow'] }));

export default {
  id: 'gravel_saint', name: 'Gravel Saint', realName: 'Tomás Arrieta', health: 11000,
  body: { height: 201, build: 'huge', mass: 1.35, colors: ['#5d6166', '#a8813a', '#5a3b26'] },
  walk: { forward: 3.0, back: 2.5 },
  dash: { forward: [24, 90], back: [26, 70, 6] },
  jump: { prejump: 5, height: 125, frames: 46, forward: 3.8, back: 3.2 },
  hurt: {
    stand: [[-30, 0, 60, 163], [-15, 163, 30, 38]],
    crouch: [[-34, 0, 68, 108], [-15, 108, 30, 28]],
    air: [[-30, 10, 60, 140], [-15, 150, 30, 34]],
  },
  push: { stand: [-28, 0, 56, 190], crouch: [-30, 0, 60, 128], air: [-26, 20, 52, 150] },
  moves,
  trait: { name: 'Slate layers', desc: 'Every hit you block lays stone on your skin. Stone armours your heavy hits; your throws spend it for damage.', vars: { plates: 0 }, start: { plates: 0 }, max: { plates: 3 },
    rules: { gainPerBlock: 1, armorOn: ['5H', '6H', '4H', '3H', '2H', 'special'], armorFrames: 'startup', throwBonusPercentPerPlate: 15, resetEachRound: true } },
  lines: {
    intro: ['Steady now. Steady.', 'I\'ve held up worse than you.', 'Mind your footing, lad. It\'s a long way down.', 'Go on. Take your swing.'],
    win: ['Nobody\'s left behind on my terrace. Not even you. Up you get.', 'Stone\'s patient. So am I.'],
    versus: { caber: 'Nineteen. I know, Fergus. I know.', bramble_and_burr: 'Easy, girl. Call the dog off.', ledger: 'You don\'t get to buy this one.', tremolo: 'Kaito. Come away from the edge.', drydock: 'Finally. Somebody my size.', the_regent: 'Get down off that chair.' },
    super: ['Everybody out! I\'ve got it!'],
    source: 'docs/story/fighters/gravel_saint.md',
  },
};
