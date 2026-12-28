// League of Justice UI: data-side unit tests (Node, no DOM).
//   - every fighter and stage in data/roster.json has a look, a silhouette and sentence-case text
//   - only greybox/playable fighters and loadable stages can be picked
//   - settings read flat or nested keys; volumes stored 0..1 show as 0..100
//   - player-facing UI text has no "Breakaway" and no Title Case menu labels
// Owner: ui.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { rosterOf, stagesOf, FIGHTER_LOOK, SLOT_LOOK, STAGE_LOOK } from '../../src/ui/catalog.js';
import { silhouette } from '../../src/ui/silhouette.js';
import { readSetting, PALETTES, DEFAULTS } from '../../src/ui/prefs.js';
import { oathRing } from '../../src/ui/emblem.js';

const ROOT = new URL('../../', import.meta.url).pathname;
let passed = 0, failed = 0;
function check(name, cond, extra = '') {
  if (cond) { passed++; console.log('ok ' + name); }
  else { failed++; console.log('FAIL ' + name + (extra ? ' ' + extra : '')); }
}

const json = JSON.parse(readFileSync(join(ROOT, 'data/roster.json'), 'utf8'));
const roster = rosterOf(json);

check('roster: all 24 fighters load', roster.length === 24, 'got ' + roster.length);
const noLook = json.fighters.filter((f) => !FIGHTER_LOOK[f.id]).map((f) => f.id);
check('roster: every fighter has a look', noLook.length === 0, noLook.join(','));
const pickable = roster.filter((f) => f.selectable).map((f) => f.id);
const shouldPick = json.fighters.filter((f) => f.status === 'greybox' || f.status === 'playable').map((f) => f.id);
check('roster: only greybox or playable fighters can be picked', pickable.join() === shouldPick.join() && pickable.length > 0, pickable.join());
check('roster: city names resolve', roster.every((f) => !f.city || typeof f.city === 'string') && roster.filter((f) => f.city).length >= 20);

let silOk = true, silBad = '';
for (const f of roster) {
  const s = silhouette(f);
  if (!s.startsWith('<svg') || !s.includes('sil-body') || /NaN|undefined/.test(s)) { silOk = false; silBad = f.id; break; }
}
check('silhouettes: every fighter draws without NaN', silOk, silBad);
const tall = roster.reduce((a, b) => (b.height > a.height ? b : a));
const short = roster.reduce((a, b) => (b.height < a.height ? b : a));
const topOf = (svg) => Math.min(...[...svg.matchAll(/[ML]\s*[-\d.]+[ ,]([-\d.]+)/g)].map((m) => +m[1]));
check('silhouettes: height follows the roster (tallest stands higher than shortest)', topOf(silhouette(tall)) < topOf(silhouette(short)), tall.id + ' vs ' + short.id);

// re-cast (docs/RECAST.md): every slot reads as its hero type, by its look even if its id changes
const recast = readFileSync(join(ROOT, 'docs/RECAST.md'), 'utf8');
const recastTypes = [...recast.matchAll(/^\|\s*(\d+)\s*\|\s*([a-z_]+)\s*\|\s*\*{0,2}([^|*]+)[^|]*\|/gm)].map((m) => ({ slot: +m[1], id: m[2], type: m[3].trim() }));
check('recast: table read (24 slots)', recastTypes.length === 24, 'got ' + recastTypes.length);
const typeMiss = recastTypes.filter((r) => { const l = SLOT_LOOK[r.slot - 1]; return !l || l.id !== r.id || !r.type.toLowerCase().startsWith(l.type.toLowerCase().split(' ')[0]); });
check('recast: each slot\'s look carries its hero type', typeMiss.length === 0, typeMiss.map((r) => r.slot + ' ' + r.id).join(','));
check('recast: every fighter shows a type line', roster.every((f) => f.type && /^[A-Z]/.test(f.type)), roster.filter((f) => !f.type).map((f) => f.id).join(','));
const extras = SLOT_LOOK.map((l) => l.extra);
check('recast: no two fighters share an outline shape', new Set(extras).size === extras.length && extras.every(Boolean));
const plain = silhouette({ height: 180, look: { build: 'average', extra: '' } });
check('recast: every outline shape adds to the body', roster.every((f) => silhouette(f).length > silhouette({ height: f.height, look: { build: f.look.build, extra: '' } }).length) && plain.length > 0);
const renamed = rosterOf({ fighters: json.fighters.map((f, i) => (i === 14 ? { ...f, id: 'new_slot_15' } : f)) });
check('recast: a slot keeps its look when story gives it a new id', renamed[14].look.extra === SLOT_LOOK[14].extra && renamed[14].type === SLOT_LOOK[14].type);
const withType = rosterOf({ fighters: json.fighters.map((f, i) => (i === 2 ? { ...f, archetype: 'Grim detective' } : f)) });
check('recast: the roster\'s own type line wins when story adds one', withType[2].type === 'Grim detective');

