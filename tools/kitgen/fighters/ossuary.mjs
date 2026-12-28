// Ossuary (Rui Ferreira): clawed berserker who heals. A drowned canal diver with hooked bone blades along his forearms.
// Long arms, claw flurries and a command grab; damage he takes leaves marrow he can heal back, healing builds frenzy,
// and full frenzy sends him under: berserk, armoured, no guard.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C, A_ as A } from '../kit.mjs';

const H = 186;
// Slower to start and to recover than the template, longer and harder: a berserker who trades. Own numbers, so no twins.
const P = { h: H, reach: 1.15, spd: 1, lspd: 4, rec: 1, lrec: 1, hs: 0, bs: 0, dmg: 1.05 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Hook jab', f5L: 'Long hook', '5LL': 'Second hook', '5LLL': 'Drag down',
    c5M: "Diver's elbow", f5M: 'Claw reach', '5MM': 'Rake', '5MMH': 'Surface hook',
    c5H: 'Anchor drop', f5H: 'Wide rake', '5HH': 'Haul over',
    '2L': 'Silt jab', '2LL': 'Silt again', '2M': 'Low rake', '2MM': 'Rising rake', '2MH': 'Up from under', '2H': 'Dredge sweep',
    dL: 'Wade in', dM: 'Wading knee', dH: 'Undertow charge',
    'j.L': 'Drop knee', 'j.LL': 'Drop knee twice', 'j.M': 'Falling elbow', 'j.MM': 'Falling turn', 'j.H': 'Claws down', 'j.HH': 'Claws again',
    'j.2M': 'Sinking knee', 'j.4H': 'Back rake', 'j.6M': 'Spinning claws',
  },
  anims: { f5L: 'clawPoke', f5M: 'clawReach', '5MM': 'clawRake', f5H: 'clawRakeWide', c5H: 'anchorDrop', '5HH': 'clawHaul', '5MMH': 'clawUppercut', '2MH': 'clawUppercut', '2M': 'clawLow', 'j.H': 'airClaws', 'j.6M': 'airClawSpin' },
  over: {
    f5M: { f: [8, 3, 16], b: [20, 0.6, 96, 22] },
    f5H: { f: [12, 4, 21], b: [24, 0.5, 112, 46], push: [24, 30] },
    '2M': { b: [20, 0, 90, 24] },
  },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Bone flick', '6LL': 'Flick and hook', '4L': 'Gaff up', '4LL': 'Gaff and lift', '3L': 'Ankle rake', '3LL': 'Rake and rise',
      '6M': 'Dropping claw', '6MM': 'Pin them', '4M': 'Take it', '3M': 'Silt slide', '6H': 'Shoulder through', '6HH': 'Throw them off',
      '4H': 'Rising claws', '4HH': 'Hoisted', '3H': 'Wake up', '1H': 'Dredge drag', 'j.2H': 'Sinker',
    },
    anims: { '6L': 'boneFlick', '6M': 'clawDrop', '4M': 'takeTheHit', '4H': 'risingClaws', '4HH': 'risingClaws', '1H': 'dredgeDrag', '6MM': 'clawDrop' },
    over: { '4M': { x: { armor: [[3, 12, 1]] } }, '6L': { b: [22, 130, 96, 18], d: [360, 'high', 15, 12] } },
  },
}));
const add = (...a) => moves.push(...a);

