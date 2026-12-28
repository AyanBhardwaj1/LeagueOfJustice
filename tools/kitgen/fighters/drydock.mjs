// Drydock (Hanne Solberg): hellfire rider. Heavy: a burning hook on a chain that reaches far and drags people in,
// green mast-fire left on the floor, a chain command grab, and her old shipyard motorbike, the Gull, for the charge.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 196;
const moves = baseKit({
  h: H, reach: 1.15, spd: 2, lspd: 4, rec: 2, hs: 2, bs: 1, dmg: 1.03,
  names: {
    c5L: 'Shackle jab', f5L: 'Chain flick', '5LL': 'Second link', '5LLL': 'Hook swing',
    c5M: 'Rigger knee', f5M: 'Slack chain', '5MM': 'Chain back', '5MMH': 'Hoist up',
    c5H: 'Hook hammer', f5H: 'Slew swing', '5HH': 'Jib round',
    '2L': 'Deck tap', '2LL': 'Deck tap twice', '2M': 'Low chain', '2MM': 'Chain rise', '2MH': 'Haul up', '2H': 'Chain sweep',
    dL: 'Charging jab', dM: 'Charging knee', dH: 'Bollard shoulder',
    'j.L': 'Rigging knee', 'j.LL': 'Rigging knee twice', 'j.M': 'Hook elbow', 'j.MM': 'Hook down', 'j.H': 'Shackle drop', 'j.HH': 'Shackle drop twice',
    'j.2M': 'Mooring knee', 'j.4H': 'Chain behind', 'j.6M': 'Chain spin',
  },
  anims: { f5L: 'chainFlick', f5M: 'chainLash', '5MM': 'chainReturn', c5H: 'hookHammer', f5H: 'chainSwingWide', '5HH': 'chainRound', '2M': 'chainLow', '2H': 'chainSweep', 'j.6M': 'airChainSpin', 'j.4H': 'airChainBehind' },
  over: {
    f5L: { b: [20, 0.66, 80, 16] },
    f5M: { f: [9, 3, 17], b: [24, 0.6, 120, 20] },
    f5H: { f: [13, 4, 22], b: [24, 0.52, 150, 40] },
    '2M': { f: [8, 3, 17], b: [22, 0, 110, 22] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H'] },
  },
});
const add = (...a) => moves.push(...a);
const CH = ['chain', 'special', 'super'];

// ---------- command normals ----------
add(one('6L', 'Link punch', 'command', '6L', S, [9, 2, 12], [400, 'high', 16, 12], [16, 135, 60, 20], { s: 0 },
  { cancel: CH, chain: ['6LL'], anim: 'stepJab', tags: ['poke'] }));
add(one('6LL', 'Link and shove', 'command', '6L', S, [9, 3, 15], [420, 'mid', 18, 12], [14, 100, 66, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'palmPush', tags: ['combo'] }));
add(one('4L', 'Lantern up', 'command', '4L', S, [7, 4, 13], [360, 'high', 16, 11], [-4, 160, 70, 70], { s: 0 },
  { cancel: CS, anim: 'hookUp', tags: ['antiair'] }));
add(one('3L', 'Boot heel', 'command', '3L', C, [7, 2, 12], [300, 'low', 14, 10], [18, 0, 66, 20], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(one('3LL', 'Heel and lift', 'command', '3L', C, [9, 3, 14], [350, 'mid', 17, 12], [14, 60, 60, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
add(one('6M', 'Hook overhead', 'command', '6M', S, [22, 3, 15], [720, 'overhead', 19, 14], [30, 100, 90, 100], { s: 1 },
  { cancel: SP, anim: 'hookOverhead', tags: ['overhead', 'chain'], note: 'The hook comes over her shoulder and drops on their head at arm\'s length plus a link.' }));
add(m('4M', 'Tow and tug', 'command', '4M', S, 8, 10, 16,
  [h(9, 3, [20, 100, 90, 30], 330, 'mid', 16, 12, { s: 0 }), h(15, 3, [20, 94, 90, 30], 380, 'mid', 19, 14, { s: 1, push: [-10, 14] })],
  { cancel: CS, chain: ['4MM'], anim: 'chainTug', tags: ['combo', 'chain'] }));
add(one('4MM', 'Cast off', 'command', '4M', S, [10, 3, 19], [500, 'mid', 23, 12], [14, 90, 76, 40], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'chainRound', tags: ['combo', 'ender'] }));
add(one('3M', 'Chain along the deck', 'command', '3M', C, [12, 3, 19], [560, 'low', 21, 14], [30, 0, 150, 18], { s: 1 },
  { cancel: SP, anim: 'chainLow', tags: ['low', 'poke', 'chain'] }));
add(one('6H', 'Ram the quay', 'command', '6H', S, [18, 3, 22], [1080, 'mid', 27, 16], [16, 80, 80, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[6, 18, 3, 0]], armor: [[6, 16, 1]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'shoulderCharge', tags: ['wallsplat', 'armor'] }));
add(one('6HH', 'Over the rail', 'command', '6H', S, [13, 4, 23], [760, 'mid', 27, 14], [12, 60, 96, 60], { s: 2, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: ['super'], anim: 'chainSwingWide', tags: ['ender'] }));
add(one('4H', 'Hook up', 'command', '4H', S, [11, 5, 22], [900, 'high', 23, 16], [-10, 150, 100, 90], { s: 2, launch: [1, 6] },
  { cancel: CS, chain: ['4HH'], anim: 'hookUp', tags: ['antiair'] }));
add(one('4HH', 'Hook higher', 'command', '4H', S, [12, 3, 25], [700, 'high', 27, 14], [-10, 160, 100, 90], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'hookUp', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Lift the load', 'command', '3H', S, [12, 3, 26], [840, 'mid', 31, 15], [8, 70, 64, 120], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'uppercut', tags: ['launcher'] }));
add(one('1H', 'Wake sweep', 'command', '1H', C, [17, 4, 28], [950, 'low', 21, 14], [14, 0, 150, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'chainSweep', tags: ['low', 'knockdown', 'chain'] }));
add(one('j.2H', 'Anchor drop', 'air', 'j.2H', A, [13, 20, 4], [880, 'overhead', 21, 14], [-6, -50, 60, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -11]], until: 'land', landing: 15, anim: 'bodySplash', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Chain overhead', 'air', 'j.8H', A, [10, 5, 16], [760, 'mid', 20, 14], [-24, 60, 110, 60], { s: 2 },
  { landing: 7, anim: 'airChainSpin', tags: ['airtoair'] }));

// ---------- specials ----------
// [4]6: Ride the Gull. The motorbike roars in under her, she rides through and leaves fire behind.
const ride = (b) => {
  if (b === 'O') return m('[4]6LM', 'Ride the Gull, oath', 'oath', '[4]6LM', S, 10, 26, 20,
    [h(11, 12, [10, 0, 90, 140], 600, 'mid', 26, 18, { s: 3, chip: 60, push: [0, 10] }), h(23, 14, [10, 0, 90, 140], 800, 'mid', 30, 20, { s: 3, chip: 80, knock: 'wallsplat', launch: [9, 4] })],
    { armor: [[1, 36, 2]], motion: [[6, 36, 12, 0]], cancel: ['super'], anim: 'bikeCharge', tags: ['charge', 'armor', 'wallsplat', 'chain'], note: 'Rides through twice; leaves a fire trail the whole way.' });
  const run = { L: 10, M: 16, H: 22 }[b];
  return m('[4]6' + b, 'Ride the Gull', 'special', '[4]6' + b, S, 12, run, 22,
    [h(13, run, [10, 0, 90, 140], { L: 850, M: 950, H: 1000 }[b], 'mid', 26, 18, { s: 3, chip: 90, knock: b === 'H' ? 'wallsplat' : 'down', launch: b === 'H' ? [8, 3] : [3, 5], push: [24, 32] })],
    { armor: [[6, 12 + run, b === 'H' ? 2 : 1]], motion: [[6, 12 + run, { L: 10, M: 11, H: 12 }[b], 0]], cancel: ['super'], anim: 'bikeCharge', tags: ['charge', 'armor', 'chain'] });
};
// 236: Chain lash, the burning chain at full length.
const lash = (b) => {
  if (b === 'O') return m('236MH', 'Chain lash, oath', 'oath', '236MH', S, 14, 8, 20,
    [h(15, 3, [30, 90, 290, 30], 500, 'mid', 22, 16, { s: 3, chip: 50, push: [-60, 10] }), h(20, 3, [20, 60, 120, 80], 700, 'mid', 30, 18, { s: 3, chip: 70, knock: 'launch', launch: [1, 10], juggle: 1 })],
    { followOnHit: true, cancel: ['super'], anim: 'chainLashFull', tags: ['long', 'chain', 'launcher'], note: 'Lashes out to 320 cm and yanks them in, then the hook lifts them.' });
  const st = { L: 15, M: 17, H: 19 }[b], reach = { L: 220, M: 260, H: 300 }[b];
  return m('236' + b, 'Chain lash', 'special', '236' + b, S, st, 3, 26,
    [h(st + 1, 3, [30, b === 'L' ? 120 : 90, reach, 24], { L: 800, M: 850, H: 900 }[b], b === 'L' ? 'high' : 'mid', 24, 14, { s: 3, chip: 80, push: [30, 40], knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [2, 5] : [0, 0] })],
    { cancel: ['super'], anim: 'chainLashFull', tags: ['long', 'zone', 'chain'], note: `The burning chain reaches ${reach + 30} cm.` });
};
// 623: Mast-light rise, chain up in a column of green fire.
const rise = (b) => {
  if (b === 'O') return m('623MH', 'Mast-light rise, oath', 'oath', '623MH', S, 5, 14, 34,
    [h(6, 4, [-20, 60, 100, 140], 700, 'mid', 30, 18, { s: 3, chip: 70, launch: [1, 6], juggle: 0 }),
     h(13, 6, [-20, 110, 100, 160], 900, 'mid', 40, 18, { s: 3, chip: 90, knock: 'launch', launch: [1, 12], juggle: 0 })],
    { invuln: [[1, 12, 'all']], followOnHit: true, cancel: ['super'], anim: 'mastLightRise', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 6, M: 7, H: 8 }[b];
  const x = { L: { invuln: [[1, 7, 'strike']], tags: ['antiair'] }, M: { armor: [[1, 13, 2]], tags: ['reversal', 'armor'] }, H: { invuln: [[1, 9, 'all']], tags: ['reversal', 'antiair'] } }[b];
  return m('623' + b, 'Mast-light rise', 'special', '623' + b, S, st, 7, { L: 30, M: 33, H: 37 }[b],
    [h(st + 1, 7, [-20, 70, 100, 160], { L: 900, M: 1000, H: 1100 }[b], 'mid', 36, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 9, H: 11 }[b]], juggle: 2 })],
    { ...x, cancel: ['super'], anim: 'mastLightRise' });
};
// 63214: Shackle and haul, a chain command grab at a distance.
const shackle = (b) => {
  if (b === 'O') return m('63214LM', 'Shackle and haul, oath', 'oath', '63214LM', S, 6, 3, 36,
    [h(7, 3, [16, 0, 170, 170], 2200, 'throw', 0, 0, { s: 3, knock: 'hard', launch: [4, 10], juggle: 0, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 6, 'strike']], throw: { frames: 70, release: [-4, 10], escape: 0, damageAt: 64 }, cancel: [], anim: 'chainGrab', tags: ['commandGrab', 'chain'] });
  const st = { L: 6, M: 9, H: 12 }[b], rng = { L: 90, M: 130, H: 170 }[b];
  return m('63214' + b, 'Shackle and haul', 'special', '63214' + b, S, st, 3, { L: 34, M: 36, H: 38 }[b],
    [h(st + 1, 3, [16, 0, rng, 170], { L: 1500, M: 1600, H: 1700 }[b], 'throw', 0, 0, { s: 3, knock: 'hard', launch: [3, 8], juggle: 0, meter: [150, 0], stop: 8 })],
    { throw: { frames: 60, release: [-3, 8], escape: 0, damageAt: 54 }, cancel: [], anim: 'chainGrab', tags: ['commandGrab', 'chain'], note: `The chain catches them up to ${rng + 16} cm away and she hauls them in and over.` });
};
// 22: Deck fire, the chain slammed into the floor and the fire runs along it.
const deck = (b) => {
  if (b === 'O') return m('22LM', 'Deck fire, oath', 'oath', '22LM', S, 14, 2, 22, [], {
    armor: [[1, 14, 1]],
    projectile: { spawnAt: 15, speed: 7, life: 50, offset: [40, 0], box: [[-30, 0, 60, 40]], hp: 2, both: true, ground: true,
      hit: h(1, 1, [-30, 0, 60, 40], 600, 'low', 24, 16, { s: 3, chip: 60, knock: 'launch', launch: [0, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'chainSlam', tags: ['projectile', 'low', 'armor'] });
  return m('22' + b, 'Deck fire', 'special', '22' + b, S, 17, 2, 22, [], {
    projectile: { spawnAt: 18, speed: { L: 4.5, M: 6, H: 7.5 }[b], life: 50, offset: [50, 0], box: [[-30, 0, 60, 34]], hp: 1, ground: true,
      hit: h(1, 1, [-30, 0, 60, 34], 700, 'low', 22, 16, { s: 3, chip: 70, knock: 'launch', launch: [0, 6], juggle: 1 }) },
    cancel: ['super'], anim: 'chainSlam', tags: ['projectile', 'low'] });
};
// 214: Load drop, the hook whirled overhead and dropped.
const load = (b) => {
  if (b === 'O') return m('214LM', 'Load drop, oath', 'oath', '214LM', S, 18, 4, 20,
    [h(19, 4, [40, 0, 120, 160], 1300, 'overhead', 30, 22, { s: 3, chip: 130, knock: 'bounce', launch: [0, -8] })],
    { armor: [[4, 18, 2]], cancel: ['super'], anim: 'hookWhirlDrop', tags: ['overhead', 'bounce', 'armor', 'chain'] });
  const st = { L: 20, M: 23, H: 26 }[b], x = { L: 60, M: 110, H: 160 }[b];
  return m('214' + b, 'Load drop', 'special', '214' + b, S, st, 4, 22,
    [h(st + 1, 4, [x, 0, 90, 150], { L: 1000, M: 1100, H: 1200 }[b], 'overhead', 26, 18, { s: 3, chip: 100, knock: b === 'H' ? 'bounce' : 'down', launch: b === 'H' ? [0, -7] : [2, 5] })],
    { cancel: ['super'], anim: 'hookWhirlDrop', tags: ['overhead', 'chain'], note: `The hook lands ${x} to ${x + 90} cm ahead.` });
};
for (const [g, f] of [['ride', ride], ['lash', lash], ['rise', rise], ['shackle', shackle], ['deck', deck], ['load', load]]) add(...group(g, f));

// ---------- supers ----------
add(m('236236H', 'Every light on the mast', 'super', '236236H', S, 9, 30, 30,
  [h(10, 3, [30, 60, 300, 90], 600, 'mid', 60, 26, { s: 4, chip: 150, juggle: 0, meter: [0, 0], push: [-200, 10] }),
   h(30, 1, [-60, 0, 180, 220], 900, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }),
   h(39, 1, [-60, 0, 180, 220], 2000, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [3, 12], juggle: 0, meter: [0, 0] })],
  { invuln: [[1, 12, 'all']], followOnHit: true, cancel: [], anim: 'superMastFire', tags: ['super', 'long'],
    note: 'The chain lashes out to 330 cm (frame 10). If it catches them, she hauls them up the burning chain, every light on the mast flares, and she brings them down. Blocked, she reels the chain in and is open.' }));
{
  const hits = [];
  for (let i = 0; i < 5; i++) hits.push(h(8 + i * 5, 4, [10, 0, 110, 150], 420, 'mid', 40, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0], push: [-4, 4] }));
  hits.push(h(34, 4, [10, 0, 120, 170], 1500, 'mid', 60, 24, { s: 4, chip: 200, knock: 'hard', launch: [8, 10], juggle: 0, meter: [0, 0] }));
  add(m('214214H', 'Full throttle', 'super', '214214H', S, 7, 31, 30, hits,
    { invuln: [[1, 10, 'all']], armor: [], motion: [[4, 37, 13, 0]], cancel: [], anim: 'superFullThrottle', tags: ['super', 'reversal', 'charge'],
      note: 'The Gull, on fire end to end, runs the opponent the length of the stage, five hits and a wheelie into the wall. Ends at a breakable wall: breaks it.' }));
}

// ---------- trait ----------
add(m('T', 'Hook and tow', 'trait', 'T', S, 13, 2, 24, [], {
  projectile: { spawnAt: 14, speed: 16, life: 18, offset: [40, 120], box: [[-20, -20, 40, 40]], hp: 1,
    hit: h(1, 1, [-20, -20, 40, 40], 200, 'mid', 30, 14, { s: 1, juggle: 1, push: [0, 10] }) },
  cancel: ['special', 'super'], anim: 'traitHookThrow', tags: ['trait', 'pull', 'long'],
  note: 'Throws the hook straight out (up to about 330 cm). If it hits, the chain tows them to 70 cm in front of her over 14 frames, still in hitstun: follow up. If it is blocked, the hook drops and she reels it back.' }));
add(m('2T', 'Stoke the chain', 'trait', '2T', C, 6, 60, 12, [], {
  hold: true, cancel: ['special'], anim: 'traitStoke', tags: ['trait'],
  note: 'Hold: green fire climbs the chain. One fire every 40 frames held, up to 3.' }));

add(vow('Harbour-light vow', { startup: 17, box: [14, 100, 72, 60], anim: 'vowDrydock' }));
add(...throws(['Over the side', 'Slewed round'], ['chainThrowForward', 'chainThrowBack'], { damage: 1300, forward: [11, 6], back: [-8, 6], knockB: 'hard' }));

const b = body(H, 26);
export default {
  id: 'drydock', name: 'Drydock', realName: 'Hanne Solberg', health: 11000,
  body: { height: H, build: 'huge', mass: 1.3, colors: ['#8e3b2a', '#2b2f33', '#3cff9a'] },
  walk: { forward: 3.2, back: 2.7 },
  dash: { forward: [22, 100], back: [26, 80, 6] },
  jump: { prejump: 5, height: 130, frames: 48, forward: 3.6, back: 3.0 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Drowned fire',
    desc: 'Throw the hook to tow your opponent in. Hold down+Trait to stoke green fire up the chain: while it burns, your chain moves leave fire on the floor that bites anyone who stands in it.',
    vars: { fire: 0, stokeT: 1 }, start: { fire: 0, stokeT: 0 }, max: { fire: 3, stokeT: 40 },
    params: { stokeFrames: 40, decayFrames: 300, towTo: 70, towFrames: 14 },
    hits: {
      trail: h(1, 1, [-30, 0, 60, 30], 120, 'low', 18, 12, { s: 0, chip: 0, juggle: 1, push: [0, 0], meter: [10, 0] }),
    },
    rules: {
      trailFrom: ['chain'], trailLife: 90, trailWidth: 60, trailPerMove: 1, maxTrails: 3, trailRehit: 30,
      fireSpend: 'A chain move that leaves a trail spends 1 fire; a landed command grab (63214 any version) or Ride the Gull ([4]6 L/M/H/LM, on hit only) adds 1.',
      _note: 'Trail (trait.hits.trail): a chain-tagged move with fire >= 1 leaves one 60 cm patch of green fire on the floor, centred under the far end of its first hitbox (where the hook strikes); for [4]6 the patch is under her on its last active frame. It hits the opponent only, only while they are on the ground, once on touch and again every trailRehit frames while they stand in it, and lasts trailLife frames. Fire decays by 1 after decayFrames with no fire gained (the timer restarts on any gain). Tow (T on hit): the opponent slides in a straight line to towTo cm in front of her over towFrames frames, ignoring pushback, still in hitstun; a wall stops the slide.',
      bound: { extraHit: { damage: 120, chip: 0, guard: 'low', hitstun: 18, blockstun: 12, hitstop: 5, push: [0, 0], knock: 'none', launch: [0, 0], juggle: 1, meter: [0, 0], strength: 0, box: [[-30, 0, 60, 30]] } },
    },
  },
  tag: { entry: 'dH', assist: '[4]6M' },
  lines: {
    intro: ['Mind the hook, love.', 'Stand clear of the load.', 'Lights are on the mast tonight.', 'You left someone in the water. I can smell it.'],
    win: ["Load's landed. Go home.", 'Nobody gets left behind. Not even you.'],
    versus: {
      meridian: "Get back, Daze! I can't stop it!", redline: 'Turn round, love. Nobody gets on.', ledger: 'You used my girls. Come here.',
      velvet_hammer: 'Coach. Hammer down, eh?', the_regent: "Three hundred years in the water. I'm pulling you out.",
    },
    super: ['Every light on the mast! Hold on!'],
    source: 'docs/story/fighters/drydock.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  "chainFlick": "a short length of burning chain flicked out from the fist",
  "chainLash": "the chain thrown straight out at chest height, green fire along it",
  "chainReturn": "snaps the chain back toward her; the hook catches them on the way",
  "hookHammer": "the hook in her fist brought down like a hammer at chest height",
  "chainSwingWide": "full turn of the shoulders; the burning chain sweeps very wide at waist height",
  "chainRound": "swings the chain round her body once and lets it hit on the way past",
  "chainLow": "crouched, the chain whips out along the floor",
  "chainSweep": "crouched, a long circular chain sweep along the floor, fire trailing",
  "airChainBehind": "in the air, the chain swung out behind her",
  "airChainSpin": "in the air, the chain whirled once round her in a circle",
  "hookUp": "the hook swung straight up over her head on a short chain",
  "hookOverhead": "chain swung over her shoulder; the hook drops on the head of someone ahead",
  "chainTug": "chain thrown and yanked back, twice",
  "bikeCharge": "the Gull, her old shipyard motorbike in green fire, roars in under her; she rides forward and leaves fire behind",
  "chainLashFull": "whole-body throw of the chain at full length, a line of green fire",
  "mastLightRise": "spins the chain straight up over her head inside a column of green mast-fire",
  "chainGrab": "chain thrown out, wraps them, she hauls them in hand over hand and swings them over",
  "chainSlam": "chain slammed into the floor; green fire runs along the floor ahead",
  "hookWhirlDrop": "the hook whirls overhead two turns, then drops onto the floor ahead",
  "superMastFire": "chain lashes out, wraps them, she hauls them high up the burning chain, every mast-light flares, she brings them down",
  "superFullThrottle": "the Gull in full green fire runs them the length of the stage and wheelies into the wall",
  "traitHookThrow": "throws the burning hook straight out; on a catch she reels them in",
  "traitStoke": "braces and draws the chain through her fist; green fire climbs it link by link",
  "vowDrydock": "slow open palm, the hook held back in the other hand with a mast-light flame on it",
  "chainThrowForward": "grabs the collar, swings them round on the chain, lets go forward",
  "chainThrowBack": "grabs, slews round, flings them behind her"
};
