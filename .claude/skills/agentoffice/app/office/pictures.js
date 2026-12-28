// Loads the pictures people reported, a couple at a time, and keeps the recent ones decoded.
// They live as small webp documents in the shared database (pictures/<desk>-<n>), or as pictures/<name>.json beside the page when it runs locally.
import { goodData } from './work.js';
const KEEP = 48, AT_ONCE = 2, blobOf = url => { const [h, b] = url.split(','), s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: /data:([^;]+)/.exec(h)[1] }); };
export function createPictures(onReady) {
  const have = new Map(), wait = []; let db = null, busy = 0;
  async function fetchBlob(p) {
    if (p.src.startsWith('data:')) return blobOf(p.src);
    if (!p.src.startsWith('pictures/')) { const r = await fetch(p.src); if (!r.ok) throw new Error(r.status); return r.blob(); }
    let d; if (db) { const s = await db.doc(p.src).get(); d = s.exists ? s.data() : null; } else { const r = await fetch(`${p.src}.json`); d = r.ok ? await r.json() : null; }
    if (!d || !goodData(d.src)) throw new Error('missing'); if (p.key && d.key !== p.key) throw new Error('older picture'); return blobOf(d.src);      // the record can arrive a moment before the picture
  }
  async function run() { if (busy >= AT_ONCE || !wait.length) return; const e = wait.shift(); busy++;
    try { const b = await fetchBlob(e.p); e.img = await createImageBitmap(b); e.url = URL.createObjectURL(b); e.w = e.img.width; e.h = e.img.height; const c = new OffscreenCanvas(24, 14); c.getContext('2d').drawImage(e.img, 0, 0, 24, 14); e.soft = c; e.state = 'ready'; onReady(e.p); }
    catch { e.tries++; e.state = 'missing'; if (e.tries < 6) setTimeout(() => { if (e.state !== 'missing') return; wait.push(e); run(); }, 4000*e.tries**2); onReady(e.p); }
    busy--; run(); }
  const drop = (k, e) => { have.delete(k); e.img?.close(); if (e.url) URL.revokeObjectURL(e.url); };
  return {
    setDb(d) { if (d === db) return; db = d; for (const [k, e] of have) if (e.state === 'missing') have.delete(k); },
    // {state: 'loading' | 'ready' | 'missing', img, url, soft, w, h}
    get(p) { const k = p.src.slice(0, 200)+p.src.length+'|'+(p.key || p.at); let e = have.get(k); if (e) { have.delete(k); have.set(k, e); return e; }
      e = { p, state: 'loading', tries: 0 }; have.set(k, e); wait.push(e); run(); for (const [q, o] of have) { if (have.size <= KEEP) break; if (o !== e && o.state !== 'loading') drop(q, o); } return e; },
  };
}
