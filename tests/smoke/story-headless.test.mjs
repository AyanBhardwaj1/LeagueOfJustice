// Story mode without a browser (owner: cse): src/modes/story.js over the real chapter files, with a
// stand-in UI (scenes finish at once) and stand-in matches (win or lose on demand). Checks the chapter
// list, the order scenes and fights play in, stand-in fighters/stages named plainly, retry on a loss,
// saves (resume and unlock) and chapter completion. The real fights are versus.js (tested elsewhere).
//
//   node tests/smoke/story-headless.test.mjs

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
let passed = 0, failed = 0;
function check(c, name, info) { if (c) { passed++; console.log('ok ' + name + (info ? '  (' + info + ')' : '')); } else { failed++; console.log('FAIL ' + name + (info ? '  ' + info : '')); } }
const finish = () => { console.log(passed + ' passed, ' + failed + ' failed'); process.exit(failed ? 1 : 0); };
if (!existsSync(join(root, 'data/story/chapter01.json'))) { console.log('skip story-headless: no data/story/chapter01.json yet'); finish(); }

const { createStory, chapterFile } = await import('../../src/modes/story.js');
const json = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const roster = json('data/roster.json');
const mem = new Map();
const storage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
const shown = [], starts = [];
let outcome = 'win';
const tick = () => new Promise((r) => setTimeout(r, 0));
const ui = {
  show(name, args) {
    shown.push({ name, id: args && args.scene ? args.scene.id : '' });
    if (name === 'ending' && typeof args.then === 'function') setTimeout(args.then, 0);
  },
  toast() {},
};
const playable = roster.fighters.filter((f) => f.status !== 'planned').map((f) => f.id);
const stages = new Set(['greybox', 'neon_freight_yard', 'opera_house', 'slate_quarry', 'tidal_lock', 'forest_of_glass', 'glacier_station'].filter((s) => existsSync(join(root, 'data/stages/' + s + '.json'))));
let story = null;
const api = {
  fetchJson: async (p) => json(p), ui, roster: roster.fighters, storage, stages, defaultStage: 'greybox',
  playable: () => playable, difficulty: () => 3,
  start: async (o) => { starts.push(o); setTimeout(() => { if (outcome === 'win') story.onMatchOver({ winner: 0 }); }, 0); },
};
story = createStory(api);

const list = await story.chapters();
check(list.length === 12, 'twelve chapters listed', list.length + ' chapters');
check(list[0].unlocked && !list[1].unlocked, 'only chapter 1 is open at first');

// chapter 1, winning every fight
const ch = json(chapterFile(1));
await story.begin(1);
for (let i = 0; i < 200 && story.chapter; i++) await tick();
const order = ch.sequence.map((s) => s.type);
const scenes = shown.filter((s) => s.name === 'ending').map((s) => s.id);
check(scenes.length === order.filter((t) => t === 'scene').length + 1, 'every scene plays, then the chapter card', scenes.join(' '));
check(starts.length === order.filter((t) => t === 'fight').length, 'every fight starts', starts.length + ' fights');
check(starts.every((s) => s.mode === 'story' && s.cpu[0] === 0 && s.cpu[1] >= 1 && s.cpu[1] <= 6), 'fights are the player against the computer');
check(starts.every((s) => playable.includes(s.fighters[0]) && playable.includes(s.fighters[1]) && stages.has(s.stage)), 'only built fighters and stages are loaded');
const f0 = ch.sequence.find((s) => s.type === 'fight');
check(starts[0].cpu[1] === (f0.cpuLevel || 3), 'cpuLevel from the fight, else the difficulty', 'level ' + starts[0].cpu[1]);
const named = starts.every((s) => s.story.standIns.every((x) => s.story.note.includes(x.name)));
check(named, 'every stand-in is named on the fight card', starts.map((s) => s.story.note || '(none)').join(' | '));
const save = JSON.parse(mem.get('loj.story.v1'));
check(save.done.includes(1) && save.at && save.at.chapter === 2 && save.at.index === 0, 'chapter 1 saved as done, chapter 2 next', mem.get('loj.story.v1'));
const list2 = await story.chapters();
check(list2[1].unlocked && list2[0].done, 'chapter 2 unlocks');

// a loss stays on the fight (the results screen's Rematch retries); resume picks up there
shown.length = 0; starts.length = 0; outcome = 'lose';
await story.begin(2);
for (let i = 0; i < 100; i++) await tick();
check(starts.length === 1 && story.fight && story.fight.id === starts[0].story.fight, 'a lost fight waits for a retry', 'at fight ' + (story.fight && story.fight.id));
const at = JSON.parse(mem.get('loj.story.v1')).at;
const story2 = createStory({ ...api, start: async (o) => { starts.push(o); } });
await story2.begin(2, { resume: true });
check(story2.index === at.index && story2.fight && story2.fight.id === story.fight.id, 'resume starts at the saved fight', 'item ' + story2.index);
finish();
