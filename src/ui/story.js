// League of Justice UI: story text for the ladder: the path of opponents and the ending scenes.
// Pure functions, no DOM: runs in Node for tests.
//
//   ladderPath(id, roster, fighterJson) -> [{ id, name, available, stage, role: 'fight'|'rival'|'final' }]
//   parseEnding(markdown)               -> { title, beats } from a "## Ladder ending" section
//                                          (docs/story/fighters/<id>.md)
//   sceneBeats(scene)                   -> beats from a data/story scene (docs/story/format.md)
//   speakerFighter(name, roster, cast)  -> fighter id or null, for the portrait silhouette
//   beatSeconds(beat)                   -> how long a beat stays up (format.md timing)
//
// A beat is { action } | { speaker, line, id? } | { card }.
// Owner: ui.

export const LADDER_LENGTH = 8;
export const FINAL_BOSS = 'the_regent';

function hashStr(s) {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
  return x >>> 0;
}

/**
 * Eight fights: six opponents, a rival (the first fighter named in the fighter's own versus lines),
 * and the Regent last. In this build only some fighters exist: those fights come first and the rest
 * stay on the path marked as coming, so the ladder can be played today and grows as fighters land.
 */
export function ladderPath(id, roster, fighterJson) {
  const others = roster.filter((f) => f.id !== id);
  const byId = new Map(roster.map((f) => [f.id, f]));
  const versus = (fighterJson && fighterJson.lines && fighterJson.lines.versus) || {};
  let rival = Object.keys(versus).find((k) => k !== id && k !== FINAL_BOSS && byId.has(k)) || null;
  const finalId = id === FINAL_BOSS ? (byId.has('ninefold') ? 'ninefold' : others[others.length - 1].id) : FINAL_BOSS;
  if (rival === finalId) rival = null;
  // the rest, in an order fixed per fighter
  let seed = hashStr(id) || 1;
  const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  const pool = others.filter((f) => f.id !== rival && f.id !== finalId);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  // fighters you can fight today go first
  pool.sort((a, b) => (b.selectable ? 1 : 0) - (a.selectable ? 1 : 0));
  const picks = pool.slice(0, LADDER_LENGTH - 2);
  const rivalF = rival ? byId.get(rival) : pool[LADDER_LENGTH - 2];
  const path = picks.map((f) => ({ f, role: 'fight' }));
  if (rivalF) path.push({ f: rivalF, role: rival ? 'rival' : 'fight' });
  path.push({ f: byId.get(finalId), role: 'final' });
  // a playable rival or final can be fought now too: keep their place, the ladder skips what is missing
  return path.filter((x) => x.f).map((x) => ({ id: x.f.id, name: x.f.name, available: !!x.f.selectable, stage: x.f.stage || '', role: x.role }));
}

const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** "ANNOUNCER (old man with a megaphone)" -> "Announcer"; "DOLORES" -> "Dolores". */
export function speakerName(raw) {
  const base = String(raw || '').replace(/\(.*?\)/g, '').trim();
  return base.split(/\s+/).map((w) => (w === w.toUpperCase() ? w[0] + w.slice(1).toLowerCase() : w)).join(' ');
}

