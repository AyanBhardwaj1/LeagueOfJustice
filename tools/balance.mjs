#!/usr/bin/env node
// League of Justice: headless CPU-vs-CPU balance runner (owner: ai).
//
//   node tools/balance.mjs                                  meridian vs gravel_saint, 10 matches, level 6 vs 6
//   node tools/balance.mjs --pairs meridian:gravel_saint,meridian:the_curfew --n 20
//   node tools/balance.mjs --all [--mirrors] --n 10 --workers 3   every pairing of the fighters in data/fighters
//   node tools/balance.mjs --levels 6:1 --n 20               level 6 (left fighter) vs level 1 (right fighter)
//   node tools/balance.mjs --pairs meridian+staccato:gravel_saint+breaker_nine   2v2 tag teams (point+partner)
//   options: --stage greybox  --seed 1  --json (one JSON line per pairing + summary)  --doing (CPU activity)
//            --skill (blocks of attacks seen coming, punishes, anti-airs, throw techs, meter use per side)
//
// Sides alternate every match (half the matches the left fighter is player 1), each match has its own seed,
// so a pairing's numbers are deterministic for a given --seed. Win rate is the left fighter's.
// Also exports runMatch() and runPairing() for tests (tests/ai/match.test.mjs).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createMatch, step } from '../src/sim/sim.js';
import { createView, fillView } from '../src/sim/view.js';
import * as EV from '../src/sim/events.js';
import { createCpu } from '../src/ai/cpu.js';
import { LEVELS } from '../src/ai/levels.js';
import { startsAt } from '../src/ai/know.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
const cache = new Map();
function load(p) { if (!cache.has(p)) cache.set(p, readJson(p)); return cache.get(p); }
export function fighterJson(id) { return load(`data/fighters/${id}.json`); }
export function fighterIds() {
  return readdirSync(join(ROOT, 'data/fighters')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
}

const STAT_KEYS = ['hits', 'blocks', 'damage', 'maxCombo', 'throws', 'techs', 'unbinds', 'perfectGuards', 'supers', 'vows', 'knockdowns', 'jumps', 'whiffs', 'moves',
  'tags', 'assists'];
// a side: 'id' (1v1) or 'id+id' (tag team, point first)
const sideJson = (side) => (side.includes('+') ? side.split('+').map((id) => fighterJson(id)) : fighterJson(side));
function newStats() { const s = {}; for (const k of STAT_KEYS) s[k] = 0; return s; }

/**
 * One match between two CPUs. Returns { winner (0/1, -1 draw), wins, frames, rounds: [{ frames, winner, timeout }],
 * stats: [p0, p1] (event counts), doing: [Map, Map] when opts.doing }.
 */
export function runMatch(opts) {
  const rules = opts.rules || load('data/rules.json');
  const stage = opts.stage || load(`data/stages/${opts.stageId || 'greybox'}.json`);
  const F = opts.fighters;   // [json, json], or tag teams [[point, partner], [point, partner]]
  const tag = Array.isArray(F[0]) || Array.isArray(F[1]);
  const T = tag ? F.map((x) => (Array.isArray(x) ? x : [x, x])) : null;
  const seed = opts.seed | 0 || 1;
  const m = createMatch({ fighters: tag ? T : F, rules, stage, seed, mode: tag ? 'tag' : 'versus' });
  const v = createView();
  const lv = opts.levels || [6, 6];
  const cpus = [0, 1].map((p) => createCpu(tag
    ? { level: lv[p], player: p, seed: (seed * 2654435761 + p * 97 + 13) | 0, mode: 'tag', team: T[p], opponents: T[1 - p], rules }
    : { level: lv[p], player: p, seed: (seed * 2654435761 + p * 97 + 13) | 0, fighter: F[p], opponent: F[1 - p], rules }));
  const stats = [newStats(), newStats()];
  const doing = opts.doing ? [new Map(), new Map()] : null;
  const rounds = [];
  const maxFrames = opts.maxFrames || 60 * 60 * 12;
  fillView(m, v);
  let frames = 0, round = v.round, roundStart = 0;
  const D = m.events.data;
  while (frames < maxFrames) {
    const b0 = cpus[0].think(v, m.events), b1 = cpus[1].think(v, m.events);
    if (doing && v.phase === 'fight') for (let p = 0; p < 2; p++) doing[p].set(cpus[p].doing, (doing[p].get(cpus[p].doing) || 0) + 1);
    if (opts.observer) opts.observer.pre(v);
    step(m, b0, b1);
    fillView(m, v);
    frames++;
    if (opts.observer) opts.observer.post(m, v, frames, cpus);
    for (let k = 0; k < m.events.count; k++) {
      const o = k * EV.EVENT_STRIDE, type = D[o], p = D[o + EV.EV_PLAYER];
      const s = p === 0 || p === 1 ? stats[p] : null;
      switch (type) {
        case EV.HIT: s.hits++; s.damage += D[o + EV.EV_A]; break;
        case EV.BLOCK: s.blocks++; break;
        case EV.THROW: s.throws++; break;
        case EV.THROW_ESCAPE: s.techs++; break;
        case EV.BREAKAWAY: s.unbinds++; break;
        case EV.PERFECT_GUARD: s.perfectGuards++; break;
        case EV.SUPER_FLASH: s.supers++; break;
        case EV.VOW_START: s.vows++; break;
        case EV.KNOCKDOWN: stats[1 - p].knockdowns++; break;   // counted for the one who scored it
        case EV.JUMP: s.jumps++; break;
        case EV.WHIFF: s.whiffs++; break;
        case EV.MOVE_START: s.moves++; break;
        case EV.TAG_OUT: if (s && D[o + EV.EV_C] !== 1) s.tags++; break;   // forced (KO) tag-outs not counted
        case EV.ASSIST_IN: if (s) s.assists++; break;
        case EV.ROUND_END: rounds.push({ frames: frames - roundStart, winner: D[o + EV.EV_A], timeout: D[o + EV.EV_C] === 1 }); break;
        default: break;
      }
    }
    for (let p = 0; p < 2; p++) if (v.p[p].combo > stats[p].maxCombo) stats[p].maxCombo = v.p[p].combo;
    if (v.round !== round) { round = v.round; roundStart = frames; for (const c of cpus) c.reset(); }
    if (v.phase === 'matchEnd' || v.matchWinner >= -1) break;
  }
  const winner = v.matchWinner >= -1 ? v.matchWinner : (v.wins[0] > v.wins[1] ? 0 : v.wins[1] > v.wins[0] ? 1 : -1);
  return { winner, wins: [v.wins[0], v.wins[1]], frames, rounds, stats, doing, unfinished: v.matchWinner < -1 };
}

/** n matches of fighter a (left) vs b (right); sides alternate. Numbers are from a's point of view. */
export function runPairing(a, b, n, opts = {}) {
  const A = sideJson(a), B = sideJson(b);
  const la = opts.levels ? opts.levels[0] : 6, lb = opts.levels ? opts.levels[1] : 6;
  const r = { a, b, n, levels: [la, lb], winsA: 0, winsB: 0, draws: 0, rounds: 0, roundFrames: 0, timeouts: 0, unfinished: 0,
    statsA: newStats(), statsB: newStats(), doingA: opts.doing ? new Map() : null, doingB: opts.doing ? new Map() : null,
    skillA: opts.skill ? newSkill() : null, skillB: opts.skill ? newSkill() : null };
  for (let i = 0; i < n; i++) {
    const swap = (i & 1) === 1;
    const seed = ((opts.seed | 0) || 1) * 1000003 + i * 7919 + 1;
    const tr = opts.skill ? skillTracker(swap ? [reactFrames(lb), reactFrames(la)] : [reactFrames(la), reactFrames(lb)]) : null;
    const res = runMatch({ fighters: swap ? [B, A] : [A, B], levels: swap ? [lb, la] : [la, lb], seed, stageId: opts.stage, doing: opts.doing, maxFrames: opts.maxFrames, observer: tr });
    const ia = swap ? 1 : 0;
    if (tr) for (const k of Object.keys(r.skillA)) { r.skillA[k] += tr.stats[ia][k]; r.skillB[k] += tr.stats[1 - ia][k]; }
    if (res.winner === ia) r.winsA++; else if (res.winner === 1 - ia) r.winsB++; else r.draws++;
    if (res.unfinished) r.unfinished++;
    for (const rd of res.rounds) { r.rounds++; r.roundFrames += rd.frames; if (rd.timeout) r.timeouts++; }
    for (const k of STAT_KEYS) {
      if (k === 'maxCombo') { r.statsA.maxCombo = Math.max(r.statsA.maxCombo, res.stats[ia].maxCombo); r.statsB.maxCombo = Math.max(r.statsB.maxCombo, res.stats[1 - ia].maxCombo); }
      else { r.statsA[k] += res.stats[ia][k]; r.statsB[k] += res.stats[1 - ia][k]; }
    }
    if (opts.doing) for (const [dst, src] of [[r.doingA, res.doing[ia]], [r.doingB, res.doing[1 - ia]]]) for (const [k, c] of src) dst.set(k, (dst.get(k) || 0) + c);
  }
  r.winRateA = n ? (r.winsA + r.draws / 2) / n : 0;
  r.avgRoundSeconds = r.rounds ? r.roundFrames / r.rounds / 60 : 0;
  return r;
}

// ---- skill report: how well each side defends, punishes and spends meter (judged from the events) ----
/** Frames after which a level has surely seen something (its slowest perception delay, plus a little). */
export function reactFrames(level) { const L = LEVELS[Math.max(1, Math.min(6, level | 0)) - 1]; return L.delay + L.jitterHi + 3; }
const SKILL_KEYS = ['seen', 'seenBlock', 'seenHitBusy', 'fast', 'fastBlock', 'fastHitBusy', 'busy', 'simul', 'all', 'allBlock', 'pun', 'punHit', 'wpun', 'wpunHit', 'jumps', 'aa', 'jumpBlock', 'jumpHit',
  'grabs', 'techs', 'oath', 'oathCancel', 'supers', 'superReady', 'rounds', 'meterEnd', 'armorAbsorb'];
export function newSkill() { const s = {}; for (const k of SKILL_KEYS) s[k] = 0; return s; }
/**
 * Observer for runMatch: per player, as defender and as attacker.
 *  seen / seenBlock: first contacts of attacks the defender could block and see coming: it was free or guarding
 *    when the attack started (not in a move, the air, hitstun or a knockdown), and the attack started at least
 *    `react` frames before contact (or the jump it comes from did); seenHitBusy: hits taken in a move of its own
 *  fast / fastBlock / fastHitBusy: the same for blockable attacks faster than that (only a held guard stops them)
 *  busy: contacts of attacks that started while it was busy (punishes, counters, frame traps on its own moves)
 *  simul: hits taken in a move, dash or jump it committed to before it could have seen the attack (left out of seen/fast)
 *  all / allBlock: every first contact outside a combo or blockstring
 *  pun / punHit: blocked attacks that left a gap one of the defender's moves fits in, and punished ones
 *  wpun / wpunHit: the same for whiffed attacks in reach
 *  jumps / aa / jumpBlock / jumpHit: jumps at the player and how they ended
 *  grabs / techs: escapable throws suffered and escaped
 *  oath / oathCancel / supers / superReady: meter moves started (oathCancel: as a cancel), frames with a full bar
 */
export function skillTracker(react) {
  const S = [newSkill(), newSkill()];
  const prev = [{}, {}];
  const mvStart = [-1, -1], inst = [0, 0], counted = [-1, -1], freeAtStart = [0, 0], jumpAt = [-1, -1], jumping = [0, 0];
  const projAt = [-1, -1], freeAtProj = [0, 0], commitAt = [-1, -1];
  const committedNow = (o) => o.busy || o.state === 'dashF' || o.state === 'dashB' || o.state === 'prejump';
  const punArm = [0, 0], punUntil = [-1, -1], wpunUntil = [-1, -1];
  const busy = (q) => !!q.move || q.airborne || (q.hitstun | 0) > 0 || q.knockdown || q.state === 'thrown';
  const free = (q) => !q.move && !q.airborne && (q.hitstun | 0) === 0 && (q.blockstun | 0) === 0 && !q.knockdown && q.state !== 'thrown';
  // a move of cpu's fighter that starts hitting within w frames and reaches gap cm (from its feet to their body)
  function fits(cpu, w, gap, feet) {
    const K = cpu.knowledge;
    for (let i = 0; i < K.n; i++) {
      if (K.nHits[i] <= 0 || K.cost[i] > 0 || K.kind[i] === 5 || K.proj[i] || K.airborneMove[i] || !startsAt(K, i, feet)) continue;
      if (K.firstHit[i] <= w - 1 && K.reach[i] + 5 >= gap) return true;
    }
    return false;
  }
  function gapOf(v, d, cpu) { return Math.abs(v.p[d].x - v.p[1 - d].x) * 100 - cpu.opponentKnowledge.bodyFront; }
  const feetOf = (v) => Math.abs(v.p[0].x - v.p[1].x) * 100;
  return {
    stats: S,
    pre(v) { for (let p = 0; p < 2; p++) { const q = v.p[p], o = prev[p]; o.hitstun = q.hitstun | 0; o.blockstun = q.blockstun | 0; o.combo = q.combo | 0; o.airborne = !!q.airborne; o.move = q.move || ''; o.busy = busy(q); o.state = q.state; } },
    post(m, v, frame, cpus) {
      const D = m.events.data;
      for (let k = 0; k < m.events.count; k++) {
        const o = k * EV.EVENT_STRIDE, type = D[o], p = D[o + EV.EV_PLAYER];
        if (p !== 0 && p !== 1) { if (type === EV.ROUND_END) for (let q = 0; q < 2; q++) { S[q].rounds++; S[q].meterEnd += v.p[q].meter | 0; } continue; }
        const d = 1 - p;
        if (type === EV.MOVE_START) {
          mvStart[p] = frame; inst[p]++; freeAtStart[p] = prev[d].busy ? 0 : 1; commitAt[p] = frame;
          const kind = D[o + EV.EV_C];
          if (kind === EV.KIND_OATH) { S[p].oath++; if (D[o + EV.EV_D] === 1) S[p].oathCancel++; }
          if (kind === EV.KIND_SUPER) S[p].supers++;
        } else if (type === EV.HIT || type === EV.BLOCK) {
          const fl = D[o + EV.EV_C];
          if (type === EV.HIT && (fl & EV.FLAG_ARMOR)) { S[d].armorAbsorb++; continue; }
          if (type === EV.HIT && (fl & EV.FLAG_THROW)) {   // a throw punishes too
            if (frame <= punUntil[p] + 30) { S[p].punHit++; punUntil[p] = -1; }
            if (frame <= wpunUntil[p] + 30) { S[p].wpunHit++; wpunUntil[p] = -1; }
            continue;
          }
          if (type === EV.HIT) {
            if (frame <= punUntil[p]) { S[p].punHit++; punUntil[p] = -1; }
            if (frame <= wpunUntil[p]) { S[p].wpunHit++; wpunUntil[p] = -1; }
            if (jumping[d] && prev[d].airborne) { S[p].aa++; jumping[d] = 0; }
            if (jumping[p] && prev[p].airborne) { S[d].jumpHit++; jumping[p] = 0; }
          } else {
            punArm[d] = 1;
            if (jumping[p] && prev[p].airborne) { S[d].jumpBlock++; jumping[p] = 0; }
          }
          const isProj = (fl & EV.FLAG_PROJECTILE) !== 0;
          if (!isProj && !prev[p].move) continue;   // a trait or the stage: no attack to see
          if (counted[p] === inst[p] && !isProj) continue;
          if (prev[d].hitstun > 0 || prev[d].blockstun > 0 || prev[d].combo > 0) continue;
          if (!isProj) counted[p] = inst[p];
          S[d].all++; if (type === EV.BLOCK) S[d].allBlock++;
          const r = react[d];
          const start = isProj ? projAt[p] : mvStart[p], free0 = isProj ? freeAtProj[p] : freeAtStart[p];
          if (start < 0) continue;
          if (!free0) { S[d].busy++; continue; }
          const seen = frame - start >= r || (prev[p].airborne && jumpAt[p] >= 0 && frame - jumpAt[p] >= r);
          const ref = seen && frame - start < r ? jumpAt[p] : start;
          let fault = 0;
          if (type === EV.HIT && committedNow(prev[d])) {
            if (commitAt[d] <= ref + r - 3) { S[d].simul++; continue; }   // pressed before it could have known
            fault = 1;
          }
          if (seen) { S[d].seen++; if (type === EV.BLOCK) S[d].seenBlock++; else if (fault) S[d].seenHitBusy++; }
          else { S[d].fast++; if (type === EV.BLOCK) S[d].fastBlock++; else if (fault) S[d].fastHitBusy++; }
        } else if (type === EV.THROW) { if (D[o + EV.EV_B] > 0) S[d].grabs++; }
        else if (type === EV.THROW_ESCAPE) S[p].techs++;
        else if (type === EV.PROJECTILE_SPAWN) { projAt[p] = frame; freeAtProj[p] = prev[d].busy ? 0 : 1; }
        else if (type === EV.DASH) commitAt[p] = frame;
        else if (type === EV.JUMP) {
          jumpAt[p] = frame; commitAt[p] = frame;
          const dx = Math.abs(v.p[p].x - v.p[d].x) * 100, dir = D[o + EV.EV_A];
          const reach = cpus[d].opponentKnowledge.jumpDist + 60;
          if (!v.p[d].airborne && ((dir === 1 && dx < reach && dx > 40) || (dir === 0 && dx < 110))) { jumping[p] = 1; S[d].jumps++; }
        } else if (type === EV.LAND) jumping[p] = 0;
        else if (type === EV.WHIFF) {
          const q = v.p[p];
          if (free(v.p[d]) && q.move && (q.moveLength | 0) > 0) {
            const rem = (q.moveLength | 0) - (q.moveFrame | 0);
            // it is seen about `react - 3` frames late: only what is left after that counts
            if (rem >= 8 && fits(cpus[d], rem - (react[d] - 3), gapOf(v, d, cpus[d]), feetOf(v))) { S[d].wpun++; wpunUntil[d] = frame + rem + 2; }
          }
        }
      }
      if (v.phase !== 'fight') for (let d = 0; d < 2; d++) { if (punUntil[d] >= 0) punUntil[d]++; if (wpunUntil[d] >= 0) wpunUntil[d]++; }   // super freeze
      for (let d = 0; d < 2; d++) {
        if ((v.p[d].meter | 0) >= 4000) S[d].superReady++;
        if (!punArm[d] || !free(v.p[d])) continue;
        const q = v.p[1 - d];
        if (q.airborne && q.move) continue;   // a rising move: the chance is once it is down again
        punArm[d] = 0;
        if (!q.move || q.movePhase === 'startup' || (q.moveLength | 0) <= 0) continue;
        // reaction-limited: it can act once it is free and has seen the move start (react - 3 frames after)
        const late = mvStart[1 - d] + (react[d] - 3) + 1 - frame;
        const rem = (q.moveLength | 0) - (q.moveFrame | 0) - (late > 0 ? late : 0);
        if (rem >= 3 && fits(cpus[d], rem, gapOf(v, d, cpus[d]), feetOf(v))) { S[d].pun++; punUntil[d] = frame + rem + (late > 0 ? late : 0) + 2; }
      }
    },
  };
}
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '-');
export function fmtSkill(s, matches) {
  return `block seen ${pct(s.seenBlock, s.seen)} (${s.seenBlock}/${s.seen}, pressed ${s.seenHitBusy}) fast ${pct(s.fastBlock, s.fast)} (${s.fastBlock}/${s.fast}, pressed ${s.fastHitBusy}) ` +
    `blockable ${pct(s.seenBlock + s.fastBlock, s.seen + s.fast)} all ${pct(s.allBlock, s.all)} simul ${s.simul} | ` +
    `punish ${pct(s.punHit, s.pun)} (${s.punHit}/${s.pun}) whiff ${pct(s.wpunHit, s.wpun)} (${s.wpunHit}/${s.wpun}) | ` +
    `jumps at it ${s.jumps}: aa ${pct(s.aa, s.jumps)} blocked ${pct(s.jumpBlock, s.jumps)} hit by ${pct(s.jumpHit, s.jumps)} | ` +
    `tech ${pct(s.techs, s.grabs)} (${s.techs}/${s.grabs}) | oath ${(s.oath / matches).toFixed(1)} (cancel ${(s.oathCancel / matches).toFixed(1)}) ` +
    `supers ${(s.supers / matches).toFixed(2)} full-bar ${((s.superReady / matches) | 0)}f meter@end ${s.rounds ? (s.meterEnd / s.rounds) | 0 : 0} armor ${s.armorAbsorb}`;
}

