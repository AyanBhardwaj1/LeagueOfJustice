// League of Justice: boot, the loop, and the flow between screens.
// Owner: cse. Contract: docs/CONTRACT.md sections 5-8.
//
// The loop (one rAF):
//   read menu edges (pause) -> 0..4 fixed 60 Hz steps, each: poll input, CPU think, sim step,
//   fill view, hand that step's events to audio and the mode -> render with interpolation alpha
//   -> HUD -> perf. Nothing in the loop allocates.

import { createPerf, speedReport, intText, decText, isSoftwareRenderer } from './core/perf.js';
import { createEventBuffer } from './core/pool.js';
import * as stubs from './modes/stubs.js';
import { createVersus } from './modes/versus.js';
import { createTraining } from './modes/training.js';

const BUILD = 'greybox-0.1';
const STEP_MS = 1000 / 60;
const MAX_STEPS = 4;          // per rAF; beyond this we drop time instead of spiralling
const T_START = performance.now();

// ------------------------------------------------------------------ parts
// real: true once the owner's file is in the tree. A part that fails to import falls back to its stub
// (and logs a real console error, so the smoke test catches it). ?stub=render,ui forces stubs, ?real=x tries x.
const PARTS = {
  sim:    { path: './sim/sim.js',          real: false },   // also view.js + events.js (one unit)
  load:   { path: './data/load.js',        real: true },
  input:  { path: './input/input.js',      real: true },
  render: { path: './render/renderer.js',  real: true },
  audio:  { path: './audio/audio.js',      real: true },
  ui:     { path: './ui/ui.js',            real: true },
  ai:     { path: './ai/cpu.js',           real: true },
};
// Data files known to exist. Fighters: ids with a file in data/fighters/. Stages: ids with a file in data/stages/.
const DATA = {
  fighters: new Set(['meridian', 'gravel_saint']),
  stages: new Set(['greybox', 'tidal_lock']),
  defaultStage: 'greybox',
};

const Q = new URLSearchParams(location.search);
const qList = (k) => (Q.get(k) || '').split(',').map((s) => s.trim()).filter(Boolean);
for (const k of qList('stub')) if (PARTS[k]) PARTS[k].real = false;
for (const k of qList('real')) if (PARTS[k]) PARTS[k].real = true;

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
  settings, perf: createPerf(), stubs: [],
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
  readyMs: -1, titleMs: -1, lastLoadMs: -1,
  maxDraw: 0, maxTri: 0,
  loadTimes: { data: 0, render: 0, audio: 0, begin: 0, music: 0 },   // ms per step of the last match load
};
let viewA = null, viewB = null, viewPrev = null, viewNow = null;
const frameEvents = createEventBuffer(64 * MAX_STEPS);
const IN = new Int32Array(2);
let versus = null, training = null;

// ------------------------------------------------------------------ loading
async function loadParts() {
  const names = Object.keys(PARTS);
  let done = 0;
  const out = {};
  const tasks = names.map(async (name) => {
    const p = PARTS[name];
    if (p.real) {
      try {
        const mod = await import(p.path);
        if (name === 'sim') {
          const [view, events] = await Promise.all([import('./sim/view.js'), import('./sim/events.js')]);
          out.sim = { createMatch: mod.createMatch, step: mod.step, save: mod.save, restore: mod.restore, hash: mod.hash, snapshotSize: mod.snapshotSize, setOption: mod.setOption, resetPositions: mod.resetPositions, createView: view.createView, fillView: view.fillView };
          out.events = events;
        } else out[name] = mod;
      } catch (e) {
        console.error('[boot] ' + name + ' failed to load:', e);
        report(e, 'loading ' + name);
        p.real = false;
      }
    }
    if (!p.real) {
      game.stubs.push(name);
      if (name === 'sim') {
        out.sim = { createMatch: stubs.stubCreateMatch, step: stubs.stubStep, save: stubs.stubSave, restore: stubs.stubRestore, hash: stubs.stubHash, snapshotSize: stubs.stubSnapshotSize, setOption: stubs.stubSetOption, resetPositions: stubs.stubResetPositions, createView: stubs.stubCreateView, fillView: stubs.stubFillView };
        out.events = stubs.stubEvents;
      } else if (name === 'render') out.render = { createRenderer: stubs.stubCreateRenderer };
      else throw new Error('The ' + name + ' part did not load, and it has no stand-in.');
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
      const json = DATA.fighters.has(id) ? await fetchJson('data/fighters/' + id + '.json') : stubs.stubFighter(id);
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
      const json = DATA.stages.has(id) ? await fetchJson('data/stages/' + id + '.json') : stubs.stubStage(id);
      const L = game.parts.load;
      const compiled = L.compileStage ? L.compileStage(json, game.rules) : json;
      return { id, json, compiled };
    })().catch((e) => { stageCache.delete(id); throw e; }));
  }
  return stageCache.get(id);
}