// ---------- specials ----------
// 236 Dredge hook: a lunging two-claw rush. H splats on the wall.
const dredge = (b) => {
  if (b === 'O') return m('236LM', 'Dredge hook, oath', 'oath', '236LM', S, 10, 14, 20,
    [h(11, 3, [10, 40, 90, 110], 450, 'mid', 22, 16, { s: 3, chip: 50, push: [8, 10] }),
     h(16, 3, [10, 40, 90, 110], 400, 'mid', 22, 16, { s: 3, chip: 40, push: [8, 10] }),
     h(21, 3, [10, 40, 100, 110], 600, 'mid', 30, 20, { s: 3, chip: 60, knock: 'wallsplat', launch: [8, 4] })],
    { armor: [[1, 12, 1]], motion: [[2, 22, 9, 0]], followOnHit: true, cancel: ['super'], anim: 'clawLunge', tags: ['rush', 'armor', 'wallsplat'] });
  const st = { L: 11, M: 13, H: 15 }[b];
  return m('236' + b, 'Dredge hook', 'special', '236' + b, S, st, 8, 21,
    [h(st + 1, 3, [10, 40, 86, 110], 450, 'mid', 20, 15, { s: 3, chip: 40, push: [6, 8] }),
     h(st + 6, 3, [10, 40, 90, 110], { L: 400, M: 450, H: 500 }[b], 'mid', 24, 16,
       { s: 3, chip: 40, push: [22, 28], knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [8, 3] : [0, 0] })],
    { motion: [[2, st + 6, { L: 7, M: 9, H: 11 }[b], 0]], cancel: ['super'], anim: 'clawLunge', tags: b === 'H' ? ['rush', 'wallsplat'] : ['rush'] });
};
// 214 Silt flurry: claws too fast to count, in place.
const flurry = (b) => {
  const n = { L: 4, M: 5, H: 6, O: 7 }[b], st = { L: 8, M: 10, H: 12, O: 7 }[b];
  const fin = { L: [18, 12, 'none', [0, 0]], M: [19, 12, 'none', [0, 0]], H: [24, 12, 'down', [4, 5]], O: [32, 14, 'launch', [1, 10]] }[b];
  const hits = [];
  for (let i = 0; i < n; i++) {
    const last = i === n - 1;
    hits.push(h(st + 1 + i * 4, 2, [10, 50, 80, 90], last ? { L: 280, M: 300, H: 320, O: 420 }[b] : 130, 'mid', last ? fin[0] : 16, last ? fin[1] : 10,
      { s: last ? 3 : 1, chip: last ? 40 : 15, juggle: b === 'O' && !last ? 0 : 1, knock: last ? fin[2] : 'none', launch: last ? fin[3] : [0, 0], push: last ? [24, 30] : [3, 4], stop: last ? 10 : 6 }));
  }
  const total = st + n * 4 + 1;
  return m(b === 'O' ? '214LM' : '214' + b, b === 'O' ? 'Silt flurry, oath' : 'Silt flurry', b === 'O' ? 'oath' : 'special', b === 'O' ? '214LM' : '214' + b, S,
    st, total - st, { L: 12, M: 13, H: 24, O: 22 }[b], hits,
    { invuln: b === 'O' ? [[1, 8, 'strike']] : [], cancel: ['super'], anim: 'clawFlurry', tags: b === 'H' ? ['combo', 'knockdown'] : b === 'O' ? ['combo', 'launcher'] : ['combo', 'pressure'] });
};
// 623 Surface: rising claws out of the water. Reversal.
const surface = (b) => {
  if (b === 'O') return m('623MH', 'Surface, oath', 'oath', '623MH', S, 5, 14, 34,
    [h(6, 4, [4, 0, 60, 130], 650, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 60 }),
     h(13, 5, [4, 70, 60, 150], 850, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 80 })],
    { invuln: [[1, 12, 'all']], motion: [[5, 18, 1, 6]], landing: 12, followOnHit: true, cancel: ['super'], anim: 'risingClaws', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 5, M: 6, H: 7 }[b];
  return m('623' + b, 'Surface', 'special', '623' + b, S, st, 8, { L: 28, M: 31, H: 34 }[b],
    [h(st + 1, 8, [4, 0, 58, 140], { L: 950, M: 1050, H: 1150 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 5, M: 7, H: 8 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'risingClaws', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
// 22 Undertow drag: a long low claw that hooks the ankles and drags them in.
const undertow = (b) => {
  if (b === 'O') return m('22LM', 'Undertow drag, oath', 'oath', '22LM', C, 10, 4, 22,
    [h(11, 4, [20, 0, 180, 26], 800, 'low', 24, 16, { s: 3, chip: 80, knock: 'launch', launch: [-4, 8], juggle: 1 })],
    { cancel: ['super'], anim: 'undertowDrag', tags: ['low', 'pull', 'launcher'] });
  const st = { L: 12, M: 14, H: 16 }[b];
  return m('22' + b, 'Undertow drag', 'special', '22' + b, C, st, 4, 24,
    [h(st + 1, 4, [20, 0, { L: 130, M: 150, H: 170 }[b], 24], 700, 'low', 22, 15, { s: 3, chip: 60, knock: 'down', launch: [-2, 4] })],
    { cancel: ['super'], anim: 'undertowDrag', tags: ['low', 'pull', 'knockdown'] });
};
// 41236 Haul: hooks them on both claws and hauls them under. Command grab.
const haul = (b) => {
  if (b === 'O') return m('41236LM', 'Haul, oath', 'oath', '41236LM', S, 5, 2, 40,
    [h(6, 2, [16, 0, 100, 170], 2100, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [4, 9], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 6, 'strike']], throw: { frames: 66, release: [4, 9], escape: 0, damageAt: 60 }, cancel: [], anim: 'clawHaul', tags: ['commandGrab'] });
  const st = { L: 6, M: 8, H: 10 }[b], rng = { L: 70, M: 90, H: 110 }[b];
  return m('41236' + b, 'Haul', 'special', '41236' + b, S, st, 2, 42,
    [h(st + 1, 2, [16, 0, rng, 170], { L: 1400, M: 1550, H: 1700 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, 8], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 58, release: [3, 8], escape: 0, damageAt: 52 }, cancel: [], anim: 'clawHaul', tags: ['commandGrab'] });
};
// 63214 Wake: a long leap that comes down claws first. Overhead.
const wake = (b) => {
  if (b === 'O') return m('63214LM', 'Wake, oath', 'oath', '63214LM', S, 16, 6, 18,
    [h(17, 3, [0, 30, 76, 100], 600, 'overhead', 22, 16, { s: 3, chip: 60 }),
     h(21, 2, [0, 0, 84, 60], 650, 'mid', 30, 18, { s: 3, chip: 60, knock: 'bounce', launch: [1, -8] })],
    { motion: [[3, 9, 7, 7], [10, 16, 7, -7]], cancel: ['super'], anim: 'clawDive', tags: ['overhead', 'bounce'] });
  const st = { L: 18, M: 22, H: 26 }[b], half = Math.floor(2 + (st - 2) / 2);
  return m('63214' + b, 'Wake', 'special', '63214' + b, S, st, 3, 16,
    [h(st + 1, 3, [0, 20, 76, 100], { L: 700, M: 750, H: 800 }[b], 'overhead', 20, 15, { s: 3, chip: 60 })],
    { motion: [[3, half, { L: 4, M: 6, H: 8 }[b], 7], [half + 1, st, { L: 4, M: 6, H: 8 }[b], -7]], invuln: [[3, st - 4, 'throw']], cancel: ['super'], anim: 'clawDive', tags: ['overhead'] });
};
for (const [g, f] of [['dredge', dredge], ['flurry', flurry], ['surface', surface], ['undertow', undertow], ['haul', haul], ['wake', wake]]) add(...group(g, f));

// ---------- super ----------
add(m('236236H', 'Requiem', 'super', '236236H', S, 7, 34, 34,
  [h(8, 3, [10, 30, 110, 150], 450, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0] }),
   h(13, 3, [10, 30, 110, 150], 450, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0] }),
   h(18, 3, [10, 30, 110, 150], 450, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0] }),
   h(23, 3, [10, 30, 110, 150], 450, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0] }),
   h(28, 3, [10, 30, 110, 150], 500, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0] }),
   h(35, 6, [10, 0, 130, 200], 1300, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [5, 10], juggle: 0, meter: [0, 0] })],
  { invuln: [[1, 12, 'all']], motion: [[1, 8, 8, 0]], followOnHit: true, cancel: [], anim: 'superRequiem', tags: ['super', 'reversal'],
    note: 'He goes under: the stage floods dark, and he comes through the water in a flurry of hooked bone, each strike lit by a wound closing on him. Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Let it close', 'trait', 'T', S, 4, 90, 12, [], {
  hold: true, cancel: [], anim: 'traitHeal', tags: ['trait', 'heal'],
  note: 'Hold: he stops and lets his wounds close, healing his marrow 12 per frame (frenzy grows with every point). Any hit ends it.' }));
