import { getChainConfig } from '../../config/chains';
import {
  formatTokenBalance,
  getTransactionDisplayMeta,
  parseTransactionDirection,
} from '../balance/balance';
import {
  ARC_EXPLORER_API_URL,
  fetchTransactionDetail,
  isObjectRecord,
  isPlainObject,
  normalizeExplorerStatus,
} from './utils';

export type TransactionHistoryItem = {
  hash: string;
  from: string;
  to: string;
  value: string;
  tokenSymbol: string;
  decimals: number;
  timestamp: number;
  direction: 'sent' | 'received';
  type?: 'swap' | 'transfer';
  chainKey?: string;
  status: 'ok' | 'pending' | 'error' | 'confirming';
  inputSymbol?: string;
  inputValue?: string;
  outputSymbol?: string;
  outputValue?: string;
  feeValue?: string;
  hashes?: string[];
};

export type FetchTransactionHistoryOptions = {
  signal?: AbortSignal;
};

const ROUTER_ADDRESSES = new Set([
  '0xe27d5d256b370604f1ff060fb489c6a8e3f8a6d9',
]);

const APPROVE_SELECTOR = '0x095ea7b3';
const HIDDEN_APPROVE_HASH = '0xd5d81a6ee9cbc8e2fc1ddc5ee6f2c2ff3e88045831815fd66824d79796e4d9c9';
const MAX_HISTORY_ITEMS = 50;
const DETAIL_CONCURRENCY = 4;
const DETAIL_CACHE_LIMIT = 200;
const DETAIL_CACHE_TTL_MS = 5 * 60 * 1000;
const PENDING_DETAIL_CACHE_TTL_MS = 5 * 1000;

type RawTransaction = Record<string, unknown>;
type DetailCacheEntry = {
  value: RawTransaction | null;
  expiresAt: number;
};

const detailCache = new Map<string, DetailCacheEntry>();
const inFlightDetails = new Map<string, Promise<RawTransaction | null>>();

export const clearTransactionDetailCache = (): void => {
  detailCache.clear();
  inFlightDetails.clear();
};

const isAbortError = (error: unknown): boolean =>
  (error instanceof DOMException && error.name === 'AbortError') ||
  (error instanceof Error && error.name === 'AbortError');

const throwIfAborted = (signal?: AbortSignal): void => {
  if (signal?.aborted) {
    throw new DOMException('The operation was aborted.', 'AbortError');
  }
};

const getRawHash = (item: RawTransaction): string =>
  String(item.hash ?? item.transaction_hash ?? item.tx_hash ?? '').trim();

const getRawTimestamp = (item: RawTransaction): number => {
  const rawTimestamp = Number(
    item.timestamp
      ?? item.block_timestamp
      ?? item.time_stamp
      ?? item.created_at
      ?? item.time
      ?? 0,
  );
  if (Number.isFinite(rawTimestamp) && rawTimestamp > 0) {
    return rawTimestamp;
  }
  const parsed = Date.parse(String(item.timestamp ?? item.created_at ?? ''));
  return Number.isFinite(parsed) ? parsed : 0;
};

const hasTokenTransferType = (item: RawTransaction): boolean => {
  const transactionTypes = Array.isArray(item.transaction_types)
    ? item.transaction_types.map((entry) => String(entry ?? '').toLowerCase())
    : [];
  return transactionTypes.includes('token_transfer');
};

const isApproveTransaction = (rawItem: RawTransaction): boolean => {
  if (rawItem.method && String(rawItem.method).toLowerCase() === 'approve') {
    return true;
  }
  const rawInput = String(rawItem.raw_input ?? rawItem.data ?? '');
  return rawInput.toLowerCase().startsWith(APPROVE_SELECTOR);
};

const getRichnessScore = (item: RawTransaction): number => {
  const tokenTransfers = Array.isArray(item.token_transfers) ? item.token_transfers.length : 0;
  const transactionTypes = Array.isArray(item.transaction_types) ? item.transaction_types.length : 0;
  return tokenTransfers * 4 + transactionTypes + (item.token ? 2 : 0) + (item.raw_input ? 1 : 0);
};

