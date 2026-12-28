// Unit tests: controller rumble from sim events (src/input/rumble.js + input.rumble()), fake actuators (owner: input).
import { Session } from 'node:inspector/promises';
import { createInput } from '../../src/input/input.js';
import { mixRumble, rumbleKindOf } from '../../src/input/rumble.js';
import * as EV from '../../src/sim/events.js';
import { createReport, makeWorld, makePad } from './fake.mjs';

const R = createReport();

let unhandled = 0;
process.on('unhandledRejection', () => { unhandled++; });

function ring() {
  const r = { count: 0, data: new Int32Array(EV.EVENT_STRIDE * EV.EVENT_MAX) };
  r.add = (type, player, a = 0, b = 0, c = 0) => {
    const o = r.count * EV.EVENT_STRIDE;
    r.data[o] = type; r.data[o + 1] = 0; r.data[o + 2] = player; r.data[o + 3] = a; r.data[o + 4] = b; r.data[o + 5] = c;
    r.count++;
    return r;
  };
  r.clear = () => { r.count = 0; return r; };
  return r;
}

function dualActuator(opts = {}) {
  const act = {
    type: 'dual-rumble', effects: ['dual-rumble', 'trigger-rumble'], calls: [], resets: 0,
    playEffect(type, p) {
      if (opts.throws) throw new Error('NotSupportedError');
      act.calls.push({ type, duration: p.duration, strong: p.strongMagnitude, weak: p.weakMagnitude });
      return opts.rejects ? Promise.reject(new Error('InvalidStateError')) : Promise.resolve('complete');
    },
    reset() { act.resets++; return Promise.resolve('complete'); },
  };
  return act;
}

function setup(extra = {}) {
  const w = makeWorld();
  const inp = createInput(w.opts(extra));
  const a = makePad(0); a.vibrationActuator = dualActuator();
  const b = makePad(1); b.vibrationActuator = dualActuator();
  w.plug(a); w.plug(b);
  return { w, inp, a: a.vibrationActuator, b: b.vibrationActuator, padA: a, padB: b };
}
const last = (act) => act.calls[act.calls.length - 1];

R.run('mixing', () => {
  const pend = new Float64Array(6);
  const r = ring();
  const feel = (s) => { pend.fill(0); r.clear().add(EV.HIT, 0, 500, s, 0); mixRumble(r, pend, 1); return [pend[3], pend[4], pend[5], pend[0]]; };
  let mono = true, prev = feel(0);
  for (let s = 1; s <= 4; s++) { const f = feel(s); if (!(f[0] > prev[0] && f[1] >= prev[1] && f[2] > prev[2])) mono = false; prev = f; }
  R.check(mono, 'hit rumble grows with strength (strong motor, weak motor, length)');
  const sup = feel(4);
  R.check(sup[0] === 1 && sup[1] === 1 && sup[3] < sup[0], 'super hit = full rumble on the defender, less on the attacker', sup);
  pend.fill(0); r.clear().add(EV.HIT, 0, 500, 2, EV.FLAG_COUNTER); mixRumble(r, pend, 1);
  const counter = pend[3];
  R.check(counter > feel(2)[0], 'counter hit rumbles harder');
  pend.fill(0); r.clear().add(EV.BLOCK, 1, 0, 2, 0); mixRumble(r, pend, 1);
  R.check(pend[0] < feel(2)[0] && pend[2] < 130 && pend[2] > 0, 'block (defender = 1 - attacker) is lighter than a hit', [...pend]);
  pend.fill(0); r.clear().add(EV.HIT, 0, 500, 2, 0); mixRumble(r, pend, 0.5);
  R.check(Math.abs(pend[3] - feel(2)[0] * 0.5) < 1e-9, 'intensity scales magnitudes');
  pend.fill(0);
  R.eq(mixRumble(r.clear().add(EV.JUMP, 0).add(EV.LAND, 1).add(EV.MOVE_START, 0).add(EV.ANNOUNCE, -1), pend, 1), 0, 'non-fight events do not rumble');
  R.eq(mixRumble(r.clear().add(EV.HIT, 0, 1, 1, 0), pend, 0), 0, 'intensity 0 = nothing');
  pend.fill(0); r.clear().add(EV.KO, 1, 0); mixRumble(r, pend, 1);
  R.check(pend[3] === 1 && pend[5] === 600 && pend[0] > 0.5 && pend[0] < 1, 'KO: full on the one knocked out, strong on the winner', [...pend]);
  pend.fill(0); r.clear().add(EV.KO, 0, -1); mixRumble(r, pend, 1);
  R.check(pend[0] === 1 && pend[3] === 1, 'double KO: both full');
  pend.fill(0); r.clear().add(EV.WALL_BREAK, 0); mixRumble(r, pend, 1);
  R.check(pend[0] > 0.8 && pend[3] > 0.8 && pend[2] >= 400, 'wall break shakes both');
  pend.fill(0); r.clear().add(EV.SUPER_FLASH, 1); mixRumble(r, pend, 1);
  R.check(pend[4] > pend[1] && pend[5] >= 300, 'super flash: the super user feels it most');
  pend.fill(0); r.clear().add(EV.PERFECT_GUARD, 0, 2); mixRumble(r, pend, 1);
  R.check(pend[0] === 0 && pend[1] > 0.5, 'perfect guard: crisp weak-motor tick for the defender');
  R.eq(mixRumble({ count: 3, data: null }, pend, 1), 0, 'broken ring is ignored');
});

