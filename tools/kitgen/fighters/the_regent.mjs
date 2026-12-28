// The Regent: final boss. The ruler who broke the first oath, 230 cm, a mantle like a map of the night sky, and a crown
// of nine small iron moons turning round his head. He throws the moons, rings himself with them, raises an eclipse,
// burns edicts into the floor and makes you kneel. Trait: Decree. Each round he lays down one rule of the match (story's
// eight, mechanics below); the moons are ammunition that slowly returns, and T gathers them back.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C } from '../kit.mjs';

const H = 230;
const P = { h: H, reach: 1.25, spd: 1, lspd: 4, rec: 0, lrec: 0, hs: 0, bs: 1, lbs: 0, dmg: 1.1 };
const MOON = { var: 'moons', min: 1, spend: 1 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Finger', f5L: 'Long finger', '5LL': 'Second finger', '5LLL': 'Dismissal',
    c5M: 'Knuckle', f5M: 'Long reach', '5MM': 'Rebuke', '5MMH': 'Rise for me',
    c5H: 'Judgement', f5H: 'Mantle sweep', '5HH': 'Train sweep',
    '2L': 'Low finger', '2LL': 'Low finger again', '2M': 'Hem kick', '2MM': 'Train flick', '2MH': 'Rise, child', '2H': 'Floor of the court',
    dL: 'Glide', dM: 'Measured knee', dH: 'Procession',
    'j.L': 'Air finger', 'j.LL': 'Air finger twice', 'j.M': 'Air knee', 'j.MM': 'Air turn', 'j.H': 'Descend', 'j.HH': 'Descend again',
    'j.2M': 'Heel of state', 'j.4H': 'Behind the throne', 'j.6M': 'Mantle spin',
  },
  anims: { c5L: 'fingerFlick', f5L: 'fingerFlick', f5M: 'longPalm', f5H: 'mantleSweep', '5HH': 'trainSweep', '2MM': 'trainSweep', c5H: 'judgementPalm', dH: 'procession', 'j.6M': 'airMantleSpin' },
  over: { f5H: { b: [26, 0.5, 130, 50] } },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Point', '6LL': 'Point and turn', '4L': 'Raise a hand', '4LL': 'Raise higher', '3L': 'Trodden', '3LL': 'Trodden and lifted',
      '6M': 'Gavel', '6MM': 'Gavel down', '4M': 'Mantle wall', '3M': 'Long train', '6H': 'Sovereign push', '6HH': 'Banish',
      '4H': 'Ascend', '4HH': 'Ascend higher', '3H': 'Consent', '1H': 'Regency sweep', 'j.2H': 'Mandate',
    },
    anims: { '6L': 'fingerFlick', '4M': 'mantleWall', '3M': 'trainSweep', '1H': 'trainSweep', '6H': 'judgementPalm', '6HH': 'judgementPalm' },
    over: { '4M': { x: { armor: [[2, 14, 1]] } } },
  },
}));
const add = (...a) => moves.push(...a);

