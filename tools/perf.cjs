#!/usr/bin/env node
// Browser speed run (owner: qa).
//   node tools/perf.cjs [--seconds 30] [--p1 meridian] [--p2 gravel_saint] [--stage greybox] [--level 6]
//                       [--width 1440 --height 900 --dpr 2] [--out out/perf] [--chrome /usr/bin/google-chrome]
//                       [--warm 30] seconds after first playable before the steady-state measurement (garbage in that
//                       warm-up is reported separately as early garbage; use --warm 90 for the release check) [--fc] frame counter on
//
// Starts a local static server on 127.0.0.1 (stopped at the end), opens index.html?test=cpu… in one
// headless Chromium (Playwright), lets CPU fight CPU for --seconds, and writes a report
// (out/perf/latest.md and .json). Collected:
//   - frame intervals and script time per frame (from a requestAnimationFrame wrapper),
//     worst frame, worst frame during supers (window.__loj.phase() === 'super')
//   - draw calls and triangles per frame, counted by wrapping the WebGL2 draw functions
//     (independent of the renderer's own stats, which are recorded next to them)
//   - internal resolution (drawing buffer size, renderer.stats.pixels/scale) over time
//   - GPU resource creation after warm-up (picture buffers must not be rebuilt in a round) and
//     an estimate of GPU memory from texture/buffer/renderbuffer sizes
//   - JS heap after forced GC at start and end of the run; garbage made during the run, by source
//     file, from Chrome's sampling heap profiler (objects already collected are counted)
//   - console errors, page errors, failed requests, WebGL errors (gl.getError sampled after
//     frames, Chrome's GL_INVALID_* console warnings), lost contexts
//
// This machine has no GPU: Chromium draws WebGL in software (SwiftShader). Every time-based number
// it produces is labelled SOFTWARE GL, NOT REPRESENTATIVE. Draw calls, triangles, resolution,
// allocations and errors are real.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SOFT = 'SOFTWARE GL, NOT REPRESENTATIVE';

const BUDGET = { drawCalls: 90, fighterTrisNear: 45000, stageTris: 200000, gpuMB: 250, startPixels: 900000, scriptMs: 4, gpuMs: 10, firstPlayableS: 8 };

function requirePlaywright() {
  const tries = ['playwright', '/opt/node22/lib/node_modules/playwright', '/opt/node-tools/node_modules/playwright'];
  try { tries.push(path.join(execSync('npm root -g', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(), 'playwright')); } catch { /* none */ }
  for (const t of tries) { try { return require(t); } catch { /* next */ } }
  throw new Error('playwright is not installed (tried ' + tries.join(', ') + ')');
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.glsl': 'text/plain; charset=utf-8',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2', '.ktx2': 'application/octet-stream', '.basis': 'application/octet-stream',
};

function startServer(root) {
  const misses = [];
  const server = http.createServer((req, res) => {
    let p;
    try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); res.end(); return; }
    if (p.endsWith('/')) p += 'index.html';
    const file = path.normalize(path.join(root, p));
    if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) { misses.push(p); res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Length': st.size });
      fs.createReadStream(file).pipe(res);
    });
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port, misses }));
  });
}

