// What the page remembers on this device. Storage can be blocked (private windows, embedded pages); then it remembers until the page closes.
const KEY = 'agentoffice.', mem = new Map();
export const store = {
  get(k, or = null) { try { const s = localStorage.getItem(KEY+k); if (s !== null) return JSON.parse(s) ?? or; } catch {} return mem.get(k) ?? or; },
  set(k, v) { mem.set(k, v); try { localStorage.setItem(KEY+k, JSON.stringify(v)); return true; } catch { return false; } },
  drop(k) { mem.delete(k); try { localStorage.removeItem(KEY+k); } catch {} },
};
