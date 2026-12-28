// League of Justice UI: move list, ladder, endings and lessons (Node, no DOM).
//   - the move list reads both fighter files: every special has its versions and Oath version,
//     inputs read as plain words, the Vow, the super and the shared system moves are there
//   - the ladder path is eight fights with the buildable fighters first, a rival and the Regent
//   - ladder endings parse from docs/story/fighters/<id>.md into lines, actions and a title card
//   - lesson checks count the right events and the runner allocates nothing per frame
// Owner: ui.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { moveList, inputWords, inputChips, parseInput } from '../../src/ui/moves.js';
import { ladderPath, parseEnding, speakerFighter, beatSeconds, sceneBeats, LADDER_LENGTH } from '../../src/ui/story.js';
import { createLessonRunner, compileCheck, SAMPLE_LESSONS } from '../../src/ui/lessons.js';
import { rosterOf } from '../../src/ui/catalog.js';
import * as EV from '../../src/sim/events.js';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('ok ' + name); }
  else { failed++; console.log('FAIL ' + name + (extra ? ' ' + extra : '')); }
}

const rules = JSON.parse(read('data/rules.json'));
const roster = rosterOf(JSON.parse(read('data/roster.json')));
const playable = roster.filter((f) => f.selectable).map((f) => f.id);

// ---------- input words
check('words: quarter circle', inputWords('236L') === 'Down, down-forward, forward, then Light');
check('words: air oath version', inputWords('j.214LM', 'oath') === 'In the air: down, down-back, back, then two attack buttons together');
check('words: command normal', inputWords('6M') === 'Forward + Medium' && inputWords('5H') === 'Heavy');
check('words: hold and buttons together', inputWords('T', 'trait', true) === 'Hold Trait' && inputWords('IX') === 'Interact and Throw together');
check('words: charge', inputWords('[4]6M') === 'Hold back, then forward and Medium');
check('chips: arrows then a pair badge for an Oath input', JSON.stringify(inputChips('623MH', 'oath')) === JSON.stringify([{ k: 'dir', d: 6 }, { k: 'dir', d: 2 }, { k: 'dir', d: 3 }, { k: 'pair' }]));
check('parse: 5L has no direction', parseInput('5L').dirs.length === 0 && parseInput('j.2H').air);

// ---------- move lists from the real files
for (const id of playable) {
  let json;
  try { json = JSON.parse(read('data/fighters/' + id + '.json')); } catch (e) { check('move list: ' + id + ' file reads', false, e.message); continue; }
  const secs = moveList(json, rules);
  const by = Object.fromEntries(secs.map((s) => [s.id, s]));
  const specials = by.specials ? by.specials.entries : [];
  const groups = new Set(json.moves.filter((m) => m.kind === 'special').map((m) => m.group || m.id));
  check('move list: ' + id + ' shows one entry per special', specials.length === groups.size, specials.length + ' vs ' + groups.size);
  const oathMoves = json.moves.filter((m) => m.kind === 'oath').length;
  check('move list: ' + id + ' every Oath version is listed with its special', specials.filter((e) => e.oath).length === oathMoves && specials.every((e) => !e.oath || e.oath.costText === 'Costs 1 bar'));
  check('move list: ' + id + ' super costs all 4 bars', by.super && by.super.entries.length >= 1 && by.super.entries.every((e) => e.costText === 'Costs all 4 bars'));
  check('move list: ' + id + ' has the Vow and the Trait', by.vow && by.vow.entries.length === 1 && by.trait && by.trait.title.includes(json.trait.name));
  check('move list: ' + id + ' system moves name Unbind with its cost', by.system.entries.some((e) => e.name === 'Unbind' && e.costText === 'Costs 2 bars'));
  const every = secs.flatMap((s) => s.entries);
  check('move list: ' + id + ' every entry has words and chips', every.every((e) => e.words && e.chips.length && !/undefined|NaN/.test(e.words)), every.filter((e) => !e.words || !e.chips.length).map((e) => e.id).join(','));
  const listed = new Set(every.flatMap((e) => [e.id, e.oath && e.oath.id, ...e.follow.map((f) => f.id)]).filter(Boolean));
  const far = json.moves.filter((m) => typeof m.closeWithin !== 'number' && json.moves.some((c) => typeof c.closeWithin === 'number' && c.input === m.input && String(c.from) === String(m.from)));
  const missing = json.moves.filter((m) => !listed.has(m.id) && !far.includes(m) && m.kind !== 'special').map((m) => m.id);
  check('move list: ' + id + ' every move is reachable from the list', missing.length === 0, missing.join(','));
}

