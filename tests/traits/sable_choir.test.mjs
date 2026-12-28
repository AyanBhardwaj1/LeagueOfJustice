// Sable Choir's trait "Bracers and war cry" does what data/fighters/sable_choir.json (trait block, T and 2T notes)
// says. Owner: traits. The bracer counter itself is the sim's (move.counter); it is checked here end to end for her.
import {
  match, run, resetPositions, setOption, tvar, setVar, pv, traitEvents, eventsOf, makeChecker, fighter, moveIdOf,
  HIT, L, M, T, DOWN, LEFT, RIGHT, P_X, P_HEALTH,
} from './_lib.mjs';
import { COUNTER, FLAG_ARMOR } from '../../src/sim/events.js';
import { traitApi } from '../../src/sim/sim.js';
import { E_ACTIVE, E_KIND, E_X, N_ENTS, eOff } from '../../src/sim/layout.js';

const { check, skip, done } = makeChecker();
const VALOR = 0, CRY_T = 1;
const F = fighter('sable_choir');
const tr = F.json.trait, pr = tr.params, ru = tr.rules;
const mvOf = (id) => F.json.moves.find((x) => x.id === id);
const frame = (m) => m.S[0];
function setup(layout) { const m = match('sable_choir'); resetPositions(m, layout); return m; }

