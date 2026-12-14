#!/usr/bin/env node
import { chromium } from 'playwright';

const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
const consoleMessages = [];
page.on('console', (message) => consoleMessages.push(`${message.type()}: ${message.text()}`));
const runtimeRequests = [];
let qrOverlayWidth = 0;

page.on('pageerror', (error) => errors.push(error.message));
page.on('request', (request) => {
  if (/WalletRuntime-.*\.js/.test(request.url())) runtimeRequests.push(request.url());
});

await page.route('**/api/v2/**', async (route) => {
  const url = route.request().url();
  const json = (body) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
  if (url.endsWith('/token-balances')) return json([]);
  if (url.endsWith('/transactions')) return json({ items: [] });
  if (url.endsWith('/token-transfers')) return json({ items: [] });
  if (/\/addresses\/0x[a-fA-F0-9]{40}$/.test(url)) {
    return json({ coin_balance: '1000000000000000000' });
  }
  return json({});
});

try {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  if (runtimeRequests.length > 0) {
    throw new Error(`Wallet runtime loaded before user action: ${runtimeRequests.join(', ')}`);
  }

  await page.getByRole('button', { name: 'Try with a test wallet' }).click();
  await page.getByText('Create a PIN').waitFor({ timeout: 15_000 });
  for (const digit of ['7', '3', '9', '1']) {
    await page.getByRole('button', { name: digit, exact: true }).click();
  }
  await page.getByText('Confirm your PIN').waitFor();
  for (const digit of ['7', '3', '9', '1']) {
    await page.getByRole('button', { name: digit, exact: true }).click();
  }
  try {
    await page.getByText('Total balance').waitFor({ timeout: 15_000 });
  } catch (error) {
    await page.screenshot({ path: '/tmp/opencode/ubipay-smoke.png', fullPage: true });
    console.error('BODY TEXT:', await page.locator('body').innerText());
    console.error('CONSOLE:', consoleMessages.join(' | '));
    throw error;
  }

  await page.getByRole('button', { name: 'Receive', exact: true }).click();
  await page.getByRole('heading', { name: 'Receive' }).waitFor();
  const qrOverlay = page.locator('div.relative img[alt=""]').last();
  await qrOverlay.waitFor();
  qrOverlayWidth = await qrOverlay.evaluate((image) => image.naturalWidth);
  if (qrOverlayWidth <= 0) {
    throw new Error('QR overlay did not load.');
  }

  if (runtimeRequests.length === 0) {
    throw new Error('Wallet runtime was not requested after the setup action.');
  }
  if (errors.length > 0) {
    throw new Error(`Browser errors: ${errors.join(' | ')}`);
  }

  console.log(JSON.stringify({
    ok: true,
    initialRuntimeRequests: 0,
    runtimeRequestsAfterAction: runtimeRequests.length,
    finalText: 'Total balance',
    qrOverlayWidth,
  }, null, 2));
} finally {
  await browser.close();
}