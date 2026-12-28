// Caber (Fergus Muir): the storyteller with the Muir temper. A slow giant grappler: long heavy normals, a tossed caber,
// a shoved stone, an armoured charge and a big command grab. Every hit he takes lets the temper out: three steps of
// rage, each one bigger (he grows to nearly three metres), harder hitting, and from the second step, armoured.
import { h, m, one, group, applyFx } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 215;
const moves = baseKit({
  h: H, reach: 1.22, spd: 3, lspd: 4, rec: 2, hs: 2, bs: 2, dmg: 0.98,
  names: {
    c5L: 'Barn jab', f5L: 'Barn door jab', '5LL': 'Knuckle rap', '5LLL': 'Big swing',
    c5M: 'Knee to the belly', f5M: 'Long arm', '5MM': 'Brace hook', '5MMH': 'Up the glen',
    c5H: 'Hammer fist down', f5H: 'Timber', '5HH': 'Second timber',
    '2L': 'Shin tap', '2LL': 'Shin tap again', '2M': 'Low boot', '2MM': 'Rising boot', '2MH': 'Off the floor', '2H': 'Kilt sweep',
    dL: 'Lumbering jab', dM: 'Lumbering knee', dH: 'Barn door shoulder',
    'j.L': 'Big air knee', 'j.LL': 'Big air knee twice', 'j.M': 'Falling elbow', 'j.MM': 'Falling forearm', 'j.H': 'Cairn drop', 'j.HH': 'Cairn drop twice',
    'j.2M': 'Knee like a boulder', 'j.4H': 'Back of the hand', 'j.6M': 'Turning clout',
  },
  anims: { '5LLL': 'giantSwing', '5MM': 'braceHook', '5MMH': 'giantUppercut', c5H: 'giantHammerFist', f5H: 'timberChop', '5HH': 'timberChop', '2MH': 'giantUppercut', '2H': 'giantSweep', dH: 'giantShoulder', 'j.H': 'airCairnDrop', 'j.HH': 'airCairnDrop', 'j.4H': 'airBackhandGiant' },
  over: {
    f5M: { b: [24, 0.6, 98, 26] },
    f5H: { f: [13, 4, 22], b: [24, 0.6, 106, 70], push: [24, 30] },
    c5H: { b: [12, 0.4, 60, 80] },
    dH: { armor: [[3, 11, 1]], tags: ['wallsplat', 'armor'] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Brace knock', 'command', '6L', S, [7, 3, 13], [360, 'high', 16, 12], [20, 150, 70, 30], { s: 0 },
  { cancel: CS, chain: ['6LL'], anim: 'braceKnock', tags: ['poke'] }));
add(one('6LL', 'Brace knock twice', 'command', '6L', S, [10, 3, 15], [400, 'mid', 19, 13], [16, 110, 74, 60], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'braceKnock', tags: ['combo'] }));
add(one('4L', 'Hand up', 'command', '4L', S, [5, 5, 14], [340, 'high', 15, 12], [-10, 170, 80, 70], { s: 0 },
  { cancel: CS, anim: 'giantHandUp', tags: ['antiair'] }));
add(one('3L', 'Toe poke', 'command', '3L', C, [6, 3, 13], [300, 'low', 13, 10], [20, 0, 70, 22], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'toePoke', tags: ['low'] }));
add(one('3LL', 'Toe poke and lift', 'command', '3L', C, [10, 3, 15], [360, 'mid', 16, 12], [16, 70, 66, 60], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'giantUppercut', tags: ['combo'] }));
add(one('6M', 'Overhand clout', 'command', '6M', S, [21, 4, 16], [780, 'overhead', 19, 15], [10, 120, 86, 110], { s: 1 },
  { cancel: SP, anim: 'overhandClout', tags: ['overhead'], note: 'No hop: he simply brings his whole arm down from above his head.' }));
