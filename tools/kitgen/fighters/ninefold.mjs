// Ninefold (Ravi Sethi): psychic. Setup: telekinetic throws and holds at a distance, a hanging still point,
// a step through parallax, and a mind echo that repeats his specials nine beats late. Weak normals, strong specials.
import { h, m, one, group } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 185;
const moves = baseKit({
  h: H, reach: 1.04, spd: 0, lspd: 4, rec: 1, hs: 0, bs: 1, dmg: 0.88,
  names: {
    c5L: 'Short push', f5L: 'Fingertip push', '5LL': 'Second push', '5LLL': 'Mind shove',
    c5M: 'Close drift', f5M: 'Reaching drift', '5MM': 'Drift again', '5MMH': 'Lift off',
    c5H: 'Held palm', f5H: 'Orbiting plate', '5HH': 'Plate comes round',
    '2L': 'Low tap', '2LL': 'Low tap twice', '2M': 'Sliding push', '2MM': 'Rising drift', '2MH': 'Upward lift', '2H': 'Floor sweep',
    dL: 'Glide in', dM: 'Drifting knee', dH: 'Pushed ahead',
    'j.L': 'Floating knee', 'j.LL': 'Floating knee twice', 'j.M': 'Still elbow', 'j.MM': 'Still push', 'j.H': 'Pressing palm', 'j.HH': 'Pressing down',
    'j.2M': 'Sinking knee', 'j.4H': 'Behind you, sorry', 'j.6M': 'Orbit spin',
  },
  anims: { f5L: 'tkFlick', f5M: 'tkPush', '5MMH': 'tkLift', c5H: 'tkPalm', f5H: 'tkPlateSwing', '5HH': 'tkPlateReturn', '2M': 'tkLowPush', '2H': 'tkFloorSweep', dH: 'tkShove', 'j.6M': 'airOrbit' },
  over: {
    f5L: { b: [18, 0.68, 70, 18] },
    f5M: { f: [8, 3, 15], b: [24, 0.58, 96, 24] },
    f5H: { f: [12, 4, 21], b: [26, 0.5, 120, 44] },
    '2H': { b: [20, 0, 116, 22] },
    c5M: { chain: ['5MM', 'c5H', 'f5H', '2H', '3H', '4M'] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Two-finger flick', 'command', '6L', S, [8, 2, 12], [330, 'high', 15, 12], [24, 128, 92, 16], { s: 0 },
  { cancel: CS, chain: ['6LL'], anim: 'tkFlick', tags: ['poke'] }));
add(one('6LL', 'Flick and drop', 'command', '6L', S, [9, 2, 14], [330, 'mid', 17, 12], [24, 100, 92, 30], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'tkFlickDown', tags: ['combo'] }));
add(one('4L', 'Raised hand', 'command', '4L', S, [6, 4, 12], [310, 'high', 15, 11], [-6, 150, 70, 70], { s: 0 },
  { cancel: CS, anim: 'tkPalmUp', tags: ['antiair'] }));
add(one('3L', 'Ankle nudge', 'command', '3L', C, [6, 2, 11], [260, 'low', 13, 10], [18, 0, 66, 20], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'lowKick', tags: ['low'] }));
add(one('3LL', 'Nudge and lift', 'command', '3L', C, [8, 3, 13], [310, 'mid', 16, 11], [14, 60, 60, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'tkLift', tags: ['combo'] }));
add(one('6M', 'Falling plate', 'command', '6M', S, [20, 3, 14], [640, 'overhead', 18, 14], [30, 90, 80, 100], { s: 1 },
  { cancel: SP, anim: 'tkPlateDrop', tags: ['overhead'], note: 'A survey plate drops out of the air onto their head; he does not move.' }));
