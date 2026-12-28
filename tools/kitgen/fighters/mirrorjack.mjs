// Mirrorjack (Eli Strand): shape-shifter. A con man in a frock coat of steel scales that can become anyone.
// Stretch strikes (his arms reach 150 cm and more), a fan of steel scales, a pickpocket grab that lifts meter, and he
// copies your specials. Trait: Understudy. T watches: a special you start during it is his (two uses), and 22 does it
// back to you (Encore). 2T is a quick change into your look; while he wears it his copies hit at full strength.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C } from '../kit.mjs';

const H = 183;
// Long reach, light hands, slightly long recoveries: he wins at range and pays up close.
const P = { h: H, reach: 1.12, spd: 0, lspd: 3, rec: 1, lrec: 0, hs: 0, bs: 0, dmg: 0.92 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Palm jab', f5L: 'Long palm', '5LL': 'Sleight', '5LLL': 'Sleight again',
    c5M: 'Elbow switch', f5M: 'Stretch jab', '5MM': 'Ripple hook', '5MMH': 'Voilà',
    c5H: 'Mark knee', f5H: 'Long arm sweep', '5HH': 'Mirror turn',
    '2L': 'Low palm', '2LL': 'Low palm again', '2M': 'Stretch kick', '2MM': 'Second kick', '2MH': 'Up the sleeve', '2H': 'Rug pull',
    dL: 'Cut in', dM: 'Barge', dH: 'Make way',
    'j.L': 'Air palm', 'j.LL': 'Air palm twice', 'j.M': 'Air knee', 'j.MM': 'Air twirl', 'j.H': 'Long drop', 'j.HH': 'Long drop again',
    'j.2M': 'Stretch stomp', 'j.4H': 'Behind you', 'j.6M': 'Coat spin',
  },
  anims: { f5M: 'stretchJab', f5L: 'stretchJab', f5H: 'stretchSweep', '5HH': 'coatTurn', '2M': 'stretchKick', '5MMH': 'stretchUppercut', 'j.H': 'airStretchDown', 'j.6M': 'airCoatSpin' },
  over: { f5M: { f: [9, 3, 17], b: [20, 0.62, 140, 22] }, f5H: { f: [13, 4, 22], b: [24, 0.5, 150, 46] }, '2M': { b: [20, 0, 120, 22] } },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Flourish', '6LL': 'Flourish and cut', '4L': 'Coin flick', '4LL': 'Coin toss', '3L': 'Trip wire', '3LL': 'Trip and switch',
      '6M': 'Hat trick', '6MM': 'Hat down', '4M': 'Scale guard', '3M': 'Card slide', '6H': 'Barge in', '6HH': 'Shove off',
      '4H': 'Reach up', '4HH': 'Reach higher', '3H': 'Upsy-daisy', '1H': 'Rug sweep', 'j.2H': 'Drop the act',
    },
    anims: { '6L': 'stretchJab', '4M': 'coatGuard', '6M': 'hatTrick', '6MM': 'hatTrick', '4H': 'stretchUppercut', '4HH': 'stretchUppercut' },
    over: { '6L': { b: [22, 130, 120, 18] }, '4M': { x: { armor: [[3, 11, 1]] } } },
  },
}));
const add = (...a) => moves.push(...a);

