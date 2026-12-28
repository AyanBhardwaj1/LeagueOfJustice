#!/usr/bin/env node
// League of Justice: fighter frame data tool. Owner: combat.
//
//   node tools/framedata.mjs                 validate every data/fighters/*.json, write onHit/onBlock back, print tables
//   node tools/framedata.mjs --check         validate only; exit 1 if anything is wrong or onHit/onBlock are stale
//   node tools/framedata.mjs --quiet         no tables, errors and summary only
//   node tools/framedata.mjs meridian        only that fighter (id or path)
//   node tools/framedata.mjs --doc           also rewrite the generated move lists in docs/combat.md
//
// Conventions (docs/combat.md, contract section 4):
//   startup = frames before the first active frame (first active frame = startup + 1); total = startup + active + recovery.
//   A hit landing on move frame `at` leaves the attacker (total - at) frames; hitstop freezes both equally.
//   onBlock = blockstun - (total - at); onHit = hitstun - (total - at), from the LAST hit of the move.
//   Knockdowns: onHit = frames from the attacker's first free frame to the defender's first free frame after a
//   normal get-up (no quick rise): the time to set up a meaty. Air moves: value when the hit lands just before landing
//   (stun - landing recovery). Throws: advantage after the throw animation ends; onBlock is null (throws can't be blocked).
//   Moves with no hits and no projectile (stances) get null.
//   Exported: derive(move, rules) -> { onHit, onBlock } (same as computeAdvantage).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIGHTER_DIR = path.join(ROOT, 'data', 'fighters');
export const RULES_PATH = path.join(ROOT, 'data', 'rules.json');

export const KINDS = ['normal', 'command', 'special', 'oath', 'super', 'throw', 'trait', 'vow', 'air'];
export const FROMS = ['stand', 'crouch', 'air', 'dash', 'any'];
export const GUARDS = ['high', 'low', 'mid', 'overhead', 'unblockable', 'throw'];
export const KNOCKS = ['none', 'down', 'hard', 'launch', 'wallsplat', 'bounce', 'spin'];
export const INVULNS = ['strike', 'throw', 'all', 'projectile'];
export const CANCELS = ['chain', 'special', 'super', 'jump', 'trait', 'dash'];
export const NORMAL_KINDS = ['normal', 'command', 'air'];
// Inputs: numpad notation. [4]6M = charge. Pairs LM/MH/LH make Oath versions.
const MOTIONS = ['236236', '214214', '41236', '63214', '236', '214', '623', '421', '22', '\\[4\\]6', '\\[2\\]8'];
export const INPUT_RE = new RegExp('^(j\\.)?(' + MOTIONS.join('|') + '|[1-9])?(LM|MH|LH|IX|GX|[LMHTXI])$');

// Names that belong to other fighting games (originality rule). Lower case. Single words match whole words only.
export const BORROWED = [
  'hadouken', 'hadoken', 'shoryuken', 'tatsumaki', 'senpukyaku', 'sonic boom', 'flash kick', 'spinning bird', 'lightning legs',
  'hyakuretsu', 'kikoken', 'psycho crusher', 'scissor kick', 'head press', 'yoga fire', 'yoga flame', 'yoga teleport', 'tiger uppercut',
  'tiger knee', 'tiger shot', 'dragon punch', 'hurricane kick', 'shinku', 'raging demon', 'shun goku', 'metsu', 'denjin',
  'spinning piledriver', 'atomic buster', 'screw piledriver', 'double lariat', 'banishing flat', 'electric thunder',
  'rolling attack', 'hundred hand slap', 'sumo headbutt', 'cannon spike', 'spiral arrow', 'power wave', 'burn knuckle',
  'rising tackle', 'crack shoot', 'buster wolf', 'kaiser wave', 'gun flame', 'volcanic viper', 'stun edge',
  'tyrant rave', 'dead angle', 'roman cancel', 'drive rush', 'drive impact', 'drive parry', 'v-trigger', 'v-skill',
  'x-ray', 'fatal blow', 'fatality', 'brutality', 'babality', 'get over here', 'rage art', 'rage drive', 'heat smash',
  'just defend', 'guard impact', 'soul charge', 'critical edge', 'hyper combo', 'x-factor', 'focus attack', 'ultra combo',
  'ice ball', 'teleport punch', 'shadow kick', 'bicycle kick', 'electric wind god', 'wind god fist',
  'kamehameha', 'spirit bomb', 'rasengan', 'kaioken', 'combo breaker', 'shadow move', 'gatling', 'dust attack',
  'alpha counter', 'v-reversal', 'breakaway', 'finish him', 'finish her', 'flawless victory',
];

export function loadRules(p = RULES_PATH) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
let cachedRules = null;
const defaultRules = () => (cachedRules ??= loadRules());

export function listFighterFiles(dir = FIGHTER_DIR) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(dir, f));
}

