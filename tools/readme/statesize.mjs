// Prints the number of 32-bit integers in a 1 vs 1 fight's whole state (m.S), for tools/readme/sync.py. Owner: readme.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..') + '/';
const sim = await import(R + 'src/sim/sim.js');
const L = await import(R + 'src/data/load.js');
const j = (p) => JSON.parse(fs.readFileSync(R + p, 'utf8'));
const rules = j('data/rules.json');
const F = (id) => L.compileFighter(j('data/fighters/' + id + '.json'), rules);
const m = sim.createMatch({ fighters: [F('meridian'), F('gravel_saint')], rules, stage: L.compileStage(j('data/stages/tidal_lock.json'), rules), seed: 1, mode: 'versus' });
console.log(sim.snapshotSize(m));
