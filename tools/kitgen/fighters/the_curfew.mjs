// The Curfew (Ilse Brandt): night detective. No powers: gadgets, a grapple line, smoke, caltrops, a counter, and
// cable cordons that close off the floor. Long, slightly slow normals.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 176;
const moves = baseKit({
  h: H, reach: 1.1, spd: 1, lspd: 4, rec: 1, hs: 1, bs: 0, dmg: 1.0,
  names: {
    c5L: 'Shoulder tap', f5L: 'Lead jab', '5LL': 'Follow-up', '5LLL': 'Collared',
    c5M: 'Alley elbow', f5M: 'Stakeout jab', '5MM': 'Tail them', '5MMH': 'Lifting hook',
    c5H: 'Gauntlet drop', f5H: 'Coat swing', '5HH': 'Case closed',
    '2L': 'Kerb tap', '2LL': 'Kerb again', '2M': 'Shin check', '2MM': 'Under the arm', '2MH': 'Dead to rights', '2H': 'Dragnet sweep',
    dL: 'Night step', dM: 'Patrol knee', dH: 'Doorway charge',
    'j.L': 'Cold knee', 'j.LL': 'Cold knee twice', 'j.M': 'Rooftop elbow', 'j.MM': 'Rooftop turn', 'j.H': 'Drop in', 'j.HH': 'Drop again',
    'j.2M': 'Steep knee', 'j.4H': 'Behind you', 'j.6M': 'Coat spin',
  },
  anims: { f5M: 'armThrust', f5H: 'coatSwing', c5H: 'gauntletDrop', '5MMH': 'liftingHook', '2MH': 'liftingHook' },
  over: {
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '6M'] },
    f5M: { f: [8, 3, 15], b: [20, 0.6, 92, 22] },
    f5H: { f: [12, 4, 20], b: [24, 0.5, 108, 46], push: [24, 30] },
    '2M': { b: [20, 0, 88, 24] },
    dH: { anim: 'shoulderCharge' },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Pocket jab', 'command', '6L', S, [9, 2, 11], [380, 'high', 15, 12], [22, 120, 88, 18], { s: 0 },
  { cancel: ['chain', 'super'], chain: ['6LL'], anim: 'pocketJab', tags: ['poke'] }));
add(one('6LL', 'Pocket twice', 'command', '6L', S, [7, 2, 14], [360, 'mid', 17, 12], [18, 100, 70, 30], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'pocketJab', tags: ['combo'] }));
add(one('4L', 'Raised gauntlet', 'command', '4L', S, [5, 4, 12], [320, 'high', 15, 11], [4, 140, 50, 50], { s: 0 },
  { cancel: CS, chain: ['4LL'], anim: 'gauntletRaise', tags: ['antiair', 'fast'] }));
