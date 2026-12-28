// Tremolo (Kaito Mori): flying powerhouse. A bridge engineer who flies on a held note of a 190 cm tuning fork.
// Heat note (a beam), frost note (a floor wave), a hovering note trap, a reversal lift and huge carrying throws.
// Trait: Resonance. T takes off into free flight (T again lands); special hits leave a ringing note on the opponent
// that echoes as a second hit 36 frames later; 2T strikes the fork and rings it now.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C, A_ as A } from '../kit.mjs';

const H = 177;
// A powerhouse: a touch slower than the template, better on block, harder hitting.
const P = { h: H, reach: 1.05, spd: 1, lspd: 3, rec: 0, lrec: 0, hs: 0, bs: 1, lbs: 1, dmg: 1.08 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Tine tap', f5L: 'Long tine', '5LL': 'Second tine', '5LLL': 'Overtone',
    c5M: 'Fork butt', f5M: 'Fork thrust', '5MM': 'Harmonic', '5MMH': 'Upper harmonic',
    c5H: 'Shear', f5H: 'Wide swing', '5HH': 'Full swing',
    '2L': 'Low tine', '2LL': 'Low tine again', '2M': 'Shin strike', '2MM': 'Sweeping tine', '2MH': 'Rising fork', '2H': 'Floor sweep',
    dL: 'Hover jab', dM: 'Hover knee', dH: 'Span charge',
    'j.L': 'Air tine', 'j.LL': 'Air tine twice', 'j.M': 'Air knee', 'j.MM': 'Air turn', 'j.H': 'Downstroke', 'j.HH': 'Second stroke',
    'j.2M': 'Falling knee', 'j.4H': 'Back stroke', 'j.6M': 'Air spin swing',
  },
  anims: { f5L: 'forkPoke', f5M: 'forkThrust', '5MM': 'forkSwing', f5H: 'forkSwingWide', '5HH': 'forkSwingFull', '2MH': 'forkRise', c5H: 'forkShear', 'j.H': 'airForkDown', 'j.HH': 'airForkDown', 'j.6M': 'airForkSpin', dH: 'spanCharge' },
  over: { f5H: { b: [24, 0.5, 120, 50] }, f5M: { b: [22, 0.58, 110, 24] } },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Tuning tap', '6LL': 'Tap and turn', '4L': 'Fork guard', '4LL': 'Guard and lift', '3L': 'Ankle tap', '3LL': 'Tap and rise',
      '6M': 'Hammer note', '6MM': 'Hammer down', '4M': 'Brace the span', '3M': 'Low glide', '6H': 'Load bearing', '6HH': 'Overload',
      '4H': 'Uplift', '4HH': 'Lift higher', '3H': 'Keystone up', '1H': 'Shear sweep', 'j.2H': 'Plumb line',
    },
    anims: { '6M': 'forkHammer', '6MM': 'forkHammer', '4M': 'forkBrace', '4H': 'forkRise', '4HH': 'forkRise', '1H': 'forkSweep', 'j.2H': 'airForkPlumb' },
    over: { '4M': { x: { armor: [[3, 12, 1]] } }, '3M': { b: [24, 0, 120, 22] } },
  },
}));
const add = (...a) => moves.push(...a);