// ---------- specials ----------
// 236 Long arm: the punch keeps going: his arm stretches across the floor. H splats them.
const longArm = (b) => {
  if (b === 'O') return m('236LM', 'Long arm, oath', 'oath', '236LM', S, 10, 16, 22,
    [h(11, 3, [20, 80, 190, 40], 350, 'mid', 22, 16, { s: 3, chip: 40, push: [3, 4] }),
     h(16, 3, [20, 80, 190, 40], 350, 'mid', 22, 16, { s: 3, chip: 40, push: [3, 4] }),
     h(22, 4, [20, 70, 200, 50], 550, 'mid', 30, 18, { s: 3, chip: 60, knock: 'wallsplat', launch: [9, 4] })],
    { cancel: ['super'], anim: 'stretchPunch', tags: ['poke', 'wallsplat'] });
  const st = { L: 11, M: 13, H: 15 }[b], len = { L: 120, M: 150, H: 180 }[b];
  return m('236' + b, 'Long arm', 'special', '236' + b, S, st, 4, { L: 21, M: 23, H: 25 }[b],
    [h(st + 1, 4, [20, 80, len, 36], { L: 750, M: 800, H: 850 }[b], 'mid', 24, 15,
      { s: 3, chip: 60, push: [24, 30], knock: b === 'H' ? 'wallsplat' : 'none', launch: b === 'H' ? [9, 3] : [0, 0] })],
    { cancel: ['super'], anim: 'stretchPunch', tags: b === 'H' ? ['poke', 'wallsplat'] : ['poke'] });
};
// 214 Ripple: his coat ripples and throws a fan of its steel scales. Short range.
const ripple = (b) => b === 'O'
  ? m('214LM', 'Ripple, oath', 'oath', '214LM', S, 10, 2, 20, [], {
    projectile: { spawnAt: 11, speed: 11, life: 30, offset: [40, 100], count: 5, spread: [-3, -1.5, 0, 1.5, 3], box: [[-14, -8, 28, 16]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-14, -8, 28, 16], 220, 'mid', 20, 14, { s: 3, chip: 30, juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'coatRipple', tags: ['projectile'] })
  : m('214' + b, 'Ripple', 'special', '214' + b, S, { L: 12, M: 13, H: 14 }[b], 2, 22, [], {
    projectile: { spawnAt: { L: 13, M: 14, H: 15 }[b], speed: { L: 9, M: 10, H: 11 }[b], life: { L: 18, M: 24, H: 30 }[b], offset: [40, 100], count: 3, spread: [-1.5, 0, 1.5],
      box: [[-14, -8, 28, 16]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-14, -8, 28, 16], 260, 'mid', 22, 14, { s: 3, chip: 30, meter: [40, 20] }) },
    cancel: ['super'], anim: 'coatRipple', tags: ['projectile'] });
// 623 Rising stretch: an uppercut whose arm keeps going up. Reversal and anti-air with a very tall box.
const rising = (b) => {
  if (b === 'O') return m('623MH', 'Rising stretch, oath', 'oath', '623MH', S, 5, 14, 34,
    [h(6, 4, [4, 0, 60, 150], 600, 'mid', 30, 18, { s: 3, launch: [1, 6], juggle: 0, chip: 60 }),
     h(13, 5, [4, 80, 60, 180], 800, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [2, 12], juggle: 0, chip: 80 })],
    { invuln: [[1, 12, 'all']], motion: [[5, 18, 1, 5]], landing: 12, followOnHit: true, cancel: ['super'], anim: 'stretchUppercut', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 6, M: 7, H: 8 }[b];
  return m('623' + b, 'Rising stretch', 'special', '623' + b, S, st, 8, { L: 29, M: 32, H: 35 }[b],
    [h(st + 1, 8, [4, 0, 58, { L: 200, M: 220, H: 240 }[b]], { L: 950, M: 1050, H: 1150 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 5, M: 7, H: 8 }[b], b === 'H' ? 'all' : 'strike']], cancel: ['super'], anim: 'stretchUppercut', tags: b === 'L' ? ['antiair'] : ['reversal', 'antiair'] });
};
// 22 Double take (no copy): a quick palm, then he checks his hand. Encore (a copy held): he does your move back to you.
const doubleTake = (b) => {
  const st = { L: 8, M: 10, H: 12, O: 7 }[b];
  return m(b === 'O' ? '22LM' : '22' + b, b === 'O' ? 'Palmed card, oath' : 'Palmed card', b === 'O' ? 'oath' : 'special', b === 'O' ? '22LM' : '22' + b, S, st, 3, { L: 16, M: 18, H: 20, O: 18 }[b],
    [h(st + 1, 3, [16, 80, 70, 50], { L: 550, M: 600, H: 650, O: 800 }[b], 'mid', 20, 14,
      { s: 3, chip: 50, push: [18, 24], knock: b === 'O' ? 'launch' : 'none', launch: b === 'O' ? [1, 9] : [0, 0], juggle: 1 })],
    { requires: { var: 'copies', max: 0 }, cancel: ['super'], anim: 'doubleTake', tags: b === 'O' ? ['launcher'] : ['poke'] });
};
const encore = (b) => {
  const st = { L: 10, M: 10, H: 10, O: 8 }[b];
  return m((b === 'O' ? '22LM' : '22' + b) + '.c', b === 'O' ? 'Encore, oath' : 'Encore', b === 'O' ? 'oath' : 'special', b === 'O' ? '22LM' : '22' + b, S, st, 4, 20,
    [h(st + 1, 4, [16, 60, 90, 90], { L: 600, M: 650, H: 700, O: 900 }[b], 'mid', 22, 16, { s: 3, chip: 60, push: [22, 28] })],
    { requires: { var: 'copies', min: 1, spend: 1 }, cancel: ['super'], anim: 'encore', tags: ['copy'],
      note: 'Stand-in data: the trait swaps this move for the copied one (the opponent\'s move data, version by button: L, M, H, or their Oath on LM) and runs it on his body at trait.rules.encoreDamagePercent (oath: encoreOathDamagePercent). With no copied move in the trait it plays as written.' });
};
// 41236 Lift: a pat on the shoulder, his hand comes away with their purse. Command grab that steals meter.
const lift = (b) => {
  if (b === 'O') return m('41236LM', 'The mark, oath', 'oath', '41236LM', S, 5, 2, 40,
    [h(6, 2, [16, 0, 110, 170], 1800, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [6, 7], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 6, 'strike']], throw: { frames: 54, release: [6, 7], escape: 0, damageAt: 48 }, cancel: [], anim: 'pickpocketLift', tags: ['commandGrab', 'meter'] });
  const st = { L: 6, M: 8, H: 10 }[b];
  return m('41236' + b, 'The mark', 'special', '41236' + b, S, st, 2, 40,
    [h(st + 1, 2, [16, 0, { L: 70, M: 90, H: 110 }[b], 170], { L: 1200, M: 1300, H: 1400 }[b], 'throw', 0, 0, { s: 3, knock: 'down', launch: [5, 6], juggle: 0, meter: [100, 0], stop: 8 })],
    { throw: { frames: 48, release: [5, 6], escape: 0, damageAt: 42 }, cancel: [], anim: 'pickpocketLift', tags: ['commandGrab', 'meter'] });
};
// 63214 Stretch drop: he plants his feet and his arm goes up and over, a long way out. Overhead at range.
const drop = (b) => {
  if (b === 'O') return m('63214LM', 'Stretch drop, oath', 'oath', '63214LM', S, 18, 8, 20,
    [h(19, 3, [60, 0, 160, 120], 600, 'overhead', 22, 16, { s: 3, chip: 60 }),
     h(24, 3, [60, 0, 160, 60], 600, 'mid', 30, 18, { s: 3, chip: 60, knock: 'bounce', launch: [1, -8] })],
    { cancel: ['super'], anim: 'stretchOverhead', tags: ['overhead', 'bounce'] });
  const st = { L: 22, M: 25, H: 28 }[b], x0 = { L: 50, M: 80, H: 110 }[b];
  return m('63214' + b, 'Stretch drop', 'special', '63214' + b, S, st, 3, { L: 18, M: 20, H: 22 }[b],
    [h(st + 1, 3, [x0, 0, 120, 120], { L: 700, M: 750, H: 800 }[b], 'overhead', 20, 15,
      { s: 3, chip: 60, knock: b === 'H' ? 'bounce' : 'none', launch: b === 'H' ? [1, -7] : [0, 0] })],
    { cancel: ['super'], anim: 'stretchOverhead', tags: b === 'H' ? ['overhead', 'bounce'] : ['overhead'] });
};
for (const [g, f] of [['longarm', longArm], ['ripple', ripple], ['rising', rising], ['doubletake', doubleTake], ['encore', encore], ['lift', lift], ['drop', drop]]) add(...group(g, f));

