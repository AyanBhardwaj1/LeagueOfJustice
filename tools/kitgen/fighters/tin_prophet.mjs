// Tin Prophet: armoured genius. A 222 cm clockwork automaton of bronze plate, with bellows in its back and arm modules it
// changes in a fight. Palm blasts, an overhead clapper, a bellows uppercut, a toll stomp, a long hour-hand sweep and a
// flying command grab. Trait: Change ringing. T changes arms (Bell, Lamplighter, Mason), and 236 is a different special
// in each; 2T fires the bellows and lifts it into the air.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C, A_ as A } from '../kit.mjs';

const H = 222;
// Big and slow: later startups and recoveries, long reach, heavy hits, better on block.
const P = { h: H, reach: 1.2, spd: 2, lspd: 4, rec: 1, lrec: 1, hs: 0, bs: 1, lbs: 0, dmg: 1.12 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Rivet jab', f5L: 'Long rivet', '5LL': 'Tick', '5LLL': 'Tock',
    c5M: 'Plate elbow', f5M: 'Verge thrust', '5MM': 'Second chime', '5MMH': 'Third chime',
    c5H: 'Mainspring', f5H: 'Minute hand', '5HH': 'Wound up',
    '2L': 'Low rivet', '2LL': 'Low tick', '2M': 'Gear kick', '2MM': 'Cog sweep', '2MH': 'Rising gear', '2H': 'Pendulum sweep',
    dL: 'Bellows jab', dM: 'Bellows knee', dH: 'Bellows ram',
    'j.L': 'Air rivet', 'j.LL': 'Air tick', 'j.M': 'Air plate', 'j.MM': 'Air gears', 'j.H': 'Bell drop', 'j.HH': 'Bell again',
    'j.2M': 'Weighted knee', 'j.4H': 'Back plate', 'j.6M': 'Pendulum',
  },
  anims: { f5M: 'palmThrust', f5H: 'armSweep', '5HH': 'armSweepBack', c5H: 'doublePalmDrop', dH: 'bellowsRam', 'j.H': 'airBellDrop', 'j.HH': 'airBellDrop', 'j.6M': 'airPendulum' },
  over: { f5H: { b: [26, 0.5, 120, 50] } },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Wind-up jab', '6LL': 'Wind and strike', '4L': 'Escapement', '4LL': 'Escapement up', '3L': 'Ratchet', '3LL': 'Ratchet up',
      '6M': 'Striker', '6MM': 'Strike the hour', '4M': 'Bronze guard', '3M': 'Low pendulum', '6H': 'Bell press', '6HH': 'Bell ram',
      '4H': 'Chime up', '4HH': 'Chime higher', '3H': 'Spring loaded', '1H': 'Counterweight', 'j.2H': 'Dead weight',
    },
    anims: { '6M': 'clapperDrop', '6MM': 'clapperDrop', '4M': 'bronzeGuard', '6H': 'bellowsRam', '1H': 'counterweightSweep' },
    over: { '4M': { x: { armor: [[2, 14, 1]] } }, '6H': { x: { armor: [[2, 14, 1]] } } },
  },
}));
const add = (...a) => moves.push(...a);

