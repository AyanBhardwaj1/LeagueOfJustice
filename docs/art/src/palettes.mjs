// Colour key-art sheet: every fighter's palette, materials and signal on a body block.
// Reads docs/art/fighters/<id>.md (palette table + JSON block) in roster order.
// usage: node docs/art/src/palettes.mjs [out.svg]   (render with any SVG->PNG; we use playwright)
// Owner: art.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const art = path.resolve(here, '..');
const roster = JSON.parse(fs.readFileSync(path.resolve(art, '../../data/roster.json'), 'utf8'));
const list = Array.isArray(roster) ? roster : roster.fighters;
const out = process.argv[2] || path.join(art, 'palettes.svg');

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => rgb2hex(hex2rgb(a).map((x, i) => x + (hex2rgb(b)[i] - x) * t));
const lum = (h) => { const [r, g, b] = hex2rgb(h).map((x) => x / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ink = (h) => (lum(h) > 0.55 ? '#1a1a1f' : '#f4f1ea');
const clip = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

function load(id) {
  const s = fs.readFileSync(path.join(art, 'fighters', id + '.md'), 'utf8');
  const j = JSON.parse(s.match(/```json\n([\s\S]*?)\n```/)[1]);
  const title = s.split('\n')[0].replace(/^#\s*/, '').replace(/\s*\(id:.*\)\s*$/, '');
  const rows = [...s.matchAll(/^\| ([A-Za-z0-9 ]+) \| `(#[0-9a-fA-F]{6})`[^|]*\| ([^|]*)\|/gm)].map((m) => ({ role: m[1].trim(), hex: m[2].toLowerCase(), where: m[3].trim() }));
  const tier = (s.match(/\*\*(\d+) cm[^*]*\*\*/) || [])[0] || '';
  return { id, j, title, rows, tier };
}

// body block: a simple front mannequin; each region takes the colour of the first costume piece that covers it, else skin
function bodyBlock(f, x0, y0, h) {
  const { j } = f, u = h / 100; // 100 units tall
  const skin = (j.skin && j.skin.tone) || '#c8a080';
  const region = {};
  const isBand = (c) => /sash|bandolier/i.test(c.piece); // drawn as a diagonal band, not a fill
  for (const c of j.costume || []) if (!isBand(c)) for (const r of c.covers || []) if (!region[r]) region[r] = c.color;
  const trim = {}; for (const c of j.costume || []) for (const r of c.covers || []) if (region[r] === c.color && c.trim && !trim[r]) trim[r] = c.trim;
  const col = (r) => region[r] || skin;
  const sig = j.palette[3], rim = mix(sig, '#ffffff', 0.5);
  const P = (x, y) => `${(x0 + x * u).toFixed(1)},${(y0 + y * u).toFixed(1)}`;
  const poly = (pts, fill) => `<polygon points="${pts.map(([x, y]) => P(x, y)).join(' ')}" fill="${fill}" stroke="${rim}" stroke-width="1.6" stroke-linejoin="round"/>`;
  const rect = (x, y, w, hh, fill, r = 2) => `<rect x="${(x0 + x * u).toFixed(1)}" y="${(y0 + y * u).toFixed(1)}" width="${(w * u).toFixed(1)}" height="${(hh * u).toFixed(1)}" rx="${(r * u).toFixed(1)}" fill="${fill}" stroke="${rim}" stroke-width="1.6"/>`;
  const g = [];
  // signal glow behind
  g.push(`<ellipse cx="${(x0 + 0 * u).toFixed(1)}" cy="${(y0 + 48 * u).toFixed(1)}" rx="${(30 * u).toFixed(1)}" ry="${(50 * u).toFixed(1)}" fill="url(#glow-${f.id})"/>`);
  const legs = col('legs'), feet = col('feet');
  g.push(rect(-11, 52, 9.5, 41, legs), rect(1.5, 52, 9.5, 41, legs));
  g.push(rect(-12.5, 92, 11.5, 6, feet, 2.5), rect(1, 92, 11.5, 6, feet, 2.5));
  g.push(rect(-21, 22, 6.5, 16, col('upper_arms')), rect(14.5, 22, 6.5, 16, col('upper_arms')));
  g.push(rect(-21.5, 37, 6, 15, col('forearms')), rect(15.5, 37, 6, 15, col('forearms')));
  g.push(rect(-21.5, 51.5, 6, 7, col('hands'), 3), rect(15.5, 51.5, 6, 7, col('hands'), 3));
  g.push(poly([[-15, 20], [15, 20], [13, 38], [10, 52], [-10, 52], [-13, 38]], col('torso')));
  g.push(rect(-3.5, 14.5, 7, 6.5, col('neck'), 1));
  for (const c of (j.costume || []).filter(isBand)) g.push(poly([[9, 20], [15, 20], [-8, 52], [-14, 52]], c.color));
  // trim panels (a second colour down the sides), when a costume piece carries "trim"
  const tr = (r, x, y, w, hh) => (trim[r] ? `<rect x="${(x0 + x * u).toFixed(1)}" y="${(y0 + y * u).toFixed(1)}" width="${(w * u).toFixed(1)}" height="${(hh * u).toFixed(1)}" fill="${trim[r]}"/>` : '');
  g.push(tr('torso', -13.2, 24, 3.2, 26), tr('torso', 10, 24, 3.2, 26), tr('legs', -11, 54, 2.6, 37), tr('legs', 8.4, 54, 2.6, 37), tr('upper_arms', -21, 24, 2, 12), tr('upper_arms', 19, 24, 2, 12));
  g.push(`<ellipse cx="${x0.toFixed(1)}" cy="${(y0 + 8.5 * u).toFixed(1)}" rx="${(6.2 * u).toFixed(1)}" ry="${(7.6 * u).toFixed(1)}" fill="${col('head')}" stroke="${rim}" stroke-width="1.6"/>`);
  const hair = j.hair;
  if (hair && hair.color && (hair.length_cm || 0) >= 1 && !region.head) g.push(`<path d="M ${P(-6.4, 8.2)} A ${(6.4 * u).toFixed(1)} ${(7.6 * u).toFixed(1)} 0 0 1 ${P(6.4, 8.2)} L ${P(5.2, 5.4)} L ${P(-5.2, 5.4)} Z" fill="${hair.color}"/>`);
  return g.join('');
}

function card(f, x, y, W, H) {
  const { j, rows } = f, sig = j.palette[3];
  const parts = [];
  parts.push(`<defs><radialGradient id="glow-${f.id}"><stop offset="0" stop-color="${sig}" stop-opacity="0.55"/><stop offset="1" stop-color="${sig}" stop-opacity="0"/></radialGradient></defs>`);
  parts.push(`<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="10" fill="#fbf9f4" stroke="#d8d2c6"/>`);
  parts.push(`<rect x="${x}" y="${y}" width="${W}" height="8" rx="4" fill="${sig}"/>`);
  const [name, real] = f.title.split(' — ');
  parts.push(`<text x="${x + 16}" y="${y + 34}" font-size="17" font-weight="700" fill="#1a1a1f" letter-spacing="0.6">${esc(name.toUpperCase())}</text>`);
  parts.push(`<text x="${x + 16}" y="${y + 52}" font-size="11.5" fill="#6a6a72">${esc(real || '')}${real ? ' · ' : ''}${j.height} cm · id ${esc(f.id)}</text>`);
  parts.push(bodyBlock(f, x + 72, y + 72, 250));
  // swatches
  let sy = y + 70; const sx = x + 140;
  for (const r of rows) {
    const big = r.role === 'Signal';
    const h = big ? 40 : 28;
    parts.push(`<rect x="${sx}" y="${sy}" width="${big ? 56 : 40}" height="${h}" rx="5" fill="${r.hex}" stroke="#00000022"/>`);
    if (big) parts.push(`<rect x="${sx - 3}" y="${sy - 3}" width="62" height="${h + 6}" rx="7" fill="none" stroke="${mix(r.hex, '#ffffff', 0.5)}" stroke-width="2"/>`);
    parts.push(`<text x="${sx + (big ? 64 : 48)}" y="${sy + 12}" font-size="11.5" font-weight="700" fill="#1a1a1f">${esc(r.role)} <tspan font-weight="400" fill="#55555c" font-family="Menlo, monospace">${r.hex}</tspan></text>`);
    parts.push(`<text x="${sx + (big ? 64 : 48)}" y="${sy + 25}" font-size="10" fill="#6a6a72">${esc(clip(r.where.replace(/`/g, ''), big ? 34 : 38))}</text>`);
    sy += h + 8;
  }
  // materials
  let my = y + 340;
  parts.push(`<line x1="${x + 16}" x2="${x + W - 16}" y1="${my - 14}" y2="${my - 14}" stroke="#e2ddd2"/>`);
  parts.push(`<text x="${x + 16}" y="${my}" font-size="10.5" font-weight="700" fill="#1a1a1f" letter-spacing="0.8">MATERIALS</text>`);
  my += 15;
  const mats = [...(j.costume || []).map((c) => ({ ...c, prop: false })), ...(j.props || []).map((c) => ({ ...c, prop: true }))].slice(0, 9);
  for (const c of mats) {
    parts.push(`<rect x="${x + 16}" y="${my - 9}" width="10" height="10" rx="2" fill="${c.color || '#888888'}" stroke="#00000033"/>`);
    parts.push(`<text x="${x + 32}" y="${my}" font-size="10.5" fill="#33333a">${esc(clip(c.piece, 30))}${c.prop ? ' <tspan fill="#9a8a6a">(prop)</tspan>' : ''} <tspan fill="#8a8a92">· ${esc(clip(c.material || '', 26))}</tspan></text>`);
    my += 15;
  }
  return parts.join('');
}

const COLS = 6, CW = 400, CH = 490, GAP = 22, M = 40, TOP = 110;
const fighters = list.map((r) => load(r.id));
const rowsN = Math.ceil(fighters.length / COLS);
const W = M * 2 + COLS * CW + (COLS - 1) * GAP, H = TOP + rowsN * CH + (rowsN - 1) * GAP + M;
const body = fighters.map((f, i) => card(f, M + (i % COLS) * (CW + GAP), TOP + Math.floor(i / COLS) * (CH + GAP), CW, CH)).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Helvetica, Arial, sans-serif">
<rect width="${W}" height="${H}" fill="#f2efe8"/>
<text x="${M}" y="58" font-size="30" font-weight="700" fill="#1a1a1f" letter-spacing="1.5">LEAGUE OF JUSTICE — COLOUR KEY</text>
<text x="${M}" y="84" font-size="14" fill="#55555c">Each fighter's costume A palette on a body block (each region coloured by the first costume piece listed for it; skin where bare; sashes drawn as a band). Glow and rim = signal colour (rim is signal 50% to white). Source: docs/art/fighters/&lt;id&gt;.md · generated by docs/art/src/palettes.mjs</text>
${body}
</svg>`;
fs.writeFileSync(out, svg);
console.log('wrote', out, `${W}x${H}`, 'fighters=' + fighters.length);
