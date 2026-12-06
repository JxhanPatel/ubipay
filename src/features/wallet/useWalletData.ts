import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { getChainConfig } from '../../config/chains';
import {
  clearTransactionDetailCache,
  fetchTransactionHistory,
  type TransactionHistoryItem,
} from '../app/transactionHistory';
import { mergeFetchedTransactions } from '../app/optimisticSend';
import { parseNativeBalance, parseTokenBalances } from '../balance/balance';
import { resetNativeAssetPlaceholder, isLatestRefresh } from '../../utils/fetchUtils';
import { ARC_EXPLORER_API_URL } from '../app/utils';
import type { ArcWallet } from '../app/utils';

export type AssetBalanceEntry = {
  key: string;
  symbol: string;
  balance: string;
  decimals: number;
};
export type TokenAssetEntry = AssetBalanceEntry;

export type WalletDataRefreshOptions = {
  /** Bypass fresh snapshot TTLs, but keep existing data visible while loading. */
  force?: boolean;
};

type WalletIdentity = {
  address: string;
  chainKey: string;
};

type WalletSnapshot = {
  balance: string;
  assetBalances: AssetBalanceEntry[];
  tokenAssets: TokenAssetEntry[];
  transactions: TransactionHistoryItem[];
  balanceUpdatedAt: number;
  historyUpdatedAt: number;
};

export type UseWalletDataReturn = {
  refreshWalletData: (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    options?: WalletDataRefreshOptions,
  ) => Promise<void>;
  refreshBalance: (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    generation?: number,
  ) => Promise<void>;
  refreshTransactionHistory: (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    generation?: number,
  ) => Promise<void>;
  clearWalletData: () => void;
  balance: string;
  isLoading: boolean;
  setIsLoading: Dispatch<SetStateAction<boolean>>;
  assetBalances: AssetBalanceEntry[];
  tokenAssets: TokenAssetEntry[];
  transactions: TransactionHistoryItem[];
  isHistoryLoading: boolean;
  historyError: string | null;
  error: string | null;
  setError: (error: string | null) => void;
  setBalance: Dispatch<SetStateAction<string>>;
  setAssetBalances: Dispatch<SetStateAction<AssetBalanceEntry[]>>;
  setTokenAssets: Dispatch<SetStateAction<TokenAssetEntry[]>>;
  setTransactions: Dispatch<SetStateAction<TransactionHistoryItem[]>>;
};

const BALANCE_TTL_MS = 15_000;
const HISTORY_TTL_MS = 30_000;
const SNAPSHOT_LIMIT = 20;

const snapshotCache = new Map<string, WalletSnapshot>();
const inFlightBalances = new Map<string, Promise<void>>();
const inFlightHistories = new Map<string, Promise<void>>();

const getIdentityKey = ({ address, chainKey }: WalletIdentity): string =>
  `${chainKey}:${address.toLowerCase()}`;

const isTransactionForIdentity = (
  transaction: TransactionHistoryItem,
  identity: WalletIdentity,
): boolean => {
  const address = identity.address.toLowerCase();
  const chainKey = transaction.chainKey ?? identity.chainKey;
  return chainKey === identity.chainKey && (
    transaction.from.toLowerCase() === address || transaction.to.toLowerCase() === address
  );
};

const scopeTransactions = (
  items: TransactionHistoryItem[],
  identity: WalletIdentity,
): TransactionHistoryItem[] => items.filter((transaction) =>
  isTransactionForIdentity(transaction, identity),
);

const getSnapshot = (key: string): WalletSnapshot | undefined => {
  const snapshot = snapshotCache.get(key);
  if (!snapshot) return undefined;
  snapshotCache.delete(key);
  snapshotCache.set(key, snapshot);
  return snapshot;
};

const updateSnapshot = (key: string, update: Partial<WalletSnapshot>): void => {
  const existing = getSnapshot(key) ?? {
    balance: '0',
    assetBalances: [],
    tokenAssets: [],
    transactions: [],
    balanceUpdatedAt: 0,
    historyUpdatedAt: 0,
  };
  if (snapshotCache.size >= SNAPSHOT_LIMIT && !snapshotCache.has(key)) {
    const oldestKey = snapshotCache.keys().next().value;
    if (oldestKey) snapshotCache.delete(oldestKey);
  }
  snapshotCache.set(key, { ...existing, ...update });
};