// ---------- 236 by module (stance twins on the same input) ----------
const mod = (n) => n === 0 ? { var: 'module', max: 0 } : n === 1 ? { var: 'module', min: 1, max: 1 } : { var: 'module', min: 2 };
// Bell arms: Palm bell, a ring of sound fired off the palm.
const palmBell = (b) => b === 'O'
  ? m('236LM', 'Palm bell, oath', 'oath', '236LM', S, 12, 2, 20, [], {
    requires: mod(0), projectile: { spawnAt: 13, speed: 11, life: 70, offset: [70, 100], box: [[-30, -40, 60, 80]], hp: 3, hitsMax: 3, hitEvery: 6,
      hit: h(1, 1, [-30, -40, 60, 80], 330, 'mid', 22, 16, { s: 3, chip: 50, juggle: 1, meter: [0, 0], knock: 'none' }) },
    fx: { name: 'repulsor', from: 'hand', color: '#a8804a' }, cancel: ['super'], anim: 'palmBlast', tags: ['projectile', 'zone'] })
  : m('236' + b, 'Palm bell', 'special', '236' + b, S, { L: 14, M: 15, H: 16 }[b], 2, 24, [], {
    requires: mod(0), projectile: { spawnAt: { L: 15, M: 16, H: 17 }[b], speed: { L: 7, M: 9, H: 11 }[b], life: 70, offset: [70, 100], box: [[-30, -40, 60, 80]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-30, -40, 60, 80], 750, 'mid', 26, 16, { s: 3, chip: 80, meter: [80, 40] }) },
    fx: { name: 'repulsor', from: 'hand', color: '#a8804a' }, cancel: ['super'], anim: 'palmBlast', tags: ['projectile', 'zone'] });
// Lamplighter arms: Lamp flame, a short gout of lamp oil fire. Three hits, heavy chip.
const lamp = (b) => {
  const len = { L: 130, M: 160, H: 190, O: 220 }[b], st = { L: 11, M: 13, H: 15, O: 10 }[b];
  const n = b === 'O' ? 5 : 3, hits = [];
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    hits.push(h(st + 1 + i * 4, 3, [30, 70, len, 70], last ? (b === 'O' ? 400 : 330) : 220, 'mid', last ? 24 : 16, last ? 16 : 12,
      { s: last ? 3 : 1, chip: 70, push: last ? [22, 28] : [3, 4], juggle: b === 'O' && !last ? 0 : 1, knock: last && b === 'O' ? 'down' : 'none', launch: last && b === 'O' ? [4, 5] : [0, 0] }));
  }
  const id = (b === 'O' ? '236LM' : '236' + b) + '.l';
  return m(id, b === 'O' ? 'Lamp flame, oath' : 'Lamp flame', b === 'O' ? 'oath' : 'special', b === 'O' ? '236LM' : '236' + b, S, st, n * 4, { L: 20, M: 21, H: 22, O: 22 }[b], hits,
    { requires: mod(1), fx: { name: 'fireBreath', from: 'hand', to: 'forward', color: '#ffb040' }, cancel: ['super'], anim: 'lampFlame', tags: ['zone', 'chip'] });
};
// Mason arms: Mason's palm, a step-in palm like a mallet on a chisel. Armoured; H and oath splat on the wall.
const mason = (b) => {
  const st = { L: 13, M: 15, H: 17, O: 12 }[b];
  const id = (b === 'O' ? '236LM' : '236' + b) + '.m';
  return m(id, b === 'O' ? "Mason's palm, oath" : "Mason's palm", b === 'O' ? 'oath' : 'special', b === 'O' ? '236LM' : '236' + b, S, st, 4, { L: 22, M: 23, H: 24, O: 22 }[b],
    [h(st + 1, 4, [14, 60, 90, 100], { L: 950, M: 1000, H: 1050, O: 1200 }[b], 'mid', 26, 18,
      { s: 3, chip: 80, push: [20, 28], knock: b === 'H' || b === 'O' ? 'wallsplat' : 'none', launch: b === 'H' || b === 'O' ? [9, 4] : [0, 0] })],
    { requires: mod(2), armor: [[1, st, b === 'O' ? 2 : 1]], motion: [[2, st, { L: 3, M: 4, H: 5, O: 5 }[b], 0]], cancel: ['super'], anim: 'masonPalm',
      tags: b === 'H' || b === 'O' ? ['armor', 'wallsplat'] : ['armor'] });
};

