// Kiln (Marisol Vega): a golden hero with a dark half. Radiant (stance 0): light, flight, long-reach versions of eight
// normals. Void (stance 1): short versions that hit twice (the dark snaps back), and the trait makes void strikes hit
// harder, chip, pull and slow. (Ids keep the old stance letters: '.q' marks the void version.)
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 165;
const MOLTEN = { var: 'stance', max: 0 }, COOLED = { var: 'stance', min: 1 }; // radiant, void
// stance pairs share an input; the sim picks the one whose requires range holds the current stance
const cooled = [];
const moves = [];
const base = baseKit({
  h: H, reach: 1.0, spd: 1, lspd: 4, rec: 1, hs: 1, bs: 1, dmg: 1.0,
  names: {
    c5L: 'Glint jab', f5L: 'Light thread', '5LL': 'Second glint', '5LLL': 'Halo push',
    c5M: 'Corona elbow', f5M: 'Lance of light', '5MM': 'Dawn hook', '5MMH': 'Sunrise',
    c5H: 'Noon hammer', f5H: 'Long beam', '5HH': 'Sunset',
    '2L': 'Low glint', '2LL': 'Low glint again', '2M': 'Low beam', '2MM': 'Rising glint', '2MH': 'Ascend', '2H': 'Sweeping beam',
    dL: 'Bright step', dM: 'Bright knee', dH: 'Comet shoulder',
    'j.L': 'Air glint', 'j.LL': 'Air glint twice', 'j.M': 'Halo elbow', 'j.MM': 'Halo turn', 'j.H': 'Falling beam', 'j.HH': 'Falling star',
    'j.2M': 'Diving knee', 'j.4H': 'Back flare', 'j.6M': 'Corona spin',
  },
  anims: { f5L: 'lightThread', f5M: 'lightLance', f5H: 'beamLong', '2M': 'beamLow', '2H': 'beamSweep', c5H: 'noonHammer', 'j.H': 'airBeam', 'j.6M': 'airCoronaSpin', '5MMH': 'sunriseUppercut' },
  over: {
    f5L: { b: [18, 0.62, 80, 18], requires: MOLTEN, f: [4, 3, 10] },
    f5M: { b: [20, 0.55, 112, 22], requires: MOLTEN, f: [8, 3, 16] },
    f5H: { b: [24, 0.5, 136, 40], requires: MOLTEN, f: [13, 4, 21], push: [22, 28] },
    '2M': { b: [20, 0, 104, 24], requires: MOLTEN, f: [7, 3, 16] },
    '2H': { b: [20, 0, 128, 22], requires: MOLTEN, f: [11, 3, 25] },
    'j.H': { b: [-6, -40, 84, 60], requires: MOLTEN, f: [9, 6, 14] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', 'f5H.q', '2H', '2H.q', '3H'] },
    '5LL': { chain: ['5LLL'] },
  },
});
// fix chains that name far versions so cooled versions are reachable too
for (const mv of base) mv.chain = [...new Set(mv.chain.flatMap((c) => ['f5L', 'f5M', 'f5H', '2M', '2H'].includes(c) ? [c, c + '.q'] : [c]))];
for (const mv of base) if (mv.id === 'j.L' || mv.id === 'j.LL' || mv.id === 'j.M') mv.chain = [...new Set(mv.chain.flatMap((c) => c === 'j.H' ? [c, 'j.H.q'] : [c]))];

// ---------- cooled versions (shatter: a second, smaller hit) ----------
const shard = (at, box, dmg, g, hs, bs, o = {}) => h(at, 2, box, dmg, g, hs, bs, { s: 0, push: [6, 8], stop: 4, juggle: 0, ...o });
cooled.push(m('f5L.q', 'Hollow flick', 'normal', '5L', S, 5, 4, 8,
  [h(6, 2, [16, 104, 54, 18], 260, 'high', 13, 10, { s: 0 }), shard(8, [16, 98, 60, 30], 80, 'high', 13, 10)],
  { requires: COOLED, cancel: CS, chain: ['5LL', 'f5M', 'f5M.q', '2M', '2M.q'], anim: 'voidFlick', tags: ['poke', 'void'] }));
cooled.push(m('f5M.q', 'Umbra strike', 'normal', '5M', S, 7, 4, 15,
  [h(8, 2, [18, 90, 70, 26], 480, 'mid', 17, 13, { s: 1 }), shard(10, [18, 84, 78, 40], 140, 'mid', 18, 14)],
  { requires: COOLED, cancel: CS, chain: ['5MM', 'f5H', 'f5H.q', '2H', '2H.q'], anim: 'voidStrike', tags: ['poke', 'void'] }));
cooled.push(m('f5H.q', 'Eclipse swing', 'normal', '5H', S, 11, 4, 21,
  [h(12, 2, [22, 80, 90, 40], 780, 'mid', 22, 16, { s: 2 }), shard(14, [22, 70, 100, 60], 220, 'mid', 24, 17, { push: [22, 28] })],
  { requires: COOLED, cancel: SP, anim: 'voidSwing', tags: ['poke', 'void'] }));
cooled.push(m('2M.q', 'Low hollow', 'normal', '2M', C, 6, 4, 15,
  [h(7, 2, [18, 0, 70, 24], 420, 'low', 16, 12, { s: 1 }), shard(9, [18, 0, 78, 34], 120, 'low', 17, 13)],
  { requires: COOLED, cancel: CS, chain: ['2MM', '2H', '2H.q'], anim: 'voidLow', tags: ['low', 'poke', 'void'] }));
cooled.push(m('2H.q', 'Dread sweep', 'normal', '2H', C, 9, 4, 24,
  [h(10, 2, [18, 0, 92, 22], 700, 'low', 18, 14, { s: 2 }), shard(12, [18, 0, 100, 40], 220, 'low', 20, 14, { knock: 'down', launch: [0, 3], s: 1 })],
  { requires: COOLED, cancel: SP, anim: 'voidSweep', tags: ['low', 'knockdown', 'void'] }));
cooled.push(m('j.H.q', 'Falling dark', 'air', 'j.H', A, 8, 6, 14,
  [h(9, 3, [-6, -40, 60, 60], 700, 'overhead', 20, 15, { s: 2 }), shard(12, [-10, -50, 70, 70], 220, 'overhead', 20, 15, { s: 1 })],
  { requires: COOLED, cancel: ['chain', 'special'], chain: ['j.HH'], landing: 4, anim: 'airVoid', tags: ['jumpin', 'void'] }));
cooled.push(m('6H.q', 'Null ram', 'command', '6H', S, 15, 4, 20,
  [h(16, 2, [14, 70, 64, 70], 800, 'mid', 26, 16, { s: 2 }), shard(18, [14, 60, 74, 90], 250, 'mid', 26, 16, { s: 2, knock: 'wallsplat', launch: [8, 3] })],
  { requires: COOLED, motion: [[5, 15, 3.5, 0]], cancel: ['special', 'super'], anim: 'shoulderCharge', tags: ['wallsplat', 'void'] }));
cooled.push(m('4H.q', 'Dark lift', 'command', '4H', S, 8, 4, 21,
  [h(9, 2, [2, 120, 56, 80], 700, 'high', 22, 16, { s: 2, launch: [1, 6] }), shard(11, [2, 130, 64, 90], 200, 'high', 22, 16, { s: 1, launch: [1, 6] })],
  { requires: COOLED, cancel: CS, anim: 'voidLift', tags: ['antiair', 'void'] }));
moves.push(...base, ...cooled);
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Pinpoint', 'command', '6L', S, [7, 2, 12], [340, 'high', 15, 12], [16, 110, 56, 24], { s: 0 },
  { cancel: ['chain', 'special', 'super'], chain: ['c5M'], anim: 'pinpointJab', tags: ['poke'] }));