add(m('2T', 'Going under', 'trait', '2T', S, 6, 1, 20, [], {
  requires: { var: 'frenzy', min: 1000, spend: 1000 }, invuln: [[1, 26, 'all']], cancel: [], anim: 'traitBerserk', tags: ['trait', 'powerup'],
  note: 'Needs full frenzy. A long breath out, and he goes under for 300 frames: +15% damage, 1 hit of armour on every normal and special, no guard, no healing.' }));

add(vow('Vigil vow', { startup: 14, box: [14, 90, 66, 60], anim: 'vowClaw' }));
add(...throws(['Into the water', 'Drag under'], ['throwForward', 'throwBack'], { damage: 1250, forward: [9, 6], back: [-9, 6], framesF: 46, framesB: 50 }));

// fx: render's names (src/render/kitfx.js). Keys: a move id, or a special group input (all its versions).
export const FX = {
  f5H: { fx: { name: 'clawSlash', from: 'hand' } }, '5MM': { fx: { name: 'clawSlash', from: 'hand' } }, '5HH': { fx: { name: 'clawSlash', from: 'hand' } },
  '236': { fx: ['afterimage', { name: 'clawSlash', from: 'hand' }] },
  '214': { fx: { name: 'clawSlash', from: 'hand', len: 24 } },
  '623': { fx: { name: 'clawSlash', from: 'floor', to: 'ceiling' } },
  '22': { fx: { name: 'clawSlash', from: 'floor', to: 'forward', color: '#b08a3c' } },
  '63214': { fx: { name: 'clawSlash', from: 'sky', to: 'target' } },
  '41236': { fx: { name: 'clawSlash', from: 'hand', to: 'target' } },
  T: { fx: { name: 'smoke', from: 'chest', color: '#ffc8b0' } },
  '2T': { fx: [{ name: 'smoke', from: 'feet', color: '#2a2826' }, 'afterimage'] },
  '236236H': { fx: [{ name: 'smoke', from: 'floor', color: '#2a2826' }, 'afterimage', { name: 'clawSlash', from: 'hand', len: 40 }] },
};

