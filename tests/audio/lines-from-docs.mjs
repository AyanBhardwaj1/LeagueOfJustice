// Audio desk tool: rebuild data/audio/lines.json from the story docs, so the fighters' spoken
// lines follow docs/story/fighters/<id>.md word for word (its "Effort and hurt words" and
// "Taunts" sections). One-syllable grunts (light, medium, hurt light) stay synthesized from
// data/audio/voices.json and are not taken here.
//
//   node tests/audio/lines-from-docs.mjs          write data/audio/lines.json
//   node tests/audio/lines-from-docs.mjs --check  only report which fighters are out of date
//
// extractLines(markdown) is also used by tests/audio/audio.test.mjs.

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

// Which label in "Effort and hurt words" goes to which situation (first match wins).
const LABELS = [
  [/^super/i, 'super'],
  [/^temper rises \(first/i, 'temper1'],  // Caber's temper steps (the top step is a roar, no words)
  [/^temper rises \(second/i, 'temper2'],
  [/^(big throw|armou?r spend)/i, 'trait_spend'],
  [/^armou?r gain/i, null],
  [/^(trait|stance|arc between|step between|false projectile)/i, 'trait'],
  [/^on-beat/i, 'counter'],
  [/^throw/i, 'throw'],
  [/^heavy/i, 'heavy'],
  [/^hurt heavy/i, 'hurt_heavy'],
  [/^knocked down/i, 'knockdown'],
  [/^ko/i, 'ko'],
  [/^perfect guard/i, 'perfect_guard'],
  [/^(light|medium|hurt light)/i, null],
];

// Speech presets per fighter (pitch and rate of the browser voice), chosen for each type.
// Fighters not listed get a pitch from their effort voice (voices.json f0) and rate 1.
const PRESET = {
  meridian: { pitch: 1.05, rate: 1.1 },      // warm, quick
  gravel_saint: { pitch: 0.6, rate: 0.8 },   // slow, very low
  the_curfew: { pitch: 0.8, rate: 0.9 },     // night detective: low, level, unhurried
  staccato: { pitch: 1.1, rate: 1.3 },       // stick acrobat: fast, young
  kiln: { pitch: 1.15, rate: 1.15 },         // golden hero: bright, sure
  breaker_nine: { pitch: 0.85, rate: 0.95 }, // magnetism master: measured
  understory: { pitch: 0.8, rate: 0.8 },     // plant controller: slow, calm
  paper_tiger: { pitch: 1.25, rate: 1.2 },   // chaos trickster: high, quick
};

function section(md, name) {
  const re = new RegExp(`^## ${name}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm');
  const m = md.match(re);
  return m ? m[1] : '';
}
function quotes(line) {
  const out = [];
  const re = /"([^"]+)"|“([^”]+)”/g;
  let m;
  while ((m = re.exec(line)) !== null) out.push((m[1] || m[2]).replace(/[*_]/g, '').trim()); // no markdown emphasis in speech
  return out;
}
export function extractLines(md) {
  const lines = {};
  const add = (sit, t) => { (lines[sit] = lines[sit] || []).push(t); };
  for (const raw of section(md, 'Effort and hurt words').split('\n')) {
    const m = raw.match(/^\s*-\s*\*\*([^*]+?):?\*\*:?\s*(.*)$/);
    if (!m) continue;
    const label = m[1].trim();
    const hit = LABELS.find(([re]) => re.test(label));
    if (!hit || hit[1] === null) continue;
    for (const q of quotes(m[2])) add(hit[1], q);
  }
  for (const raw of section(md, 'Taunts').split('\n')) {
    if (!/^\s*-/.test(raw)) continue;
    const q = quotes(raw);
    if (q.length) add('taunt', q[0]);
  }
  // Gender, for picking a speech voice: from the pronouns in the bio.
  const bio = section(md, 'Bio').toLowerCase();
  const she = (bio.match(/\b(she|her|hers|herself)\b/g) || []).length;
  const he = (bio.match(/\b(he|him|his|himself)\b/g) || []).length;
  const gender = she > he ? 'f' : he > she ? 'm' : '';
  return { lines, gender };
}

export function buildLinesFile() {
  const dir = join(root, 'docs/story/fighters');
  const roster = JSON.parse(readFileSync(join(root, 'data/roster.json'), 'utf8'));
  const ids = (roster.fighters || roster).map(f => f.id);
  const voices = JSON.parse(readFileSync(join(root, 'data/audio/voices.json'), 'utf8')).voices;
  const fighters = {};
  for (const id of ids) {
    const file = join(dir, `${id}.md`);
    if (!existsSync(file)) continue;
    const { lines, gender } = extractLines(readFileSync(file, 'utf8'));
    if (!Object.keys(lines).length) continue;
    const f0 = voices[id] ? voices[id].f0 : 150;
    const pre = PRESET[id] || { pitch: Math.round(Math.min(1.4, Math.max(0.6, f0 / (gender === 'f' ? 200 : 125))) * 100) / 100, rate: 1 };
    fighters[id] = { voice: { gender, pitch: pre.pitch, rate: pre.rate }, lines };
  }
  return {
    note: 'Owner: audio. Made by tests/audio/lines-from-docs.mjs from docs/story/fighters/<id>.md (word for word from "Effort and hurt words" and "Taunts"); rerun it when the story docs change. Spoken through the browser\'s speech voice where there is one (gender picks a voice when the browser names it; pitch and rate shape it; no voice imitates any actor or character) and always sent as a subtitle. Situations: super, trait, trait_spend, throw, heavy, counter, hurt_heavy, knockdown, ko, perfect_guard, taunt, temper1 and temper2 (the steps of Caber\'s temper). One-syllable grunts stay synthesized (voices.json words).',
    fighters,
  };
}

export function formatLinesFile(d) {
  const out = ['{', '  "note": ' + JSON.stringify(d.note) + ',', '  "fighters": {'];
  const ids = Object.keys(d.fighters);
  ids.forEach((id, i) => {
    const f = d.fighters[id];
    out.push(`    ${JSON.stringify(id)}: {`);
    out.push(`      "voice": ${JSON.stringify(f.voice)},`);
    out.push('      "lines": {');
    const sits = Object.keys(f.lines);
    sits.forEach((s, j) => out.push(`        ${JSON.stringify(s)}: ${JSON.stringify(f.lines[s])}${j < sits.length - 1 ? ',' : ''}`));
    out.push('      }');
    out.push(`    }${i < ids.length - 1 ? ',' : ''}`);
  });
  out.push('  }', '}');
  return out.join('\n') + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const fresh = buildLinesFile();
  const path = join(root, 'data/audio/lines.json');
  const text = formatLinesFile(fresh);
  if (process.argv.includes('--check')) {
    const cur = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : { fighters: {} };
    const stale = Object.keys(fresh.fighters).filter(id => JSON.stringify(fresh.fighters[id]) !== JSON.stringify(cur.fighters[id]));
    console.log(stale.length ? `out of date: ${stale.join(', ')}` : 'lines.json matches the story docs');
  } else {
    writeFileSync(path, text);
    console.log(`wrote ${path}: ${Object.keys(fresh.fighters).length} fighters, ${Object.values(fresh.fighters).reduce((n, f) => n + Object.values(f.lines).flat().length, 0)} lines`);
  }
}
