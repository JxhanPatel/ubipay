import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearTransactionDetailCache, fetchTransactionHistory } from './transactionHistory';
import { installFetchMock, jsonResponse } from '../../test/asyncTestUtils';

const WALLET = '0x1111111111111111111111111111111111111111';
const OTHER = '0x2222222222222222222222222222222222222222';
const TOKEN_HASH = `0x${'b'.repeat(64)}`;

const nativeItem = {
  hash: `0x${'a'.repeat(64)}`,
  from: { address_hash: WALLET },
  to: { address_hash: OTHER },
  value: '1000000000000000000',
  timestamp: 1_700_000_000_000,
  status: 'ok',
  transaction_types: ['coin_transfer'],
};

const approvalItem = {
  hash: `0x${'c'.repeat(64)}`,
  from: { address_hash: WALLET },
  to: { address_hash: OTHER },
  method: 'approve',
  raw_input: '0x095ea7b3',
  timestamp: 1_700_000_000_001,
  status: 'ok',
  transaction_types: ['token_transfer'],
};

const tokenItem = {
  hash: TOKEN_HASH,
  from: { address_hash: WALLET },
  to: { address_hash: OTHER },
  timestamp: 1_700_000_000_002,
  status: 'ok',
  transaction_types: ['token_transfer'],
  token: { symbol: 'USDC', decimals: '6' },
  total: { value: '123450000' },
  token_transfers: [
    {
      from: { address_hash: WALLET },
      to: { address_hash: OTHER },
      token: { symbol: 'USDC', decimals: '6' },
      total: { value: '123450000' },
    },
  ],
};

const tokenDetail = {
  ...tokenItem,
  token_transfers: tokenItem.token_transfers,
};

describe('fetchTransactionHistory request efficiency', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearTransactionDetailCache();
  });

  it('skips detail work when the list already contains token transfer data', async () => {
    const mock = installFetchMock((url) => {
      if (url.endsWith('/transactions')) {
        return jsonResponse({ items: [nativeItem, tokenItem, approvalItem] });
      }
      if (url.endsWith('/token-transfers')) {
        // The same token transaction appears in both explorer collections.
        return jsonResponse({ items: [{ ...tokenItem }] });
      }
      if (url.endsWith(`/transactions/${TOKEN_HASH}`)) {
        return jsonResponse(tokenDetail);
      }
      return jsonResponse({}, { status: 404 });
    });

    const result = await fetchTransactionHistory(WALLET, 'arc-testnet');
    const detailCalls = mock.calls.filter((call) =>
      call.url.endsWith(`/transactions/${TOKEN_HASH}`),
    );

    expect(mock.calls).toHaveLength(2);
    expect(detailCalls).toHaveLength(0);
    expect(result.map((item) => item.hash)).toEqual([
      TOKEN_HASH,
      nativeItem.hash,
    ]);
    expect(result.find((item) => item.hash === TOKEN_HASH)).toMatchObject({
      tokenSymbol: 'USDC',
      value: '123.45',
      direction: 'sent',
      status: 'ok',
    });
  });

  it('deduplicates enrichment by hash and bounds detail concurrency', async () => {
    const tokenItems = Array.from({ length: 9 }, (_, index) => ({
      ...tokenItem,
      hash: `0x${(index + 1).toString(16).padStart(64, '0')}`,
      timestamp: 1_700_000_000_000 + index,
      token_transfers: undefined,
    }));
    let releaseDetails!: () => void;
    const detailGate = new Promise<void>((resolve) => {
      releaseDetails = resolve;
    });
    let activeDetails = 0;
    let maxActiveDetails = 0;

    const mock = installFetchMock(async (url) => {
      if (url.endsWith('/transactions')) {
        return jsonResponse({ items: tokenItems.slice(0, 5) });
      }
      if (url.endsWith('/token-transfers')) {
        return jsonResponse({ items: tokenItems });
      }
      if (url.includes('/transactions/0x')) {
        activeDetails += 1;
        maxActiveDetails = Math.max(maxActiveDetails, activeDetails);
        await detailGate;
        activeDetails -= 1;
        const hash = url.split('/transactions/')[1];
        return jsonResponse({ ...tokenDetail, hash });
      }
      return jsonResponse({}, { status: 404 });
    });

    const pending = fetchTransactionHistory(WALLET, 'arc-testnet');
    await vi.waitFor(() => {
      expect(mock.calls.filter((call) => call.url.includes('/transactions/0x')).length).toBe(4);
    });
    expect(maxActiveDetails).toBe(4);
    releaseDetails();
    const result = await pending;

    const detailCalls = mock.calls.filter((call) => call.url.includes('/transactions/0x'));
    expect(detailCalls).toHaveLength(9);
    expect(new Set(detailCalls.map((call) => call.url)).size).toBe(9);
    expect(result).toHaveLength(9);
  });

  it('falls back to list data when one detail request fails', async () => {
    const tokenWithoutTransfers = {
      ...tokenItem,
      token_transfers: undefined,
    };
    const mock = installFetchMock((url) => {
      if (url.endsWith('/transactions')) {
        return jsonResponse({ items: [tokenWithoutTransfers] });
      }
      if (url.endsWith('/token-transfers')) {
        return jsonResponse({ items: [] });
      }
      if (url.endsWith(`/transactions/${TOKEN_HASH}`)) {
        return jsonResponse({ message: 'unavailable' }, { status: 500 });
      }
      return jsonResponse({}, { status: 404 });
    });

    const result = await fetchTransactionHistory(WALLET, 'arc-testnet');
    expect(mock.calls).toHaveLength(3);
    expect(result).toHaveLength(1);
    expect(result[0].hash).toBe(TOKEN_HASH);
  });
});