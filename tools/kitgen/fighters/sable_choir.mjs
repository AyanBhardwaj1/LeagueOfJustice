// Sable Choir (Imani Frost): warrior princess. Spear reach that controls the ground, bracers that knock strikes aside
// and send shots back, leaping slams, and a war cry that turns her deflects into a buff. Footsies and punishes.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 180;
const moves = baseKit({
  h: H, reach: 1.2, spd: 1, lspd: 4, rec: 0, hs: 0, bs: 0, lbs: 1, dmg: 0.96,
  names: {
    c5L: 'Bracer jab', f5L: 'Spear tip', '5LL': 'Butt of the spear', '5LLL': 'Haft across',
    c5M: 'Rampart knee', f5M: 'Long thrust', '5MM': 'Thrust again', '5MMH': 'Spear lift',
    c5H: 'Haft hammer', f5H: 'Full reach', '5HH': 'Spinning haft',
    '2L': 'Low spear tip', '2LL': 'Low tip twice', '2M': 'Spear along the floor', '2MM': 'Rising haft', '2MH': 'Upward spear', '2H': 'Ankle sweep',
    dL: 'Advancing tip', dM: 'Advancing knee', dH: 'Rampart shoulder',
    'j.L': 'Skirt knee', 'j.LL': 'Skirt knee twice', 'j.M': 'Bracer elbow', 'j.MM': 'Bracer down', 'j.H': 'Spear down', 'j.HH': 'Spear down again',
    'j.2M': 'Falling knee', 'j.4H': 'Spear behind', 'j.6M': 'Twirl in the air',
  },
  anims: { f5L: 'spearTip', f5M: 'spearThrust', '5MM': 'spearThrust', '5MMH': 'spearLift', c5H: 'haftHammer', f5H: 'spearThrustLong', '5HH': 'haftSpin', '2M': 'spearLow', '2MH': 'spearLift', '2H': 'haftSweep', '5LLL': 'haftAcross', dH: 'bracerCharge', 'j.H': 'airSpearDown', 'j.HH': 'airSpearDown', 'j.6M': 'airSpearTwirl' },
  over: {
    f5L: { b: [20, 0.68, 70, 14] },
    f5M: { f: [7, 3, 16], b: [24, 0.6, 110, 16] },
    '5MM': { b: [24, 0.56, 100, 18] },
    f5H: { f: [11, 4, 21], b: [26, 0.55, 140, 22] },
    '2M': { f: [7, 3, 16], b: [24, 0, 108, 20] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '4M'] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Pointed lead', 'command', '6L', S, [7, 2, 12], [340, 'high', 15, 12], [20, 128, 100, 14], { s: 0 },
  { motion: [[1, 6, 3, 0]], cancel: CS, chain: ['6LL'], anim: 'spearTip', tags: ['poke'] }));
add(one('6LL', 'Lead and turn', 'command', '6L', S, [8, 2, 15], [340, 'mid', 17, 12], [20, 100, 96, 24], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'haftAcross', tags: ['combo'] }));
add(one('4L', 'Bracer high', 'command', '4L', S, [5, 4, 12], [320, 'high', 15, 11], [0, 150, 56, 66], { s: 0 },
  { cancel: CS, anim: 'bracerHigh', tags: ['antiair'] }));
add(one('3L', 'Shin tip', 'command', '3L', C, [6, 2, 12], [270, 'low', 13, 10], [20, 0, 80, 18], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'spearLow', tags: ['low'] }));
add(one('3LL', 'Tip and rise', 'command', '3L', C, [8, 3, 14], [320, 'mid', 16, 11], [16, 60, 70, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'spearLift', tags: ['combo'] }));
add(one('6M', 'Crescendo chop', 'command', '6M', S, [20, 3, 14], [660, 'overhead', 18, 14], [16, 80, 96, 100], { s: 1 },
  { motion: [[3, 11, 2, 6], [12, 20, 2, -6]], cancel: SP, anim: 'spearChopLeap', tags: ['overhead'] }));
