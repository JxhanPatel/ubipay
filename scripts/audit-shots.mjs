#!/usr/bin/env node
// Visual-audit capture for the UI/UX fixes plan (.plans/ui-ux-audit-fixes.md, UX-28).
// Usage: npm run dev (port 3000), then: node scripts/audit-shots.mjs [label]
// Captures setup, PIN, dashboard and every modal at 390x844, 320x568, 768x1024, 1440x900
// into .taste-skill/audit-live-final/. Explorer APIs are mocked with seeded data.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const OUT = '.taste-skill/audit-live-final';
fs.mkdirSync(OUT, { recursive: true });
const ADDR = '0xd5f5f93bbd8fc3c2fa3f4c21be731d1811efa8b7e0868803b4fa151053e5a366';
const OTHER = `0x${'9'.repeat(40)}`;
const now = Date.now();
// Seeded contacts so captures exercise the populated list + detail, not only
// the empty state.
const CONTACT_FIXTURES = [
  { id: OTHER, label: 'Maya Chen', address: OTHER, lastUsedAt: now - 3600e3 },
  { id: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', label: '', address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', lastUsedAt: now - 2 * 86400e3 },
  { id: `0x${'3'.repeat(40)}`, label: 'José Álvarez', address: `0x${'3'.repeat(40)}`, lastUsedAt: now - 40 * 86400e3 },
];
const tx = (n, from, to, value, ago, symbol) => ({
  hash: `0x${String(n).repeat(64)}`, from, to, value, timestamp: (now - ago) / 1000,
  method: 'transfer', gas_used: '21000', fee: { value: '21000000000000' },
  token: symbol ? { symbol, decimals: '6' } : null, status: 'ok',
});
const browser = await chromium.launch({ headless: true, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });

async function makePage(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: 'dark', isMobile: w < 500, hasTouch: w < 500 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.route('**/api/v2/**', async (route) => {
    const url = route.request().url();
    const j = (b) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
    if (url.endsWith('/token-balances')) return j([
      { token: { symbol: 'EURC', decimals: 6, address_hash: '0x2', address: '0x2' }, value: '250500000' },
      { token: { symbol: 'cirBTC', decimals: 8, address_hash: '0x3', address: '0x3' }, value: '1250000' },
    ]);
    if (url.endsWith('/transactions')) return j({ items: [
      tx('a', OTHER, ADDR, '1000000000000000000', 3600e3),
      tx('b', ADDR, OTHER, '25000000000000000000', 86400e3),
      tx('c', ADDR, OTHER, '5000000000000000000', 2 * 86400e3),
    ] });
    if (url.endsWith('/token-transfers')) return j({ items: [
      { hash: `0x${'d'.repeat(64)}`, from: OTHER, to: ADDR, total: { value: '42000000', decimals: '6' }, token: { symbol: 'EURC', decimals: '6' }, timestamp: (now - 7200e3) / 1000, method: 'transfer', type: 'token_transfer' },
    ] });
    if (/\/addresses\/0x[a-fA-F0-9]{40}$/.test(url)) return j({ coin_balance: '124250000000000000000' });
    return j({});
  });
  await page.route('**://rpc.testnet.arc.io/**', (r) => r.abort());
  await ctx.addInitScript((fixtures) => {
    try { localStorage.setItem('arc_contacts', JSON.stringify(fixtures)); } catch {}
  }, CONTACT_FIXTURES);
  return { ctx, page };
}
const shot = async (page, w, name) => { await page.waitForTimeout(650); await page.screenshot({ path: `${OUT}/${w}-${name}.png` }); };
const pin = async (page) => { for (const d of ['7', '3', '9', '1']) await page.getByRole('button', { name: d, exact: true }).click(); await page.waitForTimeout(400); };
const closeAny = async (page) => { await page.getByRole('button', { name: /close/i }).first().click().catch(() => {}); await page.waitForTimeout(450); };

for (const [w, h] of [[390, 844], [320, 568], [768, 1024], [1440, 900]]) {
  const { ctx, page } = await makePage(w, h);
  const tag = `${w}`;
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await shot(page, tag, '01-setup');
  await page.getByRole('button', { name: 'Create New Wallet' }).click().catch(() => {});
  await page.waitForTimeout(1200);
  await shot(page, tag, '02-after-create');
  // If mnemonic is shown, confirm through; otherwise we are at the PIN pad already.
  const confirm = page.locator('#confirmMnemonic');
  if (await confirm.count()) { await confirm.check().catch(() => {}); await page.getByRole('button', { name: 'Continue' }).first().click().catch(() => {}); await page.waitForTimeout(700); }
  await shot(page, tag, '03-pin');
  await ctx.close();

  const s2 = await makePage(w, h); const p2 = s2.page;
  await p2.goto(BASE, { waitUntil: 'networkidle' });
  await p2.getByRole('button', { name: 'Try with a test wallet' }).click();
  await p2.waitForTimeout(700); await pin(p2); await pin(p2);
  await p2.waitForTimeout(2800);
  await shot(p2, tag, '04-dashboard');
  const flows = [
    ['Send', '05-send'], ['Receive', '06-receive'], ['Request', '07-request'], ['Swap', '08-swap'],
  ];
  for (const [label, name] of flows) {
    await p2.getByRole('button', { name: label, exact: true }).click().catch(() => {});
    await p2.waitForTimeout(800);
    if (name === '07-request') await p2.getByPlaceholder('12.50').fill('25.00').catch(() => {});
    await shot(p2, tag, name);
    await closeAny(p2);
  }
  await p2.getByRole('button', { name: 'Scan QR code' }).click().catch(() => {});
  await p2.waitForTimeout(1300); await shot(p2, tag, '09-scanner'); await closeAny(p2);
  await p2.getByRole('button', { name: 'Contacts' }).click().catch(() => {});
  await p2.waitForTimeout(900); await shot(p2, tag, '10-contacts');
  await p2.getByRole('button', { name: /Maya Chen/ }).click().catch(() => {});
  await p2.waitForTimeout(800); await shot(p2, tag, '10b-contact-detail');
  await p2.getByRole('button', { name: 'Contacts' }).first().click().catch(() => {});
  await p2.waitForTimeout(500);
  await p2.getByRole('button', { name: 'Close contacts' }).click().catch(() => {}); await p2.waitForTimeout(400);
  await p2.getByRole('button', { name: 'Settings' }).click().catch(() => {});
  await p2.waitForTimeout(900); await shot(p2, tag, '11-settings');
  await p2.getByRole('button', { name: 'Close settings' }).click().catch(() => {}); await p2.waitForTimeout(400);
  await p2.locator('button').filter({ hasText: /See all/i }).first().click().catch(() => {});
  await p2.waitForTimeout(1100); await shot(p2, tag, '12-history');
  await closeAny(p2);
  await s2.ctx.close();
  console.log('done', tag);
}
console.log('wrote', OUT, fs.readdirSync(OUT).length, 'shots');
await browser.close();
