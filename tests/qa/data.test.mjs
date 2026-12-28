// Fighter data checks against docs/CONTRACT.md section 4 (owner: qa; data owner: combat).
//   node tests/qa/data.test.mjs
// - every data/fighters/*.json has the shape section 4 describes
// - every move's onHit / onBlock equals what its numbers give
//     advantage = stun - (total - at), at = first frame of the move's last hit,
//     total = startup + active + recovery (hitstop freezes both sides, so it cancels out)
// - no two fighters share a move set (or special / super names)
// - roster.json lists every fighter file and every greybox/playable fighter has a file
// - no well-known names from other games or comics (originality rule, a cheap net only)
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createReport, loadFighterJson, loadRules, readJson, ROOT, importIfPresent, errText } from './lib.mjs';
import { parseInput } from './notation.mjs';

const R = createReport();

const KINDS = ['normal', 'command', 'special', 'oath', 'super', 'throw', 'trait', 'vow', 'air'];
const FROM = ['stand', 'crouch', 'air', 'dash', 'any'];
const GUARDS = ['high', 'low', 'mid', 'overhead', 'unblockable', 'throw'];
const KNOCKS = ['none', 'down', 'hard', 'launch', 'wallsplat', 'bounce', 'spin'];
const INVULN = ['strike', 'throw', 'all', 'projectile'];
const CANCELS = ['chain', 'special', 'oath', 'super', 'trait', 'jump', 'dash', 'throw', 'vow'];
const BUILDS = null; // contract gives "broad" as an example only

const isInt = (v) => Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isBox = (b) => Array.isArray(b) && b.length === 4 && b.every(isNum) && b[2] > 0 && b[3] > 0;
const isBoxList = (l) => Array.isArray(l) && l.length > 0 && l.every(isBox);

// Agreed with combat (tools/framedata.mjs): ground moves stun - (total - at); air moves (from air)
// stun - landing (landing = move.landing, else rules.movement.landingRecoveryAfterAirAttack, else 4);
// projectile moves at = projectile.spawnAt with the projectile's hit; followOnHit moves use the
// first hit for onBlock and the last hit for onHit. Knockdowns (onHit) are only checked against the tool.
let LANDING = 4;
function derive(move, hit, stun, at) {
  if (Array.isArray(move.from) && move.from.includes('air')) return stun - (isInt(move.landing) ? move.landing : LANDING);
  const total = move.startup + move.active + move.recovery;
  return stun - (total - at);
}