// Runs inside the page before any of its scripts. Hot paths use typed arrays and fixed-arity wrappers
// so the probe itself makes (almost) no garbage.
function instrument(cfg) {
  const N = 1 << 16;
  const q = window.__qa = {
    n: 0, lastT: -1, frameDraws: 0, frameTris: 0, frameScript: 0, warmFrame: 0,
    interval: new Float32Array(N), script: new Float32Array(N), draws: new Uint16Array(N), tris: new Uint32Array(N),
    sDraws: new Int32Array(N), sTris: new Int32Array(N), sCpu: new Float32Array(N), sGpu: new Float32Array(N),
    pixels: new Int32Array(N), scale: new Float32Array(N), super: new Uint8Array(N), bufW: new Uint16Array(N), bufH: new Uint16Array(N),
    glErrors: [], lost: 0, contexts: [], created: {}, createdLate: {}, gpuBytes: 0, gpuPeak: 0, warmAt: 1e12,
  };
  const P = WebGL2RenderingContext.prototype;
  const TRI = 4, STRIP = 5, FAN = 6;
  const triCount = (mode, count, inst) => (mode === TRI ? ((count / 3) | 0) : (mode === STRIP || mode === FAN) ? Math.max(0, count - 2) : 0) * inst;
  const oArrays = P.drawArrays, oElements = P.drawElements, oArraysI = P.drawArraysInstanced, oElementsI = P.drawElementsInstanced, oRange = P.drawRangeElements;
  P.drawArrays = function (mode, first, count) { q.frameDraws++; q.frameTris += triCount(mode, count, 1); return oArrays.call(this, mode, first, count); };
  P.drawElements = function (mode, count, type, off) { q.frameDraws++; q.frameTris += triCount(mode, count, 1); return oElements.call(this, mode, count, type, off); };
  P.drawArraysInstanced = function (mode, first, count, inst) { q.frameDraws++; q.frameTris += triCount(mode, count, inst); return oArraysI.call(this, mode, first, count, inst); };
  P.drawElementsInstanced = function (mode, count, type, off, inst) { q.frameDraws++; q.frameTris += triCount(mode, count, inst); return oElementsI.call(this, mode, count, type, off, inst); };
  P.drawRangeElements = function (mode, s, e, count, type, off) { q.frameDraws++; q.frameTris += triCount(mode, count, 1); return oRange.call(this, mode, s, e, count, type, off); };

  // resource creation and a GPU memory estimate (net of deletes)
  const size = new Map();
  const bump = (name) => {
    q.created[name] = (q.created[name] || 0) + 1;
    if (performance.now() > q.warmAt) q.createdLate[name] = (q.createdLate[name] || 0) + 1;
  };
  const setBytes = (obj, bytes) => {
    if (!obj) return;
    q.gpuBytes += bytes - (size.get(obj) || 0);
    size.set(obj, bytes);
    if (q.gpuBytes > q.gpuPeak) q.gpuPeak = q.gpuBytes;
  };
  for (const name of ['createTexture', 'createBuffer', 'createFramebuffer', 'createRenderbuffer', 'createProgram', 'createShader', 'createVertexArray']) {
    const o = P[name];
    P[name] = function (a) { bump(name); return o.call(this, a); };
  }
  let unit = 0;
  const boundTex = {}, boundBuf = {};
  let boundRb = null;
  const oActive = P.activeTexture; P.activeTexture = function (u) { unit = u; return oActive.call(this, u); };
  const oBindT = P.bindTexture; P.bindTexture = function (t, tex) { boundTex[unit * 65536 + t] = tex; return oBindT.call(this, t, tex); };
  const oBindB = P.bindBuffer; P.bindBuffer = function (t, b) { boundBuf[t] = b; return oBindB.call(this, t, b); };
  const oBindR = P.bindRenderbuffer; P.bindRenderbuffer = function (t, r) { boundRb = r; return oBindR.call(this, t, r); };
  const texKey = (target) => unit * 65536 + (target >= 0x8515 && target <= 0x851A ? 0x8513 : target); // cube faces -> cube map
  const oTS2 = P.texStorage2D; P.texStorage2D = function (t, levels, fmt, w, h) {
    bump('texStorage2D'); setBytes(boundTex[texKey(t)], w * h * 4 * (t === 0x8513 ? 6 : 1) * (levels > 1 ? 1.34 : 1));
    return oTS2.call(this, t, levels, fmt, w, h);
  };
  const oTS3 = P.texStorage3D; P.texStorage3D = function (t, levels, fmt, w, h, d) {
    bump('texStorage3D'); setBytes(boundTex[texKey(t)], w * h * d * 4 * (levels > 1 ? 1.34 : 1));
    return oTS3.call(this, t, levels, fmt, w, h, d);
  };
  const oTI2 = P.texImage2D; P.texImage2D = function (t, level, ifmt, a, b, c, d) {
    bump('texImage2D');
    if (level === 0) {
      let w = 0, h = 0;
      // texImage2D(target, level, ifmt, format, type, source) has 6 arguments; the sized form
      // (target, level, ifmt, width, height, border, format, type, pixels) has 9 or more
      const src = arguments.length === 6 ? arguments[5] : null;
      if (src) { w = src.naturalWidth || src.videoWidth || src.displayWidth || src.width || 0; h = src.naturalHeight || src.videoHeight || src.displayHeight || src.height || 0; }
      else if (typeof a === 'number') { w = a; h = b; }
      const faces = t >= 0x8515 && t <= 0x851A ? 6 : 1;
      if (faces === 1 || t === 0x8515) setBytes(boundTex[texKey(t)], w * h * 4 * faces);
    }
    return oTI2.apply(this, arguments);
  };
  const mipped = new WeakSet();
  const oGM = P.generateMipmap; P.generateMipmap = function (t) {
    const tex = boundTex[texKey(t)];
    if (tex && !mipped.has(tex)) { mipped.add(tex); setBytes(tex, (size.get(tex) || 0) * 4 / 3); }
    return oGM.call(this, t);
  };
  const oRbs = P.renderbufferStorage; P.renderbufferStorage = function (t, fmt, w, h) {
    bump('renderbufferStorage'); setBytes(boundRb, w * h * 4); return oRbs.call(this, t, fmt, w, h);
  };
  const oRbsm = P.renderbufferStorageMultisample; P.renderbufferStorageMultisample = function (t, s, fmt, w, h) {
    bump('renderbufferStorage'); setBytes(boundRb, w * h * 4 * Math.max(1, s)); return oRbsm.call(this, t, s, fmt, w, h);
  };
  const oBD = P.bufferData; P.bufferData = function (t, src) {
    bump('bufferData');
    const bytes = typeof src === 'number' ? src : src && src.byteLength !== undefined ? src.byteLength : 0;
    setBytes(boundBuf[t], bytes);
    return oBD.apply(this, arguments);
  };
  for (const del of ['deleteTexture', 'deleteBuffer', 'deleteRenderbuffer']) {
    const o = P[del];
    P[del] = function (obj) { setBytes(obj, 0); size.delete(obj); return o.call(this, obj); };
  }

  const oGet = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const ctx = oGet.call(this, type, attrs);
    if (ctx && (type === 'webgl2' || type === 'webgl') && !q.contexts.some((c) => c.gl === ctx)) {
      q.contexts.push({ gl: ctx, canvas: this, type, attrs: attrs ? JSON.stringify(attrs) : '' });
      this.addEventListener('webglcontextlost', () => { q.lost++; });
    }
    return ctx;
  };

  const ERR = { 0x500: 'INVALID_ENUM', 0x501: 'INVALID_VALUE', 0x502: 'INVALID_OPERATION', 0x505: 'OUT_OF_MEMORY', 0x506: 'INVALID_FRAMEBUFFER_OPERATION', 0x9242: 'CONTEXT_LOST' };
  function endFrame(t) {
    const i = q.n;
    if (i >= N) return;
    q.interval[i] = q.lastT < 0 ? 0 : t - q.lastT;
    q.script[i] = q.frameScript;
    q.draws[i] = Math.min(65535, q.frameDraws);
    q.tris[i] = q.frameTris;
    const L = window.__loj;
    if (L) {
      try {
        const s = L.renderer && L.renderer.stats;
        if (s) { q.sDraws[i] = s.drawCalls | 0; q.sTris[i] = s.triangles | 0; q.sCpu[i] = +s.cpuMs || 0; q.sGpu[i] = +s.gpuMs || 0; q.pixels[i] = s.pixels | 0; q.scale[i] = +s.scale || 0; }
        q.super[i] = typeof L.phase === 'function' && L.phase() === 'super' ? 1 : 0;
      } catch (e) { /* read-only probe */ }
    }
    const c = q.contexts[0];
    if (c) { q.bufW[i] = c.gl.drawingBufferWidth; q.bufH[i] = c.gl.drawingBufferHeight; }
    if (i % 30 === 29) {
      for (const cx of q.contexts) {
        for (let k = 0; k < 8; k++) {
          const e = cx.gl.getError();
          if (!e) break;
          if (q.glErrors.length < 200) q.glErrors.push({ frame: i, error: ERR[e] || e });
        }
      }
    }
    q.n++;
    q.frameDraws = 0; q.frameTris = 0; q.frameScript = 0;
    q.lastT = t;
  }
  const oRaf = window.requestAnimationFrame.bind(window);
  const wrapped = new WeakMap(); // one wrapper per callback, so the probe makes no garbage per frame
  window.requestAnimationFrame = function (cb) {
    let w = wrapped.get(cb);
    if (!w) {
      w = function (t) {
        if (t !== q.lastT) endFrame(t); // first callback of a new frame closes the previous one
        const s = performance.now();
        try { cb(t); } finally { q.frameScript += performance.now() - s; }
      };
      wrapped.set(cb, w);
    }
    return oRaf(w);
  };
  q.cfg = cfg;
}