add(m('4M', 'Two notes', 'command', '4M', S, 6, 9, 15,
  [h(7, 3, [20, 104, 96, 24], 300, 'mid', 15, 12, { s: 0 }), h(12, 3, [20, 96, 104, 24], 350, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'spearDoubleThrust', tags: ['combo'] }));
add(one('4MM', 'Held note', 'command', '4M', S, [9, 3, 18], [460, 'mid', 22, 12], [16, 90, 100, 40], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'haftSpin', tags: ['combo', 'ender'] }));
add(one('3M', 'Lunging low spear', 'command', '3M', C, [10, 3, 18], [540, 'low', 20, 14], [28, 0, 150, 18], { s: 1 },
  { motion: [[2, 10, 3, 0]], cancel: SP, anim: 'spearLowLunge', tags: ['low', 'poke'] }));
add(one('6H', 'Rampart charge', 'command', '6H', S, [16, 3, 21], [980, 'mid', 26, 16], [16, 80, 70, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[5, 16, 3.5, 0]], invuln: [[5, 16, 'projectile']], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'bracerCharge', tags: ['wallsplat'] }));
add(one('6HH', 'Spear over', 'command', '6H', S, [12, 4, 22], [720, 'mid', 26, 14], [12, 60, 100, 70], { s: 2, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: ['super'], anim: 'haftSpin', tags: ['ender'] }));
add(one('4H', 'Spear wheel', 'command', '4H', S, [9, 5, 21], [840, 'high', 22, 16], [-20, 140, 110, 90], { s: 2, launch: [1, 6] },
  { cancel: CS, chain: ['4HH'], anim: 'spearWheel', tags: ['antiair'] }));