export const totalOf = (mv) => mv.startup + mv.active + mv.recovery;
const isInt = (v) => Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isBox = (b) => Array.isArray(b) && b.length === 4 && b.every(isNum) && b[2] > 0 && b[3] > 0;

/** Frames an airborne defender stays up after a launch with vertical speed vy (cm/f) from the ground. */
export function airFrames(vy, rules) {
  const g = rules.gravity.hitGravity;
  if (vy <= 0) return rules.juggle.airHitstunMin;
  return Math.max(rules.juggle.airHitstunMin, Math.ceil((2 * vy) / g));
}

/** Frames from the hit until the knocked-down defender can act again (normal get-up), or null for no knockdown. */
export function knockdownFrames(hit, rules) {
  const kd = rules.knockdown;
  const vy = hit.launch ? hit.launch[1] : 0;
  switch (hit.knock) {
    case 'down': return airFrames(Math.max(vy, 0), rules) + kd.down.groundFrames + kd.down.wakeFrames;
    case 'hard': return airFrames(Math.max(vy, 0), rules) + kd.hard.groundFrames + kd.hard.wakeFrames;
    case 'launch': return airFrames(vy, rules) + kd.down.groundFrames + kd.down.wakeFrames;
    case 'wallsplat': // no wall in reach: carried away, lands as a soft knockdown
      return airFrames(Math.max(vy, 3), rules) + kd.down.groundFrames + kd.down.wakeFrames;
    case 'bounce': return airFrames(rules.bounce.bounceVy, rules) + kd.down.groundFrames + kd.down.wakeFrames;
    case 'spin': return rules.spin.frames;
    default: return null;
  }
}

/** The hit whose numbers decide onHit/onBlock: the last hit, or the projectile's hit. */
export function keyHit(mv) {
  if (mv.hits.length) return mv.hits[mv.hits.length - 1];
  if (mv.projectile && mv.projectile.fake) return null; // a false projectile: it looks real and deals nothing
  return mv.projectile && mv.projectile.hit ? mv.projectile.hit : null;
}

/** Compute { onHit, onBlock } for one move from its data and the rules. */
export function computeAdvantage(mv, rules = defaultRules()) {
  const total = totalOf(mv);
  const landing = mv.landing ?? rules.movement.landingRecoveryAfterAirAttack;
  const air = mv.from.includes('air') && !mv.from.includes('stand');
  if (mv.throw && mv.hits.length && mv.hits[0].guard === 'throw') {
    const h = mv.hits[0];
    return { onHit: knockdownFrames({ ...h, launch: mv.throw.release || h.launch }, rules) ?? 0, onBlock: null };
  }
  if (mv.followOnHit && mv.hits.length > 1) {
    // only the first, blockable part happens on block; the rest follows only a hit
    const first = mv.hits[0], last = mv.hits[mv.hits.length - 1];
    const kd = knockdownFrames(last, rules);
    return { onHit: (kd ?? last.hitstun) - (total - last.at), onBlock: first.blockstun - (total - first.at) };
  }
  const hit = keyHit(mv);
  if (!hit) return { onHit: null, onBlock: null };
  const at = mv.hits.length ? hit.at : mv.projectile.spawnAt;
  const rem = air ? landing : total - at;
  const kd = knockdownFrames(hit, rules);
  const onHit = (kd ?? hit.hitstun) - rem;
  const onBlock = hit.guard === 'unblockable' || hit.guard === 'throw' ? null : hit.blockstun - rem;
  return { onHit, onBlock };
}
/** derive(move[, rules]) -> { onHit, onBlock }: same as computeAdvantage, rules default to data/rules.json. */
export const derive = (mv, rules) => computeAdvantage(mv, rules && rules.movement ? rules : defaultRules());

export function borrowedIn(name) {
  const low = ' ' + name.toLowerCase().replace(/[^a-z0-9\- ]/g, ' ').replace(/\s+/g, ' ') + ' ';
  return BORROWED.filter((b) => (b.includes(' ') || b.includes('-') ? low.includes(b) : low.includes(' ' + b + ' ')));
}

function checkName(name, where, errors) {
  if (typeof name !== 'string' || !name) { errors.push(`${where}: name missing`); return; }
  for (const b of borrowedIn(name)) errors.push(`${where}: name "${name}" borrows "${b}" from another game (originality rule)`);
  if (!/^[A-Z0-9]/.test(name)) errors.push(`${where}: name "${name}" should start with a capital (sentence case)`);
  const words = name.split(/[\s,-]+/).slice(1).filter((w) => w.length > 2);
  if (words.length >= 2 && words.every((w) => /^[A-Z]/.test(w))) errors.push(`${where}: name "${name}" looks like Title Case; use sentence case`);
}

