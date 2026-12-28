// Audio desk browser check (Chromium via Playwright): renders every sound, the effort voices
// and both songs through the real mixer (gain -> pan -> bus -> master -> limiter) into an
// OfflineAudioContext and prints peak / RMS, so nothing is silent and nothing clips.
// Also boots a real AudioContext path once and checks for page errors.
// Runs when QA_BROWSER=1 (node tests/run.mjs --browser) or with --browser; skips otherwise.
'use strict';
const path = require('node:path');
const { loadPlaywright, serve, launch, ENV_NOISE } = require('../smoke/lib.cjs');

let passed = 0, failed = 0;
const ok = (n) => { console.log(`ok ${n}`); passed++; };
const fail = (n, why) => { console.log(`FAIL ${n}: ${why}`); failed++; };
const db = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) : '-inf');

(async () => {
  if (process.env.QA_BROWSER !== '1' && !process.argv.includes('--browser')) {
    console.log('skip audio browser check (set QA_BROWSER=1 or pass --browser)');
    console.log(`${passed} passed, ${failed} failed`);
    return;
  }
  const pw = loadPlaywright();
  if (!pw) { console.log('skip audio browser check: playwright not installed'); console.log('0 passed, 0 failed'); return; }
  const root = path.join(__dirname, '..', '..');
  const server = await serve(root);
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await launch(pw);
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error' && !ENV_NOISE.some(r => r.test(m.text()))) errors.push(m.text()); });
    await page.goto(base + '/tests/audio/page.html');

    // 1. Every sound effect through the mixer.
    const sfx = await page.evaluate(async () => {
      const { createAudio, SFX_NAMES } = await import('/src/audio/audio.js');
      const SR = 48000, GAP = 0.25;
      // Lengths first (a throwaway build in a tiny context), then one long timeline.
      const probe = createAudio({ context: new OfflineAudioContext(2, 128, SR), sync: true, songs: false, noFetch: true });
      const lens = probe._buffers.map(b => b.duration);
      let total = 0; const at = lens.map(l => { const t = total; total += l + GAP; return t; });
      const oac = new OfflineAudioContext(2, Math.ceil((total + 0.5) * SR), SR);
      const t0 = performance.now();
      const audio = createAudio({ context: oac, sync: true, songs: false, noFetch: true, voices: SFX_NAMES.length + 4 });
      const buildMs = performance.now() - t0;
      audio._buffers.forEach((b, i) => audio._playIndex(i, 1, 0, at[i]));
      const r0 = performance.now();
      const out = await oac.startRendering();
      const renderMs = performance.now() - r0;
      const L = out.getChannelData(0), R = out.getChannelData(1);
      const rows = SFX_NAMES.map((n, i) => {
        const s0 = Math.floor(at[i] * SR), s1 = Math.min(L.length, Math.floor((at[i] + lens[i]) * SR));
        let pk = 0, sum = 0;
        for (let k = s0; k < s1; k++) { const a = Math.max(Math.abs(L[k]), Math.abs(R[k])); if (a > pk) pk = a; sum += L[k] * L[k] + R[k] * R[k]; }
        return [n, lens[i], pk, Math.sqrt(sum / Math.max(1, 2 * (s1 - s0)))];
      });
      return { rows, buildMs, renderMs, seconds: total };
    });
    console.log(`  info built ${sfx.rows.length} sounds in ${sfx.buildMs.toFixed(0)} ms, rendered ${sfx.seconds.toFixed(1)} s of audio in ${sfx.renderMs.toFixed(0)} ms`);
    console.log('  sound              len s   peak dBFS   rms dBFS');
    let silent = [], clipped = [];
    for (const [n, len, pk, r] of sfx.rows) {
      console.log(`  ${n.padEnd(18)} ${len.toFixed(2).padStart(5)}   ${db(pk).padStart(8)}   ${db(r).padStart(8)}`);
      if (r < 0.003) silent.push(n);
      if (pk >= 0.999) clipped.push(n);
    }
    silent.length ? fail('every sound is audible through the mixer', silent.join(', ')) : ok('every sound is audible through the mixer');
    clipped.length ? fail('no sound clips through the mixer and limiter', clipped.join(', ')) : ok('no sound clips through the mixer and limiter');
    const pkOf = (n) => sfx.rows.find(r => r[0] === n)[3];
    (pkOf('impact_4_0') > pkOf('impact_0_0') * 1.8) ? ok('a super hit is much louder than a jab after the limiter') : fail('a super hit is much louder than a jab after the limiter', `${db(pkOf('impact_0_0'))} vs ${db(pkOf('impact_4_0'))}`);

    // 2. Effort voices.
    const voices = await page.evaluate(async () => {
      const { createAudio, EFFORTS } = await import('/src/audio/audio.js');
      const vt = await (await fetch('/data/audio/voices.json')).json();
      const SR = 48000, step = 1.3;
      const oac = new OfflineAudioContext(2, Math.ceil(EFFORTS.length * 2 * step * SR + SR), SR);
      const audio = createAudio({ context: oac, sync: true, songs: false, noFetch: true, voicesTable: vt.voices, voices: 64 });
      audio.setFighters(['meridian', 'gravel_saint'], ['Meridian', 'Gravel Saint']);
      EFFORTS.forEach((e, k) => { audio._playEffort(0, e.id, (2 * k) * step); audio._playEffort(1, e.id, (2 * k + 1) * step); });
      const out = await oac.startRendering();
      const L = out.getChannelData(0);
      const rows = [];
      for (let j = 0; j < EFFORTS.length * 2; j++) {
        const s0 = Math.floor(j * step * SR), s1 = Math.floor((j + 1) * step * SR);
        let pk = 0, sum = 0, n = 0; for (let k = s0; k < s1 && k < L.length; k++) { const a = Math.abs(L[k]); if (a > pk) pk = a; if (a > 1e-4) { sum += L[k] * L[k]; n++; } }
        rows.push([(j & 1 ? 'gravel_saint ' : 'meridian ') + EFFORTS[j >> 1].id, pk, Math.sqrt(sum / Math.max(1, n))]);
      }
      return rows;
    });
    const quietV = voices.filter(r => r[2] < 0.003).map(r => r[0]);
    const loudV = voices.filter(r => r[1] >= 0.999).map(r => r[0]);
    console.log('  effort voices (peak / rms while sounding, dBFS): ' + voices.map(r => `${r[0]} ${db(r[1])}/${db(r[2])}`).join('; '));
    quietV.length ? fail('effort voices are audible', quietV.join(', ')) : ok('effort voices are audible');
    loudV.length ? fail('effort voices do not clip', loudV.join(', ')) : ok('effort voices do not clip');

    // 3. Music: each song at low and at full intensity, sequenced with suspend/resume.
    const music = await page.evaluate(async () => {
      const { createAudio } = await import('/src/audio/audio.js');
      const SR = 48000, SEC = 12;
      const res = {};
      const pv = (area) => ({ phase: 'fight', round: 1, timer: 60, wins: [0, 0], stage: { area },
        p: [0, 1].map(i => ({ x: i ? 1 : -1, health: 9000, healthMax: 10000, combo: 0, meter: 0, airborne: false, hitstun: 0, blockstun: 0, knockdown: 0, move: '' })) });
      for (const stage of ['training', 'tidal_lock', 'slate_quarry', 'forest_of_glass', 'neon_freight_yard', 'opera_house', 'glacier_station']) {
        for (const lvl of [0.1, 1, 'b', 'amb']) {
          if (lvl === 'b' && stage === 'training') continue;
          const oac = new OfflineAudioContext(2, SEC * SR, SR);
          const audio = createAudio({ context: oac, sync: true, songs: [], noFetch: true });
          // music alone (the stage's ambience bed is on the effects bus), or the ambience alone
          if (lvl === 'amb') audio.setVolume('music', 0); else audio.setVolume('sfx', 0);
          audio.intensity(lvl === 'b' ? 0.6 : lvl === 'amb' ? 0.5 : lvl);
          audio.music(stage);
          if (lvl === 'b') for (let k = 0; k < 16; k++) audio.update(pv(1)); // the second area: part b
          for (let t = 0.05; t < SEC; t += 0.05) oac.suspend(Math.round(t * SR) / SR).then(() => { audio._musicTick(); oac.resume(); });
          const out = await oac.startRendering();
          const L = out.getChannelData(0), R = out.getChannelData(1);
          let pk = 0, sum = 0; const s0 = 6 * SR; // after the intensity has settled
          for (let k = s0; k < L.length; k++) { const a = Math.max(Math.abs(L[k]), Math.abs(R[k])); if (a > pk) pk = a; sum += L[k] * L[k] + R[k] * R[k]; }
          res[stage + '@' + lvl] = { title: audio.musicState.title, part: audio.musicState.part, pk, rms: Math.sqrt(sum / (2 * (L.length - s0))) };
        }
      }
      return res;
    });
    for (const [k, v] of Object.entries(music)) console.log(`  music ${k.padEnd(22)} "${v.title}"${v.part ? ' part b' : ''} peak ${db(v.pk)} dBFS, rms ${db(v.rms)} dBFS`);
    for (const st of ['training', 'tidal_lock', 'slate_quarry', 'forest_of_glass', 'neon_freight_yard', 'opera_house', 'glacier_station']) {
      const q = music[st + '@0.1'], l = music[st + '@1'], b = music[st + '@b'], am = music[st + '@amb'];
      if (am && am.rms > 1e-4) (am.rms < l.rms) ? ok(`${st} ambience sits under the music`) : fail(`${st} ambience sits under the music`, `ambience ${db(am.rms)} vs music ${db(l.rms)}`);
      (q.rms > 0.003 && l.rms > q.rms * 1.6) ? ok(`${st} music is audible and grows with intensity`) : fail(`${st} music is audible and grows with intensity`, `${db(q.rms)} -> ${db(l.rms)}`);
      (l.pk < 0.999) ? ok(`${st} music does not clip at full intensity`) : fail(`${st} music does not clip at full intensity`, db(l.pk));
      if (b) (b.part === 1 && b.rms > 0.003 && b.pk < 0.999) ? ok(`${st} part b plays (second area)`) : fail(`${st} part b plays (second area)`, `part ${b.part} rms ${db(b.rms)} peak ${db(b.pk)}`);
    }

    // 4. The real-time path: create, resume, music, a few events, no page errors.
    const live = await page.evaluate(async () => {
      const { createAudio } = await import('/src/audio/audio.js');
      const EV = await import('/src/sim/events.js');
      const subs = [];
      const audio = createAudio({ onSubtitle: (t) => subs.push(t) });
      const resumed = await audio.resume();
      audio.setFighters(['meridian', 'gravel_saint'], ['Meridian', 'Gravel Saint']);
      audio.music('tidal_lock');
      const data = new Int32Array(8 * 64);
      const put = (i, type, p, a, b) => { data[i * 8] = type; data[i * 8 + 2] = p; data[i * 8 + 3] = a; data[i * 8 + 4] = b; };
      const t0 = performance.now();
      while (!audio.musicState.playing && performance.now() - t0 < 12000) await new Promise(r => setTimeout(r, 100)); // the slices finish
      const musicMs = Math.round(performance.now() - t0);
      put(0, EV.HIT, 0, 900, 2); put(1, EV.ANNOUNCE, -1, EV.ANN_FIGHT, 0);
      audio.events({ count: 2, data });
      await new Promise(r => setTimeout(r, 800));
      const voices = typeof speechSynthesis !== 'undefined' ? speechSynthesis.getVoices().length : -1;
      return { resumed, state: audio.context.state, ready: audio.ready, music: audio.musicState, musicMs, subs, played: audio.stats.played, voices, voiceName: audio.announcer.voiceName };
    });
    console.log(`  info live: ${JSON.stringify(live)}`);
    (live.ready && live.music.playing && live.played > 0) ? ok('real AudioContext path runs (bank ready, music playing, events play)') : fail('real AudioContext path runs', JSON.stringify(live));
    live.subs.includes('Make your stand') ? ok('subtitle callback gets the announcer line') : fail('subtitle callback gets the announcer line', JSON.stringify(live.subs));
    errors.length ? fail('no page errors', errors.join(' | ')) : ok('no page errors');
  } catch (e) {
    fail('browser audio check ran', e && e.stack ? e.stack : String(e));
  } finally {
    await browser.close();
    server.close();
  }
  console.log(`${passed} passed, ${failed} failed`);
  process.exitCode = failed ? 1 : 0;
})();
