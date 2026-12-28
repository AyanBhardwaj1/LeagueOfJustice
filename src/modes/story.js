// Story mode (owner: cse): plays data/story/chapterNN.json (format: docs/story/format.md, owner story).
// A chapter is a sequence of scenes and fights played in order:
//   scene -> ui.show('ending', { scene, cast, title, then }) (ui's scene player: narration, lines with the
//            speaker, title cards; any attack button advances, Back twice skips), then the next item;
//   fight -> a best-of-three versus match through main's startMatch: the player is p1, the computer p2 at
//            the fight's cpuLevel (or the story difficulty). Win: the next item. Lose: the results screen,
//            whose Rematch retries the same fight (format: onLose "retry").
// Progress (current chapter and item, chapters done) is saved in localStorage after every item.
//
// Fighters or stages that are not built yet: the fight still plays, with a built fighter (or the grey-box
// room) standing in, and the fight card and the HUD say so plainly ("Velvet Hammer is not built yet:
// Kiln stands in"). story.standIns lists every stand-in of the running fight; nothing is hidden.
//
// No per-frame work here: the match loop is versus.js's; this file only runs between items.

const SAVE_KEY = 'loj.story.v1';
const CHAPTERS = 12;

export function chapterFile(n) { return 'data/story/chapter' + String(n).padStart(2, '0') + '.json'; }

// api (from main.js): { fetchJson(path), start(opts) -> Promise, ui, playable() -> [ids], stages: Set,
//                       defaultStage, difficulty() -> 1..6, storage (localStorage or null), roster }
export function createStory(api) {
  const story = {
    name: 'story',
    chapter: null,        // the chapter JSON being played
    index: -1,            // position in chapter.sequence
    fight: null,          // the fight item being played, or null
    standIns: [],         // [{ role: 'p1'|'p2'|'stage', wanted, used, name }] for the current fight
    busy: false,
    save: load(api.storage),
    cache: new Map(),     // chapter number -> Promise of JSON

    // chapter list for the story menu: [{ chapter, id, title, playAs, city, minutes, summary, done, unlocked,
    //                                     resume (item index or -1), missing: { fighters: [...], stages: [...] } }]
    async chapters() {
      const out = [];
      const list = await Promise.all(range(CHAPTERS).map((n) => story.get(n).catch(() => null)));
      for (let k = 0; k < list.length; k++) {
        const c = list[k];
        if (!c) continue;
        const n = c.chapter || k + 1;
        out.push({
          chapter: n, id: c.id, title: c.title, playAs: c.playAs, city: c.city, minutes: c.minutes, summary: c.summary,
          done: story.save.done.includes(n),
          unlocked: n === 1 || story.save.done.includes(n - 1) || story.save.unlockAll === true,
          resume: story.save.at && story.save.at.chapter === n ? story.save.at.index : -1,
          missing: missingFor(c),
        });
      }
      return out;
    },

    get(n) {
      if (!story.cache.has(n)) {
        const p = api.fetchJson(chapterFile(n)).then((c) => {
          if (!c || c.format !== 'loj-story' || !Array.isArray(c.sequence)) throw new Error(chapterFile(n) + ' is not a loj-story chapter');
          return c;
        });
        p.catch(() => story.cache.delete(n));
        story.cache.set(n, p);
      }
      return story.cache.get(n);
    },

    // Start chapter n at its beginning, or where the save left it (resume: true).
    async begin(n, opts) {
      const o = opts || {};
      const c = await story.get(n);
      story.chapter = c;
      const at = story.save.at;
      story.index = o.resume && at && at.chapter === c.chapter && at.index >= 0 && at.index < c.sequence.length ? at.index : 0;
      story.play();
      return story.status();
    },

    // Play the current item.
    play() {
      const c = story.chapter;
      if (!c) return;
      if (story.index >= c.sequence.length) { story.complete(); return; }
      persist({ chapter: c.chapter, index: story.index });
      const it = c.sequence[story.index];
      if (it.type === 'scene') {
        story.fight = null;
        api.ui.show('ending', {
          scene: it, cast: c.cast, title: c.title + ' \u00b7 ' + (it.title || ''), story: { chapter: c.chapter, id: it.id },
          then: () => story.next(),
        });
      } else if (it.type === 'fight') {
        story.playFight(it);
      } else {
        story.next();   // unknown item: skip it (tests/story keeps the files to the format)
      }
    },

    next() {
      story.index++;
      story.play();
    },

    playFight(f) {
      const c = story.chapter;
      story.fight = f;
      story.standIns = [];
      const ok = new Set(api.playable());
      const pick = (role, wanted, avoid) => {
        if (ok.has(wanted)) return wanted;
        const used = standInFor(wanted, avoid, [...ok], api.roster);
        story.standIns.push({ role, wanted, used, name: nameOf(wanted, api.roster), usedName: nameOf(used, api.roster) });
        return used;
      };
      const p1 = pick('p1', f.p1 || c.playAs, null);
      const p2 = f.mirror ? p1 : pick('p2', f.p2, p1);
      let stage = f.stage;
      if (!api.stages.has(stage)) {
        story.standIns.push({ role: 'stage', wanted: stage, used: api.defaultStage, name: stage, usedName: api.defaultStage });
        stage = api.defaultStage;
      }
      const level = clamp((f.cpuLevel | 0) || api.difficulty(), 1, 6);
      return api.start({
        mode: 'story', fighters: [p1, p2], cpu: [0, level], stage,
        story: {
          chapter: c.chapter, chapterTitle: c.title, fight: f.id, hint: f.hint || '', writBound: !!f.writBound, mirror: !!f.mirror,
          rules: f.rules || null, forceAreaChange: f.forceAreaChange || null, area: f.area || 1,
          standIns: story.standIns.slice(), note: standInNote(story.standIns),
        },
      }).catch((e) => {
        // could not load: back to the menu with the reason (the save still points at this fight)
        api.ui.show('menu');
        if (api.ui.toast) api.ui.toast('This story fight could not start: ' + ((e && e.message) || e));
      });
    },

    // main.js calls this instead of showing the results when a story match ends. true = handled.
    onMatchOver(results) {
      if (!story.fight) return false;
      if (results.winner === 0) { story.fight = null; story.next(); return true; }
      return false;   // lost (or a draw): the results screen; its Rematch retries the same fight
    },

    complete() {
      const c = story.chapter;
      if (!story.save.done.includes(c.chapter)) story.save.done.push(c.chapter);
      persist(c.chapter < CHAPTERS ? { chapter: c.chapter + 1, index: 0 } : null);
      const end = { type: 'scene', id: c.id + '.complete', title: 'Chapter complete', beats: [{ card: 'Chapter ' + c.chapter + ' complete' }, { card: c.complete || c.title }] };
      story.fight = null;
      api.ui.show('ending', { scene: end, cast: c.cast, title: c.title, then: api.ui.screens && api.ui.screens.story ? 'story' : 'menu' });
      story.chapter = null;
      story.index = -1;
    },

    status() {
      return { chapter: story.chapter ? story.chapter.chapter : 0, index: story.index, fight: story.fight ? story.fight.id : '', standIns: story.standIns.slice(), save: JSON.parse(JSON.stringify(story.save)) };
    },

    end() { story.chapter = null; story.index = -1; story.fight = null; },
  };

  function persist(at) {
    story.save.at = at;
    if (api.storage) { try { api.storage.setItem(SAVE_KEY, JSON.stringify(story.save)); } catch (e) { /* storage refused */ } }
  }

  function missingFor(c) {
    const ok = new Set(api.playable());
    const fighters = new Set(), stages = new Set();
    for (const it of c.sequence) {
      if (it.type !== 'fight') continue;
      if (it.p1 && !ok.has(it.p1)) fighters.add(it.p1);
      if (it.p2 && !ok.has(it.p2)) fighters.add(it.p2);
      if (it.stage && !api.stages.has(it.stage)) stages.add(it.stage);
    }
    return { fighters: [...fighters], stages: [...stages] };
  }

  return story;
}

