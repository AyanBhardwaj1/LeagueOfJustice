// Paper Tiger (Wen Liu): chaos trickster villain. Quick, light hits; gag weapons; a decoy that copies her next move;
// feints; a dud that looks like the real thing; clouds of laughing dust.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 168;
const moves = baseKit({
  h: H, reach: 0.95, spd: -1, lspd: 3, rec: 1, hs: 1, bs: 0, dmg: 0.85,
  names: {
    c5L: 'Cheap shot', f5L: 'Sucker jab', '5LL': 'Another one', '5LLL': 'Ta-da',
    c5M: 'Elbow nudge', f5M: 'Long poke', '5MM': 'Poke again', '5MMH': 'Pop goes',
    c5H: 'Bonk', f5H: 'Wide swing', '5HH': 'Second bonk',
    '2L': 'Toe stomp', '2LL': 'Toe stomp twice', '2M': 'Shin kick', '2MM': 'Up you get', '2MH': 'Rising giggle', '2H': 'Banana sweep',
    dL: 'Skip in', dM: 'Skipping knee', dH: 'Cannonball',
    'j.L': 'Hop knee', 'j.LL': 'Hop knee twice', 'j.M': 'Flailing elbow', 'j.MM': 'Flail and turn', 'j.H': 'Pratfall', 'j.HH': 'Second pratfall',
    'j.2M': 'Dropping knee', 'j.4H': 'Behind you!', 'j.6M': 'Pinwheel',
  },
  anims: { c5L: 'cheapShot', f5H: 'wideSwing', c5H: 'bonk', '5HH': 'bonk', 'j.6M': 'airPinwheel', '2H': 'bananaSweep' },
  over: {
    f5L: { b: [18, 0.69, 66, 18] },
    'j.4H': { b: [-66, -20, 66, 50] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '4M'] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Sleight', 'command', '6L', S, [6, 2, 11], [300, 'high', 14, 11], [16, 112, 56, 22], { s: 0 },
  { motion: [[1, 6, 3, 0]], cancel: CS, chain: ['6LL'], anim: 'slipJab', tags: ['poke'] }));
add(one('6LL', 'Sleight twice', 'command', '6L', S, [6, 2, 13], [300, 'mid', 16, 11], [16, 100, 58, 30], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'slipJab', tags: ['combo'] }));
add(one('4L', 'Yo-yo up', 'command', '4L', S, [5, 5, 11], [280, 'high', 14, 11], [0, 120, 64, 60], { s: 0 },
  { cancel: CS, chain: ['4LL'], anim: 'yoyoUp', tags: ['antiair'] }));