function validateHit(h, where, mv, errors, { projectile = false } = {}) {
  const need = ['at', 'len', 'box', 'damage', 'chip', 'guard', 'hitstun', 'blockstun', 'hitstop', 'push', 'knock', 'launch', 'juggle', 'meter', 'strength'];
  for (const k of need) if (h[k] === undefined) { errors.push(`${where}: hit is missing "${k}"`); return; }
  if (!isInt(h.at) || !isInt(h.len) || h.len < 1) errors.push(`${where}: at/len must be integers, len >= 1`);
  if (!projectile) {
    const first = mv.startup + 1, last = mv.startup + mv.active;
    if (h.at < first || h.at + h.len - 1 > last) errors.push(`${where}: hit frames ${h.at}..${h.at + h.len - 1} outside active frames ${first}..${last}`);
  }
  if (!Array.isArray(h.box) || !h.box.length || !h.box.every(isBox)) errors.push(`${where}: box must be a list of [x, y, w, h] with w, h > 0`);
  if (!isInt(h.damage) || h.damage < 0) errors.push(`${where}: damage must be a whole number >= 0`);
  if (!isInt(h.chip) || h.chip < 0 || h.chip > h.damage) errors.push(`${where}: chip must be 0..damage`);
  if (h.chip > 0 && NORMAL_KINDS.includes(mv.kind)) errors.push(`${where}: normals deal no chip (rules: chip from specials, oath, super only)`);
  if (!GUARDS.includes(h.guard)) errors.push(`${where}: guard "${h.guard}" not one of ${GUARDS.join('|')}`);
  if (!KNOCKS.includes(h.knock)) errors.push(`${where}: knock "${h.knock}" not one of ${KNOCKS.join('|')}`);
  if (!isInt(h.hitstun) || h.hitstun < 0 || !isInt(h.blockstun) || h.blockstun < 0) errors.push(`${where}: hitstun/blockstun must be whole numbers >= 0`);
  if (!isInt(h.hitstop) || h.hitstop < 4 || h.hitstop > 14) errors.push(`${where}: hitstop ${h.hitstop} outside 4..14`);
  if (!isInt(h.strength) || h.strength < 0 || h.strength > 4) errors.push(`${where}: strength must be 0..4`);
  if (!Array.isArray(h.push) || h.push.length !== 2 || !h.push.every(isNum)) errors.push(`${where}: push must be [onHit, onBlock]`);
  if (!Array.isArray(h.launch) || h.launch.length !== 2 || !h.launch.every(isNum)) errors.push(`${where}: launch must be [vx, vy]`);
  if (!isInt(h.juggle) || h.juggle < 0) errors.push(`${where}: juggle must be a whole number >= 0`);
  if (!Array.isArray(h.meter) || h.meter.length !== 2 || !h.meter.every(isInt)) errors.push(`${where}: meter must be [onHit, onBlock] whole numbers`);
  if (h.guard === 'throw' && !mv.throw) errors.push(`${where}: a throw hit needs the move's "throw" block`);
  if (h.knock === 'launch' && !(h.launch[1] > 0)) errors.push(`${where}: knock launch needs launch vy > 0`);
  if (h.guard !== 'throw' && h.guard !== 'unblockable' && h.damage > 0 && h.blockstun < 6) errors.push(`${where}: blockstun ${h.blockstun} below the 6-frame minimum`);
}

