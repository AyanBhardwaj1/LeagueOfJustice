// League of Justice UI: reading settings and applying the accessibility ones to the overlay.
// Settings live in ctx.settings (persisted by main.js, owner cse); changes go through ctx.set().
// Owner: ui.

export const DEFAULTS = {
  'volume.master': 0.8, 'volume.music': 0.7, 'volume.sfx': 0.85, 'volume.voice': 0.85,
  frameCounter: false, quality: 'auto',
  colorBlind: 'off', reduceFlash: false, reduceShake: false, subtitles: true, largeText: false,
  inputDisplay: true, frameData: true,
};

/** Read a setting whether ctx.settings is flat ('volume.music') or nested ({volume:{music}}). */
export function readSetting(ctx, key, fallback) {
  const s = ctx && ctx.settings;
  let v;
  if (s) {
    if (key in s) v = s[key];
    else {
      const dot = key.indexOf('.');
      if (dot > 0) { const o = s[key.slice(0, dot)]; if (o && typeof o === 'object') v = o[key.slice(dot + 1)]; }
    }
  }
  if (v === undefined) v = fallback !== undefined ? fallback : DEFAULTS[key];
  if (key.startsWith('volume.') && typeof v === 'number' && v <= 1) v = Math.round(v * 100);   // stored 0..1, shown 0..100
  return v;
}

export const PALETTES = [
  ['off', 'Standard'],
  ['redgreen', 'Red-green safe'],
  ['blueyellow', 'Blue-yellow safe'],
  ['contrast', 'High contrast'],
];

export function applyAccessibility(root, ctx) {
  const pal = readSetting(ctx, 'colorBlind', 'off');
  root.dataset.palette = pal === true ? 'redgreen' : (pal || 'off');
  root.classList.toggle('large-text', !!readSetting(ctx, 'largeText', false));
  root.classList.toggle('reduce-flash', !!readSetting(ctx, 'reduceFlash', false));
  root.classList.toggle('no-subtitles', !readSetting(ctx, 'subtitles', true));
}
