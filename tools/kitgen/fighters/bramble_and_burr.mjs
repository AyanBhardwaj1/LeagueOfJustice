// Bramble & Burr: a pair. A 14-year-old runaway with a compound bow built from a bicycle, and Burr, the hawk she built
// from bike frames and chain (210 cm wingspan). Bramble shoots trick arrows (bell, sticky, dust, ricochet) and swings a
// chain up close; Burr hovers at her shoulder and dives, snatches and comes back when called.
// Trait: Fetch. T / 6T / 4T command Burr (dive, snatch, recall); his attacks fly from where he hovers, so she is free
// again long before he is. Burr can be hit (600 hp); at 0 he is down until she mends him (2T) or 600 frames pass.
import { h, m, group } from '../lib.mjs';
import { baseKit, commandKit, body, throws, vow, S_ as S, C_ as C, A_ as A } from '../kit.mjs';

const H = 140;
const BURR = [104, 138];   // where Burr hovers, from her feet
const P = { h: H, reach: 0.85, spd: 0, lspd: 3, rec: 0, lrec: 1, hs: 0, bs: 0, dmg: 0.86 };
const moves = baseKit({
  ...P,
  names: {
    c5L: 'Bow jab', f5L: 'Bow poke', '5LL': 'Bow jab again', '5LLL': 'Sprocket swipe',
    c5M: 'Elbow out', f5M: 'Bow butt', '5MM': 'Spoke rake', '5MMH': 'Freewheel',
    c5H: 'Boot stomp', f5H: 'Wheel swing', '5HH': 'Chainring swing',
    '2L': 'Low boot', '2LL': 'Low boot again', '2M': 'Pedal kick', '2MM': 'Second pedal', '2MH': 'Kickstand', '2H': 'Skid sweep',
    dL: 'Dart in', dM: 'Ram knee', dH: 'Head down charge',
    'j.L': 'Air jab', 'j.LL': 'Air jab twice', 'j.M': 'Air boot', 'j.MM': 'Air turn', 'j.H': 'Bow slam', 'j.HH': 'Bow slam again',
    'j.2M': 'Puddle stomp', 'j.4H': 'Behind kick', 'j.6M': 'Wheelspin',
  },
  anims: { f5L: 'bowPoke', f5M: 'bowButt', '5MM': 'bowSwing', f5H: 'bowSwingWide', '5HH': 'bowSwingBack', c5H: 'bootStomp', 'j.H': 'airBowSlam', 'j.HH': 'airBowSlam' },
});
moves.push(...commandKit({
  ...P,
  cmd: {
    names: {
      '6L': 'Nock jab', '6LL': 'Nock and draw', '4L': 'Bell tap', '4LL': 'Bell ring', '3L': 'Tyre kick', '3LL': 'Tyre and knee',
      '6M': 'Brake lever', '6MM': 'Hand brake', '4M': 'Mudguard', '3M': 'Puddle slide', '6H': 'Pannier swing', '6HH': 'Pannier again',
      '4H': 'Handlebar up', '4HH': 'Wheelie bow', '3H': 'Bunny hop', '1H': 'Chain sweep', 'j.2H': 'Mudflap',
    },
    anims: { '6L': 'bowPoke', '4L': 'bowBell', '4LL': 'bowBell', '4M': 'bowGuard', '6H': 'panniersSwing', '6HH': 'panniersSwing', '1H': 'chainSweep' },
  },
}));
const add = (...a) => moves.push(...a);
const BOW = [40, 100];   // where her arrows leave the bow