/** Validate a fighter object. Returns { errors, warnings, counts }. */
export function validateFighter(f, rules, file = '') {
  const errors = [], warnings = [];
  const W = (s) => `${f.id || file}: ${s}`;
  for (const k of ['id', 'name', 'health', 'body', 'walk', 'dash', 'jump', 'hurt', 'push', 'moves', 'trait', 'lines']) {
    if (f[k] === undefined) errors.push(W(`missing "${k}"`));
  }
  if (errors.length) return { errors, warnings, counts: {} };
  if (file && path.basename(file, '.json') !== f.id) errors.push(W(`file name must be ${f.id}.json`));
  if (!/^[a-z][a-z0-9_]*$/.test(f.id)) errors.push(W('id must be lower case letters, digits, _'));
  if (!isInt(f.health) || f.health < 5000 || f.health > 15000) errors.push(W('health must be 5000..15000'));
  if (!isNum(f.body.height) || f.body.height < 140 || f.body.height > 230) errors.push(W('body.height must be 140..230 cm (brief)'));
  if (!isNum(f.body.mass) || !Array.isArray(f.body.colors)) errors.push(W('body.mass and body.colors needed'));
  if (!isNum(f.walk.forward) || !isNum(f.walk.back)) errors.push(W('walk.forward/back must be numbers'));
  if (!Array.isArray(f.dash.forward) || f.dash.forward.length !== 2 || !Array.isArray(f.dash.back) || f.dash.back.length !== 3) errors.push(W('dash.forward [frames, cm], dash.back [frames, cm, invuln]'));
  for (const k of ['prejump', 'height', 'frames', 'forward', 'back']) if (!isNum(f.jump[k])) errors.push(W(`jump.${k} must be a number`));
  for (const k of ['stand', 'crouch', 'air']) {
    if (!Array.isArray(f.hurt[k]) || !f.hurt[k].length || !f.hurt[k].every(isBox)) errors.push(W(`hurt.${k} must be a list of boxes`));
    if (!isBox(f.push[k])) errors.push(W(`push.${k} must be one box`));
  }
  if (errors.length) return { errors, warnings, counts: {} };
  const standTop = Math.max(...f.hurt.stand.map((b) => b[1] + b[3]));
  if (Math.abs(standTop - f.body.height) > 12) warnings.push(W(`standing hurtbox top ${standTop} cm vs height ${f.body.height} cm`));
  if (!f.trait.name || !f.trait.desc || typeof f.trait.vars !== 'object') errors.push(W('trait needs name, desc, vars'));
  if (!Array.isArray(f.lines.intro) || !Array.isArray(f.lines.win)) errors.push(W('lines.intro and lines.win must be lists'));

  const ids = new Map();
  const nameOwner = new Map();
  for (const mv of f.moves) {
    const where = W(`move ${mv.id}`);
    let missing = false;
    for (const k of ['id', 'name', 'kind', 'input', 'from', 'startup', 'active', 'recovery', 'hits', 'cancel', 'chain', 'motion', 'invuln', 'armor', 'cost', 'projectile', 'onHit', 'onBlock', 'anim']) {
      if (mv[k] === undefined) { errors.push(`${where}: missing "${k}"`); missing = true; }
    }
    if (missing) continue;
    if (ids.has(mv.id)) errors.push(`${where}: duplicate id`);
    ids.set(mv.id, mv);
    const owner = mv.group || mv.id;
    const base = mv.name.replace(/, oath$/, '');
    if (nameOwner.has(base) && nameOwner.get(base) !== owner) errors.push(`${where}: name "${mv.name}" already used by ${nameOwner.get(base)}`);
    nameOwner.set(base, owner);
    checkName(mv.name, where, errors);
    if (!KINDS.includes(mv.kind)) errors.push(`${where}: kind "${mv.kind}" not one of ${KINDS.join('|')}`);
    if (!INPUT_RE.test(mv.input)) errors.push(`${where}: input "${mv.input}" is not valid notation`);
    if (!Array.isArray(mv.from) || !mv.from.length || !mv.from.every((x) => FROMS.includes(x))) errors.push(`${where}: from must list ${FROMS.join('|')}`);
    if (!isInt(mv.startup) || mv.startup < 0 || !isInt(mv.active) || mv.active < 1 || !isInt(mv.recovery) || mv.recovery < 0) errors.push(`${where}: startup >= 0, active >= 1, recovery >= 0 (whole frames)`);
    if (typeof mv.anim !== 'string' || !/^[a-z][A-Za-z0-9]*$/.test(mv.anim)) errors.push(`${where}: anim must be a camelCase clip id`);
    const total = totalOf(mv);
    mv.hits.forEach((h, i) => validateHit(h, `${where} hit ${i + 1}`, mv, errors));
    for (const i of mv.cancel) if (!CANCELS.includes(i)) errors.push(`${where}: cancel "${i}" not one of ${CANCELS.join('|')}`);
    if (mv.chain.length && !mv.cancel.includes('chain')) errors.push(`${where}: has chain targets but no "chain" in cancel`);
    for (const r of mv.motion) if (!Array.isArray(r) || r.length !== 4 || r[0] < 1 || r[1] < r[0] || (r[1] > total && mv.until !== 'land')) errors.push(`${where}: motion ${JSON.stringify(r)} must be [from, to, vx, vy] inside 1..${total}`);
    for (const r of mv.invuln) if (!Array.isArray(r) || r.length !== 3 || r[0] < 1 || r[1] < r[0] || r[1] > total || !INVULNS.includes(r[2])) errors.push(`${where}: invuln ${JSON.stringify(r)} must be [from, to, ${INVULNS.join('|')}]`);
    for (const r of mv.armor) if (!Array.isArray(r) || r.length !== 3 || r[0] < 1 || r[1] < r[0] || r[1] > total || !(r[2] >= 1)) errors.push(`${where}: armor ${JSON.stringify(r)} must be [from, to, hits]`);
    if (mv.requires) {
      const q = mv.requires;
      if (typeof q.var !== 'string' || !(q.var in (f.trait.vars || {}))) errors.push(`${where}: requires.var "${q && q.var}" is not one of trait.vars`);
      for (const k of ['min', 'max', 'spend']) if (q[k] !== undefined && !isInt(q[k])) errors.push(`${where}: requires.${k} must be a whole number`);
    }
    if (mv.feint) { const r = mv.feint; if (!Array.isArray(r) || r.length !== 2 || r[0] < 1 || r[1] < r[0] || r[1] > mv.startup) errors.push(`${where}: feint [from, to] must sit inside startup 1..${mv.startup}`); }
    if (mv.hurtExtra) for (const r of mv.hurtExtra) if (!Array.isArray(r) || r.length !== 6 || r[0] < 1 || r[1] < r[0] || r[1] > total || !isBox(r.slice(2))) errors.push(`${where}: hurtExtra ${JSON.stringify(r)} must be [from, to, x, y, w, h]`);
    const wantCost = mv.kind === 'oath' ? rules.meter.oathCost : mv.kind === 'super' ? rules.meter.superCost : 0;
    if (mv.cost !== wantCost) errors.push(`${where}: cost ${mv.cost}, expected ${wantCost} for kind ${mv.kind}`);
    if (mv.kind === 'oath' && !/(LM|MH|LH)$/.test(mv.input)) errors.push(`${where}: an Oath version is written with a button pair`);
    if (mv.kind === 'special' && !/(236|214|623|421|22|41236|63214|\[4\]6|\[2\]8)/.test(mv.input)) errors.push(`${where}: a special needs a motion`);
    if (mv.kind === 'super' && !/(236236|214214)/.test(mv.input)) errors.push(`${where}: a super needs a double motion`);
    if (mv.kind === 'vow' && mv.input !== rules.vow.input) errors.push(`${where}: the Vow move uses input ${rules.vow.input}`);
    if (mv.kind === 'trait' && !mv.input.endsWith('T')) errors.push(`${where}: a trait move uses the T button`);
    if (mv.kind === 'air' && !mv.input.startsWith('j.')) errors.push(`${where}: air moves use j. inputs`);
    if (mv.input.startsWith('j.') && !mv.from.includes('air')) errors.push(`${where}: j. input must be from air`);
    if (mv.kind === 'throw') {
      if (!mv.throw || !isInt(mv.throw.frames) || !Array.isArray(mv.throw.release) || !isInt(mv.throw.escape)) errors.push(`${where}: throw block needs frames, release [vx, vy], escape`);
      if (!mv.hits.length || mv.hits[0].guard !== 'throw') errors.push(`${where}: a throw's hit uses guard "throw"`);
    }
    if (mv.throw && mv.throw.escape > 0 && mv.throw.escape !== rules.throw.escapeWindow) warnings.push(`${where}: escape ${mv.throw.escape} differs from rules ${rules.throw.escapeWindow}`);
    if (mv.projectile) {
      const p = mv.projectile;
      if (!isInt(p.spawnAt) || p.spawnAt < 1 || p.spawnAt > total) errors.push(`${where}: projectile.spawnAt must be inside the move`);
      if (!isNum(p.speed) || p.speed < 0 || !isInt(p.life) || p.life < 1) errors.push(`${where}: projectile speed >= 0, life >= 1`);
      if (!Array.isArray(p.box) || !p.box.every(isBox)) errors.push(`${where}: projectile.box must be boxes`);
      if (p.fake) { if (p.hit) errors.push(`${where}: a fake projectile has no hit`); if (!p.looksLike) errors.push(`${where}: a fake projectile names the move it copies in looksLike`); }
      else if (!p.hit) errors.push(`${where}: projectile.hit missing`); else validateHit(p.hit, `${where} projectile hit`, mv, errors, { projectile: true });
    }
    if (!mv.hits.length && !mv.projectile && !mv.hold && mv.kind !== 'trait') warnings.push(`${where}: no hits and no projectile`);
    const adv = computeAdvantage(mv, rules);
    if (mv.onHit !== adv.onHit || mv.onBlock !== adv.onBlock) errors.push(`${where}: onHit/onBlock stale (stored ${mv.onHit}/${mv.onBlock}, computed ${adv.onHit}/${adv.onBlock}); run node tools/framedata.mjs`);
    if ((mv.kind === 'normal' || mv.kind === 'command') && adv.onBlock !== null && adv.onBlock > 4) warnings.push(`${where}: +${adv.onBlock} on block is a lot for a normal`);
  }
  // chains: targets exist, chainOnly moves reachable, no loops
  const reach = new Set();
  for (const mv of f.moves) for (const t of mv.chain || []) {
    if (!ids.has(t)) errors.push(W(`move ${mv.id}: chain target "${t}" does not exist`));
    reach.add(t);
  }
  for (const mv of f.moves) if (mv.chainOnly && !reach.has(mv.id)) errors.push(W(`move ${mv.id}: chainOnly but nothing chains into it`));
  const state = new Map();
  const visit = (id, stack) => {
    if (state.get(id) === 1) { errors.push(W(`chain loop: ${[...stack, id].join(' > ')}`)); return; }
    if (state.get(id) === 2) return;
    state.set(id, 1);
    const mv = ids.get(id);
    if (mv) for (const t of mv.chain) visit(t, [...stack, id]);
    state.set(id, 2);
  };
  for (const id of ids.keys()) visit(id, []);
  // two moves with the same input and from, the first without closeWithin and not a stance pair (requires ranges that do not overlap), not chainOnly: the second never comes out
  const seen = new Map();
  for (const mv of f.moves) {
    if (mv.chainOnly || !Array.isArray(mv.from)) continue;
    for (const fr of mv.from) {
      const key = mv.input + '@' + fr;
      // stance moves: same input, requires ranges on the same var that do not overlap (e.g. max 0 and min 1)
      const range = (x) => x.requires ? [x.requires.var, x.requires.min ?? -Infinity, x.requires.max ?? Infinity] : null;
      const disjoint = (a, b) => { const ra = range(a), rb = range(b); return ra && rb && ra[0] === rb[0] && (ra[2] < rb[1] || rb[2] < ra[1]); };
      const prev = seen.get(key);
      if (prev && prev.closeWithin === undefined && !disjoint(prev, mv)) errors.push(W(`move ${mv.id}: input ${mv.input} from ${fr} is already taken by ${prev.id}`));
      if (!prev || prev.closeWithin !== undefined) seen.set(key, mv);
    }
  }
  // kit completeness (brief section 4)
  const counts = { normals: 0, specials: 0, oath: 0, throws: 0, traits: 0, supers: 0, vows: 0, groups: 0 };
  const groups = new Map();
  for (const mv of f.moves) {
    if (NORMAL_KINDS.includes(mv.kind)) counts.normals++;
    if (mv.kind === 'special') counts.specials++;
    if (mv.kind === 'oath') counts.oath++;
    if (mv.kind === 'throw') counts.throws++;
    if (mv.kind === 'trait') counts.traits++;
    if (mv.kind === 'super') counts.supers++;
    if (mv.kind === 'vow') counts.vows++;
    if (mv.kind === 'special' || mv.kind === 'oath') {
      const g = mv.group || String(mv.name).replace(/, oath$/, '');
      if (!groups.has(g)) groups.set(g, new Set());
      groups.get(g).add(mv.kind);
    }
  }
  counts.groups = groups.size;
  if (counts.normals < 45) errors.push(W(`only ${counts.normals} normal attacks and strings, brief asks for at least 45`));
  if (groups.size < 6) errors.push(W(`only ${groups.size} specials, brief asks for 6`));
  for (const [g, set] of groups) if (!set.has('special') || !set.has('oath')) errors.push(W(`special "${g}" needs a normal and an Oath version`));
  if (counts.throws < 2 || !f.moves.some((m) => m.kind === 'throw' && m.input === 'X') || !f.moves.some((m) => m.kind === 'throw' && m.input === '4X')) errors.push(W('needs 2 throws: X (forward) and 4X (back)'));
  if (!f.moves.some((m) => m.kind === 'trait' && m.input === 'T')) errors.push(W('needs a trait move on T'));
  if (counts.supers < 1) errors.push(W('needs a super'));
  if (counts.vows !== 1) errors.push(W('needs exactly one Vow move'));
  if (!f.moves.some((m) => (m.hits || []).some((h) => h.knock === 'hard' || h.knock === 'bounce'))) errors.push(W('needs at least one hard or bounce knock (stage floor breaks)'));
  return { errors, warnings, counts };
}

