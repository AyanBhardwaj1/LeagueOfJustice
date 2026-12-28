import { h, m } from '../lib.mjs';

const S = 'stand', C = 'crouch', A = 'air', D = 'dash';
const CS = ['chain', 'special', 'super'];
const SP = ['special', 'super'];
const moves = [];
const add = (...a) => moves.push(...a);

// ---------- standing lights ----------
add(m('c5L', 'Short stroke', 'normal', '5L', S, 3, 2, 8,
  [h(4, 2, [16, 128, 48, 18], 300, 'high', 13, 10, { s: 0 })],
  { closeWithin: 75, cancel: CS, chain: ['5LL', 'c5M', 'f5M', '2M'], anim: 'jab', tags: ['combo', 'fast'] }));
add(m('f5L', 'Reaching stroke', 'normal', '5L', S, 4, 3, 9,
  [h(5, 3, [18, 126, 62, 18], 300, 'high', 13, 10, { s: 0 })],
  { cancel: CS, chain: ['5LL', 'f5M', '2M'], anim: 'jabLong', tags: ['poke'] }));
add(m('5LL', 'Second stroke', 'normal', '5L', S, 4, 2, 10,
  [h(5, 2, [16, 120, 54, 20], 300, 'high', 14, 10, { s: 0 })],
  { chainOnly: true, cancel: CS, chain: ['5LLL'], anim: 'cross', tags: ['combo'] }));
add(m('5LLL', 'Breaking stroke', 'normal', '5L', S, 6, 3, 18,
  [h(7, 3, [14, 100, 60, 40], 450, 'mid', 20, 14, { s: 1, knock: 'down', launch: [3, 5], push: [20, 22] })],
  { chainOnly: true, cancel: SP, anim: 'hookHeavy', tags: ['combo', 'ender'] }));

// ---------- standing mediums ----------
add(m('c5M', 'Keel knee', 'normal', '5M', S, 5, 3, 13,
  [h(6, 3, [12, 70, 44, 50], 550, 'mid', 18, 14, { s: 1 })],
  { closeWithin: 75, cancel: CS, chain: ['5MM', 'c5H', 'f5H', '2H', '3H'], anim: 'knee', tags: ['combo'] }));
add(m('f5M', 'Long tow', 'normal', '5M', S, 7, 3, 15,
  [h(8, 3, [20, 110, 86, 22], 600, 'mid', 18, 13, { s: 1 })],
  { cancel: CS, chain: ['5MM', 'f5H', '2H'], anim: 'straightLong', tags: ['poke'] }));
add(m('5MM', 'Double tow', 'normal', '5M', S, 7, 3, 16,
  [h(8, 3, [18, 100, 70, 26], 500, 'mid', 20, 14, { s: 1 })],
  { chainOnly: true, cancel: CS, chain: ['5MMH'], anim: 'hook', tags: ['combo'] }));
