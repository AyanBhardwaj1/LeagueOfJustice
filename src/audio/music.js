// League of Justice: adaptive music.
// compileSong() turns a song (src/audio/songs.js) into note events per layer; the layers are
// grouped into stems; renderStem() mixes each stem's notes from rendered instrument samples
// into one seamless loop (pure, Node). createMusic() plays all stems of a song as looping
// sources started on the same sample, and fades stems in and out on bar lines as the match
// intensity moves. Nothing is created per note, so the music makes no garbage in a round.

import { noteToMidi } from './dsp.js';
import { drum, bass, pluck, ping, padChord, lead, horn, stab, bowed, bell, drip, choir, glass, glassChord, tine, synbass, hum, trainHorn, soprano, musicalSaw, piano } from './instruments.js';

const HELD = { bass: true, lead: true, horn: true, pad: true, bowed: true, fiddle: true, low_horn: true, glass: true, glass_bow: true, cello: true, hum: true, filt_lead: true, train_horn: true, synbass: true, synbass_hot: true, soprano: true, soprano_top: true, cello_low: true, musical_saw: true };
const STEM_SR = 16000, BRIGHT_SR = 24000;

function tokens(str) { return str.replace(/\|/g, ' ').split(/\s+/).filter(Boolean); }
function bars(str) { return str.split('|').map(s => s.trim()).filter(Boolean); }

