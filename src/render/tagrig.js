// League of Justice: tag (2v2) helpers for the renderer. Owner: render.
// A tag partner on screen (leaving after a tag, or jumping in for an assist) is posed by its own animator
// from a small player-shaped view filled from view.team[side].partner (contract §11). No allocation per frame.

export function createPartnerView() {
  return { id: '', x: 0, y: 0, vx: 0, vy: 0, facing: 1, state: 'idle', stateFrame: 0, move: '', moveFrame: 0, movePhase: '',
    hitstun: 0, blockstun: 0, hitstopSelf: 0, airborne: false, wakeOption: 0, wakeIn: 0, health: 1 };
}

/**
 * Advance the partner views: P <- V, then V from the sim's partner block pv. `on` is 0 the first frame the
 * partner shows (P is then set equal to V, so nothing interpolates from a stale spot). Call only on frames
 * the sim advanced, or on the first frame shown.
 */
export function stepPartnerView(V, P, pv, on) {
  P.x = V.x; P.y = V.y; P.vx = V.vx; P.vy = V.vy; P.facing = V.facing; P.state = V.state; P.stateFrame = V.stateFrame;
  P.move = V.move; P.moveFrame = V.moveFrame; P.movePhase = V.movePhase; P.airborne = V.airborne;
  const st = pv.state === 'off' || !pv.state ? 'idle' : pv.state;
  V.stateFrame = on && st === V.state ? V.stateFrame + 1 : 0;
  V.vx = on ? pv.x - V.x : 0; V.vy = on ? pv.y - V.y : 0;
  V.state = st; V.move = pv.move || ''; V.moveFrame = pv.moveFrame | 0;
  V.x = pv.x; V.y = pv.y; V.facing = pv.facing < 0 ? -1 : 1; V.airborne = pv.y > 0.02;
  V.movePhase = V.move ? 'active' : '';
  V.id = pv.id || '';
  if (!on) {
    P.x = V.x; P.y = V.y; P.vx = 0; P.vy = 0; P.facing = V.facing; P.state = V.state; P.stateFrame = 0;
    P.move = V.move; P.moveFrame = V.moveFrame; P.movePhase = V.movePhase; P.airborne = V.airborne;
  }
}