// ---------- ladder
for (const id of playable) {
  let json = null;
  try { json = JSON.parse(read('data/fighters/' + id + '.json')); } catch (e) { /* no file */ }
  const path = ladderPath(id, roster, json);
  // the Regent's own ladder ends on someone else (story's choice: Ninefold)
  const lastOk = id === 'the_regent' ? path[path.length - 1].id !== 'the_regent' : path[path.length - 1].id === 'the_regent';
  check('ladder: ' + id + ' has ' + LADDER_LENGTH + ' fights, the Regent last', path.length === LADDER_LENGTH && lastOk && path[path.length - 1].role === 'final', path.map((p) => p.id).join(' '));
  check('ladder: ' + id + ' never fights itself and repeats nobody', !path.some((p) => p.id === id) && new Set(path.map((p) => p.id)).size === path.length);
  // the ordinary fights (before the rival and the final): fighters you can play today first, as many as fit
  const tail = path.slice(-2).filter((p) => p.role !== 'fight').map((p) => p.id);
  const fights = path.filter((p) => p.role === 'fight');
  const firstSoon = fights.findIndex((p) => !p.available);
  const canFight = playable.filter((x) => x !== id && !tail.includes(x)).length;
  check('ladder: ' + id + ' fighters that exist come first',
    (firstSoon < 0 || fights.slice(firstSoon).every((p) => !p.available)) &&
    fights.filter((p) => p.available).length === Math.min(canFight, fights.length),
    path.map((p) => (p.available ? '+' : '-') + p.id).join(' '));
  const rivalKeys = Object.keys((json && json.lines && json.lines.versus) || {}).filter((k) => k !== id && k !== 'the_regent');
  check('ladder: ' + id + ' rival comes from its own versus lines', !rivalKeys.length || path[LADDER_LENGTH - 2].id === rivalKeys[0] && path[LADDER_LENGTH - 2].role === 'rival', path[LADDER_LENGTH - 2].id);
  const again = ladderPath(id, roster, json);
  check('ladder: ' + id + ' path is the same every time', JSON.stringify(again) === JSON.stringify(path));
}

// ---------- endings
{
  const e = parseEnding('## Ladder ending (Ilse, fair): "Test"\n\n**ILSE:** One.\n**JUN**: Two.\n**DEV** *(hurriedly)*: Three.\n**BEA & YARA:** *(together)* Four.\n\n*She waits.*\n\n*Title: The end*\n');
  const b = e ? e.beats : [];
  check('ending: all speaker forms parse, with the direction kept apart', e && e.title === 'Test' && b.length === 6 && b[0].speaker === 'Ilse' && b[1].speaker === 'Jun' && b[2].speaker === 'Dev' && b[2].how === 'hurriedly' && b[2].line === 'Three.'
    && b[3].speaker === 'Bea & Yara' && b[3].how === 'together' && b[3].line === 'Four.' && b[4].action === 'She waits.' && b[5].card === 'The end', JSON.stringify(e));
  check('ending: a name the story calls a fighter by (aka) draws them', speakerFighter('Anselm', roster, null) === 'the_regent', speakerFighter('Anselm', roster, null));
  check('ending: a joint speaker draws the scene\'s own fighter when one of them is', speakerFighter('Bea & Yara', roster, null, 'glasswing') === 'glasswing' && speakerFighter('Bea & Yara', roster, null) === 'redline');
}
for (const id of playable) {
  let md = '';
  try { md = read('docs/story/fighters/' + id + '.md'); } catch (e) { /* none */ }
  const e = parseEnding(md);
  check('ending: ' + id + ' parses', e && e.title && e.beats.length >= 5, e ? e.title + ' ' + e.beats.length : 'none');
  if (!e) continue;
  check('ending: ' + id + ' has lines, stage directions and a closing title card', e.beats.some((b) => b.line) && e.beats.some((b) => b.action) && !!e.beats[e.beats.length - 1].card);
  check('ending: ' + id + ' no markdown left in the text', e.beats.every((b) => !/\*\*|^\*|\*$/.test(b.line || b.action || b.card || '')));
  // speakers are names ('Wen', 'Bea & Yara'); the fighter speaks, or (a silent ending) is named in it
  const fr = roster.find((f) => f.id === id) || {};
  const named = [fr.name, String(fr.realName || '').split(/\s+/)[0]].filter(Boolean);
  const speaks = e.beats.some((b) => b.speaker && speakerFighter(b.speaker, roster, null, id) === id);
  const appears = e.beats.some((b) => named.some((nm) => (b.action || b.card || '').includes(nm)));
  check('ending: ' + id + ' speakers are names, the fighter speaks', e.beats.filter((b) => b.speaker).every((b) => /^[A-Z][a-zà-ÿ]+( (&|[A-Z][a-zà-ÿ]+))*( [A-Z][a-zà-ÿ]+)*$/.test(b.speaker)) && (speaks || appears),
    [...new Set(e.beats.filter((b) => b.speaker).map((b) => b.speaker))].join(', '));
  // one sentence is never cut; two or more sentences over 140 characters are split at sentence ends
  check('ending: ' + id + ' long directions are split to fit', e.beats.every((b) => !b.action || b.action.length <= 140 || !/[.!?]\s+\S/.test(b.action)) && e.beats.every((b) => !b.action || b.action.length <= 240));
}
check('ending: timing follows the story format', Math.abs(beatSeconds({ line: 'x'.repeat(20) }) - 2.0) < 1e-9 && beatSeconds({ line: 'Hi' }) === 1.4 && beatSeconds({ card: 'A' }) > 2);
const ch = JSON.parse(read('data/story/chapter01.json'));
const scene = ch.sequence.find((s) => s.type === 'scene');
const sb = sceneBeats(scene, ch.cast);
check('scenes: data/story beats map cast keys to names', sb.length === scene.beats.length && sb.filter((b) => b.line).every((b) => b.speaker && !/^[a-z_]+$/.test(b.speaker)));

