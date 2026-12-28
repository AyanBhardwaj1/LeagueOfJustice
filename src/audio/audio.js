// League of Justice: sound and music. Owner: audio.
//
//   const audio = createAudio({ onSubtitle(text, speaker, ms, id) {} });
//   audio.resume()            on the first user gesture (nothing plays before it)
//   audio.events(m.events)    after every sim step: plays sounds for the sim's events (no allocation)
//   audio.update(view)        optional, once per rendered frame: footsteps, stereo pan, auto intensity
//   audio.music(stageId)      'training', 'tidal_lock', … ; null stops the music
//   audio.intensity(0..1)     how hot the match is (or use audio.intensityFromView(view))
//   audio.setVolume('master'|'music'|'sfx'|'voice', 0..1)
//   audio.say(lineId[, player]) announcer line (subtitle always, voice where the browser has one)
//   audio.setFighters([idA, idB], [nameA, nameB])  per-fighter effort voices (call outside a round)
//
// Every sound is synthesised by us at load time into buffers (src/audio/sfx.js, voice.js,
// instruments.js), in small slices so the page never stalls. Playing a sound takes a pre-made
// source node from a pool and a pooled voice chain (gain -> pan -> bus); the pool is refilled
// in a separate task, never inside events().

import * as EV from '../sim/events.js';
import { SR, impulseResponse, hashStr } from './dsp.js';
import { SFX_NAMES, VARIANTS, SURFACES, buildOne } from './sfx.js';
import { renderEffort, voiceParams, EFFORTS, EFFORT_INDEX, EFFORT_VARIANTS } from './voice.js';
import { compileSong, renderStem, createMusic } from './music.js';
import { SONGS, STAGE_SONG } from './songs.js';
import { ambienceBuilder, STAGE_AMBIENCE } from './ambience.js';
import { createAnnouncer, DEFAULT_LINES } from './announcer.js';
import { intensityFromView } from './intensity.js';

export { intensityFromView };

// ---- sound indexes (resolved once) -----------------------------------------------------
const IDX = {};
SFX_NAMES.forEach((n, i) => { IDX[n] = i; });
const NV_IMP = VARIANTS.impact, NV_BLK = VARIANTS.block, NV_STEP = VARIANTS.step, NV_WHF = VARIANTS.whiff;
const IMPACT = new Int16Array(5 * NV_IMP), BLOCK = new Int16Array(5 * NV_BLK), WHIFF = new Int16Array(5 * NV_WHF);
// Footsteps by surface family: 0 hard, 1 timber, 2 water, 3 metal, 4 soft.
const NFAM = 1 + SURFACES.length, STEP = new Int16Array(NFAM * NV_STEP);
for (let s = 0; s < 5; s++) {
  for (let v = 0; v < NV_IMP; v++) IMPACT[s * NV_IMP + v] = IDX[`impact_${s}_${v}`];
  for (let v = 0; v < NV_BLK; v++) BLOCK[s * NV_BLK + v] = IDX[`block_${s}_${v}`];
  for (let v = 0; v < NV_WHF; v++) WHIFF[s * NV_WHF + v] = IDX[`whiff_${s}_${v}`];
}
for (let v = 0; v < NV_STEP; v++) { STEP[v] = IDX[`step_${v}`]; for (let f = 0; f < SURFACES.length; f++) STEP[(f + 1) * NV_STEP + v] = IDX[`step_${SURFACES[f]}_${v}`]; }
const FAMILY = { stone: 0, slate: 0, marble: 0, glass: 0, ice: 0, concrete: 0, timber: 1, paper: 1, water_shallow: 2, slate_wet: 2, wet_concrete: 2, steel_grate: 3, steel: 3, bronze: 3, snow: 4, gravel: 4, carpet: 4, rubber_deck: 4, soil: 4, moss: 4 };
// Known stages before their file arrives through setStage(): surface per area, ambience bed.
const STAGE_INFO = {
  training: { surfaces: ['rubber_deck', 'stone'] }, tidal_lock: { surfaces: ['timber', 'water_shallow'] },
  slate_quarry: { surfaces: ['slate_wet', 'stone'] }, forest_of_glass: { surfaces: ['glass', 'soil'] },
  neon_freight_yard: { surfaces: ['wet_concrete', 'steel_grate'] },
};
const S = {};
for (const n of SFX_NAMES) S[n] = IDX[n];

// Build order: what a fight needs first.
const ORDER = (() => {
  const first = SFX_NAMES.filter(n => /^(impact_|block_|whiff_|step_)/.test(n));
  const next = ['counter_crack', 'perfect_guard', 'land', 'dash_f', 'dash_b', 'jump', 'knockdown', 'throw_grab', 'throw_escape', 'round_bell', 'fight_gong', 'ko_boom', 'super_flash'];
  const rest = SFX_NAMES.filter(n => !first.includes(n) && !next.includes(n));
  return [...first, ...next, ...rest];
})();