export const clearWalletSnapshotCache = (): void => {
  snapshotCache.clear();
  inFlightBalances.clear();
  inFlightHistories.clear();
};

const isAbortError = (error: unknown): boolean =>
  (error instanceof DOMException && error.name === 'AbortError') ||
  (error instanceof Error && error.name === 'AbortError');

export const useWalletData = (
  wallet: ArcWallet | null,
  activeChainKey: string,
): UseWalletDataReturn => {
  const [balance, setBalance] = useState('0');
  const [isLoading, setIsLoading] = useState(false);
  const [assetBalances, setAssetBalances] = useState<AssetBalanceEntry[]>([]);
  const [tokenAssets, setTokenAssets] = useState<TokenAssetEntry[]>([]);
  const [transactions, setTransactions] = useState<TransactionHistoryItem[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const balanceGenerationRef = useRef(0);
  const historyGenerationRef = useRef(0);
  const balanceAbortRef = useRef<AbortController | null>(null);
  const historyAbortRef = useRef<AbortController | null>(null);
  const identityRef = useRef('');

  const resolveTarget = useCallback((
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
  ): WalletIdentity | null => {
    const targetWallet = currentWallet ?? wallet;
    if (!targetWallet) return null;
    return {
      address: targetWallet.address,
      chainKey: chainKeyOverride ?? activeChainKey,
    };
  }, [activeChainKey, wallet]);

  const refreshBalanceInternal = useCallback(async (
    target: WalletIdentity,
    generation: number,
    signal: AbortSignal,
  ) => {
    const { address, chainKey } = target;
    const identityKey = getIdentityKey(target);
    const existingRequest = inFlightBalances.get(identityKey);
    if (existingRequest) {
      await existingRequest;
      return;
    }

    const request = (async () => {
      const chainConfig = getChainConfig(chainKey);
      const explorerApiUrl = chainConfig?.apiUrl ?? ARC_EXPLORER_API_URL;
      const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
      const nativeDecimals = chainConfig?.nativeCurrency?.decimals ?? 18;

      try {
        const [nativeResult, tokenResult] = await Promise.allSettled([
          fetch(`${explorerApiUrl}/addresses/${address}`, { signal }),
          fetch(`${explorerApiUrl}/addresses/${address}/token-balances`, { signal }),
        ]);

        if (nativeResult.status === 'rejected') {
          throw nativeResult.reason;
        }
        const nativeResponse = nativeResult.value;
        if (!nativeResponse.ok) {
          throw new Error(`Unable to fetch native balance from ${chainConfig?.name ?? 'chain'} explorer.`);
        }

        const tokenResponse = tokenResult.status === 'fulfilled' ? tokenResult.value : null;
        const tokenError = tokenResult.status === 'rejected'
          ? tokenResult.reason
          : tokenResponse && !tokenResponse.ok
            ? new Error(`Unable to fetch token balances from ${chainConfig?.name ?? 'chain'} explorer.`)
            : null;

        const [nativePayload, tokenPayload] = await Promise.all([
          nativeResponse.json(),
          tokenResponse && tokenResponse.ok ? tokenResponse.json() : Promise.resolve(null),
        ]);

        const nativeBalance = parseNativeBalance(nativePayload, address);
        const nativeBalanceFormatted = nativeBalance?.coinBalanceFormatted ?? '0';
        const normalizedAssets = tokenPayload
          ? parseTokenBalances(tokenPayload, address)
            .filter((entry) => Number(entry.balanceFormatted) > 0)
            .map((entry) => ({
              key: entry.tokenAddress,
              symbol: entry.symbol,
              balance: entry.balanceFormatted,
              decimals: entry.decimals,
            }))
          : [];
        const nextAssetBalances = [
          {
            key: `native-${nativeSymbol.toLowerCase()}`,
            symbol: nativeSymbol,
            balance: nativeBalanceFormatted,
            decimals: nativeDecimals,
          },
          ...normalizedAssets.filter((asset) => asset.symbol !== nativeSymbol),
        ];

        if (!isLatestRefresh(generation, balanceGenerationRef.current)) return;

        updateSnapshot(identityKey, {
          balance: nativeBalanceFormatted,
          tokenAssets: normalizedAssets,
          assetBalances: nextAssetBalances,
          balanceUpdatedAt: Date.now(),
        });

        setBalance(nativeBalanceFormatted);
        setTokenAssets(normalizedAssets);
        setAssetBalances(nextAssetBalances);
        setError(tokenError instanceof Error ? tokenError.message : null);
      } catch (cause) {
        if (isAbortError(cause) || !isLatestRefresh(generation, balanceGenerationRef.current)) {
          return;
        }
        setError(cause instanceof Error ? cause.message : 'Unable to fetch balance.');
      } finally {
        if (isLatestRefresh(generation, balanceGenerationRef.current)) {
          setIsLoading(false);
        }
      }
    })();

    inFlightBalances.set(identityKey, request);
    try {
      await request;
    } finally {
      if (inFlightBalances.get(identityKey) === request) {
        inFlightBalances.delete(identityKey);
      }
    }
  }, []);

  const refreshHistoryInternal = useCallback(async (
    target: WalletIdentity,
    generation: number,
    signal: AbortSignal,
  ) => {
    const { address, chainKey } = target;
    const identityKey = getIdentityKey(target);
    const existingRequest = inFlightHistories.get(identityKey);
    if (existingRequest) {
      await existingRequest;
      return;
    }

    const request = (async () => {
      try {
        const nextTransactions = await fetchTransactionHistory(address, chainKey, { signal });
        if (!isLatestRefresh(generation, historyGenerationRef.current)) return;

        setTransactions((current) => {
          const scoped = scopeTransactions(current, target);
          const merged = mergeFetchedTransactions(scoped, nextTransactions);
          updateSnapshot(identityKey, {
            transactions: merged,
            historyUpdatedAt: Date.now(),
          });
          return merged;
        });
      } catch (cause) {
        if (isAbortError(cause) || !isLatestRefresh(generation, historyGenerationRef.current)) {
          return;
        }
        setHistoryError(cause instanceof Error ? cause.message : 'Unable to fetch transaction history.');
        // Keep the current same-identity history visible on transient errors.
        // Identity changes are handled by refreshWalletData before fetching.
      } finally {
        if (isLatestRefresh(generation, historyGenerationRef.current)) {
          setIsHistoryLoading(false);
        }
      }
    })();

    inFlightHistories.set(identityKey, request);
    try {
      await request;
    } finally {
      if (inFlightHistories.get(identityKey) === request) {
        inFlightHistories.delete(identityKey);
      }
    }
  }, []);

  const refreshBalance = useCallback(async (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    generationOverride?: number,
  ) => {
    const target = resolveTarget(currentWallet, chainKeyOverride);
    if (!target) return;

    balanceAbortRef.current?.abort();
    inFlightBalances.delete(getIdentityKey(target));
    const controller = new AbortController();
    balanceAbortRef.current = controller;
    const generation = generationOverride ?? ++balanceGenerationRef.current;
    balanceGenerationRef.current = Math.max(balanceGenerationRef.current, generation);

    if (isLatestRefresh(generation, balanceGenerationRef.current)) {
      setIsLoading(true);
    }
    await refreshBalanceInternal(target, generation, controller.signal);
  }, [refreshBalanceInternal, resolveTarget]);

  const refreshTransactionHistory = useCallback(async (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    generationOverride?: number,
  ) => {
    const target = resolveTarget(currentWallet, chainKeyOverride);
    if (!target) return;

    historyAbortRef.current?.abort();
    inFlightHistories.delete(getIdentityKey(target));
    const controller = new AbortController();
    historyAbortRef.current = controller;
    const generation = generationOverride ?? ++historyGenerationRef.current;
    historyGenerationRef.current = Math.max(historyGenerationRef.current, generation);

    if (isLatestRefresh(generation, historyGenerationRef.current)) {
      setIsHistoryLoading(true);
      setHistoryError(null);
    }
    await refreshHistoryInternal(target, generation, controller.signal);
  }, [refreshHistoryInternal, resolveTarget]);

  const refreshWalletData = useCallback(async (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    options: WalletDataRefreshOptions = {},
  ) => {
    const target = resolveTarget(currentWallet, chainKeyOverride);
    if (!target) return;

    const identityKey = getIdentityKey(target);
    const identityChanged = identityRef.current !== identityKey;
    identityRef.current = identityKey;
    const snapshot = getSnapshot(identityKey);

    if (identityChanged) {
      if (snapshot) {
        setBalance(snapshot.balance);
        setAssetBalances(snapshot.assetBalances);
        setTokenAssets(snapshot.tokenAssets);
        setTransactions(snapshot.transactions);
      } else {
        const chainConfig = getChainConfig(target.chainKey);
        setBalance('0');
        setTokenAssets([]);
        setAssetBalances([
          resetNativeAssetPlaceholder(
            chainConfig?.nativeCurrency?.symbol ?? 'USDC',
            chainConfig?.nativeCurrency?.decimals ?? 18,
          ),
        ]);
        setTransactions((current) => current.filter((tx) =>
          tx.status === 'confirming' && isTransactionForIdentity(tx, target),
        ));
      }
      setError(null);
      setHistoryError(null);
    }

    const balanceFresh = !!snapshot && Date.now() - snapshot.balanceUpdatedAt < BALANCE_TTL_MS;
    const historyFresh = !!snapshot && Date.now() - snapshot.historyUpdatedAt < HISTORY_TTL_MS;
    if (!options.force && !identityChanged && balanceFresh && historyFresh) {
      return;
    }

    const balanceGeneration = ++balanceGenerationRef.current;
    const historyGeneration = ++historyGenerationRef.current;
    balanceAbortRef.current?.abort();
    historyAbortRef.current?.abort();
    inFlightBalances.delete(identityKey);
    inFlightHistories.delete(identityKey);
    const balanceController = new AbortController();
    const historyController = new AbortController();
    balanceAbortRef.current = balanceController;
    historyAbortRef.current = historyController;

    setIsLoading(true);
    setIsHistoryLoading(true);
    setHistoryError(null);

    await Promise.all([
      balanceFresh && !options.force
        ? Promise.resolve()
        : refreshBalanceInternal(target, balanceGeneration, balanceController.signal),
      historyFresh && !options.force
        ? Promise.resolve()
        : refreshHistoryInternal(target, historyGeneration, historyController.signal),
    ]);
  }, [refreshBalanceInternal, refreshHistoryInternal, resolveTarget]);

  useEffect(() => {
    if (!identityRef.current) return;
    updateSnapshot(identityRef.current, { balance, assetBalances, tokenAssets });
  }, [balance, assetBalances, tokenAssets]);

  useEffect(() => {
    if (!identityRef.current) return;
    updateSnapshot(identityRef.current, { transactions });
  }, [transactions]);

  const clearWalletData = useCallback(() => {
    balanceGenerationRef.current += 1;
    historyGenerationRef.current += 1;
    balanceAbortRef.current?.abort();
    historyAbortRef.current?.abort();
    identityRef.current = '';
    clearWalletSnapshotCache();
    clearTransactionDetailCache();
    setBalance('0');
    setIsLoading(false);
    setAssetBalances([]);
    setTokenAssets([]);
    setTransactions([]);
    setIsHistoryLoading(false);
    setHistoryError(null);
    setError(null);
  }, []);

  useEffect(() => () => {
    balanceGenerationRef.current += 1;
    historyGenerationRef.current += 1;
    balanceAbortRef.current?.abort();
    historyAbortRef.current?.abort();
  }, []);

  return {
    refreshWalletData,
    refreshBalance,
    refreshTransactionHistory,
    clearWalletData,
    balance,
    isLoading,
    setIsLoading,
    assetBalances,
    tokenAssets,
    transactions,
    isHistoryLoading,
    historyError,
    error,
    setError,
    setBalance,
    setAssetBalances,
    setTokenAssets,
    setTransactions,
  };
};