/** Validate the shared rules file. */
export function validateRules(r) {
  const errors = [];
  const E = (s) => errors.push('rules: ' + s);
  if (r.round.frames !== r.round.seconds * 60) E('round.frames must be seconds * 60');
  const hs = [...r.hitstop.hitByStrength, ...r.hitstop.blockByStrength];
  if (hs.some((v) => v < 4 || v > 14)) E('hitstop values must be 4..14');
  if (r.hitstop.hitByStrength.some((v, i, a) => i && v < a[i - 1])) E('hitstop must grow with strength');
  const cs = r.damage.comboScaling;
  if (cs[0] !== 100 || cs.some((v, i) => i && v > cs[i - 1])) E('comboScaling must start at 100 and never grow');
  if (r.perfectGuard.window < 2 || r.perfectGuard.window > 6) E('perfectGuard.window should be tight (2..6 frames)');
  if (!(r.perfectGuard.whiff.recovery > 0)) E('a whiffed Perfect Guard must cost something');
  if (r.meter.max !== 4 * r.meter.bar) E('meter is four bars');
  if (r.breakaway.cost !== 2 * r.meter.bar) E('Breakaway costs 2 bars');
  if (r.juggle.limit < 1) E('juggle.limit must be >= 1');
  if (r.input.buffer !== 8 || r.input.linkWindow !== 5) E('input buffer 8 and link window 5 (brief)');
  if (r.round.seconds !== 90 || r.round.winsNeeded !== 2) E('best of three, 90-second rounds (brief)');
  return errors;
}