add(m('4M', 'Left and right', 'command', '4M', S, 8, 10, 16,
  [h(9, 3, [14, 110, 70, 60], 360, 'mid', 15, 12, { s: 0 }), h(15, 3, [14, 104, 76, 60], 420, 'mid', 19, 15, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'giantLeftRight', tags: ['combo'] }));
add(one('4MM', 'And the other one', 'command', '4M', S, [11, 3, 20], [540, 'mid', 22, 13], [14, 100, 80, 60], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'giantSwing', tags: ['combo', 'ender'] }));
add(one('3M', 'Sliding boot', 'command', '3M', C, [11, 3, 19], [600, 'low', 19, 15], [24, 0, 120, 26], { s: 1, knock: 'down', launch: [1, 4] },
  { motion: [[1, 13, 5, 0]], cancel: SP, anim: 'slidingBoot', tags: ['low', 'knockdown'] }));
add(one('6H', 'Tug', 'command', '6H', S, [14, 4, 22], [820, 'mid', 26, 16], [20, 60, 110, 110], { s: 2, push: [-60, 10] },
  { cancel: SP, anim: 'tugPull', tags: ['pull'], note: 'Grabs a fistful and tugs: on hit they are pulled 60 cm in, right where he wants them.' }));
add(one('4H', 'Sheaf toss', 'command', '4H', S, [10, 5, 23], [900, 'high', 22, 17], [-20, 170, 110, 80], { s: 2, launch: [1, 6] },
  { cancel: CS, chain: ['4HH'], anim: 'giantHandUp', tags: ['antiair'] }));
