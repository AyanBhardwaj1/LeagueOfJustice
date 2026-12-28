// Svalla (Svala Einarsdóttir): frost elemental. A glacier scientist the ice listens to; ice axe and crampons.
// Ice spikes from the floor, a long ice slide, a calving ice wall, hoarfrost breath, a crevasse grab and a leaping axe.
// Trait: Verglas. T lays ice on the floor: on it she slides fast and her opponent slips; standing on ice builds rime,
// and 2T spends it on ice armour.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C } from '../kit.mjs';

const H = 169;
const P = { h: H, reach: 1.0, spd: 0, lspd: 3, rec: -1, lrec: 0, hs: 0, bs: 0, dmg: 0.94 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Rime jab', f5L: 'Long rime', '5LL': 'Rime again', '5LLL': 'Sleet',
    c5M: 'Firn elbow', f5M: 'Axe handle', '5MM': 'Axe hook', '5MMH': 'Upward pick',
    c5H: 'Glacier knee', f5H: 'Axe swing', '5HH': 'Back swing',
    '2L': 'Frost toe', '2LL': 'Frost toe again', '2M': 'Crampon kick', '2MM': 'Scree kick', '2MH': 'Serac rise', '2H': 'Moraine sweep',
    dL: 'Skate jab', dM: 'Skate knee', dH: 'Avalanche',
    'j.L': 'Air rime', 'j.LL': 'Air rime twice', 'j.M': 'Air crampon', 'j.MM': 'Air twist', 'j.H': 'Axe drop', 'j.HH': 'Axe drop again',
    'j.2M': 'Icefall knee', 'j.4H': 'Behind the axe', 'j.6M': 'Spindrift',
  },
  anims: { f5M: 'axeHandle', '5MM': 'axeHook', '5MMH': 'axeUpPick', f5H: 'axeSwing', '5HH': 'axeBackSwing', '2M': 'cramponKick', dH: 'iceSkateRam', 'j.H': 'airAxeDrop', 'j.HH': 'airAxeDrop' },
  over: { f5H: { b: [22, 0.5, 100, 50] } },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Ice pick', '6LL': 'Pick and turn', '4L': 'Snow guard', '4LL': 'Snow and lift', '3L': 'Black ice', '3LL': 'Black ice rising',
      '6M': 'Ice hammer', '6MM': 'Hammer into ice', '4M': 'Brace the shelf', '3M': 'Sastrugi slide', '6H': 'Calving shoulder', '6HH': 'Glacier push',
      '4H': 'Icicle', '4HH': 'Icicle higher', '3H': 'Pressure ridge', '1H': 'Meltwater sweep', 'j.2H': 'Icefall',
    },
    anims: { '6L': 'axePick', '6M': 'axeHammer', '6MM': 'axeHammer', '3M': 'iceSlide', '1H': 'iceSweep' },
    over: { '3M': { b: [24, 0, 136, 20] } },
  },
}));
const add = (...a) => moves.push(...a);