// ---------- specials ----------
// 236 Heat note: a beam of heat off the fork's tines. Ground or flight. Two hits, the second marked by the signal colour.
const heat = (b) => {
  const len = { L: 200, M: 260, H: 320, O: 360 }[b];
  if (b === 'O') return m('236LM', 'Heat note, oath', 'oath', '236LM', S, 10, 12, 20,
    [h(11, 3, [30, 95, len, 34], 300, 'mid', 22, 16, { s: 3, chip: 50, push: [4, 6] }),
     h(15, 3, [30, 95, len, 34], 300, 'mid', 22, 16, { s: 3, chip: 50, push: [4, 6] }),
     h(19, 3, [30, 95, len, 34], 500, 'mid', 30, 18, { s: 3, chip: 70, knock: 'wallsplat', launch: [9, 4] })],
    { cancel: ['super'], anim: 'forkHeatNote', tags: ['beam', 'zone', 'wallsplat'] });
  const st = { L: 12, M: 14, H: 16 }[b];
  return m('236' + b, 'Heat note', 'special', '236' + b, S, st, 8, { L: 22, M: 23, H: 24 }[b],
    [h(st + 1, 3, [30, 95, len, 30], 350, 'mid', 18, 14, { s: 3, chip: 50, push: [4, 6] }),
     h(st + 6, 3, [30, 95, len, 30], { L: 350, M: 380, H: 420 }[b], 'mid', 24, 16, { s: 3, chip: 50, push: [20, 26] })],
    { cancel: ['super'], anim: 'forkHeatNote', tags: ['beam', 'zone'] });
};
// j.236 Heat note in the air: from flight (or a jump), angled down a little; he hangs in place while it fires.
const airHeat = (b) => {
  if (b === 'O') return m('j.236LM', 'Air heat note, oath', 'oath', 'j.236LM', A, 9, 12, 14,
    [h(10, 3, [30, -40, 300, 70], 300, 'mid', 22, 16, { s: 3, chip: 50, push: [4, 6] }),
     h(14, 3, [30, -50, 300, 70], 300, 'mid', 22, 16, { s: 3, chip: 50, push: [4, 6] }),
     h(18, 3, [30, -60, 300, 70], 450, 'mid', 30, 18, { s: 3, chip: 70, knock: 'down', launch: [5, -4] })],
    { motion: [[1, 21, 0, 0]], landing: 6, cancel: ['super'], anim: 'airForkHeatNote', group: 'airheat', version: 'oath', tags: ['beam', 'air', 'knockdown'] });
  const st = { L: 11, M: 13, H: 15 }[b], len = { L: 200, M: 240, H: 280 }[b];
  return m('j.236' + b, 'Air heat note', 'special', 'j.236' + b, A, st, 8, 16,
    [h(st + 1, 3, [30, -40, len, 60], 330, 'mid', 18, 14, { s: 3, chip: 50, push: [4, 6] }),
     h(st + 6, 3, [30, -60, len, 60], { L: 330, M: 360, H: 390 }[b], 'mid', 24, 16, { s: 3, chip: 50, push: [18, 22] })],
    { motion: [[1, st + 8, 0, 0]], landing: 6, cancel: ['super'], anim: 'airForkHeatNote', group: 'airheat', version: b, tags: ['beam', 'air'] });
};
// 214 Frost note: the fork struck on the floor, a wave of frost running along it. Low; damps them (slower walk).
const frost = (b) => {
  const len = { L: 160, M: 220, H: 280, O: 320 }[b];
  if (b === 'O') return m('214LM', 'Frost note, oath', 'oath', '214LM', S, 12, 8, 20,
    [h(13, 4, [20, 0, len, 26], 450, 'low', 24, 16, { s: 3, chip: 50 }),
     h(18, 3, [20, 0, len, 40], 450, 'low', 30, 16, { s: 3, chip: 50, knock: 'launch', launch: [1, 9], juggle: 1 })],
    { cancel: ['super'], anim: 'forkFrostNote', tags: ['low', 'zone', 'launcher'] });
  const st = { L: 14, M: 16, H: 18 }[b];
  return m('214' + b, 'Frost note', 'special', '214' + b, S, st, 6, { L: 16, M: 17, H: 22 }[b],
    [h(st + 1, 6, [20, 0, len, 24], { L: 650, M: 700, H: 750 }[b], 'low', 22, 15,
      { s: 3, chip: 60, knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [3, 4] : [0, 0] })],
    { cancel: ['super'], anim: 'forkFrostNote', tags: b === 'H' ? ['low', 'zone', 'knockdown'] : ['low', 'zone'] });
};
// 623 Lift: he rises straight up on the note, fork first. Reversal and anti-air.
const lift = (b) => {
  if (b === 'O') return m('623MH', 'Lift, oath', 'oath', '623MH', S, 5, 15, 34,
    [h(6, 4, [0, 0, 64, 140], 600, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 60 }),
     h(13, 6, [0, 80, 64, 160], 850, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 80 })],
    { invuln: [[1, 12, 'all']], motion: [[5, 19, 1, 7]], landing: 12, followOnHit: true, cancel: ['super'], anim: 'forkLift', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 6, M: 7, H: 8 }[b];
  return m('623' + b, 'Lift', 'special', '623' + b, S, st, 8, { L: 28, M: 31, H: 34 }[b],
    [h(st + 1, 8, [0, 0, 62, 150], { L: 1000, M: 1100, H: 1200 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 6, M: 7, H: 8 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'forkLift', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
// 22 Holding note: a note left hanging in the air ahead, humming. It rings on whoever touches it.
const holding = (b) => b === 'O'
  ? m('22LM', 'Holding note, oath', 'oath', '22LM', S, 12, 2, 20, [], {
    projectile: { spawnAt: 13, speed: 0, life: 150, offset: [180, 70], count: 2, spread: [0, 0.5], box: [[-30, -30, 60, 60]], hp: 2, hitsMax: 1,
      hit: h(1, 1, [-30, -30, 60, 60], 550, 'mid', 26, 18, { s: 3, chip: 60, knock: 'launch', launch: [1, 8], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'forkHoldNote', tags: ['projectile', 'trap', 'zone'] })
  : m('22' + b, 'Holding note', 'special', '22' + b, S, 15, 2, 22, [], {
    projectile: { spawnAt: 16, speed: 0, life: 120, offset: [{ L: 120, M: 200, H: 280 }[b], 70], box: [[-28, -28, 56, 56]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-28, -28, 56, 56], 650, 'mid', 26, 16, { s: 3, chip: 70, meter: [80, 40] }) },
    cancel: ['super'], anim: 'forkHoldNote', tags: ['projectile', 'trap', 'zone'] });
// 41236 Load test: catches them on the fork, flies up with them and drops them from the span. Command grab.
const load = (b) => {
  if (b === 'O') return m('41236LM', 'Load test, oath', 'oath', '41236LM', S, 5, 2, 42,
    [h(6, 2, [16, 0, 100, 175], 2200, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, -6], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 6, 'strike']], throw: { frames: 80, release: [3, -6], escape: 0, damageAt: 74 }, cancel: [], anim: 'forkLoadTest', tags: ['commandGrab'] });
  const st = { L: 6, M: 8, H: 10 }[b];
  return m('41236' + b, 'Load test', 'special', '41236' + b, S, st, 2, 44,
    [h(st + 1, 2, [16, 0, { L: 70, M: 85, H: 100 }[b], 175], { L: 1500, M: 1650, H: 1800 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, -6], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 70, release: [3, -6], escape: 0, damageAt: 64 }, cancel: [], anim: 'forkLoadTest', tags: ['commandGrab'] });
};
// 63214 Capstone: up on the note and down with the fork like a capstone dropped onto a pier. Overhead; H and oath bounce.
const keystone = (b) => {
  if (b === 'O') return m('63214LM', 'Capstone, oath', 'oath', '63214LM', S, 16, 6, 18,
    [h(17, 3, [0, 30, 80, 100], 600, 'overhead', 22, 16, { s: 3, chip: 60 }),
     h(21, 2, [-10, 0, 100, 60], 650, 'mid', 30, 18, { s: 3, chip: 60, knock: 'bounce', launch: [1, -8] })],
    { motion: [[3, 9, 6, 8], [10, 16, 6, -8]], cancel: ['super'], anim: 'forkKeystone', tags: ['overhead', 'bounce'] });
  const st = { L: 19, M: 23, H: 27 }[b], half = Math.floor(2 + (st - 2) / 2);
  return m('63214' + b, 'Capstone', 'special', '63214' + b, S, st, 3, 17,
    [h(st + 1, 3, [-6, 20, 86, 100], { L: 750, M: 800, H: 850 }[b], 'overhead', 20, 15,
      { s: 3, chip: 70, knock: b === 'H' ? 'bounce' : 'none', launch: b === 'H' ? [1, -7] : [0, 0] })],
    { motion: [[3, half, { L: 4, M: 6, H: 8 }[b], 8], [half + 1, st, { L: 4, M: 6, H: 8 }[b], -8]], invuln: [[3, st - 4, 'throw']], cancel: ['super'], anim: 'forkKeystone',
      tags: b === 'H' ? ['overhead', 'bounce'] : ['overhead'] });
};
for (const bb of ['L', 'M', 'H', 'O']) add(airHeat(bb));
for (const [g, f] of [['heat', heat], ['frost', frost], ['lift', lift], ['holding', holding], ['load', load], ['keystone', keystone]]) add(...group(g, f));

// ---------- super ----------
const SUP = [];
for (let i = 0; i < 6; i++) SUP.push(h(9 + i * 4, 3, [30, 60, 420, 80], 280, 'mid', 40, 24, { s: 4, chip: 60, juggle: 0, meter: [0, 0], push: [2, 2] }));
SUP.push(h(36, 6, [20, 0, 440, 220], 1500, 'mid', 60, 24, { s: 4, chip: 180, knock: 'hard', launch: [6, 10], juggle: 0, meter: [0, 0] }));
add(m('236236H', 'Every stone', 'super', '236236H', S, 8, 34, 34, SUP,
  { invuln: [[1, 10, 'all']], cancel: [], anim: 'superEveryStone', tags: ['super', 'beam'],
    note: 'He strikes the fork on the air itself: one note, the whole stage rings, a wall of sound rolls out across the screen (six hits), then it breaks (last hit). Every note he has left on them rings at once. Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Take off', 'trait', 'T', S, 12, 1, 4, [], {
  requires: { var: 'flying', max: 0 }, cancel: [], anim: 'traitTakeOff', tags: ['trait', 'flight'],
  note: 'Holding note: he rises onto the note and flies (trait.params.flightFrames). In flight: no gravity, 8-way movement, his air normals and air specials.' }));
add(m('j.T', 'Land', 'trait', 'j.T', A, 6, 1, 6, [], {
  requires: { var: 'flying', min: 1 }, cancel: [], anim: 'traitLand', tags: ['trait', 'flight'],
  note: 'Ends flight: he drops to the floor at trait.params.landFallSpeed, then the usual landing.' }));
add(m('2T', 'Strike the fork', 'trait', '2T', S, 8, 3, 16, [h(9, 3, [10, 60, 60, 80], 200, 'mid', 16, 12, { s: 1, meter: [0, 0] })], {
  cancel: [], anim: 'traitStrikeFork', tags: ['trait'],
  note: 'Rings a note he left on them now (trait.hits.echo at trait.rules.ringNowDamagePercent). With no note out, just a short tap of the fork.' }));

add(vow('Span vow', { startup: 14, box: [14, 90, 66, 60], anim: 'vowFork' }));
add(...throws(['Lift and drop', 'Over the span'], ['throwForward', 'throwBack'], { damage: 1300, forward: [8, 7], back: [-8, 7], framesF: 50, framesB: 54 }));

export const FX = {
  '236': { fx: { name: 'heatBeam', from: 'hand', to: 'forward', color: '#e8641e' } }, 'j.236': { fx: { name: 'heatBeam', from: 'hand', to: 'forward', color: '#e8641e' } },
  '214': { fx: [{ name: 'iceFloor', from: 'floor' }, { name: 'frostBreath', from: 'hand', to: 'forward', len: 8 }] },
  '623': { fx: 'hover' },
  '22': { pfx: { name: 'orb', color: '#d8ffc0' } },
  '41236': { fx: 'hover' },
  '63214': { fx: 'hover' },
  T: { fx: 'hover' }, 'j.T': { fx: 'hover' },
  '2T': { fx: { name: 'energyBeam', from: 'hand', to: 'forward', color: '#d8ffc0', len: 6, reach: 80 } },
  '236236H': { fx: [{ name: 'energyBeam', from: 'hand', to: 'forward', color: '#d8ffc0' }, 'hover'] },
};
export const FIGHTER_FX = { air: 'hover' };

export const animNotes = {
  forkPoke: 'quick straight poke with the fork\'s tines',
  forkThrust: 'two-handed long thrust with the fork',
  forkSwing: 'one-handed diagonal swing of the fork',
  forkSwingWide: 'big horizontal swing, the fork at full reach',
  forkSwingFull: 'carries the swing all the way round, turning his back',
  forkRise: 'drives the fork straight up from low to high',
  forkShear: 'short sharp downward chop with the fork\'s edge',
  airForkDown: 'in the air, swings the fork straight down',
  airForkSpin: 'in the air, spins with the fork held out',
  airForkPlumb: 'in the air, drops straight down fork-first like a plumb line',
  spanCharge: 'flies in low and level, fork held out in front',
  forkHammer: 'hop forward, fork comes down like a hammer',
  forkBrace: 'plants the fork and braces behind it, then shoves',
  forkSweep: 'low full sweep with the fork along the floor',
  airForkHeatNote: 'in the air, holds still and fires the heat note angled slightly down',
  forkHeatNote: 'strikes the fork, the tines glow orange and a beam of heat leaves them',
  forkFrostNote: 'strikes the fork down on the floor, frost runs out along it',
  forkLift: 'rises straight up on the note, fork first',
  forkHoldNote: 'flicks the fork; a pale green note hangs in the air ahead, humming',
  forkLoadTest: 'catches them between the tines, flies up with them and drops them',
  forkKeystone: 'rises on the note and comes down fork-first',
  superEveryStone: 'strikes the fork on the air itself; a wall of sound rolls across the stage, then breaks',
  traitTakeOff: 'taps the fork, holds the note and lifts off the floor',
  traitLand: 'lets the note go and drops to the floor',
  traitStrikeFork: 'flicks the fork with a knuckle; it rings',
  vowFork: 'holds the fork to his ear and listens',
};

const b = body(H, 22);
export default {
  id: 'tremolo', name: 'Tremolo', realName: 'Kaito Mori', health: 10600,
  body: { height: H, build: 'heavy', mass: 1.1, colors: ['#26324a', '#e8641e', '#d8ffc0'] },
  walk: { forward: 3.4, back: 3.0 },
  dash: { forward: [20, 120], back: [22, 100, 8] },
  jump: { prejump: 5, height: 150, frames: 46, forward: 4.2, back: 3.6 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '236M' },
  moves,
  trait: {
    name: 'Resonance',
    desc: 'Trait takes off: you fly free until you press Trait again or the note runs out. Your special hits leave a note ringing on them that echoes as a second hit a moment later. Down+Trait strikes the fork and rings it now.',
    vars: { flying: 0, flightLeft: 1, noteTimer: 2, cooldown: 3 }, start: { flying: 0, flightLeft: 0, noteTimer: 0, cooldown: 0 }, max: { flightLeft: 300 },
    params: {
      flightFrames: 300, flySpeed: 4.5, flyUpSpeed: 4, flyCeiling: 260, flyHover: 26, landFallSpeed: 9, flightCooldown: 120,
      echoDelay: 36, echoFromKinds: ['special', 'oath', 'super'],
    },
    hits: {
      echo: h(1, 1, [-40, 0, 80, 200], 220, 'mid', 16, 12, { s: 2, juggle: 1, meter: [20, 0] }),
    },
    rules: {
      flightNoGravity: true, flightAirNormals: true, flightBlock: 'air', flightEndsOnHit: true,
      echoOneAtATime: true, echoRefreshOnHit: true, echoBlockable: true, ringNowDamagePercent: 150, superRingsNote: true,
      bound: { extraHit: { damage: 330, chip: 0, guard: 'mid', hitstun: 16, blockstun: 12, hitstop: 7, push: [0, 0], knock: 'none', launch: [0, 0], juggle: 1, meter: [0, 0] } },
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/tremolo.md' },
};