function parseArgs(argv) {
  const o = { seconds: 30, p1: '', p2: '', stage: '', level: 6, seed: 1, width: 1440, height: 900, dpr: 2, out: path.join(ROOT, 'out', 'perf'), chrome: '', extra: '', quiet: false, warm: 30, fc: false, gcEvery: 0, sampling: true };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, '');
    if (!(k in o)) throw new Error(`unknown option ${argv[i]}`);
    if (typeof o[k] === 'boolean') o[k] = true;
    else o[k] = typeof o[k] === 'number' ? Number(argv[++i]) : argv[++i];
  }
  return o;
}

function pct(arr, p) {
  if (!arr.length) return NaN;
  const s = Float64Array.from(arr).sort();
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil((p / 100) * s.length) - 1))];
}
function maxOf(a) { let m = 0; for (const x of a) if (x > m) m = x; return m; }
function minPos(a) { let m = Infinity; for (const x of a) if (x > 0 && x < m) m = x; return m === Infinity ? null : m; }

function ownerOf(rel) {
  if (/^src\/render\/char\//.test(rel)) return 'chartech';
  if (/^src\/render\//.test(rel)) return 'render';
  if (/^src\/ui\//.test(rel)) return 'ui';
  if (/^src\/audio\//.test(rel)) return 'audio';
  if (/^src\/(sim|data)\//.test(rel)) return 'sim';
  if (/^src\/ai\//.test(rel)) return 'ai';
  if (/^src\/input\//.test(rel) || rel === 'src/core/input-bits.js') return 'input';
  if (/^src\/(main\.js|modes\/|core\/)/.test(rel) || rel === 'index.html') return 'cse';
  return 'other';
}

// Collects console errors and warnings, WebGL messages, page errors and failed requests into report.
function watchPage(page, base, report) {
  page.on('console', (m) => {
    const t = m.type(), text = m.text();
    if (/GL Driver Message \(OpenGL, Performance/.test(text)) report.webglPerfWarnings.push(text.slice(0, 300)); // e.g. "GPU stall due to ReadPixels" (may come from headless compositing)
    else if (/WebGL|GL_INVALID|GL ERROR|GL_OUT_OF_MEMORY|CONTEXT_LOST/i.test(text) && (t === 'warning' || t === 'error')) report.webglErrors.push(text.slice(0, 300));
    else if (t === 'error') {
      const loc = m.location && m.location();
      if (/status of 404/.test(text) && loc && /favicon\.ico$/.test(loc.url || '')) return; // the browser asks for a favicon by itself
      report.consoleErrors.push(`${text.slice(0, 300)}${loc && loc.url ? ` (${loc.url.replace(base, '/')}${loc.lineNumber ? ':' + (loc.lineNumber + 1) : ''})` : ''}`);
    }
    else if (t === 'warning') report.consoleWarnings.push(text.slice(0, 300));
  });
  page.on('pageerror', (e) => report.pageErrors.push(String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ').slice(0, 400)));
  page.on('requestfailed', (r) => report.failedRequests.push(`${r.url().replace(base, '/')} ${r.failure() && r.failure().errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) report.failedRequests.push(`${r.url().replace(base, '/')} HTTP ${r.status()}`); });
}

const CHROME_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'];
function chromePath(o) {
  return (o && o.chrome) || process.env.PLAYWRIGHT_CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
}

async function runPerf(opts) {
  const o = { ...parseArgs([]), ...opts };
  const log = o.quiet ? () => {} : (s) => console.log(s);
  const { chromium } = requirePlaywright();
  const srv = await startServer(ROOT);
  const base = `http://127.0.0.1:${srv.port}/`;
  const q = new URLSearchParams({ test: 'cpu', level: String(o.level), seed: String(o.seed) });
  if (o.fc) q.set('fc', '1');
  if (o.p1) q.set('p1', o.p1);
  if (o.p2) q.set('p2', o.p2);
  if (o.stage) q.set('stage', o.stage);
  const url = `${base}index.html?${q}${o.extra ? '&' + o.extra : ''}`;
  const chrome = chromePath(o);
  const report = {
    label: SOFT, when: new Date().toISOString(), url: url.replace(base, '/'), seconds: o.seconds, viewport: `${o.width}x${o.height} @${o.dpr}x`,
    machine: 'no GPU: Chromium draws WebGL with SwiftShader (software)', checks: [], consoleErrors: [], consoleWarnings: [], pageErrors: [], failedRequests: [], webglErrors: [], webglPerfWarnings: [],
  };
  let browser;
  let stopped = false;
  const stopAll = async () => {
    if (stopped) return;
    stopped = true;
    try { if (browser) await browser.close(); } catch { /* closing anyway */ }
    await new Promise((r) => srv.server.close(() => r()));
  };
  const onSig = () => { stopAll().then(() => process.exit(130)); };
  process.once('SIGINT', onSig); process.once('SIGTERM', onSig);
  try {
    browser = await chromium.launch({
      executablePath: chrome, headless: true, args: CHROME_ARGS,
    });
    const context = await browser.newContext({ viewport: { width: o.width, height: o.height }, deviceScaleFactor: o.dpr });
    const page = await context.newPage();
    watchPage(page, base, report);
    await page.addInitScript(instrument, { warm: o.warm });
    const cdp = await context.newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    const tNav = Date.now();
    log(`perf: opening ${report.url} (${report.viewport}, ${o.seconds} s)`);
    await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    // first playable: window.__loj.ready, else the first frame that drew something
    let ready = false;
    const readyDeadline = Date.now() + 30000;
    while (Date.now() < readyDeadline) {
      const st = await page.evaluate(() => {
        const q = window.__qa;
        let drew = false;
        if (q) for (let i = 0; i < q.n; i++) if (q.draws[i] > 0) { drew = true; break; }
        return { ready: !!(window.__loj && window.__loj.ready), drew, hasLoj: !!window.__loj };
      });
      if (st.ready || (!st.hasLoj && st.drew && Date.now() - tNav > 3000)) { ready = st.ready; break; }
      await page.waitForTimeout(100);
    }
    report.firstPlayableS = (Date.now() - tNav) / 1000;
    report.readySignal = ready ? 'window.__loj.ready' : 'none (no __loj.ready seen; timed from first draw or the 30 s timeout)';
    // early garbage: from first playable through the warm-up (V8 boxes doubles until code is optimized)
    const SAMPLING = { samplingInterval: 1024, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true };
    await cdp.send('HeapProfiler.startSampling', SAMPLING);
    const tWarm = Date.now();
    await page.waitForTimeout(o.warm * 1000);
    const early = (await cdp.send('HeapProfiler.stopSampling')).profile;
    const earlySecs = (Date.now() - tWarm) / 1000;
    await cdp.send('HeapProfiler.collectGarbage');
    const heap0 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    await page.evaluate(() => { window.__qa.warmAt = performance.now(); window.__qa.warmFrame = window.__qa.n; });
    // the sampling heap profiler keeps every sample (collected ones too) for the whole run: fine for 30 s, but
    // the soak turns it off (o.sampling false) so the profiler's own memory does not swamp what is measured
    const NO_PROFILE = { head: { callFrame: { url: '', functionName: '', lineNumber: 0 }, selfSize: 0, children: [] }, samples: [] };
    if (o.sampling) await cdp.send('HeapProfiler.startSampling', SAMPLING);
    const heapSamples = [];
    const tRun = Date.now();
    const gcSamples = [];
    const every = o.gcEvery > 0 ? o.gcEvery * 1000 : 5000;
    while (Date.now() - tRun < o.seconds * 1000) {
      await page.waitForTimeout(Math.max(10, Math.min(every, o.seconds * 1000 - (Date.now() - tRun) + 10)));
      if (o.gcEvery > 0) { // soak: a full GC before each sample (one hitch a sample; frame times then mean little)
        await cdp.send('HeapProfiler.collectGarbage');
        gcSamples.push({ s: Math.round((Date.now() - tRun) / 1000), bytes: (await cdp.send('Runtime.getHeapUsage')).usedSize });
      } else heapSamples.push((await cdp.send('Runtime.getHeapUsage')).usedSize);
    }
    const { profile } = o.sampling ? await cdp.send('HeapProfiler.stopSampling') : { profile: NO_PROFILE };
    await cdp.send('HeapProfiler.collectGarbage');
    const heap1 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    const runSecs = (Date.now() - tRun) / 1000;
    const d = await page.evaluate(() => {
      const q = window.__qa, L = window.__loj;
      const a = (x) => Array.from(x.subarray(q.warmFrame || 0, q.n));
      let info = null;
      try {
        if (L) {
          info = {
            build: L.build, stubs: L.stubs || null, matches: L.matches, simFrames: L.simFrames,
            errors: (L.errors || []).map((e) => String((e && e.stack) || e).slice(0, 300)),
            stats: L.renderer && L.renderer.stats ? Object.assign({}, L.renderer.stats) : null,
            timing: typeof L.timing === 'function' ? L.timing() : null,
          };
        }
      } catch (e) { info = { readError: String(e) }; }
      const c = q.contexts[0];
      let rend = null;
      if (c) { const g = c.gl; const ext = g.getExtension('WEBGL_debug_renderer_info'); rend = ext ? g.getParameter(ext.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); }
      return {
        n: q.n, warmFrame: q.warmFrame, interval: a(q.interval), script: a(q.script), draws: a(q.draws), tris: a(q.tris), sDraws: a(q.sDraws), sTris: a(q.sTris),
        sCpu: a(q.sCpu), sGpu: a(q.sGpu), pixels: a(q.pixels), scale: a(q.scale), sup: a(q.super), bufW: a(q.bufW), bufH: a(q.bufH),
        firstBuf: c ? (() => { for (let i = 0; i < q.n; i++) if (q.bufW[i] && q.draws[i]) return [q.bufW[i], q.bufH[i]]; return [q.bufW[0], q.bufH[0]]; })() : null,
        glErrors: q.glErrors, lost: q.lost, contexts: q.contexts.map((x) => ({ type: x.type, attrs: x.attrs, w: x.canvas.width, h: x.canvas.height, cssW: x.canvas.clientWidth, cssH: x.canvas.clientHeight })),
        created: q.created, createdLate: q.createdLate, gpuBytes: q.gpuBytes, gpuPeak: q.gpuPeak, loj: info, dpr: window.devicePixelRatio, renderer: rend,
      };
    });
    // ---- numbers
    const iv = d.interval.filter((x) => x > 0);
    const fps = iv.length ? 1000 / (iv.reduce((s, x) => s + x, 0) / iv.length) : 0;
    const supIdx = [];
    d.sup.forEach((s, i) => { if (s) supIdx.push(i); });
    report.gpu = d.renderer;
    report.frames = d.interval.length;
    report.frameMs = { label: SOFT, p50: pct(iv, 50), p95: pct(iv, 95), p99: pct(iv, 99), worst: maxOf(iv), fps, over16_7: iv.filter((x) => x > 16.7).length, over33: iv.filter((x) => x > 33.4).length };
    report.scriptMs = { label: `${SOFT} (JS time inside requestAnimationFrame callbacks)`, p50: pct(d.script, 50), p95: pct(d.script, 95), p99: pct(d.script, 99), worst: maxOf(d.script) };
    report.rendererMs = { label: SOFT, cpuP95: pct(d.sCpu, 95), gpuP95: pct(d.sGpu, 95), gpuWorst: maxOf(d.sGpu) };
    report.superFrames = supIdx.length;
    report.superWorst = supIdx.length ? { label: `${SOFT} for ms; draw calls and triangles real`, ms: maxOf(supIdx.map((i) => d.interval[i])), drawCalls: maxOf(supIdx.map((i) => d.draws[i])), triangles: maxOf(supIdx.map((i) => d.tris[i])) } : null;
    report.drawCalls = { label: 'real (counted by wrapping WebGL2 draw calls)', p50: pct(d.draws, 50), p95: pct(d.draws, 95), worst: maxOf(d.draws), rendererReportsWorst: maxOf(d.sDraws) };
    report.triangles = { label: 'real (counted from draw calls, all passes incl. shadow)', p50: pct(d.tris, 50), worst: maxOf(d.tris), rendererReportsWorst: maxOf(d.sTris) };
    const px = d.bufW.map((w, i) => w * d.bufH[i]);
    report.resolution = {
      label: 'real (drawing buffer of the WebGL canvas)', firstFrame: d.firstBuf, startPixels: d.firstBuf ? d.firstBuf[0] * d.firstBuf[1] : null,
      min: minPos(px), max: maxOf(px),
      rendererPixels: { min: minPos(d.pixels), max: maxOf(d.pixels) }, scale: { min: minPos(d.scale), max: maxOf(d.scale) },
      canvases: d.contexts, devicePixelRatio: d.dpr,
    };
    report.gpuResources = { label: 'real counts; memory is an estimate from sizes passed to WebGL', created: d.created, createdAfterWarmup: d.createdLate, memoryMB: d.gpuBytes / 1048576, peakMB: d.gpuPeak / 1048576 };
    // garbage by source file
    const sitesOf = (prof) => {
      const sites = new Map();
      (function walk(nd) {
        const cf = nd.callFrame;
        if (nd.selfSize > 0 && cf.url && cf.url.startsWith(base)) {
          const rel = cf.url.slice(base.length).split('?')[0];
          const key = `${rel}:${cf.lineNumber + 1} ${cf.functionName || '(anonymous)'}`;
          sites.set(key, (sites.get(key) || 0) + nd.selfSize);
        }
        for (const c of nd.children || []) walk(c);
      })(prof.head);
      return [...sites].sort((a, b) => b[1] - a[1]);
    };
    const list = sitesOf(profile);
    const earlyList = sitesOf(early);
    const earlyKBs = earlyList.reduce((s, [, v]) => s + v, 0) / 1024 / Math.max(0.001, earlySecs);
    report.garbageEarly = { label: `real; first ${earlySecs.toFixed(0)} s after first playable, while V8 still boxes doubles in code that is not optimized yet (minor GCs, each well under 1 ms)`, kbPerSecond: earlyKBs, topSites: earlyList.slice(0, 10).map(([k, v]) => `${k}  ${(v / 1024 / earlySecs).toFixed(2)} KB/s`) };
    const byOwner = {};
    for (const [k, v] of list) { const ow = ownerOf(k.split(':')[0]); byOwner[ow] = (byOwner[ow] || 0) + v; }
    const garbageKBs = list.reduce((s, [, v]) => s + v, 0) / 1024 / runSecs;
    report.garbage = { label: `real; steady state, from ${o.warm} s after first playable (Chrome sampling heap profiler, includes collected objects)`, kbPerSecond: garbageKBs, byOwnerKBps: Object.fromEntries(Object.entries(byOwner).map(([k, v]) => [k, +(v / 1024 / runSecs).toFixed(2)])), topSites: list.slice(0, 20).map(([k, v]) => `${k}  ${(v / 1024 / runSecs).toFixed(2)} KB/s`) };
    report.heap = { label: 'real', afterGcStartMB: heap0 / 1048576, afterGcEndMB: heap1 / 1048576, growthKB: (heap1 - heap0) / 1024, samplesMB: heapSamples.map((x) => +(x / 1048576).toFixed(2)),
      gcSamples: gcSamples.map((x) => ({ s: x.s, mb: +(x.bytes / 1048576).toFixed(3) })) };
    report.webglErrors.push(...d.glErrors.map((e) => `gl.getError() ${e.error} near frame ${e.frame}`));
    if (d.lost) report.webglErrors.push(`webglcontextlost x${d.lost}`);
    report.game = d.loj;
    report.missingFiles = srv.misses;
    // ---- checks (only real numbers are judged; times are reported, not judged)
    const C = (ok, name, detail) => report.checks.push({ ok: !!ok, name, detail: detail || '' });
    C(d.contexts.length > 0 && d.contexts[0].type === 'webgl2', 'the page made a WebGL2 context', d.contexts.map((x) => x.type).join(', ') || 'no context');
    C(report.frames > 10, 'frames were drawn during the run', `${report.frames} frames`);
    C(report.drawCalls.worst > 0, 'the renderer issued draw calls', `worst frame ${report.drawCalls.worst}`);
    C(report.drawCalls.worst <= BUDGET.drawCalls, `draw calls in the worst frame <= ${BUDGET.drawCalls}`, `worst ${report.drawCalls.worst}, p95 ${report.drawCalls.p95}`);
    C(report.triangles.worst <= 2 * BUDGET.fighterTrisNear + BUDGET.stageTris, 'triangles per frame <= 2 fighters x 45k + stage 200k (all passes counted)', `worst ${report.triangles.worst}`);
    C(report.resolution.startPixels !== null && report.resolution.startPixels <= BUDGET.startPixels * 1.05, 'starts at about 0.9 million pixels or less, whatever the screen', `first frame ${d.firstBuf ? d.firstBuf.join('x') : '?'} = ${report.resolution.startPixels} px at devicePixelRatio ${d.dpr}`);
    const late = Object.entries(d.createdLate).filter(([k]) => /texStorage|texImage2D|renderbufferStorage|createFramebuffer|createRenderbuffer|createTexture/.test(k));
    C(!late.length, 'no picture buffers or textures made during the run (after warm-up)', late.map(([k, v]) => `${k} x${v}`).join(', '));
    C(report.gpuResources.peakMB <= BUDGET.gpuMB, `GPU memory estimate <= ${BUDGET.gpuMB} MB`, `peak about ${report.gpuResources.peakMB.toFixed(1)} MB`);
    C(!report.consoleErrors.length && !report.pageErrors.length, 'no console errors or uncaught exceptions', [...report.pageErrors, ...report.consoleErrors].slice(0, 5).join(' || '));
    C(!report.webglErrors.length, 'no WebGL errors and no lost context', report.webglErrors.slice(0, 5).join(' || '));
    C(!report.failedRequests.length, 'no failed requests', report.failedRequests.slice(0, 5).join(', '));
    C(!(d.loj && d.loj.errors && d.loj.errors.length), 'no exceptions caught by the game (window.__loj.errors)', d.loj && d.loj.errors ? d.loj.errors.slice(0, 3).join(' || ') : '');
    // A frame timer alone boxes ~2 doubles a frame (~2 KB/s); under 4 KB/s means a minor GC every few minutes at most.
    C(garbageKBs < 4, `no garbage in steady play, from ${o.warm} s after first playable (under 4 KB/s from game code)`, `${garbageKBs.toFixed(2)} KB/s; by owner (KB/s) ${JSON.stringify(report.garbage.byOwnerKBps)}; top: ${report.garbage.topSites.slice(0, 3).join('; ')}`);
    C(report.heap.growthKB < 1024, 'heap after GC does not grow over the run (under 1 MB)', `${report.heap.growthKB.toFixed(0)} KB over ${runSecs.toFixed(0)} s`);
    C(!!ready, 'the game says when it is playable (window.__loj.ready)', report.readySignal);
    // ---- write
    fs.mkdirSync(o.out, { recursive: true });
    const stamp = report.when.replace(/[:.]/g, '-');
    fs.writeFileSync(path.join(o.out, `perf-${stamp}.json`), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(o.out, 'latest.json'), JSON.stringify(report, null, 2));
    fs.writeFileSync(path.join(o.out, 'latest.md'), toMarkdown(report));
    report.files = [path.join(o.out, 'latest.md'), path.join(o.out, 'latest.json')];
    return report;
  } finally {
    process.removeListener('SIGINT', onSig); process.removeListener('SIGTERM', onSig);
    await stopAll();
  }
}

function f1(x) { return x === null || x === undefined || Number.isNaN(x) ? '-' : (typeof x === 'number' ? (Math.abs(x) >= 100 ? x.toFixed(0) : x.toFixed(1)) : String(x)); }

function toMarkdown(r) {
  const L = [];
  L.push(`# Speed run: ${r.when}`);
  L.push('');
  L.push(`**${SOFT}.** This machine has no GPU (${r.gpu || 'software renderer'}). Frame times, fps and load times below come from software rendering and say nothing about the M1 Air. Draw calls, triangles, resolution, allocations and errors are real.`);
  L.push('');
  L.push(`Page \`${r.url}\`, ${r.viewport}, ${r.seconds} s of CPU vs CPU, ${r.frames} frames measured.`);
  L.push('');
  L.push('## Checks (real numbers only)');
  for (const c of r.checks) L.push(`- ${c.ok ? 'ok' : '**FAIL**'} ${c.name}${c.detail ? ` — ${c.detail}` : ''}`);
  L.push('');
  L.push(`## Times (${SOFT})`);
  L.push('| | p50 | p95 | p99 | worst |');
  L.push('|---|---|---|---|---|');
  L.push(`| frame interval ms | ${f1(r.frameMs.p50)} | ${f1(r.frameMs.p95)} | ${f1(r.frameMs.p99)} | ${f1(r.frameMs.worst)} |`);
  L.push(`| script ms (rAF callbacks) | ${f1(r.scriptMs.p50)} | ${f1(r.scriptMs.p95)} | ${f1(r.scriptMs.p99)} | ${f1(r.scriptMs.worst)} |`);
  L.push('');
  L.push(`fps ${f1(r.frameMs.fps)} (${SOFT}); frames over 16.7 ms: ${r.frameMs.over16_7}; over 33 ms: ${r.frameMs.over33}. Renderer's own cpuMs p95 ${f1(r.rendererMs.cpuP95)}, gpuMs p95 ${f1(r.rendererMs.gpuP95)} (${SOFT}).`);
  L.push(`First playable after ${f1(r.firstPlayableS)} s from navigation (${SOFT}; signal: ${r.readySignal}).`);
  if (r.superWorst) L.push(`Supers: ${r.superFrames} frames; worst frame ${f1(r.superWorst.ms)} ms (${SOFT}), worst draw calls ${r.superWorst.drawCalls}, worst triangles ${r.superWorst.triangles} (real).`);
  else L.push('Supers: no super frames in this run (phase never read "super"), so the worst frame of a super is not measured.');
  L.push('');
  L.push('## Real numbers');
  L.push(`- Draw calls per frame: p50 ${r.drawCalls.p50}, p95 ${r.drawCalls.p95}, worst ${r.drawCalls.worst} (renderer's stats say worst ${r.drawCalls.rendererReportsWorst}); budget ${BUDGET.drawCalls}.`);
  L.push(`- Triangles per frame: p50 ${r.triangles.p50}, worst ${r.triangles.worst} (renderer's stats say worst ${r.triangles.rendererReportsWorst}).`);
  L.push(`- Internal resolution: first frame ${r.resolution.firstFrame ? r.resolution.firstFrame.join('x') : '-'} (${r.resolution.startPixels} px), during the run ${r.resolution.min}..${r.resolution.max} px; renderer stats pixels ${r.resolution.rendererPixels.min}..${r.resolution.rendererPixels.max}, scale ${r.resolution.scale.min}..${r.resolution.scale.max}; devicePixelRatio ${r.resolution.devicePixelRatio}.`);
  L.push(`- GPU resources created: ${JSON.stringify(r.gpuResources.created)}; after warm-up: ${JSON.stringify(r.gpuResources.createdAfterWarmup)}; memory estimate now ${f1(r.gpuResources.memoryMB)} MB, peak ${f1(r.gpuResources.peakMB)} MB.`);
  L.push(`- JS heap after GC: ${f1(r.heap.afterGcStartMB)} MB at start, ${f1(r.heap.afterGcEndMB)} MB at end (growth ${f1(r.heap.growthKB)} KB). Samples without GC (MB): ${r.heap.samplesMB.join(', ')}.`);
  L.push(`- Garbage made by game code in steady play (${r.garbage.label}): ${r.garbage.kbPerSecond.toFixed(2)} KB/s; by owner (KB/s): ${JSON.stringify(r.garbage.byOwnerKBps)}.`);
  if (r.garbageEarly) L.push(`- Garbage early (${r.garbageEarly.label}): ${r.garbageEarly.kbPerSecond.toFixed(2)} KB/s. Top: ${r.garbageEarly.topSites.slice(0, 5).map((x) => '`' + x + '`').join(', ')}.`);
  if (r.garbage.topSites.length) { L.push('  Top allocation sites:'); for (const s of r.garbage.topSites.slice(0, 12)) L.push(`  - \`${s}\``); }
  L.push('');
  L.push('## Errors');
  const sect = (name, arr) => L.push(`- ${name}: ${arr.length}${arr.length ? '\n  - ' + arr.slice(0, 10).join('\n  - ') : ''}`);
  sect('Console errors', r.consoleErrors);
  sect('Uncaught exceptions', r.pageErrors);
  sect('WebGL errors', r.webglErrors);
  sect('Failed requests', r.failedRequests);
  sect('WebGL performance warnings from the driver (not judged; ReadPixels stalls can come from headless compositing)', r.webglPerfWarnings);
  if (r.missingFiles && r.missingFiles.length) L.push(`- Files the page asked for that do not exist: ${r.missingFiles.join(', ')}`);
  if (r.game) L.push(`- Game: build ${r.game.build || '-'}, matches finished ${r.game.matches}, sim frames ${r.game.simFrames}, parts still stand-ins: ${r.game.stubs && r.game.stubs.length ? r.game.stubs.join(', ') : 'none listed'}.`);
  else L.push('- Game: window.__loj not found; the test hook is missing.');
  L.push('');
  return L.join('\n');
}

module.exports = { runPerf, startServer, watchPage, instrument, requirePlaywright, chromePath, CHROME_ARGS, SOFT, BUDGET };

if (require.main === module) {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exit(2); }
  runPerf(o).then((r) => {
    console.log(`perf (${SOFT}): ${r.frames} frames, fps ${f1(r.frameMs.fps)}, worst frame ${f1(r.frameMs.worst)} ms, script p95 ${f1(r.scriptMs.p95)} ms`);
    console.log(`perf (real): draw calls worst ${r.drawCalls.worst}, triangles worst ${r.triangles.worst}, start ${r.resolution.startPixels} px, garbage ${r.garbage.kbPerSecond.toFixed(2)} KB/s, heap growth ${f1(r.heap.growthKB)} KB`);
    let p = 0, f = 0;
    for (const c of r.checks) { if (c.ok) { p++; console.log(`ok ${c.name}`); } else { f++; console.log(`FAIL ${c.name}${c.detail ? ': ' + c.detail : ''}`); } }
    console.log(`report: ${r.files.join(' and ')}`);
    console.log(`${p} passed, ${f} failed`);
    process.exit(f ? 1 : 0);
  }).catch((e) => { console.log(`FAIL perf run: ${String((e && e.stack) || e).split('\n').slice(0, 4).join(' | ')}`); console.log('0 passed, 1 failed'); process.exit(1); });
}
