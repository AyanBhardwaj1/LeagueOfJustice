// League of Justice: the static GPU cost tool reads every shader and the frame estimate stays inside the budget.
// Owner: perf. Run: node tests/perf/gpucost.test.mjs   (fast, no GPU, no browser)
import { createReport, imp } from './lib.mjs';

const R = createReport();
try {
  const G = await imp('tools/gpucost.mjs');
  // the counter itself on a known snippet
  const a = G.analyze(`#version 300 es
precision highp float;
uniform sampler2D t; in vec2 v; out vec4 o;
#define TAPS 2
float f(vec2 p) { return texture(t, p).r * 2.0; }
void main() {
  vec4 c = texture(t, v);
#if TAPS > 1
  c += texture(t, v + 0.01);
#endif
  if (c.a < 0.1) discard;
  o = c * f(v);
}`);
  R.check(a.main.tex === 3, 'texture fetches counted through helpers and #if', () => 'got ' + a.main.tex);
  R.check(a.discard === true, 'discard flagged (it turns off hidden surface removal on tile GPUs)');
  R.check(a.main.alu > 0, 'arithmetic counted');

  const r = await G.report();
  const names = r.set.map((s) => s.name);
  for (const want of ['stage', 'fx', 'post', 'char.skin', 'char.gear', 'char.shadow']) {
    R.check(names.includes(want), 'shader found: ' + want, () => 'have ' + names.join(', '));
  }
  R.check(r.set.every((s) => s.fs && s.vs && s.fs.main && s.vs.main), 'every program has a vertex and a fragment shader');
  for (const k in r.scenes) {
    const t = r.scenes[k].total + r.vtx.total;
    R.check(t > 0.5 && t <= G.BUDGET_MS, 'GPU estimate ' + k + ' ' + t.toFixed(1) + ' ms (budget ' + G.BUDGET_MS + ')', () => t.toFixed(2) + ' ms');
  }
} catch (e) { R.fail('gpucost', e.stack || e); }
R.done();
