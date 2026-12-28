// League of Justice: the announcer. His words live in data/audio/announcer.json.
// Voice through speechSynthesis where the browser has it; every line also goes out as a
// subtitle through a callback, so the UI can show it (and it still works with no voice at all).
// Utterances are made once (and once per fighter name), so saying a line allocates nothing.

export const DEFAULT_LINES = {
  voice: { rate: 0.92, pitch: 0.72, lang: 'en', prefer: [] },
  lines: {
    round_1: { text: 'Round 1', speak: 'Round one.', priority: 2 },
    round_2: { text: 'Round 2', speak: 'Round two.', priority: 2 },
    round_3: { text: 'Round 3', speak: 'Round three.', priority: 2 },
    final_round: { text: 'Final round', priority: 2 },
    fight: { text: 'Make your stand', speak: 'Make your stand!', priority: 3 },
    ko: { text: 'Oath broken', speak: 'Oath... broken!', priority: 3 },
    double_ko: { text: 'Both oaths broken', priority: 3 },
    time: { text: "Time's up", priority: 3 },
    draw: { text: 'Even', priority: 2 },
    win: { text: '{name} keeps the oath', priority: 2 },
  },
};

const MAX_ROUND_N = 9;

export function createAnnouncer({ data = DEFAULT_LINES, onSubtitle = null, getVolume = () => 1, now = () => 0 } = {}) {
  const synth = typeof globalThis.speechSynthesis !== 'undefined' ? globalThis.speechSynthesis : null;
  const Utt = typeof globalThis.SpeechSynthesisUtterance !== 'undefined' ? globalThis.SpeechSynthesisUtterance : null;
  const cfg = Object.assign({ rate: 0.92, pitch: 0.72, lang: 'en', prefer: [] }, data.voice || {});
  let voice = null, subtitle = onSubtitle, names = ['Player 1', 'Player 2'];
  const T = new Float64Array(1); // busy-until time (a typed array: no boxing on write)
  let busyPri = -1;

  const entries = {};
  const makeUtt = (text) => {
    if (!synth || !Utt) return null;
    const u = new Utt(text);
    u.rate = cfg.rate; u.pitch = cfg.pitch; u.lang = cfg.lang.length > 2 ? cfg.lang : 'en-GB';
    if (voice) u.voice = voice;
    return u;
  };
  const est = (text) => Math.round(600 + text.length * 70);
  function build(id, L) {
    const e = { id, text: L.text, speak: L.speak || L.text, priority: L.priority ?? 1, cooldown: L.cooldown ?? 0, lastAt: -1e9, ms: est(L.text), utt: null, per: null };
    if (e.text.includes('{name}')) {
      e.per = [0, 1].map((p) => {
        const text = e.text.replace('{name}', names[p]), speak = e.speak.replace('{name}', names[p]);
        return { text, ms: est(text), utt: makeUtt(speak) };
      });
    } else e.utt = makeUtt(e.speak);
    entries[id] = e;
    return e;
  }
  function buildAll() {
    const lines = data.lines || {};
    for (const id of Object.keys(lines)) {
      const L = lines[id];
      if (L.text.includes('{n}')) {
        for (let n = 1; n <= MAX_ROUND_N; n++)
          build(`round_n_${n}`, { ...L, text: L.text.replace('{n}', String(n)), speak: (L.speak || L.text).replace('{n}', String(n)) });
      } else build(id, L);
    }
  }
  function pickVoice() {
    if (!synth) return;
    const all = synth.getVoices ? synth.getVoices() : [];
    if (!all || !all.length) return;
    const en = all.filter(v => /^en/i.test(v.lang || ''));
    const pool = en.length ? en : all;
    let best = null, bestScore = -1;
    for (const v of pool) {
      let s = 0;
      const i = cfg.prefer.findIndex(n => (v.name || '').includes(n));
      if (i >= 0) s += 100 - i;
      if (v.localService) s += 20; // network voices may be blocked or slow
      if (/en-GB/i.test(v.lang)) s += 5;
      if (s > bestScore) { bestScore = s; best = v; }
    }
    voice = best;
    for (const id of Object.keys(entries)) {
      const e = entries[id];
      if (e.utt) e.utt.voice = voice;
      if (e.per) for (const p of e.per) if (p.utt) p.utt.voice = voice;
    }
  }
  buildAll();
  if (synth) {
    pickVoice();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', pickVoice);
  }

  // Say a line. player picks the {name} for lines that have one. Returns true if it was said.
  function say(id, player = -1) {
    const e = entries[id];
    if (e === undefined) return false;
    const t = now();
    if (e.cooldown > 0 && t - e.lastAt < e.cooldown) return false;
    if (t < T[0] && e.priority < busyPri) return false;
    e.lastAt = t;
    let text = e.text, ms = e.ms, utt = e.utt;
    if (e.per !== null) { const p = e.per[player === 1 ? 1 : 0]; text = p.text; ms = p.ms; utt = p.utt; }
    T[0] = t + ms / 1000; busyPri = e.priority;
    if (subtitle !== null) subtitle(text, 'announcer', ms, id);
    const vol = getVolume();
    if (synth !== null && utt !== null && vol > 0.001) {
      if (synth.speaking || synth.pending) synth.cancel();
      utt.volume = vol > 1 ? 1 : vol;
      synth.speak(utt);
    }
    return true;
  }
  function sayRound(n) {
    if (n >= 1 && n <= 3 && entries[ROUND_IDS[n]] !== undefined) return say(ROUND_IDS[n]);
    return n >= 1 && n <= MAX_ROUND_N ? say(ROUND_N_IDS[n]) : false;
  }
  return {
    say, sayRound,
    has: (id) => entries[id] !== undefined,
    ids: () => Object.keys(entries),
    text: (id, player = 0) => { const e = entries[id]; return e ? (e.per ? e.per[player === 1 ? 1 : 0].text : e.text) : ''; },
    setNames(n) { names = [n[0] || names[0], n[1] || names[1]]; buildAll(); if (voice) pickVoice(); },
    setSubtitle(fn) { subtitle = fn || null; },
    setData(d) {
      data = d; Object.assign(cfg, d.voice || {});
      for (const k of Object.keys(entries)) delete entries[k];
      buildAll(); if (synth) pickVoice();
    },
    cancel() { if (synth) synth.cancel(); T[0] = 0; },
    get hasVoice() { return !!(synth && Utt); },
    get voiceName() { return voice ? voice.name : ''; },
  };
}
const ROUND_IDS = ['', 'round_1', 'round_2', 'round_3'];
const ROUND_N_IDS = Array.from({ length: MAX_ROUND_N + 1 }, (_, n) => `round_n_${n}`);
