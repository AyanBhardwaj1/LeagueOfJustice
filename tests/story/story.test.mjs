// Story data checks (owner: story).
// Validates data/roster.json and every data/story/chapterNN.json against docs/story/format.md.
// Prints "ok <name>" / "FAIL <name> ..." and a last line "N passed, M failed".

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function check(name, problems) {
  if (problems.length === 0) { passed++; console.log('ok ' + name); }
  else { failed++; console.log('FAIL ' + name + ' :: ' + problems.slice(0, 8).join(' | ') + (problems.length > 8 ? ' | +' + (problems.length - 8) + ' more' : '')); }
}
function readJson(rel) { return JSON.parse(readFileSync(join(root, rel), 'utf8')); }

// ---------- roster ----------
let roster = null;
{
  const p = [];
  try { roster = readJson('data/roster.json'); } catch (e) { p.push('cannot parse: ' + e.message); }
  check('roster parses', p);
}
if (roster) {
  const F = roster.fighters || [];
  const cityIds = new Set((roster.cities || []).map((c) => c.id));
  const stageIds = new Set((roster.stages || []).map((s) => s.id));
  check('roster has 24 fighters, 9 cities, 12 stages', [
    ...(F.length !== 24 ? ['fighters: ' + F.length] : []),
    ...(cityIds.size !== 9 ? ['cities: ' + cityIds.size] : []),
    ...(stageIds.size !== 12 ? ['stages: ' + stageIds.size] : []),
  ]);
  const p = [];
  const seen = new Set();
  const statuses = new Set(['playable', 'greybox', 'planned']);
  for (const f of F) {
    if (!/^[a-z][a-z0-9_]*$/.test(f.id || '')) p.push('bad id ' + f.id);
    if (seen.has(f.id)) p.push('duplicate id ' + f.id);
    seen.add(f.id);
    for (const k of ['name', 'role', 'style']) if (typeof f[k] !== 'string' || !f[k]) p.push(f.id + ' missing ' + k);
    if (!(f.realName === null || typeof f.realName === 'string')) p.push(f.id + ' realName');
    if (!(Number.isInteger(f.height) && f.height >= 140 && f.height <= 230)) p.push(f.id + ' height ' + f.height);
    if (!(f.age === null || (Number.isInteger(f.age) && f.age > 0))) p.push(f.id + ' age ' + f.age);
    if (!(f.city === null || cityIds.has(f.city))) p.push(f.id + ' city ' + f.city);
    if (!stageIds.has(f.stage)) p.push(f.id + ' stage ' + f.stage);
    if (!statuses.has(f.status)) p.push(f.id + ' status ' + f.status);
  }
  check('roster fighter fields', p);
  const hs = F.map((f) => f.height);
  check('roster heights span 140 to 230', [
    ...(Math.min(...hs) !== 140 ? ['min ' + Math.min(...hs)] : []),
    ...(Math.max(...hs) !== 230 ? ['max ' + Math.max(...hs)] : []),
  ]);
  const p2 = [];
  for (const s of roster.stages || []) {
    if (!(s.city === null || cityIds.has(s.city))) p2.push(s.id + ' city ' + s.city);
    if (typeof s.name !== 'string' || s.name[0] !== s.name[0].toUpperCase()) p2.push(s.id + ' name');
    // sentence case: no capital after the first word, except "Regent's"
    const rest = (s.name || '').split(' ').slice(1).filter((w) => w !== "Regent's");
    if (rest.some((w) => /^[A-Z]/.test(w))) p2.push(s.id + ' not sentence case: ' + s.name);
  }
  check('roster stages', p2);
}

// ---------- chapters ----------
const EXPRESSIONS = new Set('neutral calm determined grim angry furious afraid terrified sad crying surprised confused sheepish grinning laughing smug tender tired pained effort triumphant contempt empty fond'.split(' '));
const SHOTS = new Set('wide med close ecu ots 2shot low high insert underwater pov track fight'.split(' '));
const MOVES = new Set('static push-in pull-out track orbit crane-up crane-down tilt-up tilt-down handheld snap slow'.split(' '));
const PROPS = new Set('strand hand sleeve writ moons sky rope gloves cutter note plates'.split(' '));
const VOICES = new Set('normal shout whisper radio muffled sung echo offscreen'.split(' '));
const EXTRAS = new Set('man woman child crowd voice'.split(' '));

