// Redline (Bea Castellano): speedster, the fastest fighter in the game. Small, compact, always crouched; a temperature
// gauge on her forearm. Rushes, slides, a rising knee, a flurry and a floor-burning heat streak. Dashing and specials
// heat her up: hot she is faster and hits harder, at the redline she overheats; a pit stop vents the heat into meter.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C } from '../kit.mjs';

const H = 166;
const P = { h: H, reach: 0.92, spd: -1, lspd: 2, rec: -1, hs: 0, bs: 0, dmg: 0.85 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Tap', f5L: 'Long tap', '5LL': 'Double tap', '5LLL': 'Triple tap',
    c5M: 'Elbow in', f5M: 'Straight line', '5MM': 'Shift up', '5MMH': 'Top gear',
    c5H: 'Hairpin knee', f5H: 'Full lock', '5HH': 'Spin out',
    '2L': 'Low tap', '2LL': 'Low again', '2M': 'Shin kick', '2MM': 'Kerb kick', '2MH': 'Launch knee', '2H': 'Grid sweep',
    dL: 'Pass', dM: 'Overtake', dH: 'Slingshot',
    'j.L': 'Air tap', 'j.LL': 'Air tap twice', 'j.M': 'Air elbow', 'j.MM': 'Air spin', 'j.H': 'Dive kick', 'j.HH': 'Second dive',
    'j.2M': 'Drop knee', 'j.4H': 'Back flip kick', 'j.6M': 'Corkscrew',
  },
  anims: { c5L: 'quickTap', '5LL': 'quickTap', '5LLL': 'quickTapTriple', f5H: 'fullLockKick', '5HH': 'spinOutKick', dH: 'slingshot', 'j.6M': 'corkscrew' },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Flick', '6LL': 'Flick and cross', '4L': 'Wheelie', '4LL': 'Wheelie up', '3L': 'Toe tap', '3LL': 'Heel and toe',
      '6M': 'Speed bump', '6MM': 'Brake', '4M': 'Crash barrier', '3M': 'Gravel trap', '6H': 'Ram', '6HH': 'Shunt',
      '4H': 'Ramp', '4HH': 'Jump the ramp', '3H': 'Lift off', '1H': 'Spinout sweep', 'j.2H': 'Hard landing',
    },
    anims: { '6M': 'speedBump', '3M': 'driftSlide', '1H': 'spinOutSweep' },
    over: { '3M': { b: [24, 0, 130, 20] }, '6H': { x: { motion: [[4, 16, 5, 0]] } } },
  },
}));
const add = (...a) => moves.push(...a);