function fmtStats(s, matches) {
  const per = (k) => (s[k] / matches).toFixed(1);
  return `hits ${per('hits')} blocks ${per('blocks')} dmg ${(s.damage / matches) | 0} maxCombo ${s.maxCombo} throws ${per('throws')} techs ${per('techs')} ` +
    `unbinds ${per('unbinds')} pg ${per('perfectGuards')} supers ${per('supers')} vows ${per('vows')} kd ${per('knockdowns')} jumps ${per('jumps')}` +
    (s.tags || s.assists ? ` tags ${per('tags')} assists ${per('assists')}` : '');
}
function line(r) {
  return `${r.a} (L${r.levels[0]}) vs ${r.b} (L${r.levels[1]}): ${r.a} wins ${(100 * r.winRateA).toFixed(0)}% (${r.winsA}-${r.winsB}${r.draws ? `, ${r.draws} draws` : ''}) ` +
    `of ${r.n}; round ${r.avgRoundSeconds.toFixed(1)} s avg, ${r.timeouts} timeouts of ${r.rounds} rounds${r.unfinished ? `, ${r.unfinished} unfinished` : ''}`;
}

function parseArgs(argv) {
  const a = { n: 10, seed: 1, pairs: null, all: false, mirrors: false, levels: [6, 6], stage: 'greybox', json: false, doing: false, workers: 1 };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], val = () => argv[++i];
    if (k === '--n') a.n = Math.max(1, +val() | 0);
    else if (k === '--seed') a.seed = +val() | 0;
    else if (k === '--pairs') a.pairs = val().split(',').filter(Boolean).map((s) => s.split(':'));
    else if (k === '--all') a.all = true;
    else if (k === '--mirrors') a.mirrors = true;
    else if (k === '--levels') { const [x, y] = val().split(':').map((s) => +s | 0); a.levels = [x || 6, y || x || 6]; }
    else if (k === '--stage') a.stage = val();
    else if (k === '--json') a.json = true;
    else if (k === '--doing') a.doing = true;
    else if (k === '--skill') a.skill = true;
    else if (k === '--workers') a.workers = Math.max(1, +val() | 0);
    else if (k === '--help' || k === '-h') { a.help = true; }
    else throw new Error(`unknown option ${k}`);
  }
  return a;
}

