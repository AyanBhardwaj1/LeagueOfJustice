// League of Justice UI: the DOM overlay over the WebGL canvas.
//
//   import { createUI } from './ui/ui.js';
//   const ui = createUI(document.getElementById('ui'), ctx);
//   ui.show(screen, args)   'title' | 'menu' | 'setup' | 'select' | 'stage' | 'loading' | 'vs' | 'fight'
//                           | 'pause' | 'results' | 'settings' | 'moves' | 'ladder' | 'ending' | 'lessons'
//   ui.hud(view, events)    every rendered frame of a fight; allocation-free
//   ui.training(view, info) every frame in training; allocation-free
//   ui.subtitles(text, speaker, ms, id)
//   ui.tick(edges1, edges2) once per frame while a menu screen is up (input.menu(0), input.menu(1))
//   ui.screen               current screen name;  ui.isMenuOpen()
//
// ctx (from main.js, owner cse):
//   roster (data/roster.json), stages [{id,name}], input, audio, settings, set(key, value),
//   start({mode, fighters, cpu, stage}) -> Promise, rematch(), toSelect(), toMenu(), resume(), pause(),
//   speedReport() -> string, trainingOption(key, value), trainingReset(layout),
//   record(slot), playback(slot), stopRecording(),
//   fighterData(id), speedTest(), ending(id), lessons, lessonStep(), lessonCheck()
// Fight flow (contract section 11): menu Fight -> setup (1 vs 1 or 2 vs 2 Tag, computer or player,
// level 1-6) -> select -> stage -> start({ mode: 'versus' | 'tag', fighters: [a, b] or
// [[a1, a2], [b1, b2]], cpu: [0, level], stage }) -> vs -> fight -> results.
// Every ctx member is optional, so the dev page (src/ui/dev.html) can run the UI alone.
//
// Owner: ui.

import { h } from './dom.js';
import { createHud } from './hud.js';
import { createTrainingOverlay } from './training.js';
import { createBackdrop } from './backdrop.js';
import { readSetting, applyAccessibility } from './prefs.js';
import { rosterOf, stagesOf } from './catalog.js';
import { createTitle } from './screens/title.js';
import { createMainMenu } from './screens/mainmenu.js';
import { createSetup } from './screens/setup.js';
import { createSelect } from './screens/select.js';
import { createStageSelect } from './screens/stage.js';
import { createVs } from './screens/vs.js';
import { createPause } from './screens/pause.js';
import { createResults } from './screens/results.js';
import { createSettings } from './screens/settings.js';
import { createMoveList } from './screens/movelist.js';
import { createLadder } from './screens/ladder.js';
import { createEnding } from './screens/ending.js';
import { createLessons, createLessonBar } from './screens/lessons.js';
import { createStory } from './screens/story.js';
import { createStoryCard } from './storycard.js';
import { parseEnding, sceneBeats } from './story.js';

const STYLES = ['ui.css', 'hud.css', 'screens.css', 'training.css', 'modes.css', 'fight.css'];
const UI_SFX = {
  move: ['ui_move', 0.55], tick: ['ui_move', 0.4], ok: ['ui_ok', 0.9], lock: ['ui_ok', 1], back: ['ui_back', 0.8],
  deny: ['ui_back', 0.5], start: ['ui_start', 1], random: ['ui_move', 0.8], vs: ['announce_riser', 0.7], slam: ['super_flash', 0.35],
  ready: ['ui_start', 0.8], stage: ['ui_start', 1], pause: ['ui_ok', 0.7], resume: ['ui_back', 0.8], tab: ['ui_move', 0.6], toggle: ['ui_ok', 0.6],
};
// announcer lines the HUD banner (or a callout) already shows as text: no subtitle for these during a fight
const BANNER_LINES = new Set(['round_1', 'round_2', 'round_3', 'final_round', 'fight', 'ko', 'double_ko', 'time', 'draw', 'win', 'vow', 'vow_won',
  'round_win', 'round_win_team', 'win_team', 'partner_ko']);