function load(storage) {
  const s = { done: [], at: null, unlockAll: false };
  if (!storage) return s;
  try {
    const j = JSON.parse(storage.getItem(SAVE_KEY) || 'null');
    if (j && Array.isArray(j.done)) s.done = j.done.filter((n) => Number.isInteger(n));
    if (j && j.at && Number.isInteger(j.at.chapter) && Number.isInteger(j.at.index)) s.at = j.at;
    if (j && j.unlockAll === true) s.unlockAll = true;
  } catch (e) { /* a broken save starts fresh */ }
  return s;
}

// A built fighter to stand in for one that is not built yet: same role in the roster if there is one,
// else the first built fighter that is not `avoid`. Deterministic, so a retry meets the same stand-in.
function standInFor(wanted, avoid, built, roster) {
  const want = (roster || []).find((f) => f.id === wanted);
  const role = want && (want.style || want.archetype || want.role);
  if (role) {
    const same = built.find((id) => id !== avoid && (roster.find((f) => f.id === id) || {}).style === role);
    if (same) return same;
  }
  return built.find((id) => id !== avoid) || built[0];
}

function nameOf(id, roster) {
  const f = (roster || []).find((x) => x.id === id);
  return (f && f.name) || id;
}

function standInNote(list) {
  if (!list.length) return '';
  return list.map((s) => s.role === 'stage'
    ? 'The stage ' + s.name + ' is not built yet: the training room stands in.'
    : s.name + ' is not built yet: ' + s.usedName + ' stands in.').join(' ');
}

function range(n) { const a = []; for (let i = 1; i <= n; i++) a.push(i); return a; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
