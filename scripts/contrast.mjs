// WCAG 2.1 contrast check for the design tokens in src/styles/global.css.
// Usage: node scripts/contrast.mjs   Spec: §7.2 (UI-AC12)
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
const tokens = { light: {}, dark: {} };
for (const [, name, value] of css.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
  const ld = value.match(/light-dark\((#\w+),\s*(#\w+)\)/);
  if (ld) { tokens.light[name] = ld[1]; tokens.dark[name] = ld[2]; }
  else if (/^#\w+$/.test(value.trim())) tokens.light[name] = tokens.dark[name] = value.trim();
}
const cats = Object.fromEntries([...css.matchAll(/\[data-cat='(\w+)'\] \{ --cat: (#\w+); \}/g)].map((m) => [m[1], m[2]]));

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (h) => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// color-mix(in oklab, c, white 50%)
const toOklab = (h) => {
  const [r, g, b] = rgb(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const fromOklab = ([L, A, B]) => {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const out = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return '#' + out.map((c) => { c = Math.min(1, Math.max(0, c)); c = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; return Math.round(c * 255).toString(16).padStart(2, '0'); }).join('');
};
const mixWhite = (h, p) => { const a = toOklab(h), w = toOklab('#ffffff'); return fromOklab(a.map((v, i) => v * (1 - p) + w[i] * p)); };

// [foreground, background, minimum, what]. 4.5 text, 3 large text / UI parts.
const pairs = [
  ['ink', 'paper', 4.5, 'body text'], ['ink', 'card', 4.5, 'text on cards'], ['ink', 'card-2', 4.5, 'text on Fediverse band'],
  ['muted', 'paper', 4.5, 'secondary text'], ['muted', 'card', 4.5, 'secondary text on cards'], ['muted', 'card-2', 4.5, 'secondary on band'],
  ['rust', 'paper', 4.5, 'kicker (small mono)'], ['rust', 'card', 4.5, 'board numbers'],
  ['on-rust', 'rust', 4.5, 'button text, ticket stub'],
  ['link', 'paper', 4.5, 'links'], ['link', 'card', 4.5, 'links on cards'],
  ['stamp', 'card', 4.5, 'stamp, error text'],
  ['on-sign', 'sign', 4.5, 'town sign'],
  ['edge', 'card', 3, 'field/card borders (1.4.11)'], ['edge', 'paper', 3, 'borders on paper'],
  ['rust', 'card', 3, 'focus ring on cards'], ['rust', 'paper', 3, 'focus ring'],
  ['river', 'land', 3, 'river on map (graphic)'], ['rust', 'land', 3, 'club dots on map (graphic)'],
];
let fail = 0;
for (const scheme of ['light', 'dark']) {
  const t = tokens[scheme];
  console.log(`\n${scheme === 'light' ? 'Tagschicht (light)' : 'Nachtschicht (dark)'}`);
  for (const [fg, bg, min, what] of pairs) {
    const r = ratio(t[fg], t[bg]);
    if (r < min) fail++;
    console.log(`${r >= min ? ' ok ' : 'FAIL'} ${r.toFixed(2).padStart(5)} ≥ ${min}  ${fg} on ${bg}  (${what})`);
  }
  for (const [slug, c] of Object.entries(cats)) {
    const icon = scheme === 'light' ? c : mixWhite(c, 0.5);
    for (const [fg, bg, min, what] of [['#ffffff', c, 4.5, 'pennant initial'], [icon, t.card, 3, 'pictogram on card'], [icon, t['card-2'], 3, 'pictogram on band']]) {
      const r = ratio(fg, bg);
      if (r < min) { fail++; console.log(`FAIL ${r.toFixed(2).padStart(5)} ≥ ${min}  ${slug}: ${what}`); }
    }
  }
}
// Fixed colours: footer and code blocks (same in both themes).
for (const [fg, bg, min, what] of [
  ['#e9e0d2', '#1b1714', 4.5, 'footer text'], ['#f5c400', '#1b1714', 4.5, 'footer greeting'],
  ['#e3dbcf', '#15120f', 4.5, 'JSON text'], ['#8fd0e8', '#15120f', 4.5, 'JSON keys'], ['#f2c879', '#15120f', 4.5, 'JSON strings'],
  ['#ff9a76', '#15120f', 4.5, 'JSON numbers'], ['#c3a6ff', '#15120f', 4.5, 'JSON literals'], ['#f5c400', '#15120f', 4.5, 'summary, request labels'],
]) {
  const r = ratio(fg, bg);
  if (r < min) fail++;
  console.log(`${r >= min ? ' ok ' : 'FAIL'} ${r.toFixed(2).padStart(5)} ≥ ${min}  ${what}`);
}
console.log(fail ? `\n${fail} pair(s) below WCAG AA` : '\nAll pairs meet WCAG 2.1 AA');
process.exit(fail ? 1 : 0);