export function createUI(root, ctx = {}) {
  ensureStyles();
  root.classList.add('loj-ui');

  const roster = rosterOf(ctx.roster);
  const stages = stagesOf(ctx.roster, ctx.stages);
  const nameById = new Map(roster.map((f) => [f.id, f.name]));

  // layers, bottom to top
  const backdrop = createBackdrop();
  const hudLayer = h('div.layer.hud-layer');
  const trainLayer = h('div.layer.train-layer');
  const screenLayer = h('div.layer.screen-layer');
  const subLayer = h('div.layer.sub-layer');
  const toastLayer = h('div.layer.toast-layer');
  root.append(backdrop.el, hudLayer, trainLayer, screenLayer, subLayer, toastLayer);

  const byId = new Map(roster.map((f) => [f.id, f]));
  const hud = createHud(hudLayer, { nameOf: (id) => nameById.get(id) || id, fighterOf: (id) => byId.get(id) || null });
  const train = createTrainingOverlay(trainLayer, { ctx });
  const storyCard = createStoryCard(hudLayer);
  hudLayer.appendChild(h('div.writ-tag', 'Writ-bound'));

  // subtitles
  const subBox = h('div.subtitle');
  const subSpeaker = h('span.sub-speaker');
  const subText = h('span.sub-text');
  subBox.append(subSpeaker, subText);
  subLayer.appendChild(subBox);
  let subTimer = 0;
  const hideSub = () => subBox.classList.remove('show');


  const ui = {
    ctx, roster, stages, nameById,
    screen: '', args: null,
    show, back, toast, sound,
    hud(view, events) { hud.update(view, events); if (lessonOn) lessonBar.update(view, events); },
    training(view, info) { train.update(view, info); },
    subtitles,
    tick,
    hide() { show('fight'); },
    isMenuOpen() { return !!current; },
    applySettings,
    setting(key, fallback) { return readSetting(ctx, key, fallback); },
    set(key, value) { if (ctx.set) ctx.set(key, value); else if (ctx.settings) ctx.settings[key] = value; applySettings(); },
    lastStart: null,        // the last start() request, set by stage select
    // args for going back to character select from pause or results: same mode, same opponent kind
    selectArgs(mode, cpu) {
      const ls = ui.lastStart;
      const m = (ls && ls.mode) || mode || 'versus';
      const c = ls ? ls.cpu : cpu;
      return { mode: m, cpu: m === 'training' || !!(c && c[1]), level: (c && c[1]) || (ui.setup && ui.setup.level) || 3 };
    },
    // Quick fight (title and main menu): main picks the fighters and stage (ctx.quickFight); its
    // onPick(req) shows the VS screen with them while the fight loads
    quickFight() {
      if (!ctx.quickFight) { toast('Quick fight is not in this build.'); return; }
      sound('start');
      const box = { p: null, shown: false };
      const later = new Promise((r) => queueMicrotask(() => r(box.p)));
      const onPick = (req) => {
        if (box.shown || !req) return;
        box.shown = true;
        ui.lastStart = Object.assign({}, req);
        show('vs', Object.assign({}, req, { promise: later, quick: true }));
      };
      try { box.p = Promise.resolve(ctx.quickFight({ onPick })); } catch (err) { box.p = Promise.reject(err); }
      box.p.then(() => { if (!box.shown && ui.screen !== 'fight') show('fight'); }, (err) => {
        if (!box.shown) { sound('deny'); toast('Quick fight could not start: ' + (err && err.message ? err.message : 'unknown error'), 4200); }
      });
      if (!box.shown) toast('Quick fight: picking two fighters and a stage\u2026', 1600);
    },
    setup: null,            // the fight setup (screens/setup.js): { format, opponent, level }
    fightIds: null,         // fighter ids of the match on screen (from show('fight', { ids }))
    ladder: null,           // ladder progress (screens/ladder.js)
    story: null,            // the story fight on screen (show('fight', { mode: 'story', story }))
    // fighter files for the move list and the ladder: main's loader if it offers one, else same-site fetch
    fighterData(id) {
      if (!dataCache.has(id)) {
        const p = ctx.fighterData ? Promise.resolve(ctx.fighterData(id))
          : fetch(new URL('../../data/fighters/' + id + '.json', import.meta.url)).then((r) => (r.ok ? r.json() : Promise.reject(new Error('no file for ' + id))));
        dataCache.set(id, p.catch((e) => { dataCache.delete(id); throw e; }));
      }
      return dataCache.get(id);
    },
    // a fighter's ladder ending as beats: ctx.ending(id) if main or story provides it (beats or a
    // data/story scene), else the "## Ladder ending" section of docs/story/fighters/<id>.md
    endingFor(id) {
      if (ctx.ending) {
        return Promise.resolve(ctx.ending(id)).then((e) => {
          if (!e) return null;
          // a data/story scene (type 'scene') keeps cast keys as speakers: map them to names
          if (e.type === 'scene' || e.format === 'loj-story') return { title: e.title || '', beats: sceneBeats(e, e.cast) };
          return { title: e.title || '', beats: e.beats || [] };
        });
      }
      return fetch(new URL('../../docs/story/fighters/' + id + '.md', import.meta.url))
        .then((r) => (r.ok ? r.text() : ''))
        .then((md) => parseEnding(md));
    },
    beginLesson(L) { lessonBar.start(L); lessonOn = true; root.classList.add('in-lesson'); },
    endLesson() { if (!lessonOn) return; lessonOn = false; lessonBar.stop(); root.classList.remove('in-lesson'); },
    get lesson() { return lessonOn ? lessonBar.lesson : null; },
    get lessonRun() { return lessonOn ? lessonBar.run : null; },
  };
  const dataCache = new Map();
  let decreesLoaded = false;
  let lessonOn = false;
  const lessonBar = createLessonBar(hudLayer, ui);

  // screens (built on first use)
  const makers = {
    title: createTitle, menu: createMainMenu, select: createSelect, stage: createStageSelect,
    vs: createVs, pause: createPause, results: createResults, settings: createSettings,
    moves: createMoveList, ladder: createLadder, ending: createEnding, lessons: createLessons,
    setup: createSetup, story: createStory,
  };
  ui.screens = makers;      // src/modes/story.js checks ui.screens.story to come back to the chapter list
  const built = {};
  let current = null;       // screen object or null (fight)
  const stack = [];         // [name, args] for back()

  function get(name) {
    if (!built[name]) {
      const s = makers[name](ui);
      s.el.classList.add('screen', 'scr-' + name);
      screenLayer.appendChild(s.el);
      built[name] = s;
    }
    return built[name];
  }

  function show(name, args) {
    if (name === 'loading') name = 'vs';
    if (name === 'hud') name = 'fight';
    const prevName = ui.screen;
    if (current) {
      current.el.classList.remove('active');
      current.leave && current.leave();
    }
    if (args && args.push && prevName && prevName !== 'fight') stack.push([prevName, ui.args]);
    else if (!args || !args.keepStack) stack.length = 0;
    ui.screen = name;
    ui.args = args || null;
    root.dataset.screen = name;
    if (name === 'fight' && args && (args.teams || args.ids)) ui.fightIds = args.teams || args.ids;
    // a new match (main passes its mode): the story card and the writ-bound edge on player 2's bar
    if (name === 'fight' && args && args.mode) {
      // the Regent's decree names, from his fighter file, once
      const flat = [].concat(...(args.teams || args.ids || []).map((x) => (Array.isArray(x) ? x : [x])));
      if (flat.includes('the_regent') && !decreesLoaded) {
        decreesLoaded = true;
        ui.fighterData('the_regent').then((j) => hud.setDecrees(j && j.trait && j.trait.params && j.trait.params.decrees), () => { decreesLoaded = false; });
      }
      ui.story = args.mode === 'story' ? (args.story || {}) : null;
      storyCard.show(ui.story);
      hudLayer.classList.toggle('writ-bound', !!(ui.story && ui.story.writBound));
    } else if (name === 'menu' || name === 'title' || name === 'story' || name === 'select') {
      if (ui.story) { ui.story = null; storyCard.hide(); hudLayer.classList.remove('writ-bound'); }
    }
    // a lesson lasts while its match does: fight, pause and what pause opens
    if (lessonOn && !(name === 'fight' || name === 'pause' || name === 'settings' || name === 'moves' || (name === 'vs' && args && args.lesson))) ui.endLesson();
    if (name === 'fight') {
      current = null;
      hudLayer.classList.add('active');
      backdrop.set(false);
      return;
    }
    const s = get(name);
    current = s;
    const overGame = name === 'pause' || name === 'results' || ((name === 'settings' || name === 'moves') && args && args.overGame);
    hudLayer.classList.toggle('active', name === 'pause');
    backdrop.set(!overGame, name);
    s.enter && s.enter(args || {});
    s.el.classList.add('active');
    if (name !== 'pause' && name !== 'results') train.setVisible(false);
  }

  function back() {
    const top = stack.pop();
    if (top) show(top[0], Object.assign({}, top[1] || {}, { keepStack: true, push: false }));
    else if (ui.screen === 'select' || ui.screen === 'stage' || ui.screen === 'setup' || (ui.screen === 'settings' && !(ui.args && ui.args.overGame))) { show('menu'); return true; }
    return !!top;
  }

  // ---- input: edges from input.menu() via tick(), plus DOM keys when nobody ticks us
  // Screens get (merged, e1, e2): single-cursor screens read merged (arrows are P2's keys by
  // default, so either player's edges must move the main menu); character select reads e1/e2.
  let lastTick = 0;
  const merged = { up: false, down: false, left: false, right: false, ok: false, back: false, start: false, any: false, player: -1, device: '', padIndex: -1 };
  function tick(e1, e2) {
    lastTick = performance.now();
    if (!current || !current.nav) return;
    if (!e1 && !e2) return;
    let used = false;
    for (const f in merged) {
      if (typeof merged[f] !== 'boolean') continue;
      const v = !!((e1 && e1[f]) || (e2 && e2[f]));
      merged[f] = v;
      if (v) used = true;
    }
    if (!used) return;
    merged.player = e1 && e1.any ? 0 : e2 && e2.any ? 1 : (e1 && e1.player !== undefined ? e1.player : -1);
    merged.device = (e1 && e1.any && e1.device) || (e2 && e2.any && e2.device) || 'keyboard';
    merged.padIndex = e1 && e1.any && e1.padIndex >= 0 ? e1.padIndex : e2 && e2.any && e2.padIndex >= 0 ? e2.padIndex : -1;
    current.nav(merged, e1 || null, e2 || null);
  }

  const KEYMAP = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', Enter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back' };
  const domEdge = { up: false, down: false, left: false, right: false, ok: false, back: false, start: false, any: false, player: 0, device: 'keyboard' };
  window.addEventListener('keydown', (e) => {
    if (!current) return;
    if (performance.now() - lastTick < 300) return;         // input.menu() is driving us
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    if (current.capturing && current.capturing()) return;
    const k = KEYMAP[e.code];
    for (const f in domEdge) if (typeof domEdge[f] === 'boolean') domEdge[f] = false;
    domEdge.any = true;
    if (k) domEdge[k] = true;
    if (e.code === 'Escape') domEdge.start = true;
    current.nav && current.nav(domEdge, domEdge, null);
    if (k) e.preventDefault();
  });
  root.addEventListener('pointerdown', () => { if (ctx.audio && ctx.audio.resume) ctx.audio.resume(); }, { capture: true });

  function subtitles(text, speaker, ms, id) {
    if (!readSetting(ctx, 'subtitles', true)) return;
    if (!text) { hideSub(); return; }
    if (id && BANNER_LINES.has(id) && ui.screen === 'fight') return;   // the banner already shows it
    subSpeaker.textContent = speaker && speaker !== 'announcer' ? (nameById.get(speaker) || speaker) : '';
    subSpeaker.style.display = subSpeaker.textContent ? '' : 'none';
    subText.textContent = text;
    subBox.classList.add('show');
    clearTimeout(subTimer);
    subTimer = setTimeout(hideSub, ms > 0 ? ms + 600 : 2800);
  }

  let toastTimer = 0;
  const toastEl = h('div.toast');
  toastLayer.appendChild(toastEl);
  function toast(text, ms = 2200) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // UI cues through the audio module's own UI sounds (src/audio: ui_move, ui_ok, ui_back, ui_start)
  function sound(name) {
    const a = ctx.audio;
    if (!a) return;
    if (a.ui) { a.ui(name); return; }
    const s = UI_SFX[name];
    if (s && a.play) a.play(s[0], s[1]);
  }

  function applySettings() { applyAccessibility(root, ctx); }
  applySettings();

  // training overlay visibility follows the mode
  const trainUpdate = train.update;
  train.update = (view, info) => { if (ui.screen === 'fight' || ui.screen === 'pause') { train.setVisible(true); trainUpdate(view, info); } };

  return ui;
}

function ensureStyles() {
  if (typeof document === 'undefined') return;
  for (const f of STYLES) {
    const href = new URL('../../styles/' + f, import.meta.url).href;
    let found = false;
    for (const l of document.querySelectorAll('link[rel="stylesheet"]')) if (l.href === href) { found = true; break; }
    if (found) continue;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
}
