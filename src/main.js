// League of Justice: boot, the loop, and the flow between screens.
// Owner: cse. Contract: docs/CONTRACT.md sections 5-8.
//
// The loop (one rAF):
//   read menu edges (pause) -> 0..4 fixed 60 Hz steps, each: poll input, CPU think, sim step,
//   fill view, hand that step's events to audio and the mode -> render with interpolation alpha
//   -> HUD -> perf. Nothing in the loop allocates.

import { createPerf, speedReport, intText, decText, isSoftwareRenderer } from './core/perf.js';
import { createEventBuffer } from './core/pool.js';
import { createVersus } from './modes/versus.js';
import { createTraining } from './modes/training.js';
import { createWarmup } from './modes/warm.js';
import { createTag } from './modes/tag.js';
import { createStory } from './modes/story.js';

const BUILD = 'greybox-0.1';
const STEP_MS = 1000 / 60;
const MAX_STEPS = 4;          // per rAF; beyond this we drop time instead of spiralling
const T_START = performance.now();

// ------------------------------------------------------------------ parts
// Every part is real; there are no stand-ins. A part that fails to import stops the boot with a visible
// error (and a console error, so the smoke test catches it). Imported in parallel so the progress line is real.
const PARTS = {
  sim:    './sim/sim.js',          // also view.js + events.js (one unit)
  load:   './data/load.js',
  input:  './input/input.js',
  render: './render/renderer.js',
  audio:  './audio/audio.js',
  ui:     './ui/ui.js',
  ai:     './ai/cpu.js',
};
// Stages with a file in data/stages/ (the UI offers only these). Fighters come from the roster: those whose
// status is playable or greybox have a file in data/fighters/.
const DATA = {
  stages: new Set(['greybox', 'neon_freight_yard', 'opera_house', 'slate_quarry', 'tidal_lock', 'forest_of_glass', 'glacier_station']),
  defaultStage: 'greybox',
};

const Q = new URLSearchParams(location.search);

// ------------------------------------------------------------------ page bits
const $ = (id) => document.getElementById(id);
const canvas = $('gl');
const uiRoot = $('ui');
const bootEl = $('boot'), bootLine = $('boot-line'), bootBar = $('boot-bar');
const errEl = $('err');

function progress(text, frac) {
  if (bootLine) bootLine.textContent = text;
  if (bootBar && frac != null) bootBar.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
}
function hideBoot() { if (bootEl) { bootEl.classList.add('done'); setTimeout(() => { bootEl.style.display = 'none'; }, 400); } }

const errors = [];
function report(e, where) {
  const msg = (e && (e.stack || e.message)) || String(e);
  errors.push({ where, msg, t: Math.round(performance.now() - T_START) });
  if (errEl) { errEl.textContent = 'Something broke (' + where + '): ' + ((e && e.message) || String(e)); errEl.style.display = 'block'; }
}
window.addEventListener('error', (ev) => report(ev.error || ev.message, 'page'));
window.addEventListener('unhandledrejection', (ev) => report(ev.reason, 'promise'));

// ------------------------------------------------------------------ settings
const SETTINGS_KEY = 'loj.settings.v1';
const settings = {
  frameCounter: false, reduceFlash: false, reduceShake: false, colorBlind: false, largeText: false, subtitles: true,
  quality: 'auto',
  storyLevel: 3,        // computer level in story fights that do not set their own
  rumble: true, rumbleStrength: 0.8,
  volume: { master: 0.8, music: 0.7, sfx: 0.9, voice: 0.9 },
};
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
  if (saved && typeof saved === 'object') {
    for (const k in settings) if (k in saved && k !== 'volume') settings[k] = saved[k];
    if (saved.volume) Object.assign(settings.volume, saved.volume);
  }
} catch (e) { /* storage refused (sandboxed frame): defaults */ }
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } }
if (Q.get('fc') === '1') settings.frameCounter = true;

// ------------------------------------------------------------------ state
const game = {
  parts: null, rules: null, roster: null, stages: null,
  renderer: null, input: null, audio: null, ui: null,
  settings, perf: createPerf(),
  onMatchOver: null, resyncViews: null,
};
const state = {
  mode: null,           // versus | training mode object while a session exists
  running: false,       // stepping the sim (false = paused or results)
  paused: false,
  loading: false,
  lastSetup: null,      // for rematch
  matchSeed: 1,
  test: Q.get('test') === 'cpu',
  stopAt: Q.get('frames') ? Number(Q.get('frames')) | 0 : 0,
  simFrames: 0,
  matches: 0,
  ready: false,
  bench: false,         // perf's speed test owns the canvas and its own loop; ours stays out
  loadStep: '', loadStepAt: 0, renderPending: false,   // what a match load is waiting on (for tests and the stall warning)
  readyMs: -1, titleMs: -1, lastLoadMs: -1,
  maxDraw: 0, maxTri: 0,
  loadTimes: { data: 0, render: 0, audio: 0, begin: 0, music: 0 },   // ms per step of the last match load
};
let viewA = null, viewB = null, viewPrev = null, viewNow = null;
const frameEvents = createEventBuffer(64 * MAX_STEPS);
const IN = new Int32Array(2);
let versus = null, ladder = null, tag = null, training = null, warm = null, storyVs = null, story = null;

