#!/usr/bin/env node
// League of Justice: headless CPU-vs-CPU balance runner (owner: ai).
//
//   node tools/balance.mjs                                  meridian vs gravel_saint, 10 matches, level 6 vs 6
//   node tools/balance.mjs --pairs meridian:gravel_saint,meridian:the_curfew --n 20
//   node tools/balance.mjs --all [--mirrors] --n 10 --workers 3   every pairing of the fighters in data/fighters
//   node tools/balance.mjs --levels 6:1 --n 20               level 6 (left fighter) vs level 1 (right fighter)
//   node tools/balance.mjs --pairs meridian+staccato:gravel_saint+breaker_nine   2v2 tag teams (point+partner)
//   options: --stage greybox  --seed 1  --json (one JSON line per pairing + summary)  --doing (CPU activity)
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
    step(m, b0, b1);
    fillView(m, v);
    frames++;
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
    statsA: newStats(), statsB: newStats(), doingA: opts.doing ? new Map() : null, doingB: opts.doing ? new Map() : null };
  for (let i = 0; i < n; i++) {
    const swap = (i & 1) === 1;
    const seed = ((opts.seed | 0) || 1) * 1000003 + i * 7919 + 1;
    const res = runMatch({ fighters: swap ? [B, A] : [A, B], levels: swap ? [lb, la] : [la, lb], seed, stageId: opts.stage, doing: opts.doing, maxFrames: opts.maxFrames });
    const ia = swap ? 1 : 0;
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
  if (r.doingA) {
    const top = (mp) => [...mp.entries()].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, c]) => `${k} ${c}`).join(', ');
    console.log(`  ${r.a} did: ${top(r.doingA)}`);
    console.log(`  ${r.b} did: ${top(r.doingB)}`);
  }
}

async function main() {
  const a = parseArgs(process.argv.slice(2));
  if (a.help) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 12).join('\n')); return; }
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
