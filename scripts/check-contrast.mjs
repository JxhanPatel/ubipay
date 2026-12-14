#!/usr/bin/env node
// Asserts the design-token text tiers in src/index.css meet WCAG AA (>=4.5:1)
// on their grounds. Run: node scripts/check-contrast.mjs (exit 1 on failure).
import fs from 'node:fs';

const css = fs.readFileSync('src/index.css', 'utf8');
const token = (name) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token --${name} not found`);
  return m[1];
};
const lum = (hex) => {
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(1 + i, 3 + i), 16) / 255);
  const f = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const cr = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const grounds = ['ground', 'surface', 'raised'].map(token);
const checks = [
  ['ink', 'ink on grounds'], ['ink-2', 'ink-2 on grounds'], ['ink-3', 'ink-3 on grounds'],
  ['accent', 'accent (as text) on grounds'], ['positive', 'positive on grounds'], ['negative', 'negative on grounds'],
].map(([name, label]) => ({ name, label, fg: token(name) }));

let failed = 0;
for (const { name, label, fg } of checks) {
  for (const bg of grounds) {
    const ratio = cr(fg, bg);
    const ok = ratio >= 4.5;
    if (!ok) failed += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${ratio.toFixed(2)}:1  (${fg} on ${bg})`);
  }
}
const onAccent = cr(token('accent-ink'), token('accent'));
console.log(`${onAccent >= 4.5 ? 'PASS' : 'FAIL'}  accent-ink on accent: ${onAccent.toFixed(2)}:1`);
if (onAccent < 4.5) failed += 1;
const onAccentHover = cr(token('accent-ink'), token('accent-hover'));
console.log(`${onAccentHover >= 4.5 ? 'PASS' : 'FAIL'}  accent-ink on accent-hover: ${onAccentHover.toFixed(2)}:1`);
if (onAccentHover < 4.5) failed += 1;

if (failed) { console.error(`\n${failed} contrast check(s) failed`); process.exit(1); }
console.log('\nAll contrast checks passed.');
