// League of Justice kit generator. Owner: combat. Builds data/fighters/<id>.json from tools/kitgen/fighters/<id>.mjs.
//   node tools/kitgen/build.mjs            rebuild every kit that has a generator
//   node tools/kitgen/build.mjs kiln ...   rebuild those
// Then: node tools/framedata.mjs --check, node tools/framedata.mjs --doc, node tools/kitgen/bound.mjs <ids>.
// The build computes onHit/onBlock, orders keys, strips empty chain cancels, adds tag/fx/animNotes (from the
// fighter module first, else the tables below) and reads voice lines from docs/story/fighters/<id>.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { formatJson, computeAdvantage, loadRules } from '../framedata.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..') + '/';
const rules = loadRules();
const NOTES = (await import('./animnotes.mjs')).default;
const out = ROOT + 'data/fighters/';
const order = ['id','name','kind','input','from','closeWithin','chainOnly','hold','group','version','startup','active','recovery','until','landing','hits','cancel','chain','motion','invuln','armor','cost','requires','feint','counter','projectile','throw','vow','followOnHit','onHit','onBlock','anim','fx','tags','hurtExtra','note'];
function tidy(mv){ const o={}; for(const k of order) if(mv[k]!==undefined) o[k]=mv[k]; for(const k of Object.keys(mv)) if(!(k in o)) o[k]=mv[k]; return o; }

// Tag mode (docs/CONTRACT.md section 11): entry = the attack the partner comes in with, assist = what it does when called.
const TAG = {
  meridian: { entry: 'dH', assist: '236M' },        // running strike in; Brine lance from the side
  gravel_saint: { entry: 'dH', assist: '22M' },     // shoulder in; Bench blast low shockwave
  the_curfew: { entry: 'dH', assist: '22M' },       // Doorway charge in; Caltrops on the floor
  staccato: { entry: 'dH', assist: '214M' },        // Diving shoulder in; Stick flurry
  kiln: { entry: 'dH', assist: '236M' },            // Comet shoulder in; Sun orb
  breaker_nine: { entry: 'dH', assist: '[4]6M' },   // Plate shoulder in; Rail shot
  understory: { entry: 'dH', assist: '236M' },      // in low; Charm pollen
  paper_tiger: { entry: 'dH', assist: '22M' },      // Cannonball in; Giggle gas
};

// Effects, by render's names (src/render/kitfx.js). Key = a move id, or a special group's input (all its L/M/H/oath versions).
// fx: on the move; pfx: on its projectile; FIGHTER_FX: on the fighter. A generator may export its own FX / FIGHTER_FX (slots 17+ do).
const FX = {
  the_curfew: {
    '236': { pfx: 'flare' }, '22': { pfx: 'caltrops' }, '41236': { pfx: 'canister' }, '63214': { fx: { name: 'grappleLine', to: 'target' }, pfx: 'bolt' },
    '214': { fx: { name: 'smoke', from: 'feet' } }, T: { pfx: 'cordon' }, '236236H': { fx: [{ name: 'grappleLine', to: 'ceiling' }, { name: 'smoke', from: 'feet' }] },
  },
  staccato: { 'j.214': { pfx: 'stick' }, '22': { fx: 'spinRing' }, '236236H': { fx: 'afterimage' }, '63214': { fx: 'afterimage' } },
  kiln: {
    '236': { pfx: { name: 'orb', color: '#ffd21a' } }, '214': { fx: 'rayFan', pfx: { name: 'shard', color: '#fff0a0' } }, '41236': { fx: 'tether' },
    '63214': { pfx: 'voidPool' }, '623': { fx: { name: 'energyBeam', from: 'feet', to: 'ceiling', color: '#ffd21a' } },
    '22': { fx: { name: 'afterimage', color: '#141018' } }, '236236H': { fx: [{ name: 'energyBeam', color: '#ffd21a' }, { name: 'portal', color: '#141018' }] },
    '.q': { fx: { name: 'afterimage', color: '#141018' } },
  },
  breaker_nine: {
    '[4]6': { pfx: 'rail' }, '[2]8': { fx: { name: 'magnetField', push: true } }, '236': { fx: 'magnetField' }, '22': { fx: 'magnetField', pfx: 'metal' },
    '623': { fx: { name: 'magnetField', push: true } }, '214': { fx: 'hover' }, T: { fx: 'spike' }, '2T': { fx: 'magnetField' }, '236236H': { fx: 'magnetField' },
  },
  understory: {
    '236': { pfx: { name: 'cloud', color: '#ff8fc8' } }, '214': { fx: 'vines', pfx: 'vine' }, '41236': { fx: 'vineWhip' }, '623': { fx: 'vines' },
    '63214': { fx: 'bulb' }, '22': { fx: 'spores' }, T: { fx: 'sporeBed' }, '236236H': { fx: ['vines', 'spores'] },
  },
  paper_tiger: {
    '236': { pfx: 'streamers' }, '236T': { pfx: 'streamers' }, '22': { fx: { name: 'gas', color: '#ff7fc0', to: 'forward' }, pfx: { name: 'cloud', color: '#ff7fc0' } },
    '41236': { fx: 'streamers' }, T: { fx: 'confetti' }, '2T': { fx: 'confetti' }, '236236H': { fx: ['confetti', 'afterimage'] },
  },
};
const FIGHTER_FX = { breaker_nine: { air: 'hover' } };
const VERS = new Set(['L', 'M', 'H', 'LM', 'MH', 'LH']);
function fxFor(id, mv, own) {
  const t = own || FX[id]; if (!t) return null;
  if (t[mv.id]) return t[mv.id];
  if (mv.id.endsWith('.q') && t['.q']) return t['.q'];
  for (const k of Object.keys(t)) if (mv.id.startsWith(k) && VERS.has(mv.id.slice(k.length)) && mv.kind !== 'normal' && mv.kind !== 'command') return t[k];
  return null;
}

