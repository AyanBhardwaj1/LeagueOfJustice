// League of Justice UI: precomputed strings so the HUD and the training panel never build
// strings inside a round (contract section 1). Built once, the first time createUI runs.
// Owner: ui.

export const MAX_NUM = 20000;

/** '0' .. '20000' */
export const NUM = [];
/** '0' .. '20,000' (comma groups, for damage) */
export const GROUPED = [];
/** 'scaleX(0)' .. 'scaleX(1)' in 1/1000 steps: index = permille */
export const SCALE_X = [];
/** '−60' .. '+60' (true minus sign); index = value + 60 */
export const SIGNED = [];
export const SIGNED_MIN = -60;
export const SIGNED_MAX = 60;

let built = false;

export function buildTables() {
  if (built) return;
  built = true;
  for (let i = 0; i <= MAX_NUM; i++) {
    const s = String(i);
    NUM.push(s);
    GROUPED.push(i >= 1000 ? s.slice(0, s.length - 3) + ',' + s.slice(s.length - 3) : s);
  }
  for (let i = 0; i <= 1000; i++) SCALE_X.push('scaleX(' + (i / 1000) + ')');
  for (let v = SIGNED_MIN; v <= SIGNED_MAX; v++) SIGNED.push(v > 0 ? '+' + v : v < 0 ? '\u2212' + (-v) : '0');
}

/** Clamp an integer into the NUM table range. */
export function numStr(v) {
  v = v | 0;
  if (v < 0) v = 0; else if (v > MAX_NUM) v = MAX_NUM;
  return NUM[v];
}

/** Grouped damage string, clamped. */
export function groupedStr(v) {
  v = v | 0;
  if (v < 0) v = 0; else if (v > MAX_NUM) v = MAX_NUM;
  return GROUPED[v];
}

/** Signed frame advantage string, clamped to ±60. */
export function signedStr(v) {
  v = v | 0;
  if (v < SIGNED_MIN) v = SIGNED_MIN; else if (v > SIGNED_MAX) v = SIGNED_MAX;
  return SIGNED[v - SIGNED_MIN];
}

/** Permille 0..1000 of a / b, clamped. Integer math. */
export function permille(a, b) {
  if (b <= 0) return 0;
  let p = Math.round((a * 1000) / b);
  if (p < 0) p = 0; else if (p > 1000) p = 1000;
  return p;
}