// ---------- specials ----------
// 236 Slipstream: a heat-streak rush, two punches on the way through. H splats them on the wall.
const slip = (b) => {
  if (b === 'O') return m('236LM', 'Slipstream, oath', 'oath', '236LM', S, 8, 14, 18,
    [h(9, 2, [6, 30, 80, 110], 300, 'mid', 20, 15, { s: 3, chip: 30, push: [4, 6] }),
     h(13, 2, [6, 30, 80, 110], 300, 'mid', 20, 15, { s: 3, chip: 30, push: [4, 6] }),
     h(17, 2, [6, 30, 80, 110], 300, 'mid', 20, 15, { s: 3, chip: 30, push: [4, 6] }),
     h(21, 2, [6, 30, 90, 110], 550, 'mid', 30, 18, { s: 3, chip: 60, knock: 'wallsplat', launch: [9, 4] })],
    { invuln: [[1, 6, 'strike']], motion: [[1, 22, 16, 0]], followOnHit: true, cancel: ['super'], anim: 'speedRush', tags: ['rush', 'wallsplat'] });
  const st = { L: 9, M: 11, H: 13 }[b];
  return m('236' + b, 'Slipstream', 'special', '236' + b, S, st, 7, { L: 20, M: 20, H: 21 }[b],
    [h(st + 1, 2, [6, 30, 76, 110], 380, 'mid', 18, 14, { s: 3, chip: 40, push: [4, 6] }),
     h(st + 5, 3, [6, 30, 84, 110], { L: 380, M: 420, H: 460 }[b], 'mid', 24, 15,
       { s: 3, chip: 40, push: [24, 30], knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [9, 3] : [0, 0] })],
    { motion: [[1, st + 5, { L: 12, M: 16, H: 20 }[b], 0]], cancel: ['super'], anim: 'speedRush', tags: b === 'H' ? ['rush', 'wallsplat'] : ['rush'] });
};
// 214 Drift: a long low slide that spins into a kick. Low, then mid.
const drift = (b) => {
  if (b === 'O') return m('214LM', 'Drift, oath', 'oath', '214LM', S, 8, 14, 22,
    [h(9, 4, [10, 0, 110, 24], 400, 'low', 20, 14, { s: 3, chip: 40, push: [3, 4] }),
     h(15, 3, [10, 0, 110, 24], 350, 'low', 20, 14, { s: 3, chip: 40, push: [3, 4] }),
     h(20, 3, [6, 20, 80, 110], 600, 'mid', 30, 16, { s: 3, chip: 60, knock: 'launch', launch: [2, 10], juggle: 1 })],
    { motion: [[1, 16, 14, 0]], followOnHit: true, cancel: ['super'], anim: 'driftSlide', tags: ['low', 'launcher'] });
  const st = { L: 8, M: 10, H: 12 }[b];
  return m('214' + b, 'Drift', 'special', '214' + b, S, st, 10, { L: 17, M: 17, H: 24 }[b],
    [h(st + 1, 4, [10, 0, 104, 24], 420, 'low', 18, 13, { s: 3, chip: 40, push: [3, 4] }),
     h(st + 7, 3, [6, 20, 80, 100], { L: 400, M: 440, H: 480 }[b], 'mid', 22, 13,
       { s: 3, chip: 40, push: [26, 32], knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [5, 5] : [0, 0] })],
    { motion: [[1, st + 7, { L: 10, M: 13, H: 16 }[b], 0]], cancel: ['super'], anim: 'driftSlide', tags: b === 'H' ? ['low', 'knockdown'] : ['low'] });
};
// 623 Apex: a rising knee straight up through the apex of the turn. Reversal.
const apex = (b) => {
  if (b === 'O') return m('623MH', 'Apex, oath', 'oath', '623MH', S, 4, 14, 32,
    [h(5, 4, [4, 0, 50, 130], 550, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 60 }),
     h(12, 5, [4, 70, 50, 150], 750, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 80 })],
    { invuln: [[1, 11, 'all']], motion: [[4, 18, 1.5, 7]], landing: 12, followOnHit: true, cancel: ['super'], anim: 'apexKnee', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Apex', 'special', '623' + b, S, st, 7, { L: 26, M: 29, H: 32 }[b],
    [h(st + 1, 7, [4, 0, 50, 140], { L: 850, M: 950, H: 1050 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 4, M: 6, H: 7 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'apexKnee', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
// 22 Nitrous: a burst hop that flips into a heel coming down. Overhead; L/M knock down (no ground loop into her 3-frame jab), H and oath bounce.
const nitrous = (b) => {
  if (b === 'O') return m('22LM', 'Nitrous, oath', 'oath', '22LM', S, 13, 6, 16,
    [h(14, 3, [0, 20, 70, 100], 500, 'overhead', 22, 16, { s: 3, chip: 50 }),
     h(18, 2, [0, 0, 78, 60], 550, 'mid', 30, 18, { s: 3, chip: 50, knock: 'bounce', launch: [1, -8] })],
    { motion: [[2, 7, 8, 8], [8, 13, 8, -8]], cancel: ['super'], anim: 'flipKick', tags: ['overhead', 'bounce'] });
  const st = { L: 16, M: 19, H: 22 }[b], half = Math.floor(2 + (st - 2) / 2);
  return m('22' + b, 'Nitrous', 'special', '22' + b, S, st, 3, 15,
    [h(st + 1, 3, [0, 20, 70, 100], { L: 650, M: 700, H: 750 }[b], 'overhead', 20, 15,
      { s: 3, chip: 60, knock: b === 'H' ? 'bounce' : 'down', launch: b === 'H' ? [1, -7] : [0, 0] })],
    { motion: [[2, half, { L: 5, M: 7, H: 9 }[b], 7], [half + 1, st, { L: 5, M: 7, H: 9 }[b], -7]], invuln: [[2, st - 4, 'throw']], cancel: ['super'], anim: 'flipKick',
      tags: b === 'H' ? ['overhead', 'bounce'] : ['overhead'] });
};
// 41236 Lap: punches lap after lap, too fast to see, then the last one sends them off. A combo ender.
const lap = (b) => {
  const n = { L: 6, M: 7, H: 8, O: 10 }[b], st = { L: 6, M: 7, H: 8, O: 5 }[b];
  const hits = [];
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    hits.push(h(st + 1 + i * 3, 2, [8, 50, 74, 90], last ? { L: 300, M: 330, H: 360, O: 500 }[b] : 90, 'mid', last ? 30 : 15, last ? 14 : 9,
      { s: last ? 3 : 1, chip: last ? 50 : 10, juggle: b === 'O' && !last ? 0 : 1, stop: last ? 10 : 5, push: last ? [5, 30] : [2, 3],
        knock: last ? (b === 'O' ? 'hard' : 'down') : 'none', launch: last ? (b === 'O' ? [6, 8] : [5, 5]) : [0, 0] }));
  }
  const total = st + n * 3 + 1;
  return m(b === 'O' ? '41236LM' : '41236' + b, b === 'O' ? 'Lap, oath' : 'Lap', b === 'O' ? 'oath' : 'special', b === 'O' ? '41236LM' : '41236' + b, S,
    st, total - st, { L: 22, M: 23, H: 24, O: 24 }[b], hits, { cancel: ['super'], anim: 'lapFlurry', tags: b === 'O' ? ['combo', 'knockdown', 'ender'] : ['combo', 'knockdown'] });
};
// 63214 Burnout: she spins her heels on the spot and a streak of burning rubber runs along the floor. Low projectile.
const burnout = (b) => b === 'O'
  ? m('63214LM', 'Hot rubber, oath', 'oath', '63214LM', S, 12, 2, 20, [], {
    projectile: { spawnAt: 13, speed: 12, life: 60, offset: [50, 0], box: [[-40, 0, 80, 30]], hp: 2, hitsMax: 2, hitEvery: 8,
      hit: h(1, 1, [-40, 0, 80, 30], 450, 'low', 24, 16, { s: 3, chip: 50, knock: 'launch', launch: [2, 8], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'burnoutSpin', tags: ['projectile', 'low'] })
  : m('63214' + b, 'Hot rubber', 'special', '63214' + b, S, { L: 14, M: 15, H: 16 }[b], 2, 24, [], {
    projectile: { spawnAt: { L: 15, M: 16, H: 17 }[b], speed: { L: 8, M: 10, H: 12 }[b], life: 55, offset: [50, 0], box: [[-35, 0, 70, 26]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-35, 0, 70, 26], 650, 'low', 26, 16, { s: 3, chip: 70, meter: [80, 40] }) },
    cancel: ['super'], anim: 'burnoutSpin', tags: ['projectile', 'low'] });
for (const [g, f] of [['slip', slip], ['drift', drift], ['apex', apex], ['nitrous', nitrous], ['lap', lap], ['burnout', burnout]]) add(...group(g, f));

// ---------- super ----------
const SUPER = [];
for (let i = 0; i < 9; i++) SUPER.push(h(8 + i * 3, 2, [6, 20, 110, 160], 300, 'mid', 40, 24, { s: 4, chip: 60, juggle: 0, meter: [0, 0] }));
SUPER.push(h(40, 5, [6, 0, 120, 200], 1400, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [6, 9], juggle: 0, meter: [0, 0] }));
add(m('236236H', 'Pit lane', 'super', '236236H', S, 7, 38, 30, SUPER,
  { invuln: [[1, 10, 'all']], motion: [[1, 7, 18, 0]], followOnHit: true, cancel: [], anim: 'superPitLane', tags: ['super', 'reversal'],
    note: 'Time slips: the world stops (everyone but her greys out and freezes), she laps them nine times leaving afterimages, then time restarts on the last hit. Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Rev it', 'trait', 'T', S, 4, 1, 14, [], {
  cancel: ['dash'], anim: 'traitRev', tags: ['trait', 'powerup'],
  note: 'She revs on the spot: heat +300 (trait.params.revHeat). Dash cancels from frame 6.' }));
add(m('2T', 'Pit stop', 'trait', '2T', S, 6, 3, 20, [], {
  requires: { var: 'heat', min: 200 }, cancel: [], anim: 'traitVent', tags: ['trait', 'meter'],
  note: 'Vents all heat in a burst of steam (trait.hits.vent, around her on frame 7): meter + heat × 30%. Needs 200 heat.' }));

add(vow('Grid vow', { startup: 12, box: [12, 80, 60, 60], anim: 'vowGrid' }));
add(...throws(['Burnout', 'Hairpin'], ['throwForward', 'throwBack'], { damage: 1150, forward: [10, 5], back: [-10, 5], framesF: 40, framesB: 44 }));

export const FX = {
  dH: { fx: { name: 'lightningDash', color: '#ff2a3a' } }, '6H': { fx: { name: 'lightningDash', color: '#ff2a3a' } },
  '236': { fx: [{ name: 'lightningDash', color: '#ff2a3a' }, 'afterimage'] },
  '214': { fx: 'afterimage' },
  '623': { fx: 'afterimage' },
  '22': { fx: { name: 'fireBreath', from: 'feet', color: '#ff2a3a', len: 6 } },
  '41236': { fx: 'afterimage' },
  '63214': { pfx: 'fire' },
  T: { fx: { name: 'smoke', from: 'feet', color: '#d0d4d8' } },
  '2T': { fx: { name: 'smoke', from: 'chest', color: '#f2f2f0' } },
  '236236H': { fx: ['afterimage', { name: 'lightningDash', color: '#ff2a3a' }] },
};
export const FIGHTER_FX = { dash: { name: 'lightningDash', color: '#ff2a3a' }, run: 'afterimage' };

export const animNotes = {
  quickTap: 'tiny fast jab from a low crouch, the other hand on the gauge',
  quickTapTriple: 'third quick jab, a step in with it',
  fullLockKick: 'turning roundhouse kick, the whole body swung round like a full-lock turn',
  spinOutKick: 'spinning back kick off the roundhouse',
  slingshot: 'burst forward out of the dash, shoulder first',
  corkscrew: 'in the air, a corkscrew spin with a kick out',
  speedBump: 'skip forward and a heel comes down overhead',
  driftSlide: 'long low slide on one hip, spinning up into a kick at the end',
  spinOutSweep: 'low spinning sweep from a deep crouch',
  speedRush: 'a red blur forward: two punches on the way through',
  apexKnee: 'rising knee straight up, hands back',
  flipKick: 'burst hop, front flip, heel coming down',
  lapFlurry: 'stands and punches so fast her arms blur (6 to 10 hits), then a last straight that sends them off',
  burnoutSpin: 'spins her heels on the spot; a streak of burning rubber shoots along the floor',
  superPitLane: 'time stops: everyone greys out; she laps them leaving afterimages, nine hits, then a last kick as time restarts',
  traitRev: 'stamps twice on the spot, the forearm gauge needle jumps',
  traitVent: 'slaps the gauge, steam bursts out of her collar and sleeves',
  vowGrid: 'drops into a sprinter\'s start, two fingers touch the floor',
};

const b = body(H, 19, { crouch: 0.5 });
export default {
  id: 'redline', name: 'Redline', realName: 'Bea Castellano', health: 9800,
  body: { height: H, build: 'compact', mass: 0.88, colors: ['#c41a24', '#f2f2f0', '#ff2a3a'] },
  walk: { forward: 4.8, back: 4.0 },
  dash: { forward: [14, 160], back: [18, 115, 6] },
  jump: { prejump: 3, height: 138, frames: 38, forward: 5.8, back: 4.8 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '236M' },
  moves,
  trait: {
    name: 'Redline',
    desc: 'Dashing and specials heat you up. Hot, you are faster and your specials hit harder; at the redline you overheat and slow down. Trait revs you up; Down+Trait is a pit stop that vents the heat into meter.',
    vars: { heat: 0, overheat: 1 }, start: { heat: 0, overheat: 0 }, max: { heat: 1000 },
    params: {
      dashHeatPerFrame: 3, specialHeat: 80, oathHeat: 150, revHeat: 300, coolDelay: 45, coolPerFrame: 4,
      hotAt: 500, overheatAt: 1000, overheatFrames: 120, ventMin: 200, ventAt: 7,
    },
    hits: {
      vent: h(1, 3, [-60, 0, 120, 140], 300, 'mid', 18, 12, { s: 2, push: [40, 40], meter: [0, 0] }),
    },
    rules: {
      hotWalkPercent: 120, hotDashPercent: 125, hotSpecialDamagePercent: 108,
      overheatWalkPercent: 70, overheatNoDash: true, overheatNoTrait: true, ventMeterPercent: 30,
      bound: { damagePercent: 8 },
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/redline.md' },
};