add(m('4M', 'Push and pull', 'command', '4M', S, 7, 9, 15,
  [h(8, 3, [20, 100, 80, 30], 280, 'mid', 15, 12, { s: 0 }), h(13, 3, [20, 94, 80, 30], 330, 'mid', 18, 14, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'tkPushPull', tags: ['combo'] }));
add(one('4MM', 'Let go', 'command', '4M', S, [9, 3, 18], [430, 'mid', 22, 12], [16, 90, 76, 40], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'tkRelease', tags: ['combo', 'ender'] }));
add(one('3M', 'Drift low', 'command', '3M', C, [10, 3, 18], [500, 'low', 20, 14], [28, 0, 120, 18], { s: 1 },
  { cancel: SP, anim: 'tkLowPush', tags: ['low', 'poke'] }));
add(one('6H', 'Plate shove', 'command', '6H', S, [16, 3, 21], [940, 'mid', 26, 16], [30, 70, 90, 80], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { cancel: ['chain', 'special', 'super'], chain: ['6HH'], anim: 'tkPlateRam', tags: ['wallsplat'], note: "Shoves a floating plate into them at arm's length; he stays put." }));
add(one('6HH', 'Plate folds over', 'command', '6H', S, [12, 4, 22], [660, 'mid', 26, 14], [16, 60, 90, 60], { s: 2, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: ['super'], anim: 'tkPlateSwing', tags: ['ender'] }));
add(one('4H', 'Up and away', 'command', '4H', S, [10, 5, 21], [800, 'high', 22, 16], [-10, 140, 96, 80], { s: 2, launch: [1, 6] },
  { cancel: CS, chain: ['4HH'], anim: 'tkPalmUp', tags: ['antiair'] }));