function checkFighter(file, f, problems) {
  const p = (s) => problems.push(s);
  const id = file.replace(/^.*\//, '').replace(/\.json$/, '');
  if (f.id !== id) p(`id "${f.id}" does not match file name "${id}"`);
  if (!isStr(f.name)) p('name missing');
  if (!isInt(f.health) || f.health <= 0) p(`health ${f.health} is not a positive integer`);
  const b = f.body || {};
  if (!isNum(b.height) || b.height < 100 || b.height > 300) p(`body.height ${b.height} cm is not plausible`);
  if (!isStr(b.build)) p('body.build missing');
  if (!isNum(b.mass) || b.mass <= 0) p(`body.mass ${b.mass}`);
  if (!Array.isArray(b.colors) || !b.colors.length || !b.colors.every((c) => /^#[0-9a-fA-F]{6}$/.test(c))) p('body.colors must be "#rrggbb" strings');
  const w = f.walk || {};
  if (!isNum(w.forward) || w.forward <= 0 || !isNum(w.back) || w.back <= 0) p('walk.forward / walk.back must be positive cm per frame');
  const d = f.dash || {};
  if (!Array.isArray(d.forward) || d.forward.length !== 2 || !d.forward.every(isNum) || d.forward[0] <= 0) p('dash.forward must be [frames, distanceCm]');
  if (!Array.isArray(d.back) || d.back.length !== 3 || !d.back.every(isNum) || d.back[0] <= 0) p('dash.back must be [frames, distanceCm, invulnFrames]');
  else if (d.back[2] > d.back[0]) p('dash.back invulnerable for longer than the dash');
  const j = f.jump || {};
  for (const k of ['prejump', 'height', 'frames', 'forward', 'back']) if (!isNum(j[k]) || j[k] < 0) p(`jump.${k} missing or negative`);
  if (isNum(j.frames) && j.frames <= 0) p('jump.frames must be positive');
  const hurt = f.hurt || {};
  for (const k of ['stand', 'crouch', 'air']) {
    if (!isBoxList(hurt[k])) p(`hurt.${k} must be a list of [x,y,w,h] with w,h > 0`);
    else if (hurt[k].length > 16) p(`hurt.${k} has ${hurt[k].length} boxes; the view holds 16`);
  }
  const push = f.push || {};
  for (const k of ['stand', 'crouch', 'air']) if (!isBox(push[k])) p(`push.${k} must be one [x,y,w,h]`);
  if (!f.trait || !isStr(f.trait.name) || !isStr(f.trait.desc)) p('trait.name / trait.desc missing');
  else if (f.trait.vars !== undefined) {
    const v = Object.values(f.trait.vars || {});
    if (!v.every((x) => isInt(x) && x >= 0 && x < 16)) p('trait.vars indexes must be integers 0..15 (view trait is Int32Array(16))');
    if (new Set(v).size !== v.length) p('trait.vars share an index');
  }
  const lines = f.lines || {};
  for (const k of ['intro', 'win']) if (!Array.isArray(lines[k]) || !lines[k].length || !lines[k].every(isStr)) p(`lines.${k} must be a non-empty list of lines`);
  if (!Array.isArray(f.moves) || !f.moves.length) { p('moves missing'); return; }
}

// notes collected while checking one fighter (reset per fighter)
let emptyChain = [], pulls = [];

function checkMove(f, m, problems, adv) {
  const where = `${f.id} ${m && m.id}`;
  const p = (s) => problems.push(`${where}: ${s}`);
  if (!m || typeof m !== 'object') { problems.push(`${f.id}: a move is not an object`); return; }
  if (!isStr(m.id)) p('id missing');
  if (!isStr(m.name)) p('name missing');
  if (!KINDS.includes(m.kind)) p(`kind "${m.kind}" is not one of ${KINDS.join('|')}`);
  const inp = parseInput(m.input);
  if (inp.error) p(inp.error);
  if (!Array.isArray(m.from) || !m.from.length || !m.from.every((x) => FROM.includes(x))) p(`from ${JSON.stringify(m.from)} must use ${FROM.join('|')}`);
  for (const k of ['startup', 'active', 'recovery']) if (!isInt(m[k]) || m[k] < 0) p(`${k} ${m[k]} is not a whole number`);
  if (isInt(m.startup) && m.startup < 1) p('startup must be at least 1 (first active frame is startup+1)');
  if (isInt(m.active) && m.active < 1 && !m.projectile) p('active must be at least 1');
  const total = m.startup + m.active + m.recovery;
  if (!inp.error) {
    const air = inp.air;
    if (air !== (Array.isArray(m.from) && m.from.includes('air'))) p(`input "${m.input}" ${air ? 'is' : 'is not'} an air input but from is ${JSON.stringify(m.from)}`);
    if (m.kind === 'oath' && !inp.pair) p(`oath move input "${m.input}" has no button pair`);
    if (m.kind === 'throw' && !inp.buttons.includes('X')) p(`throw input "${m.input}" has no X`);
    if (m.kind === 'trait' && !inp.buttons.includes('T')) p(`trait move input "${m.input}" has no T`);
    if (m.kind === 'special' && !inp.motion && !inp.charge) p(`special "${m.input}" has no motion`);
    if (m.kind === 'normal' && (inp.motion || inp.charge || inp.dir === 4 || inp.dir === 6)) p(`normal "${m.input}" looks like a ${inp.motion ? 'special' : 'command normal'}`);
  }
  if (!isInt(m.cost) || m.cost < 0 || m.cost > 4000) p(`cost ${m.cost} must be 0..4000`);
  if (m.kind === 'oath' && m.cost !== 1000) p(`oath move costs ${m.cost}, contract says 1 bar (1000)`);
  if (m.kind === 'super' && m.cost !== 4000) p(`super costs ${m.cost}, plan says 4 bars (4000)`);
  if (m.kind !== 'oath' && m.kind !== 'super' && m.kind !== 'vow' && m.cost > 0 && !/oath|super|vow/i.test(m.id)) {
    // allowed (e.g. a trait spender) but worth seeing
  }
  for (const c of m.cancel || []) if (!CANCELS.includes(c)) p(`cancel "${c}" is not one of ${CANCELS.join('|')}`);
  if (m.cancel && !Array.isArray(m.cancel)) p('cancel must be a list');
  if ((m.cancel || []).includes('chain') && !(Array.isArray(m.chain) && m.chain.length)) emptyChain.push(`${m.id}`);
  if (m.chain && !Array.isArray(m.chain)) p('chain must be a list');
  for (const [k, list, n] of [['motion', m.motion, 4], ['invuln', m.invuln, 3], ['armor', m.armor, 3]]) {
    if (list == null) continue;
    if (!Array.isArray(list)) { p(`${k} must be a list`); continue; }
    for (const e of list) {
      if (!Array.isArray(e) || e.length !== n) { p(`${k} entry ${JSON.stringify(e)} must have ${n} fields`); continue; }
      if (!isInt(e[0]) || !isInt(e[1]) || e[0] < 1 || e[1] < e[0]) p(`${k} ${JSON.stringify(e)}: frames must be 1 <= from <= to`);
      else if (isInt(total) && e[1] > total + 60) p(`${k} ${JSON.stringify(e)} runs past the move (total ${total})`);
      if (k === 'motion' && !(isNum(e[2]) && isNum(e[3]))) p(`motion ${JSON.stringify(e)}: vx, vy must be numbers`);
      if (k === 'invuln' && !INVULN.includes(e[2])) p(`invuln type "${e[2]}" must be ${INVULN.join('|')}`);
      if (k === 'armor' && !(isInt(e[2]) && e[2] > 0)) p(`armor ${JSON.stringify(e)}: hits absorbed must be a positive whole number`);
    }
  }
  const hits = m.hits || [];
  if (!Array.isArray(hits)) { p('hits must be a list'); return; }
  if (!hits.length && !m.projectile && m.kind !== 'vow' && m.kind !== 'trait') p('no hits and no projectile');
  for (let i = 0; i < hits.length; i++) checkHit(m, hits[i], i, p, total, false);
  if (m.projectile != null) {
    const pr = m.projectile;
    if (typeof pr !== 'object') p('projectile must be null or an object');
    else {
      if (!isInt(pr.spawnAt) || pr.spawnAt < 1 || (isInt(total) && pr.spawnAt > total)) p(`projectile.spawnAt ${pr.spawnAt} outside the move`);
      if (!isNum(pr.speed)) p('projectile.speed missing');
      if (!isInt(pr.life) || pr.life <= 0) p('projectile.life must be a positive whole number');
      if (!isBoxList(pr.box)) p('projectile.box must be a list of [x,y,w,h]');
      if (!isInt(pr.hp) || pr.hp < 1) p('projectile.hp must be >= 1');
      if (pr.fake === true && !pr.hit) { /* a dud that only looks like a projectile: no hit by design */ }
      else if (!pr.hit || typeof pr.hit !== 'object') p('projectile.hit missing');
      else checkHit(m, pr.hit, 'projectile', p, total, true);
    }
  }
  if (m.kind === 'throw' || hits.some((h) => h.guard === 'throw')) {
    const t = m.throw;
    if (!t || !isInt(t.frames) || t.frames <= 0 || !Array.isArray(t.release) || t.release.length !== 2 || !t.release.every(isNum) || !isInt(t.escape) || t.escape < 0) p('throw needs "throw": { frames, release: [vx, vy], escape }');
    if (m.kind === 'throw' && !hits.every((h) => h.guard === 'throw')) p('throw move has a hit whose guard is not "throw"');
  }
  if (!isStr(m.anim)) p('anim clip id missing');

  // ---- onHit / onBlock against the numbers
  let lastHit, firstHit, atHit, atBlock;
  if (m.projectile && m.projectile.hit && isInt(m.projectile.spawnAt)) {
    lastHit = firstHit = m.projectile.hit; atHit = atBlock = m.projectile.spawnAt;
  } else if (hits.length) {
    lastHit = hits.reduce((a, h) => (isInt(h.at) && h.at > a.at ? h : a), hits[0]);
    firstHit = m.followOnHit ? hits.reduce((a, h) => (isInt(h.at) && h.at < a.at ? h : a), hits[0]) : lastHit;
    atHit = lastHit.at; atBlock = firstHit.at;
  } else return;
  if (!isInt(atHit) || !isInt(atBlock)) return;
  const how = (at) => (Array.isArray(m.from) && m.from.includes('air') ? `landing ${isInt(m.landing) ? m.landing : LANDING}` : `(total ${total} - at ${at})`);
  const throwMove = lastHit.guard === 'throw';
  const knock = lastHit.knock && lastHit.knock !== 'none';
  if (!throwMove && !knock) {
    const want = derive(m, lastHit, Math.max(1, lastHit.hitstun), atHit); // a hitstun-0 hit still costs the hit frame (sim and framedata.mjs)
    adv.count++;
    if (!isNum(m.onHit)) p(`onHit is ${JSON.stringify(m.onHit)}, the numbers give ${want}`);
    else if (m.onHit !== want) p(`onHit ${m.onHit} but hitstun ${lastHit.hitstun} - ${how(atHit)} = ${want}`);
  } else if (m.onHit !== undefined && m.onHit !== null && !isNum(m.onHit) && typeof m.onHit !== 'string') p('onHit must be a number, a string such as "KD", or null');
  if (!throwMove && firstHit.guard !== 'unblockable') {
    const want = derive(m, firstHit, firstHit.blockstun, atBlock);
    adv.count++;
    if (!isNum(m.onBlock)) p(`onBlock is ${JSON.stringify(m.onBlock)}, the numbers give ${want}`);
    else if (m.onBlock !== want) p(`onBlock ${m.onBlock} but blockstun ${firstHit.blockstun} - ${how(atBlock)} = ${want}`);
  } else if (m.onBlock !== null && m.onBlock !== undefined) p(`onBlock ${m.onBlock} on a move that cannot be blocked (contract: null)`);
}

function checkHit(m, h, i, p, total, projectile) {
  const w = `hit ${i}`;
  if (!h || typeof h !== 'object') { p(`${w} is not an object`); return; }
  if (!projectile) {
    if (!isInt(h.at) || !isInt(h.len) || h.at < 1 || h.len < 1) p(`${w}: at/len must be whole numbers >= 1`);
    else {
      const first = m.startup + 1, lastActive = m.startup + m.active;
      if (h.at < first || h.at + h.len - 1 > lastActive) p(`${w}: live on frames ${h.at}..${h.at + h.len - 1}, active frames are ${first}..${lastActive}`);
    }
    if (!isBoxList(h.box)) p(`${w}: box must be a list of [x,y,w,h] with w,h > 0`);
    else if (h.box.length > 8) p(`${w}: ${h.box.length} boxes; the view holds 8`);
  }
  if (!isInt(h.damage) || h.damage < 0) p(`${w}: damage ${h.damage}`);
  else if (h.damage > 5000) p(`${w}: damage ${h.damage} is more than half a health bar`);
  if (!isInt(h.chip) || h.chip < 0) p(`${w}: chip ${h.chip}`);
  else if (isInt(h.damage) && h.chip > h.damage) p(`${w}: chip ${h.chip} is more than damage ${h.damage}`);
  if (!GUARDS.includes(h.guard)) p(`${w}: guard "${h.guard}" must be ${GUARDS.join('|')}`);
  for (const k of ['hitstun', 'blockstun']) if (!isInt(h[k]) || h[k] < 0) p(`${w}: ${k} ${h[k]}`);
  if (!isInt(h.hitstop) || h.hitstop < 4 || h.hitstop > 14) p(`${w}: hitstop ${h.hitstop} outside 4..14`);
  // a negative push pulls the defender in (kiln's void, drydock's hooks): allowed, listed in the notes
  if (!Array.isArray(h.push) || h.push.length !== 2 || !h.push.every((x) => isNum(x) && x >= -400 && x <= 400)) p(`${w}: push must be [onHit, onBlock] cm (-400..400)`);
  else if (h.push.some((x) => x < 0)) pulls.push(`${m.id} ${w}`);
  if (!KNOCKS.includes(h.knock)) p(`${w}: knock "${h.knock}" must be ${KNOCKS.join('|')}`);
  if (!Array.isArray(h.launch) || h.launch.length !== 2 || !h.launch.every(isNum)) p(`${w}: launch must be [vx, vy]`);
  else if (h.knock === 'launch' && !(h.launch[1] > 0)) p(`${w}: knock is launch but launch vy is ${h.launch[1]}`);
  if (!isInt(h.juggle) || h.juggle < 0) p(`${w}: juggle ${h.juggle}`);
  if (!Array.isArray(h.meter) || h.meter.length !== 2 || !h.meter.every((x) => isInt(x) && x >= 0)) p(`${w}: meter must be [onHit, onBlock] whole numbers`);
  if (!isInt(h.strength) || h.strength < 0 || h.strength > 4) p(`${w}: strength ${h.strength} must be 0..4`);
}

// ---- originality: names that a stranger would recognise from elsewhere -------------
const DENY = [
  'superman', 'batman', 'wonder woman', 'spider-man', 'spiderman', 'hulk', 'wolverine', 'iron man', 'captain america', 'thor',
  'deadpool', 'aquaman', 'green lantern', 'black panther', 'joker', 'harley', 'catwoman', 'magneto', 'cyclops', 'storm shadow',
  'ryu', 'chun-li', 'chun li', 'guile', 'zangief', 'dhalsim', 'blanka', 'akuma', 'bison', 'sagat', 'cammy',
  'scorpion', 'sub-zero', 'subzero', 'raiden', 'liu kang', 'kitana', 'goro', 'kazuya', 'heihachi', 'jin kazama',
  'hadouken', 'hadoken', 'shoryuken', 'tatsumaki', 'sonic boom', 'kamehameha', 'rasengan', 'fatality', 'get over here', 'spinning bird kick',
  'yoga fire', 'kryptonite', 'gotham', 'metropolis', 'wakanda', 'asgard', 'avengers', 'x-men', 'mutant', 'vibranium', 'adamantium',
  'shazam', 'kal-el', 'bruce wayne', 'clark kent', 'peter parker', 'tony stark', 'diana prince', 'darkseid', 'thanos', 'venom',
];
function originality(f) {
  const texts = [f.name, f.trait && f.trait.name, f.trait && f.trait.desc, ...(f.lines ? [...(f.lines.intro || []), ...(f.lines.win || [])] : []), ...(f.moves || []).map((m) => m && m.name)];
  const hits = [];
  for (const t of texts) {
    if (typeof t !== 'string') continue;
    const low = t.toLowerCase();
    for (const d of DENY) if (new RegExp(`(^|[^a-z])${d.replace(/[-]/g, '\\-')}([^a-z]|$)`).test(low)) hits.push(`"${t}" contains "${d}"`);
  }
  return hits;
}

// ---------------------------------------------------------------------------------
const fighters = (() => {
  try { return loadFighterJson(); } catch (e) { R.fail('fighter files parse as JSON', errText(e)); return []; }
})();

try {
  const r0 = loadRules();
  const v = r0 && r0.movement && r0.movement.landingRecoveryAfterAirAttack;
  if (isInt(v)) LANDING = v;
} catch { /* reported below */ }
if (!fighters.length) {
  R.skip('fighter data', 'data/fighters/*.json not present yet');
} else {
  R.ok(`fighter files parse as JSON (${fighters.length})`);
  const advCount = { count: 0 };
  for (const { file, json: f } of fighters) {
    const shape = [];
    checkFighter(file, f, shape);
    R.check(!shape.length, `${file} matches contract section 4`, () => shape.join('; '));
    if (!Array.isArray(f.moves)) continue;
    const ids = new Map();
    for (const m of f.moves) if (m && m.id) ids.set(m.id, (ids.get(m.id) || 0) + 1);
    const dup = [...ids].filter(([, n]) => n > 1).map(([k]) => k);
    R.check(!dup.length, `${f.id}: move ids are unique (${f.moves.length} moves)`, () => `repeated: ${dup.join(', ')}`);
    // chainOnly moves (target-combo follow-ups) share their button with the starter on purpose;
    // a close/far pair shares it too when exactly one of them has closeWithin.
    const inputs = new Map();
    for (const m of f.moves) if (m && m.input && !m.chainOnly) {
      const key = `${m.input}@${(m.from || []).slice().sort().join(',')}`;
      inputs.set(key, [...(inputs.get(key) || []), m]);
    }
    // two moves on one input are fine when the distance decides (exactly one has closeWithin) or when their
    // trait requirements cannot both hold (stance 0 vs stance 1)
    const range = (m) => { const r = m.requires; return r && r.var ? [r.var, r.min ?? -Infinity, r.max ?? Infinity] : null; };
    const apart = (a, b) => { const x = range(a), y = range(b); return !!(x && y && x[0] === y[0] && (x[2] < y[1] || y[2] < x[1])); };
    const clash = [];
    for (const [k, v] of inputs) {
      const bad = [];
      for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) {
        const a = v[i], b = v[j];
        if ((a.closeWithin > 0) !== (b.closeWithin > 0)) continue;
        if (apart(a, b)) continue;
        bad.push(`${a.id} / ${b.id}`);
      }
      if (bad.length) clash.push(`${k}: ${bad.join(', ')}`);
    }
    R.check(!clash.length, `${f.id}: no two moves share an input from the same state (chain-only, close/far and trait-gated pairs aside)`, () => clash.join('; '));
    const known = new Set(['id', 'name', 'kind', 'input', 'from', 'startup', 'active', 'recovery', 'hits', 'cancel', 'chain', 'motion', 'invuln', 'armor', 'cost', 'projectile', 'onHit', 'onBlock', 'anim', 'throw']);
    const extra = new Set();
    for (const m of f.moves) for (const k of Object.keys(m || {})) if (!known.has(k)) extra.add(k);
    if (extra.size) R.note(`${f.id}: move fields not in contract section 4: ${[...extra].join(', ')} (fine if the contract gets them)`);
    const moveProblems = [], advProblems = [];
    emptyChain = []; pulls = [];
    for (const m of f.moves) {
      const ps = [];
      checkMove(f, m, ps, advCount);
      for (const s of ps) (/onHit|onBlock/.test(s) ? advProblems : moveProblems).push(s);
    }
    R.check(!moveProblems.length, `${f.id}: every move matches the move schema`, () => `${moveProblems.length} problems: ${moveProblems.slice(0, 12).join('; ')}${moveProblems.length > 12 ? ' …' : ''}`);
    if (emptyChain.length) R.note(`${f.id}: cancel lists "chain" with an empty chain list (harmless, but nothing to chain into): ${emptyChain.join(', ')}`);
    if (pulls.length) R.note(`${f.id}: hits that pull the defender in (negative push): ${pulls.join(', ')}`);
    R.check(!advProblems.length, `${f.id}: every onHit / onBlock matches its numbers`, () => `${advProblems.length} wrong: ${advProblems.slice(0, 10).join('; ')}${advProblems.length > 10 ? ' …' : ''}`);
    const chainBad = [];
    for (const m of f.moves) for (const t of (m && m.chain) || []) if (!ids.has(t)) chainBad.push(`${m.id} -> ${t}`);
    R.check(!chainBad.length, `${f.id}: every chain target exists`, () => chainBad.join(', '));
    const has = (pred) => f.moves.some((m) => m && pred(m));
    const kit = [];
    for (const n of ['5L', '5M', '5H', '2L', '2M', '2H']) if (!has((m) => m.input === n)) kit.push(n);
    if (!has((m) => /^j\./.test(m.input || ''))) kit.push('an air normal');
    if (!has((m) => m.kind === 'throw')) kit.push('a throw');
    if (!has((m) => m.kind === 'special')) kit.push('a special');
    if (!has((m) => m.kind === 'oath')) kit.push('an oath special');
    if (!has((m) => m.kind === 'super')) kit.push('a super');
    if (!has((m) => m.kind === 'trait' || /T/.test(m.input || ''))) kit.push('a trait move');
    R.check(!kit.length, `${f.id}: has the core kit (normals, air normal, throw, special, oath, super, trait)`, () => `missing ${kit.join(', ')}`);
    const orig = originality(f);
    R.check(!orig.length, `${f.id}: no well-known names from other games or comics`, () => orig.join('; '));
    const notSentence = (f.moves || []).filter((m) => m && isStr(m.name) && m.name.split(/\s+/).length >= 3 && m.name.split(/\s+/).every((w) => /^[A-Z]/.test(w)))
      .map((m) => m.name);
    R.check(!notSentence.length, `${f.id}: move names in sentence case`, () => notSentence.join(', '));
  }
  R.note(`${advCount.count} onHit/onBlock values checked against the numbers`);

  // ---- no shared move sets
  const sig = (m) => m && [m.input, m.kind, m.startup, m.active, m.recovery, ...(m.hits || []).map((h) => `${h.damage}/${h.guard}/${h.hitstun}/${h.blockstun}`)].join('|');
  const named = (m) => m && m.name && ['special', 'oath', 'super', 'trait', 'command', 'vow'].includes(m.kind);
  for (let a = 0; a < fighters.length; a++) for (let b = a + 1; b < fighters.length; b++) {
    const A = fighters[a].json, B = fighters[b].json;
    if (!Array.isArray(A.moves) || !Array.isArray(B.moves)) continue;
    const sb = new Set(B.moves.map(sig));
    const twins = A.moves.filter((m) => sb.has(sig(m)));
    const share = twins.length / Math.max(1, Math.min(A.moves.length, B.moves.length));
    R.check(share <= 0.25, `${A.id} / ${B.id}: move sets are their own (${twins.length} identical frame-data twins)`,
      () => `${Math.round(share * 100)}% identical: ${twins.map((m) => m.id).join(', ')}`);
    const nb = new Set(B.moves.filter(named).map((m) => m.name.toLowerCase()));
    const sameNames = A.moves.filter(named).filter((m) => nb.has(m.name.toLowerCase())).map((m) => m.name);
    R.check(!sameNames.length, `${A.id} / ${B.id}: no shared special, super or trait names`, () => sameNames.join(', '));
  }

  // ---- tools/framedata.mjs agrees with this test's formula (when it exports a function)
  const fd = await importIfPresent('tools/framedata.mjs');
  if (fd.missing) R.skip('tools/framedata.mjs agrees', 'tools/framedata.mjs not present yet');
  else if (fd.error) R.fail('tools/framedata.mjs imports', errText(fd.error));
  else {
    const fn = fd.mod.derive || fd.mod.deriveAdvantage || fd.mod.frameData || fd.mod.advantage || (fd.mod.default && typeof fd.mod.default === 'function' ? fd.mod.default : null);
    if (!fn) R.skip('tools/framedata.mjs agrees', 'no derive/advantage function exported to compare against');
    else {
      const diffs = [];
      for (const { json: f } of fighters) for (const m of f.moves || []) {
        let r;
        try { r = fn(m, f); } catch (e) { diffs.push(`${f.id} ${m.id}: throws ${errText(e)}`); continue; }
        if (!r || typeof r !== 'object') continue;
        if (isNum(r.onHit) && isNum(m.onHit) && r.onHit !== m.onHit) diffs.push(`${f.id} ${m.id} onHit file ${m.onHit} tool ${r.onHit}`);
        if (isNum(r.onBlock) && isNum(m.onBlock) && r.onBlock !== m.onBlock) diffs.push(`${f.id} ${m.id} onBlock file ${m.onBlock} tool ${r.onBlock}`);
      }
      R.check(!diffs.length, 'tools/framedata.mjs gives the values in the files', () => diffs.slice(0, 10).join('; '));
    }
  }
}

// ---- rules.json
const rules = (() => { try { return loadRules(); } catch (e) { R.fail('data/rules.json parses', errText(e)); return undefined; } })();
if (rules === null) R.skip('data/rules.json', 'not present yet');
else if (rules) {
  const text = JSON.stringify(rules).toLowerCase();
  const want = { 'damage scaling': /scal/, 'juggle limit': /juggle/, 'counter hit': /counter/, punish: /punish/, 'perfect guard': /perfect/, breakaway: /breakaway/, vow: /vow/, 'wall break': /wall/, 'floor break': /floor/, chip: /chip/ };
  const missing = Object.entries(want).filter(([, re]) => !re.test(text)).map(([k]) => k);
  R.check(!missing.length, 'data/rules.json covers the shared rules in contract section 4', () => `nothing about: ${missing.join(', ')}`);
  const nonInt = [];
  (function walk(o, path) {
    if (typeof o === 'number' && !Number.isInteger(o)) nonInt.push(path);
    else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, path ? `${path}.${k}` : k);
  })(rules, '');
  if (nonInt.length) R.note(`rules.json has fractional numbers (the sim must turn these into integers once): ${nonInt.slice(0, 8).join(', ')}`);
}

// ---- roster
if (!existsSync(join(ROOT, 'data/roster.json'))) R.skip('data/roster.json', 'not present yet');
else {
  let roster;
  try { roster = readJson('data/roster.json'); } catch (e) { R.fail('data/roster.json parses', errText(e)); }
  if (roster) {
    const list = Array.isArray(roster) ? roster : roster.fighters;
    const bad = [];
    if (!Array.isArray(list)) bad.push('no fighters list');
    else {
      if (list.length !== 24) bad.push(`${list.length} fighters, the brief says 24`);
      const seen = new Set();
      for (const e of list) {
        if (!e || !isStr(e.id) || !isStr(e.name) || !('realName' in e) || !(e.realName === null || isStr(e.realName)) || !isNum(e.height) || !['playable', 'greybox', 'planned'].includes(e.status)) bad.push(`entry ${e && e.id}: needs id, name, realName, height, status playable|greybox|planned`);
        if (e && seen.has(e.id)) bad.push(`id ${e.id} twice`);
        if (e) seen.add(e.id);
      }
    }
    R.check(!bad.length, 'data/roster.json matches contract section 4', () => bad.join('; '));
    if (Array.isArray(list)) {
      const byId = new Map(list.map((e) => [e.id, e]));
      const noEntry = fighters.filter(({ json }) => !byId.has(json.id)).map(({ json }) => json.id);
      R.check(!noEntry.length, 'every fighter file is in the roster', () => noEntry.join(', '));
      const needFile = list.filter((e) => e.status !== 'planned' && !fighters.some(({ json }) => json.id === e.id)).map((e) => `${e.id} (${e.status})`);
      if (fighters.length) R.check(!needFile.length, 'every greybox / playable roster fighter has a data file', () => needFile.join(', '));
      const heights = fighters.filter(({ json }) => byId.has(json.id) && json.body && byId.get(json.id).height !== json.body.height).map(({ json }) => `${json.id} roster ${byId.get(json.id).height} cm, file ${json.body.height} cm`);
      R.check(!heights.length, 'fighter heights agree between roster and data', () => heights.join('; '));
      const orig = list.flatMap((e) => originality({ name: e.name, moves: [] }).concat(e.realName ? originality({ name: e.realName, moves: [] }) : []));
      R.check(!orig.length, 'roster names are original', () => orig.join('; '));
    }
  }
}

R.done();