// ------------------------------------------------------------------ flow
async function startMatch(opts) {
  if (state.loading) return;
  state.loading = true;
  const t0 = performance.now();
  try {
    const ids = opts.fighters;
    const cpu = opts.cpu || [0, 0];
    const lt = state.loadTimes;
    const [fa, fb, st] = await Promise.all([getFighter(ids[0]), getFighter(ids[1]), getStage(opts.stage || DATA.defaultStage)]);
    let t1 = performance.now(); lt.data = t1 - t0;
    const R = game.renderer;
    if (R.load) await R.load({ fighters: [fa.json, fb.json], stage: DATA.stages.has(st.id) ? st.json : null });
    let t2 = performance.now(); lt.render = t2 - t1;
    if (game.audio.setFighters) game.audio.setFighters([fa.json.id, fb.json.id]);
    if (game.audio.setStage) game.audio.setStage(DATA.stages.has(st.id) ? st.json : null);
    t1 = performance.now(); lt.audio = t1 - t2;
    endSession();
    const mode = opts.mode === 'training' ? training : versus;
    const seed = opts.seed != null ? opts.seed | 0 : state.matchSeed++;
    const setup = { mode: mode.name, fighters: [fa, fb], stage: st, cpu: [cpu[0] | 0, cpu[1] | 0], seed, ids: [fa.id, fb.id], stageId: st.id };
    state.lastSetup = setup;
    mode.begin(setup);
    t2 = performance.now(); lt.begin = t2 - t1;
    state.mode = mode;
    resyncViews();
    state.paused = false;
    state.running = true;
    T[0] = 0;
    game.ui.show('fight', { mode: mode.name, names: [fa.json.name, fb.json.name], ids: setup.ids, cpu: setup.cpu, stage: st.id });
    const music = (st.json && st.json.music) || st.id;
    t1 = performance.now();
    game.audio.music(music);
    lt.music = performance.now() - t1;
    state.lastLoadMs = performance.now() - t0;
    if (!state.ready) { state.ready = true; state.readyMs = performance.now() - T_START; hideBoot(); }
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

function rematch() {
  const s = state.lastSetup;
  if (!s) return Promise.resolve();
  return startMatch({ mode: s.mode, fighters: s.ids, cpu: s.cpu, stage: s.stageId });
}

game.onMatchOver = (results) => {
  state.matches++;
  if (state.test) { rematch(); return; }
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
  if (game.stubs.length) t += '\nStand-in parts (not real yet): ' + game.stubs.join(', ');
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
const T = new Float64Array(2);     // 0 step accumulator ms, 1 last rAF time (-1 = none yet)
T[1] = -1;
const PIN = new Float64Array(3);   // this frame for perf: 0 frame ms, 1 script ms, 2 gpu ms (-1 unknown)
let loopErrors = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const t0 = performance.now();
  const dtRaw = T[1] < 0 ? STEP_MS : now - T[1];
  T[1] = now;
  const dt = dtRaw > 250 ? 250 : dtRaw < 0 ? 0 : dtRaw;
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
      }
    } else {
      U.tick(inp.menu(0), inp.menu(1));   // same frame's edges per player (input dedupes within 2 ms)
    }
    const live = state.mode && state.mode.session;
    if (live) {
      R.frame(viewPrev, viewNow, state.running ? T[0] / STEP_MS : 1, frameEvents);
      state.mode.afterFrame(viewNow, frameEvents);
      if (game.audio.update) game.audio.update(viewNow);   // footsteps, pan, and music intensity from the view
    } else {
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
    fetchJson('data/rules.json').catch((e) => { report(e, 'rules'); return stubs.stubRules; }),
    fetchJson('data/roster.json').catch((e) => { report(e, 'roster'); return stubs.stubRoster; }),
  ]);
  game.parts = parts;
  game.rules = rules;
  game.roster = roster;
  // ctx.stages = the stages that can be loaded now (the UI makes only these selectable)
  const named = new Map((roster.stages || []).map((s) => [s.id, s.name]));
  game.stages = [...DATA.stages].map((id) => ({ id, name: named.get(id) || (id === 'greybox' ? 'Training room' : id) }));

  progress('Starting the graphics', 0.55);
  game.renderer = parts.render.createRenderer(canvas, { quality: settings.quality });
  game.renderer.resize();
  if (game.renderer.setOptions) game.renderer.setOptions({ reduceFlash: settings.reduceFlash, reduceShake: settings.reduceShake, colorBlind: settings.colorBlind });
  window.addEventListener('resize', () => game.renderer.resize());
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); report(new Error('WebGL context lost'), 'graphics'); });

  progress('Starting controls and sound', 0.65);
  game.input = parts.input.createInput({});
  game.audio = parts.audio.createAudio({ onSubtitle: (text) => { if (settings.subtitles && game.ui) game.ui.subtitles(text); } });
  for (const k in settings.volume) game.audio.setVolume(k, settings.volume[k]);
  const wake = () => { game.audio.resume(); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);

  viewA = parts.sim.createView();
  viewB = parts.sim.createView();
  viewPrev = viewA; viewNow = viewB;
  versus = createVersus(game);
  training = createTraining(game);

  progress('Building the menus', 0.75);
  const ctx = {
    roster, rules, stages: game.stages, input: game.input, audio: game.audio, settings,
    get stats() { return game.renderer.stats; },
    start: (opts) => startMatch(opts),
    rematch, toSelect: () => { endSession(); game.ui.show('select'); game.audio.music(null); },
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
    phase() { return state.mode && state.mode.session ? viewNow.phase : (game.ui.screen || 'menu'); },
    get ready() { return state.ready; },
    get matches() { return state.matches; },
    get simFrames() { return state.simFrames; },
    get stubs() { return game.stubs.slice(); },
    errors,
    perf: game.perf,
    speedReport: makeSpeedReport,
    hash() { const s = state.mode && state.mode.session; return s ? game.parts.sim.hash(s.m) : 0; },
    state, ctx,
    timing() { return { titleMs: state.titleMs, readyMs: state.readyMs, lastLoadMs: state.lastLoadMs, steps: state.loadTimes }; },
  };

  requestAnimationFrame(loop);

  const mode = Q.get('mode');
  if (state.test || mode === 'versus' || mode === 'training') {
    const ids = playableIds();
    const p1 = Q.get('p1') || ids[0], p2 = Q.get('p2') || ids[1] || ids[0];
    const lvl = Q.get('level') ? Number(Q.get('level')) | 0 : 3;
    const cpu = state.test ? [lvl, lvl] : [Number(Q.get('cpu1') || 0) | 0, Number(Q.get('cpu2') || (mode === 'versus' ? lvl : 0)) | 0];
    if (Q.get('seed')) state.matchSeed = Number(Q.get('seed')) | 0 || 1;
    progress('Loading the fight', 0.85);
    state.titleMs = performance.now() - T_START;
    await startMatch({ mode: mode === 'training' ? 'training' : 'versus', fighters: [p1, p2], cpu, stage: Q.get('stage') || DATA.defaultStage });
  } else {
    game.ui.show('title');
    state.titleMs = performance.now() - T_START;
    state.ready = true;
    state.readyMs = state.titleMs;
    progress('Ready', 1);
    hideBoot();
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
  console.error('[boot]', e);
  report(e, 'boot');
  progress('The game could not start: ' + ((e && e.message) || e), 1);
});
