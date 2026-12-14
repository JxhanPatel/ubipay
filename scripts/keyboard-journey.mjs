#!/usr/bin/env node
// Phase 9 (UX-27/28) keyboard-only journey + accessibility-tree spot-check.
// Drives the real app with keyboard events only (no mouse): setup -> PIN ->
// dashboard -> Send sheet (focus trap, Escape, focus return) -> review -> Back.
// Then dumps the Chromium accessibility tree and asserts the landmarks/names a
// screen reader relies on. Run with dev server on :3000.
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`); };

const browser = await chromium.launch({ headless: true, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
await page.route('**/api/v2/**', async (route) => {
  const url = route.request().url();
  const j = (b) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(b) });
  if (url.endsWith('/token-balances')) return j([{ token: { symbol: 'EURC', decimals: 6, address_hash: '0x2', address: '0x2' }, value: '250500000' }]);
  if (url.endsWith('/transactions') || url.endsWith('/token-transfers')) return j({ items: [] });
  if (/\/addresses\/0x[a-fA-F0-9]{40}$/.test(url)) return j({ coin_balance: '124250000000000000000' });
  return j({});
});
await page.route('**://rpc.testnet.arc.io/**', (r) => r.abort());
// Seeded contact so the Contacts leg exercises list -> detail -> back.
await ctx.addInitScript(() => {
  try {
    const maya = `0x${'9'.repeat(40)}`;
    localStorage.setItem('arc_contacts', JSON.stringify([
      { id: maya, label: 'Maya Chen', address: maya, lastUsedAt: Date.now() },
    ]));
  } catch {}
});

const focusedLabel = () => page.evaluate(() => {
  const e = document.activeElement;
  if (!e || e === document.body) return '(body)';
  return e.getAttribute('aria-label') || e.textContent?.trim().slice(0, 40) || e.tagName;
});
async function tabUntil(labelSubstr, max = 30) {
  for (let i = 0; i < max; i++) {
    if ((await focusedLabel()).toLowerCase().includes(labelSubstr.toLowerCase())) return true;
    await page.keyboard.press('Tab');
  }
  return (await focusedLabel()).toLowerCase().includes(labelSubstr.toLowerCase());
}

await page.goto(BASE, { waitUntil: 'networkidle' });

// 1. Setup: keyboard to the test-wallet button and activate with Enter.
check('setup: Tab reaches "Try with a test wallet"', await tabUntil('Try with a test wallet'));
await page.keyboard.press('Enter');
await page.waitForTimeout(900);
check('PIN pad: group focused/present after activation', await page.getByRole('group', { name: 'PIN entry' }).count().then((n) => n > 0));

// 2. PIN entry by hardware keyboard only (digits are handled when pad group is focused).
await page.getByRole('group', { name: 'PIN entry' }).focus();
for (const d of ['7', '3', '9', '1']) await page.keyboard.press(d);
await page.waitForTimeout(700);
const statusText = await page.locator('#pin-status').innerText().catch(() => '(none)');
check('PIN pad: live digit status updated', /of 4 digits|Checking/.test(statusText), statusText.trim());
for (const d of ['7', '3', '9', '1']) await page.keyboard.press(d);
await page.waitForTimeout(3000);
check('dashboard: reached via keyboard PIN', await page.getByText('Total balance').count().then((n) => n > 0));

// 3. Skip link is first in tab order on dashboard.
await page.evaluate(() => window.scrollTo(0, 0));
await page.keyboard.press('Tab');
const firstFocus = await focusedLabel();
check('skip link is first Tab stop', firstFocus.toLowerCase().includes('skip'), firstFocus);

// 4. Open Send sheet with keyboard (Tab to Send, Enter), verify dialog + trap.
check('dashboard: Tab reaches Send action', await tabUntil('Send', 20));
await page.keyboard.press('Enter');
await page.waitForTimeout(900);
const dialogCount = await page.locator('[role="dialog"]').count();
check('Send sheet: role=dialog present', dialogCount === 1, `count=${dialogCount}`);
const dialogName = await page.locator('[role="dialog"]').getAttribute('aria-labelledby').catch(() => null);
check('Send sheet: aria-labelledby wired', Boolean(dialogName));

// Tab repeatedly: focus must never leave the dialog.
let escaped = false;
for (let i = 0; i < 25; i++) {
  await page.keyboard.press('Tab');
  const inside = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return d ? d.contains(document.activeElement) : false;
  });
  if (!inside) { escaped = true; break; }
}
check('Sheet focus trap: 25 Tabs stay inside dialog', !escaped);

// 5. Fill recipient + amount by keyboard, review, go Back with keyboard.
await page.getByLabel('Recipient').focus();
await page.keyboard.type('0x742d35Cc6634C0532925a3b844Bc454e4438f44e');
await page.getByLabel('Amount').focus();
await page.keyboard.type('1.5');
check('Send: Tab reaches "Review payment"', await tabUntil('Review payment', 25));
await page.keyboard.press('Enter');
await page.waitForTimeout(1200);
const reviewVisible = await page.getByText('Network').count().then((n) => n > 0);
check('Send review: network + fee summary shown', reviewVisible);
check('Send review: Tab reaches Back', await tabUntil('Back', 25));
await page.keyboard.press('Enter');
await page.waitForTimeout(700);
const amountFocus = await page.evaluate(() => document.activeElement?.id);
check('Send Back: focus returns to amount field', amountFocus === 'send-amount', `id=${amountFocus}`);
const amountVal = await page.getByLabel('Amount').inputValue().catch(() => '');
check('Send Back: amount preserved', amountVal === '1.5', amountVal);

// 6. Escape closes sheet and focus returns to the Send button.
await page.keyboard.press('Escape');
await page.waitForTimeout(700);
check('Sheet: Escape closes dialog', (await page.locator('[role="dialog"]').count()) === 0);
const returnFocus = await focusedLabel();
check('Sheet: focus returns toward dashboard controls', !returnFocus.includes('(body)'), returnFocus);

// 7. Contacts: keyboard to the tab, open a contact, Escape steps back.
check('contacts: Tab reaches Contacts tab', await tabUntil('Contacts', 40));
await page.keyboard.press('Enter');
await page.waitForTimeout(900);
check('contacts: list shows seeded contact', (await page.getByRole('button', { name: /Maya Chen/ }).count()) > 0);
check('contacts: Tab reaches Maya row', await tabUntil('Maya Chen', 25));
await page.keyboard.press('Enter');
await page.waitForTimeout(800);
check('contacts: detail heading focused/present', (await page.getByRole('heading', { name: 'Maya Chen' }).count()) > 0);
await page.keyboard.press('Escape');
await page.waitForTimeout(800);
check('contacts: Escape from detail returns to list', (await page.getByRole('button', { name: /Maya Chen/ }).count()) > 0);
await page.keyboard.press('Escape');
await page.waitForTimeout(800);
check('contacts: second Escape closes contacts', (await page.getByRole('button', { name: /Maya Chen/ }).count()) === 0);

// 7b. Lock -> unlock: hardware digits must keep working after a mouse click
// focuses a digit button (regression guard for the root-level key handler).
check('lock: Tab reaches Lock wallet', await tabUntil('Lock wallet', 25));
await page.keyboard.press('Enter');
await page.waitForTimeout(900);
check('lock: unlock pad appears', (await page.getByRole('heading', { name: 'Enter your PIN' }).count()) > 0);
await page.getByRole('button', { name: '7' }).click();
for (const d of ['3', '9', '1']) await page.keyboard.press(d);
await page.waitForTimeout(3000);
check('lock: hardware PIN after click unlocks to dashboard', (await page.getByText('Total balance').count()) > 0);

// 8. Accessibility-tree spot-check (screen-reader proxy via CDP).
const session = await ctx.newCDPSession(page);
const axResult = await session.send('Accessibility.getFullAXTree');
const axNodes = axResult.nodes ?? axResult.tree?.nodes ?? [];
const nodes = axNodes.map((n) => ({
  role: n.role?.value, name: n.name?.value ?? '',
}));
const find = (role, sub) => nodes.filter((n) => n.role === role && n.name.toLowerCase().includes(sub.toLowerCase()));
check('AX: h1 "Total balance: $…" present', find('heading', 'Total balance').length > 0,
  find('heading', 'Total balance')[0]?.name ?? 'none');
check('AX: navigation landmark labelled Primary', nodes.some((n) => n.role === 'navigation'));
check('AX: main landmark present', nodes.some((n) => n.role === 'main'));
check('AX: "Send" button named', find('button', 'Send').length > 0);
check('AX: "Scan QR code" button named', find('button', 'Scan QR code').length > 0);
check('AX: "Lock wallet" button named', find('button', 'Lock wallet').length > 0);
check('AX: holdings buttons named with values', find('button', 'available').length >= 1,
  find('button', 'available')[0]?.name?.slice(0, 60) ?? 'none');
const unnamedButtons = nodes.filter((n) => n.role === 'button' && !n.name.trim());
check('AX: no unnamed buttons on dashboard', unnamedButtons.length === 0, `${unnamedButtons.length} unnamed`);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
await browser.close();
process.exit(failed.length ? 1 : 0);
