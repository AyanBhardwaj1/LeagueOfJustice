// Carillon (Yara Monteiro; id glasswing): steeplejack of Orison's bell towers. A small, fast swinger: she throws waxed
// bell-rope lines by hand from two hip reels, each tipped with a brass hand bell that sticks wherever it lands. Swings,
// zips, a ranged line that yanks them up for a juggle, a resin snare on the floor, wall cling. Lines are thrown by hand,
// never from the wrist; rope-coloured, never white strands.
import { h, m, one, group, applyFx } from '../lib.mjs';
import { baseKit, body, throws, vow, S_ as S, C_ as C, A_ as A, CS_ as CS, SP_ as SP } from '../kit.mjs';

const H = 160;
const moves = baseKit({
  h: H, reach: 0.9, spd: -1, lspd: 3, rec: -1, hs: 0, bs: -1, dmg: 0.82,
  names: {
    c5L: 'Quick jab', f5L: 'Reach jab', '5LL': 'Bell tap', '5LLL': 'Tolling hook',
    c5M: "Climber's knee", f5M: 'Steeplejack kick', '5MM': 'Swing heel', '5MMH': 'Upswing',
    c5H: 'Clapper strike', f5H: 'Bell on a line', '5HH': 'Bell coming back',
    '2L': 'Knee-high jab', '2LL': 'Knee-high jab again', '2M': 'Low heel', '2MM': 'Rising knee', '2MH': 'Rope uppercut', '2H': 'Sweep on the line',
    dL: 'Rooftop jab', dM: 'Rooftop knee', dH: 'Swing in',
    'j.L': 'Air heel', 'j.LL': 'Air heel twice', 'j.M': 'Air bell', 'j.MM': 'Air bell twice', 'j.H': 'Two-bell drop', 'j.HH': 'Two-bell drop again',
    'j.2M': 'Stomp down', 'j.4H': 'Back bell', 'j.6M': 'Turning kick',
  },
  anims: { '5LLL': 'bellHook', f5M: 'climberKick', '5MM': 'swingHeel', '5MMH': 'ropeUppercut', c5H: 'clapperStrike', f5H: 'bellLine', '5HH': 'bellLineBack', '2MH': 'ropeUppercut', '2H': 'lineSweep', dH: 'swingIn', 'j.M': 'airBell', 'j.MM': 'airBell', 'j.H': 'airBellDrop', 'j.HH': 'airBellDrop', 'j.4H': 'airBackBell' },
  over: {
    f5H: { f: [10, 4, 20], b: [30, 0.6, 130, 30] },
    '5HH': { b: [20, 0.55, 110, 40] },
    dH: { b: [10, 0.4, 70, 90] },
  },
});
const add = (...a) => moves.push(...a);

// ---------- command normals ----------
add(one('6L', 'Bell flick', 'command', '6L', S, [6, 3, 13], [260, 'high', 13, 11], [30, 110, 100, 26], { s: 0 },
  { cancel: CS, chain: ['6LL'], anim: 'bellFlick', tags: ['poke'], note: 'A bell flicked out on a short line: hits 30 to 130 cm out.' }));
add(one('6LL', 'Flick and catch', 'command', '6L', S, [8, 3, 14], [300, 'mid', 16, 12], [20, 70, 90, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'bellFlick', tags: ['combo'] }));
add(one('4L', 'Bell overhead', 'command', '4L', S, [4, 5, 12], [260, 'high', 13, 11], [-14, 130, 80, 70], { s: 0 },
  { cancel: CS, anim: 'bellOverhead', tags: ['antiair'] }));
add(one('3L', 'Heel tap', 'command', '3L', C, [4, 2, 11], [230, 'low', 12, 10], [16, 0, 60, 18], { s: 0 },
  { cancel: CS, chain: ['3LL'], anim: 'heelTap', tags: ['low', 'fast'] }));
add(one('3LL', 'Heel and up', 'command', '3L', C, [7, 3, 13], [270, 'mid', 15, 11], [12, 50, 56, 50], { s: 0 },
  { chainOnly: true, cancel: SP, anim: 'risingKnee', tags: ['combo'] }));