// ---------- specials (Bramble) ----------
// 236 Bell arrow: a spoke arrow with a bicycle-bell cap. It rings on hit and pops them off their feet (a float, 2 juggle points: no ground loop).
const bell = (b) => b === 'O'
  ? m('236LM', 'Bell arrow, oath', 'oath', '236LM', S, 11, 2, 20, [], {
    projectile: { spawnAt: 12, speed: 15, life: 50, offset: BOW, count: 3, spread: [-1, 0, 1], box: [[-24, -6, 48, 12]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-24, -6, 48, 12], 300, 'mid', 26, 14, { s: 3, chip: 40, juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'bowLoose', tags: ['projectile'] })
  : m('236' + b, 'Bell arrow', 'special', '236' + b, S, { L: 13, M: 14, H: 15 }[b], 2, 22, [], {
    projectile: { spawnAt: { L: 14, M: 15, H: 16 }[b], speed: { L: 12, M: 15, H: 18 }[b], life: 60, offset: BOW, box: [[-24, -6, 48, 12]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-24, -6, 48, 12], 550, 'mid', 30, 16, { s: 3, chip: 60, meter: [80, 40], knock: 'launch', launch: [2, 6], juggle: 2 }) },
    cancel: ['super'], anim: 'bowLoose', tags: ['projectile'] });
// 214 Sticky arrow: shot into the floor ahead, a blob of glue round the head. Whoever steps in it is stuck and goes over (knockdown: no ground loop). Low trap.
const sticky = (b) => b === 'O'
  ? m('214LM', 'Sticky arrow, oath', 'oath', '214LM', S, 12, 2, 20, [], {
    projectile: { spawnAt: 13, speed: 0, life: 300, offset: [150, 0], both: true, ground: true, box: [[-40, 0, 80, 20]], hp: 2, hitsMax: 1,
      hit: h(1, 1, [-40, 0, 80, 20], 300, 'low', 44, 10, { s: 2, chip: 0, juggle: 1, meter: [0, 0], knock: 'down' }) },
    cancel: ['super'], anim: 'bowLooseDown', tags: ['projectile', 'trap', 'low'] })
  : m('214' + b, 'Sticky arrow', 'special', '214' + b, S, 15, 2, 20, [], {
    projectile: { spawnAt: 16, speed: 0, life: 240, offset: [{ L: 100, M: 170, H: 240 }[b], 0], ground: true, box: [[-36, 0, 72, 20]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-36, 0, 72, 20], 300, 'low', 40, 10, { s: 2, chip: 0, meter: [60, 0], knock: 'down' }) },
    cancel: ['super'], anim: 'bowLooseDown', tags: ['projectile', 'trap', 'low'] });