// ---------- specials ----------
// 236 Serac: a spike of ice bursts from the floor at a distance. Launches.
const serac = (b) => b === 'O'
  ? m('236LM', 'Serac, oath', 'oath', '236LM', S, 12, 2, 22, [], {
    projectile: { spawnAt: 13, speed: 0, life: 12, offset: [170, 0], both: true, ground: true, box: [[-40, 0, 80, 170]], hp: 9, hitsMax: 1,
      hit: h(1, 1, [-40, 0, 80, 170], 750, 'mid', 30, 18, { s: 3, chip: 80, knock: 'launch', launch: [1, 10], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'iceSpikeCall', tags: ['projectile', 'zone', 'launcher'] })
  : m('236' + b, 'Serac', 'special', '236' + b, S, { L: 16, M: 18, H: 20 }[b], 2, 22, [], {
    projectile: { spawnAt: { L: 17, M: 19, H: 21 }[b], speed: 0, life: 10, offset: [{ L: 120, M: 180, H: 240 }[b], 0], ground: true, box: [[-32, 0, 64, 150]], hp: 9, hitsMax: 1,
      hit: h(1, 1, [-32, 0, 64, 150], 800, 'mid', 28, 16, { s: 3, chip: 80, knock: 'launch', launch: [1, 8], juggle: 1, meter: [80, 40] }) },
    cancel: ['super'], anim: 'iceSpikeCall', tags: ['projectile', 'zone', 'launcher'] });
// 214 Verglas slide: a long low slide on a strip of ice, under fireballs. Low.
const slide = (b) => {
  if (b === 'O') return m('214LM', 'Verglas slide, oath', 'oath', '214LM', S, 7, 16, 20,
    [h(8, 8, [10, 0, 100, 26], 550, 'low', 22, 14, { s: 3, chip: 50, push: [3, 4] }),
     h(18, 4, [10, 0, 90, 90], 550, 'mid', 30, 16, { s: 3, chip: 50, knock: 'launch', launch: [2, 10], juggle: 1 })],
    { invuln: [[1, 18, 'projectile']], motion: [[1, 18, 16, 0]], followOnHit: true, cancel: ['super'], anim: 'iceSlide', tags: ['low', 'launcher'] });
  const st = { L: 9, M: 11, H: 13 }[b];
  return m('214' + b, 'Verglas slide', 'special', '214' + b, S, st, 8, { L: 17, M: 18, H: 22 }[b],
    [h(st + 1, 8, [10, 0, 100, 24], { L: 750, M: 800, H: 850 }[b], 'low', 22, 14,
      { s: 3, chip: 60, push: [26, 32], knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [5, 4] : [0, 0] })],
    { invuln: [[3, st + 8, 'projectile']], motion: [[1, st + 8, { L: 11, M: 14, H: 17 }[b], 0]], cancel: ['super'], anim: 'iceSlide',
      tags: b === 'H' ? ['low', 'knockdown'] : ['low'] });
};
// 623 Calving: a wall of ice calves up out of the floor in front of her. Reversal and anti-air.
const calving = (b) => {
  if (b === 'O') return m('623MH', 'Calving, oath', 'oath', '623MH', S, 5, 14, 32,
    [h(6, 5, [10, 0, 60, 140], 600, 'mid', 30, 18, { s: 3, launch: [1, 7], juggle: 0, chip: 60 }),
     h(13, 6, [10, 0, 70, 220], 800, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 80 })],
    { invuln: [[1, 12, 'all']], followOnHit: true, cancel: ['super'], anim: 'iceWallRise', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 6, M: 7, H: 8 }[b];
  return m('623' + b, 'Calving', 'special', '623' + b, S, st, 9, { L: 27, M: 30, H: 33 }[b],
    [h(st + 1, 9, [10, 0, 60, { L: 170, M: 190, H: 210 }[b]], { L: 950, M: 1050, H: 1150 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 6, M: 7, H: 8 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'iceWallRise', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
// 22 Hoarfrost: a breath of frost over the axe head. Three quick hits, close.
const hoar = (b) => {
  const n = b === 'O' ? 5 : 3, st = { L: 10, M: 12, H: 14, O: 9 }[b], len = { L: 100, M: 120, H: 140, O: 150 }[b], hits = [];
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    hits.push(h(st + 1 + i * 4, 3, [20, 80, len, 60], last ? (b === 'O' ? 450 : 320) : 200, 'mid', last ? 22 : 16, last ? 15 : 11,
      { s: last ? 3 : 1, chip: 50, push: last ? [22, 28] : [2, 3], juggle: b === 'O' && !last ? 0 : 1, knock: last && b === 'O' ? 'down' : 'none', launch: last && b === 'O' ? [4, 5] : [0, 0] }));
  }
  return m(b === 'O' ? '22LM' : '22' + b, b === 'O' ? 'Hoarfrost, oath' : 'Hoarfrost', b === 'O' ? 'oath' : 'special', b === 'O' ? '22LM' : '22' + b, S, st, n * 4, { L: 16, M: 17, H: 18, O: 20 }[b], hits,
    { cancel: ['super'], anim: 'frostBreathAxe', tags: ['pressure'] });
};
// 41236 Crevasse: she stamps a crack open under them and they drop in to the waist. Command grab.
const crevasse = (b) => {
  if (b === 'O') return m('41236LM', 'Crevasse, oath', 'oath', '41236LM', S, 5, 2, 40,
    [h(6, 2, [16, 0, 120, 160], 2000, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [2, 8], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 6, 'strike']], throw: { frames: 60, release: [2, 8], escape: 0, damageAt: 54 }, cancel: [], anim: 'crevasseStamp', tags: ['commandGrab'] });
  const st = { L: 7, M: 9, H: 11 }[b];
  return m('41236' + b, 'Crevasse', 'special', '41236' + b, S, st, 2, 42,
    [h(st + 1, 2, [16, 0, { L: 80, M: 100, H: 120 }[b], 160], { L: 1350, M: 1500, H: 1650 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [2, 8], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 54, release: [2, 8], escape: 0, damageAt: 48 }, cancel: [], anim: 'crevasseStamp', tags: ['commandGrab'] });
};
// 63214 Axe fall: a leap and the ice axe comes down pick-first. Overhead; H and oath bounce.
const axe = (b) => {
  if (b === 'O') return m('63214LM', 'Axe fall, oath', 'oath', '63214LM', S, 15, 6, 18,
    [h(16, 3, [0, 30, 74, 100], 600, 'overhead', 22, 16, { s: 3, chip: 60 }),
     h(20, 2, [-6, 0, 90, 60], 600, 'mid', 30, 18, { s: 3, chip: 60, knock: 'bounce', launch: [1, -8] })],
    { motion: [[3, 9, 6, 7], [10, 15, 6, -7]], cancel: ['super'], anim: 'axeLeap', tags: ['overhead', 'bounce'] });
  const st = { L: 17, M: 21, H: 25 }[b], half = Math.floor(2 + (st - 2) / 2);
  return m('63214' + b, 'Axe fall', 'special', '63214' + b, S, st, 3, 16,
    [h(st + 1, 3, [-4, 20, 80, 100], { L: 700, M: 750, H: 800 }[b], 'overhead', 20, 15,
      { s: 3, chip: 60, knock: b === 'H' ? 'bounce' : 'none', launch: b === 'H' ? [1, -7] : [0, 0] })],
    { motion: [[3, half, { L: 4, M: 6, H: 8 }[b], 7], [half + 1, st, { L: 4, M: 6, H: 8 }[b], -7]], invuln: [[3, st - 4, 'throw']], cancel: ['super'], anim: 'axeLeap',
      tags: b === 'H' ? ['overhead', 'bounce'] : ['overhead'] });
};
for (const [g, f] of [['serac', serac], ['slide', slide], ['calving', calving], ['hoar', hoar], ['crevasse', crevasse], ['axe', axe]]) add(...group(g, f));

// ---------- super ----------
const SUP = [];
for (let i = 0; i < 7; i++) SUP.push(h(9 + i * 4, 3, [-60, 0, 520, 220], 260, 'mid', 40, 24, { s: 4, chip: 50, juggle: 0, meter: [0, 0], push: [1, 1] }));
SUP.push(h(40, 6, [0, 0, 160, 220], 1500, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [5, 10], juggle: 0, meter: [0, 0] }));
add(m('236236H', 'Whiteout', 'super', '236236H', S, 8, 38, 34, SUP,
  { invuln: [[1, 10, 'all']], cancel: [], anim: 'superWhiteout', tags: ['super'],
    note: 'A whiteout: snow fills the stage until only silhouettes show (seven hits), then they are frozen solid and she shatters the ice (last hit). Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Spread ice', 'trait', 'T', S, 14, 1, 10, [], {
  cancel: [], anim: 'traitSpreadIce', tags: ['trait', 'zone'],
  note: 'She drives the axe into the floor: an ice patch (trait.rules.iceWidth wide) spreads ahead on frame 14. Up to two patches; the oldest melts first.' }));
add(m('2T', 'Rime armour', 'trait', '2T', S, 10, 1, 12, [], {
  requires: { var: 'rime', min: 1000, spend: 1000 }, cancel: [], anim: 'traitRimeArmour', tags: ['trait', 'armor', 'powerup'],
  note: 'Ice grows over her coat: the next 2 hits she takes (trait.rules.armourHits) cause no hitstun and half damage, for 360 frames.' }));

add(vow('Firn vow', { startup: 14, box: [14, 90, 60, 60], anim: 'vowIceAxe' }));
add(...throws(['Down you go', 'Moraine'], ['throwForward', 'throwBack'], { damage: 1200, forward: [9, 6], back: [-9, 6], framesF: 44, framesB: 48 }));

export const FX = {
  '236': { pfx: { name: 'shard', color: '#a0eaff' } },
  '214': { fx: [{ name: 'iceFloor', from: 'feet' }, 'afterimage'] },
  '623': { fx: { name: 'iceFloor', from: 'floor', to: 'ceiling' } },
  '22': { fx: { name: 'frostBreath', from: 'hand', to: 'forward', color: '#a0eaff' } },
  '41236': { fx: { name: 'iceFloor', from: 'floor', to: 'target' } },
  '63214': { fx: { name: 'frostBreath', from: 'hand', len: 6 } },
  T: { fx: { name: 'iceFloor', from: 'floor', to: 'forward' } },
  '2T': { fx: { name: 'frostBreath', from: 'chest', color: '#a0eaff' } },
  '236236H': { fx: [{ name: 'frostBreath', from: 'sky', to: 'forward', color: '#f4fbff' }, { name: 'iceFloor', from: 'floor' }] },
};
export const FIGHTER_FX = { dash: { name: 'iceFloor', from: 'feet' } };

export const animNotes = {
  axeHandle: 'short jab with the ice axe\'s handle end',
  axeHook: 'hooks the axe head round from the side',
  axeUpPick: 'brings the pick up from low to high',
  axeSwing: 'big horizontal swing of the ice axe',
  axeBackSwing: 'swings the axe back the other way',
  cramponKick: 'low kick with the crampon-spiked boot',
  iceSkateRam: 'skates in on a strip of ice, shoulder first',
  airAxeDrop: 'in the air, brings the axe straight down',
  axePick: 'quick straight peck with the pick',
  axeHammer: 'hop forward, the axe\'s flat hammer face comes down overhead',
  iceSlide: 'drops to one hip and slides a long way on a strip of ice',
  iceSweep: 'low sweep with a spray of meltwater',
  iceSpikeCall: 'stabs the axe down; a spike of ice bursts from the floor ahead',
  iceWallRise: 'sweeps the axe upward; a wall of ice calves up in front of her',
  frostBreathAxe: 'breathes over the axe head; frost rolls out in three bursts',
  crevasseStamp: 'stamps with the crampons; a crack opens and they drop into it to the waist',
  axeLeap: 'a leap and the axe comes down pick-first',
  superWhiteout: 'snow fills the stage until only silhouettes show; then they are frozen and she shatters the ice',
  traitSpreadIce: 'drives the axe into the floor; ice spreads out ahead in a sheet',
  traitRimeArmour: 'holds her breath; ice grows over her parka in plates',
  vowIceAxe: 'plants the axe and rests both hands on it, head down',
};

const b = body(H, 22, { crouch: 0.55 });
export default {
  id: 'svalla', name: 'Svalla', realName: 'Svala Einarsdóttir', health: 10000,
  body: { height: H, build: 'sturdy', mass: 1.0, colors: ['#b0482a', '#2e3134', '#a0eaff'] },
  walk: { forward: 3.7, back: 3.2 },
  dash: { forward: [18, 125], back: [22, 105, 8] },
  jump: { prejump: 4, height: 140, frames: 42, forward: 4.6, back: 3.9 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '236M' },
  moves,
  trait: {
    name: 'Verglas',
    desc: 'Trait spreads ice on the floor. On your ice you slide fast; on it your opponent slips and slides further when knocked down. Standing on ice builds rime; Down+Trait spends it on ice armour that takes two hits.',
    vars: { rime: 0, patches: 1, armour: 2 }, start: { rime: 0, patches: 0, armour: 0 }, max: { rime: 1000, patches: 2, armour: 2 },
    params: { iceAt: 14, rimePerFrameOnIce: 4, rimePerHit: 60, armourFrames: 360, iceLife: 600 },
    rules: {
      iceAhead: 90, iceWidth: 170, maxPatches: 2,
      ownWalkPercent: 150, ownDashPercent: 140,
      foeWalkPercent: 70, foeDashPercent: 75, foeKnockdownSlide: 60,
      armourHits: 2, armourDamagePercent: 50, armourNoHitstun: true,
      bound: {},
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/svalla.md' },
};