/** The "## Ladder ending" section of a fighter's story notes, as beats. */
export function parseEnding(md) {
  const text = String(md || '').replace(/\r/g, '');
  // '## Ladder ending: "Title"', or with a variant note: '## Ladder ending (The Regent, fair): "Title"'
  const m = /^##\s*Ladder ending(?:\s*\([^)]*\))?:?\s*(.*)$/m.exec(text);
  if (!m) return null;
  const title = m[1].replace(/^["“]|["”]$/g, '').trim();
  const rest = text.slice(m.index + m[0].length);
  const end = rest.search(/^##\s/m);
  const body = end >= 0 ? rest.slice(0, end) : rest;
  const beats = [];
  for (const para of body.split(/\n\s*\n/)) {
    for (const lineRaw of para.split('\n')) {
      const line = lineRaw.trim();
      if (!line) continue;
      // **NAME:** text, **NAME**: text, or **NAME** *(how)*: text
      const sp = /^\*\*(.+?):\*\*\s*(.*)$/.exec(line) || /^\*\*(.+?)\*\*:\s*(.*)$/.exec(line);
      if (sp) {
        // a direction at the start of the line: '**A & B:** *(together)* I won.'
        const lead = /^\*?\(([^)]*)\)\*?\s*(.*)$/.exec(sp[2].trim());
        if (lead) beats.push({ speaker: speakerName(sp[1]), how: lead[1].trim(), line: lead[2].trim() });
        else beats.push({ speaker: speakerName(sp[1]), line: sp[2].trim() });
        continue;
      }
      const sh = /^\*\*(.+?)\*\*\s*\*?\(([^)]*)\)\*?\s*:\s*(.*)$/.exec(line);
      if (sh) { beats.push({ speaker: speakerName(sh[1]), how: sh[2].trim(), line: sh[3].trim() }); continue; }
      const it = /^\*(.+)\*$/.exec(line);
      const inner = (it ? it[1] : line).trim();
      const card = /^Title:\s*(.*)$/i.exec(inner);
      if (card) { beats.push({ card: card[1].trim() }); continue; }
      // a stage direction; long ones split at sentence ends so each fits on screen
      for (const s of splitSentences(inner)) beats.push({ action: s });
    }
  }
  return { title, beats };
}

function splitSentences(s) {
  if (s.length <= 140) return [s];
  const out = [];
  let cur = '';
  for (const part of s.split(/(?<=[.!?])\s+/)) {
    if (cur && (cur + ' ' + part).length > 140) { out.push(cur); cur = part; }
    else cur = cur ? cur + ' ' + part : part;
  }
  if (cur) out.push(cur);
  return out;
}

/** Beats of a data/story scene (format "loj-story"): speakers become cast names. */
export function sceneBeats(scene, cast) {
  return ((scene && scene.beats) || []).map((b) => {
    if (b.card) return { card: b.card, duration: b.duration };
    if (b.line) return { id: b.id, speaker: (cast && cast[b.speaker] && cast[b.speaker].name) || cap(b.speaker || ''), castKey: b.speaker, line: b.line, voice: b.voice, duration: b.duration };
    return { action: b.action || '', duration: b.duration };
  });
}

/** Which fighter's figure to draw for a speaker: cast entry, then name, then first name of the real name. */
export function speakerFighter(name, roster, cast, prefer) {
  const n = String(name || '').toLowerCase();
  // two speaking together ('Bea & Yara'): the scene's own fighter if one of them is, else the first fighter
  if (/\s(&|and)\s/.test(n)) {
    const found = n.split(/\s+(?:&|and)\s+/).map((part) => speakerFighter(part, roster, cast)).filter(Boolean);
    return (prefer && found.includes(prefer)) ? prefer : found[0] || null;
  }
  if (cast) {
    for (const k in cast) {
      const c = cast[k];
      if ((c.name || '').toLowerCase() === n || k === n) return c.fighter || null;
    }
  }
  for (const f of roster) {
    if ((f.name || '').toLowerCase() === n) return f.id;
    if (String(f.name || '').toLowerCase().split(/\s*&\s*/).includes(n)) return f.id;
    const first = String(f.realName || '').split(/\s+/)[0].toLowerCase();
    if (first && first === n) return f.id;
    // other names the story calls them by, never shown on screen ('Anselm' for the Regent)
    if (Array.isArray(f.aka) && f.aka.some((a) => String(a).toLowerCase() === n)) return f.id;
  }
  return null;
}

/** Seconds on screen (docs/story/format.md): lines and actions by length, cards 2.5. */
export function beatSeconds(b) {
  if (b.duration) return b.duration;
  if (b.card) return 2.8;
  const t = b.line || b.action || '';
  const s = 0.9 + 0.055 * t.length;
  return b.action ? Math.max(2.0, s) : Math.max(1.4, s);
}