add(one('4LL', 'Yo-yo snap', 'command', '4L', S, [6, 3, 13], [280, 'high', 17, 11], [4, 130, 60, 56], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'yoyoUp', tags: ['combo'] }));
add(one('3L', 'Shoelace trip', 'command', '3L', C, [5, 2, 10], [240, 'low', 13, 10], [16, 0, 56, 20], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(one('3LL', 'Trip and rise', 'command', '3L', C, [6, 3, 13], [300, 'mid', 16, 11], [14, 60, 54, 44], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(one('6M', 'Rubber chicken', 'command', '6M', S, [17, 3, 13], [580, 'overhead', 17, 13], [12, 90, 56, 70], { s: 1 },
  { motion: [[3, 17, 2.5, 0]], cancel: ['chain', 'super'], chain: ['6MM'], anim: 'rubberChicken', tags: ['overhead'] }));
add(one('6MM', 'Chicken again', 'command', '6M', S, [9, 3, 18], [480, 'mid', 22, 14], [12, 76, 58, 56], { s: 1, knock: 'down', launch: [4, 5] },
  { chainOnly: true, cancel: SP, anim: 'rubberChicken', tags: ['combo', 'ender'] }));
add(m('4M', 'Double take', 'command', '4M', S, 6, 8, 15,
  [h(7, 2, [14, 100, 54, 30], 260, 'mid', 15, 12, { s: 0 }), h(12, 2, [14, 96, 58, 30], 300, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'doubleHook', tags: ['combo'] }));
add(one('4MM', 'Triple take', 'command', '4M', S, [8, 3, 18], [420, 'mid', 21, 12], [12, 90, 60, 40], { s: 1, push: [4, 10] },
  { chainOnly: true, cancel: SP, anim: 'pullBack', tags: ['combo'] }));
add(one('3M', 'Banana slide', 'command', '3M', C, [9, 6, 15], [480, 'low', 20, 13], [10, 0, 70, 24], { s: 1, knock: 'down', launch: [1, 4] },
  { motion: [[3, 15, 6, 0]], cancel: ['special', 'super'], anim: 'bananaSlide', tags: ['low', 'lowprofile', 'knockdown'] }));
add(one('6H', 'Cream pie', 'command', '6H', S, [14, 3, 20], [880, 'mid', 26, 16], [14, 80, 64, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[5, 14, 3.5, 0]], cancel: ['special', 'super'], anim: 'creamPie', tags: ['wallsplat'] }));
add(one('4H', 'Balloon pop', 'command', '4H', S, [8, 4, 20], [760, 'high', 22, 16], [2, 130, 58, 80], { s: 2, launch: [1, 6] },
  { cancel: CS, anim: 'balloonPop', tags: ['antiair'] }));
add(one('3H', 'Jack-up', 'command', '3H', S, [9, 3, 24], [720, 'mid', 30, 15], [8, 70, 54, 100], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'uppercut', tags: ['launcher'] }));
add(one('1H', 'Rug pull', 'command', '1H', C, [13, 4, 26], [820, 'low', 20, 14], [10, 0, 106, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'rugPull', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Anvil drop', 'air', 'j.2H', A, [10, 20, 4], [720, 'overhead', 20, 14], [-4, -50, 48, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[5, 28, 0.5, -10]], until: 'land', landing: 12, anim: 'anvilDrop', tags: ['overhead', 'bounce'] }));
add(one('j.8M', 'Upward flail', 'air', 'j.8M', A, [6, 5, 12], [450, 'mid', 17, 13], [-10, 60, 66, 50], { s: 1 },
  { landing: 5, anim: 'airReachUp', tags: ['airtoair'] }));

// ---------- specials ----------
const note = (b) => b === 'O'
  ? m('236LM', 'Party popper, oath', 'oath', '236LM', S, 10, 2, 22, [], {
    projectile: { spawnAt: 11, speed: 8, life: 80, offset: [50, 100], count: 3, spread: [-2, 0, 2], box: [[-22, -10, 44, 20]], hp: 1,
      hit: h(1, 1, [-22, -10, 44, 20], 350, 'mid', 24, 18, { s: 3, chip: 40, knock: 'launch', launch: [2, 7], juggle: 1 }) },
    cancel: ['super'], anim: 'partyPopper', tags: ['projectile'] })
  : m('236' + b, 'Party popper', 'special', '236' + b, S, 12, 2, 24, [], {
    feint: [3, 9],
    projectile: { spawnAt: 13, speed: { L: 5, M: 7, H: 9 }[b], life: 80, offset: [50, 100], box: [[-22, -10, 44, 20]], hp: 1,
      hit: h(1, 1, [-22, -10, 44, 20], 600, 'mid', 24, 18, { s: 3, chip: 60 }) },
    cancel: ['super'], anim: 'partyPopper', tags: ['projectile', 'feint'] });
const crease = (b) => {
  if (b === 'O') return m('214LM', 'Pratfall slide, oath', 'oath', '214LM', S, 12, 12, 16,
    [h(13, 3, [10, 0, 60, 26], 350, 'low', 18, 14, { s: 3, chip: 40 }), h(20, 4, [10, 60, 60, 70], 450, 'mid', 26, 18, { s: 3, chip: 50, knock: 'launch', launch: [1, 9] })],
    { invuln: [[2, 14, 'projectile']], motion: [[2, 12, 12, 0]], cancel: ['super'], anim: 'pratfallSlide', tags: ['rush', 'lowprofile'] });
  const st = { L: 12, M: 15, H: 18 }[b];
  const hit = { L: [12, 90, 54, 40, 'mid', 400, 16, 12], M: [12, 0, 62, 22, 'low', 550, 20, 14], H: [12, 60, 58, 70, 'mid', 650, 24, 14] }[b];
  return m('214' + b, 'Pratfall slide', 'special', '214' + b, S, st, 3, { L: 14, M: 20, H: 22 }[b],
    [h(st + 1, 3, hit.slice(0, 4), hit[5], hit[4], hit[6], hit[7], { s: 3, chip: 40, knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [4, 6] : [0, 0] })],
    { feint: [2, 6], invuln: [[3, st, 'projectile']], motion: [[2, st, { L: 9, M: 11, H: 12 }[b], 0]], cancel: ['super'], anim: 'pratfallSlide', tags: ['rush', 'lowprofile', 'feint'] });
};
const escape = (b) => {
  if (b === 'O') return m('623MH', 'Surprise box, oath', 'oath', '623MH', S, 4, 12, 30,
    [h(5, 4, [0, 40, 70, 110], 500, 'mid', 30, 18, { s: 3, launch: [2, 7], juggle: 0, chip: 50 }),
     h(12, 4, [0, 60, 80, 120], 600, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [3, 11], juggle: 0, chip: 60 })],
    { invuln: [[1, 14, 'all']], motion: [[1, 8, -6, 0]], followOnHit: true, cancel: ['super'], anim: 'surpriseBox', tags: ['reversal', 'escape'] });
  const st = { L: 5, M: 6, H: 7 }[b];
  return m('623' + b, 'Surprise box', 'special', '623' + b, S, st, 6, { L: 26, M: 29, H: 32 }[b],
    [h(st + 1, 6, [0, 40, 70, 110], { L: 700, M: 800, H: 900 }[b], 'mid', 34, 18, { s: 3, knock: 'launch', launch: [2, { L: 8, M: 9, H: 10 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 6, M: 8, H: 10 }[b], b === 'L' ? 'strike' : 'all']], motion: [[1, st, -6, 0]], cancel: ['super'], anim: 'surpriseBox', tags: b === 'L' ? ['escape'] : ['reversal', 'escape'] });
};
const chain = (b) => {
  if (b === 'O') return m('41236LM', 'Streamer whip, oath', 'oath', '41236LM', S, 12, 14, 20,
    [h(13, 3, [20, 0, 90, 60], 300, 'mid', 18, 14, { s: 3, chip: 30 }), h(18, 3, [20, 0, 160, 60], 300, 'mid', 18, 14, { s: 3, chip: 30 }),
     h(23, 3, [20, 0, 230, 70], 450, 'mid', 30, 18, { s: 3, chip: 50, knock: 'launch', launch: [-3, 8] })],
    { cancel: ['super'], anim: 'streamerWhip', tags: ['long'] });
  const st = { L: 14, M: 16, H: 18 }[b];
  const far = { L: 100, M: 130, H: 160 }[b];
  return m('41236' + b, 'Streamer whip', 'special', '41236' + b, S, st, 9, 22,
    [h(st + 1, 3, [20, 0, 90, 50], 260, 'mid', 16, 12, { s: 3, chip: 30 }),
     h(st + 7, 3, [20, 0, far + 70, 50], 420, b === 'H' ? 'low' : 'mid', 22, 14, { s: 3, chip: 40 })],
    { feint: [3, 10], cancel: ['super'], anim: 'streamerWhip', tags: ['long', 'feint'] });
};
const gas = (b) => b === 'O'
  ? m('22LM', 'Giggle dust, oath', 'oath', '22LM', S, 14, 2, 18, [], {
    projectile: { spawnAt: 15, speed: 0, life: 180, offset: [150, 0], box: [[-70, 0, 140, 170]], hp: 9, hitsMax: 3, hitEvery: 30,
      hit: h(1, 1, [-70, 0, 140, 170], 300, 'mid', 22, 12, { s: 3, chip: 30, knock: 'down', launch: [0, 4], juggle: 1, stop: 8 }) },
    cancel: ['super'], anim: 'dustCanister', tags: ['projectile', 'trap', 'zone'] })
  : m('22' + b, 'Giggle dust', 'special', '22' + b, S, 16, 2, 20, [], {
    projectile: { spawnAt: 17, speed: 0, life: 120, offset: [{ L: 100, M: 170, H: 240 }[b], 0], box: [[-45, 0, 90, 150]], hp: 9, hitsMax: 3, hitEvery: 30,
      hit: h(1, 1, [-45, 0, 90, 150], 250, 'mid', 18, 12, { s: 3, chip: 30, stop: 8 }) },
    cancel: ['super'], anim: 'dustCanister', tags: ['projectile', 'trap', 'zone'] });
const cuff = (b) => {
  if (b === 'O') return m('63214LM', 'Gift wrap, oath', 'oath', '63214LM', S, 7, 26, 22,
    [h(8, 3, [12, 80, 54, 60], 300, 'mid', 30, 14, { s: 3, chip: 30 }),
     h(16, 3, [0, 0, 80, 180], 300, 'mid', 30, 14, { s: 3, juggle: 0 }),
     h(24, 3, [0, 0, 80, 180], 300, 'mid', 30, 14, { s: 3, juggle: 0 }),
     h(31, 3, [0, 0, 80, 180], 700, 'mid', 40, 14, { s: 3, knock: 'hard', launch: [6, 8], juggle: 0 })],
    { followOnHit: true, cancel: ['super'], anim: 'giftWrap', tags: ['hitgrab'], note: 'On hit she ties them up in ribbon and a bow; on block only the first hit happens.' });
  const st = { L: 8, M: 10, H: 12 }[b];
  return m('63214' + b, 'Gift wrap', 'special', '63214' + b, S, st, 20, 22,
    [h(st + 1, 3, [12, 80, { L: 50, M: 60, H: 70 }[b], 60], 250, 'mid', 30, 14, { s: 3, chip: 20 }),
     h(st + 10, 3, [0, 0, 80, 180], 300, 'mid', 30, 14, { s: 3, juggle: 0 }),
     h(st + 18, 3, [0, 0, 80, 180], 550, 'mid', 40, 14, { s: 3, knock: 'down', launch: [6, 6], juggle: 0 })],
    { followOnHit: true, cancel: ['super'], anim: 'giftWrap', tags: ['hitgrab'], note: 'The ribbon snaps tight on hit; on block only the first hit happens.' });
};
for (const [g, f] of [['popper', note], ['pratfall', crease], ['box', escape], ['streamer', chain], ['gas', gas], ['wrap', cuff]]) add(...group(g, f));

// ---------- super ----------
{
  const hits = [];
  const xs = [20, 60, -40, 80, 0, 40];
  for (let i = 0; i < 6; i++) hits.push(h(9 + i * 5, 3, [xs[i], 0, 90, 180], 380, 'mid', 40, 24, { s: 4, chip: 60, juggle: 0, meter: [0, 0], push: [2, 4] }));
  hits.push(h(41, 4, [-20, 0, 160, 220], 1000, 'mid', 60, 24, { s: 4, chip: 140, knock: 'hard', launch: [5, 12], juggle: 0, meter: [0, 0] }));
  add(m('236236H', 'Party\'s over', 'super', '236236H', S, 8, 37, 30, hits,
    { invuln: [[1, 12, 'all']], cancel: [], anim: 'superPartysOver', tags: ['super', 'reversal'], note: 'Six paper decoys pile in from every side with gag weapons, then the cake explodes. Super flash 40 frames before frame 1.' }));
}

// ---------- trait ----------
add(m('T', 'Send in a decoy', 'trait', 'T', S, 10, 1, 12, [], {
  requires: { var: 'props', min: 1, spend: 1 }, cancel: [], anim: 'traitDecoy', tags: ['trait'],
  note: 'Spends a prop: a paper decoy of her unfolds 40 cm ahead. It copies her next normal or special 10 frames late at 30 percent damage, then crumples.' }));
add(m('236T', 'Dud popper', 'trait', '236T', S, 12, 2, 14, [], {
  projectile: { spawnAt: 13, speed: 7, life: 80, offset: [50, 100], box: [[-22, -10, 44, 20]], hp: 1, fake: true, looksLike: '236M' },
  cancel: [], anim: 'partyPopper', tags: ['trait', 'fake'],
  note: 'Looks and sounds exactly like Party popper (medium). It is a dud: a little flag pops out when it touches anyone, and she recovers 10 frames sooner.' }));
add(m('2T', 'Switcheroo', 'trait', '2T', C, 3, 1, 6, [], {
  requires: { var: 'decoy', min: 1 }, invuln: [[1, 6, 'all']], cancel: [], anim: 'traitSwap', tags: ['trait', 'teleport'],
  note: 'She and her paper decoy trade places; the decoy then crumples.' }));

add(vow('Pinky swear vow', { startup: 13, box: [10, 90, 56, 60], anim: 'vowPinky' }));
add(...throws(['Whoopee', 'Switch places'], ['throwForward', 'throwBack'], { damage: 1100, forward: [9, 6], back: [-9, 6] }));

const b = body(H, 18);
export default {
  id: 'paper_tiger', name: 'Paper Tiger', realName: 'Wen Liu', health: 9800,
  body: { height: H, build: 'slim', mass: 0.85, colors: ['#ece4d2', '#151416', '#5038ff'] },
  walk: { forward: 4.4, back: 4.0 },
  dash: { forward: [16, 125], back: [18, 110, 6] },
  jump: { prejump: 3, height: 160, frames: 40, forward: 5.0, back: 4.4 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Decoy',
    desc: 'Send in a decoy that repeats your next move a beat late. Press Trait during some specials to feint them, throw a dud that only looks real, and swap places with your decoy.',
    vars: { props: 0, decoy: 1 }, start: { props: 1, decoy: 0 }, max: { props: 2, decoy: 1 },
    params: { propEvery: 360, copyDelay: 10, copyPercent: 30, decoyLife: 240, stepOut: 40, feintRecovery: 6 },
    rules: {
      copies: ['normal', 'command', 'special', 'air'],
      bound: { bestMovePercent: 30 },
    },
  },
  lines: {
    intro: ['Read the small print.', 'Which one of me are you looking at?', "I fold up small. Don't blink.", 'Sign here. And here. And here.'],
    win: ['Nobody gets hurt. Well. Nobody else.', 'Signed, sealed, delivered. Folded.'],
    versus: { mirrorjack: 'The Fold and the Mirror. One more time.', ledger: 'You hired me. Through four people. Rude.', ninefold: "I'm sorry. I'm so sorry. Hands up.", the_regent: "I've forged better crowns than yours." },
    super: ['Fine print!'],
    source: 'docs/story/fighters/paper_tiger.md',
  },
};
