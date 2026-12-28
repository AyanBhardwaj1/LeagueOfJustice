// League of Justice UI: lessons. The format, the built-in success checks and the runner that
// watches a training match and moves through the steps. No DOM here (tests run it in Node).
//
// A lesson (ctx.lessons, else SAMPLE_LESSONS below):
//   { id: 'basics-guard', group: 'Basics', title: 'Guarding', summary: 'One line for the list.',
//     fighter: 'meridian' | null (null = the player's last pick), dummy: 'gravel_saint' | null,
//     setup: { dummyStance, cpuLevel, dummyGuard, infiniteHealth, infiniteMeter, ... }  // ctx.trainingOption
//     steps: [ Step, ... ] }
// A step:
//   { text: 'What to do, in plain words.', tip: 'Optional second line.',
//     setup: { ...trainingOption keys for this step }, reset: 'center' | 'left' | 'right',
//     check: Check }
// Checks (all count up to `count`, default 1; `who` is 'me' (player 1) or 'dummy'):
//   { type: 'event', event: 'PERFECT_GUARD', who: 'me' }        an event from src/sim/events.js
//                                                               (HIT/BLOCK: who = the attacker;
//                                                               MOVE_START may add kind: 'special' etc.)
//   { type: 'move', moves: ['236L', '236M', '236H'] }           player 1 starts one of these moves
//   { type: 'combo', hits: 3 }                                  a combo of at least this many hits
//   { type: 'near', metres: 1.5 }                               the fighters this close
//   { type: 'hold', state: 'crouching', frames: 30 }            a view flag held this long
//   { type: 'hook', name: 'any-name' }                          ctx.lessonCheck(name, view, events, step)
//                                                               returns true (done) or a number (progress)
// ui calls ctx.lessonStep(lessonId, stepIndex, step) when a step begins, if main provides it.
//
// The runner's update(view, events) runs every frame of a lesson: it allocates nothing.
// Owner: ui.

import * as EV from '../sim/events.js';

export const SAMPLE_LESSONS = [
  {
    id: 'basics-move', group: 'Basics', title: 'Moving', summary: 'Walk, crouch, jump and dash.',
    setup: { dummyStance: 'stand', dummyGuard: 'none', infiniteHealth: true },
    steps: [
      { text: 'Walk forward until you are close to the dummy.', tip: 'Forward is always towards your opponent.', reset: 'center', check: { type: 'near', metres: 1.4 } },
      { text: 'Crouch and stay down for a moment.', check: { type: 'hold', state: 'crouching', frames: 40 } },
      { text: 'Jump three times.', check: { type: 'event', event: 'JUMP', who: 'me', count: 3 } },
      { text: 'Dash: tap forward twice, quickly.', check: { type: 'event', event: 'DASH', who: 'me', count: 2 } },
    ],
  },
  {
    id: 'basics-guard', group: 'Basics', title: 'Guarding', summary: 'Block high and low, then a Perfect guard.',
    setup: { dummyStance: 'cpu', cpuLevel: 1, dummyGuard: 'none', infiniteHealth: true },
    steps: [
      { text: 'Hold back to guard. Block three hits.', tip: 'Hold down and back to guard low attacks.', check: { type: 'event', event: 'BLOCK', who: 'dummy', count: 3 } },
      { text: 'Press Guard just as a hit arrives: a Perfect guard.', tip: 'Holding Guard does not count. Tap it on time.', check: { type: 'event', event: 'PERFECT_GUARD', who: 'me' } },
    ],
  },
  {
    id: 'basics-specials', group: 'Basics', title: 'Special moves and the Oath', summary: 'A special move, its Oath version, and a short combo.',
    setup: { dummyStance: 'stand', dummyGuard: 'none', infiniteHealth: true, infiniteMeter: true },
    steps: [
      { text: 'Down, down-forward, forward, then an attack button.', tip: 'Roll the stick or keys in one smooth motion.', check: { type: 'event', event: 'MOVE_START', who: 'me', kind: 'special' } },
      { text: 'Now the same motion with two attack buttons together: the Oath version.', tip: 'It costs a bar. Meter is infinite here.', check: { type: 'event', event: 'MOVE_START', who: 'me', kind: 'oath' } },
      { text: 'Land a combo of three hits.', tip: 'Light, Light, then a special move works for most fighters.', check: { type: 'combo', hits: 3 } },
    ],
  },
];

const C_EVENT = 1, C_MOVE = 2, C_COMBO = 3, C_NEAR = 4, C_HOLD = 5, C_HOOK = 6;
const R_TYPE = 0, R_PLAYER = 2, R_C = 5, R_E = 7;