// a hop with balanced vertical motion: up 8 x 8, down 8 x 8
add(one('6M', 'Leapfrog', 'command', '6M', S, [17, 3, 13], [560, 'overhead', 16, 13], [6, 70, 66, 80], { s: 1 },
  { motion: [[2, 9, 4, 8], [10, 17, 4, -8]], cancel: SP, anim: 'leapfrogKick', tags: ['overhead'] }));
add(m('4M', 'Double clapper', 'command', '4M', S, 5, 9, 13,
  [h(6, 3, [14, 80, 60, 50], 240, 'mid', 14, 11, { s: 0 }), h(11, 3, [14, 76, 64, 50], 290, 'mid', 17, 13, { s: 1 })],
  { cancel: CS, chain: ['4MM'], anim: 'doubleClapper', tags: ['combo'] }));
add(one('4MM', 'Ring out', 'command', '4M', S, [9, 3, 17], [400, 'mid', 20, 12], [14, 70, 70, 50], { s: 1, knock: 'down', launch: [5, 5] },
  { chainOnly: true, cancel: SP, anim: 'bellHook', tags: ['combo', 'ender'] }));
add(one('3M', 'Slide under', 'command', '3M', C, [8, 4, 17], [450, 'low', 17, 13], [10, 0, 90, 20], { s: 1, knock: 'down', launch: [1, 4] },
  { motion: [[1, 14, 7, 0]], cancel: SP, anim: 'slideUnder', tags: ['low', 'knockdown'] }));
// dropkick: a short jump, up 10 x 4, down 10 x 4
add(one('6H', 'Dropkick', 'command', '6H', S, [14, 4, 22], [760, 'mid', 24, 15], [10, 60, 80, 70], { s: 2, knock: 'wallsplat', launch: [8, 3] },
  { motion: [[4, 13, 6, 4], [14, 23, 2, -4]], cancel: SP, anim: 'dropkick', tags: ['wallsplat'] }));
add(one('4H', 'Spire kick', 'command', '4H', S, [8, 5, 20], [700, 'high', 21, 15], [-16, 130, 80, 80], { s: 2, launch: [1, 6] },
  { cancel: CS, chain: ['4HH'], anim: 'spireKick', tags: ['antiair'] }));
add(one('4HH', 'Spire kick higher', 'command', '4H', S, [10, 3, 22], [540, 'high', 25, 14], [-16, 150, 80, 70], { s: 2, knock: 'launch', launch: [1, 9] },
  { chainOnly: true, cancel: SP, anim: 'spireKick', tags: ['antiair', 'launcher'] }));
add(one('3H', 'Rope launch', 'command', '3H', S, [9, 3, 23], [680, 'mid', 29, 14], [8, 60, 56, 100], { s: 2, knock: 'launch', launch: [1, 11] },
  { cancel: SP, anim: 'ropeUppercut', tags: ['launcher'] }));
add(one('1H', 'Low swing', 'command', '1H', C, [13, 4, 24], [740, 'low', 19, 14], [12, 0, 130, 22], { s: 2, knock: 'hard', launch: [2, 2] },
  { motion: [[2, 16, 5, 0]], cancel: ['super'], anim: 'lowSwing', tags: ['low', 'knockdown'] }));
add(one('j.2H', 'Bell drop', 'air', 'j.2H', A, [10, 20, 4], [700, 'overhead', 18, 14], [-10, -50, 70, 50], { s: 2, knock: 'bounce', launch: [0, -6] },
  { motion: [[5, 30, 0, -11]], until: 'land', landing: 11, anim: 'airBellDropDown', tags: ['overhead', 'bounce'] }));
add(one('j.8H', 'Upward clapper', 'air', 'j.8H', A, [7, 5, 14], [600, 'mid', 17, 13], [-20, 60, 80, 60], { s: 2 },
  { landing: 5, anim: 'airUpwardClapper', tags: ['airtoair'] }));

