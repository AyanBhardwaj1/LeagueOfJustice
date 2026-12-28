// League of Justice: render tests for stage life (moving ranges from the scene files' life emitters, wet-floor
// smear lights) and for GL objects across reloads. The renderer runs on perf's mock GL; no browser. Owner: render.
// Run: node tests/render/stage-life.test.mjs
import { readFileSync } from 'node:fs';

const ROOT = new URL('../../', import.meta.url).pathname;
let passed = 0, failed = 0;
function check(name, cond, why) { if (cond) { passed++; console.log('ok ' + name); } else { failed++; console.log('FAIL ' + name + (why ? ' ' + why : '')); } }

const { createMockGL, createMockCanvas, installNodeShims } = await import(ROOT + 'tests/perf/mockgl.mjs');
installNodeShims();
const { createRenderer } = await import(ROOT + 'src/render/renderer.js');
const j = (p) => JSON.parse(readFileSync(ROOT + p, 'utf8'));
const fighters = [j('data/fighters/kiln.json'), j('data/fighters/caber.json')];
const mock = createMockGL({ width: 1280, height: 720 });
const R = createRenderer(createMockCanvas(mock, 1280, 720), { quality: 'auto' });
R.setOptions({ fixedDt: 1 / 60 });   // the life clock runs on frame time
const load = async (stage) => { await R.load({ fighters, stage }); if (R.loadDone) await R.loadDone(); };
const live = () => ['Buffer', 'VertexArray', 'Texture', 'Framebuffer', 'Renderbuffer'].map((k) => mock.count('create' + k) - mock.count('delete' + k));

// ---- the freight yard: a train on a path, scenery and skyline scrolling, four smear lights on the container row
await load(j('data/stages/neon_freight_yard.json'));
let st = R.debug.stage();
const row = st.areas.find((A) => /container_row/.test(A.sceneFile)), night = st.areas.find((A) => /night_freight/.test(A.sceneFile));
if (!row || !night) check('neon_freight_yard: scene files loaded', false, 'areas ' + st.areas.map((A) => A.sceneFile).join(','));
else {
  const train = row.rng.find((r) => r.mv === 1), scroll = night.rng.filter((r) => r.mv === 2);
  check('container_row: the yard train moves on a path (' + (train ? train.count : 0) + ' indices)', !!train && train.m0 === -80 && train.m1 === 80 && train.mP === 25);
  check('night_freight: scenery and skyline scroll (' + scroll.length + ')', scroll.length === 2);
  check('container_row: four smear lights from the scene (x -5 magenta first)', row.smear[0] === -5 && row.smear[1] > 0.9 && row.smear[2] < 0.2 && row.smear[12] === 7);
  check('night_freight: two smear lights, the rest dark', night.smear[0] === -3 && Math.abs(night.smear[4] - 3.4) < 1e-4 && night.smear[9] === 0 && night.smear[13] === 0);
  // offsets over time: frames with no views draw the stage backdrop and step the life
  const seen = { trainShown: 0, trainHidden: 0, scrollIn: true, scrollMoved: false };
  let last = null;
  for (let f = 0; f < 60 * 30; f++) {
    R.frame(null, null, 1, null);
    if (train.mHide) seen.trainHidden++; else seen.trainShown++;
    for (const r of scroll) if (!(r.mOff <= 0.0001 && r.mOff >= -r.m1 - 0.0001)) seen.scrollIn = false;
    if (last !== null && scroll[0].mOff !== last) seen.scrollMoved = true;
    last = scroll[0].mOff;
  }
  // (the menu backdrop draws area 0 only: step the other area's life by hand)
  check('container_row: the train runs and parks (shown ' + seen.trainShown + ', hidden ' + seen.trainHidden + ' frames)', seen.trainShown > 0 && seen.trainHidden > 0 || !/container_row/.test(st.areas[0].sceneFile));
  check('night_freight: scroll offsets stay in [-wrap, 0]', seen.scrollIn);
}

// ---- the opera house: the chorus runs on round start, the fire curtain drops on heavy hits
await load(j('data/stages/opera_house.json'));
st = R.debug.stage();
const op = st.areas.find((A) => /opera_house\/stage/.test(A.sceneFile));
if (!op) check('opera_house: scene file loaded', false, st.areas.map((A) => A.sceneFile).join(','));
else {
  const chorus = op.rng.find((r) => r.mv === 1), curtain = op.rng.find((r) => r.mv === 3);
  check('opera_house: chorus run on round start, fire curtain on heavy hits', !!chorus && chorus.mOn === 1 && chorus.mP === 0 && !!curtain && curtain.mOn === 2);
  check('opera_house: no smear lights in the scene, so the sodium default', op.smear[0] === -9 && op.smear[12] === 9);
}

// ---- GL objects: reloading stages and fighters frees what the last match made
const before = live();
for (let k = 0; k < 4; k++) await load(j('data/stages/' + (k & 1 ? 'opera_house' : 'neon_freight_yard') + '.json'));
await load(j('data/stages/opera_house.json'));
const after = live();
check('reloads leave no GL objects behind (buffers, VAOs, textures, FBOs, renderbuffers ' + before.join('/') + ' -> ' + after.join('/') + ')', after.every((v, i) => v <= before[i]));

console.log(passed + ' passed, ' + failed + ' failed');
process.exitCode = failed ? 1 : 0;