add(one('3L', 'Ankle glint', 'command', '3L', C, [6, 2, 11], [280, 'low', 13, 10], [16, 0, 58, 20], { s: 0 },
  { cancel: CS, chain: ['2M', '2M.q'], anim: 'lowKick', tags: ['low'] }));
add(one('6M', 'Noon drop', 'command', '6M', S, [20, 3, 15], [700, 'overhead', 18, 14], [12, 80, 64, 80], { s: 1 },
  { motion: [[4, 20, 1.5, 0]], cancel: ['special', 'super'], anim: 'noonDrop', tags: ['overhead'] }));
add(m('4M', 'Twin halos', 'command', '4M', S, 7, 9, 15,
  [h(8, 3, [-40, 60, 120, 60], 300, 'mid', 15, 12, { s: 0 }), h(13, 3, [-40, 60, 124, 60], 380, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['6H', '6H.q'], anim: 'twinHalos', tags: ['combo', 'crossup'] }));
add(one('6H', 'Sunbreak', 'command', '6H', S, [17, 3, 21], [1050, 'mid', 26, 16], [16, 70, 96, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { requires: MOLTEN, motion: [[6, 17, 2.5, 0]], cancel: ['special', 'super'], anim: 'sunbreakRam', tags: ['wallsplat'] }));
add(one('4H', 'Rising halo', 'command', '4H', S, [9, 5, 21], [850, 'high', 22, 16], [0, 120, 70, 120], { s: 2, launch: [1, 6] },
  { requires: MOLTEN, cancel: CS, anim: 'risingHalo', tags: ['antiair'] }));
add(one('3H', 'Daybreak', 'command', '3H', S, [10, 3, 25], [820, 'mid', 30, 15], [8, 60, 64, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'sunriseUppercut', tags: ['launcher'] }));
add(one('1H', 'Shadow drag', 'command', '1H', C, [15, 4, 27], [950, 'low', 20, 14], [10, 0, 120, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'shadowDrag', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Meteor drop', 'air', 'j.2H', A, [11, 20, 4], [850, 'overhead', 20, 14], [-4, -50, 56, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 14, anim: 'stomp', tags: ['overhead', 'bounce'] }));

// ---------- specials ----------
const lob = (b) => b === 'O'
  ? m('236LM', 'Sun orb, oath', 'oath', '236LM', S, 13, 2, 22, [], {
    projectile: { spawnAt: 14, speed: 4, vy: 8, gravity: 0.5, life: 90, offset: [60, 140], count: 3, spread: [6, 8, 10], box: [[-24, -24, 48, 48]], hp: 1,
      hit: h(1, 1, [-24, -24, 48, 48], 450, 'mid', 26, 18, { s: 3, chip: 50, knock: 'launch', launch: [0, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'castOrb', tags: ['projectile', 'arc'] })
  : m('236' + b, 'Sun orb', 'special', '236' + b, S, 15, 2, 24, [], {
    projectile: { spawnAt: 16, speed: { L: 3, M: 4.5, H: 6 }[b], vy: 8, gravity: 0.5, life: 90, offset: [60, 140], box: [[-26, -26, 52, 52]], hp: 1,
      hit: h(1, 1, [-26, -26, 52, 52], 650, 'mid', 26, 18, { s: 3, chip: 70 }) },
    cancel: ['super'], anim: 'castOrb', tags: ['projectile', 'arc'] });
const spray = (b) => b === 'O'
  ? m('214LM', 'Prism burst, oath', 'oath', '214LM', S, 9, 2, 22, [], {
    projectile: { spawnAt: 10, speed: 12, life: 12, offset: [50, 90], count: 5, spread: [-4, -2, 0, 2, 4], box: [[-14, -10, 28, 20]], hp: 1,
      hit: h(1, 1, [-14, -10, 28, 20], 220, 'mid', 26, 16, { s: 3, chip: 30, knock: 'down', launch: [3, 5], juggle: 1 }) },
    cancel: ['super'], anim: 'prismBurst', tags: ['projectile', 'short'] })
  : m('214' + b, 'Prism burst', 'special', '214' + b, S, { L: 10, M: 12, H: 14 }[b], 2, 22, [], {
    projectile: { spawnAt: { L: 11, M: 13, H: 15 }[b], speed: 10, life: { L: 8, M: 11, H: 14 }[b], offset: [50, 90], count: 3, spread: [-3, 0, 3], box: [[-14, -10, 28, 20]], hp: 1,
      hit: h(1, 1, [-14, -10, 28, 20], 280, 'mid', 17, 14, { s: 3, chip: 30 }) }, // 17: short-range shards stay below a c5H link even after travel
    cancel: ['super'], anim: 'prismBurst', tags: ['projectile', 'short'] });
const door = (b) => {
  if (b === 'O') return m('623MH', 'Corona flare, oath', 'oath', '623MH', S, 5, 12, 34,
    [h(6, 4, [0, 0, 96, 120], 650, 'mid', 30, 18, { s: 3, launch: [2, 6], juggle: 0, chip: 60 }),
     h(13, 5, [0, 0, 110, 150], 800, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [4, 11], juggle: 0, chip: 80 })],
    { invuln: [[1, 12, 'all']], cancel: ['super'], anim: 'coronaFlare', tags: ['reversal', 'launcher'] });
  const st = { L: 4, M: 5, H: 6 }[b];
  return m('623' + b, 'Corona flare', 'special', '623' + b, S, st, 6, { L: 28, M: 31, H: 34 }[b],
    [h(st + 1, 6, [0, 0, 90, 110], { L: 950, M: 1050, H: 1150 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [3, { L: 8, M: 9, H: 10 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 4, M: 6, H: 6 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'coronaFlare', tags: b === 'L' ? ['antiair'] : ['reversal'] });
};
const cane = (b) => {
  if (b === 'O') return m('41236LM', 'Void tether, oath', 'oath', '41236LM', S, 14, 8, 22,
    [h(15, 4, [90, 30, 190, 50], 600, 'mid', 26, 16, { s: 3, chip: 60 }), h(20, 3, [40, 30, 200, 50], 500, 'mid', 30, 18, { s: 3, chip: 50, knock: 'launch', launch: [-6, 6] })],
    { cancel: ['super'], anim: 'voidTether', tags: ['long', 'pull'] });
  const st = { L: 16, M: 18, H: 20 }[b];
  return m('41236' + b, 'Void tether', 'special', '41236' + b, S, st, 4, 24,
    [h(st + 1, 4, [100, 30, { L: 120, M: 150, H: 180 }[b], 44], 700, 'mid', 24, 14,
      { s: 3, chip: 60, knock: b === 'H' ? 'launch' : 'none', launch: b === 'H' ? [-5, 4] : [0, 0] })],
    { cancel: ['super'], anim: 'voidTether', tags: ['long'] });
};
const anneal = (b) => {
  if (b === 'O') return m('22LM', 'Dread guard, oath', 'oath', '22LM', S, 14, 4, 20,
    [h(15, 4, [10, 20, 86, 120], 1100, 'mid', 30, 20, { s: 3, chip: 110, knock: 'wallsplat', launch: [8, 4] })],
    { armor: [[1, 15, 3]], cancel: ['super'], anim: 'dreadGuard', tags: ['armor', 'wallsplat'] });
  const st = { L: 12, M: 15, H: 18 }[b];
  return m('22' + b, 'Dread guard', 'special', '22' + b, S, st, 4, { L: 20, M: 22, H: 24 }[b],
    [h(st + 1, 4, [10, 20, 80, 110], { L: 850, M: 950, H: 1050 }[b], 'mid', 22, 18,
      { s: 3, chip: 80, knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [7, 3] : [0, 0], push: [26, 30] })],
    { armor: [[1, st, b === 'L' ? 1 : 2]], cancel: ['super'], anim: 'dreadGuard', tags: ['armor'] });
};
const pour = (b) => b === 'O'
  ? m('63214LM', 'Void pool, oath', 'oath', '63214LM', S, 14, 2, 20, [], {
    projectile: { spawnAt: 15, speed: 0, life: 180, offset: [150, 0], ground: true, box: [[-70, 0, 140, 20]], hp: 9, hitsMax: 3, hitEvery: 30,
      hit: h(1, 1, [-70, 0, 140, 20], 350, 'low', 20, 14, { s: 3, chip: 40, knock: 'down', launch: [0, 3], juggle: 1 }) },
    cancel: ['super'], anim: 'voidPool', tags: ['projectile', 'trap', 'low'] })
  : m('63214' + b, 'Void pool', 'special', '63214' + b, S, 18, 2, 22, [], {
    projectile: { spawnAt: 19, speed: 0, life: 120, offset: [{ L: 80, M: 150, H: 220 }[b], 0], ground: true, box: [[-45, 0, 90, 20]], hp: 9, hitsMax: 2, hitEvery: 30,
      hit: h(1, 1, [-45, 0, 90, 20], 350, 'low', 18, 14, { s: 3, chip: 40 }) },
    cancel: ['super'], anim: 'voidPool', tags: ['projectile', 'trap', 'low'] });
for (const [g, f] of [['orb', lob], ['prism', spray], ['corona', door], ['tether', cane], ['dread', anneal], ['pool', pour]]) add(...group(g, f));

// ---------- super ----------
add(m('236236H', 'Total eclipse', 'super', '236236H', S, 10, 30, 34,
  [h(11, 6, [10, 0, 100, 160], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0], launch: [1, 3] }),
   h(19, 6, [10, 0, 120, 180], 600, 'mid', 40, 24, { s: 4, chip: 100, juggle: 0, meter: [0, 0], launch: [1, 3] }),
   h(27, 6, [0, 0, 150, 200], 700, 'mid', 40, 24, { s: 4, chip: 120, juggle: 0, meter: [0, 0] }),
   h(36, 4, [-20, 0, 200, 220], 1300, 'mid', 60, 24, { s: 4, chip: 180, knock: 'hard', launch: [6, 12], juggle: 0, meter: [0, 0] })],
  { invuln: [[1, 14, 'all']], cancel: [], anim: 'superEclipse', tags: ['super', 'reversal'], note: 'Light and dark close around the opponent like an eclipse, then burst. Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Fall to void', 'trait', 'T', S, 3, 1, 16, [], {
  requires: MOLTEN, cancel: [], anim: 'traitToVoid', tags: ['trait', 'stance'],
  note: 'Radiant to void: her light goes out and the dark rises. Sets stance 1 on its last frame.' }));
add(m('T.r', 'Rise to light', 'trait', 'T', S, 3, 1, 22, [], {
  requires: { var: 'stance', min: 1 }, cancel: [], anim: 'traitToRadiant', tags: ['trait', 'stance'],
  note: 'Void to radiant: needs light 300 or more (checked by the trait code). Sets stance 0 on its last frame.' }));
add(m('2T', 'Gather light', 'trait', '2T', C, 6, 60, 10, [], {
  hold: true, cancel: [], anim: 'traitGather', tags: ['trait'],
  note: 'Hold: light rises 6 per frame while held (either stance).' }));

add(vow('Dawn vow', { startup: 15, box: [12, 80, 62, 70], anim: 'vowHalo' }));
add(...throws(['Sun toss', 'Into the dark'], ['throwForward', 'throwBack'], { damage: 1300, forward: [8, 6], back: [-9, 6], framesF: 46, framesB: 50 }));

const b = body(H, 23, { crouch: 0.56 });
export default {
  id: 'kiln', name: 'Kiln', realName: 'Marisol Vega', health: 10500,
  body: { height: H, build: 'heavy', mass: 1.25, colors: ['#8a5a32', '#c0392b', '#ffd21a'] },
  walk: { forward: 3.4, back: 2.9 },
  dash: { forward: [20, 95], back: [24, 85, 9] },
  jump: { prejump: 5, height: 130, frames: 44, forward: 4.0, back: 3.4 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Eclipse',
    desc: 'Radiant: long reach, an air dash and a floating jump, but your light burns down as you fight. Void: shorter, double strikes that hit harder, chip through guard, pull them in and slow them, but you take more damage. Trait swaps.',
    vars: { stance: 0, light: 1 }, start: { stance: 0, light: 1000 }, max: { stance: 1, light: 1000 },
    params: { radiantDrain: 2, voidRegen: 4, gatherGain: 6, riseMin: 300 },
    rules: {
      radiantAirDash: { frames: 10, speed: 12, perJump: 1 }, radiantJumpGravityPercent: 80,
      voidDamagePercent: 110, voidTakenPercent: 110, voidChipPercent: 10, voidPullOnHit: 20, dreadRange: 150, dreadWalkPercent: 85,
      forcedFallAtZero: true,
      bound: { stance: { var: 'stance', values: [0, 1], damagePercent: [0, 10] } },
    },
  },
  lines: {
    intro: ["Careful. I'm running hot.", 'Ay, you look breakable.', "Let's see what you're made of. Sand, probably.", "I'm in a mood. A molten mood."],
    win: ["Look at that! Ay, I'm good.", "Cool down. Then we'll talk."],
    versus: { understory: "It's glass, Ngaire!", svalla: 'Snow queen! Round two!', the_curfew: 'I make walls out of sand for a living.', tin_prophet: 'Who did your windows? Terrible leading.' },
    super: ['Open the furnace!'],
    source: 'docs/story/fighters/kiln.md',
  },
};