// ---------- other specials ----------
// 214 Clapper: the arm swung up and over like a bell's clapper. Overhead.
const clapper = (b) => {
  if (b === 'O') return m('214LM', 'Clapper, oath', 'oath', '214LM', S, 16, 8, 20,
    [h(17, 3, [10, 40, 90, 140], 600, 'overhead', 22, 16, { s: 3, chip: 60 }),
     h(22, 3, [10, 0, 100, 80], 700, 'mid', 30, 18, { s: 3, chip: 60, knock: 'bounce', launch: [1, -8] })],
    { armor: [[1, 15, 1]], cancel: ['super'], anim: 'clapperSwing', tags: ['overhead', 'bounce', 'armor'] });
  const st = { L: 20, M: 23, H: 26 }[b];
  return m('214' + b, 'Clapper', 'special', '214' + b, S, st, 4, 16,
    [h(st + 1, 4, [10, 40, { L: 80, M: 100, H: 120 }[b], 140], { L: 850, M: 900, H: 950 }[b], 'overhead', 22, 16,
      { s: 3, chip: 80, knock: b === 'H' ? 'bounce' : 'none', launch: b === 'H' ? [1, -7] : [0, 0] })],
    { cancel: ['super'], anim: 'clapperSwing', tags: b === 'H' ? ['overhead', 'bounce'] : ['overhead'] });
};
// 623 Bellows rise: the bellows fire and it rises behind an uppercut. Reversal.
const rise = (b) => {
  if (b === 'O') return m('623MH', 'Bellows rise, oath', 'oath', '623MH', S, 6, 15, 36,
    [h(7, 4, [0, 0, 70, 160], 650, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 60 }),
     h(14, 6, [0, 90, 70, 180], 900, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 80 })],
    { invuln: [[1, 13, 'all']], motion: [[6, 20, 1, 7]], landing: 14, followOnHit: true, cancel: ['super'], anim: 'bellowsRise', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 7, M: 8, H: 9 }[b];
  return m('623' + b, 'Bellows rise', 'special', '623' + b, S, st, 8, { L: 30, M: 33, H: 36 }[b],
    [h(st + 1, 8, [0, 0, 68, 170], { L: 1050, M: 1150, H: 1250 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 7, M: 8, H: 9 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'bellowsRise', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
// 22 Toll: it stamps and rings like a struck bell; the floor shakes on both sides. Low.
const toll = (b) => {
  if (b === 'O') return m('22LM', 'Toll, oath', 'oath', '22LM', S, 12, 6, 22,
    [h(13, 6, [-150, 0, 300, 30], 750, 'low', 26, 16, { s: 3, chip: 70, knock: 'launch', launch: [1, 9], juggle: 1 })],
    { armor: [[1, 12, 1]], cancel: ['super'], anim: 'tollStomp', tags: ['low', 'launcher', 'armor'] });
  const st = { L: 15, M: 17, H: 19 }[b], w = { L: 110, M: 140, H: 170 }[b];
  return m('22' + b, 'Toll', 'special', '22' + b, S, st, 5, 20,
    [h(st + 1, 5, [-w, 0, w * 2, 26], { L: 700, M: 750, H: 800 }[b], 'low', 22, 15, { s: 3, chip: 60, knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [3, 4] : [0, 0] })],
    { cancel: ['super'], anim: 'tollStomp', tags: b === 'H' ? ['low', 'knockdown'] : ['low'] });
};
// 41236 Belfry: takes hold, the bellows carry them both up into the dark, and it drops them. Command grab.
const belfry = (b) => {
  if (b === 'O') return m('41236LM', 'Belfry, oath', 'oath', '41236LM', S, 6, 2, 44,
    [h(7, 2, [16, 0, 110, 200], 2300, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, -6], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 7, 'strike']], throw: { frames: 84, release: [3, -6], escape: 0, damageAt: 78 }, cancel: [], anim: 'belfryCarry', tags: ['commandGrab'] });
  const st = { L: 7, M: 9, H: 11 }[b];
  return m('41236' + b, 'Belfry', 'special', '41236' + b, S, st, 2, 46,
    [h(st + 1, 2, [16, 0, { L: 80, M: 95, H: 110 }[b], 200], { L: 1600, M: 1750, H: 1900 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, -6], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 74, release: [3, -6], escape: 0, damageAt: 68 }, cancel: [], anim: 'belfryCarry', tags: ['commandGrab'] });
};
// 63214 Hour hand: one arm locked straight and swept round like the hand of a clock. The longest normal-height reach in the game.
const hour = (b) => {
  if (b === 'O') return m('63214LM', 'Hour hand, oath', 'oath', '63214LM', S, 14, 10, 20,
    [h(15, 4, [20, 60, 230, 60], 600, 'mid', 24, 16, { s: 3, chip: 60, push: [6, 8] }),
     h(21, 4, [20, 60, 230, 60], 650, 'mid', 30, 18, { s: 3, chip: 60, knock: 'wallsplat', launch: [9, 4] })],
    { armor: [[1, 14, 1]], cancel: ['super'], anim: 'hourHandSweep', tags: ['poke', 'wallsplat', 'armor'] });
  const st = { L: 16, M: 18, H: 20 }[b];
  return m('63214' + b, 'Hour hand', 'special', '63214' + b, S, st, 4, { L: 22, M: 24, H: 26 }[b],
    [h(st + 1, 4, [20, 60, { L: 170, M: 200, H: 230 }[b], 60], { L: 850, M: 900, H: 950 }[b], 'mid', 24, 16,
      { s: 3, chip: 80, push: [30, 36], knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [9, 3] : [0, 0] })],
    { cancel: ['super'], anim: 'hourHandSweep', tags: b === 'H' ? ['poke', 'wallsplat'] : ['poke'] });
};
for (const [g, f] of [['palm', palmBell], ['lamp', lamp], ['mason', mason], ['clapper', clapper], ['rise', rise], ['toll', toll], ['belfry', belfry], ['hour', hour]]) add(...group(g, f));

// ---------- super ----------
const SUP = [];
for (let i = 0; i < 5; i++) SUP.push(h(9 + i * 5, 3, [10, 40, 140, 160], 380, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0] }));
SUP.push(h(38, 6, [10, 0, 160, 220], 1600, 'mid', 60, 24, { s: 4, chip: 180, knock: 'hard', launch: [6, 10], juggle: 0, meter: [0, 0] }));
add(m('236236H', 'Grandsire', 'super', '236236H', S, 8, 36, 36, SUP,
  { invuln: [[1, 10, 'all']], armor: [[11, 30, 9]], motion: [[1, 8, 6, 0]], followOnHit: true, cancel: [], anim: 'superFullPeal', tags: ['super', 'armor'],
    note: 'Every bell in the city rings at once: it strikes with all four arm modules in turn (bell, lamp, mason, bell), each a different colour, then the hour strikes. Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Change arms', 'trait', 'T', S, 22, 1, 6, [], {
  cancel: [], anim: 'traitArmSwap', tags: ['trait', 'stance'],
  note: 'The forearms unlock and turn: module 0 Bell → 1 Lamplighter → 2 Mason → 0 (trait.vars.module), on frame 22. Hittable throughout.' }));
add(m('2T', 'Bellows', 'trait', '2T', S, 8, 1, 14, [], {
  motion: [[6, 20, 4, 9]], cancel: [], anim: 'traitBellows', tags: ['trait', 'mobility'],
  note: 'The bellows fire and lift it up and forward into the air; it lands with its air normals. No hits, no invulnerability.' }));

add(vow('Clockwork vow', { startup: 16, box: [16, 110, 70, 70], anim: 'vowClockwork' }));
add(...throws(['Carry', 'Turn of the hour'], ['throwForward', 'throwBack'], { damage: 1350, forward: [8, 7], back: [-8, 7], framesF: 52, framesB: 56 }));

export const FX = {
  dH: { fx: { name: 'smoke', from: 'feet', color: '#a8a8a0' } },
  '214': { fx: { name: 'swingLine', from: 'hand', color: '#a8804a' } },
  '623': { fx: [{ name: 'smoke', from: 'feet', color: '#a8a8a0' }, 'hover'] },
  '22': { fx: { name: 'energyBeam', from: 'feet', to: 'ceiling', color: '#a8804a', len: 8 } },
  '41236': { fx: [{ name: 'smoke', from: 'feet', color: '#a8a8a0' }, 'hover'] },
  '63214': { fx: { name: 'swingLine', from: 'hand', color: '#a8804a', len: 10 } },
  T: { fx: { name: 'magnetField', from: 'hand', color: '#4f8a72' } },
  '2T': { fx: [{ name: 'smoke', from: 'feet', color: '#a8a8a0' }, 'hover'] },
  '236236H': { fx: [{ name: 'repulsor', from: 'hand', color: '#a8804a' }, { name: 'fireBreath', from: 'hand', color: '#ffb040' }, 'afterimage'] },
};
export const FIGHTER_FX = { air: 'hover', dash: { name: 'smoke', from: 'feet', color: '#a8a8a0' } };

export const animNotes = {
  palmThrust: 'long straight palm strike, the bell-palm leading',
  armSweep: 'one arm locked straight, swept round at chest height',
  armSweepBack: 'carries the sweep back the other way with the other arm',
  doublePalmDrop: 'both palms brought down together on their head',
  bellowsRam: 'bellows puff behind it, it lurches forward shoulder first',
  airBellDrop: 'in the air, drops both palms straight down',
  airPendulum: 'in the air, swings its whole lower body like a pendulum',
  clapperDrop: 'a short step and one arm comes down overhead like a clapper',
  bronzeGuard: 'crosses its forearms, plates ring as they take the hit, then shoves',
  counterweightSweep: 'drops low and swings one leg round like a counterweight',
  palmBlast: 'thrusts the palm out; a bronze ring of sound leaves it',
  lampFlame: 'lamplighter arms: the palm opens on a wick and a short gout of flame pours out',
  masonPalm: 'mason arms: steps in and drives the palm forward like a mallet on a chisel',
  clapperSwing: 'one arm swung up and right over the top like a bell\'s clapper',
  bellowsRise: 'the bellows fire and it rises behind an uppercut',
  tollStomp: 'stamps; the whole body rings and the floor shakes to both sides',
  belfryCarry: 'takes hold of them, bellows roar, both rise off screen; it comes down and drops them',
  hourHandSweep: 'one arm locked straight out, swept round slowly like the hand of a clock',
  superFullPeal: 'every bell rings: it strikes with each arm module in turn, each glowing a different colour, then the hour strikes',
  traitArmSwap: 'forearms unlock with a clank, turn, and lock again on new hands',
  traitBellows: 'the back opens, bellows heave and it lifts into the air',
  vowClockwork: 'opens its chest plate and winds the mainspring with a key',
};

const b = body(H, 28);
export default {
  id: 'tin_prophet', name: 'Tin Prophet', realName: '', health: 11000,
  body: { height: H, build: 'huge', mass: 1.35, colors: ['#6e4a2a', '#a8a8a0', '#a8804a'] },
  walk: { forward: 2.8, back: 2.4 },
  dash: { forward: [24, 105], back: [26, 90, 10] },
  jump: { prejump: 6, height: 128, frames: 48, forward: 3.6, back: 3.0 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '63214M' },
  moves,
  trait: {
    name: 'Change ringing',
    desc: 'Trait changes arms: Bell (a palm blast), Lamplighter (a flame, extra chip) or Mason (an armoured palm, armour on heavies). Your 236 is a different special in each. Down+Trait fires the bellows and lifts you into the air.',
    vars: { module: 0 }, start: { module: 0 }, max: { module: 2 },
    params: { modules: ['bell', 'lamplighter', 'mason'], changeAt: 22 },
    rules: {
      bellProjectileSpeedPercent: 120,
      lamplighterChipPercent: 150,
      masonArmorMoves: ['c5H', 'f5H', '5HH', '6HH'], masonArmorHits: 1, masonArmorFrom: 2, masonWalkPercent: 90,
      bound: { stance: { var: 'module', values: [0, 1, 2] } },
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/tin_prophet.md' },
};