/** Turn a step's check into flat numbers once, so update() only compares. */
export function compileCheck(check) {
  const c = check || {};
  const out = { code: 0, ev: 0, who: c.who === 'dummy' ? 1 : 0, need: Math.max(1, c.count | 0 || 1), moves: c.moves || [],
    hits: c.hits | 0 || 2, metres: +c.metres || 1.5, state: c.state || 'crouching', frames: c.frames | 0 || 30,
    kind: c.kind == null ? -1 : typeof c.kind === 'string' ? (EV.KIND_NAMES || []).indexOf(c.kind) : c.kind | 0, meter: !!c.meter, name: c.name || '' };
  switch (c.type) {
    case 'event': out.code = C_EVENT; out.ev = typeof c.event === 'number' ? c.event : (EV[c.event] | 0); break;
    case 'move': out.code = C_MOVE; break;
    case 'combo': out.code = C_COMBO; out.need = 1; break;
    case 'near': out.code = C_NEAR; out.need = 1; break;
    case 'hold': out.code = C_HOLD; out.need = out.frames; break;
    case 'hook': out.code = C_HOOK; break;
    default: out.code = 0;
  }
  return out;
}

/**
 * createLessonRunner(lesson, { ctx, onStep(i, step), onProgress(count, need), onDone() })
 *   .update(view, events)   every frame; allocates nothing
 *   .restart() / .goto(i)
 */
export function createLessonRunner(lesson, o = {}) {
  const steps = lesson.steps || [];
  const checks = steps.map((s) => compileCheck(s.check));
  const ctx = o.ctx || {};
  const st = { i: -1, count: 0, lastMove: '', done: false, holdRun: 0, wait: 0 };

  function goto(i) {
    st.i = i; st.count = 0; st.lastMove = ''; st.holdRun = 0; st.wait = 0;
    if (i >= steps.length) { st.done = true; if (o.onDone) o.onDone(); return; }
    st.done = false;
    const s = steps[i];
    if (s.setup && ctx.trainingOption) for (const k in s.setup) ctx.trainingOption(k, s.setup[k]);
    if (s.reset && ctx.trainingReset) ctx.trainingReset(s.reset);
    if (ctx.lessonStep) ctx.lessonStep(lesson.id, i, s);
    if (o.onStep) o.onStep(i, s);
    if (o.onProgress) o.onProgress(0, checks[i].need);
  }

  function bump(n, need) {
    if (n === st.count) return;
    st.count = n > need ? need : n;
    if (o.onProgress) o.onProgress(st.count, need);
  }

  function update(view, events) {
    if (st.done || st.i < 0 || !view) return;
    if (st.wait > 0) { st.wait--; if (st.wait === 0) goto(st.i + 1); return; }
    const c = checks[st.i];
    const me = view.p[0], dummy = view.p[1];
    let n = st.count;
    switch (c.code) {
      case C_EVENT: {
        const d = events && events.data;
        const cnt = events ? events.count : 0;
        for (let k = 0; k < cnt; k++) {
          const b = k * 8;
          if (d[b + R_TYPE] !== c.ev || d[b + R_PLAYER] !== c.who) continue;
          if (c.kind >= 0 && d[b + R_C] !== c.kind) continue;
          if (c.meter && d[b + R_E] !== 1) continue;
          n++;
        }
        break;
      }
      case C_MOVE: {
        const mv = me.move;
        if (mv !== st.lastMove) {
          st.lastMove = mv;
          for (let k = 0; k < c.moves.length; k++) if (c.moves[k] === mv) { n++; break; }
        }
        break;
      }
      case C_COMBO: if ((me.combo | 0) >= c.hits) n = 1; break;
      case C_NEAR: { const dx = me.x - dummy.x; if ((dx < 0 ? -dx : dx) <= c.metres) n = 1; break; }
      case C_HOLD: if (me[c.state]) { st.holdRun++; n = st.holdRun; } else { st.holdRun = 0; n = 0; } break;
      case C_HOOK: {
        const r = ctx.lessonCheck ? ctx.lessonCheck(c.name, view, events, steps[st.i]) : false;
        n = r === true ? c.need : typeof r === 'number' ? r : n;
        break;
      }
      default: break;
    }
    bump(n, c.need);
    if (st.count >= c.need) st.wait = 45;      // a beat to see "Done" before the next step
  }

  return {
    update, goto, restart: () => goto(0),
    get index() { return st.i; }, get count() { return st.count; }, get done() { return st.done; },
    need: (i) => (checks[i] ? checks[i].need : 1),
    steps, lesson,
  };
}
