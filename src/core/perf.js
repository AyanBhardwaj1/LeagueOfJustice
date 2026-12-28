// Frame timing and the "Copy speed report" text. Node-safe: the caller passes in every
// timestamp and every browser fact (no performance.now, window or document here).
//
//   const perf = createPerf();             // once at boot
//   perf.push(frameMs, scriptMs, gpuMs);   // once per rAF, allocation-free (gpuMs < 0 = unknown)
//   perf.summary(out)                      // fills a preallocated object (sorts into scratch arrays)
//   speedReport(perf, env)                 // the text people paste to us (allocates, call from a click)

export const PERF_SIZE = 1800;   // 30 s at 60 fps

export function createPerf(size = PERF_SIZE) {
  const frame = new Float32Array(size);
  const script = new Float32Array(size);
  const gpu = new Float32Array(size);
  const scratch = new Float32Array(size);
  const worst = new Float64Array(1);   // a typed array, not an object field: no boxing on store
  const perf = {
    size, head: 0, count: 0,
    frame, script, gpu,
    totalFrames: 0, longFrames: 0,   // since reset; long = over 25 ms (a 60 Hz frame dropped)
    get worstEverMs() { return worst[0]; },   // since reset
    push(frameMs, scriptMs, gpuMs) {
      const h = perf.head;
      frame[h] = frameMs; script[h] = scriptMs; gpu[h] = gpuMs;
      perf.head = h + 1 === size ? 0 : h + 1;
      if (perf.count < size) perf.count++;
      perf.totalFrames++;
      if (frameMs > worst[0]) worst[0] = frameMs;
      if (frameMs > 25) perf.longFrames++;
    },
    // Same as push(), reading [frameMs, scriptMs, gpuMs] from a Float64Array: passing doubles as
    // call arguments boxes them in V8 when the call is not inlined; a typed array does not.
    pushFrom(a) {
      const h = perf.head, f = a[0];
      frame[h] = f; script[h] = a[1]; gpu[h] = a[2];
      perf.head = h + 1 === size ? 0 : h + 1;
      if (perf.count < size) perf.count++;
      perf.totalFrames++;
      if (f > worst[0]) worst[0] = f;
      if (f > 25) perf.longFrames++;
    },
    reset() { perf.head = 0; perf.count = 0; perf.totalFrames = 0; worst[0] = 0; perf.longFrames = 0; },
    // Fill `out` (a Float64Array from createSummary(); read it with the SUM indices).
    // last = how many recent frames to look at (default: all kept). Allocation-free: a typed
    // array, not an object, because double stores into object fields can box in V8.
    summary(out, last) {
      const n = last && last < perf.count ? last : perf.count;
      out.fill(0);
      out[SUM.N] = n;
      out[SUM.GPU_P50] = out[SUM.GPU_P95] = out[SUM.GPU_P99] = out[SUM.GPU_MAX] = -1;
      if (n === 0) return out;
      let sum = 0;
      for (let i = 0; i < n; i++) { const v = frame[idx(perf, i)]; scratch[i] = v; sum += v; }
      out[SUM.FRAME_AVG] = sum / n;
      out[SUM.FPS_AVG] = sum > 0 ? (1000 * n) / sum : 0;
      sortPrefix(scratch, n);
      out[SUM.FRAME_P50] = scratch[at(n, 0.5)];
      const p99 = scratch[at(n, 0.99)];
      out[SUM.FRAME_P99] = p99;
      out[SUM.FRAME_WORST] = scratch[n - 1];
      out[SUM.FPS_1LOW] = p99 > 0 ? 1000 / p99 : 0;   // fps at the 99th-percentile frame time
      for (let i = 0; i < n; i++) scratch[i] = script[idx(perf, i)];
      sortPrefix(scratch, n);
      out[SUM.SCRIPT_P50] = scratch[at(n, 0.5)];
      out[SUM.SCRIPT_P95] = scratch[at(n, 0.95)];
      out[SUM.SCRIPT_P99] = scratch[at(n, 0.99)];
      out[SUM.SCRIPT_MAX] = scratch[n - 1];
      let g = 0;
      for (let i = 0; i < n; i++) { const v = gpu[idx(perf, i)]; if (v >= 0) scratch[g++] = v; }
      out[SUM.GPU_N] = g;
      if (g > 0) {
        sortPrefix(scratch, g);
        out[SUM.GPU_P50] = scratch[at(g, 0.5)];
        out[SUM.GPU_P95] = scratch[at(g, 0.95)];
        out[SUM.GPU_P99] = scratch[at(g, 0.99)];
        out[SUM.GPU_MAX] = scratch[g - 1];
      }
      return out;
    },
  };
  return perf;
}

