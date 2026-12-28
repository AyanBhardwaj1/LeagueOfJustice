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
    win_team: { text: '{name} keep the oath', priority: 2 },
    round_win: { text: '{name} takes the round', priority: 2 },
    round_win_team: { text: '{name} take the round', priority: 2 },
    partner_ko: { text: 'One left standing', priority: 2, cooldown: 2 },
  },
};

const MAX_ROUND_N = 9;

// Fighters' own short lines (data/audio/lines.json): situations, how often each may come
// (seconds between) and how much they matter against the announcer (who speaks at 1 to 3).
export const LINE_SITUATIONS = ['super', 'trait', 'trait_spend', 'throw', 'heavy', 'counter', 'hurt_heavy', 'knockdown', 'ko', 'perfect_guard', 'taunt', 'temper1', 'temper2'];
const SIT_COOLDOWN = { super: 0, trait: 6, trait_spend: 3, throw: 5, heavy: 8, counter: 10, hurt_heavy: 12, knockdown: 10, ko: 0, perfect_guard: 4, taunt: 5, temper1: 0, temper2: 0 };
const SIT_PRI = { super: 2, ko: 2, perfect_guard: 2, trait_spend: 2, taunt: 2, temper1: 2, temper2: 2 };
const FEMALE = /female|woman|zira|hazel|samantha|karen|moira|fiona|tessa|victoria|susan|serena|kate|libby|sonia|aria|jenny|catherine|veena/i;
const MALE = /\bmale|\bman\b|david|george|daniel|alex|fred|rishi|mark|guy|ryan|thomas|oliver|arthur|gordon|aaron|lee/i;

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
  const est = (text, rate = 1) => Math.round((600 + text.length * 70) / rate);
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
  // ---- fighters' lines ----
  // Slots 0 and 1 are the two sides' first fighters; in tag, 2 and 3 their partners.
  // point[side] is the slot that is speaking for that side now.
  const fl = [null, null, null, null];
  const point = new Int8Array([0, 1]);
  const Q = new Float64Array(1); // when the queued fighter line is due
  let qF = null, qE = null;
  function setFighterLines(p, entry, name) {
    if (!(p >= 0 && p <= 3)) return;
    if (!entry || !entry.lines) { fl[p] = null; return; }
    const v = entry.voice || {};
    const f = { name: name || '', gender: v.gender || '', pitch: v.pitch ?? 1, rate: v.rate ?? 1, voice: null, sits: {} };
    for (const sit of LINE_SITUATIONS) {
      const texts = entry.lines[sit];
      if (!texts || !texts.length) continue;
      const e = { id: sit, pri: SIT_PRI[sit] || 1, cd: SIT_COOLDOWN[sit] ?? 6, lastAt: -1e9, next: 0, subs: [], ms: [], utts: [] };
      for (const t of texts) {
        e.subs.push(f.name ? `${f.name}: ${t}` : t);
        e.ms.push(est(t, f.rate));
        const u = synth && Utt ? new Utt(t.replace(/^\.+/, '')) : null;
        if (u) { u.rate = Math.min(2, Math.max(0.5, f.rate * 0.95)); u.pitch = Math.min(2, Math.max(0, f.pitch)); u.lang = cfg.lang.length > 2 ? cfg.lang : 'en-GB'; }
        e.utts.push(u);
      }
      f.sits[sit] = e;
    }
    fl[p] = f;
    if (synth) pickFighterVoices();
  }
  function pickFighterVoices() {
    const all = synth && synth.getVoices ? synth.getVoices() : [];
    const en = all ? all.filter(v => /^en/i.test(v.lang || '')) : [];
    for (let p = 0; p < 4; p++) {
      const f = fl[p];
      if (f === null) continue;
      let best = voice, bestScore = -1;
      for (const v of en) {
        const n = v.name || '';
        const isF = FEMALE.test(n), isM = !isF && MALE.test(n);
        let sc = 0;
        if ((f.gender === 'f' && isF) || (f.gender === 'm' && isM)) sc += 50;
        else if (isF || isM) sc -= 50;
        if (v.localService) sc += 20;
        if (v === voice) sc += 5; // the announcer's voice is a fine fallback
        // the two fighters should not share one voice if the browser has several
        const o = fl[p ^ 1];
        if ((p & 1) === 1 && o !== null && o.voice === v && f.gender === o.gender) sc -= 10;
        if (sc > bestScore) { bestScore = sc; best = v; }
      }
      f.voice = best;
      for (const sit of Object.keys(f.sits)) for (const u of f.sits[sit].utts) if (u && best) u.voice = best;
    }
  }
  // Say a fighter's line for a situation (variants take turns). delay > 0 queues it (one slot),
  // for lines that should follow the announcer. Returns true if it was said or queued.
  const quiet = new Uint8Array(2); // a side whose fighter has no words just now (Caber at top temper)
  function sayLine(p, sit, delay = 0) {
    const f = p === 0 || p === 1 ? fl[point[p]] : null;
    if (f === null || quiet[p] === 1) return false;
    const e = f.sits[sit];
    if (e === undefined) return false;
    const t = now();
    if (e.cd > 0 && t - e.lastAt < e.cd) return false;
    if (delay > 0) { qF = f; qE = e; Q[0] = t + delay; e.lastAt = t; return true; }
    return speakLine(f, e, t);
  }
  function speakLine(f, e, t) {
    if (t < T[0] && e.pri <= busyPri) return false; // never cut in on a line that matters as much
    e.lastAt = t;
    const k = e.next;
    e.next = k + 1 >= e.subs.length ? 0 : k + 1;
    T[0] = t + e.ms[k] / 1000; busyPri = e.pri;
    if (subtitle !== null) subtitle(e.subs[k], f.name, e.ms[k], e.id);
    const u = e.utts[k], vol = getVolume();
    if (synth !== null && u !== null && vol > 0.001) {
      if (synth.speaking || synth.pending) synth.cancel();
      u.volume = vol > 1 ? 1 : vol;
      synth.speak(u);
    }
    return true;
  }
  // Call now and then (every frame is fine): says a queued line once it is due and the voice is free.
  function tick() {
    if (qE === null) return;
    const t = now();
    if (t < Q[0]) return;
    if (t < T[0] && t - Q[0] < 3) return; // wait for the announcer, at most 3 s
    const f = qF, e = qE;
    qE = null; qF = null;
    if (f !== null) { e.lastAt = -1e9; speakLine(f, e, t); }
  }

  buildAll();
  if (synth) {
    pickVoice();
    if (synth.addEventListener) synth.addEventListener('voiceschanged', () => { pickVoice(); pickFighterVoices(); });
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
    say, sayRound, setFighterLines, sayLine, tick,
    // tag: which slot speaks for a side (0/1 its first fighter, 2/3 its partner)
    setQuiet: (side, on) => { if (side === 0 || side === 1) quiet[side] = on ? 1 : 0; },
    setPoint: (side, slot) => { if ((side === 0 || side === 1) && slot >= 0 && slot <= 3) point[side] = slot; },
    hasLine: (p, sit) => { const f = fl[point[p & 1]]; return !!(f && f.sits[sit]); },
    lineText: (p, sit, k = 0) => { const f = fl[point[p & 1]], e = f && f.sits[sit]; return e ? e.subs[k % e.subs.length] : ''; },
    fighterVoice: (p) => { const f = fl[point[p & 1]]; return f && f.voice ? f.voice.name : ''; },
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