const needsDetailEnrichment = (item: RawTransaction): boolean => {
  if (!hasTokenTransferType(item)) return false;
  const tokenTransfers = Array.isArray(item.token_transfers)
    ? item.token_transfers.filter(isObjectRecord)
    : [];
  return tokenTransfers.length === 0;
};

const readDetailCache = (key: string): DetailCacheEntry | undefined => {
  const entry = detailCache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    detailCache.delete(key);
    return undefined;
  }
  // Refresh insertion order for a small LRU.
  detailCache.delete(key);
  detailCache.set(key, entry);
  return entry;
};

const writeDetailCache = (key: string, value: RawTransaction | null): void => {
  if (detailCache.size >= DETAIL_CACHE_LIMIT) {
    const oldestKey = detailCache.keys().next().value;
    if (oldestKey) detailCache.delete(oldestKey);
  }
  const serialized = JSON.stringify(value ?? {});
  const ttl = serialized.includes('pending') ? PENDING_DETAIL_CACHE_TTL_MS : DETAIL_CACHE_TTL_MS;
  detailCache.set(key, { value, expiresAt: Date.now() + ttl });
};

const getTransactionDetailCached = async (
  hash: string,
  chainKey: string,
  signal?: AbortSignal,
): Promise<RawTransaction | null> => {
  const key = `${chainKey}:${hash.toLowerCase()}`;
  const cached = readDetailCache(key);
  if (cached !== undefined) {
    return cached.value;
  }

  const existing = inFlightDetails.get(key);
  if (existing) {
    return existing;
  }

  const request = fetchTransactionDetail(hash, chainKey, { signal })
    .then((detail) => {
      const normalized = detail && isPlainObject(detail) ? detail : null;
      writeDetailCache(key, normalized);
      return normalized;
    })
    .finally(() => {
      inFlightDetails.delete(key);
    });

  inFlightDetails.set(key, request);
  return request;
};

const mapWithConcurrency = async <T, R>(
  items: T[],
  limit: number,
  mapper: (item: T) => Promise<R>,
  signal?: AbortSignal,
): Promise<R[]> => {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  let stopped = false;

  const worker = async (): Promise<void> => {
    while (!stopped) {
      throwIfAborted(signal);
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;
      try {
        results[index] = await mapper(items[index]);
      } catch (error) {
        stopped = true;
        throw error;
      }
    }
  };

  const workerCount = Math.min(Math.max(1, limit), items.length);
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return results;
};

// Group swap-related transactions into a single combined row at the data layer.
export const groupSwapPairs = (items: TransactionHistoryItem[]): TransactionHistoryItem[] => {
  const grouped: TransactionHistoryItem[] = [];
  const used = new Set<string>();

  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    if (used.has(a.hash)) continue;
    if (a.type !== 'swap' && a.tokenSymbol !== 'USDC' && a.tokenSymbol !== 'EURC') {
      grouped.push(a);
      used.add(a.hash);
      continue;
    }

    if (a.inputSymbol && a.outputSymbol && a.inputValue && a.outputValue) {
      grouped.push(a);
      used.add(a.hash);
      continue;
    }

    for (let j = i + 1; j < items.length; j++) {
      const b = items[j];
      if (used.has(b.hash)) continue;
      if (Math.abs(a.timestamp - b.timestamp) > 5 * 60 * 1000) break;

      const sameRouter =
        ROUTER_ADDRESSES.has(String(a.to ?? '').toLowerCase()) ||
        ROUTER_ADDRESSES.has(String(b.to ?? '').toLowerCase());
      const aSymbol = String(a.tokenSymbol ?? '').toUpperCase();
      const bSymbol = String(b.tokenSymbol ?? '').toUpperCase();
      const oppositeSymbols =
        (aSymbol === 'USDC' && bSymbol === 'EURC') ||
        (aSymbol === 'EURC' && bSymbol === 'USDC');
      const oppositeDirection =
        (a.direction === 'sent' && b.direction === 'received') ||
        (a.direction === 'received' && b.direction === 'sent');

      if (sameRouter && oppositeSymbols && oppositeDirection) {
        const inputItem = a.direction === 'sent' ? a : b;
        const outputItem = a.direction === 'received' ? a : b;
        grouped.push({
          hash: a.hash,
          chainKey: a.chainKey,
          from: a.from,
          to: a.to,
          value: inputItem.value,
          tokenSymbol: inputItem.tokenSymbol,
          decimals: inputItem.decimals,
          timestamp: Math.min(a.timestamp, b.timestamp),
          direction: a.direction,
          type: 'swap',
          status:
            a.status === 'ok' && b.status === 'ok'
              ? 'ok'
              : a.status === 'error' || b.status === 'error'
                ? 'error'
                : 'pending',
          inputSymbol: inputItem.tokenSymbol ?? 'USDC',
          inputValue: inputItem.value,
          outputSymbol: outputItem.tokenSymbol ?? 'EURC',
          outputValue: outputItem.value,
          feeValue: '0.00',
          hashes: [a.hash, b.hash],
        });
        used.add(a.hash);
        used.add(b.hash);
        break;
      }
    }

    if (!used.has(a.hash)) {
      grouped.push(a);
      used.add(a.hash);
    }
  }

  return grouped;
};