R.run('pads', () => {
  const { w, inp, a, b } = setup();
  const r = ring();
  const d = inp.devices();
  R.check(d.pads.every((p) => p.rumble === 'dual-rumble') && d.rumble.on === true && d.rumble.strength === 0.8, 'devices() reports rumble support and settings', d);
  R.eq(inp.rumble(r.add(EV.HIT, 0, 900, 2, 0)), 2, 'a heavy hit starts both pads');
  R.check(last(b).type === 'dual-rumble' && last(b).strong > last(a).strong && last(b).duration === 130, 'defender (player 2) rumbles harder than the attacker', [last(a), last(b)]);
  R.check(Math.abs(last(b).strong - 0.58 * 0.8) < 1e-9, 'default intensity 0.8 applied');
  w.tick(17);
  const nb = b.calls.length;
  inp.rumble(r.clear().add(EV.HIT, 0, 100, 0, 0));
  R.eq(b.calls.length, nb, 'a light hit does not cut a running heavy rumble short');
  w.tick(200);
  inp.rumble(r.clear().add(EV.HIT, 0, 100, 0, 0));
  R.eq(b.calls.length, nb + 1, 'after it ends, the light hit plays');
  w.tick(17);
  const na = a.calls.length;
  inp.rumble(r.clear().add(EV.HIT, 1, 100, 0, 0).add(EV.HIT, 1, 900, 4, 0).add(EV.HIT, 1, 100, 1, 0));
  R.check(a.calls.length === na + 1 && last(a).strong === 0.8 && last(a).duration === 260, 'several hits in one frame = one effect, the strongest', last(a));
  w.tick(17);
  inp.stopRumble();
  R.check(a.resets === 1, 'stopRumble resets a pad that is still rumbling');
  const rs = a.resets + b.resets;
  w.tick(1000);
  inp.stopRumble();
  R.eq(a.resets + b.resets, rs, 'stopRumble does nothing when nothing is running (safe every frame)');
  inp.setOptions({ rumble: false });
  const before = a.calls.length + b.calls.length;
  R.eq(inp.rumble(r.clear().add(EV.KO, 0, 1)), 0, 'rumble off: nothing plays');
  inp.setOptions({ rumble: true, rumbleStrength: 0.5 });
  w.tick(1000);
  inp.rumble(r.clear().add(EV.KO, 0, 1));
  R.check(a.calls.length + b.calls.length === before + 2 && last(a).strong === 0.5, 'rumble on at intensity 0.5', last(a));
  inp.assignPad(1, -1);
  w.tick(1000);
  const nb2 = b.calls.length;
  inp.rumble(r.clear().add(EV.HIT, 0, 900, 4, 0));
  R.eq(b.calls.length, nb2, 'a pad set to nobody does not rumble');
  inp.assignPad(1, 1);
  w.tick(1000);
  inp.rumble(r.clear().add(EV.HIT, 0, 900, 4, 0));
  w.win.emit('blur', {});
  R.check(b.resets > 0, 'window blur stops rumble');
  R.eq(inp.rumble(r.clear()), 0, 'empty ring: nothing');
  const c0 = createInput(w.opts({ rumble: false, rumbleStrength: 3 })).devices().rumble;
  R.check(c0.on === false && c0.strength === 1, 'createInput options: rumble off, strength clamped to 1', c0);
});