// 1. valor from deflects and from 214
{
  // T up, Meridian's 5M lands on its window
  const m = setup('close'); const log = [];
  run(m, 1, T, 0, log); run(m, 1, 0, M, log); run(m, 40, 0, 0, log);
  check(eventsOf(log, COUNTER, 0).length === 1 && tvar(m, 0, VALOR) === ru.deflect.valorPerDeflect && eventsOf(log, HIT, 1).length === 0,
    'Bracers up: a caught strike adds valor', `valor ${tvar(m, 0, VALOR)}`);
  const low = setup('close'); const ll = [];
  run(low, 1, T, 0, ll); run(low, 1, 0, DOWN | L, ll); run(low, 30, 0, 0, ll);
  check(eventsOf(ll, COUNTER, 0).length === 0 && eventsOf(ll, HIT, 1).length === 1 && tvar(low, 0, VALOR) === 0,
    'Bracers up: lows beat it (counter.notLows; the sim\'s part)');
  const s = setup([-150, 0]); setOption(s, 'dummy', 0);
  const sl = []; run(s, 1, DOWN); run(s, 1, DOWN | LEFT); run(s, 1, LEFT | L, 0, sl); run(s, 60, 0, 0, sl);
  // she faces right: 214 is down, down-back, back
  check(eventsOf(sl, HIT, 0).length >= 1 && tvar(s, 0, VALOR) === ru.valorOnHit, `214 that hits adds ${ru.valorOnHit} valor`, `valor ${tvar(s, 0, VALOR)} ${moveIdOf(s, 0)}`);
  const b = setup([-150, 0]); setOption(b, 'dummyGuard', 'all');
  const bl = []; run(b, 1, DOWN); run(b, 1, DOWN | LEFT); run(b, 1, LEFT | L, 0, bl); run(b, 60, 0, 0, bl);
  check(tvar(b, 0, VALOR) === 0, '214 blocked adds none');
  const c = setup('close'); setVar(c, 0, VALOR, tr.max.valor); const cl = [];
  run(c, 1, T, 0, cl); run(c, 1, 0, M, cl); run(c, 40, 0, 0, cl);
  check(tvar(c, 0, VALOR) === tr.max.valor, `valor tops out at ${tr.max.valor}`);
}
// 2. war cry
{
  const m = setup([-100, 0]); setVar(m, 0, VALOR, 2);
  run(m, 1, DOWN); const f0 = frame(m) + 1, log = [], x0 = pv(m, 1, P_X);
  run(m, 1, DOWN | T, 0, log);
  check(tvar(m, 0, VALOR) === 0, '2T spends all valor');
  run(m, 30, 0, 0, log);
  const cry = traitEvents(log, 0, 2)[0];
  check(cry && cry[1] - f0 + 1 === mvOf('2T').startup + 1 && cry[4] === pr.cryBase + 2 * pr.cryPerValor && cry[5] === 2,
    `war cry: on frame ${mvOf('2T').startup + 1}, ${pr.cryBase} + ${pr.cryPerValor} per valor frames`, cry ? `frame ${cry[1] - f0 + 1}, ${cry[4]}` : 'none');
  check(pv(m, 1, P_X) - x0 === pr.cryPush * 100, `war cry: pushes them ${pr.cryPush} cm`, `${(pv(m, 1, P_X) - x0) / 100} cm`);
  const none = setup([-100, 0]); const nl = []; run(none, 1, DOWN); run(none, 1, DOWN | T, 0, nl); run(none, 20, 0, 0, nl);
  check(traitEvents(nl, 0, 2).length === 0, 'war cry needs valor');
  const dmg = (cry) => {
    const d = setup('close'); if (cry) setVar(d, 0, CRY_T, 200); const h0 = pv(d, 1, P_HEALTH);
    run(d, 1, L); run(d, 20); return h0 - pv(d, 1, P_HEALTH);
  };
  const plain = dmg(false), loud = dmg(true);
  check(plain > 0 && loud === Math.floor(plain * pr.cryDamagePercent / 100), `war cry: her damage x${pr.cryDamagePercent}%`, `${plain} -> ${loud}`);
  const e = setup('close'); setVar(e, 0, CRY_T, 5); const el = []; run(e, 8, 0, 0, el);
  check(traitEvents(el, 0, 3).length === 1 && tvar(e, 0, CRY_T) === 0, 'war cry ends');
}
// 3. cry armour on special startup
{
  const armoured = (cry) => {
    // her 236L (startup 11) meets Meridian's 5L on its startup
    const m = setup('close'); if (cry) setVar(m, 0, CRY_T, 200); const log = [];
    run(m, 1, DOWN, 0, log); run(m, 1, DOWN | RIGHT, 0, log); run(m, 1, RIGHT | L, 0, log); run(m, 1, 0, L, log); run(m, 20, 0, 0, log);
    const h = eventsOf(log, HIT, 1)[0];
    return { hit: !!h, armour: !!h && (h[5] & FLAG_ARMOR) !== 0, ev: traitEvents(log, 0, 5).length };
  };
  const a = armoured(true), n = armoured(false);
  check(a.armour && a.ev === 1 && n.hit && !n.armour, 'war cry: a special takes one hit on its startup', JSON.stringify({ a, n }));
}
// 4. reflect
if (traitApi.reflect) {
  // Meridian's 236L at her; she raises the bracers as it closes in, and the shot goes back and hits Meridian
  const m = setup([-100, 200]); setOption(m, 'dummy', 0); const log = [];
  run(m, 1, 0, DOWN); run(m, 1, 0, DOWN | LEFT); run(m, 1, 0, LEFT | L);
  let up = false;
  for (let i = 0; i < 160; i++) {
    let near = false;
    for (let k = 0; k < N_ENTS; k++) {
      const eo = eOff(k);
      if (m.S[eo + E_ACTIVE] && m.S[eo + E_KIND] === 1 && Math.abs(m.S[eo + E_X] - pv(m, 0, P_X)) < 9000) near = true;
    }
    const press = near && !up; if (press) up = true;
    run(m, 1, press ? T : 0, 0, log);
  }
  check(traitEvents(log, 0, 4).length === 1 && tvar(m, 0, VALOR) === ru.deflect.valorPerDeflect && eventsOf(log, HIT, 1).length === 0,
    'Bracers up: a shot flies back, hers now (adds valor)');
  check(eventsOf(log, HIT, 0).length === 1, 'Bracers up: the shot hits the one who threw it');
} else skip('Bracers up: a shot flies back', 'traitApi.reflect not in the sim yet');
done();