// ------------------------------------------------------------------ loading
async function loadParts() {
  const names = Object.keys(PARTS);
  let done = 0;
  const out = {};
  const tasks = names.map(async (name) => {
    try {
      const mod = await import(PARTS[name]);
      if (name === 'sim') {
        const [view, events] = await Promise.all([import('./sim/view.js'), import('./sim/events.js')]);
        out.sim = { createMatch: mod.createMatch, step: mod.step, save: mod.save, restore: mod.restore, hash: mod.hash, snapshotSize: mod.snapshotSize, setOption: mod.setOption, resetPositions: mod.resetPositions, createView: view.createView, fillView: view.fillView };
        out.events = events;
      } else out[name] = mod;
    } catch (e) {
      console.error('[boot] ' + name + ' failed to load:', e);
      throw new Error('The ' + name + ' part did not load: ' + ((e && e.message) || e));
    }
    done++;
    progress('Loading the game (' + done + ' of ' + names.length + ' parts)', 0.05 + 0.45 * (done / names.length));
  });
  await Promise.all(tasks);
  // flatten to the shape modes use: parts.sim.*, parts.events.*, parts.ai.createCpu, ...
  return {
    sim: out.sim, events: out.events, load: out.load,
    input: out.input, render: out.render, audio: out.audio, ui: out.ui, ai: out.ai,
  };
}

async function fetchJson(path) {
  const r = await fetch(path);
  if (!r.ok) throw new Error(path + ': HTTP ' + r.status);
  return r.json();
}

const fighterCache = new Map();
const stageCache = new Map();
function getFighter(id) {
  if (!fighterCache.has(id)) {
    fighterCache.set(id, (async () => {
      const json = await fetchJson('data/fighters/' + id + '.json');
      const compiled = game.parts.load.compileFighter(json, game.rules);
      return { id, json, compiled };
    })().catch((e) => { fighterCache.delete(id); throw e; }));
  }
  return fighterCache.get(id);
}
function getStage(id) {
  if (!DATA.stages.has(id)) id = DATA.defaultStage;
  if (!stageCache.has(id)) {
    stageCache.set(id, (async () => {
      const json = await fetchJson('data/stages/' + id + '.json');
      const L = game.parts.load;
      const compiled = L.compileStage ? L.compileStage(json, game.rules) : json;
      return { id, json, compiled };
    })().catch((e) => { stageCache.delete(id); throw e; }));
  }
  return stageCache.get(id);
}

// ------------------------------------------------------------------ flow
// 'random' (or an empty id) in a fighter slot: any playable fighter not already picked (if one is left).
function resolveIds(list) {
  const pool = playableIds();
  const out = list.slice();
  for (let i = 0; i < out.length; i++) {
    if (out[i] && out[i] !== 'random') continue;
    const free = pool.filter((id) => !out.includes(id));
    const from = free.length ? free : pool;
    out[i] = from[Math.floor(Math.random() * from.length)];
  }
  return out;
}

