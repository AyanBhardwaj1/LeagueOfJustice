// Synthetic views for AI unit tests (owner: ai). Not a test file itself.
// Builds an object with the contract's view fields (section 5) so the CPU can be tested without the sim.

export function makeView() {
  const mk = () => ({
    id: 'x', x: 0, y: 0, vx: 0, vy: 0, facing: 1, health: 10000, healthMax: 10000, recover: 0, meter: 0,
    state: 'idle', move: '', moveFrame: 0, movePhase: '', moveLength: 0, hitstun: 0, blockstun: 0, hitstopSelf: 0,
    crouching: 0, airborne: 0, guarding: 0, knockdown: 0, combo: 0, comboDamage: 0, juggle: 0, counter: 0, punish: 0,
    invuln: 0, armor: 0, lastStartup: 0, lastAdvantage: 0, inputs: 0,
    hurt: new Float32Array(64), nHurt: 0, hit: new Float32Array(32), nHit: 0, push: new Float32Array(4), trait: new Int32Array(16),
  });
  const ents = [];
  for (let i = 0; i < 16; i++) ents.push({ active: 0, kind: 0, owner: 0, x: 0, y: 0, vx: 0, facing: 1, frame: 0 });
  return {
    frame: 0, phase: 'fight', round: 1, timer: 90, wins: [0, 0], hitstop: 0, superBy: -1,
    vow: { active: 0, stakes: [0, 0], winner: -1 },
    stage: { id: 'test', area: 0, halfWidth: 6, wallBroken: 0, floorBroken: 0 },
    p: [mk(), mk()], ents,
  };
}

export function placeIdle(v, x0 = -1.2, x1 = 1.2) {
  const a = v.p[0], b = v.p[1];
  a.x = x0; b.x = x1; a.facing = 1; b.facing = -1;
  for (const q of v.p) { q.state = 'idle'; q.move = ''; q.moveFrame = 0; q.movePhase = ''; q.moveLength = 0; q.airborne = 0; q.y = 0; q.vx = 0; q.vy = 0; }
}

/** Put player p into move `id` at frame f using the fighter JSON for phase and length. */
export function setMove(v, p, json, id, f) {
  const q = v.p[p];
  const mv = json.moves.find((m) => m.id === id);
  const total = mv.startup + mv.active + mv.recovery;
  q.state = 'attack'; q.move = id; q.moveFrame = f; q.moveLength = total;
  q.movePhase = f <= mv.startup ? 'startup' : f <= mv.startup + mv.active ? 'active' : f <= total ? 'recovery' : '';
  if (f > total) { q.state = 'idle'; q.move = ''; q.moveFrame = 0; q.movePhase = ''; q.moveLength = 0; }
}

/** Simple deterministic rng for scripts. */
export function lcg(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * A scripted opponent stream: each frame the opponent (player 1) idles, walks, jumps or attacks with a move from
 * its data, as decided by rng. Mutates v. Returns nothing. Player 0 stays where the test puts it.
 */
export function createScript(json, rng) {
  const ground = json.moves.filter((m) => m.kind === 'normal' && !m.chainOnly && m.hits && m.hits.length);
  let cur = null, f = 0, walk = 0, wait = 0, air = 0, airT = 0;
  return function stepScript(v) {
    const q = v.p[1];
    if (air) {
      airT++;
      const t = airT, T = 42;
      q.y = Math.max(0, (150 * 4 * t * (T - t)) / (T * T)) / 100;
      q.vy = (150 * 4 * (T - 2 * t)) / (T * T) / 100;
      q.x -= 0.045;
      q.airborne = q.y > 0 ? 1 : 0; q.state = q.airborne ? 'jump' : 'idle';
      if (t >= T) { air = 0; q.y = 0; q.vy = 0; q.airborne = 0; q.state = 'idle'; }
      return;
    }
    if (cur) {
      f++;
      setMove(v, 1, json, cur.id, f);
      if (!q.move) cur = null;
      return;
    }
    if (wait > 0) { wait--; q.state = walk > 0 ? 'walkF' : walk < 0 ? 'walkB' : 'idle'; q.x += walk * -0.04; return; }
    const r = rng();
    if (r < 0.25) { cur = ground[(rng() * ground.length) | 0]; f = 1; setMove(v, 1, json, cur.id, 1); }
    else if (r < 0.32) { air = 1; airT = 0; q.state = 'prejump'; }
    else { walk = r < 0.55 ? 1 : r < 0.75 ? -1 : 0; wait = 6 + ((rng() * 20) | 0); }
    q.x = Math.max(-5.5, Math.min(5.5, q.x));
  };
}