// ---- compile (pure) ------------------------------------------------------------
// A song's grid: steps per bar (spb, default 16) and steps per beat (default 4), so 6/8 felt in
// two is spb 12 with 6 steps a beat, and 5/4 is spb 20. A song may give part b its own grid
// and chords (song.partB: { bpm, spb, stepsPerBeat, bars, chords }): its layers (when 'b')
// loop at their own length, which never plays at the same time as part a.
function gridOf(song, o) {
  const s = Object.assign({}, song, o || {});
  const spb = s.spb || 16, beat = s.stepsPerBeat || 4;
  return { bpm: s.bpm, spb, bars: s.bars, chords: s.chords, total: s.bars * spb, stepDur: 60 / s.bpm / beat };
}
export function compileSong(song) {
  const gA = gridOf(song, null), gB = song.partB ? gridOf(song, song.partB) : gA;
  const samples = []; const keyIndex = new Map();
  const sample = (key, make) => {
    if (!keyIndex.has(key)) { keyIndex.set(key, samples.length); samples.push({ key, make }); }
    return keyIndex.get(key);
  };
  const layers = [];
  for (const L of song.layers) {
    const g = L.when === 'b' ? gB : gA, total = g.total, spb = g.spb, stepDur = g.stepDur;
    const pats = [];
    for (let hot = 0; hot < 2; hot++) {
      const ev = []; // [step, sample, lenSteps, vel]
      if (L.kind === 'mono') {
        const src = hot && L.hot ? L.hot : L.notes;
        const tk = tokens(src);
        if (total % tk.length !== 0) throw new Error(`${song.title}/${L.id}: ${tk.length} steps, want ${total} (or a divisor)`);
        let cur = null;
        for (let s = 0; s < total; s++) {
          const t = tk[s % tk.length];
          if (t === '-') { if (cur) cur[2]++; continue; }
          cur = null;
          if (t === '.') continue;
          const acc = t.endsWith('!');
          const midi = noteToMidi(acc ? t.slice(0, -1) : t) + (L.transpose || 0);
          if (midi < (L.transpose || 0)) throw new Error(`bad note ${t} in ${song.title}/${L.id}`);
          const inst = L.inst;
          if (!INST[inst]) throw new Error(`${song.title}/${L.id}: no instrument ${inst}`);
          cur = [s, sample(`${inst}:${midi}`, () => INST[inst](midi)), 1, acc ? 127 : 100];
          ev.push(cur);
        }
      } else if (L.kind === 'drum') {
        const rows = hot && L.hot ? L.hot : L.rows;
        for (const k of Object.keys(rows)) {
          const id = parseInt(k, 10);
          const bs = bars(rows[k]);
          for (const bar of bs) if (bar.length !== spb) throw new Error(`${song.title}/${L.id}: drum bar "${bar}" is not ${spb} steps`);
          for (let s = 0; s < total; s++) {
            const bar = bs[Math.floor(s / spb) % bs.length];
            const c = bar[s % spb];
            if (c === 'x' || c === 'o') ev.push([s, sample(`drum:${id}`, () => drum(id)), 1, c === 'x' ? 110 : 55]);
          }
        }
        if (hot && L.hot) { // hot keeps the rows it does not replace
          for (const k of Object.keys(L.rows)) if (!(k in L.hot)) {
            const id = parseInt(k, 10), bs = bars(L.rows[k]);
            for (let s = 0; s < total; s++) { const c = bs[Math.floor(s / spb) % bs.length][s % spb]; if (c === 'x' || c === 'o') ev.push([s, sample(`drum:${id}`, () => drum(id)), 1, c === 'x' ? 110 : 55]); }
          }
        }
      } else if (L.kind === 'pad') {
        const pinst = L.inst || 'pad';
        for (let b = 0; b < g.bars; b++) {
          const ch = g.chords[b % g.chords.length].map(m => m + (L.transpose || 0));
          const len = stepDur * spb + 0.9;
          const key = `${pinst}:${ch.join(',')}:${L.cutoff}:${L.vowel || ''}:${len.toFixed(2)}`;
          const make = PADS[pinst];
          if (!make) throw new Error(`${song.title}/${L.id}: no pad instrument ${pinst}`);
          ev.push([b * spb, sample(key, () => make(ch, { len, cutoff: L.cutoff, attack: L.attack ?? 0.35, vowel: L.vowel })), spb, hot ? 115 : 100]);
        }
      } else if (L.kind === 'arp') {
        const every = hot ? Math.max(1, (L.every || 2) / 2) : (L.every || 2);
        for (let s = 0; s < total; s += every) {
          const ch = g.chords[Math.floor(s / spb) % g.chords.length];
          const idx = L.order[(s / every) % L.order.length];
          const midi = ch[idx % ch.length] + (L.octave || 12) + 12 * Math.floor(idx / ch.length);
          const ainst = L.inst || 'pluck';
          if (!INST[ainst]) throw new Error(`${song.title}/${L.id}: no instrument ${ainst}`);
          ev.push([s, sample(`${ainst}:${midi}`, () => INST[ainst](midi)), every, (s % 4 === 0) ? 100 : 70]);
        }
      } else if (L.kind === 'stab') {
        const r = L.rhythm;
        for (let s = 0; s < total; s++) {
          if (r[s % r.length] !== 'x') continue;
          const ch = g.chords[Math.floor(s / spb) % g.chords.length];
          const voiced = ch.slice(1).map(m => m + 12);
          ev.push([s, sample(`stab:${voiced.join(',')}`, () => stab(voiced)), 2, s % spb === 0 ? 120 : 95]);
        }
      }
      ev.sort((a, b) => a[0] - b[0]);
      // CSR layout: events grouped by step.
      const flat = new Int32Array(ev.length * 4);
      const start = new Int32Array(total + 1);
      let j = 0;
      for (let s = 0; s < total; s++) {
        start[s] = j / 4;
        while (j / 4 < ev.length && ev[j / 4][0] === s) { const e = ev[j / 4]; flat[j] = e[0]; flat[j + 1] = e[1]; flat[j + 2] = e[2]; flat[j + 3] = e[3]; j += 4; }
      }
      start[total] = ev.length;
      pats.push({ flat, start, count: ev.length });
    }
    const hasHot = !!L.hot || L.kind === 'arp';
    layers.push({ id: L.id, kind: L.kind, on: L.on, gain: L.gain, held: L.kind === 'pad' || !!HELD[L.inst], when: L.when === 'a' ? 1 : L.when === 'b' ? 2 : 0, clock: !!L.clock, hasHot, stem: L.stem || L.id, bright: !!L.bright, pan: L.pan || 0, total, spb, stepDur, pats });
  }
  // Stems: layers sharing a stem id are mixed together. A stem with any hot pattern gets a
  // second (hot) version; the clock stem is one bar long.
  const stems = [];
  const byId = new Map();
  layers.forEach((L, li) => {
    let st = byId.get(L.stem);
    if (!st) {
      st = { id: L.stem, on: L.on, when: L.when, clock: L.clock, layers: [], hasHot: false, bright: false, pan: L.pan, steps: L.clock ? L.spb : L.total, stepDur: L.stepDur };
      byId.set(L.stem, st);
    }
    st.layers.push(li); st.on = Math.min(st.on, L.on); st.hasHot = st.hasHot || L.hasHot; st.bright = st.bright || L.bright;
    if (st.when !== L.when || st.clock !== L.clock) throw new Error(`${song.title}: stem ${L.stem} mixes parts or clock layers`);
  });
  for (const st of byId.values()) {
    stems.push({ ...st, hot: 0, pair: -1 });
    if (st.hasHot) { stems[stems.length - 1].pair = stems.length; stems.push({ ...st, hot: 1, pair: stems.length - 1 }); }
  }
  return { title: song.title, bpm: song.bpm, bars: song.bars, total: gA.total, hot: song.hot, stepDur: gA.stepDur, barA: gA.stepDur * gA.spb, barB: gB.stepDur * gB.spb, layers, samples, stems, roomA: song.room ?? 0.16, roomB: song.roomB ?? song.room ?? 0.16 };
}

