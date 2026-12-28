// League of Justice UI: turns a fighter file (data/fighters/<id>.json) into a move list for players.
// Pure functions, no DOM: runs in Node for tests.
//
//   moveList(json, rules) -> [{ id, title, blurb, entries: [Entry] }]
//   Entry = { id, name, input, chips: [Chip], words, from, cost, costText, startup, onBlock, onHit,
//             tags: ['Projectile', ...], versions: 'L, M or H' | '', oath: Entry | null,
//             follow: [{ name, input, words }] }
//   Chip  = { k: 'dir', d: 2 } | { k: 'btn', b: 'L' } | { k: 'pair' } | { k: 'air' } | { k: 'hold', b: 'T' } | { k: 'or' }
//   inputWords('236L') -> 'Down, down-forward, forward, then Light'
//
// Owner: ui.

export const DIR_WORD = ['', 'down-back', 'down', 'down-forward', 'back', '', 'forward', 'up-back', 'up', 'up-forward'];
export const BTN_WORD = { L: 'Light', M: 'Medium', H: 'Heavy', T: 'Trait', X: 'Throw', G: 'Guard', I: 'Interact' };
const ATTACKS = 'LMH';

const TAG_WORD = {
  projectile: 'Projectile', reversal: 'Reversal', overhead: 'Overhead', low: 'Low', armor: 'Armour',
  antiair: 'Anti-air', launcher: 'Launcher', knockdown: 'Knockdown', wallsplat: 'Wall splat', commandGrab: 'Command grab',
  crossup: 'Crosses up', plus: 'Safe on block', fast: 'Fast', poke: 'Poke', bounce: 'Bounce', trap: 'Trap', rush: 'Rush',
};

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** Split an input like "j.236LM", "[4]6M", "236236H", "IX", "2T" into its parts. */
export function parseInput(input) {
  let s = String(input || '');
  const out = { air: false, charge: 0, dirs: [], buttons: '' };
  if (s.startsWith('j.')) { out.air = true; s = s.slice(2); }
  const ch = /^\[(\d)\]/.exec(s);
  if (ch) { out.charge = +ch[1]; s = s.slice(ch[0].length); }
  let i = 0;
  while (i < s.length && s[i] >= '0' && s[i] <= '9') { out.dirs.push(+s[i]); i++; }
  out.buttons = s.slice(i);
  // "5L" is just Light; a lone 5 means no direction
  if (out.dirs.length === 1 && out.dirs[0] === 5) out.dirs = [];
  return out;
}

function buttonsWords(b, kind) {
  if (!b) return '';
  if (b.length === 2 && ATTACKS.includes(b[0]) && ATTACKS.includes(b[1]) && (kind === 'oath')) return 'two attack buttons together';
  if (b.length >= 2) return b.split('').map((c) => BTN_WORD[c] || c).join(' and ') + ' together';
  return BTN_WORD[b] || b;
}

/** Plain words for an input, in sentence case. kind 'oath' reads a button pair as "two attack buttons". */
export function inputWords(input, kind = '', hold = false) {
  const p = parseInput(input);
  const parts = [];
  const btn = buttonsWords(p.buttons, kind);
  let s;
  if (p.charge) {
    s = 'hold ' + DIR_WORD[p.charge] + ', then ' + p.dirs.map((d) => DIR_WORD[d]).join(', ') + ' and ' + btn;
  } else if (p.dirs.length >= 2) {
    s = p.dirs.map((d) => DIR_WORD[d]).join(', ') + ', then ' + btn;
  } else if (p.dirs.length === 1) {
    s = DIR_WORD[p.dirs[0]] + ' + ' + btn;
  } else {
    s = btn;
  }
  if (hold) s = 'hold ' + (p.dirs.length || p.charge ? s : btn);
  parts.push(s);
  let out = parts.join('');
  if (p.air) out = 'in the air: ' + out;
  return cap(out);
}

/** Chips for drawing the input: arrows for directions, round buttons, a pair badge. */
export function inputChips(input, kind = '', hold = false) {
  const p = parseInput(input);
  const chips = [];
  if (p.air) chips.push({ k: 'air' });
  if (p.charge) chips.push({ k: 'charge', d: p.charge });
  for (const d of p.dirs) chips.push({ k: 'dir', d });
  const b = p.buttons;
  if (kind === 'oath' && b.length === 2 && ATTACKS.includes(b[0]) && ATTACKS.includes(b[1])) chips.push({ k: 'pair' });
  else for (const c of b) chips.push(hold && b.length === 1 ? { k: 'hold', b: c } : { k: 'btn', b: c });
  return chips;
}