const stagesNone = stagesOf(json, []);
check('stages: all 12 listed', stagesNone.length === 12, 'got ' + stagesNone.length);
check('stages: every stage has a look', json.stages.every((s) => STAGE_LOOK[s.id]));
check('stages: nothing pickable when main loads nothing', stagesNone.every((s) => !s.selectable));
const stagesSome = stagesOf(json, [{ id: 'greybox', name: 'Grey box room' }, { id: json.stages[0].id, name: json.stages[0].name }]);
check('stages: a loadable room outside the twelve comes first', stagesSome[0].id === 'greybox' && stagesSome[0].selectable && stagesSome.length === 13);
check('stages: a loadable stage of the twelve is pickable', stagesSome.find((s) => s.id === json.stages[0].id).selectable);

const ctx = { settings: { frameCounter: true, volume: { master: 0.5 }, 'volume.sfx': 0.25, colorBlind: 'redgreen' } };
check('settings: flat key', readSetting(ctx, 'frameCounter') === true);
check('settings: nested volume shows 0..100', readSetting(ctx, 'volume.master') === 50);
check('settings: flat dotted volume shows 0..100', readSetting(ctx, 'volume.sfx') === 25);
check('settings: missing key falls back to default', readSetting(ctx, 'volume.music') === Math.round(DEFAULTS['volume.music'] * 100));
check('settings: no ctx is safe', readSetting(null, 'subtitles', true) === true);
check('settings: four colour palettes, the first is standard', PALETTES.length === 4 && PALETTES[0][0] === 'off');

const ring = oathRing({ glow: true });
check('emblem: the oath ring has nine points and a crack', (ring.match(/<polygon/g) || []).length >= 9 && ring.includes('ring-crack'));
check('emblem: gradient ids are unique per ring', oathRing().match(/id="([^"]+)"/)[1] !== oathRing().match(/id="([^"]+)"/)[1]);

// player-facing words: scan UI sources for quoted labels
const files = [];
(function walk(d) { for (const n of readdirSync(d, { withFileTypes: true })) { const p = join(d, n.name); if (n.isDirectory()) walk(p); else if (/\.js$/.test(n.name)) files.push(p); } })(join(ROOT, 'src/ui'));
const src = files.map((f) => readFileSync(f, 'utf8')).join('\n');
check('words: no "Breakaway" shown to players (it is "Unbind")', !/['"`][^'"`\n]*Breakaway[^'"`\n]*['"`]/.test(src));
check('words: Unbind is labelled', /'Unbind'/.test(src));
const titleCase = [...src.matchAll(/label:\s*'([^']+)'/g)].map((m) => m[1]).filter((t) => /^[A-Z][a-z]+ [A-Z][a-z]+/.test(t) && !/^(Player|Gravel|Tidal|Version)/.test(t));
check('words: menu labels are sentence case', titleCase.length === 0, titleCase.join(' | '));
check('words: no alert() in UI', !/\balert\(/.test(src));
check('words: no remote URLs except Google Fonts', !/https?:\/\/(?!fonts\.(googleapis|gstatic)\.com)[a-z]/i.test(src.replace(/\/\/[^\n]*https?:[^\n]*/g, '')));

console.log(`${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