function pairList(a) {
  if (a.pairs) return a.pairs;
  if (a.all) {
    const ids = fighterIds(), out = [];
    for (let i = 0; i < ids.length; i++) for (let j = i + (a.mirrors ? 0 : 1); j < ids.length; j++) out.push([ids[i], ids[j]]);
    return out;
  }
  return [['meridian', 'gravel_saint']];
}

async function runParallel(pairs, a) {
  const { Worker } = await import('node:worker_threads');
  const results = new Array(pairs.length);
  let next = 0;
  const self = fileURLToPath(import.meta.url);
  await Promise.all(Array.from({ length: Math.min(a.workers, pairs.length) }, () => new Promise((resolve, reject) => {
    const w = new Worker(self, { workerData: { opts: { ...a, doing: false } } });
    const feed = () => { if (next >= pairs.length) { w.postMessage(null); return; } const i = next++; w.postMessage({ i, pair: pairs[i] }); };
    w.on('message', (msg) => { results[msg.i] = msg.r; report(msg.r, a); feed(); });
    w.on('error', reject);
    w.on('exit', () => resolve());
    feed();
  })));
  return results;
}

function report(r, a) {
  if (a.json) { console.log(JSON.stringify({ ...r, doingA: undefined, doingB: undefined })); return; }
  console.log(line(r));
  if (a.verbose !== false && (a.pairs || !a.all)) {
    console.log(`  ${r.a}: ${fmtStats(r.statsA, r.n)}`);
    console.log(`  ${r.b}: ${fmtStats(r.statsB, r.n)}`);
  }
  if (r.skillA) {
    console.log(`  ${r.a} skill: ${fmtSkill(r.skillA, r.n)}`);
    console.log(`  ${r.b} skill: ${fmtSkill(r.skillB, r.n)}`);
  }
  if (r.doingA) {
    const top = (mp) => [...mp.entries()].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, c]) => `${k} ${c}`).join(', ');
    console.log(`  ${r.a} did: ${top(r.doingA)}`);
    console.log(`  ${r.b} did: ${top(r.doingB)}`);
  }
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (a.help) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 13).join('\n')); return; }
  for (const id of pairList(a).flat().flatMap((x) => x.split('+'))) if (!existsSync(join(ROOT, `data/fighters/${id}.json`))) throw new Error(`no fighter data/fighters/${id}.json`);
  const pairs = pairList(a);
  const t0 = Date.now();
  const results = a.workers > 1 ? await runParallel(pairs, a) : pairs.map(([x, y]) => { const r = runPairing(x, y, a.n, a); report(r, a); return r; });
  // summary: per-fighter win rate over all its pairings, and overall round length
  const per = new Map();
  let rounds = 0, frames = 0, timeouts = 0;
  for (const r of results) {
    rounds += r.rounds; frames += r.roundFrames; timeouts += r.timeouts;
    if (r.a === r.b) continue;
    for (const [id, w, l] of [[r.a, r.winsA, r.winsB], [r.b, r.winsB, r.winsA]]) {
      const e = per.get(id) || { w: 0, l: 0, d: 0 };
      e.w += w; e.l += l; e.d += r.draws; per.set(id, e);
    }
  }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (a.json) { console.log(JSON.stringify({ summary: Object.fromEntries(per), rounds, avgRoundSeconds: rounds ? frames / rounds / 60 : 0, timeouts, seconds: +secs })); return; }
  if (results.length > 1) {
    console.log('-- fighters (win rate over all their pairings)');
    for (const [id, e] of [...per.entries()].sort((x, y) => (y[1].w - y[1].l) - (x[1].w - x[1].l))) {
      const n = e.w + e.l + e.d;
      console.log(`  ${id.padEnd(16)} ${(100 * (e.w + e.d / 2) / (n || 1)).toFixed(1)}%  (${e.w}-${e.l}${e.d ? `-${e.d}` : ''})`);
    }
  }
  console.log(`-- ${results.length} pairing(s), ${rounds} rounds, ${(rounds ? frames / rounds / 60 : 0).toFixed(1)} s per round, ${timeouts} timeouts, ${secs} s`);
}

const isWorker = await (async () => { try { const wt = await import('node:worker_threads'); return !wt.isMainThread && wt.workerData && wt.workerData.opts ? wt : null; } catch { return null; } })();
if (isWorker) {
  const { parentPort, workerData } = isWorker;
  parentPort.on('message', (msg) => {
    if (!msg) { parentPort.close(); return; }
    parentPort.postMessage({ i: msg.i, r: runPairing(msg.pair[0], msg.pair[1], workerData.opts.n, workerData.opts) });
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });
}