// ---------- super ----------
const SUP = [];
for (let i = 0; i < 8; i++) SUP.push(h(9 + i * 3, 2, [-60, 0, 200, 200], 260, 'mid', 40, 24, { s: 4, chip: 50, juggle: 0, meter: [0, 0], push: [0, 0] }));
SUP.push(h(38, 6, [10, 0, 150, 220], 1450, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [6, 9], juggle: 0, meter: [0, 0] }));
add(m('236236H', 'Hall of mirrors', 'super', '236236H', S, 7, 37, 34, SUP,
  { invuln: [[1, 10, 'all']], motion: [[1, 7, 12, 0]], followOnHit: true, cancel: [], anim: 'superHallOfMirrors', tags: ['super', 'reversal'],
    note: 'Mirrors stand up all round them; a dozen of him step out of the glass from every side (eight hits), then the real one takes a bow and a last stretched punch (last hit). Super flash 40 frames before frame 1.' }));

// ---------- trait ----------
add(m('T', 'Mirror', 'trait', 'T', S, 4, 20, 10, [], {
  cancel: [], anim: 'traitMirror', tags: ['trait', 'copy'],
  note: 'He watches, coat scales turned to mirrors (frames 4 to 24, trait.params.watchFrom/watchTo). If the opponent starts a special or Oath special in that time, he copies it: trait.vars.copied = its move, copies = 2.' }));