const INST = {
  bass: (m) => bass(m), pluck: (m) => pluck(m), ping: (m) => ping(m), lead: (m) => lead(m), horn: (m) => horn(m),
  bowed: (m) => bowed(m, { len: m >= 55 ? 3.3 : 1.8 }), bell: (m) => bell(m), drip: (m) => drip(m),
  // slate quarry
  fiddle: (m) => bowed(m, { len: 3.4, bright: 1.6, noise: 0.09 }),
  low_horn: (m) => horn(m, { len: 2.6 }),
  // forest of glass
  glass: (m) => glass(m, { len: 3.6 }), glass_bow: (m) => glass(m, { bow: true, len: 4.2 }), tine: (m) => tine(m),
  cello: (m) => bowed(m, { len: 3.4 }),
  // neon freight yard
  synbass: (m) => synbass(m), synbass_hot: (m) => synbass(m, { grit: 1 }), hum: (m) => hum(m),
  filt_lead: (m) => lead(m, { len: 1.6, cutoff: 1300, square: 0.8 }), train_horn: (m) => trainHorn(m),
  // opera house
  soprano: (m) => soprano(m, { len: 2.0 }), soprano_top: (m) => soprano(m, { len: 2.8, fray: 0.8 }),
  cello_low: (m) => bowed(m, { len: 0.9, bright: 1.3, noise: 0.08 }),
  // glacier station
  musical_saw: (m) => musicalSaw(m, { len: 3.6 }), piano: (m) => piano(m, { len: 3.0 }),
};
const PADS = { pad: padChord, choir, glass: glassChord };

// Render every sample a compiled song needs. Returns an array of { sr, ch }.
export function renderSongSamples(compiled, from = 0, to = compiled.samples.length, out = []) {
  for (let i = from; i < to; i++) out[i] = compiled.samples[i].make();
  return out;
}

// Mix one stem into a seamless mono loop: notes that ring past the end wrap to the start.
// Held notes get a short release at their written length. Returns { sr, ch: [Float32Array] }.
export function renderStem(compiled, si, samples) {
  const st = compiled.stems[si];
  const sr = st.bright ? BRIGHT_SR : STEM_SR;
  const stepDur = st.stepDur || compiled.stepDur;
  const loopSec = st.steps * stepDur;
  const n = Math.round(loopSec * sr);
  const out = new Float32Array(n);
  for (const li of st.layers) {
    const L = compiled.layers[li];
    const p = L.pats[st.hot && L.hasHot ? 1 : 0];
    for (let e = 0; e < p.count; e++) {
      const step = p.flat[e * 4], smp = samples[p.flat[e * 4 + 1]], len = p.flat[e * 4 + 2], vel = p.flat[e * 4 + 3];
      if (step >= st.steps) continue;
      const t0 = step * stepDur, ratio = smp.sr / sr;
      const gain = (vel / 127) * L.gain;
      const nch = smp.ch.length, src0 = smp.ch[0], src1 = smp.ch[nch - 1];
      const srcLen = src0.length;
      const offStart = L.held ? len * stepDur * sr : Infinity;
      const relK = Math.exp(-1 / (0.07 * sr));
      const maxN = Math.min(Math.floor((srcLen - 2) / ratio), n); // never longer than one loop
      let o = Math.round(t0 * sr), env = 1;
      for (let i = 0; i < maxN; i++) {
        const x = i * ratio, xi = x | 0, fr = x - xi;
        let v = src0[xi] + (src0[xi + 1] - src0[xi]) * fr;
        if (nch > 1) v = 0.5 * (v + src1[xi] + (src1[xi + 1] - src1[xi]) * fr);
        if (i > offStart) { env *= relK; if (env < 0.0005) break; }
        out[o] += v * gain * env;
        o++; if (o >= n) o = 0;
      }
    }
  }
  return { sr, ch: [out], loopSec };
}