add(m('5MMH', 'Tow and haul', 'normal', '5H', S, 10, 3, 22,
  [h(11, 3, [10, 90, 56, 80], 800, 'mid', 30, 16, { s: 2, knock: 'launch', launch: [1, 10] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher', 'combo'] }));

// ---------- standing heavies ----------
add(m('c5H', 'Hull breaker', 'normal', '5H', S, 7, 3, 20,
  [h(8, 3, [12, 80, 52, 70], 850, 'mid', 23, 17, { s: 2 })],
  { closeWithin: 80, cancel: CS, chain: ['5HH'], anim: 'hammerFist', tags: ['combo'] }));
add(m('f5H', 'Breaker swing', 'normal', '5H', S, 11, 4, 20,
  [h(12, 4, [24, 96, 100, 40], 950, 'mid', 24, 17, { s: 2, push: [22, 28] })],
  { cancel: SP, anim: 'swingWide', tags: ['poke'] }));
add(m('5HH', 'Following sea', 'normal', '5H', S, 9, 3, 24,
  [h(10, 3, [14, 90, 66, 50], 750, 'mid', 24, 16, { s: 2, knock: 'down', launch: [6, 6] })],
  { chainOnly: true, cancel: SP, anim: 'backhand', tags: ['combo', 'ender'] }));

// ---------- crouching ----------
add(m('2L', 'Ankle tap', 'normal', '2L', C, 3, 2, 8,
  [h(4, 2, [16, 0, 50, 24], 250, 'low', 12, 9, { s: 0 })],
  { cancel: CS, chain: ['2LL', 'c5L', 'f5L', '2M'], anim: 'lowJab', tags: ['low', 'fast', 'combo'] }));
add(m('2LL', 'Second tap', 'normal', '2L', C, 4, 2, 9,
  [h(5, 2, [16, 0, 54, 24], 250, 'low', 13, 9, { s: 0 })],
  { chainOnly: true, cancel: CS, chain: ['2M'], anim: 'lowJab', tags: ['low', 'combo'] }));
add(m('2M', 'Silt kick', 'normal', '2M', C, 6, 3, 15,
  [h(7, 3, [20, 0, 80, 26], 500, 'low', 17, 13, { s: 1 })],
  { cancel: CS, chain: ['2MM', '2H'], anim: 'lowKick', tags: ['low', 'poke', 'combo'] }));
add(m('2MM', 'Silt flick', 'normal', '2M', C, 8, 3, 16,
  [h(9, 3, [14, 60, 60, 50], 450, 'mid', 19, 14, { s: 1 })],
  { chainOnly: true, cancel: CS, chain: ['2MH'], anim: 'risingKnee', tags: ['combo'] }));
add(m('2MH', 'Silt rise', 'normal', '2H', C, 11, 3, 24,
  [h(12, 3, [10, 80, 54, 90], 750, 'mid', 30, 15, { s: 2, knock: 'launch', launch: [0, 11] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher', 'combo'] }));
add(m('2H', 'Seabed sweep', 'normal', '2H', C, 9, 3, 24,
  [h(10, 3, [20, 0, 100, 22], 850, 'low', 20, 14, { s: 2, knock: 'down', launch: [0, 3] })],
  { cancel: SP, anim: 'sweep', tags: ['low', 'knockdown'] }));

// ---------- command normals ----------
add(m('6L', 'Wading step', 'command', '6L', S, 7, 2, 10,
  [h(8, 2, [16, 120, 50, 22], 350, 'high', 15, 13, { s: 0 })],
  { motion: [[1, 7, 6, 0]], cancel: ['chain', 'super'], chain: ['6LL'], anim: 'stepJab', tags: ['plus'] }));
add(m('6LL', 'Wading step twice', 'command', '6L', S, 7, 2, 12,
  [h(8, 2, [16, 110, 54, 24], 350, 'mid', 16, 12, { s: 0 })],
  { chainOnly: true, motion: [[1, 7, 4, 0]], cancel: SP, anim: 'stepJab', tags: ['combo'] }));
add(m('4L', 'Slap water', 'command', '4L', S, 4, 3, 10,
  [h(5, 3, [10, 150, 46, 40], 300, 'high', 14, 11, { s: 0 })],
  { cancel: CS, chain: ['4LL'], anim: 'palmHigh', tags: ['antiair', 'fast'] }));
add(m('4LL', 'Slap twice', 'command', '4L', S, 5, 3, 12,
  [h(6, 3, [10, 140, 50, 44], 300, 'high', 14, 10, { s: 0 })],
  { chainOnly: true, cancel: SP, anim: 'palmHigh', tags: ['combo'] }));
add(m('3L', 'Shin skim', 'command', '3L', C, 5, 2, 11,
  [h(6, 2, [18, 0, 60, 22], 280, 'low', 13, 10, { s: 0 })],
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(m('3LL', 'Skim and rise', 'command', '3L', C, 6, 3, 12,
  [h(7, 3, [14, 80, 56, 40], 320, 'mid', 15, 11, { s: 0 })],
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(m('6M', 'Crest overhead', 'command', '6M', S, 18, 3, 14,
  [h(19, 3, [14, 90, 60, 80], 650, 'overhead', 18, 14, { s: 1 })],
  { motion: [[4, 18, 2, 0]], cancel: ['chain', 'super'], chain: ['6MM'], anim: 'overheadChop', tags: ['overhead'] }));
add(m('6MM', 'Crest twice', 'command', '6M', S, 10, 3, 18,
  [h(11, 3, [14, 80, 58, 60], 550, 'mid', 22, 14, { s: 1, knock: 'down', launch: [4, 5] })],
  { chainOnly: true, cancel: SP, anim: 'hammerFist', tags: ['combo', 'ender'] }));
add(m('4M', 'Mooring hook', 'command', '4M', S, 6, 8, 14,
  [h(7, 2, [14, 110, 50, 30], 300, 'mid', 16, 12, { s: 0 }), h(13, 2, [14, 104, 54, 30], 350, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'doubleHook', tags: ['combo'] }));
add(m('4MM', 'Mooring pull', 'command', '4M', S, 9, 3, 18,
  [h(10, 3, [12, 90, 60, 40], 450, 'mid', 26, 12, { s: 1, push: [4, 10] })],
  { chainOnly: true, cancel: SP, anim: 'pullBack', tags: ['combo'] }));
add(m('3M', 'Sliding line', 'command', '3M', C, 10, 8, 16,
  [h(11, 8, [10, 0, 70, 30], 600, 'low', 22, 14, { s: 1, knock: 'down', launch: [1, 4] })],
  { motion: [[4, 18, 7, 0]], cancel: ['chain', 'special', 'super'], chain: ['3MH'], anim: 'slide', tags: ['low', 'knockdown'] }));
add(m('3MH', 'Slide up', 'command', '3H', C, 10, 3, 24,
  [h(11, 3, [6, 60, 56, 100], 700, 'mid', 30, 15, { s: 2, knock: 'launch', launch: [0, 10] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher'] }));
add(m('6H', 'Sea anchor', 'command', '6H', S, 16, 3, 20,
  [h(17, 3, [16, 80, 70, 70], 1000, 'mid', 26, 16, { s: 2, knock: 'wallsplat', launch: [8, 3] })],
  { motion: [[6, 16, 3, 0]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'shoulderCharge', tags: ['wallsplat'] }));
add(m('6HH', 'Anchor chain', 'command', '6H', S, 12, 4, 22,
  [h(13, 4, [12, 60, 80, 60], 700, 'mid', 26, 14, { s: 2, knock: 'down', launch: [5, 5] })],
  { chainOnly: true, cancel: ['super'], anim: 'swingWide', tags: ['ender'] }));
add(m('4H', 'Breakwater', 'command', '4H', S, 8, 4, 20,
  [h(9, 4, [4, 140, 58, 70], 850, 'high', 22, 16, { s: 2, launch: [1, 6] })],
  { cancel: CS, chain: ['4HH'], anim: 'risingPalm', tags: ['antiair'] }));
add(m('4HH', 'Breakwater rise', 'command', '4H', S, 10, 3, 24,
  [h(11, 3, [4, 140, 54, 80], 650, 'high', 26, 14, { s: 2, knock: 'launch', launch: [1, 9] })],
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['antiair', 'launcher'] }));
add(m('3H', 'Spring tide', 'command', '3H', S, 9, 3, 24,
  [h(10, 3, [8, 70, 56, 100], 800, 'mid', 30, 15, { s: 2, knock: 'launch', launch: [1, 11] })],
  { cancel: SP, anim: 'uppercut', tags: ['launcher'] }));
add(m('1H', 'Riverbed drag', 'command', '1H', C, 14, 4, 26,
  [h(15, 4, [10, 0, 110, 20], 900, 'low', 20, 14, { s: 2, knock: 'hard', launch: [2, 2] })],
  { cancel: ['super'], anim: 'sweepSpin', tags: ['low', 'knockdown'] }));

// ---------- dash attacks ----------
add(m('dL', 'Rip current', 'command', '5L', D, 6, 3, 12,
  [h(7, 3, [16, 110, 56, 30], 400, 'mid', 16, 12, { s: 0 })],
  { motion: [[1, 8, 4, 0]], cancel: CS, chain: ['c5M', 'f5M', '2M'], anim: 'stepJab', tags: ['combo'] }));
add(m('dM', 'Undercurrent knee', 'command', '5M', D, 8, 3, 15,
  [h(9, 3, [12, 60, 54, 60], 600, 'mid', 19, 14, { s: 1 })],
  { motion: [[1, 9, 5, 0]], cancel: CS, chain: ['c5H', '3H'], anim: 'knee', tags: ['combo'] }));
add(m('dH', 'Breaching shoulder', 'command', '5H', D, 10, 4, 20,
  [h(11, 4, [10, 80, 60, 80], 900, 'mid', 24, 16, { s: 2, knock: 'wallsplat', launch: [7, 3] })],
  { motion: [[1, 12, 6, 0]], cancel: SP, anim: 'shoulderCharge', tags: ['wallsplat'] }));

// ---------- air ----------
const LAND = 'land';
add(m('j.L', 'Spray knee', 'air', 'j.L', A, 4, 8, 8,
  [h(5, 8, [4, -20, 44, 50], 350, 'overhead', 14, 10, { s: 0 })],
  { cancel: ['chain'], chain: ['j.LL', 'j.M', 'j.H'], landing: 4, anim: 'airKnee', tags: ['jumpin', 'fast'] }));
add(m('j.LL', 'Spray twice', 'air', 'j.L', A, 4, 5, 10,
  [h(5, 5, [4, -20, 46, 50], 300, 'overhead', 14, 10, { s: 0 })],
  { chainOnly: true, cancel: ['chain'], chain: ['j.M', 'j.H'], landing: 4, anim: 'airKnee', tags: ['air'] }));
add(m('j.M', 'Drift elbow', 'air', 'j.M', A, 6, 5, 12,
  [h(7, 5, [6, -10, 50, 50], 550, 'overhead', 17, 13, { s: 1 })],
  { cancel: ['chain', 'special'], chain: ['j.MM', 'j.H'], landing: 4, anim: 'airElbow', tags: ['jumpin', 'airtoair'] }));
add(m('j.MM', 'Drift and turn', 'air', 'j.M', A, 6, 4, 12,
  [h(7, 4, [6, -10, 52, 50], 450, 'overhead', 17, 13, { s: 1, knock: 'down', launch: [3, -4] })],
  { chainOnly: true, cancel: [], landing: 6, anim: 'airPunch', tags: ['air'] }));
add(m('j.H', 'Breaker fall', 'air', 'j.H', A, 8, 6, 14,
  [h(9, 6, [-6, -40, 60, 60], 850, 'overhead', 20, 15, { s: 2 })],
  { cancel: ['chain', 'special'], chain: ['j.HH'], landing: 4, anim: 'airHammer', tags: ['jumpin', 'crossup'] }));
add(m('j.HH', 'Breaker follow', 'air', 'j.H', A, 8, 4, 14,
  [h(9, 4, [0, -30, 56, 60], 600, 'overhead', 20, 14, { s: 2, knock: 'bounce', launch: [1, -8] })],
  { chainOnly: true, landing: 8, anim: 'airHammer', tags: ['air', 'bounce'] }));
add(m('j.2M', 'Diving knee', 'air', 'j.2M', A, 6, 10, 10,
  [h(7, 10, [0, -40, 40, 50], 500, 'overhead', 16, 12, { s: 1 })],
  { motion: [[1, 16, 1, -3]], cancel: ['chain'], chain: ['j.H'], landing: 6, anim: 'airKneeDown', tags: ['jumpin'] }));
add(m('j.2H', 'Plummet heel', 'air', 'j.2H', A, 10, 20, 4,
  [h(11, 20, [-4, -50, 50, 50], 800, 'overhead', 20, 14, { s: 2, knock: 'bounce', launch: [0, -6] })],
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 12, anim: 'axeKick', tags: ['overhead', 'bounce'] }));
add(m('j.4H', 'Backwash', 'air', 'j.4H', A, 9, 5, 14,
  [h(10, 5, [-60, -20, 60, 50], 800, 'overhead', 19, 14, { s: 2 })],
  { cancel: [], landing: 4, anim: 'airBackKick', tags: ['crossup'] }));
add(m('j.6M', 'Spindrift', 'air', 'j.6M', A, 7, 8, 12,
  [h(8, 3, [10, 0, 54, 40], 300, 'overhead', 15, 11, { s: 0 }), h(13, 3, [10, -10, 54, 40], 350, 'overhead', 16, 12, { s: 1 })],
  { cancel: ['special'], landing: 4, anim: 'airSpin', tags: ['airtoair'] }));

// ---------- throws ----------
add(m('X', 'Lifeline toss', 'throw', 'X', S, 4, 2, 22,
  [h(5, 2, [14, 40, 46, 120], 1200, 'throw', 0, 0, { s: 2, knock: 'down', launch: [9, 6], juggle: 0, meter: [100, 0], stop: 6 })],
  { throw: { frames: 44, release: [9, 6], escape: 7, damageAt: 40 }, anim: 'throwForward', tags: ['throw'] }));
add(m('4X', 'Turnover', 'throw', '4X', S, 4, 2, 22,
  [h(5, 2, [14, 40, 46, 120], 1200, 'throw', 0, 0, { s: 2, knock: 'down', launch: [-8, 6], juggle: 0, meter: [100, 0], stop: 6 })],
  { throw: { frames: 48, release: [-8, 6], escape: 7, damageAt: 42, swapSides: true }, anim: 'throwBack', tags: ['throw'] }));

// ---------- specials ----------
const brine = (b) => {
  const sp = { L: 5, M: 7.5, H: 10, O: 9 }[b];
  if (b === 'O') {
    return m('236LM', 'Brine lance, oath', 'oath', '236LM', S, 10, 2, 24, [], {
      projectile: { spawnAt: 11, speed: sp, life: 80, offset: [50, 100], box: [[-30, -18, 70, 36]], hp: 2, hitsMax: 2, hitEvery: 8,
        hit: h(1, 1, [-30, -18, 70, 36], 550, 'mid', 22, 18, { s: 3, chip: 90, knock: 'launch', launch: [3, 8], juggle: 1, meter: [0, 0] }) },
      cancel: ['super'], anim: 'castForward', tags: ['projectile'] });
  }
  return m('236' + b, 'Brine lance', 'special', '236' + b, S, 11, 2, 26, [], {
    projectile: { spawnAt: 12, speed: sp, life: 90, offset: [50, 100], box: [[-25, -15, 60, 30]], hp: 1,
      hit: h(1, 1, [-25, -15, 60, 30], 700, 'mid', 26, 20, { s: 3, chip: 90, meter: [80, 40] }) },
    cancel: ['super'], anim: 'castForward', tags: ['projectile'] });
};
const surfacing = (b) => {
  if (b === 'O') {
    return m('623MH', 'Surfacing, oath', 'oath', '623MH', S, 5, 16, 34,
      [h(6, 3, [6, 60, 50, 110], 600, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 60 }),
       h(11, 3, [6, 90, 50, 120], 500, 'mid', 30, 18, { s: 3, launch: [1, 8], juggle: 0, chip: 50 }),
       h(16, 4, [4, 120, 50, 120], 700, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 70 })],
      { invuln: [[1, 12, 'all']], motion: [[5, 22, 1.5, 7]], landing: 10, followOnHit: true, cancel: ['super'], anim: 'risingUppercut', tags: ['reversal', 'antiair', 'launcher'] });
  }
  const st = { L: 3, M: 4, H: 5 }[b], dm = { L: 900, M: 1000, H: 1100 }[b], inv = { L: 5, M: 6, H: 8 }[b];
  return m('623' + b, 'Surfacing', 'special', '623' + b, S, st, 10, { L: 26, M: 30, H: 34 }[b],
    [h(st + 1, 10, [6, 70, 50, 120], dm, 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1.5, { L: 9, M: 11, H: 12 }[b]], juggle: 2, chip: 0 })],
    { invuln: [[1, inv, b === 'L' ? 'strike' : 'strike']], motion: [[st, st + 12, 1.5, { L: 6, M: 7, H: 8 }[b]]], landing: 10, cancel: ['super'], anim: 'risingUppercut', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
const sounding = (b) => {
  if (b === 'O') {
    return m('214MH', 'Sounding line, oath', 'oath', '214MH', S, 12, 10, 18,
      [h(13, 4, [10, 90, 70, 50], 600, 'mid', 22, 18, { s: 3, chip: 60 }),
       h(19, 4, [10, 90, 80, 50], 700, 'mid', 30, 22, { s: 3, chip: 70, knock: 'wallsplat', launch: [8, 4] })],
      { armor: [[1, 14, 1]], motion: [[3, 18, 10, 0]], cancel: ['super'], anim: 'rushPunch', tags: ['armor', 'wallsplat', 'plus'] });
  }
  const st = { L: 12, M: 15, H: 18 }[b], dist = { L: 8, M: 10, H: 12 }[b];
  return m('214' + b, 'Sounding line', 'special', '214' + b, S, st, 4, { L: 18, M: 20, H: 20 }[b],
    [h(st + 1, 4, [10, 90, 70, 50], { L: 800, M: 850, H: 900 }[b], 'mid', 24, { L: 18, M: 18, H: 20 }[b],
      { s: 3, chip: 60, knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [7, 3] : [0, 0], push: [24, 30] })],
    { motion: [[3, st + 2, dist, 0]], cancel: ['super'], anim: 'rushPunch', tags: ['rush'] });
};
const bell = (b) => {
  if (b === 'O') {
    return m('22LM', 'Pressure bell, oath', 'oath', '22LM', S, 14, 2, 16, [], {
      projectile: { spawnAt: 15, speed: 2, life: 300, offset: [120, 110], box: [[-30, -30, 60, 60]], hp: 2, hitsMax: 2, hitEvery: 10,
        hit: h(1, 1, [-30, -30, 60, 60], 450, 'mid', 26, 18, { s: 3, chip: 50, knock: 'launch', launch: [0, 10], juggle: 1 }) },
      cancel: ['super'], anim: 'castUp', tags: ['projectile', 'trap'] });
  }
  return m('22' + b, 'Pressure bell', 'special', '22' + b, S, 16, 2, 18, [], {
    projectile: { spawnAt: 17, speed: 0, life: 240, offset: [{ L: 100, M: 180, H: 260 }[b], 110], box: [[-26, -26, 52, 52]], hp: 1,
      hit: h(1, 1, [-26, -26, 52, 52], 600, 'mid', 30, 18, { s: 3, chip: 60, knock: 'launch', launch: [0, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'castUp', tags: ['projectile', 'trap'] });
};
const breach = (b) => {
  if (b === 'O') {
    return m('41236LM', 'Breaching leap, oath', 'oath', '41236LM', S, 16, 6, 18,
      [h(17, 3, [0, 40, 70, 90], 600, 'overhead', 22, 16, { s: 3, chip: 60 }),
       h(21, 2, [0, 0, 80, 60], 600, 'mid', 30, 18, { s: 3, chip: 60, knock: 'bounce', launch: [1, -8] })],
      { motion: [[3, 12, 7, 6], [13, 17, 6, -12]], cancel: ['super'], anim: 'leapAxe', tags: ['overhead', 'bounce'] });
  }
  const st = { L: 18, M: 22, H: 26 }[b];
  return m('41236' + b, 'Breaching leap', 'special', '41236' + b, S, st, 3, 16,
    [h(st + 1, 3, [0, 30, 70, 100], { L: 700, M: 750, H: 800 }[b], 'overhead', 20, 15, { s: 3, chip: 60 })],
    { motion: [[3, 2 + (st - 2) / 2, { L: 4, M: 6, H: 8 }[b], 7], [3 + (st - 2) / 2, st, { L: 4, M: 6, H: 8 }[b], -7]], invuln: [[3, st - 4, 'throw']], cancel: ['super'], anim: 'leapAxe', tags: ['overhead'] });
};
const plunge = (b) => {
  if (b === 'O') {
    return m('j.214LM', 'Deep plunge, oath', 'oath', 'j.214LM', A, 6, 30, 4,
      [h(7, 10, [0, -50, 50, 60], 500, 'overhead', 20, 15, { s: 3, chip: 40 }),
       h(18, 18, [0, -50, 50, 60], 600, 'overhead', 30, 16, { s: 3, chip: 50, knock: 'bounce', launch: [1, -8] })],
      { motion: [[4, 36, 6, -9]], until: 'land', landing: 10, cancel: ['super'], anim: 'diveKick', tags: ['air', 'bounce'] });
  }
  const ang = { L: [3, -12], M: [6, -10], H: [9, -8] }[b];
  return m('j.214' + b, 'Deep plunge', 'special', 'j.214' + b, A, 6, 30, 4,
    [h(7, 30, [0, -50, 50, 60], { L: 600, M: 650, H: 700 }[b], 'overhead', 18, 13, { s: 3, chip: 40 })],
    { motion: [[4, 36, ang[0], ang[1]]], until: 'land', landing: { L: 12, M: 12, H: 14 }[b], cancel: [], anim: 'diveKick', tags: ['air'] });
};
for (const [g, f] of [['brine', brine], ['surfacing', surfacing], ['sounding', sounding], ['bell', bell], ['breach', breach], ['plunge', plunge]]) {
  for (const b of ['L', 'M', 'H', 'O']) { const mv = f(b); mv.group = g; mv.version = b === 'O' ? 'oath' : b; add(mv); }
}

// ---------- super ----------
add(m('236236H', 'Fathom crush', 'super', '236236H', S, 7, 30, 36,
  [h(8, 6, [10, 0, 110, 170], 700, 'mid', 40, 24, { s: 4, chip: 120, juggle: 0, launch: [2, 0], meter: [0, 0] }),
   h(16, 4, [10, 0, 110, 170], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0] }),
   h(22, 4, [10, 0, 110, 170], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0] }),
   h(28, 4, [10, 0, 110, 200], 700, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0] }),
   h(34, 3, [10, 0, 110, 220], 900, 'mid', 60, 24, { s: 4, chip: 140, knock: 'hard', launch: [6, 12], juggle: 0, meter: [0, 0] })],
  { invuln: [[1, 14, 'all']], motion: [[8, 20, 8, 0]], cancel: [], anim: 'superWave', tags: ['super', 'reversal'], note: 'Freeze 40 frames of super flash before frame 1 (camera); the opponent can not act during the flash.' }));

// ---------- trait ----------
add(m('T', 'Undertow', 'trait', 'T', S, 4, 60, 10, [],
  { hold: true, cancel: ['special', 'super'], requires: { var: 'tide', min: 200 }, anim: 'traitPull', tags: ['trait'],
    note: 'Hold T. While held and tide > 0: tide drains 10 per frame; a grounded opponent within 520 cm is drawn 1.6 cm per frame toward her (0.8 if blocking or airborne); enemy projectiles moving toward her go 30 percent faster and bend toward her chest. Cancel into any special while pulling.' }));
add(m('2T', 'Ebb', 'trait', '2T', C, 8, 6, 16,
  [h(9, 6, [0, 0, 160, 160], 0, 'unblockable', 18, 18, { s: 1, push: [60, 60], juggle: 0, meter: [0, 0], stop: 4 })],
  { requires: { var: 'tide', min: 150, spend: 150 }, cancel: ['special'], anim: 'traitPush', tags: ['trait'],
    note: 'Pushes the opponent 60 cm away over 10 frames (no damage, no stun) and her next Brine lance within 120 frames flies 50 percent faster.' }));

// ---------- vow ----------
add(m('IX', 'Tidemark vow', 'vow', 'IX', S, 14, 3, 22,
  [h(15, 3, [12, 90, 60, 60], 200, 'mid', 30, 14, { s: 3, juggle: 0, meter: [0, 0] })],
  { vow: true, cancel: [], anim: 'vowPalm', tags: ['vow'] }));

export default {
  id: 'meridian', name: 'Meridian', realName: 'Adaeze Okoro', health: 10000,
  body: { height: 182, build: 'broad', mass: 1.0, colors: ['#c9b79c', '#8c3b22', '#2d6f7a'] },
  walk: { forward: 4.2, back: 3.4 },
  dash: { forward: [18, 110], back: [22, 90, 8] },
  jump: { prejump: 4, height: 150, frames: 42, forward: 4.8, back: 4.0 },
  hurt: {
    stand: [[-22, 0, 44, 150], [-12, 150, 26, 32]],
    crouch: [[-26, 0, 52, 96], [-14, 96, 28, 24]],
    air: [[-22, 10, 44, 120], [-12, 130, 26, 30]],
  },
  push: { stand: [-20, 0, 40, 170], crouch: [-22, 0, 44, 110], air: [-18, 20, 36, 130] },
  moves,
  trait: { name: 'Undertow', desc: 'Hold Trait to pull the tide toward you: it drags your opponent in and bends their shots.', vars: { tide: 0, ebbBoost: 1 }, start: { tide: 1000 }, max: { tide: 1000 } },
  lines: {
    intro: ['Hold your breath. This\'ll be quick.', 'I\'ve pulled bigger than you out of the water.', 'Come on, then. Tide\'s turning.', 'Last chance to swim for it.'],
    win: ['Breathe. You\'re all right. You\'re up.', 'Tide always comes back. So do I.'],
    versus: { velvet_hammer: 'Gloves up, Coach. Like you taught me.', drydock: 'Hanne. Put the hook down, love.', mirrorjack: 'You\'ve got something of mine.', ninefold: 'You owe a lot of people an apology. Start with me.', the_regent: 'You\'ve never been in deep water, have you?', meridian: 'Two of us? Good. Twice the rescues.' },
    super: ['Nobody stays down there!'],
    source: 'docs/story/fighters/meridian.md',
  },
};