add(one('4HH', 'Wheel again', 'command', '4H', S, [11, 3, 24], [640, 'high', 26, 14], [-20, 150, 110, 90], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'spearWheel', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Lifting spear', 'command', '3H', S, [11, 3, 25], [800, 'mid', 30, 15], [10, 70, 74, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'spearLift', tags: ['launcher'] }));
add(one('1H', 'Curtain sweep', 'command', '1H', C, [15, 4, 27], [880, 'low', 20, 14], [16, 0, 156, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'haftSweepSpin', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Spear-first drop', 'air', 'j.2H', A, [11, 20, 4], [800, 'overhead', 20, 14], [-4, -60, 50, 60], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -11]], until: 'land', landing: 13, anim: 'airSpearPlunge', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'High spear', 'air', 'j.8H', A, [8, 5, 15], [700, 'mid', 19, 14], [-20, 70, 110, 60], { s: 2 },
  { landing: 6, anim: 'airSpearTwirl', tags: ['airtoair'] }));

// ---------- specials ----------
// 236: Spear lunge.
const lunge = (b) => {
  if (b === 'O') return m('236LM', 'Spear lunge, oath', 'oath', '236LM', S, 10, 10, 20,
    [h(11, 3, [20, 100, 130, 24], 500, 'mid', 22, 18, { s: 3, chip: 50 }), h(18, 3, [20, 90, 140, 30], 700, 'mid', 30, 20, { s: 3, chip: 70, knock: 'wallsplat', launch: [8, 4] })],
    { motion: [[3, 18, 7, 0]], invuln: [[1, 10, 'projectile']], cancel: ['super'], anim: 'spearLunge', tags: ['wallsplat', 'long'] });
  const st = { L: 11, M: 13, H: 15 }[b];
  return m('236' + b, 'Spear lunge', 'special', '236' + b, S, st, 3, { L: 18, M: 22, H: 26 }[b],
    [h(st + 1, 3, [20, 100, 130, 24], { L: 750, M: 850, H: 950 }[b], 'mid', 24, 18, { s: 3, chip: 80, push: [24, 30], knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [8, 3] : [0, 0] })],
    { motion: [[3, st, { L: 5, M: 7, H: 9 }[b], 0]], cancel: ['super'], anim: 'spearLunge', tags: b === 'H' ? ['wallsplat', 'long'] : ['long', 'poke'] });
};
// 214: Leaping slam, an arcing leap that brings the spear down.
const slam = (b) => {
  if (b === 'O') return m('214LM', 'Leaping slam, oath', 'oath', '214LM', S, 22, 4, 18,
    [h(23, 4, [0, 0, 120, 150], 1200, 'overhead', 30, 22, { s: 3, chip: 120, knock: 'bounce', launch: [0, -8] })],
    { invuln: [[4, 16, 'strike']], motion: [[4, 13, 7, 9], [14, 23, 7, -9]], cancel: ['super'], anim: 'leapingSlam', tags: ['overhead', 'bounce'] });
  const st = { L: 20, M: 23, H: 26 }[b], vx = { L: 4, M: 6, H: 8 }[b];
  const up = Math.floor((st - 4) / 2);
  return m('214' + b, 'Leaping slam', 'special', '214' + b, S, st, 4, 20,
    [h(st + 1, 4, [0, 0, 110, 140], { L: 900, M: 1000, H: 1100 }[b], 'overhead', 26, 18, { s: 3, chip: 100, knock: b === 'H' ? 'bounce' : 'down', launch: b === 'H' ? [0, -7] : [2, 5] })],
    { invuln: [[4, 4 + up, 'throw']], motion: [[4, 3 + up, vx, 8], [4 + up, 3 + 2 * up, vx, -8]], cancel: ['super'], anim: 'leapingSlam', tags: ['overhead'] });
};
// 623: Rising aria, the spear swung up in a full arc.
const aria = (b) => {
  if (b === 'O') return m('623MH', 'Rising aria, oath', 'oath', '623MH', S, 4, 13, 32,
    [h(5, 4, [-10, 60, 100, 140], 550, 'mid', 30, 18, { s: 3, chip: 50, launch: [2, 6], juggle: 0 }),
     h(12, 5, [-10, 110, 100, 160], 700, 'mid', 40, 18, { s: 3, chip: 70, knock: 'launch', launch: [2, 12], juggle: 0 })],
    { invuln: [[1, 12, 'all']], motion: [[5, 16, 1, 6], [17, 28, 0, -6]], followOnHit: true, cancel: ['super'], anim: 'risingAria', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Rising aria', 'special', '623' + b, S, st, 6, { L: 28, M: 32, H: 36 }[b],
    [h(st + 1, 6, [-10, 70, 100, 160], { L: 750, M: 850, H: 950 }[b], 'mid', 34, 18, { s: 3, knock: 'launch', launch: [2, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 4, M: 6, H: 7 }[b], b === 'L' ? 'strike' : 'all']], cancel: ['super'], anim: 'risingAria', tags: ['reversal', 'antiair'] });
};
// 22: Spear vault: plants the spear and vaults; H goes over them.
const vault = (b) => {
  const v = { L: [3, 7], M: [5, 8], H: [8, 9], O: [8, 9] }[b];
  const up = 8;
  if (b === 'O') return m('22LM', 'Spear vault, oath', 'oath', '22LM', S, 18, 8, 16,
    [h(19, 3, [-20, 0, 90, 100], 450, 'overhead', 22, 16, { s: 3, chip: 50 }), h(24, 3, [-20, 0, 100, 120], 600, 'mid', 30, 18, { s: 3, chip: 60, knock: 'launch', launch: [1, 9], juggle: 1 })],
    { invuln: [[3, 18, 'strike']], motion: [[3, 2 + up, v[0], v[1]], [3 + up, 2 + 2 * up, v[0], -v[1]]], cancel: ['super'], anim: 'spearVault', tags: ['crossup', 'mixup', 'launcher'] });
  return m('22' + b, 'Spear vault', 'special', '22' + b, S, 18, 3, 18,
    [h(19, 3, [-20, 0, 90, 110], { L: 650, M: 700, H: 750 }[b], 'overhead', 22, 16, { s: 3, chip: 60 })],
    { invuln: [[3, 12, 'throw']], motion: [[3, 2 + up, v[0], v[1]], [3 + up, 2 + 2 * up, v[0], -v[1]]], cancel: ['super'], anim: 'spearVault', tags: b === 'H' ? ['crossup', 'overhead'] : ['overhead'],
      note: { L: 'Vaults 50 cm and kicks down.', M: 'Vaults 80 cm and kicks down.', H: 'Vaults 130 cm, over a close opponent, and kicks down behind them.' }[b] });
};
// 41236: Rampart rush, behind crossed bracers.
const rampart = (b) => {
  if (b === 'O') return m('41236LM', 'Rampart rush, oath', 'oath', '41236LM', S, 16, 4, 20,
    [h(17, 4, [10, 40, 70, 120], 1000, 'mid', 30, 22, { s: 3, chip: 100, knock: 'wallsplat', launch: [8, 4] })],
    { invuln: [[1, 20, 'projectile']], armor: [[1, 16, 2]], motion: [[3, 16, 8, 0]], cancel: ['super'], anim: 'rampartRush', tags: ['armor', 'wallsplat'] });
  const st = { L: 13, M: 16, H: 19 }[b];
  return m('41236' + b, 'Rampart rush', 'special', '41236' + b, S, st, 4, 22,
    [h(st + 1, 4, [10, 40, 66, 120], { L: 800, M: 900, H: 1000 }[b], 'mid', 24, 16, { s: 3, chip: 80, push: [26, 34] })],
    { invuln: [[1, st + 2, 'projectile']], armor: b === 'H' ? [[4, st, 1]] : [], motion: [[3, st, { L: 6, M: 7, H: 8 }[b], 0]], cancel: ['super'], anim: 'rampartRush', tags: ['antizone'] });
};
// j.214: Falling spear, a steep dive.
const fall = (b) => {
  if (b === 'O') return m('j.214LM', 'Falling spear, oath', 'oath', 'j.214LM', A, 5, 30, 4,
    [h(6, 30, [0, -50, 70, 70], 800, 'overhead', 24, 18, { s: 3, chip: 80, knock: 'bounce', launch: [0, -7] })],
    { motion: [[3, 35, 6, -10]], until: 'land', landing: 10, cancel: ['super'], anim: 'airSpearDive', tags: ['air', 'bounce'] });
  const ang = { L: [3, -11], M: [5, -9], H: [7, -7] }[b];
  return m('j.214' + b, 'Falling spear', 'special', 'j.214' + b, A, 6, 30, 4,
    [h(7, 30, [0, -50, 66, 66], { L: 650, M: 700, H: 750 }[b], 'overhead', 20, 14, { s: 3, chip: 60, knock: 'none' })],
    { motion: [[4, 36, ang[0], ang[1]]], until: 'land', landing: { L: 12, M: 13, H: 14 }[b], cancel: [], anim: 'airSpearDive', tags: ['air'] });
};
for (const [g, f] of [['lunge', lunge], ['slam', slam], ['aria', aria], ['vault', vault], ['rampart', rampart], ['fall', fall]]) add(...group(g, f));

// ---------- supers ----------
{
  const hits = [];
  for (let i = 0; i < 4; i++) hits.push(h(12 + i * 5, 3, [20, 0, 520, 180], 450, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0], push: [6, 8] }));
  hits.push(h(34, 4, [20, 0, 520, 200], 1400, 'mid', 60, 24, { s: 4, chip: 200, knock: 'hard', launch: [7, 11], juggle: 0, meter: [0, 0] }));
  add(m('236236H', 'Full chorus', 'super', '236236H', S, 11, 27, 34, hits,
    { invuln: [[1, 14, 'all']], cancel: [], anim: 'superFullChorus', tags: ['super', 'fullscreen'],
      note: 'She plants the spear and the war horns on her armour blare: four waves of sound roll across the stage, then the last note knocks them flat. Destroys projectiles.' }));
}
{
  const hits = [h(8, 3, [20, 80, 120, 40], 500, 'mid', 60, 26, { s: 4, chip: 120, juggle: 0, meter: [0, 0], push: [0, 10] })];
  for (let i = 0; i < 6; i++) hits.push(h(14 + i * 4, 2, [-40, 0, 200, 200], 220, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(46, 2, [-40, 0, 200, 220], 1700, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [2, 12], juggle: 0, meter: [0, 0] }));
  add(m('214214H', 'Act three', 'super', '214214H', S, 7, 40, 24, hits,
    { invuln: [[1, 10, 'all']], motion: [[2, 8, 9, 0]], followOnHit: true, cancel: [], anim: 'superActThree', tags: ['super'],
      note: 'A running spear thrust (frame 8). If it hits: six thrusts, then she leaps and brings the spear down like the end of the battle in the third act. Blocked, nothing follows.' }));
}

// ---------- trait ----------
add(m('T', 'Bracers up', 'trait', 'T', S, 1, 12, 14, [], {
  counter: { window: [2, 12], strikesOnly: false, notLows: true, delay: 2, recovery: 12,
    hit: h(1, 3, [10, 60, 70, 110], 300, 'mid', 24, 14, { s: 1, juggle: 1, push: [10, 14], meter: [40, 0] }) },
  cancel: [], anim: 'traitBracers', tags: ['trait', 'counter', 'deflect'],
  note: 'Crossed bracers. A strike that meets them on frames 2 to 12 is knocked aside and she answers 2 frames later with a bracer smash (300, a combo starter). A projectile that meets them flies back the way it came, hers now. Throws and lows beat it. Each deflect adds 1 valor.' }));
add(m('2T', 'War cry', 'trait', '2T', C, 10, 20, 12, [], {
  requires: { var: 'valor', min: 1 }, invuln: [[1, 12, 'strike']], cancel: [], anim: 'traitWarCry', tags: ['trait', 'buff'],
  note: 'Needs 1 valor, spends all of it. The war horns blare and push the opponent 70 cm away. For 3 seconds plus 1 second per valor spent: +10% damage, and her specials have 1 hit of armour on their startup.' }));

add(vow('Princess vow', { startup: 14, box: [14, 100, 80, 60], anim: 'vowSpear' }));
add(...throws(['Exit, stage left', 'Turned on her heel'], ['spearThrowForward', 'spearThrowBack'], { damage: 1200, forward: [10, 6], back: [-9, 6] }));

const b = body(H, 22);
export default {
  id: 'sable_choir', name: 'Sable Choir', realName: 'Imani Frost', health: 10200,
  body: { height: H, build: 'tall', mass: 1.05, colors: ['#1a1418', '#b08a3e', '#7e2bd6'] },
  walk: { forward: 4.0, back: 3.4 },
  dash: { forward: [18, 115], back: [22, 95, 8] },
  jump: { prejump: 4, height: 150, frames: 44, forward: 4.6, back: 3.8 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Bracers and war cry',
    desc: 'Trait crosses your bracers: strikes are knocked aside and answered, shots fly back the way they came. Each deflect gives valor; down+Trait spends it on a war cry that makes you hit harder.',
    vars: { valor: 0, cryT: 1 }, start: { valor: 0, cryT: 0 }, max: { valor: 3, cryT: 360 },
    params: { cryBase: 180, cryPerValor: 60, cryDamagePercent: 110, cryArmorHits: 1, cryPush: 70 },
    rules: {
      deflect: { projectiles: 'reflect', reflectSpeedPercent: 120, strikes: 'answer', notLows: true, notThrows: true, valorPerDeflect: 1 },
      valorFrom: ['214L', '214M', '214H', '214LM'], valorOnHit: 1,
      _note: 'War cry (2T, spends all valor): on its first active frame (11) the opponent is pushed cryPush cm away as a pushback slide (half if airborne) and the buff starts: cryT = cryBase + cryPerValor x valor spent. While cryT > 0 her damage is cryDamagePercent% and each special or oath move has cryArmorHits hit of armour from frame 1 to its first active frame.',
      bound: { damagePercent: 10, counterHit: true },
    },
  },
  tag: { entry: 'dH', assist: '236M' },
  lines: {
    intro: ['Curtain up.', 'Act three. The climb.', "Lay down your weapon. Or don't.", "I've sung this battle a hundred times."],
    win: ['Bravo. Now leave my stage.', 'Curtain. Take your bow lying down.'],
    versus: {
      staccato: 'Session drummer. Keep up.', mirrorjack: 'You stole my voice. I want it back.', paper_tiger: 'No one passes the press tonight.',
      bramble_and_burr: 'Go back down, little one.', the_regent: 'I played a princess who gave up a crown. Watch.',
    },
    super: ['Full chorus! Hear me!'],
    source: 'docs/story/fighters/sable_choir.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  "spearTip": "quick one-handed jab with the leaf-bladed spear tip at head height",
  "spearThrust": "two-handed straight spear thrust at chest height, back foot planted",
  "spearLift": "spear blade scooped up from low to over her head, lifting them",
  "haftHammer": "spear held across, the haft brought down on them like a bar",
  "spearThrustLong": "deep lunge, spear held at the very end of the haft, maximum reach",
  "haftSpin": "spear spun once round her body, the haft hits on the way past",
  "spearLow": "crouched, spear thrust low along the floor at the shins",
  "haftSweep": "crouched, the haft swept round along the floor",
  "haftAcross": "turns the spear and strikes across with the butt end",
  "bracerCharge": "rushes in behind a raised bracer, shoulder and forearm forward",
  "airSpearDown": "in the air, spear stabbed down and forward",
  "airSpearTwirl": "in the air, the spear twirled once in front of her",
  "bracerHigh": "bracer snapped up above her head to swat a jumper",
  "spearChopLeap": "small hop forward, spear chopped down from overhead",
  "spearDoubleThrust": "two short spear thrusts, one high, one middle",
  "spearLowLunge": "drops into a deep low lunge, spear skimming the floor",
  "spearWheel": "spear wheeled overhead in a full vertical circle in front of her",
  "haftSweepSpin": "drops low and spins a full circle with the spear along the floor",
  "airSpearPlunge": "in the air, turns the spear point down and drops straight onto it",
  "spearLunge": "long running lunge, spear level, war skirt flaring behind",
  "leapingSlam": "arcing leap forward, spear raised in both hands, brought down onto the floor ahead",
  "risingAria": "spear swung up from the floor in a full rising arc, she rises a little with it",
  "spearVault": "plants the spear butt and vaults over it feet first, kicks down as she lands",
  "rampartRush": "advances quickly behind both bracers crossed in front of her face, then a bracer strike",
  "airSpearDive": "in the air, dives down at an angle spear first",
  "superFullChorus": "plants the spear, the organ-pipe war horns on her armour blare; visible waves of sound roll across the stage",
  "superActThree": "running thrust, six fast thrusts, then a high leap and the spear brought down",
  "traitBracers": "both bracers crossed in front of her, braced; on contact they flare and she smashes forward with one",
  "traitWarCry": "throws her head back and shouts; the war horns on her shoulders blare",
  "vowSpear": "slow open palm to their chest, spear held upright in the other hand",
  "spearThrowForward": "hooks them with the spear haft, turns and throws them forward",
  "spearThrowBack": "grabs, turns on her heel and flings them behind her"
};