// ---- player (browser, or any object that quacks like an AudioContext) -------------------
// core: { ctx, bus (music input node), toBuffer({sr, ch}), setRoom(v) }
export function createMusic(core) {
  const { ctx } = core;
  const MAXS = 20;
  const sGain = new Array(MAXS), sPan = new Array(MAXS), sSrc = new Array(MAXS).fill(null);
  const sOn = new Uint8Array(MAXS);
  for (let i = 0; i < MAXS; i++) {
    sGain[i] = ctx.createGain(); sGain[i].gain.value = 0;
    sPan[i] = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    sGain[i].connect(sPan[i]); sPan[i].connect(core.bus);
  }
  const songs = {};      // id -> { c: compiled, bufs: [AudioBuffer per stem, or null until it is built] }
  let cur = null, playing = false, timer = 0, lastBar = -1, part = 0, koHold = 0, clock = 0;
  // Every changing number lives in this array (numbers kept in closures would be boxed on write).
  // 0 start time, 1 bar length (part a), 2 level, 3 target, 4 bump, 5 last tick time, 6 bar length (part b)
  const F = new Float64Array(8);
  const LQ = new Int32Array(1); // the level in thousandths

  function addSong(id, compiled, bufs) {
    for (const st of compiled.stems) st.onQ = Math.round((st.on || 0) * 1000);
    songs[id] = { c: compiled, bufs, hotQ: Math.round((compiled.hot ?? 2) * 1000) };
  }
  function has(id) { return !!(songs[id] && songs[id].bufs); }

  function play(id) {
    const s = songs[id];
    if (!s || !s.bufs) return false;
    if (cur === s && playing) return true;
    stopSources(0.5);
    cur = s; part = 0; koHold = 0; clock = 0; lastBar = -1;
    if (core.setRoom) core.setRoom(s.c.roomA);
    const t0 = ctx.currentTime + 0.1;
    F[0] = t0; F[1] = s.c.barA; F[6] = s.c.barB; F[5] = ctx.currentTime;
    const st = s.c.stems;
    for (let i = 0; i < st.length && i < MAXS; i++) {
      const g = sGain[i].gain; g.cancelScheduledValues(ctx.currentTime); g.setValueAtTime(0, ctx.currentTime);
      sOn[i] = 0;
      if (s.bufs[i] !== null) startStem(i, s.bufs[i], st[i], t0, 0);
    }
    playing = true;
    updateStems(t0);
    if (!timer && typeof setInterval === 'function') timer = setInterval(tick, 50);
    return true;
  }
  // One looping source for stem i, started at `when`, `off` seconds into its loop.
  function startStem(i, buf, st, when, off) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = 0; src.loopEnd = buf.duration;
    src.connect(sGain[i]);
    if (sPan[i].pan !== undefined) sPan[i].pan.value = st.pan;
    src.start(when, off);
    sSrc[i] = src;
  }
  // A stem built after its song started (the song starts on its first slice: the stems that
  // play from the first bar). It joins in time with the others, silent until a bar line wants it.
  function setStem(id, k, buf) {
    const s = songs[id];
    if (!s || !s.bufs || k < 0 || k >= s.bufs.length) return;
    s.bufs[k] = buf;
    if (cur !== s || !playing || k >= MAXS || sSrc[k] !== null) return;
    const len = buf.duration;
    let when = ctx.currentTime + 0.05, off = 0;
    if (when < F[0]) when = F[0];
    else { off = (when - F[0]) % len; if (!(off >= 0)) off = 0; }
    startStem(k, buf, s.c.stems[k], when, off);
  }
  function stopSources(fade) {
    const t = ctx.currentTime;
    for (let i = 0; i < MAXS; i++) {
      const g = sGain[i].gain; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, fade / 3);
      if (sSrc[i] !== null) { try { sSrc[i].stop(t + fade * 2); } catch (e) { /* not started */ } sSrc[i] = null; }
      sOn[i] = 0;
    }
  }
  function stop() { playing = false; stopSources(0.8); cur = null; }

  // Thresholds and the level in thousandths (integers): this runs once a bar, too seldom for V8
  // to optimize it, and unoptimized code boxes every double it touches.
  function wantStem(st, hot, lq) {
    if (st.when !== 0 && st.when !== part + 1) return 0;
    if (st.clock) return clock && !koHold ? 1 : 0;
    if (koHold) return st.onQ === 0 && st.hot === 0 ? 1 : 0;
    if (st.pair >= 0 && st.hot !== hot) return 0;
    return st.onQ === 0 || lq >= st.onQ ? 1 : 0;
  }
  function updateStems(time) {
    const st = cur.c.stems;
    LQ[0] = F[2] * 1000;
    const lq = LQ[0];
    const hot = (lq >= cur.hotQ || part === 1) ? 1 : 0;
    const bufs = cur.bufs;
    for (let i = 0; i < st.length && i < MAXS; i++) {
      // a stem not built yet stays off; a hot version not built yet leaves its plain twin playing
      let h = hot;
      if (h === 1 && st[i].pair >= 0 && bufs[st[i].hot ? i : st[i].pair] === null) h = 0;
      let want = bufs[i] === null ? 0 : wantStem(st[i], h, lq);
      // a little hysteresis so a layer does not flicker on the threshold
      if (!want && sOn[i] && st[i].onQ > 0 && st[i].pair < 0 && !koHold && lq >= st[i].onQ - 60 && (st[i].when === 0 || st[i].when === part + 1) && !st[i].clock) want = 1;
      if (want !== sOn[i]) {
        const g = sGain[i].gain;
        g.cancelScheduledValues(time);
        g.setTargetAtTime(want ? 1 : 0, time, want ? 0.06 : (koHold ? 0.25 : 0.5));
        sOn[i] = want;
      }
    }
  }
  function tick() {
    if (!playing || cur === null) return;
    const now = ctx.currentTime;
    let dt = now - F[5]; if (dt < 0) dt = 0; if (dt > 0.25) dt = 0.25;
    F[5] = now;
    // Intensity follows its target: quick to rise, slow to fall. Bumps decay.
    let goal = F[3] + F[4]; if (goal > 1) goal = 1;
    if (goal > F[2]) { F[2] += dt * 0.6; if (F[2] > goal) F[2] = goal; }
    else { F[2] -= dt * 0.07; if (F[2] < goal) F[2] = goal; }
    F[4] -= dt * 0.05; if (F[4] < 0) F[4] = 0;
    // On each bar line (scheduled a moment ahead) decide which stems play.
    const ahead = now + 0.12;
    if (ahead < F[0]) return;
    const barLen = part ? F[6] : F[1];
    const bar = Math.floor((ahead - F[0]) / barLen);
    if (bar !== lastBar) { lastBar = bar; updateStems(F[0] + bar * barLen); }
  }

  return {
    addSong, has, play, stop, tick, setStem,
    get playing() { return playing; },
    get current() { return cur ? cur.c.title : ''; },
    get level() { return F[2]; },
    get stemsOn() { let n = 0; if (cur) for (let i = 0; i < cur.c.stems.length && i < MAXS; i++) n += sOn[i]; return n; },
    get stemCount() { return cur ? cur.c.stems.length : 0; },
    get part() { return part; },
    setIntensity(v) { F[3] = v < 0 ? 0 : v > 1 ? 1 : v; },
    bump(v) { F[4] += v; if (F[4] > 0.4) F[4] = 0.4; },
    setPart(p) { const n = p ? 1 : 0; if (n !== part) { part = n; lastBar = -1; if (cur && core.setRoom) core.setRoom(part ? cur.c.roomB : cur.c.roomA); } },
    removeSong(id) { if (songs[id] && cur !== songs[id]) delete songs[id]; },
    songIds() { return Object.keys(songs); },
    setClock(on) { const n = on ? 1 : 0; if (n !== clock) { clock = n; if (cur) updateStems(ctx.currentTime + 0.02); } },
    ko() { koHold = 1; if (cur) updateStems(ctx.currentTime); },
    roundStart() { koHold = 0; if (cur) updateStems(ctx.currentTime + 0.05); },
    dispose() { if (timer) clearInterval(timer); timer = 0; stop(); },
  };
}