// ---------- lessons
const view = { frame: 0, p: [{ x: -1.2, combo: 0, move: '', crouching: false }, { x: 1.2, combo: 0, move: '', crouching: false }] };
const ring = { count: 0, data: new Int32Array(8 * 64) };
const evt = (type, player, c = 0) => { const b = ring.count++ * 8; ring.data[b] = type; ring.data[b + 2] = player; ring.data[b + 5] = c; };
const log = [];
const lesson = {
  id: 't', title: 'Test', steps: [
    { text: 'block', check: { type: 'event', event: 'BLOCK', who: 'dummy', count: 2 } },
    { text: 'special', check: { type: 'event', event: 'MOVE_START', who: 'me', kind: 'special' } },
    { text: 'near', check: { type: 'near', metres: 1 } },
    { text: 'crouch', check: { type: 'hold', state: 'crouching', frames: 10 } },
    { text: 'combo', check: { type: 'combo', hits: 3 } },
    { text: 'hook', check: { type: 'hook', name: 'h' } },
  ] };
let hookN = 0;
const opts = { trainingOption: (k, v) => log.push('opt ' + k), lessonStep: (id, i) => log.push('step ' + i), lessonCheck: (name) => (name === 'h' && ++hookN >= 3) };
let doneCalled = false;
const run = createLessonRunner(lesson, { ctx: opts, onDone: () => { doneCalled = true; } });
run.goto(0);
const tickF = (n = 1, fn) => { for (let i = 0; i < n; i++) { ring.count = 0; if (fn) fn(i); view.frame++; run.update(view, ring); } };
tickF(1, () => evt(EV.BLOCK, 0));
check('lessons: an event by the wrong player does not count', run.count === 0);
tickF(1, () => { evt(EV.BLOCK, 1); evt(EV.BLOCK, 1); });
check('lessons: two blocks finish the step after a short beat', run.count === 2 && run.index === 0);
tickF(46);
check('lessons: then the next step starts', run.index === 1 && log.includes('step 1'));
tickF(1, () => evt(EV.MOVE_START, 0, EV.KIND_NORMAL));
check('lessons: a normal is not a special', run.count === 0);
tickF(1, () => evt(EV.MOVE_START, 0, EV.KIND_SPECIAL));
tickF(46);
check('lessons: a special counts', run.index === 2);
view.p[0].x = 0.5; tickF(47);
check('lessons: near check', run.index === 3);
view.p[0].crouching = true; tickF(5); view.p[0].crouching = false; tickF(1);
check('lessons: letting go resets a hold', run.count === 0 && run.index === 3);
view.p[0].crouching = true; tickF(10); tickF(46); view.p[0].crouching = false;
check('lessons: holding long enough passes', run.index === 4);
view.p[0].combo = 3; tickF(47); view.p[0].combo = 0;
check('lessons: combo check', run.index === 5);
tickF(50);
check('lessons: ctx.lessonCheck hook decides the last step, then the lesson ends', doneCalled && run.done);
check('lessons: compileCheck reads kind names', compileCheck({ type: 'event', event: 'MOVE_START', kind: 'oath' }).kind === EV.KIND_OATH && compileCheck({ type: 'event', event: 'PERFECT_GUARD' }).ev === EV.PERFECT_GUARD);
check('lessons: sample lessons use known events and kinds', SAMPLE_LESSONS.every((L) => L.steps.every((s) => { const c = compileCheck(s.check); return c.code > 0 && (s.check.type !== 'event' || c.ev > 0) && (s.check.kind == null || c.kind >= 0); })));

// allocation: a busy lesson step for 60k frames
const busy = { id: 'b', title: 'b', steps: [{ text: 'x', check: { type: 'event', event: 'PERFECT_GUARD', who: 'me', count: 1000000 } }] };
const r2 = createLessonRunner(busy, { ctx: {} });
r2.goto(0);
function spin(n) { for (let i = 0; i < n; i++) { ring.count = 0; if (i % 7 === 0) evt(EV.PERFECT_GUARD, 0); if (i % 5 === 0) evt(EV.HIT, 1); view.frame++; r2.update(view, ring); } }
spin(60000); spin(60000);
let best = Infinity;
for (let k = 0; k < 3; k++) { if (globalThis.gc) { globalThis.gc(); globalThis.gc(); } const b = process.memoryUsage().heapUsed; spin(60000); best = Math.min(best, process.memoryUsage().heapUsed - b); }
check('lessons: runner update allocates nothing (heap growth ' + (best / 1024).toFixed(1) + ' KB over 60k frames)', best < 16 * 1024);

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