function fromWord(from) {
  const f = (from || [])[0];
  return f === 'dash' ? 'During a dash' : f === 'crouch' ? 'Crouching' : f === 'air' ? 'In the air' : '';
}

function costText(cost) {
  const bars = Math.round((cost | 0) / 1000);
  if (!bars) return '';
  return bars === 4 ? 'Costs all 4 bars' : 'Costs ' + bars + (bars === 1 ? ' bar' : ' bars');
}

function entryOf(m, byId) {
  const e = {
    id: m.id, name: m.name, input: m.input, kind: m.kind,
    chips: inputChips(m.input, m.kind, !!m.hold),
    words: ((m.from || [])[0] === 'dash' ? 'During a dash: ' : '') + inputWords(m.input, m.kind, !!m.hold),
    from: fromWord(m.from),
    cost: m.cost | 0, costText: costText(m.cost),
    startup: typeof m.startup === 'number' ? m.startup : null,
    onBlock: typeof m.onBlock === 'number' ? m.onBlock : null,
    onHit: typeof m.onHit === 'number' ? m.onHit : null,
    tags: (m.tags || []).map((t) => TAG_WORD[t]).filter(Boolean),
    versions: '', oath: null, follow: [],
    close: typeof m.closeWithin === 'number',
  };
  // follow-ups: chain targets that can only be reached from this move, and their own follow-ups
  // (depth 1 = straight after this move, 2 = after that one, ...)
  const walk = (mv, depth) => {
    for (const t of mv.chain || []) {
      const c = byId.get(t);
      if (!c || !c.chainOnly || e.follow.some((f) => f.id === c.id) || depth > 4) continue;
      e.follow.push({ id: c.id, name: c.name, input: c.input, words: inputWords(c.input, c.kind), depth });
      walk(c, depth + 1);
    }
  };
  walk(m, 1);
  return e;
}