// ---------- specials ----------
// 236 Moon: he takes one moon out of the crown and throws it, naming its city. Slow, heavy, beats other projectiles.
const moon = (b) => b === 'O'
  ? m('236LM', 'Moon, oath', 'oath', '236LM', S, 12, 2, 20, [], {
    requires: MOON, projectile: { spawnAt: 13, speed: 7, life: 90, offset: [60, 150], count: 3, spread: [-1, 0, 1], box: [[-22, -22, 44, 44]], hp: 3, hitsMax: 1,
      hit: h(1, 1, [-22, -22, 44, 44], 420, 'mid', 26, 18, { s: 3, chip: 60, juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'moonThrow', tags: ['projectile', 'zone'] })
  : m('236' + b, 'Moon', 'special', '236' + b, S, { L: 15, M: 16, H: 17 }[b], 2, 24, [], {
    requires: MOON, projectile: { spawnAt: { L: 16, M: 17, H: 18 }[b], speed: { L: 5, M: 7, H: 9 }[b], life: 100, offset: [60, 150], box: [[-24, -24, 48, 48]], hp: 3, hitsMax: 1,
      hit: h(1, 1, [-24, -24, 48, 48], 850, 'mid', 28, 18, { s: 3, chip: 100, knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [4, 5] : [0, 0], meter: [80, 40] }) },
    cancel: ['super'], anim: 'moonThrow', tags: ['projectile', 'zone'] });
// 214 Orbit: the moons swing out and circle him, front and back. A get-off-me.
const orbit = (b) => b === 'O'
  ? m('214LM', 'Orbit, oath', 'oath', '214LM', S, 7, 2, 27, [], {
    invuln: [[1, 9, 'strike']], projectile: { spawnAt: 8, speed: 0, life: 50, offset: [80, 110], both: true, box: [[-50, -110, 100, 220]], hp: 9, hitsMax: 3, hitEvery: 10,
      hit: h(1, 1, [-50, -110, 100, 220], 300, 'mid', 22, 16, { s: 3, chip: 40, juggle: 1, meter: [0, 0], knock: 'none' }) },
    cancel: ['super'], anim: 'moonOrbit', tags: ['projectile', 'reversal'] })
  : m('214' + b, 'Orbit', 'special', '214' + b, S, { L: 9, M: 10, H: 11 }[b], 2, 26, [], {
    projectile: { spawnAt: { L: 10, M: 11, H: 12 }[b], speed: 0, life: { L: 30, M: 40, H: 50 }[b], offset: [70, 110], both: true, box: [[-40, -100, 80, 200]], hp: 9, hitsMax: 2, hitEvery: 12,
      hit: h(1, 1, [-40, -100, 80, 200], 330, 'mid', 22, 16, { s: 3, chip: 40, meter: [40, 20] }) },
    cancel: ['super'], anim: 'moonOrbit', tags: ['projectile', 'zone'] });
// 623 Eclipse: a disc of dark rises out of the floor in front of him. Reversal and anti-air.
const eclipse = (b) => {
  if (b === 'O') return m('623MH', 'Eclipse, oath', 'oath', '623MH', S, 6, 14, 34,
    [h(7, 5, [10, 0, 80, 160], 650, 'mid', 30, 18, { s: 3, launch: [1, 7], juggle: 0, chip: 60 }),
     h(14, 6, [10, 0, 90, 260], 850, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 80 })],
    { invuln: [[1, 13, 'all']], followOnHit: true, cancel: ['super'], anim: 'eclipseRise', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 7, M: 8, H: 9 }[b];
  return m('623' + b, 'Eclipse', 'special', '623' + b, S, st, 9, { L: 30, M: 33, H: 36 }[b],
    [h(st + 1, 9, [10, 0, 80, { L: 200, M: 230, H: 260 }[b]], { L: 1050, M: 1150, H: 1250 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 7, M: 8, H: 9 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'eclipseRise', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
// 22 Edict: he writes in the air and a line of gold Writ burns up out of the floor far away. Slow; launches.
const edict = (b) => b === 'O'
  ? m('22LM', 'Edict, oath', 'oath', '22LM', S, 18, 2, 22, [], {
    projectile: { spawnAt: 19, speed: 0, life: 16, offset: [300, 0], ground: true, box: [[-140, 0, 280, 180]], hp: 9, hitsMax: 1,
      hit: h(1, 1, [-140, 0, 280, 180], 700, 'mid', 30, 18, { s: 3, chip: 80, knock: 'launch', launch: [1, 10], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'edictWrite', tags: ['projectile', 'zone', 'launcher'] })
  : m('22' + b, 'Edict', 'special', '22' + b, S, 24, 2, 22, [], {
    projectile: { spawnAt: 25, speed: 0, life: 12, offset: [{ L: 220, M: 320, H: 420 }[b], 0], ground: true, box: [[-50, 0, 100, 180]], hp: 9, hitsMax: 1,
      hit: h(1, 1, [-50, 0, 100, 180], 800, 'mid', 30, 18, { s: 3, chip: 80, knock: 'launch', launch: [1, 9], juggle: 1, meter: [80, 40] }) },
    cancel: ['super'], anim: 'edictWrite', tags: ['projectile', 'zone', 'launcher'] });
// 41236 Kneel: one hand on their head and they go down to their knees before him. Command grab.
const kneel = (b) => {
  if (b === 'O') return m('41236LM', 'Kneel, oath', 'oath', '41236LM', S, 6, 2, 42,
    [h(7, 2, [16, 0, 130, 220], 2300, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, 7], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 7, 'strike']], throw: { frames: 72, release: [3, 7], escape: 0, damageAt: 66 }, cancel: [], anim: 'kneelGrab', tags: ['commandGrab'] });
  const st = { L: 7, M: 9, H: 11 }[b];
  return m('41236' + b, 'Kneel', 'special', '41236' + b, S, st, 2, 44,
    [h(st + 1, 2, [16, 0, { L: 90, M: 110, H: 130 }[b], 220], { L: 1550, M: 1700, H: 1850 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, 7], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 64, release: [3, 7], escape: 0, damageAt: 58 }, cancel: [], anim: 'kneelGrab', tags: ['commandGrab'] });
};
// 63214 Tithe: a moon falls out of the sky on them. Overhead at range; spends a moon.
const tithe = (b) => b === 'O'
  ? m('63214LM', 'Tithe, oath', 'oath', '63214LM', S, 14, 2, 20, [], {
    requires: MOON, projectile: { spawnAt: 15, speed: 1, vy: -11, life: 40, offset: [200, 360], count: 3, spread: [-9, -11, -13], box: [[-30, -30, 60, 60]], hp: 3, hitsMax: 1,
      hit: h(1, 1, [-30, -30, 60, 60], 400, 'overhead', 26, 16, { s: 3, chip: 60, knock: 'bounce', launch: [1, -7], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'titheCall', tags: ['projectile', 'overhead', 'bounce'] })
  : m('63214' + b, 'Tithe', 'special', '63214' + b, S, 18, 2, 22, [], {
    requires: MOON, projectile: { spawnAt: 19, speed: 0, vy: -10, life: 40, offset: [{ L: 150, M: 230, H: 310 }[b], 360], box: [[-30, -30, 60, 60]], hp: 3, hitsMax: 1,
      hit: h(1, 1, [-30, -30, 60, 60], 750, 'overhead', 24, 16, { s: 3, chip: 80, meter: [80, 40] }) },
    cancel: ['super'], anim: 'titheCall', tags: ['projectile', 'overhead'] });
for (const [g, f] of [['moon', moon], ['orbit', orbit], ['eclipse', eclipse], ['edict', edict], ['kneel', kneel], ['tithe', tithe]]) add(...group(g, f));

// ---------- super ----------
const SUP = [];
for (let i = 0; i < 9; i++) SUP.push(h(9 + i * 3, 2, [-40, 0, 240, 240], 240, 'mid', 40, 24, { s: 4, chip: 50, juggle: 0, meter: [0, 0], push: [0, 0] }));
SUP.push(h(40, 6, [0, 0, 200, 260], 1500, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [5, 10], juggle: 0, meter: [0, 0] }));
add(m('236236H', 'Nine moons', 'super', '236236H', S, 8, 38, 34, SUP,
  { invuln: [[1, 10, 'all']], cancel: [], anim: 'superNineMoons', tags: ['super'],
    note: '"Nine moons. Nine cities. One crown." He lifts one finger; the stage stops. The nine moons leave his head one by one, each naming its city, and pass through them (nine hits); the crown flares Writ gold (last hit). Super flash 40 frames before frame 1. Refills his moons to 9.' }));

// ---------- trait ----------
add(m('T', 'Gather', 'trait', 'T', S, 20, 1, 10, [], {
  cancel: [], anim: 'traitGather', tags: ['trait', 'resource'],
  note: 'He opens his hand and the thrown moons come back to the crown: moons +3 (trait.params.gatherMoons), up to 9.' }));
add(m('2T', 'A new rule', 'trait', '2T', S, 30, 1, 10, [], {
  cancel: [], anim: 'traitDecree', tags: ['trait', 'decree'],
  note: '"A new rule." Once per round, for 2 bars (trait.rules.amendCost, spent by the trait; the move itself has no cost field): the current decree ends and a new one (not the same) begins at once, announced to both players.' }));

add(vow('Regency vow', { startup: 16, box: [14, 120, 70, 70], anim: 'vowCrown' }));
add(...throws(['Come here, child', 'Bow'], ['throwForward', 'throwBack'], { damage: 1400, forward: [8, 7], back: [-8, 7], framesF: 52, framesB: 56 }));

export const FX = {
  f5H: { fx: { name: 'swingLine', from: 'hand', color: '#8a6a2a' } },
  '236': { pfx: { name: 'metal', color: '#3a3638' } },
  '214': { pfx: { name: 'metal', color: '#3a3638' }, fx: { name: 'magnetField', from: 'head', color: '#ffe7a6' } },
  '623': { fx: { name: 'portal', from: 'floor', color: '#141018' } },
  '22': { fx: { name: 'energyBeam', from: 'floor', to: 'ceiling', color: '#ffe7a6' } },
  '41236': { fx: { name: 'portal', from: 'feet', color: '#141018' } },
  '63214': { pfx: { name: 'metal', color: '#3a3638' }, fx: { name: 'portal', from: 'sky', color: '#141018' } },
  T: { fx: { name: 'magnetField', from: 'head', color: '#ffe7a6' } },
  '2T': { fx: { name: 'energyBeam', from: 'head', to: 'ceiling', color: '#ffe7a6' } },
  '236236H': { fx: [{ name: 'portal', from: 'sky', color: '#141018' }, { name: 'energyBeam', from: 'head', to: 'target', color: '#ffe7a6' }] },
};
export const FIGHTER_FX = { dash: { name: 'afterimage', color: '#1a1424' } };

export const animNotes = {
  fingerFlick: 'a long thin finger flicked out, barely moving the rest of him',
  longPalm: 'a long-armed open palm, unhurried',
  mantleSweep: 'sweeps the squared mantle round like a wall',
  trainSweep: 'the long train of the robe whips along the floor',
  judgementPalm: 'raises one hand and brings the palm down flat, slowly, heavily',
  procession: 'glides forward without walking, robe trailing',
  airMantleSpin: 'in the air, turns with the mantle spread',
  mantleWall: 'pulls the mantle closed in front of him; it takes the hit, then he pushes',
  moonThrow: 'takes one iron moon out of the crown\'s orbit and throws it, naming its city',
  moonOrbit: 'the moons swing out from his head and circle him, front and back',
  eclipseRise: 'lifts a hand; a disc of dark rises out of the floor in front of him',
  edictWrite: 'writes in the air with one finger; far away a line of gold burns up out of the floor',
  kneelGrab: 'one hand on their head; they go down on their knees before him',
  titheCall: 'points upward; a moon falls out of the sky on them',
  superNineMoons: 'lifts one finger and everything stops; the nine moons leave his head one by one and pass through them; the crown flares gold',
  traitGather: 'opens his hand; the thrown moons drift back to the crown',
  traitDecree: 'speaks; the words hang in the air in gold, and the rule changes',
  vowCrown: 'touches the crown; all nine moons stop turning for a moment',
};

const b = body(H, 26);
export default {
  id: 'the_regent', name: 'The Regent', realName: '', health: 12000,
  body: { height: H, build: 'gaunt', mass: 1.2, colors: ['#1a1424', '#8a6a2a', '#ffe7a6'] },
  walk: { forward: 2.8, back: 2.8 },
  dash: { forward: [20, 140], back: [22, 120, 10] },
  jump: { prejump: 6, height: 130, frames: 50, forward: 3.6, back: 3.2 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '214M' },
  moves,
  trait: {
    name: 'Decree',
    desc: 'Each round you lay down one rule of the match, shown to both players and binding you too. Your moon specials spend the moons of your crown; they return slowly, and Trait gathers three back. Down+Trait, once a round for 2 bars, makes a new rule.',
    vars: { moons: 0, decree: 1, amended: 2, moonTimer: 3 }, start: { moons: 9, decree: 0, amended: 0, moonTimer: 0 }, max: { moons: 9, decree: 8 },
    params: {
      moonRegenFrames: 240, gatherMoons: 3, superRefillsMoons: true,
      pick: 'random each round from the match seed, never the same as last round; a story fight can force one (match option decree: id)',
      decrees: [
        { id: 'no_guard', name: 'No guard', line: 'In my court, no one guards.' },
        { id: 'not_yet', name: 'Not yet', line: 'Not yet. Not until I say.' },
        { id: 'heavy_court', name: 'Heavy court', line: 'Kneel. Or be made to.' },
        { id: 'short_day', name: 'Short day', line: 'I have waited long enough. You needn\'t.' },
        { id: 'plain_speech', name: 'Plain speech', line: 'Speak plainly in my court. No tricks.' },
        { id: 'owed', name: 'Owed', line: 'Every blow is a debt. I collect.' },
        { id: 'above_it_all', name: 'Above it all', line: 'Look up, child.' },
        { id: 'remember', name: 'Remember', line: 'Let us see what you\'ve learned.' },
      ],
    },
    rules: {
      // decree index = trait.vars.decree - 1 (0 = none). Each applies to both fighters unless it says him.
      no_guard: { blockDisabled: true, perfectGuardDisabled: true },
      not_yet: { foeSuperLockedUntilRegentHealthBelowPercent: 50 },
      heavy_court: { gravityPercent: 200, jumpHeightPercent: 60 },
      short_day: { timerSpeedPercent: 200 },
      plain_speech: { disabledKinds: ['special', 'oath', 'super'] },
      owed: { reflectDamagePercent: 20, reflectCannotKo: true, him: true },
      above_it_all: { liftCm: 60, notThrowable: true, him: true },
      remember: { repeatLimit: 3, repeatDamagePercent: 0 },
      announceFrames: 120, amendCost: 2000, amendPerRound: 1,
      bound: {},
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/the_regent.md' },
};