// Loading steps report what they wait for (progress line, state.loadStep, console.info timings), and an
// optional step (the renderer's skinned models and stage scene files) never holds the fight back: after
// RENDER_WAIT_MS the fight starts with what is ready (puppets, grey-box room) while the rest streams in.
const RENDER_WAIT_MS = 6000;
const STALL_WARN_MS = 5000;
function loadStep(name, frac) {
  state.loadStep = name;
  state.loadStepAt = performance.now();
  progress(name, frac);
}
// Resolves true when p settles within ms, false on timeout (p keeps running). Rejections propagate.
function within(p, ms) {
  let timer = 0;
  return Promise.race([
    Promise.resolve(p).then(() => true),
    new Promise((res) => { timer = setTimeout(() => res(false), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// opts: { mode: 'versus' | 'ladder' | 'tag' | 'training', fighters: [a, b] or (tag) [[a1, a2], [b1, b2]] point first,
//         cpu: [lvl, lvl] (0 = human), stage, seed?, lesson? (training) }
async function startMatch(opts) {
  if (state.loading) return;
  state.loading = true;
  if (warm) warm.stop();
  const t0 = performance.now();
  try {
    const kind = opts.mode === 'training' ? 'training' : opts.mode === 'tag' ? 'tag' : opts.mode === 'ladder' ? 'ladder' : opts.mode === 'story' ? 'story' : 'versus';
    const isTag = kind === 'tag';
    if (isTag && !(Array.isArray(opts.fighters[0]) && Array.isArray(opts.fighters[1]))) throw new Error('Tag needs two fighters a side: fighters: [[a1, a2], [b1, b2]]');
    // flat ids: 1v1 [a, b]; tag [a1, a2, b1, b2]
    const flat = resolveIds(isTag ? [opts.fighters[0][0], opts.fighters[0][1], opts.fighters[1][0], opts.fighters[1][1]] : [opts.fighters[0], opts.fighters[1]]);
    const cpu = opts.cpu || [0, 0];
    const lt = state.loadTimes;
    // the stage's theme and ambience take seconds to build: start that first, in parallel with the loading
    if (game.audio.prepare) { try { game.audio.prepare(opts.stage || DATA.defaultStage); } catch (e) { console.warn('[load] audio.prepare:', e && e.message); } }
    const stall = setInterval(() => {
      const w = performance.now() - state.loadStepAt;
      if (state.loadStep && w > STALL_WARN_MS) console.warn('[load] still waiting on "' + state.loadStep + '" after ' + Math.round(w) + ' ms');
    }, STALL_WARN_MS);
    try {
      loadStep('Loading the fighters and the stage', 0.86);
      const [st, ...ents] = await Promise.all([getStage(opts.stage || DATA.defaultStage), ...flat.map(getFighter)]);
      const teams = isTag ? [[ents[0], ents[1]], [ents[2], ents[3]]] : null;
      const fa = isTag ? teams[0][0] : ents[0], fb = isTag ? teams[1][0] : ents[1];   // the two on point
      let t1 = performance.now(); lt.data = t1 - t0;
      const R = game.renderer;
      const stageJson = DATA.stages.has(st.id) ? st.json : null;
      loadStep('Building the stage and the fighters', 0.9);
      state.renderPending = false;
      if (R.load) {
        const rl = R.load({ fighters: [fa.json, fb.json], partners: isTag ? [teams[0][1].json, teams[1][1].json] : null, stage: stageJson });
        if (!(await within(rl, RENDER_WAIT_MS))) {
          // models / scene files still coming: fight now, they appear when ready
          state.renderPending = true;
          const tr = t1;
          console.warn('[load] the renderer is still loading after ' + RENDER_WAIT_MS + ' ms; starting the fight with what is ready');
          rl.then(() => { state.renderPending = false; console.info('[load] renderer finished ' + Math.round(performance.now() - tr) + ' ms after it started'); },
            (e) => { state.renderPending = false; console.error('[load] the renderer failed late:', e); report(e, 'loading graphics'); });
        }
      }
      let t2 = performance.now(); lt.render = t2 - t1;
      loadStep('Tuning the sound', 0.94);
      try {
        // fighter JSON (audio reads id, name, moves); in tag the pairs, so partner voices are ready before the first tag
        if (game.audio.setFighters) {
          if (isTag) game.audio.setFighters([[teams[0][0].json, teams[0][1].json], [teams[1][0].json, teams[1][1].json]],
            [[teams[0][0].json.name, teams[0][1].json.name], [teams[1][0].json.name, teams[1][1].json.name]]);
          else game.audio.setFighters([fa.json, fb.json], [fa.json.name, fb.json.name]);
        }
        if (game.audio.setStage) game.audio.setStage(stageJson);
      } catch (e) { console.error('[load] sound setup failed (the fight goes on silent):', e); report(e, 'loading sound'); }
      t1 = performance.now(); lt.audio = t1 - t2;
      loadStep('Starting the fight', 0.97);
      endSession();
      const mode = kind === 'training' ? training : kind === 'tag' ? tag : kind === 'ladder' ? ladder : kind === 'story' ? storyVs : versus;
      const seed = opts.seed != null ? opts.seed | 0 : state.matchSeed++;
      const setup = {
        mode: mode.name, fighters: [fa, fb], teams, stage: st, cpu: [cpu[0] | 0, cpu[1] | 0], seed,
        ids: [fa.id, fb.id], teamIds: isTag ? [[flat[0], flat[1]], [flat[2], flat[3]]] : null, stageId: st.id,
        lesson: opts.lesson || null, story: opts.story || null,
      };
      const mm = mode.begin(setup);
      // a story fight that starts in the stage's second area (format: fight.area, 1-based)
      if (kind === 'story' && setup.story && (setup.story.area | 0) > 1 && mm) game.parts.sim.setOption(mm, 'area', (setup.story.area | 0) - 1);
      state.lastSetup = setup;
      t2 = performance.now(); lt.begin = t2 - t1;
      state.mode = mode;
      resyncViews();
      state.paused = false;
      state.running = true;
      T[0] = 0;
      game.ui.show('fight', {
        mode: mode.name, names: [fa.json.name, fb.json.name], ids: setup.ids, cpu: setup.cpu, stage: st.id,
        teams: setup.teamIds, lesson: setup.lesson, story: setup.story,
      });
      const music = (st.json && st.json.music) || st.id;
      t1 = performance.now();
      game.audio.music(music);
      lt.music = performance.now() - t1;
      state.lastLoadMs = performance.now() - t0;
      state.loadStep = '';
      console.info('[load] ' + mode.name + ' ' + setup.ids.join(' vs ') + ' on ' + st.id + ': data ' + Math.round(lt.data) + ' ms, graphics ' + Math.round(lt.render) +
        ' ms' + (state.renderPending ? ' (still streaming)' : '') + ', sound ' + Math.round(lt.audio) + ' ms, sim ' + Math.round(lt.begin) + ' ms, total ' + Math.round(state.lastLoadMs) + ' ms');
      if (!state.ready) { state.ready = true; state.readyMs = performance.now() - T_START; hideBoot(); }
    } finally { clearInterval(stall); state.loadStep = ''; }
  } catch (e) {
    console.error('[match] could not start:', e);
    report(e, 'starting a match');
    throw e;
  } finally {
    state.loading = false;
  }
}

function resyncViews() {
  const s = state.mode && state.mode.session;
  if (!s) return;
  game.parts.sim.fillView(s.m, viewA);
  game.parts.sim.fillView(s.m, viewB);
  viewPrev = viewA; viewNow = viewB;
  T[0] = 0;
}
game.resyncViews = resyncViews;

function endSession() {
  if (state.mode) state.mode.end();
  state.mode = null;
  state.running = false;
  state.paused = false;
}

// Settings -> Speed test: perf's benchmark (src/modes/bench.js) in place, no URL needed (a hosted page may
// not pass a query to the page). Our loop stands aside until the bench hands back with onExit.
// options (optional, for perf's tests): frames, pre, auto, p1, p2, stage, level, seed, warm, probe
async function speedTest(options) {
  if (state.bench || state.loading) return null;
  if (warm) warm.stop();
  endSession();
  state.bench = true;
  try {
    const b = await import('./modes/bench.js');
    return await b.startBench(game, {
      getFighter, getStage, hideBoot, progress, report, Q: new URLSearchParams(), canvas, build: BUILD, stages: DATA.stages,
      inPlace: true, options,
      onAgain: () => { state.bench = false; return speedTest(); },
      onExit: () => { state.bench = false; game.audio.music(null); game.ui.show('menu'); },
    });
  } catch (e) {
    state.bench = false;
    report(e, 'speed test');
    throw e;
  }
}

// opts.onPick(req): called with the request just before the load starts (ui shows the VS reveal with it)
async function quickFight(opts) {
  const ids = playableIds();
  const a = ids[Math.floor(Math.random() * ids.length)];
  const rest = ids.filter((x) => x !== a);
  const b = rest.length ? rest[Math.floor(Math.random() * rest.length)] : a;
  // a finished stage if any is marked so, else any real stage, else the training room
  const all = await Promise.all([...DATA.stages].map((id) => getStage(id).catch(() => null)));
  const real = all.filter((x) => x && x.id !== 'greybox');
  const done = real.filter((x) => x.json && (x.json.status === 'finished' || x.json.status === 'playable'));
  const pool = done.length ? done : real.length ? real : all.filter(Boolean);
  const st = pool.length ? pool[Math.floor(Math.random() * pool.length)].id : DATA.defaultStage;
  const req = { mode: 'versus', fighters: [a, b], cpu: [0, 3], stage: st };
  if (opts && typeof opts.onPick === 'function') { try { opts.onPick(req); } catch (e) { console.error('[quick fight] onPick:', e); } }
  return startMatch(req);
}

function rematch() {
  const s = state.lastSetup;
  if (!s) return Promise.resolve();
  return startMatch({ mode: s.mode, fighters: s.teamIds || s.ids, cpu: s.cpu, stage: s.stageId, lesson: s.lesson, story: s.story });
}

game.onMatchOver = (results) => {
  state.matches++;
  if (state.test) { rematch(); return; }
  if (state.mode === storyVs && story && results.winner === 0) {
    // a story fight won: straight on to the next scene (a loss shows the results; Rematch retries)
    endSession();
    game.audio.music(null);
    story.onMatchOver(results);
    return;
  }
  state.running = false;
  game.ui.show('results', results);
};

function pause() {
  if (!state.mode || state.paused || !state.running) return;
  state.paused = true;
  state.running = false;
  game.ui.show('pause', { mode: state.mode.name, training: state.mode === training ? training.info : null });
}
function resume() {
  if (!state.mode || !state.paused) return;
  state.paused = false;
  state.running = true;
  T[0] = 0;
  game.ui.show('fight', { mode: state.mode.name, resumed: true });
}

function setSetting(key, value) {
  if (key.startsWith('volume.')) {
    const k = key.slice(7);
    settings.volume[k] = value;
    game.audio.setVolume(k, value);
  } else {
    settings[key] = value;
    if (key === 'reduceFlash' || key === 'reduceShake' || key === 'colorBlind' || key === 'quality') {
      if (game.renderer.setOptions) game.renderer.setOptions({ [key]: value });
    }
    if (key === 'largeText') document.documentElement.classList.toggle('large-text', !!value);
    if ((key === 'rumble' || key === 'rumbleStrength') && game.input.setOptions) game.input.setOptions({ [key]: value });
    if (key === 'frameCounter') fcShow(!!value);
  }
  saveSettings();
}

// ------------------------------------------------------------------ speed report
function speedEnv() {
  const st = (game.renderer && game.renderer.stats) || {};
  const mem = performance.memory;
  let gpuName = st.gpuName, gpuVendor = st.gpuVendor;
  if (!gpuName) {
    try {
      const gl = canvas.getContext('webgl2');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) { gpuName = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL); gpuVendor = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL); }
    } catch (e) { /* ignore */ }
  }
  const s = state.lastSetup;
  return {
    game: 'League of Justice', build: BUILD, when: new Date().toISOString(),
    userAgent: navigator.userAgent, platform: (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform,
    gpuRenderer: gpuName, gpuVendor, dpr: window.devicePixelRatio,
    cssW: window.innerWidth, cssH: window.innerHeight, canvasW: canvas.width, canvasH: canvas.height,
    internalW: st.internalW, internalH: st.internalH, scale: st.scale,
    drawCalls: st.drawCalls, triangles: st.triangles, drawCallsMax: state.maxDraw, trianglesMax: state.maxTri,
    jsHeapMB: mem ? mem.usedJSHeapSize / 1048576 : null, jsHeapLimitMB: mem ? mem.jsHeapSizeLimit / 1048576 : null,
    gpuMemMB: st.gpuMemMB != null ? st.gpuMemMB : null, timerQuery: !!st.timerQuery,
    mode: s ? s.mode + (s.cpu[0] || s.cpu[1] ? ' (computer ' + s.cpu.join('/') + ')' : '') : 'menus',
    fighters: s ? s.ids.join(' vs ') : '', stage: s ? s.stageId : '',
    cores: navigator.hardwareConcurrency, deviceMemory: navigator.deviceMemory,
  };
}
function makeSpeedReport() {
  let t = speedReport(game.perf, speedEnv());
  t += '\nFirst playable: ' + (state.readyMs >= 0 ? (state.readyMs / 1000).toFixed(2) + ' s' : 'not yet') + ', title shown at ' + (state.titleMs >= 0 ? (state.titleMs / 1000).toFixed(2) + ' s' : '?') + ', last match load ' + (state.lastLoadMs >= 0 ? (state.lastLoadMs / 1000).toFixed(2) + ' s' : '?');
  return t;
}

// ------------------------------------------------------------------ frame counter (allocation-free)
// Doubles live in Float64Arrays, never in module-level lets: a module `let` holding a double boxes a
// new HeapNumber on every store in V8. The overlay sums per frame and prints every 30 frames with
// pre-built number strings; percentiles (1% low etc.) are in the speed report.
const fcEl = $('fc');
const fcNodes = {};
const FC = new Float64Array(8);    // 0 sum frame ms, 1 worst frame, 2 sum script, 3 worst script, 4 sum gpu, 5 gpu samples, 6 frames
let fcOn = false, fcSoftware = null;
function fcBuild() {
  if (!fcEl || fcEl.firstChild) return;
  const parts = [['FPS ', 'fps'], ['  worst ', 'worst'], [' ms', null], ['\nscript ', 'sc'], ['/', 'scMax'], [' ms  gpu ', 'gpu'], [' ms  draws ', 'dc'], ['  tris ', 'tri'], ['k', null], ['\n', 'sw']];
  for (const [label, key] of parts) {
    fcEl.appendChild(document.createTextNode(label));
    if (key) { const n = document.createTextNode(''); fcEl.appendChild(n); fcNodes[key] = n; }
  }
}
function fcShow(on) {
  fcOn = on;
  FC.fill(0);
  if (!fcEl) return;
  fcBuild();
  fcEl.style.display = on ? 'block' : 'none';
}
function fcUpdate() {
  if (!fcOn) return;
  const f = PIN[0], sc = PIN[1], g = PIN[2];
  FC[0] += f; if (f > FC[1]) FC[1] = f;
  FC[2] += sc; if (sc > FC[3]) FC[3] = sc;
  if (g >= 0) { FC[4] += g; FC[5] += 1; }
  FC[6] += 1;
  if (FC[6] < 30) return;
  const st = game.renderer.stats;
  fcNodes.fps.nodeValue = intText(FC[0] > 0 ? (1000 * FC[6]) / FC[0] : 0);
  fcNodes.worst.nodeValue = decText(FC[1]);
  fcNodes.sc.nodeValue = decText(FC[2] / FC[6]);
  fcNodes.scMax.nodeValue = decText(FC[3]);
  fcNodes.gpu.nodeValue = FC[5] > 0 ? decText(FC[4] / FC[5]) : 'n/a';
  fcNodes.dc.nodeValue = intText(st ? st.drawCalls : 0);
  fcNodes.tri.nodeValue = intText(st ? st.triangles / 1000 : 0);
  if (fcSoftware === null && st) {
    fcSoftware = isSoftwareRenderer(st.gpuName) === true;
    fcNodes.sw.nodeValue = fcSoftware ? 'Software renderer: frame rates here are not real' : '';
  }
  FC.fill(0);
}

// ------------------------------------------------------------------ the loop
// 0 step accumulator ms, 1 last rAF time (-1 = none yet), 2 smoothed frame interval ms
const T = new Float64Array(3);
T[1] = -1; T[2] = STEP_MS;
const PIN = new Float64Array(3);   // this frame for perf: 0 frame ms, 1 script ms, 2 gpu ms (-1 unknown)
let loopErrors = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (state.bench) { T[1] = -1; return; }
  const t0 = performance.now();
  const dtRaw = T[1] < 0 ? STEP_MS : now - T[1];
  T[1] = now;
  let dt = dtRaw > 250 ? 250 : dtRaw < 0 ? 0 : dtRaw;
  if (dtRaw < 100) T[2] += (dtRaw - T[2]) * 0.05;
  // A display at about 60 Hz: snap each frame to exactly one step (rAF jitter would otherwise give
  // 0 steps then 2, and a press in the 0-step frame waits a frame), and draw the newest step (alpha 1)
  // instead of interpolating a step behind. Faster displays keep the accumulator and interpolation.
  const lock60 = T[2] > 15.2 && T[2] < 18.2;
  if (lock60 && dt > STEP_MS - 4 && dt < STEP_MS + 4) dt = STEP_MS;
  let acc = T[0];
  frameEvents.clear();
  const mode = state.mode;
  const s = mode && mode.session;
  const R = game.renderer, U = game.ui, inp = game.input;
  try {
    const edges = inp.menu();
    if (s && state.running) {
      if (edges.pause && !state.test) pause();
      else {
        const sim = game.parts.sim, A = game.audio;
        acc += dt;
        let n = 0;
        while (acc >= STEP_MS && n < MAX_STEPS) {
          const bits = inp.poll();
          mode.inputs(bits, viewNow, s.m.events, IN);
          sim.step(s.m, IN[0], IN[1]);
          const t = viewPrev; viewPrev = viewNow; viewNow = t;
          sim.fillView(s.m, viewNow);
          frameEvents.append(s.m.events);
          A.events(s.m.events);
          mode.afterStep(viewNow, s.m.events);
          acc -= STEP_MS;
          n++;
          state.simFrames++;
          if (state.stopAt && state.simFrames >= state.stopAt) { state.running = false; break; }
          if (state.mode !== mode) break;    // a rematch inside afterStep replaced the session
        }
        if (acc >= STEP_MS) acc = acc % STEP_MS;   // too slow to catch up: drop the backlog, never spiral
        T[0] = acc;
        // pad rumble from this frame's events; stopped between rounds
        const ph = viewNow.phase;
        if (ph === 'roundEnd' || ph === 'matchEnd' || ph === 'transition') inp.stopRumble();
        else inp.rumble(frameEvents);
      }
    } else {
      inp.stopRumble();   // paused, results or menus (does nothing unless a pad is still rumbling)
      U.tick(inp.menu(0), inp.menu(1));   // same frame's edges per player (input dedupes within 2 ms)
    }
    const live = state.mode && state.mode.session;
    if (live) {
      R.frame(viewPrev, viewNow, !state.running || lock60 ? 1 : T[0] / STEP_MS, frameEvents);
      state.mode.afterFrame(viewNow, frameEvents);
      if (game.audio.update) game.audio.update(viewNow);   // footsteps, pan, and music intensity from the view
    } else if (!state.loading) {
      // menus: the stage backdrop. Not while a match loads: the VS screen or boot card covers the canvas,
      // and on a slow GPU the frames would queue in front of the shader compiles and uploads the load waits on.
      R.frame(null, null, 1, frameEvents);
    }
  } catch (e) {
    if (loopErrors++ < 5) { console.error('[loop]', e); report(e, 'the loop'); }
    if (state.mode) { state.running = false; }
  }
  const st = R.stats;
  if (st) {
    if (st.drawCalls > state.maxDraw) state.maxDraw = st.drawCalls;
    if (st.triangles > state.maxTri) state.maxTri = st.triangles;
  }
  PIN[0] = dtRaw;
  PIN[1] = performance.now() - t0;
  PIN[2] = st && st.gpuMs >= 0 ? st.gpuMs : -1;
  game.perf.pushFrom(PIN);
  fcUpdate();
}

// ------------------------------------------------------------------ boot
async function boot() {
  progress('Loading the game', 0.03);
  const [parts, rules, roster] = await Promise.all([
    loadParts(),
    fetchJson('data/rules.json'),
    fetchJson('data/roster.json'),
  ]);
  game.parts = parts;
  game.rules = rules;
  game.roster = roster;
  // ctx.stages = the stages that can be loaded now (the UI makes only these selectable)
  const named = new Map((roster.stages || []).map((s) => [s.id, s.name]));
  game.stages = [...DATA.stages].map((id) => ({ id, name: named.get(id) || (id === 'greybox' ? 'Training room' : id) }));

  progress('Starting the graphics', 0.55);
  // ?quality=low|medium|high and ?models=0 (procedural puppets only) for tests and slow machines
  game.renderer = parts.render.createRenderer(canvas, { quality: Q.get('quality') || settings.quality, models: Q.get('models') !== '0' });
  game.renderer.resize();
  if (game.renderer.setOptions) game.renderer.setOptions({ reduceFlash: settings.reduceFlash, reduceShake: settings.reduceShake, colorBlind: settings.colorBlind });
  window.addEventListener('resize', () => game.renderer.resize());
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); report(new Error('WebGL context lost'), 'graphics'); });

  progress('Starting controls and sound', 0.65);
  game.input = parts.input.createInput({ rumble: settings.rumble, rumbleStrength: settings.rumbleStrength });
  game.audio = parts.audio.createAudio({ onSubtitle: (text) => { if (settings.subtitles && game.ui) game.ui.subtitles(text); } });
  for (const k in settings.volume) game.audio.setVolume(k, settings.volume[k]);
  if (game.audio.setRules) game.audio.setRules(rules);
  const wake = () => { game.audio.resume(); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);

  viewA = parts.sim.createView();
  viewB = parts.sim.createView();
  viewPrev = viewA; viewNow = viewB;
  versus = createVersus(game);
  ladder = createVersus(game, 'ladder');
  storyVs = createVersus(game, 'story');
  tag = createTag(game);
  training = createTraining(game);

  progress('Building the menus', 0.75);
  const ctx = {
    roster, rules, stages: game.stages, input: game.input, audio: game.audio, settings,
    get stats() { return game.renderer.stats; },
    start: (opts) => startMatch(opts),
    rematch, toSelect: () => { endSession(); game.ui.show('select'); game.audio.music(null); },
    fighterData: (id) => getFighter(id).then((f) => f.json),
    // story mode (src/modes/story.js): chapter list, start or resume a chapter, where it stands
    storyChapters: () => story.chapters(),
    storyStart: (n, o) => { endSession(); return story.begin(n, o); },
    get story() { return story.status(); },
    // title -> Quick fight: a random built fighter each, vs the computer at level 3, on a finished stage
    quickFight: (o) => quickFight(o),
    // ui may call this when a stage is highlighted or picked, before start(), so its music is ready at round 1
    prepareStage: (id) => { if (game.audio.prepare) game.audio.prepare(id); },
    speedTest,
    get inFight() { return !!state.mode; },   // a fight session exists (running or paused)
    toMenu: () => { endSession(); game.ui.show('menu'); game.audio.music(null); },
    pause, resume,
    set: setSetting,
    speedReport: makeSpeedReport,
    trainingOption: (k, v) => training.option(k, v),
    trainingReset: (layout) => training.reset(layout),
    record: (slot) => training.record(slot),
    playback: (slot) => training.playback(slot),
    stopRecording: () => training.stopRecording(),
    get training() { return training.info; },
    get trainingInfo() { return training.info; },
    build: BUILD,
  };
  game.ctx = ctx;
  game.ui = parts.ui.createUI(uiRoot, ctx);
  story = createStory({
    fetchJson, start: startMatch, ui: game.ui, playable: playableIds, stages: DATA.stages, defaultStage: DATA.defaultStage,
    difficulty: () => settings.storyLevel | 0 || 3, storage: (() => { try { return window.localStorage; } catch (e) { return null; } })(),
    roster: roster.fighters || [],
  });
  if (settings.largeText) document.documentElement.classList.add('large-text');
  fcShow(settings.frameCounter);

  window.addEventListener('keydown', (e) => {
    if (e.repeat || isBound(e.code)) return;
    if (e.code === 'Backquote') { setSetting('frameCounter', !settings.frameCounter); return; }
    if (state.mode === training && state.running && training.key(e.code)) e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode && state.running && !state.test && state.mode.humans() > 0) pause();
  });

  window.__loj = {
    build: BUILD,
    get renderer() { return game.renderer; },
    get view() { return viewNow; },
    // the sim phase while the fight screen is up, else the UI screen (pause, results, menus)
    phase() { const scr = game.ui.screen; return state.mode && state.mode.session && (!scr || scr === 'fight') ? viewNow.phase : (scr || 'menu'); },
    get ready() { return state.ready; },
    get matches() { return state.matches; },
    get simFrames() { return state.simFrames; },
    stubs: [],   // no stand-in parts remain (kept so older test scripts still read it)
    data: DATA,
    get story() { return story ? story.status() : null; },
    errors,
    perf: game.perf,
    speedReport: makeSpeedReport,
    hash() { const s = state.mode && state.mode.session; return s ? game.parts.sim.hash(s.m) : 0; },
    state, ctx,
    get warm() { return warm ? { frames: warm.frames, running: warm.running, done: warm.done, ms: Math.round(warm.ms), error: warm.error ? String(warm.error.message || warm.error) : null } : null; },
    timing() { return { titleMs: state.titleMs, readyMs: state.readyMs, lastLoadMs: state.lastLoadMs, steps: state.loadTimes, waiting: state.loadStep, waitingMs: state.loadStep ? Math.round(performance.now() - state.loadStepAt) : 0, renderPending: state.renderPending }; },
  };

  // perf's benchmark (src/modes/bench.js, owner perf) owns its own loop: one sim step per drawn frame
  if (Q.get('mode') === 'bench') { const b = await import('./modes/bench.js'); return b.startBench(game, { getFighter, getStage, hideBoot, progress, report, Q, canvas, build: BUILD, stages: DATA.stages }); }
  requestAnimationFrame(loop);

  const mode = Q.get('mode');
  if (mode === 'story') {
    game.ui.show('title');
    state.titleMs = performance.now() - T_START;
    state.ready = true; state.readyMs = state.titleMs;
    hideBoot();
    await story.begin(Number(Q.get('chapter')) | 0 || 1, { resume: Q.get('resume') === '1' });
  } else if (state.test || mode === 'versus' || mode === 'training' || mode === 'tag') {
    const ids = playableIds();
    const p1 = Q.get('p1') || ids[0], p2 = Q.get('p2') || ids[1] || ids[0];
    const lvl = Q.get('level') ? Number(Q.get('level')) | 0 : 3;
    const cpu = state.test ? [lvl, lvl] : [Number(Q.get('cpu1') || 0) | 0, Number(Q.get('cpu2') || (mode === 'versus' || mode === 'tag' ? lvl : 0)) | 0];
    if (Q.get('seed')) state.matchSeed = Number(Q.get('seed')) | 0 || 1;
    progress('Loading the fight', 0.85);
    state.titleMs = performance.now() - T_START;
    const fighters = mode === 'tag' ? [[p1, Q.get('p1b') || p2], [p2, Q.get('p2b') || p1]] : [p1, p2];
    await startMatch({ mode: mode === 'training' ? 'training' : mode === 'tag' ? 'tag' : 'versus', fighters, cpu, stage: Q.get('stage') || DATA.defaultStage });
  } else {
    game.ui.show('title');
    state.titleMs = performance.now() - T_START;
    state.ready = true;
    state.readyMs = state.titleMs;
    progress('Ready', 1);
    hideBoot();
    // While the title and menus are up: fetch and compile the first two fighters (so the first match
    // loads faster) and run a throwaway headless match in 6 ms slices so the sim and CPU code is
    // optimized before round 1 (see modes/warm.js). ?warm=0 turns it off.
    if (Q.get('warm') !== '0') {
      warm = createWarmup(game, () => performance.now(), (e) => { console.error('[warm-up] the throwaway match threw:', e); report(e, 'warm-up'); });
      const ids = playableIds();
      Promise.all([getFighter(ids[0]), getFighter(ids[1] || ids[0]), getStage(DATA.defaultStage)])
        .then(([a, b, st]) => { if (!state.mode && !state.loading) warm.start([a, b], st); })
        .catch((e) => console.warn('[warm-up] skipped:', e && e.message));
    }
  }
}

// true when the player bound this key to a fight action (input's bindings), so our hotkeys stay out of the way
function isBound(code) {
  const b = game.input && game.input.bindings;
  const players = b && b.players;
  if (!players) return false;
  for (let p = 0; p < players.length; p++) {
    const keys = players[p] && players[p].keys;
    if (!keys) continue;
    for (const action in keys) { const list = keys[action]; if (Array.isArray(list) && list.indexOf(code) >= 0) return true; }
  }
  return false;
}

function playableIds() {
  const f = (game.roster.fighters || []).filter((x) => x.status !== 'planned').map((x) => x.id);
  return f.length ? f : ['meridian', 'gravel_saint'];
}

boot().catch((e) => {
  window.__lojBootFailed = String((e && e.message) || e);   // tests stop waiting on this
  console.error('[boot]', e);
  report(e, 'boot');
  progress('The game could not start: ' + ((e && e.message) || e), 1);
});