// Indices into a summary (Float64Array).
export const SUM = Object.freeze({
  N: 0, FRAME_AVG: 1, FPS_AVG: 2, FPS_1LOW: 3, FRAME_P50: 4, FRAME_P99: 5, FRAME_WORST: 6,
  SCRIPT_P50: 7, SCRIPT_P95: 8, SCRIPT_P99: 9, SCRIPT_MAX: 10,
  GPU_N: 11, GPU_P50: 12, GPU_P95: 13, GPU_P99: 14, GPU_MAX: 15,
});
const SUM_LEN = 16;
export function createSummary() { return new Float64Array(SUM_LEN); }

function idx(perf, i) { // i = 0 is the newest sample
  let k = perf.head - 1 - i;
  if (k < 0) k += perf.size;
  return k;
}
// In-place ascending heap sort of a[0..n), no allocation.
function sortPrefix(a, n) {
  for (let i = (n >> 1) - 1; i >= 0; i--) sift(a, i, n);
  for (let end = n - 1; end > 0; end--) {
    const t = a[0]; a[0] = a[end]; a[end] = t;
    sift(a, 0, end);
  }
}
function sift(a, i, n) {
  for (;;) {
    let c = 2 * i + 1;
    if (c >= n) return;
    if (c + 1 < n && a[c + 1] > a[c]) c++;
    if (a[c] <= a[i]) return;
    const t = a[c]; a[c] = a[i]; a[i] = t;
    i = c;
  }
}
// Index of the p-th percentile in a sorted prefix of length n. Returns an integer (a Smi), so the
// caller reads the double straight from the typed array: a function returning a double boxes it
// whenever V8 does not inline the call.
function at(n, p) {
  const k = Math.floor(p * n) | 0;
  return k > n - 1 ? n - 1 : k;
}

// ---- renderer and browser facts --------------------------------------------------------

const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render|mesa offscreen|\bwarp\b/i;
// true / false, or null when the GPU name is hidden (Safari and Firefox may hide it).
export function isSoftwareRenderer(name) {
  if (!name) return null;
  return SOFTWARE.test(name);
}

export function parseBrowser(ua) {
  if (!ua) return 'unknown';
  let m;
  if ((m = /Edg\/([\d.]+)/.exec(ua))) return 'Edge ' + m[1];
  if ((m = /Firefox\/([\d.]+)/.exec(ua))) return 'Firefox ' + m[1];
  if ((m = /HeadlessChrome\/([\d.]+)/.exec(ua))) return 'Headless Chrome ' + m[1];
  if ((m = /(?:Chrome|CriOS)\/([\d.]+)/.exec(ua))) return 'Chrome ' + m[1];
  if ((m = /Version\/([\d.]+).*Safari/.exec(ua))) return 'Safari ' + m[1];
  return ua.slice(0, 80);
}

// ---- overlay text without allocation ---------------------------------------------------
// Pre-built strings so the frame counter can update text nodes during a round without garbage.
const INT_TEXT = new Array(1000);
for (let i = 0; i < 1000; i++) INT_TEXT[i] = String(i);
const DEC_TEXT = new Array(1000);
for (let i = 0; i < 1000; i++) DEC_TEXT[i] = (i / 10).toFixed(1);
export function intText(v) {
  if (!(v >= 0)) return '–';
  const i = Math.round(v);
  return i < 1000 ? INT_TEXT[i] : '999+';
}
export function decText(v) {   // one decimal, 0.0 .. 99.9
  if (!(v >= 0)) return '–';
  const i = Math.round(v * 10);
  return i < 1000 ? DEC_TEXT[i] : '99+';
}

// ---- the report ------------------------------------------------------------------------

function f1(v) { return v >= 0 ? v.toFixed(1) : 'n/a'; }
function f2(v) { return v >= 0 ? v.toFixed(2) : 'n/a'; }

