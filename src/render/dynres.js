// League of Justice: dynamic resolution controller. Owner: render. Pure logic (runs in Node for tests).
//
// Rules (brief section 2): the internal target starts at 0.9 million pixels whatever the display density,
// climbs one step only after 10 steady seconds, and drops within 0.5 s of a long frame.
// The render target is allocated once at max size; this controller only picks the viewport size.
//
// A frame is "long" when its interval misses a vsync (> 1.4 x the measured vsync period) or the
// measured GPU time exceeds the graphics budget. Intervals over 250 ms (tab hidden, debugger, load)
// are ignored. Drop: on 2 long frames within 0.5 s, or one very long frame (> 2.2 periods), the
// drop happens immediately (so always within 0.5 s of the first long frame). A lone single-miss
// frame is forgiven if the next 0.5 s is clean (Chrome's rAF jitter would otherwise ratchet us down).

export const START_PIXELS = 900000;

export function createDynRes(opts) {
  const o = opts || {};
  const D = {
    minPixels: o.minPixels || 420000,
    maxPixels: o.maxPixels || 2300000,
    startPixels: o.startPixels || START_PIXELS,
    climbAfter: o.climbAfter || 10,      // seconds of steady frames before climbing
    dropWindow: o.dropWindow || 0.5,     // seconds
    climbFactor: o.climbFactor || 1.18,
    dropFactor: o.dropFactor || 0.8,
    gpuBudgetMs: o.gpuBudgetMs || 10,
    inDt: 0.5, inGpu: -0.5, inAspect: 1.5,              // this frame's inputs (dynResStep); fractions so the fields hold doubles
    fixed: !!o.fixed,                    // quality 'low'/'high': no dynamic changes
    pixels: 0,
    limit: 0,                            // canvas pixel count (cannot exceed)
    period: 1 / 60,                      // estimated vsync period (s)
    steady: 0,                           // seconds since last long frame or change
    pendingT: -1,                        // time since the first unforgiven long frame (-1: none)
    pendingN: 0,
    drops: 0, climbs: 0,
    _pmin: 1, _pcount: 0, _pacc: 0,
  };
  D.pixels = D.startPixels;
  return D;
}

/** Set the most pixels the canvas can show; clamps the current size. */
export function setLimit(D, canvasPixels) {
  D.limit = canvasPixels;
  if (D.pixels > maxAllowed(D)) D.pixels = maxAllowed(D);
  if (D.pixels < Math.min(D.minPixels, maxAllowed(D))) D.pixels = Math.min(D.minPixels, maxAllowed(D));
}

function maxAllowed(D) { return D.limit > 0 ? Math.min(D.maxPixels, D.limit) : D.maxPixels; }

/**
 * Feed one frame. dt = seconds since the previous frame, gpuMs = last measured GPU time (or -1).
 * Returns 1 if the size climbed, -1 if it dropped, 0 otherwise.
 */
export function dynResFrame(D, dt, gpuMs) {
  D.inDt = dt; D.inGpu = gpuMs;
  return dynResStep(D);
}
/** The same, reading dt and gpuMs from D.inDt and D.inGpu (per-frame callers: no double crosses the call). */
export function dynResStep(D) {
  const dt = D.inDt, gpuMs = D.inGpu;
  if (!(dt > 0) || dt > 0.25) return 0;
  // vsync period estimate: the smallest recent interval, re-estimated every 120 frames
  if (dt < D._pmin) D._pmin = dt;
  if (++D._pcount >= 120) {
    const p = D._pmin;
    // snap to common refresh rates so jitter does not bias it
    D.period = p < 1 / 200 ? 1 / 240 : p < 1 / 130 ? 1 / 144 : p < 1 / 100 ? 1 / 120 : p < 1 / 70 ? 1 / 90 : 1 / 60;
    D._pmin = 1; D._pcount = 0;
  }
  if (D.fixed) return 0;
  const veryLong = dt > D.period * 2.2;
  const long = veryLong || dt > D.period * 1.4 || (gpuMs > D.gpuBudgetMs);
  if (D.pendingT >= 0) D.pendingT += dt;
  if (long) {
    D.steady = 0;
    if (D.pendingT < 0) { D.pendingT = 0; D.pendingN = 0; }
    D.pendingN++;
    if (veryLong || D.pendingN >= 2) return drop(D);
    return 0;
  }
  if (D.pendingT >= D.dropWindow) { D.pendingT = -1; D.pendingN = 0; } // lone miss forgiven
  D.steady += dt;
  if (D.steady >= D.climbAfter && D.pixels < maxAllowed(D)) {
    D.pixels = Math.min(maxAllowed(D), D.pixels * D.climbFactor);
    D.steady = 0; D.climbs++;
    return 1;
  }
  return 0;
}

function drop(D) {
  D.pendingT = -1; D.pendingN = 0; D.steady = 0;
  const lo = Math.min(D.minPixels, maxAllowed(D));
  if (D.pixels <= lo) return 0;
  D.pixels = Math.max(lo, D.pixels * D.dropFactor);
  D.drops++;
  return -1;
}

/** Internal width/height for a canvas aspect, keeping pixel count, within the allocated target. */
export function sizeFor(D, aspect, maxW, maxH, out) {
  D.inAspect = aspect;
  sizeForQ(D, maxW, maxH, out);
}
/** sizeFor with the aspect read from D.inAspect (per-frame callers: no double crosses the call). */
export function sizeForQ(D, maxW, maxH, out) {
  const aspect = D.inAspect;
  let h = Math.sqrt(D.pixels / aspect);
  let w = h * aspect;
  if (w > maxW) { w = maxW; h = w / aspect; }
  if (h > maxH) { h = maxH; w = h * aspect; }
  out[0] = Math.max(16, Math.round(w));
  out[1] = Math.max(16, Math.round(h));
  return out;
}