// ---------- writing back with stable, readable formatting ----------
export function formatJson(v, ind = '') {
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x !== 'object' || x === null || (Array.isArray(x) && x.every((y) => typeof y !== 'object' || y === null)))) return JSON.stringify(v).replace(/,/g, ', ');
    return '[\n' + v.map((x) => ind + '  ' + formatJson(x, ind + '  ')).join(',\n') + '\n' + ind + ']';
  }
  if (v && typeof v === 'object') {
    const ks = Object.keys(v);
    const flat = JSON.stringify(v);
    if (flat.length < 110 && !ks.some((k) => Array.isArray(v[k]) && v[k].some((x) => typeof x === 'object' && x !== null && !Array.isArray(x)))) return flat.replace(/,"/g, ', "').replace(/":/g, '": ').replace(/,(?=[-\d[])/g, ', ');
    return '{\n' + ks.map((k) => ind + '  ' + JSON.stringify(k) + ': ' + formatJson(v[k], ind + '  ')).join(',\n') + '\n' + ind + '}';
  }
  return JSON.stringify(v);
}

const sgn = (v) => (v === null ? '-' : v > 0 ? '+' + v : String(v));
const KNOCK_TAG = { down: 'KD', hard: 'HKD', launch: 'LA', wallsplat: 'WS', bounce: 'GB', spin: 'SP' };
function advText(mv, v, onHit) {
  if (v === null || v === undefined) return '-';
  if (onHit && mv.throw) return 'KD' + sgn(v);
  const h = keyHit(mv);
  if (onHit && h && KNOCK_TAG[h.knock]) return KNOCK_TAG[h.knock] + sgn(v);
  return sgn(v);
}

