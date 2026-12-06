#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';

const dist = resolve(process.cwd(), 'dist');
const htmlPath = resolve(dist, 'index.html');
if (!existsSync(htmlPath)) {
  console.error('dist/index.html is missing. Run the production build first.');
  process.exit(1);
}

const html = readFileSync(htmlPath, 'utf8');
const initialAssets = Array.from(
  html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g),
  (match) => match[1],
);

const INITIAL_JS_GZIP_BUDGET = 125 * 1024;
let initialJsGzip = 0;
let failed = false;

for (const asset of initialAssets) {
  const filePath = resolve(dist, `.${asset}`);
  if (!existsSync(filePath)) continue;
  const bytes = readFileSync(filePath);
  const gzipBytes = gzipSync(bytes).byteLength;
  const isJs = asset.endsWith('.js');
  if (isJs) initialJsGzip += gzipBytes;
  if (isJs && /WalletRuntime|esm-/.test(asset)) {
    console.error(`FAIL: eager runtime/scanner chunk in initial HTML: ${asset}`);
    failed = true;
  }
  console.log(`${asset}: ${(bytes.length / 1024).toFixed(2)} kB, gzip ${(gzipBytes / 1024).toFixed(2)} kB`);
}

console.log(`Initial JS gzip total: ${(initialJsGzip / 1024).toFixed(2)} kB (budget 125.00 kB)`);
if (initialJsGzip > INITIAL_JS_GZIP_BUDGET) {
  console.error('FAIL: initial JavaScript exceeds budget.');
  failed = true;
}

process.exit(failed ? 1 : 0);