function cameraProblems(cam, cast, where) {
  const out = [];
  if (typeof cam !== 'string' || !cam.trim()) return [where + ' camera not a string'];
  const parts = cam.trim().split(/\s+/);
  const [shot, subj] = parts[0].split(':');
  if (!SHOTS.has(shot)) out.push(where + ' camera shot "' + shot + '"');
  if (subj) for (const s of subj.split(',')) if (!PROPS.has(s) && !cast[s]) out.push(where + ' camera subject "' + s + '"');
  for (const m of parts.slice(1)) if (!MOVES.has(m)) out.push(where + ' camera move "' + m + '"');
  return out;
}

let files = [];
try { files = readdirSync(join(root, 'data/story')).filter((n) => /^chapter\d\d\.json$/.test(n)).sort(); } catch { /* none */ }
check('at least one chapter file', files.length ? [] : ['no data/story/chapterNN.json']);

for (const file of files) {
  const tag = 'story ' + file;
  let ch;
  try { ch = readJson('data/story/' + file); } catch (e) { check(tag + ' parses', ['cannot parse: ' + e.message]); continue; }
  check(tag + ' parses', []);
  const fighterIds = new Set(roster ? roster.fighters.map((f) => f.id) : []);
  const stageIds = new Set(roster ? roster.stages.map((s) => s.id) : []);
  const cityIds = new Set(roster ? roster.cities.map((c) => c.id) : []);

  const head = [];
  if (ch.format !== 'loj-story') head.push('format');
  if (ch.version !== 1) head.push('version');
  if (!Number.isInteger(ch.chapter)) head.push('chapter');
  if (ch.id !== file.replace('.json', '')) head.push('id ' + ch.id);
  if (!fighterIds.has(ch.playAs)) head.push('playAs ' + ch.playAs);
  if (!(ch.city === null || cityIds.has(ch.city))) head.push('city ' + ch.city);
  for (const k of ['title', 'summary', 'complete']) if (typeof ch[k] !== 'string' || !ch[k]) head.push(k);
  if (!Array.isArray(ch.sequence) || !ch.sequence.length) head.push('sequence');
  check(tag + ' header', head);

  const cast = ch.cast || {};
  const cp = [];
  for (const [k, c] of Object.entries(cast)) {
    if (!/^[a-z][a-z0-9_]*$/.test(k)) cp.push('cast key ' + k);
    if (typeof c.name !== 'string' || !c.name) cp.push(k + ' name');
    if (c.fighter !== null && !fighterIds.has(c.fighter)) cp.push(k + ' fighter ' + c.fighter);
    if (c.fighter === null && !EXTRAS.has(c.extra)) cp.push(k + ' extra ' + c.extra);
  }
  check(tag + ' cast', cp);

  const ids = new Set();
  const bp = [];
  const fp = [];
  const seq = ch.sequence || [];
  for (let i = 0; i < seq.length; i++) {
    const it = seq[i];
    const w = (it.type || '?') + ' ' + it.id;
    const key = it.type + ':' + it.id;
    if (ids.has(key)) bp.push('duplicate ' + key);
    ids.add(key);
    if (it.type === 'scene') {
      if (!stageIds.has(it.stage)) bp.push(w + ' stage ' + it.stage);
      if (it.area !== 1 && it.area !== 2) bp.push(w + ' area');
      if (it.sky !== undefined && !(Array.isArray(it.sky) && it.sky.length === 9 && it.sky.every((v) => v >= 0 && v <= 1))) bp.push(w + ' sky');
      if (!Array.isArray(it.beats) || !it.beats.length) { bp.push(w + ' no beats'); continue; }
      for (let j = 0; j < it.beats.length; j++) {
        const b = it.beats[j];
        const bw = w + ' beat ' + (j + 1);
        const kinds = ['line', 'action', 'card'].filter((k) => typeof b[k] === 'string');
        if (kinds.length !== 1 && !(kinds.length === 2 && kinds.includes('line') && kinds.includes('action'))) bp.push(bw + ' must be one of line/action/card');
        if (typeof b.line === 'string') {
          if (!b.id || !b.id.startsWith(it.id + '.')) bp.push(bw + ' line id ' + b.id);
          if (ids.has('line:' + b.id)) bp.push('duplicate line id ' + b.id);
          ids.add('line:' + b.id);
          if (!cast[b.speaker]) bp.push(bw + ' speaker ' + b.speaker);
          if (b.line.length > 140) bp.push(bw + ' line too long (' + b.line.length + ')');
        }
        if (b.voice !== undefined && !VOICES.has(b.voice)) bp.push(bw + ' voice ' + b.voice);
        if (b.expression !== undefined && !EXPRESSIONS.has(b.expression)) bp.push(bw + ' expression ' + b.expression);
        if (b.camera !== undefined) bp.push(...cameraProblems(b.camera, cast, bw));
        for (const obj of ['place', 'anim']) if (b[obj] !== undefined) for (const k of Object.keys(b[obj])) if (!cast[k]) bp.push(bw + ' ' + obj + ' key ' + k);
        if (b.place) for (const [k, v] of Object.entries(b.place)) if (!(Array.isArray(v) && v.length === 2 && Number.isFinite(v[0]) && (v[1] === 1 || v[1] === -1))) bp.push(bw + ' place ' + k);
        if (b.cut) {
          if (b.cut.stage !== undefined && !stageIds.has(b.cut.stage)) bp.push(bw + ' cut stage ' + b.cut.stage);
          if (b.cut.area !== undefined && b.cut.area !== 1 && b.cut.area !== 2) bp.push(bw + ' cut area');
        }
        if (b.sky !== undefined && !(Array.isArray(b.sky) && b.sky.length === 9)) bp.push(bw + ' sky');
        if (b.duration !== undefined && !(b.duration > 0 && b.duration < 30)) bp.push(bw + ' duration');
      }
    } else if (it.type === 'fight') {
      for (const k of ['p1', 'p2']) if (!fighterIds.has(it[k])) fp.push(w + ' ' + k + ' ' + it[k]);
      if (!stageIds.has(it.stage)) fp.push(w + ' stage ' + it.stage);
      if (it.area !== 1 && it.area !== 2) fp.push(w + ' area');
      if (it.cpuLevel !== undefined && !(Number.isInteger(it.cpuLevel) && it.cpuLevel >= 1 && it.cpuLevel <= 6)) fp.push(w + ' cpuLevel');
      if (it.p1 !== ch.playAs) fp.push(w + ' p1 is not playAs');
      // the scene right before a fight must end on the fight camera with both fighters placed
      const prev = seq[i - 1];
      if (!prev || prev.type !== 'scene') fp.push(w + ' has no lead-in scene');
      else {
        const last = prev.beats[prev.beats.length - 1] || {};
        if (last.camera !== 'fight') fp.push(w + ' lead-in does not end on camera "fight"');
        const placed = new Set(Object.keys(last.place || {}).map((k) => cast[k] && cast[k].fighter));
        if (!placed.has(it.p1) || !placed.has(it.p2)) fp.push(w + ' lead-in does not place both fighters');
        const stageNow = (prev.beats.reduce((s, b) => (b.cut && b.cut.stage) || s, prev.stage));
        const areaNow = (prev.beats.reduce((a, b) => (b.cut && b.cut.area) || a, prev.area));
        if (stageNow !== it.stage || areaNow !== it.area) fp.push(w + ' lead-in ends on ' + stageNow + '/' + areaNow);
      }
    } else bp.push('unknown item type ' + it.type);
  }
  check(tag + ' scenes and beats', bp);
  check(tag + ' fights lead straight in', fp);
  check(tag + ' ends on a scene', seq.length && seq[seq.length - 1].type === 'scene' ? [] : ['last item is not a scene']);
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