export function frameTable(f) {
  const rows = [['id', 'input', 'name', 'kind', 'st', 'act', 'rec', 'tot', 'onHit', 'onBlk', 'dmg', 'guard', 'cancel']];
  for (const mv of f.moves) {
    const dmg = mv.hits.reduce((s, h) => s + h.damage, 0) || (mv.projectile?.hit ? mv.projectile.hit.damage * (mv.projectile.hitsMax || 1) : 0);
    const guard = [...new Set((mv.hits.length ? mv.hits : mv.projectile?.hit ? [mv.projectile.hit] : []).map((h) => h.guard))].join('/');
    rows.push([mv.id, mv.input + (mv.from[0] === 'dash' ? ' (dash)' : mv.closeWithin ? ' (close)' : mv.chainOnly ? ' (chain)' : mv.requires && mv.requires.max !== undefined ? ` (${mv.requires.var} <= ${mv.requires.max})` : mv.requires && mv.requires.min !== undefined && mv.kind !== 'trait' && mv.kind !== 'special' && mv.kind !== 'oath' ? ` (${mv.requires.var} >= ${mv.requires.min})` : ''), mv.name, mv.kind,
      String(mv.startup + 1), String(mv.active), String(mv.recovery), String(totalOf(mv)),
      advText(mv, mv.onHit, true), advText(mv, mv.onBlock, false), String(dmg), guard || '-', mv.cancel.join(',') || '-']);
  }
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)));
  const line = (r) => r.map((c, i) => c.padEnd(w[i])).join('  ').trimEnd();
  return [`${f.name} (${f.id}), health ${f.health}, ${f.moves.length} moves. st = first active frame (startup + 1).`, line(rows[0]), w.map((n) => '-'.repeat(n)).join('  '), ...rows.slice(1).map(line)].join('\n');
}

