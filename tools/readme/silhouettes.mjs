// Dumps art's 24 silhouettes (docs/art/src/fighters.mjs, owner: art) as JSON for the README roster graphic.
// node tools/readme/silhouettes.mjs > out.json      Owner: readme. Reads art's source, never writes it.
import { Fig } from '../../docs/art/src/kit.mjs';
import { FIGHTERS } from '../../docs/art/src/fighters.mjs';
const out = [];
for (const f of FIGHTERS) {
  const F = new Fig(f.id);
  f.draw(F);
  out.push({ id: f.id, name: f.name, H: f.H, lift: f.lift || 0, minX: F.minX, maxX: F.maxX, maxY: F.maxY, svg: F.svg() });
}
process.stdout.write(JSON.stringify(out));