/** The move list, grouped for reading: trait, specials, super, Vow, throws, command moves, basics, system. */
export function moveList(json, rules) {
  const moves = (json && json.moves) || [];
  const byId = new Map(moves.map((m) => [m.id, m]));
  const sections = [];
  const add = (id, title, blurb, entries) => { if (entries.length || id === 'system') sections.push({ id, title, blurb, entries }); };

  // trait
  const trait = json && json.trait;
  add('trait', trait ? 'Trait: ' + trait.name : 'Trait', trait ? trait.desc || '' : '',
    moves.filter((m) => m.kind === 'trait').map((m) => entryOf(m, byId)));

  // specials: one entry per group, its L/M/H versions folded in, the Oath version alongside
  const specials = [];
  const seen = new Set();
  for (const m of moves) {
    if (m.kind !== 'special' || seen.has(m.group || m.id)) continue;
    const g = m.group || m.id;
    seen.add(g);
    const versions = moves.filter((x) => x.kind === 'special' && (x.group || x.id) === g);
    const e = entryOf(m, byId);
    const vs = versions.map((x) => x.version).filter(Boolean);
    if (vs.length > 1) {
      e.versions = vs.length === 3 ? 'L, M or H' : vs.join(' or ');
      const p = parseInput(m.input);
      const dirs = (p.air ? 'j.' : '') + p.dirs.join('');
      e.input = dirs + vs.join('/');
      e.chips = inputChips(dirs + 'L', m.kind).slice(0, -1).concat([{ k: 'any' }]);
      e.words = inputWords(dirs + 'L', m.kind).replace(/Light$/, 'any attack');
    }
    const oath = moves.find((x) => x.kind === 'oath' && (x.group || '') === g && g !== m.id);
    if (oath) e.oath = entryOf(oath, byId);
    specials.push(e);
  }
  add('specials', 'Special moves', 'Light, Medium and Heavy change speed and distance. Press two attacks together for the Oath version: it costs 1 bar and hits harder.', specials);

  add('super', 'Super', 'Needs a full Oath meter.', moves.filter((m) => m.kind === 'super').map((m) => entryOf(m, byId)));

  const vow = rules && rules.vow;
  const vowAfter = vow && vow.availableAfterFrames ? Math.round(vow.availableAfterFrames / 60) : 10;
  add('vow', 'The Vow', 'Once a match, after the first ' + vowAfter + ' seconds of a round. If it hits, both fighters secretly stake up to 3 bars. The higher stake wins and picks a reward; both lose what they staked.',
    moves.filter((m) => m.kind === 'vow').map((m) => entryOf(m, byId)));

  add('throws', 'Throws', 'Up close. Throws beat guarding; the other fighter can escape by pressing Throw in time.',
    moves.filter((m) => m.kind === 'throw').map((m) => entryOf(m, byId)));

  add('command', 'Command moves', '', moves.filter((m) => m.kind === 'command' && !m.chainOnly && !((m.from || [])[0] === 'dash')).map((m) => entryOf(m, byId)));

  // basics: close/far pairs on one line, chains as follow-ups
  const basics = [];
  const used = new Set();
  const basicMoves = moves.filter((m) => (m.kind === 'normal' || m.kind === 'air' || (m.kind === 'command' && (m.from || [])[0] === 'dash')) && !m.chainOnly);
  for (const m of basicMoves) {
    if (used.has(m.id)) continue;
    used.add(m.id);
    const e = entryOf(m, byId);
    if (e.close) {
      const far = basicMoves.find((x) => !used.has(x.id) && x.input === m.input && String(x.from) === String(m.from) && typeof x.closeWithin !== 'number');
      if (far) {
        used.add(far.id);
        e.name = m.name + ' (close) · ' + far.name + ' (far)';
        const fe = entryOf(far, byId);
        for (const f of fe.follow) if (!e.follow.some((x) => x.id === f.id)) e.follow.push(f);
      }
    }
    basics.push(e);
  }
  add('basics', 'Basic attacks', 'Standing, crouching, dashing and in the air. Many chain into the next button.', basics);

  // system moves every fighter shares (numbers from data/rules.json when given)
  const meter = rules && rules.meter;
  const unbindBars = meter && meter.breakawayCost ? Math.round(meter.breakawayCost / 1000) : 2;
  const pgWin = rules && rules.perfectGuard && rules.perfectGuard.window ? rules.perfectGuard.window : 4;
  const esc = rules && rules.throw && rules.throw.escapeWindow ? rules.throw.escapeWindow : 7;
  const sys = [
    { id: 'sys-guard', name: 'Guard', input: '4', chips: [{ k: 'dir', d: 4 }, { k: 'or' }, { k: 'hold', b: 'G' }], words: 'Hold back, or hold Guard. Hold down as well to guard low.' },
    { id: 'sys-pg', name: 'Perfect guard', input: 'G', chips: [{ k: 'btn', b: 'G' }], words: 'Press Guard just as a hit arrives (' + pgWin + ' frames early at most). You lose no health and build meter.' },
    { id: 'sys-unbind', name: 'Unbind', input: 'GX', chips: [{ k: 'btn', b: 'G' }, { k: 'btn', b: 'X' }], words: 'Guard and Throw together while you are being comboed, after the second hit. Breaks the combo.', costText: 'Costs ' + unbindBars + ' bars' },
    { id: 'sys-escape', name: 'Throw escape', input: 'X', chips: [{ k: 'btn', b: 'X' }], words: 'Press Throw within ' + esc + ' frames of being grabbed.' },
    { id: 'sys-dash', name: 'Dash', input: '66', chips: [{ k: 'dir', d: 6 }, { k: 'dir', d: 6 }, { k: 'or' }, { k: 'dir', d: 4 }, { k: 'dir', d: 4 }], words: 'Forward twice to dash in, back twice to hop away.' },
    { id: 'sys-interact', name: 'Use the stage', input: 'I', chips: [{ k: 'btn', b: 'I' }], words: 'Interact near something on the stage to use it.' },
  ].map((e) => Object.assign({ kind: 'system', from: '', cost: 0, costText: '', startup: null, onBlock: null, onHit: null, tags: [], versions: '', oath: null, follow: [] }, e));
  add('system', 'Everyone can', '', sys);
  return sections;
}

/** Count of entries, for tests and the header. */
export function countMoves(sections) { return sections.reduce((n, s) => n + s.entries.length + s.entries.filter((e) => e.oath).length, 0); }