const normalizeCandidate = (
  item: RawTransaction,
  detailItem: RawTransaction | null,
  normalizedAddress: string,
  nativeSymbol: string,
  resolvedChainKey: string,
): TransactionHistoryItem | null => {
  const sourceItem = detailItem && isPlainObject(detailItem) ? detailItem : item;
  if (isApproveTransaction(sourceItem)) {
    return null;
  }

  const hash = getRawHash(sourceItem) || getRawHash(item);
  if (!hash || hash.toLowerCase() === HIDDEN_APPROVE_HASH.toLowerCase()) {
    return null;
  }

  const sourceTokenTransfers = Array.isArray(sourceItem.token_transfers)
    ? sourceItem.token_transfers.filter(isObjectRecord)
    : [];
  const txFrom = String(
    (sourceItem.from as { address_hash?: string; hash?: string } | undefined)?.address_hash
      ?? (sourceItem.from as { address_hash?: string; hash?: string } | undefined)?.hash
      ?? (sourceItem.from as string | undefined)
      ?? (sourceItem.sender as string | undefined)
      ?? '',
  );
  const txTo = String(
    (sourceItem.to as { address_hash?: string; hash?: string } | undefined)?.address_hash
      ?? (sourceItem.to as { address_hash?: string; hash?: string } | undefined)?.hash
      ?? (sourceItem.to as string | undefined)
      ?? (sourceItem.receiver as string | undefined)
      ?? '',
  );
  const displayMeta = getTransactionDisplayMeta(sourceItem, normalizedAddress, nativeSymbol);
  const status = normalizeExplorerStatus(
    String(sourceItem.status ?? sourceItem.tx_status ?? sourceItem.state ?? 'ok'),
  );
  const parsedTimestamp = getRawTimestamp(sourceItem);
  const direction = parseTransactionDirection(normalizedAddress, txFrom, txTo);
  const isSwap = hasTokenTransferType(sourceItem) && sourceTokenTransfers.length > 0;

  return {
    hash,
    chainKey: resolvedChainKey,
    from: txFrom,
    to: txTo,
    value: formatTokenBalance(displayMeta.rawValue, displayMeta.decimals),
    tokenSymbol: displayMeta.symbol,
    decimals: displayMeta.decimals,
    inputSymbol: displayMeta.inputSymbol,
    outputSymbol: displayMeta.outputSymbol,
    inputValue: displayMeta.inputValue,
    outputValue: displayMeta.outputValue,
    timestamp: parsedTimestamp || Date.now(),
    direction,
    type: isSwap ? 'swap' : 'transfer',
    status,
  };
};