/** Markdown move list and anim usage for docs/combat.md. */
export function docTables(fighters) {
  const out = [];
  const esc = (t) => String(t).replace(/\|/g, '\\|');
  for (const f of fighters) {
    out.push(`### ${f.name} (\`${f.id}\`), health ${f.health}, ${f.moves.length} moves`, '');
    out.push('| id | input | name | kind | first active | active | recovery | total | on hit | on block | damage | guard | notes |');
    out.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const mv of f.moves) {
      const hs = mv.hits.length ? mv.hits : mv.projectile?.hit ? [mv.projectile.hit] : [];
      const dmg = hs.map((h) => h.damage).join('+') + (mv.projectile?.hitsMax > 1 ? ` x${mv.projectile.hitsMax}` : '');
      const guard = [...new Set(hs.map((h) => h.guard))].join('/');
      const notes = [];
      if (mv.from[0] === 'dash') notes.push('from a dash');
      if (mv.closeWithin) notes.push(`close (<= ${mv.closeWithin} cm)`);
      if (mv.requires) notes.push(`needs ${mv.requires.var}${mv.requires.max !== undefined ? ' <= ' + mv.requires.max : ' >= ' + (mv.requires.min ?? 0)}${mv.requires.spend ? ', spends ' + mv.requires.spend : ''}`);
      if (mv.feint) notes.push(`feint with T on frames ${mv.feint[0]}-${mv.feint[1]}`);
      if (mv.fake) notes.push('fake: deals nothing');
      if (mv.chainOnly) notes.push('string only');
      if (mv.cost) notes.push(`${mv.cost / 1000} bar${mv.cost > 1000 ? 's' : ''}`);
      for (const r of mv.invuln) notes.push(`${r[2]} invuln ${r[0]}-${r[1]}`);
      for (const r of mv.armor) notes.push(`armour ${r[2]} hit${r[2] > 1 ? 's' : ''} ${r[0]}-${r[1]}`);
      if (mv.projectile) notes.push('projectile');
      if (mv.throw) notes.push(mv.throw.escape ? `escape ${mv.throw.escape}` : 'no escape');
      if (mv.chain.length) notes.push('chains to ' + mv.chain.join(', '));
      if (mv.cancel.includes('special')) notes.push('special-cancel');
      const k = keyHit(mv);
      if (k && k.knock !== 'none') notes.push(k.knock);
      out.push(`| ${esc(mv.id)} | ${esc(mv.input)} | ${esc(mv.name)} | ${mv.kind} | ${mv.startup + 1} | ${mv.active} | ${mv.recovery} | ${totalOf(mv)} | ${advText(mv, mv.onHit, true)} | ${advText(mv, mv.onBlock, false)} | ${dmg || '-'} | ${guard || '-'} | ${esc(notes.join('; '))} |`);
    }
    out.push('');
  }
  const use = new Map();
  for (const f of fighters) for (const mv of f.moves) { if (!use.has(mv.anim)) use.set(mv.anim, []); use.get(mv.anim).push(`${f.id}:${mv.id}`); }
  out.push(`### Animation clips used (${use.size})`, '', '| anim | used by |', '|---|---|');
  for (const k of [...use.keys()].sort()) out.push(`| \`${k}\` | ${use.get(k).join(' ')} |`);
  out.push('');
  return out.join('\n');
}

/** Run the tool. Returns an exit code. */
export function main(argv = process.argv.slice(2), log = console.log) {
  const check = argv.includes('--check');
  const quiet = argv.includes('--quiet');
  const only = argv.filter((a) => !a.startsWith('--'));
  const rules = loadRules();
  let errors = validateRules(rules), warnings = [];
  let files = listFighterFiles();
  if (only.length) files = files.filter((p) => only.some((o) => p.endsWith(o) || path.basename(p, '.json') === o));
  if (!files.length) { log('no fighter files found'); return 1; }
  for (const file of files) {
    let f;
    try { f = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(`${file}: not valid JSON (${e.message})`); continue; }
    if (!check && Array.isArray(f.moves)) {
      let changed = false;
      for (const mv of f.moves) {
        if (!Array.isArray(mv.hits) || !Array.isArray(mv.from)) continue;
        const adv = computeAdvantage(mv, rules);
        if (mv.onHit !== adv.onHit || mv.onBlock !== adv.onBlock) { mv.onHit = adv.onHit; mv.onBlock = adv.onBlock; changed = true; }
      }
      if (changed) { fs.writeFileSync(file, formatJson(f) + '\n'); log(`wrote onHit/onBlock into ${path.relative(ROOT, file)}`); }
    }
    const res = validateFighter(f, rules, file);
    errors = errors.concat(res.errors); warnings = warnings.concat(res.warnings);
    if (!quiet && Array.isArray(f.moves) && f.moves.every((m) => Array.isArray(m.hits) && Array.isArray(m.from) && Array.isArray(m.cancel))) log('\n' + frameTable(f) + '\n');
    log(`${f.id}: ${res.counts.normals} normals and strings, ${res.counts.groups} specials (${res.counts.specials} versions + ${res.counts.oath} oath), ${res.counts.throws} throws, ${res.counts.traits} trait moves, ${res.counts.supers} super, ${res.counts.vows} vow`);
  }
  if (argv.includes('--doc')) {
    const docPath = path.join(ROOT, 'docs', 'combat.md');
    const all = listFighterFiles().map((p) => JSON.parse(fs.readFileSync(p, 'utf8')));
    const doc = fs.existsSync(docPath) ? fs.readFileSync(docPath, 'utf8') : '';
    const B = '<!-- framedata:begin (generated by node tools/framedata.mjs --doc; do not edit by hand) -->', E = '<!-- framedata:end -->';
    const i = doc.indexOf(B), j = doc.indexOf(E);
    if (i < 0 || j < i) errors.push('docs/combat.md has no framedata:begin/end markers');
    else { fs.writeFileSync(docPath, doc.slice(0, i + B.length) + '\n\n' + docTables(all) + '\n' + doc.slice(j)); log('wrote move lists into docs/combat.md'); }
  }
  for (const w of warnings) log('warning: ' + w);
  for (const e of errors) log('ERROR: ' + e);
  log(`${errors.length} errors, ${warnings.length} warnings`);
  return errors.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = main();