add(one('4HH', 'Sheaf over the bar', 'command', '4H', S, [12, 3, 25], [680, 'high', 26, 15], [-20, 190, 110, 80], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'giantUppercut', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Toss up', 'command', '3H', S, [13, 3, 26], [880, 'mid', 30, 16], [10, 70, 70, 130], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'giantUppercut', tags: ['launcher'] }));
add(one('1H', 'Timber sweep', 'command', '1H', C, [16, 4, 28], [960, 'low', 20, 15], [16, 0, 140, 26], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'giantSweep', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Rockfall', 'air', 'j.2H', A, [12, 20, 4], [900, 'overhead', 20, 15], [-20, -50, 100, 60], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -12]], until: 'land', landing: 16, anim: 'airRockfall', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Overhead clout in the air', 'air', 'j.8H', A, [10, 5, 16], [780, 'mid', 19, 15], [-24, 80, 110, 60], { s: 2 },
  { landing: 8, anim: 'airOverhandClout', tags: ['airtoair'] }));

// ---------- specials ----------
// 236: Caber toss: the log goes up end over end and comes down on them.
const caber = (b) => {
  if (b === 'O') return m('236LM', 'Caber toss, oath', 'oath', '236LM', S, 15, 2, 26, [], {
    armor: [[3, 15, 1]],
    projectile: { spawnAt: 16, speed: 7, vy: 12, gravity: 0.6, life: 60, offset: [40, 200], box: [[-50, -50, 100, 100]], hp: 4, hitsMax: 2, hitEvery: 10,
      hit: h(1, 1, [-50, -50, 100, 100], 600, 'mid', 26, 18, { s: 3, chip: 60, knock: 'bounce', launch: [0, -6], juggle: 1 }) },
    cancel: ['super'], anim: 'caberToss', tags: ['projectile', 'armor', 'bounce'], note: 'Lands upright on them, then topples onto them: two hits, the second bounces them.' });
  return m('236' + b, 'Caber toss', 'special', '236' + b, S, 17, 2, 26, [], {
    projectile: { spawnAt: 18, speed: { L: 4, M: 6, H: 8 }[b], vy: 13, gravity: 0.65, life: 60, offset: [40, 200], box: [[-40, -50, 80, 100]], hp: 3,
      hit: h(1, 1, [-40, -50, 80, 100], 800, 'mid', 24, 18, { s: 3, chip: 80, knock: 'down', launch: [2, 5], juggle: 1 }) },
    cancel: ['super'], anim: 'caberToss', tags: ['projectile', 'antizone'],
    note: `Tossed high, end over end: comes down about ${{ L: 160, M: 240, H: 320 }[b]} cm away and knocks down.` });
};
// 623: Up she goes: an armoured uppercut from the floor.
const up = (b) => {
  if (b === 'O') return m('623MH', 'Up she goes, oath', 'oath', '623MH', S, 5, 12, 34,
    [h(6, 4, [0, 80, 90, 140], 600, 'mid', 30, 18, { s: 3, chip: 60, launch: [1, 6], juggle: 0 }),
     h(12, 5, [0, 140, 100, 150], 900, 'mid', 40, 18, { s: 3, chip: 90, knock: 'launch', launch: [1, 12], juggle: 0 })],
    { invuln: [[1, 10, 'all']], motion: [[6, 14, 1, 5], [15, 22, 0, -5]], followOnHit: true, cancel: ['super'], anim: 'upSheGoes', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 6, M: 7, H: 8 }[b];
  return m('623' + b, 'Up she goes', 'special', '623' + b, S, st, 6, { L: 30, M: 34, H: 38 }[b],
    [h(st + 1, 6, [0, 90, 90, 170], { L: 850, M: 950, H: 1050 }[b], 'mid', 34, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { armor: [[1, st + 6, b === 'H' ? 2 : 1]], invuln: b === 'L' ? [[1, 4, 'strike']] : [], cancel: ['super'], anim: 'upSheGoes', tags: ['reversal', 'antiair', 'armor'],
      note: b === 'L' ? 'Invulnerable to strikes for 4 frames, then armour.' : `Armour from frame 1 (${b === 'H' ? 'two hits' : 'one hit'}): he takes it and swings anyway.` });
};
// 63214: Heave: the command grab. He lifts them like a caber and throws them.
const heave = (b) => {
  if (b === 'O') return m('63214LM', 'Heave, oath', 'oath', '63214LM', S, 5, 3, 38,
    [h(6, 3, [16, 0, 120, 200], 2300, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [6, 10], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 5, 'strike']], throw: { frames: 76, release: [6, 10], escape: 0, damageAt: 70 }, cancel: [], anim: 'heaveGrab', tags: ['commandGrab'] });
  const st = { L: 5, M: 7, H: 9 }[b], rng = { L: 80, M: 100, H: 120 }[b];
  return m('63214' + b, 'Heave', 'special', '63214' + b, S, st, 3, { L: 36, M: 38, H: 40 }[b],
    [h(st + 1, 3, [16, 0, rng, 200], { L: 1800, M: 1950, H: 2100 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [5, 9], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 64, release: [5, 9], escape: 0, damageAt: 58 }, cancel: [], anim: 'heaveGrab', tags: ['commandGrab'],
      note: `Grabs up to ${rng + 16} cm away, hoists them overhead and heaves them across the screen (hard knockdown).` });
};
// 214: Stone put: a field stone shoved off the shoulder.
const stone = (b) => {
  if (b === 'O') return m('214LM', 'Stone put, oath', 'oath', '214LM', S, 12, 2, 24, [], {
    projectile: { spawnAt: 13, speed: 12, life: 18, offset: [60, 150], box: [[-30, -30, 60, 60]], hp: 3,
      hit: h(1, 1, [-30, -30, 60, 60], 800, 'mid', 30, 18, { s: 3, chip: 80, knock: 'wallsplat', launch: [9, 4], juggle: 1 }) },
    cancel: ['super'], anim: 'stonePut', tags: ['projectile', 'wallsplat'] });
  return m('214' + b, 'Stone put', 'special', '214' + b, S, { L: 13, M: 14, H: 16 }[b], 2, { L: 22, M: 24, H: 26 }[b], [], {
    projectile: { spawnAt: { L: 14, M: 15, H: 17 }[b], speed: { L: 10, M: 11, H: 12 }[b], life: { L: 12, M: 16, H: 20 }[b], offset: [60, 150], box: [[-28, -28, 56, 56]], hp: 2,
      hit: h(1, 1, [-28, -28, 56, 56], { L: 650, M: 700, H: 800 }[b], 'mid', 22, 18, { s: 3, chip: 70, push: [30, 26], knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [6, 4] : [0, 0], juggle: 1 }) },
    cancel: ['super'], anim: 'stonePut', tags: b === 'H' ? ['projectile', 'knockdown'] : ['projectile'],
    note: `A heavy stone that only flies about ${{ L: 120, M: 180, H: 240 }[b]} cm; it beats lighter projectiles (2 hp).` });
};
// 22: Cairn stomp: one bare foot into the floor; the ground jumps on both sides of him.
const stomp = (b) => {
  if (b === 'O') return m('22LM', 'Cairn stomp, oath', 'oath', '22LM', S, 14, 8, 22,
    [h(15, 3, [-110, 0, 220, 30], 450, 'low', 24, 16, { s: 3, chip: 50, push: [0, 0], juggle: 1 }),
     h(20, 3, [-150, 0, 300, 30], 600, 'low', 28, 16, { s: 3, chip: 60, knock: 'launch', launch: [0, 9], juggle: 1 })],
    { armor: [[1, 14, 1]], cancel: ['super'], anim: 'cairnStomp', tags: ['low', 'armor'], note: 'Two stomps; the second shakes 150 cm each way and pops them up.' });
  const r = { L: 80, M: 110, H: 140 }[b];
  return m('22' + b, 'Cairn stomp', 'special', '22' + b, S, { L: 15, M: 17, H: 19 }[b], 3, { L: 22, M: 24, H: 26 }[b],
    [h({ L: 16, M: 18, H: 20 }[b], 3, [-r, 0, r * 2, 30], { L: 600, M: 650, H: 700 }[b], 'low', 24, 16, { s: 3, chip: 60, knock: b === 'H' ? 'launch' : 'none', launch: b === 'H' ? [0, 8] : [0, 0], juggle: 1 })],
    { cancel: ['super'], anim: 'cairnStomp', tags: ['low'], note: `The floor jumps ${r} cm each way: a low that hits behind him too.` });
};
// 41236: Glen charge: head down, both arms out, the length of the field.
const charge = (b) => {
  if (b === 'O') return m('41236LM', 'Glen charge, oath', 'oath', '41236LM', S, 12, 6, 22,
    [h(13, 6, [10, 30, 80, 180], 1200, 'mid', 30, 22, { s: 3, chip: 120, knock: 'wallsplat', launch: [10, 4] })],
    { armor: [[1, 18, 3]], invuln: [[1, 18, 'projectile']], motion: [[2, 18, 10, 0]], cancel: ['super'], anim: 'glenCharge', tags: ['armor', 'wallsplat'] });
  const st = { L: 14, M: 17, H: 20 }[b];
  return m('41236' + b, 'Glen charge', 'special', '41236' + b, S, st, 4, { L: 22, M: 24, H: 26 }[b],
    [h(st + 1, 4, [10, 30, 76, 180], { L: 850, M: 950, H: 1000 }[b], 'mid', 24, 16, { s: 3, chip: 100, push: [30, 36], knock: 'down', launch: [{ L: 4, M: 5, H: 6 }[b], 4] })],
    { armor: [[3, st, 1]], motion: [[2, st + 1, { L: 7, M: 8, H: 9 }[b], 0]], cancel: ['super'], anim: 'glenCharge', tags: ['armor', 'knockdown'] });
};
for (const [g, f] of [['caber', caber], ['up', up], ['heave', heave], ['stone', stone], ['stomp', stomp], ['charge', charge]]) add(...group(g, f));

// ---------- supers ----------
{
  const hits = [h(10, 4, [10, 40, 100, 180], 600, 'mid', 60, 26, { s: 4, chip: 140, juggle: 0, meter: [0, 0] })];
  for (let i = 0; i < 4; i++) hits.push(h(18 + i * 6, 2, [-40, 0, 200, 260], 260 + i * 80, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(46, 2, [-40, 0, 200, 260], 1700, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [10, 9], juggle: 0, meter: [0, 0] }));
  add(m('236236H', 'The Muir temper', 'super', '236236H', S, 9, 40, 30, hits,
    { invuln: [[1, 9, 'all']], armor: [[10, 49, 9]], motion: [[2, 10, 9, 0]], followOnHit: true, cancel: [], anim: 'superMuirTemper', tags: ['super'],
      note: 'A charging shove (frame 10). If it hits, the temper takes over: four blows, each harder, and a two-handed overhead that hammers them into the far wall. Blocked, nothing follows.' }));
}
add(m('214214H', 'Nineteen times', 'super', '214214H', S, 6, 3, 44,
  [h(7, 3, [16, 0, 130, 220], 3000, 'throw', 0, 0, { s: 4, knock: 'hard', launch: [6, 12], juggle: 0, meter: [0, 0], stop: 10 })],
  { invuln: [[1, 8, 'all']], throw: { frames: 120, release: [6, 12], escape: 0, damageAt: 112 }, cancel: [], anim: 'superNineteen', tags: ['super', 'commandGrab'],
    note: 'A super grab, up to 146 cm. He hoists them upright over his head like a caber, runs three steps and tosses them end over end; they land on their feet, sway, and topple.' }));

// ---------- trait ----------
add(m('T', 'Grit teeth', 'trait', 'T', S, 4, 60, 14, [], {
  hold: true, armor: [[1, 64, 3]], cancel: [], anim: 'traitGritTeeth', tags: ['trait', 'armor'],
  note: 'Hold: he plants his feet and takes it. Armour for up to 3 hits while held; builds temper while held, and more for every hit he soaks.' }));
add(m('2T', 'Boil over', 'trait', '2T', C, 10, 4, 24,
  [h(11, 4, [-120, 0, 240, 220], 600, 'mid', 30, 18, { s: 3, chip: 60, push: [80, 60], knock: 'down', launch: [6, 6], juggle: 0 })],
  { requires: { var: 'rage', min: 250, spend: 250 }, invuln: [[1, 14, 'all']], cancel: [], anim: 'traitBoilOver', tags: ['trait', 'burst'],
    note: 'Spends one step of temper (250): a roar that blows them away on both sides. Invulnerable throughout; he shrinks a step.' }));

add(vow('Glen vow', { startup: 18, box: [12, 120, 80, 70], anim: 'vowCaber' }));
add(...throws(['Last orders', 'Out the window'], ['giantThrowForward', 'giantThrowBack'], { damage: 1400, forward: [11, 6], back: [-10, 6] }));

applyFx(moves, [
  [/^236/, null, { name: 'metal', color: '#7a5636', size: 2.2 }],
  [/^214(L|M|H|LM)$/, null, { name: 'metal', color: '#8a8a82', size: 1.4 }],
]);

const b = body(H, 30, { crouch: 0.58 });
export default {
  id: 'caber', name: 'Caber', realName: 'Fergus Muir', health: 12000,
  body: { height: H, build: 'huge', mass: 1.45, colors: ['#5a6066', '#9a3a2a', '#7a5636'] },
  walk: { forward: 2.9, back: 2.5 },
  dash: { forward: [22, 105], back: [24, 90, 8] },
  jump: { prejump: 6, height: 135, frames: 46, forward: 4.2, back: 3.4 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'The Muir temper',
    desc: 'Every hit you take lets the temper out: three steps, each one bigger, harder hitting (+5% a step) and, from the second, armoured on heavies and specials. Hold Trait to grit your teeth and soak hits. Down+Trait boils over: a roar that spends a step.',
    vars: { rage: 0, tier: 1 }, start: { rage: 0, tier: 0 }, max: { rage: 1000, tier: 3 },
    params: { stepSize: 250, perDamageTaken: 10, perBlockedDamage: 20, holdPerFrame: 4, perSoakedHit: 60, damagePercentPerTier: 5, armorFromTier: 2, sizePerTier: 0.1 },
    rules: {
      armorMoves: 'heavy normals (strength 2), specials and oath moves',
      _note: 'rage +1 per perDamageTaken damage he takes (chip and red health included), +1 per perBlockedDamage blocked, +holdPerFrame each frame T is held, +perSoakedHit for each hit T armour absorbs. tier = floor(rage / stepSize), at most 3; it never goes down by itself in a round (2T spends 250). Damage of his hits +damagePercentPerTier% per tier. From armorFromTier, armorMoves get 1 hit of armour from frame 1 to their first active frame. Size: body, hurt and push boxes scale by 1 + sizePerTier x tier (215 cm to 280 cm at the top): bigger and harder to miss. Rage and tier reset at each round start. Audio: voice lines go quiet at tier 3, only roars.',
      bound: { damagePercent: 15 },
    },
  },
  tag: { entry: 'dH', assist: '236M' },
  lines: {
    intro: ["Gather round. This won't take long.", "I've a story about folk like you.", 'Go on. Hit me. See what happens.', "The Muir temper. It's been asleep a while."],
    win: ["And that's how the story goes.", "Sit down, son. I'm calm now. Mostly."],
    versus: {
      gravel_saint: 'Get away from that wee girl!', tremolo: 'I challenge the bridge-keeper. The old way.', ledger: "Oh, no, Mr Roe. That's the good bit.",
      velvet_hammer: "Dolores. Don't wind me up.", the_regent: 'I know a story about you. It ends badly.',
    },
    super: ["That's ENOUGH!"],
    source: 'docs/story/fighters/caber.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  giantSwing: 'A huge looping hook from the rear side, whole torso turning; he nearly overbalances at the end.',
  braceHook: 'Short hook with the right arm, leading with the carved oak brace on the forearm.',
  giantUppercut: 'Dips low and drives an open-handed uppercut up past his own head, rising on his toes.',
  giantHammerFist: 'Both fists clasped overhead and brought straight down in front of him, knees bending.',
  timberChop: 'A long diagonal chop with the edge of his forearm, high to low, like felling a tree; steps in on it.',
  giantSweep: 'Drops to one knee and sweeps a whole leg along the floor in a wide arc.',
  giantShoulder: 'Head down, lead shoulder forward, three thumping steps of a charge; belly first.',
  airCairnDrop: 'In the air, both fists brought down together from overhead.',
  airBackhandGiant: 'In the air, a big backhand swing of the arm behind him.',
  braceKnock: 'Quick knock forward with the oak brace at head height, like rapping on a door.',
  giantHandUp: 'Throws one huge open hand straight up above his head to swat jumpers.',
  toePoke: 'Bare toe flicked out at the shin, almost dainty for his size.',
  overhandClout: 'Raises his whole right arm high behind his head and brings it down overhand in a slow, enormous arc.',
  giantLeftRight: 'Left jab, then a right cross, small step between, a pub fighter\'s rhythm.',
  slidingBoot: 'Leans back and slides forward on one hip with a boot out in front.',
  tugPull: 'Reaches out, grabs a fistful of the opponent\'s front and yanks back with his whole body weight, like a tug of war.',
  airRockfall: 'In the air, curls into a ball and drops like a boulder, landing seat first with a thump.',
  airOverhandClout: 'In the air, a big overhand arm swing upward and over.',
  caberToss: 'Crouches, hugs a log as tall as he is from the floor, runs two steps and heaves it end over end up into the air; watches it go with one eye closed.',
  upSheGoes: 'Plants both feet and drives a rising open-palm uppercut straight up, body uncoiling from a deep crouch; armour shimmer on the windup.',
  heaveGrab: 'Grabs them by the belt and collar, hoists them straight up overhead, walks two steps and heaves them across the screen.',
  stonePut: 'Holds a round field stone tucked at his neck, then shoves it off the shoulder with a hop and full arm extension.',
  cairnStomp: 'Raises one bare foot knee-high and stamps it into the floor; the ground cracks and jumps.',
  glenCharge: 'Bends low and charges forward at a run, both arms spread wide, head down; the floor shakes with each step.',
  superMuirTemper: 'Charges with a roar; on contact, four blows that get bigger (jab, hook, hammer fist, headbutt), then a two-handed overhead swing that sends them away.',
  superNineteen: 'Grabs their ankles and hoists them upright over his head like a caber, runs three steps at the camera, plants and heaves; checks the angle with one eye closed.',
  traitGritTeeth: 'Plants his feet wide, fists clenched, teeth gritted, shoulders hunched; veins rise; he leans into any hit he takes.',
  traitBoilOver: 'Throws his arms wide and roars at the sky; a shock wave of air bursts out on both sides.',
  vowCaber: 'Plants his feet, puts a hand over his heart, then delivers one slow open-palm shove forward.',
  giantThrowForward: 'Grabs them under the arms, lifts them like a child and throws them overhand across the room.',
  giantThrowBack: 'Grabs, turns on the spot and slings them behind him by the collar, like throwing someone out of a pub.',
};