R.run('odd pads', () => {
  const w = makeWorld();
  const inp = createInput(w.opts());
  const plain = makePad(0);                       // no actuator at all
  const ff = makePad(1); const pulses = [];
  ff.hapticActuators = [{ pulse(v, ms) { pulses.push([v, ms]); return Promise.resolve(true); } }];
  const bad = makePad(2); bad.vibrationActuator = dualActuator({ rejects: true });
  const worse = makePad(3); worse.vibrationActuator = dualActuator({ throws: true });
  w.plug(plain); w.plug(ff); w.plug(bad); w.plug(worse);
  inp.assignPad(2, 0); inp.assignPad(3, 1);
  const d = inp.devices();
  R.check(d.pads[0].rumble === 'none' && d.pads[1].rumble === 'pulse' && d.pads[2].rumble === 'dual-rumble', 'kinds: none, pulse (Firefox), dual-rumble', d.pads);
  let ok = true;
  try { inp.rumble(ring().add(EV.HIT, 0, 900, 2, 0)); } catch (_) { ok = false; }
  R.check(ok, 'pads without rumble, rejecting and throwing actuators do not crash');
  R.check(pulses.length === 1 && pulses[0][1] === 130 && pulses[0][0] > 0.5, 'Firefox hapticActuators.pulse used', pulses);
  R.eq(inp.devices().pads[3].rumble, 'none', 'an actuator that throws is turned off for that pad');
  R.eq(rumbleKindOf({ vibrationActuator: { playEffect() {}, effects: ['trigger-rumble'] } }), 'none', 'pad whose effects list lacks dual-rumble = none');
  const blocked = makeWorld();
  blocked.nav.getGamepads = () => { throw new Error('SecurityError'); };
  const ib = createInput(blocked.opts());
  R.eq(ib.rumble(ring().add(EV.HIT, 0, 900, 2, 0)), 0, 'gamepads blocked: rumble is a quiet no-op');
});

// Let rejected promises settle before checking nothing leaked as unhandled.
await new Promise((res) => setTimeout(res, 20));
R.eq(unhandled, 0, 'a rejecting playEffect never becomes an unhandled rejection');

// Allocation: frames with events that do not rumble, an empty ring, and stopRumble with nothing running.
{
  const { w, inp } = setup();
  const quiet = ring().add(EV.JUMP, 0).add(EV.LAND, 1).add(EV.MOVE_START, 0, 3, 1, 0).add(EV.WHIFF, 1);
  const empty = ring();
  const pend = new Float64Array(6);
  const hits = ring().add(EV.HIT, 0, 900, 3, EV.FLAG_COUNTER).add(EV.BLOCK, 1, 10, 1, 0).add(EV.KO, 1, 0);
  let acc = 0;
  const loop = (n) => {
    for (let i = 0; i < n; i++) {
      acc += inp.rumble((i & 1) ? quiet : empty);
      inp.stopRumble();
      acc += mixRumble(hits, pend, 0.8);
      w.clock.t += 17;
    }
  };
  loop(20000);
  try {
    const s = new Session(); s.connect();
    await s.post('HeapProfiler.enable');
    await s.post('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    loop(400000);
    const { profile } = await s.post('HeapProfiler.stopSampling');
    s.disconnect();
    let bytes = 0; const sites = [];
    (function walk(n) {
      if (n.selfSize > 0 && /\/src\//.test(n.callFrame.url)) { bytes += n.selfSize; sites.push(`${n.callFrame.functionName}:${n.callFrame.lineNumber + 1} ${n.selfSize}`); }
      for (const c of n.children) walk(c);
    })(profile.head);
    R.check(acc > 0 && bytes < 32 * 1024, `rumble() + stopRumble() + mixRumble() x 400000 without a rumble start: ${(bytes / 1024).toFixed(1)} KB from src`, () => sites.join(', '));
  } catch (e) {
    console.log('skip rumble allocation: heap profiler unavailable (' + e.message + ')');
  }
}

R.done();