const E = {
  light: EFFORT_INDEX.light, medium: EFFORT_INDEX.medium, heavy: EFFORT_INDEX.heavy, special: EFFORT_INDEX.special,
  super: EFFORT_INDEX.super, hurtL: EFFORT_INDEX.hurt_light, hurtH: EFFORT_INDEX.hurt_heavy, ko: EFFORT_INDEX.ko,
  throw: EFFORT_INDEX.throw, jump: EFFORT_INDEX.jump, unbind: EFFORT_INDEX.unbind, guard: EFFORT_INDEX.guard,
};
const MOVE_EFFORT = [E.light, E.medium, E.heavy, E.special, E.super];
const MOVE_EFFORT_CHANCE = [0.3, 0.5, 0.8, 0.92, 1];

const BUS_SFX = 0, BUS_VOICE = 1, BUS_MUSIC = 2;
const VOL_KEYS = ['master', 'music', 'sfx', 'voice'];

export function createAudio(opts = {}) {
  const POOL = opts.poolSize || 96;
  const VOICES = opts.voices || 32;
  const slice = opts.sliceMs ?? 8;
  const hasTimers = typeof setTimeout === 'function';

  // ---- state -----------------------------------------------------------------------
  let ctx = null, graph = false;
  let master = null, limiter = null, musicBus = null, musicDuck = null, sfxBus = null, voiceBus = null, roomSend = null;
  const buses = [null, null, null];
  const raw = new Array(SFX_NAMES.length).fill(null);   // Float32Array per sound until it is an AudioBuffer
  const abuf = new Array(SFX_NAMES.length).fill(null);  // AudioBuffer per sound
  let built = 0, building = false;
  const vol = { master: 0.85, music: 0.7, sfx: 0.9, voice: 0.9 };
  if (opts.volumes) for (const k of VOL_KEYS) if (typeof opts.volumes[k] === 'number') vol[k] = opts.volumes[k];

  // voices
  const vGain = new Array(VOICES).fill(null), vPan = new Array(VOICES).fill(null), vSrc = new Array(VOICES).fill(null);
  const vEnd = new Float64Array(VOICES), vPri = new Int8Array(VOICES), vBus = new Int8Array(VOICES).fill(-1);
  // source pool
  const spool = new Array(POOL).fill(null);
  let spoolN = 0, refillPending = false;
  const stats = { played: 0, dropped: 0, emergency: 0, events: 0, refills: 0 };

  // per-fighter efforts
  const fighters = ['', ''];
  const effortBuf = [null, null];
  const effortUntil = new Float64Array(2), hurtUntil = new Float64Array(2);
  let voiceTable = null;

  // world / camera
  let havePx = false;
  // Changing numbers live in typed arrays: a number kept in a closure is boxed on every write.
  const F = new Float64Array(4); // 0 camera x (m), 1 last intensity sent, 2 scratch
  const U = new Uint32Array(2);  // 0 rng state, 1 update counter
  const px = new Float64Array(2), lastX = new Float64Array(2), stepAcc = new Float64Array(2);
  const stepVar = new Int8Array(2);
  let autoIntensity = true, lastPhase = '';
  U[0] = (opts.seed >>> 0) || 0x2545f491;

  // music
  let music = null, wantSong = '', pendingSong = '';
  const songData = {}; // id -> { compiled, smp, stems, next, done }
  // stage: surfaces per area, ambience bed
  const areaFam = new Int8Array(4); let curArea = 0, stageKey = '', stageFile = '';
  let ambId = '', ambWant = '', ambBuild = null, ambSrc = null, ambGain = null;
  const ambBufs = {};

  // announcer
  let subtitle = typeof opts.onSubtitle === 'function' ? opts.onSubtitle : null;
  const announcer = createAnnouncer({
    data: opts.announcer || DEFAULT_LINES,
    onSubtitle: (text, who, ms, id) => { if (subtitle !== null) subtitle(text, who, ms, id); },
    getVolume: () => vol.master * vol.voice,
    now: () => (ctx ? ctx.currentTime : nowSec()),
  });
  function nowSec() { return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000; }

  // ---- random (no allocation) ------------------------------------------------------
  function rnd() { let x = U[0]; x ^= x << 13; x ^= x >>> 17; x ^= x << 5; U[0] = x; return U[0] / 4294967296; }

  // ---- graph -----------------------------------------------------------------------
  function initGraph() {
    if (graph || !ctx) return;
    master = ctx.createGain();
    limiter = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
    if (limiter) {
      // Gentle: only the loudest moments (KO, wall break over music) touch it.
      limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12;
      limiter.attack.value = 0.002; limiter.release.value = 0.16;
      master.connect(limiter); limiter.connect(ctx.destination);
    } else master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicDuck = ctx.createGain();
    musicBus.connect(musicDuck); musicDuck.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    ambGain = ctx.createGain(); ambGain.gain.value = 0; ambGain.connect(sfxBus);
    voiceBus = ctx.createGain(); voiceBus.connect(master);
    buses[BUS_SFX] = sfxBus; buses[BUS_VOICE] = voiceBus; buses[BUS_MUSIC] = musicBus;
    // A shared hall on the music bus only (sound effects carry their own baked rooms).
    if (ctx.createConvolver) {
      try {
        const conv = ctx.createConvolver();
        const [L, R] = impulseResponse(1.6, 3.2, 9, SR);
        const ir = ctx.createBuffer(2, L.length, SR);
        ir.getChannelData(0).set(L); ir.getChannelData(1).set(R);
        conv.buffer = ir;
        roomSend = ctx.createGain(); roomSend.gain.value = 0.16;
        musicBus.connect(roomSend); roomSend.connect(conv); conv.connect(musicDuck);
      } catch (e) { roomSend = null; }
    }
    for (let i = 0; i < VOICES; i++) {
      vGain[i] = ctx.createGain();
      vPan[i] = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      vGain[i].connect(vPan[i]);
      vPan[i].connect(sfxBus); vBus[i] = BUS_SFX;
    }
    applyVolumes();
    refill();
    graph = true;
    for (let i = 0; i < raw.length; i++) if (raw[i] !== null && abuf[i] === null) { abuf[i] = toBuffer1(raw[i]); raw[i] = null; }
    assignVoices();
    music = createMusic({ ctx, bus: musicBus, toBuffer, setRoom });
    for (const id of Object.keys(songData)) if (songData[id].done) attachSong(id);
    if (pendingSong) startSong(pendingSong);
    if (ambWant) startAmbience();
  }
  function setRoom(v) { if (roomSend !== null) roomSend.gain.setTargetAtTime(v, ctx.currentTime, 0.8); }
  function toBuffer1(data, sr = SR) {
    const b = ctx.createBuffer(1, data.length, sr);
    b.getChannelData(0).set(data);
    return b;
  }
  function toBuffer(s) {
    const b = ctx.createBuffer(s.ch.length, s.ch[0].length, s.sr);
    for (let c = 0; c < s.ch.length; c++) b.getChannelData(c).set(s.ch[c]);
    return b;
  }
  function refill() {
    refillPending = false;
    if (!ctx) return;
    stats.refills++;
    while (spoolN < POOL) spool[spoolN++] = ctx.createBufferSource();
  }
  function takeSource() {
    if (spoolN > 0) {
      const s = spool[--spoolN];
      spool[spoolN] = null;
      if (spoolN < (POOL >> 1) && !refillPending && hasTimers) { refillPending = true; setTimeout(refill, 0); }
      return s;
    }
    stats.emergency++;
    return ctx.createBufferSource();
  }
  function applyVolumes() {
    if (!master) return;
    const t = ctx.currentTime;
    const c = (v) => v * v; // perceptual-ish curve
    master.gain.setTargetAtTime(c(vol.master), t, 0.02);
    musicBus.gain.setTargetAtTime(c(vol.music) * 0.55, t, 0.02); // music sits under the hits
    sfxBus.gain.setTargetAtTime(c(vol.sfx), t, 0.02);
    voiceBus.gain.setTargetAtTime(c(vol.voice), t, 0.02);
  }

  // ---- building (sliced) ----------------------------------------------------------
  function buildSlice() {
    const t0 = nowSec();
    while (built < ORDER.length) {
      const name = ORDER[built++];
      const i = IDX[name];
      const data = buildOne(name, 1);
      if (graph) abuf[i] = toBuffer1(data); else raw[i] = data;
      if ((nowSec() - t0) * 1000 > slice) break;
    }
    if (built < ORDER.length) { setTimeout(buildSlice, 0); return; }
    // Then the default song, then any song asked for.
    if (buildSongSlice('greybox', t0)) return;
    if (wantSong && buildSongSlice(wantSong, t0)) return;
    if (ambBuild !== null) {
      let bed = null;
      while (bed === null) { bed = ambBuild.step(); if ((nowSec() - t0) * 1000 > slice) break; }
      if (bed !== null) { ambBufs[ambWant] = bed; ambBuild = null; startAmbience(); }
      setTimeout(buildSlice, 0);
      return;
    }
    building = false;
  }
  // A song builds in units: each instrument sample, then each stem (a looped mix of layers).
  function songEntry(id) {
    let d = songData[id];
    if (!d) d = songData[id] = { compiled: compileSong(SONGS[id]), smp: [], stems: [], next: 0, done: false };
    return d;
  }
  function songUnit(d) {
    const c = d.compiled, ns = c.samples.length;
    if (d.next < ns) d.smp[d.next] = c.samples[d.next].make();
    else d.stems[d.next - ns] = renderStem(c, d.next - ns, d.smp);
    d.next++;
    if (d.next >= ns + c.stems.length) { d.done = true; d.smp = null; }
  }
  function buildSongSlice(id, t0) {
    const d = songEntry(id);
    if (d.done) return false;
    while (!d.done) { songUnit(d); if ((nowSec() - t0) * 1000 > slice) break; }
    if (d.done && graph) attachSong(id);
    if (hasTimers) setTimeout(buildSlice, 0); else buildSlice();
    return true;
  }
  function buildSongNow(id) {
    const d = songEntry(id);
    while (!d.done) songUnit(d);
    if (graph) attachSong(id);
  }
  function attachSong(id) {
    const d = songData[id];
    if (!music || music.has(id) || !d || !d.done) return;
    music.addSong(id, d.compiled, d.stems.map(toBuffer));
    d.stems = null;
    if (pendingSong === id) startSong(id);
  }
  function wantAmbience(id) {
    ambWant = id || '';
    if (!ambWant) { stopAmbience(); return; }
    if (ambBufs[ambWant] || ambBufs[ambWant] === null) { startAmbience(); return; }
    ambBuild = ambienceBuilder(ambWant);
    if (ambBuild === null) { ambBufs[ambWant] = null; return; }
    if (opts.sync || !hasTimers) { let bed = null; while (bed === null) bed = ambBuild.step(); ambBufs[ambWant] = bed; ambBuild = null; startAmbience(); return; }
    if (!building) { building = true; setTimeout(buildSlice, 0); }
  }
  function startAmbience() {
    if (!graph || ambId === ambWant) return;
    stopAmbience();
    const bed = ambBufs[ambWant];
    if (!bed) return;
    if (!bed.buffer) bed.buffer = toBuffer(bed);
    const src = ctx.createBufferSource();
    src.buffer = bed.buffer; src.loop = true;
    src.connect(ambGain);
    const t = ctx.currentTime;
    ambGain.gain.cancelScheduledValues(t); ambGain.gain.setValueAtTime(0, t); ambGain.gain.setTargetAtTime(0.55, t, 0.8);
    src.start(t);
    ambSrc = src; ambId = ambWant;
  }
  function stopAmbience() {
    if (ambSrc !== null) {
      const t = ctx.currentTime;
      ambGain.gain.cancelScheduledValues(t); ambGain.gain.setTargetAtTime(0, t, 0.3);
      try { ambSrc.stop(t + 1.5); } catch (e) { /* ignore */ }
      ambSrc = null;
    }
    ambId = '';
  }
  function setStage(stage) {
    stageFile = '';
    if (!stage) { stageKey = ''; return; }
    stageKey = String(stage.music || stage.id || '');
    stageFile = String(stage.id || '');
    const areas = stage.areas || [];
    for (let i = 0; i < areaFam.length; i++) { const sf = areas[i] && areas[i].surface; areaFam[i] = sf && FAMILY[sf] !== undefined ? FAMILY[sf] : 0; }
    if (stage.ambience) wantAmbience(stage.ambience);
  }
  function stageFromTrack(id) {
    stageKey = id;
    const info = STAGE_INFO[id];
    for (let i = 0; i < areaFam.length; i++) areaFam[i] = info && info.surfaces[i] ? FAMILY[info.surfaces[i]] : 0;
  }
  function startSong(id) {
    if (music && music.has(id)) { music.play(id); pendingSong = ''; evictSongs(id); }
    else pendingSong = id;
  }
  // Keep at most the playing song and the grey-box theme (menus, training) in memory.
  function evictSongs(keep) {
    for (const k of music.songIds()) if (k !== keep && k !== 'greybox') { music.removeSong(k); delete songData[k]; }
    for (const k of Object.keys(songData)) if (k !== keep && k !== 'greybox' && songData[k].done) delete songData[k];
  }
  function startBuilding() {
    if (building) return;
    building = true;
    if (opts.sync || !hasTimers) {
      // Tests and tools: build everything now.
      while (built < ORDER.length) { const name = ORDER[built++]; const data = buildOne(name, 1); if (graph) abuf[IDX[name]] = toBuffer1(data); else raw[IDX[name]] = data; }
      if (opts.songs !== false) for (const id of (opts.songs || ['greybox'])) buildSongNow(id);
      building = false;
      return;
    }
    setTimeout(buildSlice, 0);
  }

  // ---- play ------------------------------------------------------------------------
  function pickVoice(pri, now) {
    let best = -1, bestEnd = Infinity, bestPri = 127;
    for (let i = 0; i < VOICES; i++) {
      if (vEnd[i] <= now) return i;
      // steal the lowest priority, then the one that ends soonest
      if (vPri[i] < bestPri || (vPri[i] === bestPri && vEnd[i] < bestEnd)) { best = i; bestPri = vPri[i]; bestEnd = vEnd[i]; }
    }
    return bestPri <= pri ? best : -1;
  }
  function playBuf(b, gain, pan, rate, pri, bus, delay) {
    if (b === null || !graph) return -1;
    const now = ctx.currentTime;
    const v = pickVoice(pri, now);
    if (v < 0) { stats.dropped++; return -1; }
    const src = takeSource();
    const old = vSrc[v];
    if (old !== null && vEnd[v] > now) { try { old.stop(); } catch (e) { /* ended */ } }
    const pn = vPan[v];
    if (vBus[v] !== bus) { pn.disconnect(); pn.connect(buses[bus]); vBus[v] = bus; }
    src.buffer = b;
    src.playbackRate.value = rate;
    src.connect(vGain[v]);
    vGain[v].gain.value = gain;
    if (pn.pan !== undefined) pn.pan.value = pan < -1 ? -1 : pan > 1 ? 1 : pan;
    const when = delay > 0 ? now + delay : now;
    src.start(when);
    vSrc[v] = src; vEnd[v] = when + b.duration / rate; vPri[v] = pri;
    stats.played++;
    return v;
  }
  function sfx(i, gain, pan, pri, delay = 0, rateJitter = 0.03) {
    return playBuf(abuf[i], gain, pan, 1 + (rnd() - 0.5) * 2 * rateJitter, pri, BUS_SFX, delay);
  }
  function effort(p, kind, gain = 1, delay = 0) {
    if (p < 0 || p > 1) return;
    const set = effortBuf[p];
    if (set === null || !graph) return;
    const now = ctx.currentTime;
    if (now < effortUntil[p] && kind !== E.ko && kind !== E.super) return;
    const b = set[kind * EFFORT_VARIANTS + ((rnd() * EFFORT_VARIANTS) | 0)];
    effortUntil[p] = now + delay + b.duration * 0.8;
    playBuf(b, gain, panP(p), 1 + (rnd() - 0.5) * 0.04, 3, BUS_VOICE, delay);
  }
  function panX(xcm) { const v = (xcm / 100 - F[0]) / 3.4; return v < -0.75 ? -0.75 : v > 0.75 ? 0.75 : v; }
  function panP(p) { return havePx ? panX(px[p] * 100) : (p === 0 ? -0.25 : 0.25); }
  function duck(depth, hold) {
    if (!graph) return;
    const g = musicDuck.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.015);
    g.setTargetAtTime(1, t + hold, 0.35);
  }

  // ---- events ---------------------------------------------------------------------
  function handle(type, p, a, b, c, d, e) {
    switch (type) {
      case EV.HIT: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        const pan = panX(d);
        const ko = (c & EV.FLAG_KO) !== 0;
        if ((c & EV.FLAG_PROJECTILE) !== 0) sfx(S.proj_hit, 0.8, pan, 4);
        sfx(IMPACT[s * NV_IMP + ((rnd() * NV_IMP) | 0)], (c & EV.FLAG_ARMOR) !== 0 ? 0.7 : 1, pan, 4 + (s > 2 ? 1 : 0));
        if ((c & EV.FLAG_COUNTER) !== 0) sfx(S.counter_crack, 0.85, pan, 4);
        const def = 1 - p;
        if ((c & EV.FLAG_ARMOR) === 0 && !ko) {
          const now = graph ? ctx.currentTime : 0;
          if (s >= 2 || now >= hurtUntil[def]) {
            if (rnd() < (s >= 2 ? 0.85 : 0.45)) { effort(def, s >= 2 ? E.hurtH : E.hurtL, 0.9, 0.03); hurtUntil[def] = now + 0.45; }
          }
        }
        if (s >= 3) duck(0.3, 0.25);
        if (s >= 2 && music) music.bump(0.02 * s);
        return;
      }
      case EV.BLOCK: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        const pan = panX(d);
        sfx(BLOCK[s * NV_BLK + ((rnd() * NV_BLK) | 0)], 0.95, pan, 3);
        if (a > 0 && s >= 3) sfx(S.chip, 0.6, pan, 2);
        return;
      }
      case EV.PERFECT_GUARD:
        sfx(S.perfect_guard, 1, panX(d), 5, 0, 0.01);
        effort(p, E.guard, 0.8, 0.06);
        announcer.say('perfect_guard');
        return;
      case EV.WHIFF: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        sfx(WHIFF[s * NV_WHF + ((rnd() * NV_WHF) | 0)], 0.8, panP(p), 2, 0, 0.06);
        return;
      }
      case EV.MOVE_START: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        if (c === EV.KIND_THROW) return; // THROW plays its own
        let k = MOVE_EFFORT[s];
        if (c === EV.KIND_SUPER) k = E.super;
        else if (c === EV.KIND_SPECIAL || c === EV.KIND_OATH) k = s >= 2 ? E.special : E.medium;
        const chance = c === EV.KIND_SUPER ? 1 : MOVE_EFFORT_CHANCE[s];
        if (rnd() < chance) effort(p, k, 0.9, 0.02);
        return;
      }
      case EV.THROW:
        sfx(S.throw_grab, 1, panP(p), 4);
        effort(p, E.throw, 1, 0.05);
        return;
      case EV.THROW_ESCAPE:
        sfx(S.throw_escape, 1, panP(p), 4);
        return;
      case EV.BREAKAWAY:
        sfx(S.unbind, 1, panP(p), 6, 0, 0.01);
        effort(p, E.unbind, 1, 0.03);
        duck(0.45, 0.5);
        announcer.say('unbind');
        if (music) music.bump(0.15);
        return;
      case EV.KO:
        sfx(S.ko_boom, 1, panP(p), 7, 0, 0);
        effort(p, E.ko, 1, 0.08);
        duck(0.7, 1.6);
        if (music) music.ko();
        return;
      case EV.ROUND_START:
        sfx(S.round_bell, 0.9, 0, 6, 0, 0);
        if (music) music.roundStart();
        return;
      case EV.ROUND_END:
      case EV.MATCH_END:
        return; // the announcer lines arrive as ANNOUNCE events
      case EV.TIMEOUT:
        sfx(S.timeout, 1, 0, 6, 0, 0);
        if (music) music.ko();
        return;
      case EV.WALL_SPLAT:
        sfx(S.wall_splat, 1, a < 0 ? -0.7 : 0.7, 5);
        duck(0.3, 0.3);
        return;
      case EV.WALL_BREAK:
        sfx(S.wall_break, 1, c < 0 ? -0.6 : c > 0 ? 0.6 : panX(d), 7, 0, 0.01);
        duck(0.6, 0.9);
        if (music) music.bump(0.2);
        return;
      case EV.FLOOR_BREAK:
        // Tidal Lock has its own cue timed to its 168-frame break cinematic.
        sfx(stageKey === 'tidal_lock' ? S.tidal_lock_break : S.floor_break, 1, panX(d), 7, 0, 0.01);
        duck(0.6, 1.0);
        if (music) music.bump(0.2);
        return;
      case EV.GROUND_BOUNCE:
        sfx(S.ground_bounce, a > 25 ? 1 : 0.85, panP(p), 4);
        return;
      case EV.KNOCKDOWN:
        sfx(S.knockdown, a === 1 ? 1 : 0.8, panP(p), 4);
        if (areaFam[curArea] === 2) sfx(S.splash, 0.8, panP(p), 3, 0.03, 0.05);
        return;
      case EV.WAKEUP:
        sfx(S.wakeup, 0.7, panP(p), 1);
        return;
      case EV.SUPER_FLASH:
        sfx(S.super_flash, 1, panP(p), 7, 0, 0);
        effort(p, E.super, 1, 0.12);
        duck(0.55, 1.2);
        announcer.say('super');
        if (music) music.bump(0.3);
        return;
      case EV.SUPER_END:
        return;
      case EV.VOW_START:
        sfx(S.vow_start, 1, 0, 7, 0, 0);
        duck(0.5, 2.5);
        announcer.say('vow');
        if (music) music.bump(0.25);
        return;
      case EV.VOW_RESULT:
        sfx(S.vow_result, 1, 0, 7, 0, 0);
        if (a === 0 || a === 1) announcer.say('vow_won', a); else announcer.say('vow_none');
        return;
      case EV.JUMP:
        sfx(S.jump, 0.7, panP(p), 1, 0, 0.06);
        if (rnd() < 0.3) effort(p, E.jump, 0.7);
        return;
      case EV.LAND:
        sfx(S.land, a > 12 ? 0.9 : 0.6, panP(p), 1, 0, 0.06);
        if (areaFam[curArea] === 2) sfx(S.splash, a > 12 ? 0.55 : 0.35, panP(p), 1, 0, 0.08);
        else sfx(STEP[areaFam[curArea] * NV_STEP + ((rnd() * NV_STEP) | 0)], 0.6, panP(p), 1, 0, 0.05);
        return;
      case EV.DASH:
        sfx(a < 0 ? S.dash_b : S.dash_f, 0.8, panP(p), 2, 0, 0.05);
        return;
      case EV.TRAIT:
        sfx(S.trait, 0.75, panP(p), 3, 0, 0.02);
        return;
      case EV.INTERACT:
        sfx(S.interact, 0.9, panP(p), 3);
        return;
      case EV.PROJECTILE_SPAWN:
        sfx(S.proj_spawn, 0.85, panX(d), 3, 0, 0.04);
        return;
      case EV.PROJECTILE_HIT:
        if (b === 1) return; // a HIT event with the projectile flag plays the impact
        if (b === 2) sfx(BLOCK[2 * NV_BLK], 0.8, panX(d), 3);
        else sfx(S.proj_hit, b === 5 ? 0.6 : 0.8, panX(d), 3);
        return;
      case EV.STAGE_TRANSITION:
        curArea = a >= 0 && a < 4 ? a : 0;
        if (stageKey !== 'tidal_lock') { // Tidal Lock's landing splashes are in its break cue
          sfx(S.ground_bounce, 1, 0, 6, 0, 0);
          sfx(IMPACT[4 * NV_IMP], 0.8, 0, 6, 0, 0);
        }
        if (music) { music.setPart(1); music.bump(0.2); }
        return;
      case EV.ANNOUNCE:
        announce(p, a, b);
        return;
      default:
    }
  }
  function announce(p, code, val) {
    switch (code) {
      case EV.ANN_ROUND: announcer.sayRound(val); sfx(S.announce_riser, 0.7, 0, 5, 0, 0); return;
      case EV.ANN_FINAL_ROUND: announcer.say('final_round'); sfx(S.announce_riser, 0.8, 0, 5, 0, 0); return;
      case EV.ANN_FIGHT: announcer.say('fight'); sfx(S.fight_gong, 1, 0, 6, 0, 0); return;
      case EV.ANN_KO: announcer.say('ko'); return;
      case EV.ANN_DOUBLE_KO: announcer.say('double_ko'); return;
      case EV.ANN_TIME: announcer.say('time'); return;
      case EV.ANN_PERFECT: announcer.say('perfect_round'); return;
      case EV.ANN_DRAW: announcer.say('draw'); return;
      case EV.ANN_WINS: announcer.say('win', val); return;
      case EV.ANN_COUNTER: announcer.say('counter'); return;
      case EV.ANN_PUNISH: announcer.say('punish'); return;
      case EV.ANN_FIRST_ATTACK: announcer.say('first_attack'); return;
      case EV.ANN_REVERSAL: announcer.say('reversal'); return;
      case EV.ANN_BREAK: announcer.say('break'); return;
      case EV.ANN_VOW: announcer.say('vow'); return;
      default:
    }
  }

  function events(ring) {
    if (!graph || ring === null || ring === undefined) return;
    const n = ring.count | 0, d = ring.data;
    for (let i = 0; i < n; i++) {
      const o = i * 8;
      handle(d[o], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7]);
    }
    stats.events += n;
  }

  // ---- per-frame view (optional) ---------------------------------------------------
  function update(view) {
    if (view === null || view === undefined || view.p === undefined) return;
    const a = view.p[0], b = view.p[1];
    px[0] = a.x; px[1] = b.x; F[0] = (a.x + b.x) * 0.5;
    if (!havePx) { lastX[0] = a.x; lastX[1] = b.x; havePx = true; }
    U[1]++;
    if (music !== null && (U[1] & 7) === 0) {
      if (autoIntensity) {
        F[2] = intensityFromView(view);
        if (Math.abs(F[2] - F[1]) > 0.004) { F[1] = F[2]; music.setIntensity(F[1]); }
      }
      // the stage's second area plays part b; the last ten seconds bring in the clock
      if (view.stage !== undefined && view.stage !== null) { curArea = view.stage.area > 0 && view.stage.area < 4 ? view.stage.area : 0; music.setPart(curArea > 0 ? 1 : 0); }
      music.setClock(view.phase === 'fight' && view.timer > 0 && view.timer <= 10);
    }
    lastPhase = view.phase;
    if (!graph) return;
    for (let i = 0; i < 2; i++) {
      const q = view.p[i];
      const dx = Math.abs(q.x - lastX[i]);
      lastX[i] = q.x;
      const walking = !q.airborne && q.hitstun === 0 && q.blockstun === 0 && q.knockdown === 0 && q.move === '' && dx > 0.004 && dx < 0.2;
      if (walking) {
        stepAcc[i] += dx;
        if (stepAcc[i] >= 0.58) {
          stepAcc[i] = 0;
          stepVar[i] = (stepVar[i] + 1 + ((rnd() * 2) | 0)) % NV_STEP;
          sfx(STEP[areaFam[curArea] * NV_STEP + stepVar[i]], 0.55, panX(q.x * 100), 0, 0, 0.05);
        }
      } else stepAcc[i] = 0.3; // first step comes quickly after starting to walk
    }
  }

  // ---- fighters -----------------------------------------------------------------------
  // Effort voices are rendered in small slices (a fighter's efforts may arrive a moment after
  // the call) and cached per fighter, so a rematch costs nothing.
  const voiceCache = new Map(); // key -> { id, seed, raw: [], next, done, bufs }
  const voiceJobs = [];
  let voiceBusy = false, tableReady = !!opts.voicesTable || !!opts.noFetch || typeof fetch !== 'function';
  let names = null;
  const seeds = [1, 1];
  function voiceKey(id, seed) { return id + '#' + seed; }
  function assignVoices() {
    for (let p = 0; p < 2; p++) {
      const ent = fighters[p] ? voiceCache.get(voiceKey(fighters[p], seeds[p])) : null;
      if (ent && ent.done) {
        if (graph && ent.bufs === null) { ent.bufs = ent.raw.map(d => toBuffer1(d)); ent.raw = null; }
        effortBuf[p] = graph ? ent.bufs : null;
      } else effortBuf[p] = null;
    }
  }
  function voiceSlice() {
    voiceBusy = false;
    if (!tableReady) { voiceBusy = true; setTimeout(voiceSlice, 50); return; }
    const t0 = nowSec();
    while (voiceJobs.length) {
      const ent = voiceJobs[0];
      if (!ent.started) { ent.started = true; ent.params = voiceParams(ent.id, voiceTable); ent.hseed = (hashStr(ent.id) ^ ent.seed) >>> 0; }
      while (ent.next < ent.total) {
        const k = Math.floor(ent.next / EFFORT_VARIANTS), v = ent.next % EFFORT_VARIANTS;
        ent.raw[ent.next] = renderEffort(EFFORTS[k], ent.params, v, ent.hseed);
        ent.next++;
        if (!opts.sync && (nowSec() - t0) * 1000 > slice) break;
      }
      if (ent.next >= ent.total) { ent.done = true; voiceJobs.shift(); assignVoices(); }
      if (!opts.sync && (nowSec() - t0) * 1000 > slice) break;
    }
    if (voiceJobs.length) { voiceBusy = true; setTimeout(voiceSlice, 0); }
  }
  function setFighters(ids, nm) {
    for (let p = 0; p < 2; p++) {
      const id = ids && ids[p] ? String(ids[p]) : '';
      fighters[p] = id;
      // Same fighter on both sides: the mirror gets a slightly different voice.
      seeds[p] = p === 1 && ids && ids[0] === ids[1] ? 7 : 1;
      if (!id) continue;
      const key = voiceKey(id, seeds[p]);
      if (!voiceCache.has(key)) {
        const ent = { id, seed: seeds[p], raw: [], next: 0, total: EFFORTS.length * EFFORT_VARIANTS, done: false, bufs: null, started: false, params: null, hseed: 0 };
        voiceCache.set(key, ent);
        voiceJobs.push(ent);
      }
    }
    // Keep the cache small: forget finished fighters not in this match beyond six.
    if (voiceCache.size > 6) for (const [k, ent] of voiceCache) { if (voiceCache.size <= 6) break; if (ent.done && ent.id !== fighters[0] && ent.id !== fighters[1]) voiceCache.delete(k); }
    assignVoices();
    if (voiceJobs.length) {
      if (opts.sync || !hasTimers) { const ts = tableReady; tableReady = true; voiceSlice(); tableReady = ts; }
      else if (!voiceBusy) { voiceBusy = true; setTimeout(voiceSlice, 0); }
    }
    names = nm || [prettyName(ids && ids[0]), prettyName(ids && ids[1])];
    announcer.setNames(names);
  }
  function prettyName(id) {
    if (!id) return '';
    return String(id).split('_').map(w => w === 'and' ? '&' : w ? w[0].toUpperCase() + w.slice(1) : w).join(' ');
  }

  // ---- data loading (announcer words, voice table) ----------------------------------
  function loadData() {
    if (typeof fetch !== 'function' || opts.noFetch) return;
    const base = opts.dataBase || new URL('../../data/audio/', import.meta.url).href;
    fetch(base + 'announcer.json').then(r => r.ok ? r.json() : null).then(d => { if (d && d.lines) { announcer.setData(d); if (names) announcer.setNames(names); } }).catch(() => {});
    fetch(base + 'voices.json').then(r => r.ok ? r.json() : null).then(d => {
      if (d && d.voices && !voiceTable) voiceTable = d.voices;
    }).catch(() => {}).then(() => { tableReady = true; });
  }
  if (opts.voicesTable) voiceTable = opts.voicesTable;

  // ---- start ----------------------------------------------------------------------
  if (opts.context) { ctx = opts.context; initGraph(); }
  startBuilding();
  loadData();

  const api = {
    resume() {
      if (!ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return Promise.resolve(false);
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
        initGraph();
        // Safari unlock: play one silent sample inside the gesture.
        try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* ignore */ }
      }
      if (ctx.state === 'suspended' && ctx.resume) return ctx.resume().then(() => true, () => false);
      return Promise.resolve(true);
    },
    events,
    update,
    music(stageId) {
      if (stageId === null || stageId === undefined || stageId === '') {
        wantSong = ''; pendingSong = '';
        if (music) music.stop();
        if (graph) stopAmbience(); ambWant = '';
        return;
      }
      if (stageKey !== stageId && stageFile !== stageId) stageFromTrack(String(stageId)); // else setStage() already set the surfaces
      curArea = 0;
      if (!ambWant || ambWant !== (STAGE_AMBIENCE[stageId] || ambWant)) wantAmbience(STAGE_AMBIENCE[stageId] || '');
      const id = STAGE_SONG[stageId] || (SONGS[stageId] ? stageId : 'greybox');
      wantSong = id;
      const d = songData[id];
      if (!d || !d.done) {
        pendingSong = id;
        if (opts.sync || !hasTimers) { buildSongNow(id); if (graph) startSong(id); return; }
        if (!building) { building = true; setTimeout(buildSlice, 0); }
        return;
      }
      if (graph) { attachSong(id); startSong(id); } else pendingSong = id;
    },
    intensity(v) { autoIntensity = false; if (music) music.setIntensity(v); },
    intensityFromView,
    setVolume(bus, v) {
      if (!(bus in vol)) return;
      vol[bus] = v < 0 ? 0 : v > 1 ? 1 : +v || 0;
      if (graph) applyVolumes();
    },
    getVolume(bus) { return vol[bus]; },
    say(lineId, player = -1) { return announcer.say(lineId, player); },
    setFighters,
    setStage, // optional: the stage file (data/stages/<id>.json) for surfaces per area and its ambience bed
    ambience(id) { wantAmbience(id); },
    onSubtitle(fn) { subtitle = typeof fn === 'function' ? fn : null; },
    play(name, gain = 1) { const i = IDX[name]; if (i !== undefined) sfx(i, gain, 0, 3, 0, 0); }, // UI sounds: ui_move, ui_ok, ui_back, ui_start
    get ready() { return graph && built >= ORDER.length; },
    get context() { return ctx; },
    get stats() { return stats; },
    get announcer() { return announcer; },
    get musicState() { return music ? { playing: music.playing, title: music.current, level: music.level, stemsOn: music.stemsOn, stems: music.stemCount, part: music.part } : { playing: false, title: '', level: 0, stemsOn: 0, stems: 0, part: 0 }; },
    // test hooks
    _sfxIndex: IDX,
    _playIndex(i, gain = 1, pan = 0, delay = 0) { return playBuf(abuf[i], gain, pan, 1, 7, BUS_SFX, delay); },
    _playEffort(p, kind, delay = 0) { const set = effortBuf[p]; if (set) playBuf(set[EFFORT_INDEX[kind] * EFFORT_VARIANTS], 1, 0, 1, 7, BUS_VOICE, delay); },
    _buffers: abuf,
    _refill: refill,
    _musicTick() { if (music) music.tick(); },
    dispose() { if (music) music.dispose(); if (ctx && ctx.close && !opts.context) ctx.close(); },
  };
  return api;
}

export { EFFORTS, SFX_NAMES };