add(one('4HH', 'Further up', 'command', '4H', S, [11, 3, 24], [620, 'high', 26, 14], [-10, 150, 96, 80], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'tkLift', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Levity', 'command', '3H', S, [11, 3, 25], [740, 'mid', 30, 15], [10, 70, 64, 110], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'tkLift', tags: ['launcher'] }));
add(one('1H', 'Floor pulled away', 'command', '1H', C, [16, 4, 27], [840, 'low', 20, 14], [14, 0, 132, 20], { s: 2, knock: 'hard', launch: [2, 2] },
  { cancel: ['super'], anim: 'tkFloorSweep', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Dropped weight', 'air', 'j.2H', A, [12, 20, 4], [780, 'overhead', 20, 14], [-4, -50, 56, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[6, 30, 0, -10]], until: 'land', landing: 14, anim: 'airDropWeight', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Overhead orbit', 'air', 'j.8H', A, [9, 5, 15], [680, 'mid', 19, 14], [-24, 60, 104, 54], { s: 2 },
  { landing: 6, anim: 'airOrbit', tags: ['airtoair'] }));

// ---------- specials ----------
// 236: Survey plate, a telekinetic throw. L slow (to walk behind), H fast.
const plate = (b) => b === 'O'
  ? m('236LM', 'Survey plate, oath', 'oath', '236LM', S, 11, 2, 20, [], {
    projectile: { spawnAt: 12, speed: 11, life: 70, offset: [50, 115], box: [[-34, -20, 68, 40]], hp: 2, count: 2, spread: [0, -1.5],
      hit: h(1, 1, [-34, -20, 68, 40], 450, 'mid', 26, 18, { s: 3, chip: 50, knock: 'launch', launch: [2, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'tkHurl', tags: ['projectile'], note: 'Two plates: one straight at chest height, one dipping toward knee height as it flies (55 cm up at 40 frames).' })
  : m('236' + b, 'Survey plate', 'special', '236' + b, S, { L: 12, M: 13, H: 14 }[b], 2, { L: 20, M: 21, H: 22 }[b], [], {
    projectile: { spawnAt: { L: 13, M: 14, H: 15 }[b], speed: { L: 5, M: 8.5, H: 12 }[b], life: 90, offset: [50, 115], box: [[-34, -20, 68, 40]], hp: 1,
      hit: h(1, 1, [-34, -20, 68, 40], 600, 'mid', 24, 18, { s: 3, chip: 60 }) },
    cancel: ['super'], anim: 'tkHurl', tags: ['projectile'] });
// 214: Far hold, a grip that closes at a fixed distance and lifts.
const hold = (b) => {
  const dist = { L: 140, M: 220, H: 300, O: 220 }[b];
  if (b === 'O') return m('214LM', 'Far hold, oath', 'oath', '214LM', S, 13, 2, 22, [], {
    projectile: { spawnAt: 14, speed: 0, life: 12, offset: [dist, 0], box: [[-50, 0, 100, 170]], hp: 9, hitsMax: 2, hitEvery: 6,
      hit: h(1, 1, [-50, 0, 100, 170], 450, 'mid', 30, 18, { s: 3, chip: 50, knock: 'launch', launch: [0, 10], juggle: 1 }) },
    cancel: ['super'], anim: 'tkGrip', tags: ['projectile', 'zone', 'launcher'], note: 'Closes twice, at 220 cm.' });
  const st = { L: 14, M: 16, H: 18 }[b];
  return m('214' + b, 'Far hold', 'special', '214' + b, S, st, 2, 22, [], {
    projectile: { spawnAt: st + 1, speed: 0, life: 6, offset: [dist, 0], box: [[-44, 0, 88, 160]], hp: 9,
      hit: h(1, 1, [-44, 0, 88, 160], 650, 'mid', 26, 16, { s: 3, chip: 60, knock: 'launch', launch: [0, 8], juggle: 1 }) },
    cancel: ['super'], anim: 'tkGrip', tags: ['projectile', 'zone', 'launcher'], note: `The grip closes ${dist} cm ahead of him, wherever they are; jumps over it are safe.` });
};
// 623: Foresight, he saw it coming. Reversal burst.
const foresight = (b) => {
  if (b === 'O') return m('623MH', 'Foresight, oath', 'oath', '623MH', S, 4, 12, 32,
    [h(5, 4, [-50, 0, 130, 180], 500, 'mid', 30, 18, { s: 3, launch: [3, 6], juggle: 0, chip: 50, push: [30, 40] }),
     h(12, 4, [-60, 0, 150, 200], 650, 'mid', 40, 18, { s: 3, knock: 'launch', launch: [4, 10], juggle: 0, chip: 70 })],
    { invuln: [[1, 12, 'all']], followOnHit: true, cancel: ['super'], anim: 'foresightBurst', tags: ['reversal', 'launcher'] });
  const st = { L: 5, M: 6, H: 7 }[b];
  return m('623' + b, 'Foresight', 'special', '623' + b, S, st, 5, { L: 30, M: 33, H: 36 }[b],
    [h(st + 1, 5, [-50, 0, 130, 180], { L: 650, M: 750, H: 850 }[b], 'mid', 32, 18, { s: 3, knock: 'launch', launch: [4, { L: 7, M: 8, H: 9 }[b]], juggle: 2, push: [36, 46] })],
    { invuln: [[1, { L: 5, M: 6, H: 7 }[b], b === 'L' ? 'strike' : 'all']], cancel: ['super'], anim: 'foresightBurst', tags: ['reversal'] });
};
// 22: Still point, a knot of held air that hangs and waits.
const still = (b) => {
  if (b === 'O') return m('22LM', 'Still point, oath', 'oath', '22LM', S, 12, 2, 18, [], {
    projectile: { spawnAt: 13, speed: 0, life: 240, offset: [160, 40], box: [[-30, 0, 60, 140]], hp: 2, hitsMax: 2, hitEvery: 10,
      hit: h(1, 1, [-30, 0, 60, 140], 400, 'mid', 30, 18, { s: 3, chip: 40, knock: 'launch', launch: [0, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'tkStill', tags: ['projectile', 'trap'], note: 'A tall still point 160 cm ahead; it lasts 4 seconds and hits twice.' });
  const off = { L: 80, M: 160, H: 240 }[b];
  return m('22' + b, 'Still point', 'special', '22' + b, S, 14, 2, 18, [], {
    projectile: { spawnAt: 15, speed: 0, life: 180, offset: [off, 90], box: [[-26, -26, 52, 52]], hp: 1,
      hit: h(1, 1, [-26, -26, 52, 52], 500, 'mid', 20, 16, { s: 3, chip: 50 }) },
    cancel: ['super'], anim: 'tkStill', tags: ['projectile', 'trap'], note: `Hangs ${off} cm ahead at chest height for 3 seconds; the first thing that touches it is held.` });
};
// 421: Parallax step: he is never quite where you saw him.
const step = (b) => {
  if (b === 'O') return m('421LM', 'Parallax step, oath', 'oath', '421LM', S, 14, 6, 18,
    [h(15, 3, [6, 0, 60, 60], 400, 'low', 20, 14, { s: 3, chip: 40 }), h(18, 3, [6, 80, 60, 70], 500, 'overhead', 30, 18, { s: 3, chip: 50, knock: 'bounce', launch: [0, -6] })],
    { invuln: [[1, 12, 'all']], motion: [[5, 9, 30, 0]], cancel: ['super'], anim: 'parallaxStep', tags: ['teleport', 'mixup', 'bounce'], note: 'Steps out right beside them: a low, then an overhead.' });
  if (b === 'L') return m('421L', 'Parallax step', 'special', '421L', S, 14, 3, 18,
    [h(15, 3, [10, 80, 66, 60], 500, 'mid', 20, 14, { s: 3, chip: 50, push: [20, 24] })],
    { invuln: [[1, 10, 'all']], motion: [[5, 9, -32, 0]], cancel: ['super'], anim: 'parallaxStep', tags: ['teleport', 'escape'], note: 'Reappears 160 cm back with a palm.' });
  if (b === 'M') return m('421M', 'Parallax step', 'special', '421M', S, 14, 3, 20,
    [h(15, 3, [6, 0, 64, 40], 550, 'low', 20, 14, { s: 3, chip: 50 })],
    { invuln: [[1, 10, 'all']], motion: [[5, 9, 30, 0]], cancel: ['super'], anim: 'parallaxStep', tags: ['teleport', 'low'], note: 'Reappears 150 cm forward, low.' });
  return m('421H', 'Parallax step', 'special', '421H', S, 21, 4, 20,
    [h(22, 4, [-20, -10, 90, 110], 650, 'overhead', 22, 16, { s: 3, chip: 60 })],
    { invuln: [[1, 12, 'all']], motion: [[5, 8, 8, 24], [9, 24, 1, -6]], cancel: ['super'], anim: 'parallaxDrop', tags: ['teleport', 'overhead'], note: 'Vanishes upward and drops on them from just in front: an overhead.' });
};
// 41236: Drawn in, a long pull at the floor.
const drawn = (b) => {
  if (b === 'O') return m('41236LM', 'Drawn in, oath', 'oath', '41236LM', S, 12, 6, 22,
    [h(13, 3, [30, 0, 300, 60], 350, 'low', 22, 16, { s: 3, chip: 40, push: [-120, 0] }), h(17, 2, [10, 60, 90, 90], 550, 'mid', 30, 18, { s: 3, chip: 60, knock: 'launch', launch: [1, 10], juggle: 1 })],
    { followOnHit: true, cancel: ['super'], anim: 'tkDrawIn', tags: ['pull', 'launcher'], note: 'Drags them in from up to 330 cm, then lifts them.' });
  const reach = { L: 200, M: 270, H: 340 }[b];
  return m('41236' + b, 'Drawn in', 'special', '41236' + b, S, { L: 13, M: 15, H: 17 }[b], 3, 24,
    [h({ L: 14, M: 16, H: 18 }[b], 3, [30, 0, reach, 50], 450, 'low', 26, 14, { s: 3, chip: 40, push: [-(reach - 60), 10] })],
    { cancel: ['super'], anim: 'tkDrawIn', tags: ['pull', 'low', 'long'], note: `Pulls them across the floor from up to ${reach + 30} cm to his feet (negative pushback).` });
};
for (const [g, f] of [['plate', plate], ['hold', hold], ['foresight', foresight], ['still', still], ['step', step], ['drawn', drawn]]) add(...group(g, f));

// ---------- supers ----------
{
  const hits = [];
  for (let i = 0; i < 6; i++) hits.push(h(10 + i * 4, 3, [20, 40, 560, 120], 380, 'mid', 40, 24, { s: 4, chip: 70, juggle: 0, meter: [0, 0], push: [2, 4] }));
  hits.push(h(36, 4, [20, 0, 560, 200], 1300, 'mid', 60, 24, { s: 4, chip: 180, knock: 'hard', launch: [6, 11], juggle: 0, meter: [0, 0] }));
  add(m('236236H', 'The ninth beat', 'super', '236236H', S, 9, 31, 34, hits,
    { invuln: [[1, 12, 'all']], cancel: [], anim: 'superNinthBeat', tags: ['super', 'reversal', 'fullscreen'],
      note: 'Overload: all nine moments at once. White-gold fire pours out of him across the stage six times, then bursts. Super flash 40 frames before frame 1.' }));
}
{
  const hits = [h(8, 3, [10, 60, 80, 90], 500, 'mid', 60, 26, { s: 4, chip: 120, juggle: 0, meter: [0, 0] })];
  for (let i = 0; i < 8; i++) hits.push(h(12 + i * 4, 2, [-60, 0, 180, 200], i < 7 ? 250 : 1300, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0], knock: i < 7 ? 'none' : 'hard', launch: i < 7 ? [0, 0] : [4, 10] }));
  add(m('214214H', 'Nine moments', 'super', '214214H', S, 7, 34, 24, hits,
    { invuln: [[1, 10, 'all']], followOnHit: true, cancel: [], anim: 'superNineMoments', tags: ['super', 'reversal'],
      note: 'A short palm (frame 8). If it hits, eight echoes of him step out of the air one after another and strike, the ninth knocks them down. Blocked, nothing follows and it is very unsafe.' }));
}

// ---------- trait ----------
add(m('T', 'Leave an echo', 'trait', 'T', S, 10, 1, 12, [], {
  cancel: [], anim: 'traitEcho', tags: ['trait', 'setup'],
  note: 'A see-through echo of him stays where he stands for 5 seconds. Each special he starts while it stands is repeated by the echo, from its own spot, nine beats (36 frames) later, at half damage. Pressing T again moves it.' }));
add(m('2T', 'Catch up', 'trait', '2T', C, 4, 1, 14, [], {
  requires: { var: 'echo', min: 1, spend: 1 }, invuln: [[1, 10, 'all']], cancel: ['special'], anim: 'traitCatchUp', tags: ['trait', 'teleport'],
  note: 'He swaps places with his echo and the echo ends. Cancel into a special on arrival.' }));

add(vow('Nine-beat vow', { startup: 15, box: [14, 100, 70, 60], anim: 'vowNinefold' }));
add(...throws(['Lift and drop', 'Turned round'], ['tkThrowLift', 'tkThrowBehind'], { damage: 1100, forward: [10, 7], back: [-9, 6] }));

const b = body(H, 21);
export default {
  id: 'ninefold', name: 'Ninefold', realName: 'Ravi Sethi', health: 9800,
  body: { height: H, build: 'slim', mass: 0.95, colors: ['#8b8d91', '#2f3136', '#f3d27a'] },
  walk: { forward: 3.7, back: 3.5 },
  dash: { forward: [20, 100], back: [20, 120, 9] },
  jump: { prejump: 4, height: 150, frames: 46, forward: 4.2, back: 4.0 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Mind echo',
    desc: 'Leave a see-through echo of yourself. Every special you do while it stands, it does again nine beats later from where it stands. Down+Trait swaps you with it.',
    vars: { echo: 0, echoT: 1 }, start: { echo: 0, echoT: 0 }, max: { echo: 1, echoT: 300 },
    params: { echoLife: 300, delay: 36, copyPercent: 50, cooldown: 60 },
    rules: {
      copies: ['special', 'oath'], notSupers: true, oneEcho: true, echoHurtbox: false,
      _note: 'The echo has no hurtbox: it cannot be hit, only outlived. Its copy uses the same move data from the echo position and facing, damage and chip at copyPercent, no meter.',
      bound: { bestMovePercent: 50 },
    },
  },
  tag: { entry: 'dH', assist: '214M' },
  lines: {
    intro: ["I've already seen this. Nine beats ago.", "Don't think so loudly.", "Hold still. I'm thinking.", 'Everything here is lighter than you think.'],
    win: ["I knew. I'm sorry. I knew.", 'Nine beats. You were never going to catch up.'],
    versus: {
      tangent: 'Noor. Please. I can hear you deciding.', meridian: "I know what you'll say. Say it anyway.", ninefold: 'Put it down, Ravi. Put it down.',
      paper_tiger: 'You made the plates. I believed them.', the_regent: 'Three years I heard you, and called it maths.',
    },
    super: ['All nine at once!'],
    source: 'docs/story/fighters/ninefold.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  "tkFlick": "two fingers flick forward from the chest; the air in front of him ripples out to arm length",
  "tkPush": "open palm pushed straight out, no step; a pane of rippling air shoves forward",
  "tkLift": "palm turned up and raised from the hip to above the head; the target rises with it",
  "tkPalm": "short heavy palm at chest height, the air in front of it dents inward",
  "tkPlateSwing": "hand sweeps wide; a floating survey plate swings round in front of him at chest height",
  "tkPlateReturn": "backhand the other way; the plate swings back across",
  "tkLowPush": "crouched, palm pushed out low along the floor; dust skids ahead",
  "tkFloorSweep": "crouched, arm swept wide and low; the floor dust whips round in an arc",
  "tkShove": "glides forward, both palms thrust out; a wall of air shoves ahead of him",
  "airOrbit": "in the air, one hand circles; small debris orbits him once",
  "tkFlickDown": "second flick, fingers pointed downward; the ripple drops onto their head",
  "tkPalmUp": "standing, palm snapped straight up above his head to catch a jumper",
  "tkPlateDrop": "he looks up and lowers one hand; a plate falls from above onto the space ahead",
  "tkPushPull": "pushes out, then closes the hand and draws it back, two pulses",
  "tkRelease": "opens the hand and turns away; whatever he held is flung off",
  "tkPlateRam": "arm thrust forward; a floating plate rams ahead of him at arm length",
  "airDropWeight": "in the air, both hands pressed down; he drops like a stone",
  "tkHurl": "reaches back as a plate lifts beside him, then throws it with a sweep of the arm",
  "tkGrip": "arm out, fingers close slowly into a fist; a grip of air closes far ahead",
  "foresightBurst": "eyes shut, hands spread; a white-gold burst of force flares round him",
  "tkStill": "two fingers pointed ahead; a small knot of still, shimmering air hangs where he points",
  "parallaxStep": "he fades into three offset copies and steps out of the air somewhere else, then strikes",
  "parallaxDrop": "fades, reappears high and ahead, drops with both palms down",
  "tkDrawIn": "crouched, hand reaches out along the floor and drags back; the floor slides toward him",
  "superNinthBeat": "hands lowered, every watch on his sleeve chimes; white-gold fire pours out across the stage in waves",
  "superNineMoments": "a short palm, then eight see-through copies of him step out of the air one after another and strike",
  "traitEcho": "touches a watch on his sleeve; a see-through copy of him stays where he stood",
  "traitCatchUp": "blinks out and is standing where his echo was; the echo is gone",
  "vowNinefold": "slow open palm toward their chest, nine watch faces ticking in the air around the hand",
  "tkThrowLift": "grabs the collar, lifts them with his mind above head height, drops them ahead",
  "tkThrowBehind": "grabs, they float up and drift over his head, dropped behind him"
};
