import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ArcWallet } from '../app/utils';
import type { TransactionHistoryItem } from '../app/transactionHistory';
import { createDeferred, installFetchMock, jsonResponse } from '../../test/asyncTestUtils';
import { clearWalletSnapshotCache, useWalletData } from './useWalletData';

const wallet = { address: '0x1111111111111111111111111111111111111111' } as ArcWallet;

const nativeResponse = (value: string) => jsonResponse({ coin_balance: value });
const emptyTokenResponse = () => jsonResponse([]);

const pendingTransaction: TransactionHistoryItem = {
  hash: `0x${'d'.repeat(64)}`,
  from: wallet.address,
  to: '0x2222222222222222222222222222222222222222',
  value: '1',
  tokenSymbol: 'USDC',
  decimals: 18,
  timestamp: Date.now(),
  direction: 'sent',
  status: 'confirming',
  chainKey: 'arc-testnet',
};

describe('useWalletData request coordination', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearWalletSnapshotCache();
  });

  it('commits only the latest balance response when requests resolve out of order', async () => {
    const gates = Array.from({ length: 4 }, () => createDeferred<Response>());
    installFetchMock((_url, _init, call) => gates[call.sequence - 1].promise);

    const { result } = renderHook(() => useWalletData(wallet, 'arc-testnet'));

    let firstRefresh!: Promise<void>;
    act(() => {
      firstRefresh = result.current.refreshBalance(wallet, 'arc-testnet');
    });
    let secondRefresh!: Promise<void>;
    act(() => {
      secondRefresh = result.current.refreshBalance(wallet, 'arc-testnet');
    });

    await act(async () => {
      gates[2].resolve(nativeResponse('2000000000000000000'));
      gates[3].resolve(emptyTokenResponse());
      await secondRefresh;
    });
    expect(result.current.balance).toBe('2');
    expect(result.current.isLoading).toBe(false);

    await act(async () => {
      gates[0].resolve(nativeResponse('1000000000000000000'));
      gates[1].resolve(emptyTokenResponse());
      await firstRefresh;
    });

    expect(result.current.balance).toBe('2');
    expect(result.current.error).toBeNull();
  });

  it('does not surface abort errors or clear loading for a newer request', async () => {
    const secondNative = createDeferred<Response>();
    const secondTokens = createDeferred<Response>();
    let requestCount = 0;

    installFetchMock((url, init) => {
      requestCount += 1;
      if (requestCount <= 2) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      return url.endsWith('/token-balances') ? secondTokens.promise : secondNative.promise;
    });

    const { result } = renderHook(() => useWalletData(wallet, 'arc-testnet'));
    let firstRefresh!: Promise<void>;
    act(() => {
      firstRefresh = result.current.refreshBalance(wallet, 'arc-testnet');
    });
    let secondRefresh!: Promise<void>;
    act(() => {
      secondRefresh = result.current.refreshBalance(wallet, 'arc-testnet');
    });

    await act(async () => {
      secondNative.resolve(nativeResponse('3000000000000000000'));
      secondTokens.resolve(emptyTokenResponse());
      await Promise.all([firstRefresh, secondRefresh]);
    });

    expect(result.current.balance).toBe('3');
    expect(result.current.error).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('cancels and resets without allowing a late response to repopulate state', async () => {
    const native = createDeferred<Response>();
    const tokens = createDeferred<Response>();
    installFetchMock((url) => (url.endsWith('/token-balances') ? tokens.promise : native.promise));

    const { result } = renderHook(() => useWalletData(wallet, 'arc-testnet'));
    let refresh!: Promise<void>;
    act(() => {
      refresh = result.current.refreshBalance(wallet, 'arc-testnet');
      result.current.setTransactions([pendingTransaction]);
    });

    act(() => {
      result.current.clearWalletData();
    });
    await act(async () => {
      native.resolve(nativeResponse('4000000000000000000'));
      tokens.resolve(emptyTokenResponse());
      await refresh;
    });

    expect(result.current.balance).toBe('0');
    expect(result.current.transactions).toEqual([]);
    expect(result.current.isLoading).toBe(false);
  });

  it('keeps same-identity history visible when a refresh fails', async () => {
    installFetchMock(() => jsonResponse({ message: 'down' }, { status: 500 }));
    const { result } = renderHook(() => useWalletData(wallet, 'arc-testnet'));

    act(() => {
      result.current.setTransactions([pendingTransaction]);
    });
    await act(async () => {
      await result.current.refreshTransactionHistory(wallet, 'arc-testnet');
    });

    expect(result.current.transactions).toEqual([pendingTransaction]);
    expect(result.current.historyError).toContain('Unable to load transaction history');
    expect(result.current.isHistoryLoading).toBe(false);
  });
});