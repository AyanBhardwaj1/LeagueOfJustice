// Move input notation (contract sections 3 and 4) for qa tests and tools (owner: qa).
//   5L 2M 6H 3H j.L j.2H 236L 236LM 623H [4]6M 236236H X 4X T 2T IX
import { BITS } from './lib.mjs';

export const MOTIONS = ['236', '214', '623', '421', '41236', '63214', '22', '236236', '214214'];
export const CHARGES = ['[4]6', '[2]8'];
const RE = /^(j\.)?(\[[1-9]\][1-9]|[1-9]+)?([LMHTXGI]+)$/;

// Returns { air, dir, motion, charge, buttons, pair, error }
//   dir: single numpad digit (5 when none), motion: string or '', charge: '[4]6' or ''
export function parseInput(s) {
  if (typeof s !== 'string') return { error: 'input is not a string' };
  const m = RE.exec(s);
  if (!m) return { error: `"${s}" is not move notation` };
  const out = { air: !!m[1], dir: 5, motion: '', charge: '', buttons: m[3], pair: false, error: '' };
  const d = m[2] || '';
  if (d.startsWith('[')) {
    if (!CHARGES.includes(d)) out.error = `charge "${d}" is not one of ${CHARGES.join(' ')}`;
    out.charge = d;
  } else if (d.length === 1) out.dir = +d;
  else if (d.length > 1) {
    if (!MOTIONS.includes(d)) out.error = `motion "${d}" is not one of ${MOTIONS.join(' ')}`;
    out.motion = d;
  }
  const b = m[3];
  if (new Set(b).size !== b.length) out.error = out.error || `buttons "${b}" repeat`;
  const atk = [...b].filter((c) => 'LMH'.includes(c)).length;
  out.pair = atk === 2;
  if (atk > 2) out.error = out.error || `"${b}" presses three attack buttons`;
  return out;
}

// Numpad direction -> absolute bits for a fighter facing +1 (right) or -1 (left).
export function dirBits(d, facing) {
  let b = 0;
  const x = ((d - 1) % 3) - 1; // -1 back, 0, +1 forward
  const y = Math.floor((d - 1) / 3) - 1; // -1 down, 0, +1 up
  if (y < 0) b |= BITS.DOWN;
  if (y > 0) b |= BITS.UP;
  const ax = x * (facing < 0 ? -1 : 1);
  if (ax < 0) b |= BITS.LEFT;
  if (ax > 0) b |= BITS.RIGHT;
  return b;
}

export function buttonBits(s) {
  let b = 0;
  for (const c of s) b |= BITS[c];
  return b;
}

// Frame-by-frame bits that perform the input (not including any jump for j. moves).
// One frame per motion step, buttons on the last step, then one neutral frame so the
// next press is a fresh edge. Charge holds for chargeFrames first.
export function inputFrames(s, facing, { chargeFrames = 42, stepFrames = 1 } = {}) {
  const p = parseInput(s);
  if (p.error && !p.motion && !p.charge && p.dir === 5 && !p.buttons) return null;
  const btn = buttonBits(p.buttons);
  const out = [];
  const push = (v, n) => { for (let i = 0; i < n; i++) out.push(v); };
  if (p.charge) {
    const from = +p.charge[1], to = +p.charge[3];
    push(dirBits(from, facing), chargeFrames);
    push(dirBits(to, facing) | btn, 1);
  } else if (p.motion) {
    const steps = [...p.motion].map(Number);
    for (let i = 0; i < steps.length; i++) {
      const last = i === steps.length - 1;
      if (i > 0 && steps[i] === steps[i - 1]) push(0, 1); // 22: down, neutral, down
      push(dirBits(steps[i], facing) | (last ? btn : 0), last ? 1 : stepFrames);
    }
  } else {
    push(dirBits(p.dir, facing) | btn, 1);
  }
  out.push(0);
  return out;
}