// Voice lines come from story's file, so their rewrites flow in on the next build.
const roster = JSON.parse(fs.readFileSync(ROOT + 'data/roster.json', 'utf8')).fighters;
const norm = (s) => s.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]/g, '');
const byName = new Map(roster.map((r) => [norm(r.name), r.id]));
function storyLines(id, fallback) {
  const file = `docs/story/fighters/${id}.md`;
  if (!fs.existsSync(ROOT + file)) return fallback;
  const md = fs.readFileSync(ROOT + file, 'utf8');
  const section = (h) => { const m = md.match(new RegExp(`^## ${h}[^\\n]*\\n([\\s\\S]*?)(?=^## |$(?![\\s\\S]))`, 'm')); return m ? m[1] : ''; };
  const quotes = (s) => [...s.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const intro = [], versus = {};
  for (const line of section('Intro lines').split('\n')) {
    const vs = line.match(/^\s*-\s*\*\*vs ([^:*]+):?\*\*:?\s*(.*)$/);
    if (vs) { const who = byName.get(norm(vs[1])); const q = quotes(vs[2]); if (who && q.length) versus[who] = q.join(' '); }
    else if (/^\s*-\s/.test(line)) intro.push(...quotes(line).slice(0, 1));
  }
  const win = section('Victory lines').split('\n').filter((l) => /^\s*(\d+\.|-)\s/.test(l)).map((l) => quotes(l).join(' ')).filter(Boolean);
  const sup = (section('Effort and hurt words').match(/\*\*Super:\*\*(.*)/) || [])[1];
  const lines = { ...fallback };
  if (intro.length) lines.intro = intro;
  if (win.length) lines.win = win;
  if (Object.keys(versus).length) lines.versus = versus;
  if (sup && quotes(sup).length) lines.super = quotes(sup);
  lines.source = file;
  return lines;
}

const all = fs.readdirSync(path.join(HERE, 'fighters')).filter((n) => n.endsWith('.mjs')).map((n) => n.slice(0, -4)).sort();
const ids = process.argv.slice(2).length ? process.argv.slice(2) : all;
for (const id of ids) {
  if (!all.includes(id)) { console.error(`no generator tools/kitgen/fighters/${id}.mjs`); process.exitCode = 1; continue; }
  const mod = await import(pathToFileURL(path.join(HERE, 'fighters', id + '.mjs')).href);
  const f = mod.default;
  for (const mv of f.moves) Object.assign(mv, computeAdvantage(mv, rules, f));
  f.moves = f.moves.map(tidy);
  for (const mv of f.moves) if (mv.cancel.includes('chain') && !(mv.chain && mv.chain.length)) mv.cancel = mv.cancel.filter((c) => c !== 'chain');
  for (const mv of f.moves) {
    const e = mv.fx || (mv.projectile && mv.projectile.fx) ? null : fxFor(f.id, mv, mod.FX); if (!e) continue;
    if (e.fx) mv.fx = e.fx;
    if (e.pfx && mv.projectile) mv.projectile.fx = e.pfx;
  }
  if (!f.fx && (mod.FIGHTER_FX || FIGHTER_FX[f.id])) f.fx = mod.FIGHTER_FX || FIGHTER_FX[f.id];
  if (!f.tag && TAG[f.id]) f.tag = TAG[f.id];
  const notes = mod.animNotes || f.animNotes || NOTES[f.id];
  if (notes) { const used = new Set(f.moves.map((m) => m.anim)); f.animNotes = Object.fromEntries(Object.entries(notes).filter(([k]) => used.has(k))); }
  f.lines = storyLines(f.id, f.lines);
  const keys = Object.keys(f), rest = keys.filter((k) => !['moves', 'trait', 'tag', 'fx', 'lines', 'animNotes'].includes(k));
  const g = {}; for (const k of [...rest, 'fx', 'moves', 'trait', 'tag', 'lines', 'animNotes']) if (f[k] !== undefined) g[k] = f[k];
  fs.writeFileSync(out + f.id + '.json', formatJson(g) + '\n');
  const n = f.moves.filter(x => ['normal','command','air'].includes(x.kind)).length;
  console.log(f.id, f.moves.length, 'moves,', n, 'normals; tag', JSON.stringify(f.tag), '; lines', f.lines.intro.length, Object.keys(f.lines.versus || {}).length);
}