add(m('2T', 'Quick change', 'trait', '2T', S, 18, 1, 10, [], {
  cancel: [], anim: 'traitQuickChange', tags: ['trait', 'disguise'],
  note: 'A ripple of scales and he looks like the opponent (render: their model and palette, edged in mercury silver) for 300 frames. While he wears their look, Encore hits at 100%.' }));

add(vow('Understudy vow', { startup: 14, box: [14, 90, 66, 60], anim: 'vowBow' }));
add(...throws(['Pickpocket', 'Switcheroo'], ['throwForward', 'throwBack'], { damage: 1150, forward: [9, 6], back: [-9, 6], framesF: 42, framesB: 46 }));

export const FX = {
  f5M: { fx: { name: 'afterimage' } }, f5H: { fx: { name: 'afterimage' } },
  '236': { fx: { name: 'swingLine', from: 'hand', to: 'forward', color: '#dfe3e8' } },
  '214': { pfx: { name: 'shard', color: '#c8ced4' } },
  '623': { fx: { name: 'swingLine', from: 'hand', to: 'ceiling', color: '#dfe3e8' } },
  '22': { fx: 'afterimage' },
  '41236': { fx: { name: 'afterimage' } },
  '63214': { fx: { name: 'swingLine', from: 'hand', to: 'target', color: '#dfe3e8' } },
  T: { fx: { name: 'portal', from: 'chest', color: '#dfe3e8' } },
  '2T': { fx: [{ name: 'portal', from: 'chest', color: '#dfe3e8' }, 'afterimage'] },
  '236236H': { fx: [{ name: 'portal', from: 'floor', color: '#dfe3e8' }, 'afterimage'] },
};

export const animNotes = {
  stretchJab: 'a jab whose arm keeps stretching out well past arm\'s length, then snaps back',
  stretchSweep: 'one arm stretched long and swept round at waist height',
  coatTurn: 'turns on the spot, coat flaring, a stretched backhand',
  stretchKick: 'a low kick with the leg stretching along the floor',
  stretchUppercut: 'an uppercut whose arm keeps going up, very tall',
  airStretchDown: 'in the air, stretches an arm straight down',
  airCoatSpin: 'in the air, spins with the coat flared like a blade',
  coatGuard: 'pulls the coat across; the scales take the hit, then he shoves',
  hatTrick: 'tips an invisible hat, then brings the hand down overhead',
  stretchPunch: 'a straight punch, the arm stretching far across the floor',
  coatRipple: 'his coat ripples and flings a fan of steel scales',
  doubleTake: 'a quick palm, then he looks at his own hand in surprise',
  encore: 'a bow, then he does their move back to them (stand-in pose if none)',
  pickpocketLift: 'a friendly pat on the shoulder, a spin, and his hand comes away holding their purse',
  stretchOverhead: 'plants his feet; one arm goes up and over in a long arc and comes down far out',
  superHallOfMirrors: 'mirrors rise all round; copies of him step out of the glass from every side, then the real one bows and punches',
  traitMirror: 'holds his coat open; the scales turn to mirrors and he watches',
  traitQuickChange: 'a ripple of scales across his whole body and he is someone else',
  vowBow: 'a deep showman\'s bow, one arm sweeping',
};

const b = body(H, 21);
export default {
  id: 'mirrorjack', name: 'Mirrorjack', realName: 'Eli Strand', health: 9900,
  body: { height: H, build: 'lean', mass: 0.96, colors: ['#1a2238', '#c8ced4', '#dfe3e8'] },
  walk: { forward: 4.0, back: 3.4 },
  dash: { forward: [17, 130], back: [20, 110, 7] },
  jump: { prejump: 4, height: 150, frames: 42, forward: 4.8, back: 4.0 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '236M' },
  moves,
  trait: {
    name: 'Understudy',
    desc: 'Trait watches: a special your opponent starts during it is yours, twice. 22 then does it back to them (Encore). Down+Trait is a quick change into their look; while you wear it your copies hit at full strength.',
    vars: { copies: 0, copied: 1, disguise: 2 }, start: { copies: 0, copied: 0, disguise: 0 }, max: { copies: 2 },
    params: { watchFrom: 4, watchTo: 24, copyUses: 2, disguiseFrames: 300 },
    rules: {
      copyKinds: ['special', 'oath'], encoreDamagePercent: 80, encoreOathDamagePercent: 120, disguiseEncorePercent: 100,
      encoreMoves: ['22L.c', '22M.c', '22H.c', '22LM.c'], liftStealMeter: 500, liftMoves: ['41236L', '41236M', '41236H', '41236LM'],
      bound: { bestMovePercent: 0 },
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/mirrorjack.md' },
};