// 623 Spoke burst: three spokes loosed steeply upward. Anti-air.
const burst = (b) => b === 'O'
  ? m('623MH', 'Spoke burst, oath', 'oath', '623MH', S, 6, 2, 26, [], {
    invuln: [[1, 8, 'strike']], projectile: { spawnAt: 7, speed: 5, life: 30, offset: [30, 120], count: 5, spread: [6, 7.5, 9, 10.5, 12], box: [[-12, -12, 24, 24]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-12, -12, 24, 24], 260, 'mid', 24, 14, { s: 3, chip: 30, knock: 'launch', launch: [1, 8], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'bowLooseUp', tags: ['projectile', 'antiair'] })
  : m('623' + b, 'Spoke burst', 'special', '623' + b, S, { L: 7, M: 8, H: 9 }[b], 2, 26, [], {
    invuln: b === 'H' ? [[1, 6, 'strike']] : [],
    projectile: { spawnAt: { L: 8, M: 9, H: 10 }[b], speed: { L: 3, M: 4, H: 5 }[b], life: 30, offset: [30, 120], count: 3, spread: [7, 9, 11], box: [[-12, -12, 24, 24]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-12, -12, 24, 24], 330, 'mid', 26, 14, { s: 3, chip: 30, knock: 'launch', launch: [1, 8], juggle: 1, meter: [40, 20] }) },
    cancel: ['super'], anim: 'bowLooseUp', tags: b === 'H' ? ['projectile', 'antiair', 'reversal'] : ['projectile', 'antiair'] });
// 22 Dust: a valve arrow that hisses out a cloud of grit where it lands. Several small hits.
const dust = (b) => b === 'O'
  ? m('22LM', 'Dust, oath', 'oath', '22LM', S, 12, 2, 20, [], {
    projectile: { spawnAt: 13, speed: 2, life: 120, offset: [170, 60], box: [[-70, -60, 140, 140]], hp: 3, hitsMax: 5, hitEvery: 16,
      hit: h(1, 1, [-70, -60, 140, 140], 150, 'mid', 16, 10, { s: 1, chip: 20, juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'bowLoose', tags: ['projectile', 'zone'] })
  : m('22' + b, 'Dust', 'special', '22' + b, S, 16, 2, 22, [], {
    projectile: { spawnAt: 17, speed: 1.5, life: 90, offset: [{ L: 110, M: 170, H: 230 }[b], 60], box: [[-55, -50, 110, 120]], hp: 2, hitsMax: 3, hitEvery: 20,
      hit: h(1, 1, [-55, -50, 110, 120], 150, 'mid', 16, 10, { s: 1, chip: 20, meter: [30, 10] }) },
    cancel: ['super'], anim: 'bowLoose', tags: ['projectile', 'zone'] });
// 41236 Ricochet: a nut-headed arrow shot at the floor; it bounces up and comes down on them. Overhead at range.
const ricochet = (b) => b === 'O'
  ? m('41236LM', 'Ricochet, oath', 'oath', '41236LM', S, 12, 2, 20, [], {
    projectile: { spawnAt: 13, speed: 6, vy: 10, gravity: 0.55, life: 60, offset: [40, 20], count: 2, spread: [9, 11], box: [[-16, -16, 32, 32]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-16, -16, 32, 32], 400, 'overhead', 24, 16, { s: 3, chip: 50, knock: 'bounce', launch: [1, -7], juggle: 1, meter: [0, 0] }) },
    cancel: ['super'], anim: 'bowLooseDown', tags: ['projectile', 'overhead', 'bounce'] })
  : m('41236' + b, 'Ricochet', 'special', '41236' + b, S, 15, 2, 22, [], {
    projectile: { spawnAt: 16, speed: { L: 4, M: 5.5, H: 7 }[b], vy: 10, gravity: 0.55, life: 60, offset: [40, 20], box: [[-16, -16, 32, 32]], hp: 1, hitsMax: 1,
      hit: h(1, 1, [-16, -16, 32, 32], 550, 'overhead', 22, 15, { s: 3, chip: 60, meter: [80, 40] }) },
    cancel: ['super'], anim: 'bowLooseDown', tags: ['projectile', 'overhead'] });
// 63214 Chain whip: Burr's spare chain swung round her head. Her get-off-me.
const chain = (b) => {
  if (b === 'O') return m('63214LM', 'Chain whip, oath', 'oath', '63214LM', S, 6, 10, 27,
    [h(7, 4, [-40, 30, 160, 120], 450, 'mid', 22, 16, { s: 3, chip: 50, push: [6, 8] }),
     h(13, 4, [-40, 30, 170, 120], 550, 'mid', 30, 18, { s: 3, chip: 50, knock: 'down', launch: [7, 6] })],
    { invuln: [[1, 8, 'strike']], cancel: ['super'], anim: 'chainWhirl', tags: ['reversal', 'knockdown'] });
  const st = { L: 8, M: 9, H: 10 }[b];
  return m('63214' + b, 'Chain whip', 'special', '63214' + b, S, st, 5, { L: 24, M: 26, H: 28 }[b],
    [h(st + 1, 5, [-30, 30, { L: 120, M: 140, H: 160 }[b], 110], { L: 700, M: 750, H: 800 }[b], 'mid', 22, 15, { s: 3, chip: 60, knock: 'down', launch: [6, 5] })],
    { invuln: b === 'H' ? [[1, st, 'strike']] : [], cancel: ['super'], anim: 'chainWhirl', tags: b === 'H' ? ['knockdown', 'reversal'] : ['knockdown'] });
};
for (const [g, f] of [['bell', bell], ['sticky', sticky], ['burst', burst], ['dust', dust], ['ricochet', ricochet], ['chain', chain]]) add(...group(g, f));

// ---------- super ----------
const SUP = [];
for (let i = 0; i < 8; i++) SUP.push(h(10 + i * 3, 2, [-40, 0, 220, 220], 250, 'mid', 40, 24, { s: 4, chip: 50, juggle: 0, meter: [0, 0], push: [0, 0] }));
SUP.push(h(40, 6, [0, 0, 180, 240], 1500, 'mid', 60, 24, { s: 4, chip: 160, knock: 'hard', launch: [4, 11], juggle: 0, meter: [0, 0] }));
add(m('236236H', 'Ninth line', 'super', '236236H', S, 8, 38, 34, SUP,
  { invuln: [[1, 10, 'all']], cancel: [], anim: 'superNinthLine', tags: ['super'],
    note: '"Everything!" Burr dives through them again and again (eight passes, headlamp blazing pink) while she looses arrow after arrow, then he catches them, climbs, and drops them (last hit). Super flash 40 frames before frame 1.' }));

// ---------- trait: Burr ----------
// Each Burr attack is a projectile from his hover spot. Her part is short (she points and shouts), so she acts again first.
add(m('T', 'Fetch', 'trait', 'T', S, 5, 1, 10, [], {
  requires: { var: 'burr', min: 1 }, cancel: ['special'],
  projectile: { spawnAt: 6, speed: 9, vy: -3.5, life: 40, offset: BURR, box: [[-28, -12, 56, 24]], hp: 2, hitsMax: 1, origin: 'burr',
    hit: h(1, 1, [-28, -12, 56, 24], 450, 'mid', 26, 16, { s: 2, chip: 40, meter: [40, 20], knock: 'launch', launch: [3, 6], juggle: 2 }) },
  anim: 'traitPointFetch', tags: ['trait', 'companion'],
  note: 'Burr dives at them from his hover spot (a stoop). She is free on frame 17; Burr is back at her shoulder trait.params.returnFrames after the dive ends.' }));
add(m('6T', 'Snatch', 'trait', '6T', S, 6, 1, 12, [], {
  requires: { var: 'burr', min: 1 }, cancel: ['special'],
  projectile: { spawnAt: 7, speed: 12, life: 30, offset: BURR, box: [[-28, -12, 56, 24]], hp: 2, hitsMax: 1, origin: 'burr',
    hit: h(1, 1, [-28, -12, 56, 24], 350, 'mid', 24, 14, { s: 2, chip: 20, knock: 'launch', launch: [-5, 6], juggle: 1, meter: [40, 20] }) },
  anim: 'traitPointSnatch', tags: ['trait', 'companion', 'pull'],
  note: 'Burr flies straight out at head height and snatches: on hit he hauls them toward her (launch pulls in).' }));
add(m('4T', 'Burr, here', 'trait', '4T', S, 3, 1, 8, [], {
  requires: { var: 'burr', min: 1 }, cancel: ['special'], anim: 'traitCallBack', tags: ['trait', 'companion'],
  note: 'Calls Burr back: his attack ends and he is at her shoulder on frame 4, Fetch and Snatch ready again (clears trait.vars.burrCool).' }));
add(m('2T', 'Mend', 'trait', '2T', S, 10, 20, 6, [], {
  cancel: [], anim: 'traitMendBurr', tags: ['trait', 'heal'],
  note: 'Wrench spin on Burr: +250 Burr hp (trait.params.mendHp). If Burr is down, this brings him back at 250.' }));

add(vow('Spoke vow', { startup: 14, box: [12, 70, 54, 50], anim: 'vowSpoke' }));
add(...throws(['Over', 'Over the bars'], ['throwForward', 'throwBack'], { damage: 1100, forward: [9, 6], back: [-9, 6], framesF: 40, framesB: 44 }));

export const FX = {
  f5H: { fx: { name: 'chainLine', from: 'hand' } }, '5HH': { fx: { name: 'chainLine', from: 'hand' } }, '1H': { fx: { name: 'chainLine', from: 'feet' } },
  '236': { pfx: { name: 'arrow', color: '#b8bcc0' } },
  '214': { pfx: { name: 'arrow', color: '#f6c8f0' } },
  '623': { pfx: { name: 'arrow', color: '#b8bcc0' } },
  '22': { pfx: { name: 'cloud', color: '#b8a080' } },
  '41236': { pfx: { name: 'metal', color: '#b8bcc0' } },
  '63214': { fx: { name: 'chainLine', from: 'hand', to: 'forward' } },
  T: { pfx: { name: 'metal', color: '#2f7a7a' }, fx: { name: 'afterimage' } },
  '6T': { pfx: { name: 'metal', color: '#2f7a7a' }, fx: { name: 'afterimage' } },
  '2T': { fx: { name: 'spinRing', from: 'hand', color: '#b8bcc0' } },
  '236236H': { fx: [{ name: 'afterimage' }, { name: 'energyBeam', from: 'head', to: 'target', color: '#f6c8f0' }] },
};

export const animNotes = {
  bowPoke: 'jabs with the end of the bicycle bow',
  bowButt: 'drives the bow\'s handlebar grip forward like a club',
  bowSwing: 'swings the bow round by the grip',
  bowSwingWide: 'big two-handed swing of the bow',
  bowSwingBack: 'swings the bow back the other way',
  bootStomp: 'stamps hard with a big rubber boot',
  airBowSlam: 'in the air, brings the bow down two-handed',
  bowBell: 'rings the bell on the bow and swings it up',
  bowGuard: 'holds the bow across like a shield, then shoves',
  panniersSwing: 'swings her heavy tool pack round on its strap',
  chainSweep: 'low sweep with a length of bicycle chain',
  bowLoose: 'draws a spoke arrow and looses it level',
  bowLooseDown: 'draws and looses down at the floor ahead',
  bowLooseUp: 'draws and looses steeply upward',
  chainWhirl: 'whirls Burr\'s spare chain round her head',
  superNinthLine: 'Burr dives through them again and again while she looses arrow after arrow; then he catches them, climbs, drops them',
  traitPointFetch: 'points and shouts "Fetch!"; Burr stoops from his hover spot',
  traitPointSnatch: 'points straight ahead; Burr flies out at head height and snatches',
  traitCallBack: 'whistles; Burr flies back to her shoulder',
  traitMendBurr: 'Burr lands on her arm; she spins a wrench on him',
  vowSpoke: 'Burr lands on her shoulder; she holds up one spoke like a candle',
};

const b = body(H, 18, { crouch: 0.58 });
export default {
  id: 'bramble_and_burr', name: 'Bramble & Burr', realName: '', health: 9800,
  body: { height: H, build: 'small', mass: 0.8, colors: ['#d8b02a', '#2f7a7a', '#f6c8f0'] },
  walk: { forward: 3.9, back: 3.5 },
  dash: { forward: [16, 120], back: [18, 110, 6] },
  jump: { prejump: 3, height: 135, frames: 40, forward: 4.8, back: 4.2 },
  hurt: b.hurt, push: b.push,
  tag: { entry: 'dH', assist: '236M' },
  moves,
  trait: {
    name: 'Fetch',
    desc: 'Burr hovers at your shoulder. Trait sends him diving, Forward+Trait sends him to snatch them toward you, Back+Trait calls him home. You are free again before he is. Burr can be hit; at 0 he is down until you mend him (Down+Trait).',
    vars: { burr: 0, burrHp: 1, burrCool: 2, burrDown: 3 }, start: { burr: 1, burrHp: 600, burrCool: 0, burrDown: 0 }, max: { burr: 1, burrHp: 600 },
    params: {
      hover: BURR, hurt: [-28, -12, 56, 24], burrHp: 600, mendHp: 250, downFrames: 600, cooldown: 50, returnFrames: 20,
      followSpeed: 6, perchEvery: 240,
    },
    rules: {
      burrTakesStrikes: true, burrTakesProjectiles: true, burrNoBlock: true, burrMovesWhileSheActs: true,
      burrMoves: ['T', '6T'], burrDamagePercentWhenHurt: [[300, 100], [0, 80]],
      bound: {},
    },
  },
  lines: { intro: [], win: [], versus: {}, super: [], source: 'docs/story/fighters/bramble_and_burr.md' },
};