// env: what the browser side knows. All fields optional.
// { game, build, when, userAgent, platform, gpuVendor, gpuRenderer, dpr, cssW, cssH, canvasW, canvasH,
//   internalW, internalH, scale, drawCalls, triangles, drawCallsMax, trianglesMax, jsHeapMB, jsHeapLimitMB,
//   gpuMemMB, timerQuery, mode, fighters, stage, cores, deviceMemory }
export function speedReport(perf, env = {}) {
  const v = perf.summary(createSummary());
  const s = {
    n: v[SUM.N], fpsAvg: v[SUM.FPS_AVG], fps1Low: v[SUM.FPS_1LOW], frameWorst: v[SUM.FRAME_WORST], frameP50: v[SUM.FRAME_P50], frameP99: v[SUM.FRAME_P99],
    scriptP50: v[SUM.SCRIPT_P50], scriptP95: v[SUM.SCRIPT_P95], scriptP99: v[SUM.SCRIPT_P99], scriptMax: v[SUM.SCRIPT_MAX],
    gpuN: v[SUM.GPU_N], gpuP50: v[SUM.GPU_P50], gpuP95: v[SUM.GPU_P95], gpuP99: v[SUM.GPU_P99], gpuMax: v[SUM.GPU_MAX],
  };
  const sw = isSoftwareRenderer(env.gpuRenderer);
  const L = [];
  L.push((env.game || 'League of Justice') + ' speed report' + (env.build ? ' (build ' + env.build + ')' : ''));
  if (env.when) L.push('When: ' + env.when);
  L.push('Browser: ' + parseBrowser(env.userAgent) + (env.platform ? ' on ' + env.platform : ''));
  if (env.userAgent) L.push('User agent: ' + env.userAgent);
  L.push('GPU: ' + (env.gpuRenderer || 'hidden by the browser') + (env.gpuVendor ? ' (' + env.gpuVendor + ')' : ''));
  L.push(sw === true
    ? 'Software renderer: YES. This machine draws WebGL without a graphics chip, so these frame rates are NOT real.'
    : sw === false
      ? 'Software renderer: no (hardware GPU).'
      : 'Software renderer: unknown (the browser hides the GPU name).');
  if (env.cores || env.deviceMemory) L.push('CPU cores: ' + (env.cores || '?') + (env.deviceMemory ? ', device memory: ' + env.deviceMemory + ' GB' : ''));
  L.push('Device pixel ratio: ' + (env.dpr != null ? env.dpr : '?'));
  L.push('Window (CSS px): ' + (env.cssW || '?') + ' x ' + (env.cssH || '?'));
  L.push('Canvas: ' + (env.canvasW || '?') + ' x ' + (env.canvasH || '?'));
  if (env.internalW) {
    const mp = (env.internalW * env.internalH) / 1e6;
    L.push('Internal resolution: ' + env.internalW + ' x ' + env.internalH + ' (' + mp.toFixed(2) + ' MP' + (env.scale ? ', scale ' + Number(env.scale).toFixed(2) : '') + ')');
  } else {
    L.push('Internal resolution: not reported by the renderer');
  }
  if (env.mode) L.push('Measured in: ' + env.mode + (env.fighters ? ', ' + env.fighters : '') + (env.stage ? ', stage ' + env.stage : ''));
  L.push('Frames measured: ' + s.n + ' (about ' + (s.n / 60).toFixed(0) + ' s), ' + perf.totalFrames + ' since start');
  L.push('FPS: average ' + f1(s.fpsAvg) + ', 1% low ' + f1(s.fps1Low) + ', worst frame ' + f1(s.frameWorst) + ' ms (worst since start ' + f1(perf.worstEverMs) + ' ms)');
  L.push('Frame time: median ' + f2(s.frameP50) + ' ms, 99th ' + f2(s.frameP99) + ' ms, long frames (over 25 ms) since start: ' + perf.longFrames);
  L.push('Script ms: median ' + f2(s.scriptP50) + ', 95th ' + f2(s.scriptP95) + ', 99th ' + f2(s.scriptP99) + ', worst ' + f2(s.scriptMax) + '  (budget 4)');
  L.push(s.gpuN > 0
    ? 'GPU ms: median ' + f2(s.gpuP50) + ', 95th ' + f2(s.gpuP95) + ', 99th ' + f2(s.gpuP99) + ', worst ' + f2(s.gpuMax) + '  (budget 10)'
    : 'GPU ms: not available (' + (env.timerQuery ? 'no samples yet' : 'this browser has no GPU timer') + ')');
  L.push('Draw calls: ' + (env.drawCalls != null ? env.drawCalls : '?') + (env.drawCallsMax != null ? ' (worst ' + env.drawCallsMax + ')' : '') + '  (budget 90)');
  L.push('Triangles: ' + (env.triangles != null ? env.triangles : '?') + (env.trianglesMax != null ? ' (worst ' + env.trianglesMax + ')' : ''));
  L.push(env.jsHeapMB != null
    ? 'JS memory: ' + env.jsHeapMB.toFixed(1) + ' MB used' + (env.jsHeapLimitMB ? ' of ' + env.jsHeapLimitMB.toFixed(0) + ' MB' : '')
    : 'JS memory: not available in this browser');
  if (env.gpuMemMB != null) L.push('GPU memory (our estimate of buffers and textures): ' + env.gpuMemMB.toFixed(1) + ' MB  (budget 250)');
  return L.join('\n');
}