export const animNotes = {
  clawPoke: 'bone blade flicks out past the fist, quick poke',
  clawReach: 'long-armed straight, the blade extends the reach',
  clawRake: 'downward diagonal rake with the lead claw',
  clawRakeWide: 'big horizontal rake, both claws, body turning',
  anchorDrop: 'both fists locked together and dropped like an anchor',
  clawHaul: 'hooks them on both blades and hauls them over his shoulder',
  clawUppercut: 'low crouch, rising claw uppercut',
  clawLow: 'low crouched rake along the shins',
  airClaws: 'in the air, both claws slash down',
  airClawSpin: 'in the air, spins with blades out',
  boneFlick: 'quick flick of the forearm blade at head height',
  clawDrop: 'hop forward, claw comes down overhead',
  takeTheHit: 'chest out, arms wide: he takes the hit and swipes back',
  risingClaws: 'rises out of a crouch with both claws sweeping upward',
  dredgeDrag: 'low, long claw drag along the floor, knocks them down',
  clawLunge: 'lunges forward, two claw strikes in quick succession',
  clawFlurry: 'a flurry of claw strikes too fast to count, then a bigger one',
  undertowDrag: 'drops low, a claw hooks the ankles and drags them in',
  clawDive: 'long leap, comes down claws first',
  superRequiem: 'stage floods dark; he comes through the water in a blur of hooked bone, five strikes, then a final rake',
  traitHeal: 'stands still, head down, wounds glowing as they close (hold)',
  traitBerserk: 'a long breath out, shoulders drop, every wound lights up: berserk',
  vowClaw: 'taps the brass collar twice, blades click out',
};

const b = body(H, 22);
export default {
  id: 'ossuary', name: 'Ossuary', realName: 'Rui Ferreira', health: 10000,
  body: { height: H, build: 'rangy', mass: 1.05, colors: ['#5e665a', '#e4d8c0', '#ffc8b0'] },
  walk: { forward: 3.8, back: 3.1 },
  dash: { forward: [18, 110], back: [22, 100, 8] },
  jump: { prejump: 4, height: 145, frames: 44, forward: 4.4, back: 3.8 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '236M' },
  moves,
  trait: {
    name: 'Marrow',
    desc: 'Damage you take leaves marrow you can heal back; healing builds frenzy. Hold Trait to let your wounds close. At full frenzy, Down+Trait sends you under: berserk, armoured, no guard.',
    vars: { frenzy: 0, under: 1, marrow: 2 }, start: { frenzy: 0, under: 0, marrow: 0 }, max: { frenzy: 1000, marrow: 10000 },
    params: { healDelay: 90, healPerFrame: 3, holdHealPerFrame: 12, frenzyPerHeal: 1, frenzyPerHitTaken: 40, underFrames: 300 },
    rules: {
      marrowPercent: 50, underDamagePercent: 115, underArmorHits: 1, underNoGuard: true, underNoHeal: true,
      bound: { damagePercent: 15 },
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/ossuary.md' },
};
