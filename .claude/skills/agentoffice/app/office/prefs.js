// The person's own settings, remembered on this device.
import { store } from './store.js';
const media = q => { try { return globalThis.matchMedia?.(q).matches ?? false; } catch { return false; } };
// calm null: follow the device's own setting for less motion
export const DEFAULTS = { quality: 'auto', walk: 1, look: 1, invert: false, fov: 65, volume: 80, muted: false, calm: null, big: false, notices: true, arrive: 'outside', city: 'newyork', time: 'golden', weather: 'clear' };
export const RANGE = { walk: [.5, 1.6], look: [.4, 2.2], fov: [50, 85], volume: [0, 100] }, QUALITY = ['auto', 'high', 'light'], ARRIVE = ['outside', 'floor'];
// Whatever was stored, only values that make sense come through.
export function tidy(o) {
  const p = { ...DEFAULTS }; if (!o || typeof o !== 'object') return p;
  if (QUALITY.includes(o.quality)) p.quality = o.quality; if (ARRIVE.includes(o.arrive)) p.arrive = o.arrive;
  for (const k in RANGE) if (Number.isFinite(o[k])) p[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], o[k]));
  for (const k of ['invert', 'muted', 'big', 'notices']) if (typeof o[k] === 'boolean') p[k] = o[k];
  // names from city.js, which leaves out what it does not know
  for (const k of ['city', 'time', 'weather']) if (typeof o[k] === 'string' && /^[a-z]{2,24}$/.test(o[k])) p[k] = o[k];
  if (typeof o.calm === 'boolean') p.calm = o.calm; return p;
}
let now = tidy(store.get('settings')); const heard = new Set();
export const prefs = {
  get all() { return now; },
  set(k, v) { now = tidy({ ...now, [k]: v }); store.set('settings', now); heard.forEach(f => f(now, k)); },
  reset() { now = tidy(null); store.drop('settings'); heard.forEach(f => f(now, 'all')); },
  on(f) { heard.add(f); return () => heard.delete(f); },
};
export const calm = () => now.calm ?? media('(prefers-reduced-motion: reduce)');
export const phone = () => media('(pointer: coarse)') && Math.min(globalThis.screen?.width ?? 1e4, globalThis.screen?.height ?? 1e4) < 900;
// How finely to draw: cap on the screen's own pixels, share of them, edge samples, sun shafts, and pictures a second while you stand still
export function drawing(level = now.quality, small = phone()) { const light = level === 'light' || (level === 'auto' && small);
  return light ? { light, dpr: 1.25, scale: .85, least: .5, samples: 2, shafts: false, rest: 30 } : { light, dpr: level === 'high' ? 2 : 1.6, scale: 1, least: level === 'high' ? .8 : .5, samples: 4, shafts: true, rest: 60 }; }