add(one('4LL', 'Gauntlet lock', 'command', '4L', S, [6, 3, 14], [300, 'high', 18, 11], [6, 140, 54, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'gauntletRaise', tags: ['combo'] }));
add(one('3L', 'Ankle check', 'command', '3L', C, [6, 2, 11], [280, 'low', 13, 10], [20, 0, 64, 20], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(one('3LL', 'Check and rise', 'command', '3L', C, [7, 3, 13], [320, 'mid', 16, 11], [16, 60, 56, 40], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(one('6M', 'Overhand', 'command', '6M', S, [20, 3, 14], [650, 'overhead', 18, 14], [14, 100, 64, 80], { s: 1 },
  { motion: [[4, 20, 1.5, 0]], cancel: ['chain', 'super'], chain: ['6MM'], anim: 'overheadChop', tags: ['overhead'] }));
add(one('6MM', 'Book them', 'command', '6M', S, [10, 3, 18], [550, 'mid', 22, 14], [14, 80, 60, 60], { s: 1, knock: 'down', launch: [4, 5] },
  { chainOnly: true, cancel: SP, anim: 'hammerFist', tags: ['combo', 'ender'] }));
add(one('4M', 'Brace', 'command', '4M', S, [10, 3, 18], [600, 'mid', 20, 14], [14, 60, 60, 90], { s: 1 },
  { armor: [[3, 10, 1]], cancel: CS, chain: ['6H'], anim: 'coatBrace', tags: ['armor'] }));
add(one('3M', 'Sweep the street', 'command', '3M', C, [9, 3, 17], [500, 'low', 20, 14], [24, 0, 116, 20], { s: 1 },
  { cancel: ['special', 'super'], anim: 'lowSweepLong', tags: ['low', 'poke'] }));
add(one('6H', 'Door breaker', 'command', '6H', S, [16, 3, 20], [1000, 'mid', 26, 16], [16, 80, 74, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[6, 16, 3, 0]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'doorCharge', tags: ['wallsplat'] }));
add(one('6HH', 'Off its hinges', 'command', '6H', S, [12, 4, 22], [700, 'mid', 26, 14], [12, 60, 84, 60], { s: 2, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: ['super'], anim: 'coatSwing', tags: ['ender'] }));
add(one('4H', 'Rising arc', 'command', '4H', S, [9, 5, 21], [850, 'high', 22, 16], [0, 130, 72, 90], { s: 2, launch: [1, 6] },
  { cancel: CS, chain: ['4HH'], anim: 'risingArc', tags: ['antiair'] }));
add(one('4HH', 'Arc and lift', 'command', '4H', S, [10, 3, 24], [650, 'high', 26, 14], [4, 140, 56, 80], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Confession', 'command', '3H', S, [10, 3, 25], [800, 'mid', 30, 15], [8, 70, 60, 100], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'liftingHook', tags: ['launcher'] }));
add(one('1H', 'Grate drag', 'command', '1H', C, [15, 4, 27], [900, 'low', 20, 14], [12, 0, 124, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'sweepSpin', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Rooftop stomp', 'air', 'j.2H', A, [11, 20, 4], [800, 'overhead', 20, 14], [-4, -50, 54, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 14, anim: 'stomp', tags: ['overhead', 'bounce'] }));

// ---------- specials ----------
const roller = (b) => b === 'O'
  ? m('236LM', 'Stun flare, oath', 'oath', '236LM', S, 12, 2, 20, [], {
    projectile: { spawnAt: 13, speed: 0, life: 20, offset: [140, 0], count: 2, spread: 120, box: [[-30, 0, 60, 150]], hp: 3, hitsMax: 1,
      hit: h(1, 1, [-30, 0, 60, 150], 600, 'mid', 24, 18, { s: 3, chip: 70, knock: 'launch', launch: [0, 9], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'throwFlare', tags: ['projectile', 'zone'] })
  : m('236' + b, 'Stun flare', 'special', '236' + b, S, 15, 2, 22, [], {
    projectile: { spawnAt: 16, speed: 0, life: 20, offset: [{ L: 140, M: 210, H: 280 }[b], 0], box: [[-30, 0, 60, 150]], hp: 3, hitsMax: 1,
      hit: h(1, 1, [-30, 0, 60, 150], 750, 'mid', 28, 18, { s: 3, chip: 80, meter: [80, 40] }) },
    cancel: ['super'], anim: 'throwFlare', tags: ['projectile', 'zone'] });
const section = (b) => {
  if (b === 'O') return m('214LM', 'Coat charge, oath', 'oath', '214LM', S, 11, 12, 18,
    [h(12, 4, [10, 0, 80, 150], 550, 'mid', 22, 18, { s: 3, chip: 60, push: [10, 14] }),
     h(19, 4, [10, 0, 90, 150], 700, 'mid', 30, 22, { s: 3, chip: 70, knock: 'wallsplat', launch: [8, 4] })],
    { armor: [[1, 14, 1]], invuln: [[1, 18, 'projectile']], motion: [[3, 20, 9, 0]], cancel: ['super'], anim: 'coatCharge', tags: ['armor', 'wallsplat', 'rush'] });
  const st = { L: 12, M: 14, H: 16 }[b];
  return m('214' + b, 'Coat charge', 'special', '214' + b, S, st, 6, 20,
    [h(st + 1, 6, [10, 0, 80, 150], { L: 800, M: 850, H: 900 }[b], 'mid', 24, 18,
      { s: 3, chip: 60, push: [26, 32], knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [7, 3] : [0, 0] })],
    { invuln: [[1, st + 6, 'projectile']], motion: [[3, st + 4, { L: 8, M: 10, H: 12 }[b], 0]], cancel: ['super'], anim: 'coatCharge', tags: ['rush', 'antizone'] });
};
const seal = (b) => {
  if (b === 'O') return m('623MH', 'Collar lift, oath', 'oath', '623MH', S, 5, 14, 34,
    [h(6, 4, [6, 0, 56, 130], 650, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 60 }),
     h(14, 4, [6, 60, 56, 140], 800, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [1, 12], juggle: 0, chip: 70 })],
    { invuln: [[1, 12, 'all']], cancel: ['super'], anim: 'risingCollar', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Collar lift', 'special', '623' + b, S, st, 8, { L: 28, M: 31, H: 34 }[b],
    [h(st + 1, 8, [6, 0, 54, 130], { L: 900, M: 1000, H: 1100 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 4, M: 6, H: 7 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'risingCollar', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
const siren = (b) => b === 'O'
  ? m('22LM', 'Caltrops, oath', 'oath', '22LM', S, 15, 2, 18, [], {
    projectile: { spawnAt: 16, speed: 7, life: 70, offset: [40, 0], ground: true, box: [[-34, 0, 68, 34]], hp: 2, hitsMax: 2, hitEvery: 10,
      hit: h(1, 1, [-34, 0, 68, 34], 450, 'low', 22, 16, { s: 3, chip: 50, knock: 'down', launch: [1, 4], juggle: 1 }) },
    cancel: ['super'], anim: 'caltropToss', tags: ['projectile', 'low'] })
  : m('22' + b, 'Caltrops', 'special', '22' + b, S, 18, 2, 20, [], {
    projectile: { spawnAt: 19, speed: { L: 4, M: 6, H: 8 }[b], life: 70, offset: [40, 0], ground: true, box: [[-30, 0, 60, 30]], hp: 1,
      hit: h(1, 1, [-30, 0, 60, 30], 500, 'low', 22, 16, { s: 3, chip: 60 }) },
    cancel: ['super'], anim: 'caltropToss', tags: ['projectile', 'low'] });
const rolling = (b) => b === 'O'
  ? m('41236LM', 'Smoke canister, oath', 'oath', '41236LM', S, 14, 2, 18, [], {
    projectile: { spawnAt: 15, speed: 4, life: 140, offset: [60, 0], box: [[-22, 0, 44, 110]], hp: 5, hitsMax: 3, hitEvery: 14,
      hit: h(1, 1, [-22, 0, 44, 110], 400, 'mid', 24, 18, { s: 3, chip: 40, knock: 'wallsplat', launch: [6, 3], juggle: 1 }) },
    cancel: ['super'], anim: 'canisterRoll', tags: ['projectile', 'zone'] })
  : m('41236' + b, 'Smoke canister', 'special', '41236' + b, S, 17, 2, 22, [], {
    projectile: { spawnAt: 18, speed: { L: 2, M: 3, H: 4 }[b], life: 120, offset: [60, 0], box: [[-20, 0, 40, 100]], hp: 3, hitsMax: 1,
      hit: h(1, 1, [-20, 0, 40, 100], 600, 'mid', 24, 18, { s: 3, chip: 60, push: [30, 36] }) },
    cancel: ['super'], anim: 'canisterRoll', tags: ['projectile', 'zone'] });
const winch = (b) => b === 'O'
  ? m('63214LM', 'Grapple line, oath', 'oath', '63214LM', S, 13, 2, 22, [], {
    projectile: { spawnAt: 14, speed: 18, life: 18, offset: [40, 100], box: [[-20, -12, 40, 24]], hp: 1,
      hit: h(1, 1, [-20, -12, 40, 24], 500, 'mid', 30, 16, { s: 3, chip: 50, knock: 'launch', launch: [-8, 6], juggle: 1 }) },
    cancel: ['super'], anim: 'grappleFire', tags: ['projectile', 'pull'] })
  : m('63214' + b, 'Grapple line', 'special', '63214' + b, S, 16, 2, 24, [], {
    projectile: { spawnAt: 17, speed: 14, life: { L: 10, M: 14, H: 18 }[b], offset: [40, 100], box: [[-20, -10, 40, 20]], hp: 1,
      hit: h(1, 1, [-20, -10, 40, 20], 400, 'mid', 30, 16, { s: 3, chip: 40, knock: 'launch', launch: [-6, 3], juggle: 1 }) },
    cancel: ['super'], anim: 'grappleFire', tags: ['projectile', 'pull'] });
for (const [g, f] of [['flare', roller], ['charge', section], ['collar', seal], ['caltrops', siren], ['smoke', rolling], ['grapple', winch]]) add(...group(g, f));

// ---------- super ----------
add(m('236236H', 'The long night', 'super', '236236H', S, 8, 26, 34,
  [h(9, 4, [20, 0, 90, 180], 700, 'mid', 40, 24, { s: 4, chip: 120, juggle: 0, meter: [0, 0] }),
   h(15, 4, [70, 0, 90, 180], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0] }),
   h(21, 4, [120, 0, 90, 180], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0] }),
   h(27, 6, [20, 0, 200, 200], 1200, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [4, 10], juggle: 0, meter: [0, 0] })],
  { invuln: [[1, 12, 'all']], cancel: [], anim: 'superLongNight', tags: ['super', 'reversal'], note: 'She grapples across the stage striking from three angles, then drops on them. Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Cordon', 'trait', 'T', S, 18, 2, 12, [], {
  requires: { var: 'cable', min: 500, spend: 500 },
  projectile: { spawnAt: 19, speed: 0, life: 8, offset: [180, 0], box: [[-15, 0, 30, 100]], hp: 3, hitsMax: 1,
    hit: h(1, 1, [-15, 0, 30, 100], 300, 'mid', 24, 14, { s: 1, knock: 'launch', launch: [0, 8], juggle: 1, meter: [0, 0] }) },
  cancel: ['special', 'super'], anim: 'traitCordon', tags: ['trait', 'zone'],
  note: 'Spends 500 cable. She fires an anchor into the floor 180 cm ahead and a taut cable barrier springs up: its first 8 frames hit (a launcher), then it stands as a wall (see docs/combat/traits.md).' }));
add(m('2T', 'Read the move', 'trait', '2T', C, 2, 12, 18, [], {
  counter: { window: [3, 14], strikesOnly: true, delay: 4, recovery: 16, catchStop: 6, hit: 'counter' },
  cancel: [], anim: 'traitCounter', tags: ['trait', 'counter'],
  note: 'A counter stance. A strike that touches her on frames 3 to 14 does nothing; 4 frames later she answers with a launching hit. Throws and projectiles beat it.' }));

add(vow('Sundown vow', { startup: 15, box: [14, 90, 64, 60], anim: 'vowGauntlet' }));
add(...throws(['Cuffed', 'Over the shoulder'], ['throwForward', 'throwBack'], { forward: [9, 6], back: [-9, 6], framesF: 46, framesB: 48 }));

const b = body(H, 21);
export default {
  id: 'the_curfew', name: 'The Curfew', realName: 'Ilse Brandt', health: 10000,
  body: { height: H, build: 'lean', mass: 0.95, colors: ['#2e3a3f', '#9aa1a6', '#ff6a14'] },
  walk: { forward: 3.6, back: 3.0 },
  dash: { forward: [20, 100], back: [22, 100, 8] },
  jump: { prejump: 4, height: 140, frames: 44, forward: 4.2, back: 3.6 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Cordon',
    desc: 'Fire cable cordons across the floor. They wall your opponent in and stop their shots, and a cornered opponent builds no meter. Down+Trait reads their next strike and answers it.',
    vars: { cable: 0, cordons: 1 }, start: { cable: 1000, cordons: 0 }, max: { cable: 1000, cordons: 2 },
    params: { regenPerFrame: 2 },
    hits: {
      counter: h(1, 3, [10, 40, 70, 110], 500, 'unblockable', 30, 16, { s: 3, knock: 'launch', launch: [3, 7], juggle: 1, meter: [100, 0] }),
    },
    rules: {
      maxCordons: 2, cordonLife: 900, cordonHp: 3, cordonWidth: 30, cordonHeight: 100, riseFrames: 8, boxedWithin: 300, boxedMeterPercent: 0, boxingMeterBonusPercent: 50,
      bound: { extraHit: { damage: 300, chip: 0, guard: 'mid', hitstun: 24, blockstun: 14, hitstop: 7, push: [0, 0], knock: 'launch', launch: [0, 8], juggle: 1, meter: [0, 0], strength: 1, box: [[-15, 0, 30, 100]] },
        counterHit: true },
    },
  },
  lines: {
    intro: ['This area is closed.', 'Step back behind the line.', 'You have ten seconds to leave.', "I've planned for you."],
    win: ['Stay inside until further notice.', 'All sections secure.'],
    versus: { svalla: 'You should be inside.', tin_prophet: 'Stop reciting at my gate.', kiln: 'Fire is a hazard. You are a fire.', the_regent: 'I know exactly what you are. I nearly became it.' },
    super: ['Lockdown. All sections.'],
    source: 'docs/story/fighters/the_curfew.md',
  },
};
