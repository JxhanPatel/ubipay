#!/usr/bin/env node
// UX-22 verification: decode the upright QR codes rendered by the app
// (captured in .taste-skill/audit-live-final/) with Chromium's BarcodeDetector.
// A physical-device scan remains a manual waiver (see plan §Phase 9 waivers);
// this proves the rendered codes are standards-compliant and machine-readable.
import { chromium } from 'playwright';
import path from 'node:path';

const files = [
  { label: 'Receive QR (address)', file: '.taste-skill/audit-live-final/390-06-receive.png', expect: /^0x[0-9a-fA-F]{40}$/ },
  { label: 'Request QR (payment link)', file: '.taste-skill/audit-live-final/390-07-request.png', expect: /^ubipay:\/\/request\?/ },
];
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
let failed = 0;

for (const { label, file, expect } of files) {
  const url = `file://${path.resolve(file)}`;
  await page.goto(url);
  await page.waitForTimeout(300);
  await page.addScriptTag({ path: path.resolve('node_modules/@zxing/browser/umd/zxing-browser.min.js') });
  const decoded = await page.evaluate(async () => {
    const img = document.querySelector('img');
    if (!img) return { error: 'no <img> on image page' };
    const reader = new window.ZXingBrowser.BrowserQRCodeReader();
    try {
      const result = await reader.decodeFromImageElement(img, true);
      return { values: [result.getText()] };
    } catch (e) {
      return { values: [], error: String(e) };
    }
  }).catch((e) => ({ error: e.message }));

  const values = decoded.values ?? [];
  const hit = values.find((v) => expect.test(v));
  const ok = Boolean(hit);
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: decoded=${JSON.stringify(values)}${decoded.error ? ` error=${decoded.error}` : ''}`);
}
await browser.close();
console.log(failed ? `\n${failed} QR decode check(s) failed` : '\nAll QR codes decode correctly.');
process.exit(failed ? 1 : 0);
