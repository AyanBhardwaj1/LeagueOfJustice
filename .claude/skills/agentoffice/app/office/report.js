// Everybody's state as plain text, for pasting into a message or a note.
import { CAST } from './cast.js';
import { deskOf, everyone, pct, known, headline, STATES } from './status.js';
import { ageWords, baseName, totals } from './work.js';
const plural = (n, a, b = a+'s') => `${n} ${n === 1 ? a : b}`, clock = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
export function report(st, org, ids, now = new Date(), place = () => '') {
  const out = [`Agent Office, ${now.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}, ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`, headline(st)]; if (st.office?.note) out.push(st.office.note);
  const free = []; for (const id of ids) { const a = deskOf(st, id), o = org.N[id]; if (!a) { free.push(CAST[id].name); continue; }
    out.push('', `${CAST[id].name}, ${o.title}${place(id) && `, ${place(id)}`}. ${STATES[a.state] || 'Working'}${a.state === 'done' || !known(a) ? '' : `, ${pct(a)}%`}. Reported ${ageWords(a.updatedAt)}.`, `  Task: ${a.task || 'getting set up'}`);
    if (a.blocker) out.push(`  In the way: ${a.blocker}`); if (a.next && a.state !== 'done') out.push(`  Next: ${a.next}`);
    const all = [a, ...everyone(a)].map(x => x.work).filter(Boolean), k = totals(all.flatMap(w => w.checks)), pics = all.reduce((n, w) => n+w.pictures.length, 0), files = [...new Set(all.flatMap(w => w.code.map(c => baseName(c.file))))];
    if (k.passed+k.failed) out.push(`  Checks: ${k.passed} passed, ${k.failed} failed${k.skipped ? `, ${k.skipped} skipped` : ''}`); if (files.length) out.push(`  Files: ${files.join(', ')}`); if (pics) out.push(`  Pictures: ${plural(pics, 'picture')}`);
    const subs = everyone(a); if (subs.length) { out.push(`  Helpers:`); for (const s of subs) out.push(`    ${s.name || 'Helper'}, ${(STATES[s.state] || 'Working').toLowerCase()}${s.task ? `: ${s.task}` : ''}`); }
    const log = a.log.slice(-3).reverse(); if (log.length) { out.push('  Last steps:'); for (const l of log) out.push(`    ${[clock(l.at), l.text].filter(Boolean).join('  ')}`); } }
  if (free.length) out.push('', `Free desks: ${free.join(', ')}`); return out.join('\n'); }
// Puts text on the clipboard. Embedded pages may be refused the modern way, so the old one is tried too. Returns whether it worked.
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const was = document.activeElement, t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text'; document.body.append(t); t.focus({ preventScroll: true }); t.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove(); was?.focus?.({ preventScroll: true }); return ok; }
