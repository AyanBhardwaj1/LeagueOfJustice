// Staccato (Jun Park): stick acrobat, the detective's former partner. Two-stick rushdown, flips, wall jumps;
// he fights to a beat, and on-beat contact builds groove.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 171;
const moves = baseKit({
  h: H, reach: 0.92, spd: -1, lspd: 3, rec: -1, hs: -1, bs: -1, dmg: 0.86,
  names: {
    c5L: 'Stick tap', f5L: 'Stick flick', '5LL': 'Double tap', '5LLL': 'Triple tap',
    c5M: 'Stick elbow', f5M: 'Long stick', '5MM': 'Long stick again', '5MMH': 'Rising stick',
    c5H: 'Two-stick hammer', f5H: 'Stick sweep', '5HH': 'Cross strike',
    '2L': 'Ankle tap', '2LL': 'Ankle tap twice', '2M': 'Low stick', '2MM': 'Coiled knee', '2MH': 'Spring up', '2H': 'Leg sweep',
    dL: 'Running tap', dM: 'Running knee', dH: 'Diving shoulder',
    'j.L': 'Air tap', 'j.LL': 'Air tap twice', 'j.M': 'Tuck elbow', 'j.MM': 'Tuck and turn', 'j.H': 'Overhead sticks', 'j.HH': 'Second overhead',
    'j.2M': 'Dropping heel', 'j.4H': 'Back stick', 'j.6M': 'Stick twirl', '5LLLL': 'Four count', '2LLL': 'Ankle roll',
  },
  anims: { c5L: 'stickTap', f5L: 'stickFlick', '5LL': 'stickTap', c5H: 'stickHammer', f5H: 'stickSweep', 'j.6M': 'stickTwirl' },
  over: {
    '5LLL': { knock: 'none', launch: [0, 0], push: [14, 18], hs: 18, bs: 13, f: [5, 2, 14], cancel: CS, chain: ['5LLLL'], tags: ['combo'], anim: 'stickTap' },
    '2LL': { chain: ['2LLL', '2M'] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '4M'] },
    dL: { motion: [[1, 8, 5, 0]] },
  },
  extra: {
    '5LLLL': { kind: 'normal', input: '5L', from: S, f: [7, 3, 18], b: [14, 0.5, 58, 46], dmg: 420, g: 'mid', hs: 20, bs: 14, s: 1, knock: 'down', launch: [3, 5], push: [20, 22], chainOnly: true, cancel: SP, anim: 'stickCross', tags: ['combo', 'ender'] },
    '2LLL': { kind: 'normal', input: '2L', from: C, f: [4, 4, 10], b: [16, 0, 56, 24], dmg: 220, g: 'low', hs: 14, bs: 9, s: 0, light: true, chainOnly: true, cancel: SP, anim: 'lowJab', tags: ['low', 'combo'] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(m('6L', 'Twin taps', 'command', '6L', S, 6, 6, 10,
  [h(7, 2, [14, 110, 50, 30], 200, 'high', 13, 10, { s: 0 }), h(10, 3, [14, 104, 54, 30], 200, 'mid', 15, 11, { s: 0 })],
  { motion: [[1, 6, 3, 0]], cancel: CS, chain: ['6LL'], anim: 'stickTwin', tags: ['combo'] }));
add(one('6LL', 'Twin taps again', 'command', '6L', S, [6, 3, 13], [330, 'mid', 17, 12], [14, 96, 56, 34], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'stickTwin', tags: ['combo'] }));
add(one('4L', 'Stick check', 'command', '4L', S, [4, 3, 11], [280, 'high', 14, 10], [4, 130, 46, 50], { s: 0 },
  { cancel: CS, chain: ['4LL'], anim: 'stickUp', tags: ['antiair', 'fast'] }));
add(one('4LL', 'Stick check twice', 'command', '4L', S, [5, 3, 13], [280, 'high', 17, 10], [4, 136, 48, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'stickUp', tags: ['combo'] }));
add(one('3L', 'Low hook kick', 'command', '3L', C, [5, 2, 10], [260, 'low', 13, 10], [16, 0, 54, 20], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(one('3LL', 'Low hook twice', 'command', '3L', C, [5, 2, 12], [260, 'low', 14, 11], [16, 0, 56, 20], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'lowKick', tags: ['low', 'combo'] }));
add(one('6M', 'Vault strike', 'command', '6M', S, [18, 3, 13], [600, 'overhead', 17, 13], [12, 96, 56, 70], { s: 1 },
  { motion: [[3, 18, 2.5, 0]], cancel: ['chain', 'super'], chain: ['6MM'], anim: 'vaultStrike', tags: ['overhead'] }));
add(m('6MM', 'Vault and roll', 'command', '6M', S, 8, 8, 16,
  [h(9, 3, [12, 80, 56, 50], 250, 'mid', 18, 12, { s: 1 }), h(14, 3, [12, 70, 60, 60], 300, 'mid', 22, 13, { s: 1, knock: 'down', launch: [4, 5] })],
  { chainOnly: true, cancel: SP, anim: 'stickFlurry', tags: ['combo', 'ender'] }));
add(m('4M', 'Flurry', 'command', '4M', S, 7, 9, 14,
  [h(8, 2, [12, 100, 50, 40], 180, 'mid', 14, 11, { s: 0 }), h(11, 2, [12, 100, 52, 40], 180, 'mid', 15, 12, { s: 0 }), h(14, 2, [12, 96, 54, 40], 200, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['6H'], anim: 'stickFlurry', tags: ['combo', 'pressure'] }));
add(m('3M', 'Cartwheel kick', 'command', '3M', C, 8, 7, 15,
  [h(9, 2, [16, 0, 64, 22], 250, 'low', 15, 11, { s: 0 }), h(13, 3, [18, 0, 70, 22], 300, 'low', 18, 13, { s: 1 })],
  { motion: [[2, 14, 3.5, 0]], cancel: CS, chain: ['2H'], anim: 'cartwheelKick', tags: ['low', 'combo'] }));
add(one('6H', 'Springboard knee', 'command', '6H', S, [14, 3, 20], [900, 'mid', 26, 16], [14, 80, 66, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[5, 14, 4, 0]], cancel: ['special', 'super'], anim: 'springKnee', tags: ['wallsplat'] }));
add(one('4H', 'Rising sticks', 'command', '4H', S, [7, 4, 20], [750, 'high', 22, 16], [2, 130, 60, 80], { s: 2, launch: [1, 6] },
  { cancel: CS, anim: 'stickUp', tags: ['antiair'] }));
add(one('3H', 'Launch kick', 'command', '3H', S, [9, 3, 23], [720, 'mid', 30, 15], [8, 70, 54, 100], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'launchKick', tags: ['launcher'] }));
add(one('1H', 'Low spin sweep', 'command', '1H', C, [13, 4, 25], [820, 'low', 20, 14], [10, 0, 100, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'sweepSpin', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Somersault heel', 'air', 'j.2H', A, [9, 20, 4], [720, 'overhead', 20, 14], [-4, -50, 48, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[5, 28, 1, -11]], until: 'land', landing: 12, anim: 'somersaultHeel', tags: ['overhead', 'bounce'] }));

// ---------- specials ----------
const rimshot = (b) => {
  if (b === 'O') return m('236LM', 'Stick lunge, oath', 'oath', '236LM', S, 9, 10, 16,
    [h(10, 3, [10, 70, 64, 60], 450, 'mid', 20, 16, { s: 3, chip: 50 }), h(16, 3, [10, 70, 70, 60], 550, 'mid', 20, 20, { s: 3, chip: 60, push: [18, 22] })],
    { motion: [[2, 10, 11, 0], [11, 16, 3, 0]], cancel: ['super'], anim: 'stickLunge', tags: ['rush', 'plus'] });
  const st = { L: 10, M: 13, H: 16 }[b];
  return m('236' + b, 'Stick lunge', 'special', '236' + b, S, st, 3, { L: 18, M: 20, H: 22 }[b],
    [h(st + 1, 3, [10, 70, 64, 60], { L: 650, M: 700, H: 750 }[b], 'mid', { L: 21, M: 23, H: 24 }[b], 16, { s: 3, chip: 50, knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [4, 5] : [0, 0] })],
    { motion: [[2, st, { L: 8, M: 10, H: 12 }[b], 0]], cancel: ['super'], anim: 'stickLunge', tags: ['rush'] });
};
const roll = (b) => {
  const n = { L: 4, M: 5, H: 6, O: 8 }[b];
  const hits = [];
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    const fin = { L: [13, 10, 'none', [0, 0]], M: [15, 11, 'none', [0, 0]], H: [18, 12, 'down', [3, 5]], O: [30, 13, 'launch', [1, 10]] }[b];
    hits.push(h(9 + i * 3, 2, [10, 70, 60, 70], last ? (b === 'O' ? 400 : 260) : 120, 'mid', last ? fin[0] : 14, last ? fin[1] : 12,
      { s: last ? 3 : 1, chip: last ? 40 : 15, juggle: b === 'O' && !last ? 0 : 1, knock: last ? fin[2] : 'none', launch: last ? fin[3] : [0, 0], push: last ? [16, 20] : [4, 6], stop: last ? 10 : 7 }));
  }
  const id = b === 'O' ? '214LM' : '214' + b;
  const act = (n - 1) * 3 + 2;
  return m(id, b === 'O' ? 'Stick flurry, oath' : 'Stick flurry', b === 'O' ? 'oath' : 'special', id, S, 8, act, { L: 10, M: 13, H: 16, O: 14 }[b], hits,
    { cancel: ['super'], anim: 'stickFlurry', tags: b === 'L' ? ['pressure', 'plus'] : ['pressure'] });
};
const crash = (b) => {
  if (b === 'O') return m('623MH', 'Backflip kick, oath', 'oath', '623MH', S, 4, 16, 32,
    [h(5, 4, [4, 60, 50, 110], 500, 'mid', 30, 18, { s: 3, launch: [1, 7], juggle: 0, chip: 50 }),
     h(10, 3, [4, 100, 50, 110], 400, 'mid', 30, 18, { s: 3, launch: [1, 8], juggle: 0, chip: 40 }),
     h(15, 4, [4, 130, 50, 110], 600, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 60 })],
    { invuln: [[1, 12, 'all']], motion: [[4, 20, 1.5, 8]], landing: 10, followOnHit: true, cancel: ['super'], anim: 'backflipKick', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Backflip kick', 'special', '623' + b, S, st, 9, { L: 25, M: 28, H: 31 }[b],
    [h(st + 1, 9, [4, 60, 48, 120], { L: 800, M: 900, H: 1000 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1.5, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 3, M: 5, H: 6 }[b], 'strike']], motion: [[st, st + 11, 1.5, { L: 6, M: 7, H: 8 }[b]]], landing: 9, cancel: ['super'], anim: 'backflipKick', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
const click = (b) => {
  if (b === 'O') return m('22LM', 'Spinning guard, oath', 'oath', '22LM', S, 8, 14, 14,
    [h(9, 3, [-80, 0, 200, 160], 400, 'mid', 22, 18, { s: 3, chip: 40, push: [20, 30] }), h(19, 3, [-90, 0, 230, 170], 500, 'mid', 30, 20, { s: 3, chip: 50, knock: 'launch', launch: [2, 9], push: [40, 50] })],
    { invuln: [[1, 8, 'projectile']], cancel: ['super'], anim: 'spinningSticks', tags: ['pressure', 'reset'] });
  const r = { L: 60, M: 80, H: 100 }[b];
  return m('22' + b, 'Spinning guard', 'special', '22' + b, S, { L: 9, M: 11, H: 13 }[b], 4, 16,
    [h({ L: 10, M: 12, H: 14 }[b], 4, [-r, 0, r * 2 + 40, 150], { L: 450, M: 500, H: 550 }[b], 'mid', 22, 18, { s: 3, chip: 50, push: [40, 50] })],
    { cancel: ['super'], anim: 'spinningSticks', tags: ['pressure', 'reset'] });
};
const cymbal = (b) => {
  const ang = { L: [6, -8], M: [8, -6], H: [10, -4], O: [9, -6] }[b];
  if (b === 'O') return m('j.214LM', 'Stick throw, oath', 'oath', 'j.214LM', A, 7, 2, 14, [], {
    projectile: { spawnAt: 8, speed: ang[0], vy: ang[1], life: 50, offset: [30, -20], count: 2, spread: [ang[1] - 2, ang[1] + 2], box: [[-18, -10, 36, 20]], hp: 1,
      hit: h(1, 1, [-18, -10, 36, 20], 400, 'mid', 22, 14, { s: 3, chip: 40, knock: 'down', launch: [2, 4], juggle: 1 }) },
    landing: 8, cancel: ['super'], anim: 'airStickThrow', tags: ['projectile', 'air'] });
  return m('j.214' + b, 'Stick throw', 'special', 'j.214' + b, A, 9, 2, 16, [], {
    projectile: { spawnAt: 10, speed: ang[0], vy: ang[1], life: 50, offset: [30, -20], box: [[-16, -8, 32, 16]], hp: 1,
      hit: h(1, 1, [-16, -8, 32, 16], 500, 'mid', 22, 14, { s: 3, chip: 50 }) },
    landing: 10, cancel: [], anim: 'airStickThrow', tags: ['projectile', 'air'] });
};
const sync = (b) => {
  if (b === 'O') return m('63214LM', 'Handspring, oath', 'oath', '63214LM', S, 12, 14, 16,
    [h(13, 2, [10, 0, 56, 24], 300, 'low', 16, 14, { s: 3, chip: 30 }), h(18, 3, [10, 80, 56, 60], 350, 'overhead', 18, 16, { s: 3, chip: 40 }),
     h(24, 2, [10, 60, 60, 70], 450, 'mid', 26, 18, { s: 3, chip: 50, knock: 'down', launch: [4, 6] })],
    { motion: [[2, 12, 12, 0]], invuln: [[2, 10, 'projectile']], cancel: ['super'], anim: 'handspring', tags: ['rush', 'mixup'] });
  const st = { L: 14, M: 18, H: 22 }[b];
  const hit = { L: [12, 100, 50, 30, 'high', 300, 14, 12], M: [12, 0, 60, 22, 'low', 550, 20, 14], H: [12, 40, 58, 80, 'overhead', 600, 20, 14] }[b];
  return m('63214' + b, 'Handspring', 'special', '63214' + b, S, st, 3, { L: 12, M: 20, H: 20 }[b],
    [h(st + 1, 3, hit.slice(0, 4), hit[5], hit[4], hit[6], hit[7], { s: 3, chip: 40 })],
    { motion: b === 'H' ? [[2, 11, 9, 5], [12, st, 9, -5]] : [[2, st, { L: 12, M: 11, H: 9 }[b], 0]], invuln: [[2, st - 4, 'projectile']], cancel: ['super'], anim: b === 'H' ? 'handspringOverhead' : b === 'M' ? 'handspringSlide' : 'handspringStrike', tags: ['rush', 'mixup'] });
};
for (const [g, f] of [['lunge', rimshot], ['flurry', roll], ['backflip', crash], ['spin', click], ['throw', cymbal], ['handspring', sync]]) add(...group(g, f));

// ---------- super ----------
{
  const hits = [];
  for (let i = 0; i < 8; i++) hits.push(h(8 + i * 4, 2, [10, 0, 80, 170], i === 7 ? 900 : 300, 'mid', i === 7 ? 60 : 40, 24,
    { s: 4, chip: i === 7 ? 150 : 50, juggle: 0, meter: [0, 0], knock: i === 7 ? 'hard' : 'none', launch: i === 7 ? [6, 11] : [0, 0], push: [2, 4] }));
  add(m('236236H', 'Curtain call', 'super', '236236H', S, 7, 30, 32, hits,
    { invuln: [[1, 12, 'all']], motion: [[1, 8, 6, 0]], cancel: [], anim: 'superCurtainCall', tags: ['super', 'reversal'], note: 'Eight strikes from every side, one per beat at double time, bouncing off the walls, then a crash down. Super flash 40 frames before frame 1.' }));
}

// ---------- trait ----------
add(m('T', 'Count in', 'trait', 'T', S, 4, 1, 26, [], {
  cancel: [], anim: 'traitCount', tags: ['trait'],
  note: 'Clicks his sticks four times: the beat restarts so the next beat falls 6 frames after this move ends. If he is not hit during it he gains 1 groove.' }));
add(m('2T', 'Double time', 'trait', '2T', C, 3, 1, 10, [], {
  requires: { var: 'groove', min: 2, spend: 2 }, cancel: [], anim: 'traitDouble', tags: ['trait'],
  note: 'Spends 2 groove: for 180 frames the beat comes every 15 frames instead of 30.' }));

add(vow('Partner\'s vow', { startup: 13, box: [10, 90, 56, 60], anim: 'vowStick' }));
add(...throws(['Flip over', 'Rolling throw'], ['throwForward', 'throwBack'], { damage: 1100, forward: [9, 6], back: [-8, 7] }));

const b = body(H, 19);
export default {
  id: 'staccato', name: 'Staccato', realName: 'Jun Park', health: 9800,
  body: { height: H, build: 'wiry', mass: 0.85, colors: ['#1b1b1e', '#b8663a', '#ff3fb8'] },
  walk: { forward: 4.6, back: 3.8 },
  dash: { forward: [16, 130], back: [20, 90, 8] },
  jump: { prejump: 3, height: 155, frames: 40, forward: 5.2, back: 4.2 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Tempo',
    desc: 'He fights to a beat. Land or get blocked on the beat to build groove: each groove makes you faster and hit harder. Miss two beats and it fades. Jump toward a wall and press up-away to spring off it.',
    vars: { groove: 0, beatT: 1, doubleT: 2 }, start: { groove: 0, beatT: 0, doubleT: 0 }, max: { groove: 4 },
    params: { beatFrames: 30, doubleBeatFrames: 15, doubleFrames: 180, window: 3, decayFrames: 60 },
    rules: {
      damagePercentPerGroove: 3, movePercentPerGroove: 5, pocketGroove: 4, pocketBlockstun: 1, countInLead: 6,
      wallJump: { within: 40, vx: 6, vy: 9, perJump: 1 },
      bound: { damagePercent: 12 },
    },
  },
  lines: {
    intro: ['Count me in.', "Okay. Okay okay okay. Let's go.", 'One, two, one two three four!', "You're off the beat. I can hear it."],
    win: ["And... cut. That's a take.", "Session's over. Tip the drummer."],
    versus: { sable_choir: 'Miss Frost. Big fan. Sorry about this.', mirrorjack: 'Give her voice back.', glasswing: "Drumsticks! They're drumsticks!", the_regent: 'Hope you can keep up.' },
    super: ['Drum solo! Everybody down!'],
    source: 'docs/story/fighters/staccato.md',
  },
};