export const fetchTransactionHistory = async (
  address: string,
  chainKey?: string,
  options: FetchTransactionHistoryOptions = {},
): Promise<TransactionHistoryItem[]> => {
  const { signal } = options;
  const activeChainConfig = getChainConfig(chainKey ?? 'arc-testnet');
  const explorerApiUrl = activeChainConfig?.apiUrl ?? ARC_EXPLORER_API_URL;
  const resolvedChainKey = chainKey ?? 'arc-testnet';
  const nativeSymbol = activeChainConfig?.nativeCurrency?.symbol ?? 'USDC';

  const normalizedAddress = String(address ?? '').trim();
  if (!normalizedAddress) {
    return [];
  }

  throwIfAborted(signal);

  const [explorerResponse, tokenTransfersResponse] = await Promise.all([
    fetch(`${explorerApiUrl}/addresses/${normalizedAddress}/transactions`, { signal }),
    fetch(`${explorerApiUrl}/addresses/${normalizedAddress}/token-transfers`, { signal })
      .catch((error) => {
        if (isAbortError(error)) throw error;
        return null;
      }),
  ]);

  if (!explorerResponse.ok) {
    throw new Error(`Unable to load transaction history from ${activeChainConfig?.name ?? 'chain'} explorer.`);
  }

  const [payload, tokenTransfersPayload] = await Promise.all([
    explorerResponse.json(),
    tokenTransfersResponse && tokenTransfersResponse.ok
      ? tokenTransfersResponse.json().catch(() => null)
      : Promise.resolve(null),
  ]);

  const candidates = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { items?: unknown[] }).items)
      ? (payload as { items?: unknown[] }).items ?? []
      : Array.isArray((payload as { transactions?: unknown[] }).transactions)
        ? (payload as { transactions?: unknown[] }).transactions ?? []
        : Array.isArray((payload as { result?: unknown[] }).result)
          ? (payload as { result?: unknown[] }).result ?? []
          : [];

  const tokenTransfers: unknown[] = Array.isArray(tokenTransfersPayload)
    ? tokenTransfersPayload
    : Array.isArray((tokenTransfersPayload as { items?: unknown[] } | null)?.items)
      ? (tokenTransfersPayload as { items: unknown[] }).items
      : [];

  // Deduplicate/filter before any detail request. A hash present in both list
  // endpoints must never cause duplicate detail work.
  const rawByHash = new Map<string, RawTransaction>();
  for (const candidate of [...candidates, ...tokenTransfers]) {
    if (!isPlainObject(candidate) || isApproveTransaction(candidate)) continue;
    const hash = getRawHash(candidate);
    if (!hash || hash.toLowerCase() === HIDDEN_APPROVE_HASH.toLowerCase()) continue;
    const key = hash.toLowerCase();
    const existing = rawByHash.get(key);
    if (!existing || getRichnessScore(candidate) > getRichnessScore(existing)) {
      rawByHash.set(key, candidate);
    }
  }

  const rawCandidates = Array.from(rawByHash.values()).sort(
    (left, right) => getRawTimestamp(right) - getRawTimestamp(left),
  );

  // Detail data can change ordering, approval visibility, and swap metadata,
  // so an arbitrary pre-enrichment cutoff could change the final page. Enrich
  // the deduplicated set with bounded concurrency and preserve the original
  // sort/group/slice semantics instead.
  const hashesToEnrich = rawCandidates
    .filter((item) => needsDetailEnrichment(item))
    .map((item) => getRawHash(item));

  const uniqueHashesToEnrich = Array.from(new Set(hashesToEnrich.map((hash) => hash.toLowerCase())))
    .map((lowerHash) => hashesToEnrich.find((hash) => hash.toLowerCase() === lowerHash)!);

  const detailPairs = await mapWithConcurrency(
    uniqueHashesToEnrich,
    DETAIL_CONCURRENCY,
    async (hash) => {
      try {
        const detail = await getTransactionDetailCached(hash, resolvedChainKey, signal);
        return [hash.toLowerCase(), detail] as const;
      } catch (error) {
        if (isAbortError(error)) throw error;
        return [hash.toLowerCase(), null] as const;
      }
    },
    signal,
  );
  const detailByHash = new Map(detailPairs);

  const normalizedItems = rawCandidates
    .map((item) => normalizeCandidate(
      item,
      detailByHash.get(getRawHash(item).toLowerCase()) ?? null,
      normalizedAddress,
      nativeSymbol,
      resolvedChainKey,
    ))
    .filter((value): value is TransactionHistoryItem => value !== null)
    .sort((left, right) => (right.timestamp ?? 0) - (left.timestamp ?? 0));

  return groupSwapPairs(normalizedItems).slice(0, MAX_HISTORY_ITEMS);
};