// ---------- specials ----------
// 236: Clapper shot: a bell thrown straight out on its line; it sticks and rings.
const clapper = (b) => {
  if (b === 'O') return m('236LM', 'Clapper shot, oath', 'oath', '236LM', S, 9, 2, 20, [], {
    projectile: { spawnAt: 10, speed: 15, life: 24, offset: [40, 110], box: [[-18, -18, 36, 36]], hp: 1,
      hit: h(1, 1, [-18, -18, 36, 36], 600, 'mid', 26, 16, { s: 3, chip: 50, knock: 'launch', launch: [-5, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'clapperThrow', tags: ['projectile'], note: 'The bell sticks and she yanks them in off their feet: a juggle from range.' });
  return m('236' + b, 'Clapper shot', 'special', '236' + b, S, { L: 10, M: 11, H: 12 }[b], 2, { L: 19, M: 20, H: 21 }[b], [], {
    projectile: { spawnAt: { L: 11, M: 12, H: 13 }[b], speed: 15, life: { L: 10, M: 16, H: 24 }[b], offset: [40, 110], box: [[-16, -16, 32, 32]], hp: 1,
      hit: h(1, 1, [-16, -16, 32, 32], 420, 'mid', 20, 15, { s: 3, chip: 30, push: [10, 14] }) },
    cancel: ['super'], anim: 'clapperThrow', tags: ['projectile'],
    note: `Fast, on a line: reaches about ${{ L: 190, M: 280, H: 400 }[b]} cm, then she reels it in.` });
};
// 214: Zip kick: a bell to the far wall and she zips along the line feet first.
const zip = (b) => {
  if (b === 'O') return m('214LM', 'Zip kick, oath', 'oath', '214LM', S, 8, 14, 18,
    [h(9, 4, [10, 40, 70, 80], 380, 'mid', 20, 16, { s: 3, chip: 40, push: [0, 0] }),
     h(17, 5, [10, 40, 70, 80], 520, 'mid', 26, 16, { s: 3, chip: 50, knock: 'wallsplat', launch: [9, 3] })],
    { invuln: [[1, 8, 'projectile']], motion: [[3, 20, 13, 0]], cancel: ['super'], anim: 'zipKick', tags: ['wallsplat', 'antizone'] });
  const st = { L: 9, M: 11, H: 13 }[b];
  return m('214' + b, 'Zip kick', 'special', '214' + b, S, st, 6, { L: 18, M: 20, H: 22 }[b],
    [h(st + 1, 6, [10, 40, 66, 80], { L: 600, M: 650, H: 700 }[b], 'mid', 20, 14, { s: 3, chip: 50, push: [24, 30], knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [5, 5] : [0, 0] })],
    { motion: [[3, st + 6, { L: 10, M: 12, H: 14 }[b], 0]], cancel: ['super'], anim: 'zipKick', tags: b === 'H' ? ['knockdown'] : ['poke'],
      note: `Zips about ${{ L: 120, M: 170, H: 230 }[b]} cm along a line, feet first.` });
};
// 623: Steeple rise: a line thrown straight up and she is yanked up it, knee first.
const rise = (b) => {
  if (b === 'O') return m('623MH', 'Steeple rise, oath', 'oath', '623MH', S, 3, 14, 31,
    [h(4, 4, [0, 50, 66, 120], 400, 'mid', 30, 18, { s: 3, chip: 40, launch: [1, 6], juggle: 0 }),
     h(11, 6, [0, 100, 70, 130], 600, 'mid', 40, 18, { s: 3, chip: 60, knock: 'launch', launch: [1, 12], juggle: 0 })],
    { invuln: [[1, 12, 'all']], motion: [[4, 15, 1, 9], [16, 27, 0, -9]], followOnHit: true, cancel: ['super'], anim: 'steepleRise', tags: ['reversal', 'antiair', 'launcher'] });
  const st = { L: 3, M: 4, H: 5 }[b];
  return m('623' + b, 'Steeple rise', 'special', '623' + b, S, st, 6, { L: 27, M: 31, H: 35 }[b],
    [h(st + 1, 6, [0, 60, 66, 150], { L: 650, M: 750, H: 850 }[b], 'mid', 32, 18, { s: 3, knock: 'launch', launch: [1, { L: 9, M: 10, H: 11 }[b]], juggle: 2 })],
    { invuln: [[1, { L: 3, M: 5, H: 7 }[b], b === 'L' ? 'strike' : 'all']], motion: [[st + 1, st + 6, 1, 10], [st + 7, st + 12, 0, -10]], cancel: ['super'], anim: 'steepleRise', tags: ['reversal', 'antiair'] });
};
// 22: Pitch snare: a resin-soaked loop left on the floor; whoever steps in is tripped.
const snare = (b) => {
  if (b === 'O') return m('22LM', 'Pitch snare, oath', 'oath', '22LM', S, 12, 2, 18, [], {
    projectile: { spawnAt: 13, speed: 0, life: 300, offset: [130, 0], box: [[-60, 0, 120, 20]], hp: 1, ground: true,
      hit: h(1, 1, [-60, 0, 120, 20], 450, 'low', 24, 14, { s: 3, chip: 0, knock: 'launch', launch: [0, 9], juggle: 1 }) },
    cancel: ['super'], anim: 'snareLay', tags: ['projectile', 'trap', 'low'], note: 'A wide snare 130 cm out that whips them up into the air when it catches.' });
  const x = { L: 70, M: 150, H: 230 }[b];
  return m('22' + b, 'Pitch snare', 'special', '22' + b, S, 13, 2, 18, [], {
    projectile: { spawnAt: 14, speed: 0, life: 240, offset: [x, 0], box: [[-40, 0, 80, 20]], hp: 1, ground: true,
      hit: h(1, 1, [-40, 0, 80, 20], 350, 'low', 22, 12, { s: 3, chip: 0, knock: 'down', launch: [0, 3], juggle: 1 }) },
    cancel: ['super'], anim: 'snareLay', tags: ['projectile', 'trap', 'low'],
    note: `A resin loop laid ${x} cm out: it stays 4 seconds and trips whoever steps in (low, knockdown).` });
};
// j.236: Swing kick: from a jump, a line to the ceiling and she swings down and through, feet first.
const swing = (b) => {
  if (b === 'O') return m('j.236LM', 'Swing kick, oath', 'oath', 'j.236LM', A, 8, 12, 12,
    [h(9, 5, [0, -40, 80, 70], 380, 'overhead', 22, 16, { s: 3, chip: 40, push: [0, 0] }),
     h(15, 5, [0, -20, 80, 70], 500, 'mid', 26, 16, { s: 3, chip: 50, knock: 'down', launch: [6, 6] })],
    { motion: [[2, 10, 9, -5], [11, 19, 9, 5]], landing: 6, cancel: ['super'], anim: 'swingKick', tags: ['air', 'overhead'] });
  return m('j.236' + b, 'Swing kick', 'special', 'j.236' + b, A, 9, 6, 12,
    [h(10, 6, [0, -30, 76, 70], { L: 550, M: 600, H: 650 }[b], 'overhead', 20, 15, { s: 3, chip: 50, knock: b === 'H' ? 'down' : 'none', launch: b === 'H' ? [5, 5] : [0, 0] })],
    { motion: [[2, 9, { L: 6, M: 8, H: 10 }[b], -5], [10, 17, { L: 6, M: 8, H: 10 }[b], 5]], landing: 6, cancel: ['super'], anim: 'swingKick', tags: ['air', 'overhead'],
      note: 'Dips down and swings back up: an overhead from the air that keeps her airborne.' });
};
// 41236: Bell rope toss: a line lassos them from range and she yanks them up into the air.
const lasso = (b) => {
  if (b === 'O') return m('41236LM', 'Bell rope toss, oath', 'oath', '41236LM', S, 10, 3, 34,
    [h(11, 3, [20, 0, 240, 170], 1300, 'throw', 0, 0, { s: 3, knock: 'launch', launch: [0, 13], juggle: 2, meter: [0, 0], stop: 8 })],
    { invuln: [[1, 10, 'projectile']], throw: { frames: 40, release: [0, 13], escape: 0, damageAt: 34 }, cancel: [], anim: 'bellRopeToss', tags: ['commandGrab', 'launcher'] });
  const st = { L: 11, M: 13, H: 15 }[b], rng = { L: 140, M: 190, H: 240 }[b];
  return m('41236' + b, 'Bell rope toss', 'special', '41236' + b, S, st, 3, { L: 32, M: 34, H: 36 }[b],
    [h(st + 1, 3, [20, 0, rng, 170], { L: 900, M: 950, H: 1000 }[b], 'throw', 0, 0, { s: 3, knock: 'launch', launch: [0, 11], juggle: 2, meter: [120, 0], stop: 8 })],
    { throw: { frames: 36, release: [0, 11], escape: 0, damageAt: 30 }, cancel: [], anim: 'bellRopeToss', tags: ['commandGrab', 'launcher'],
      note: `Catches them up to ${rng + 20} cm away and yanks them straight up into the air in front of her: a juggle starts.` });
};
for (const [g, f] of [['clapper', clapper], ['zip', zip], ['rise', rise], ['snare', snare], ['swing', swing], ['lasso', lasso]]) add(...group(g, f));

// ---------- supers ----------
{
  const hits = [h(10, 3, [20, 30, 240, 150], 400, 'mid', 60, 24, { s: 4, chip: 80, juggle: 0, meter: [0, 0] })];
  for (let i = 0; i < 6; i++) hits.push(h(17 + i * 4, 2, [-120, 0, 360, 260], 150 + i * 35, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(44, 2, [-120, 0, 360, 260], 1400, 'unblockable', 80, 0, { s: 4, knock: 'hard', launch: [3, 10], juggle: 0, meter: [0, 0] }));
  add(m('236236H', 'Full peal', 'super', '236236H', S, 9, 37, 28, hits,
    { invuln: [[1, 12, 'all']], followOnHit: true, cancel: [], anim: 'superFullPeal', tags: ['super'],
      note: 'A bell thrown out on a line, up to 260 cm (frame 10). If it sticks: seven lines in seven directions, she swings round them wrapping them like a bell being hung, every turn a different note, then drops them.' }));
}
{
  const hits = [h(16, 4, [-30, -20, 110, 120], 700, 'overhead', 60, 24, { s: 4, chip: 120, juggle: 0, meter: [0, 0] })];
  for (let i = 0; i < 4; i++) hits.push(h(24 + i * 5, 2, [-80, 0, 220, 240], 220 + i * 60, 'unblockable', 60, 0, { s: 4, juggle: 0, meter: [0, 0], push: [0, 0] }));
  hits.push(h(48, 2, [-80, 0, 220, 240], 1400, 'unblockable', 80, 0, { s: 4, knock: 'bounce', launch: [2, -8], juggle: 0, meter: [0, 0] }));
  add(m('214214H', 'Seven spires', 'super', '214214H', S, 15, 35, 26, hits,
    { invuln: [[1, 18, 'all']], motion: [[2, 8, 10, 16], [9, 15, 6, -16]], followOnHit: true, cancel: [], anim: 'superSevenSpires', tags: ['super', 'overhead'],
      note: 'She zips up out of sight and drops on them from above (an overhead, frame 16). If it hits: four swings between the spires, then down onto them.' }));
}

// ---------- trait ----------
// T: swing out. A line to the ceiling and she swings forward in an arc (up 11 x 8, down 11 x 8), kicking at the bottom.
add(m('T', 'Swing out', 'trait', 'T', S, 4, 22, 8,
  [h(17, 8, [0, -20, 70, 70], 450, 'mid', 20, 14, { s: 1, chip: 0, push: [20, 24] })],
  { motion: [[4, 14, 9, 8], [15, 25, 8, -8]], cancel: ['special', 'super'], anim: 'traitSwingOut', tags: ['trait', 'movement'],
    note: 'Throws a line up and swings forward about 190 cm, 88 cm off the floor at the top; a kick on the way down.' }));
add(m('j.T', 'Zip up', 'trait', 'j.T', A, 3, 12, 6, [], {
  motion: [[3, 14, 5, 9]], landing: 4, cancel: [], anim: 'traitZipUp', tags: ['trait', 'movement'],
  note: 'In the air: a line to the ceiling and she zips up and forward (60 cm across, 108 cm up), then falls as normal. Once per jump.' }));
add(m('2T', 'Pitch line', 'trait', '2T', C, 11, 2, 20, [], {
  projectile: { spawnAt: 12, speed: 11, life: 30, offset: [40, 60], box: [[-16, -16, 32, 32]], hp: 1,
    hit: h(1, 1, [-16, -16, 32, 32], 200, 'mid', 16, 12, { s: 3, chip: 0, juggle: 1, meter: [30, 0] }) },
  requires: { var: 'pitchCd', max: 0 }, cancel: [], anim: 'traitPitchLine', tags: ['trait', 'projectile'],
  note: 'A resin-soaked line: on hit it sticks to them and they are slowed (walk, dash and jump at 70%) for 120 frames.' }));

add(vow('Steeple vow', { startup: 14, box: [10, 80, 60, 60], anim: 'vowCarillon' }));
add(...throws(['Going up', 'Rope burn'], ['lineThrowForward', 'lineThrowBack'], { damage: 1100, forward: [8, 8], back: [-8, 7] }));

const ROPE = '#c8a25a';
applyFx(moves, [
  [/^236236H$/, [{ name: 'stickyLine', color: ROPE, to: 'target' }, { name: 'swingLine', color: ROPE, life: 0.4 }], null],
  [/^214214H$/, [{ name: 'zipLine', color: ROPE }, { name: 'swingLine', color: ROPE }], null],
  [/^236/, { name: 'stickyLine', color: ROPE, to: 'target' }, { name: 'bell', color: '#e0b04a', size: 1 }],
  [/^214/, { name: 'zipLine', color: ROPE }, null],
  [/^623/, { name: 'grappleLine', color: ROPE, to: 'ceiling' }, null],
  [/^j\.236/, { name: 'swingLine', color: ROPE }, null],
  [/^41236/, { name: 'stickyLine', color: ROPE, to: 'target' }, null],
  [/^22/, null, { name: 'snare', color: '#6a4a20', size: 1 }],
  [/^T$/, { name: 'swingLine', color: ROPE }, null],
  [/^j\.T$/, { name: 'zipLine', color: ROPE, to: 'ceiling' }, null],
  [/^2T$/, { name: 'stickyLine', color: '#7a5a28', to: 'target' }, { name: 'snare', color: '#7a5a28', size: 1 }],
  [/^dH$/, { name: 'swingLine', color: ROPE }, null],
]);

const b = body(H, 19);
export default {
  id: 'glasswing', name: 'Carillon', realName: 'Yara Monteiro', health: 9800,
  body: { height: H, build: 'compact', mass: 0.82, colors: ['#3e8c7a', '#c8a25a', '#e0b04a'] },
  walk: { forward: 4.3, back: 3.9 },
  dash: { forward: [15, 120], back: [17, 110, 6] },
  jump: { prejump: 3, height: 165, frames: 40, forward: 4.9, back: 4.3 },
  hurt: b.hurt, push: b.push,
  moves,
  trait: {
    name: 'Bell-rope',
    desc: 'Trait swings you forward on a line, kicking on the way down. In the air, Trait zips you up. Down+Trait throws a resin line that slows them. Hold toward a wall in the air to cling to it, and jump off it.',
    vars: { zipUsed: 0, pitchCd: 1, clingT: 2 }, start: { zipUsed: 0, pitchCd: 0, clingT: 0 }, max: { zipUsed: 1, pitchCd: 180, clingT: 90 },
    params: { slowPercent: 70, slowFrames: 120, pitchCooldown: 180, clingMax: 90, clingReach: 40, wallJump: [6, 11] },
    rules: {
      zipOncePerJump: true,
      _note: 'j.T needs zipUsed 0 and sets it to 1; landing resets it. 2T sets pitchCd to pitchCooldown when thrown (counts down 1 a frame). A 2T hit slows the opponent: their walk, dash and jump speeds at slowPercent% for slowFrames. Wall cling: in the air, within clingReach cm of a stage wall and holding toward it, she sticks for up to clingMax frames (clingT), sliding down 1 cm a frame; up or up-away jumps off with wallJump [vx, vy] away from the wall. While clinging she can use air normals and j.236.',
    },
  },
  tag: { entry: 'dH', assist: '214M' },
  lines: {
    intro: ["Mind your head. I'm up here.", 'Hang on, swinging in!', "Orison's highest, at your service.", "Don't look down. I never do."],
    win: ['Rung out!', 'Hang about. Oh. You are.'],
    versus: {
      staccato: "You've got weapons and he's on the floor.", redline: 'First one on the train.', tin_prophet: 'Go back down. When he lands, I ring it.',
      mirrorjack: "Oh, he's good.", the_regent: "I'll ring for you when you've earned it.",
    },
    super: ['Full peal!'],
    source: 'docs/story/fighters/glasswing.md',
  },
};

// One-line motion for each of this fighter's own clips (docs/combat.md section 22 has the shared ones).
export const animNotes = {
  bellHook: 'A hook punch with a brass hand bell gripped in the fist; it rings on contact.',
  climberKick: 'Long front kick with a soft climbing boot, body leaning back, arms out for balance.',
  swingHeel: 'Spins on the lead foot and swings the rear heel round at waist height.',
  ropeUppercut: 'Crouches and drives up with a rope wrapped round the fist, rising onto her toes.',
  clapperStrike: 'Short overhead strike swinging a bell on a hand-length of rope, like ringing a hand bell hard.',
  bellLine: 'Throws a bell out on a long line with an underhand flick, then snaps it back; reach far in front.',
  bellLineBack: 'Snaps the line back so the bell swings round and strikes again on its way home.',
  lineSweep: 'Crouches and whips a line along the floor in an arc at ankle height.',
  swingIn: 'Comes in on a swinging line from above and behind, feet first, landing in a crouch.',
  airBell: 'In the air, a bell on a short line swung out in front at chest height.',
  airBellDrop: 'In the air, two bells swung down together in front of her.',
  airBackBell: 'In the air, a bell swung behind her on a short line, looking back over the shoulder.',
  bellFlick: 'A quick underhand flick of a bell on a short line straight forward, wrist only.',
  bellOverhead: 'Whips a bell up in an arc over her head on a short line.',
  heelTap: 'Tiny low kick at the shin with the heel, almost a stamp.',
  leapfrogKick: 'Small hop forward, both knees tucked, landing with a double stamp of the heels in front.',
  doubleClapper: 'Two fast hits with bells gripped in each fist: lead then rear.',
  slideUnder: 'Drops into a baseball slide forward, one leg out, low to the floor.',
  dropkick: 'A short running jump and a two-footed dropkick at chest height, landing on her back and rolling up.',
  spireKick: 'A straight-up kick high over her head, body leaning back, one hand on the floor.',
  lowSwing: 'Throws a line up, swings low and fast across the floor feet first, and lets go.',
  airBellDropDown: 'In the air, holds both bells together over her head and comes straight down with them.',
  airUpwardClapper: 'In the air, a bell swung straight up over her head on a short line.',
  clapperThrow: 'Pulls a bell off the hip reel and throws it overhand on its line; the reel spins out and back.',
  zipKick: 'Throws a bell ahead to the far wall, gets yanked along the line feet first, kick extended.',
  steepleRise: 'Throws a line straight up, is yanked up it with one knee raised; lets go at the top and drops.',
  snareLay: 'Kneels and flicks a resin-darkened rope loop along the floor ahead; it lies flat.',
  swingKick: 'In the air, throws a line up and ahead, swings down and through in a low arc, both feet forward.',
  bellRopeToss: 'Swings a bell on a long line round her head once at shoulder height, casts it at them; on a catch, braces and yanks them straight up.',
  superFullPeal: 'Throws seven lines in seven directions in quick succession, then swings round and round the opponent wrapping them; ties a knot and swings up to sit on the top line.',
  superSevenSpires: 'Zips straight up off screen; drops back down feet first onto them; then swings from spire to spire across the screen four times, striking each pass.',
  traitSwingOut: 'Throws a line up and ahead to the ceiling and swings forward in a big arc, legs together; kicks at the bottom and lets go.',
  traitZipUp: 'In the air, throws a line straight up and is pulled up it fast, then lets go.',
  traitPitchLine: 'Crouched, flicks a short line forward from the hip; the tip drips dark resin.',
  vowCarillon: 'Stands still, rings a hand bell once held high, then steps in with a slow palm strike.',
  lineThrowForward: 'Grabs them, loops a line round their waist, throws the bell up to the ceiling and hauls them up; lets go and they drop.',
  lineThrowBack: 'Grabs, ducks under their arm, wraps a line round them and spins them out behind her.',
};
