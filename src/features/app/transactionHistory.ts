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
  // Combined swap fields (populated by groupSwapPairs)
  inputSymbol?: string;
  inputValue?: string;
  outputSymbol?: string;
  outputValue?: string;
  feeValue?: string;
  hashes?: string[];
};

const ROUTER_ADDRESSES = new Set([
  '0xe27d5d256b370604f1ff060fb489c6a8e3f8a6d9',
]);

// Function selector for ERC-20 approve(address,uint256) = 0x095ea7b3
const APPROVE_SELECTOR = '0x095ea7b3';
// Specific approve transaction hash to hide
const HIDDEN_APPROVE_HASH = '0xd5d81a6ee9cbc8e2fc1ddc5ee6f2c2ff3e88045831815fd66824d79796e4d9c9';

const isApproveTransaction = (rawItem: Record<string, unknown>): boolean => {
  if (rawItem.method && String(rawItem.method).toLowerCase() === 'approve') {
    return true;
  }
  const rawInput = String(rawItem.raw_input ?? rawItem.data ?? '');
  return rawInput.toLowerCase().startsWith(APPROVE_SELECTOR);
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

export const fetchTransactionHistory = async (
  address: string,
  chainKey?: string,
): Promise<TransactionHistoryItem[]> => {
  const activeChainConfig = getChainConfig(chainKey ?? 'arc-testnet');
  const explorerApiUrl = activeChainConfig?.apiUrl ?? ARC_EXPLORER_API_URL;
  const resolvedChainKey = chainKey ?? 'arc-testnet';
  const nativeSymbol = activeChainConfig?.nativeCurrency?.symbol ?? 'USDC';

  const normalizedAddress = String(address ?? '').trim();
  if (!normalizedAddress) {
    return [];
  }

  // Fetch address transactions and token transfers in parallel to eliminate waterfall.
  const [explorerResponse, tokenTransfersResponse] = await Promise.all([
    fetch(`${explorerApiUrl}/addresses/${normalizedAddress}/transactions`),
    fetch(`${explorerApiUrl}/addresses/${normalizedAddress}/token-transfers`).catch(() => null),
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

  const allCandidates = [...candidates, ...tokenTransfers.filter(isObjectRecord)];

  const normalizedCandidates = await Promise.all(
    allCandidates.map(async (item): Promise<TransactionHistoryItem | null> => {
      if (!isPlainObject(item)) {
        return null;
      }

      const hash = String(item.hash ?? item.transaction_hash ?? item.tx_hash ?? '');
      if (hash.toLowerCase() === HIDDEN_APPROVE_HASH.toLowerCase()) {
        return null;
      }
      if (isApproveTransaction(item)) {
        return null;
      }

      const transactionTypes = Array.isArray(item.transaction_types)
        ? item.transaction_types.map((entry) => String(entry ?? '').toLowerCase())
        : [];
      const hasTokenTransferType = transactionTypes.includes('token_transfer');
      const detailItem = hasTokenTransferType && hash
        ? await fetchTransactionDetail(hash, resolvedChainKey)
        : null;
      const sourceItem = detailItem && isPlainObject(detailItem) ? detailItem : item;
      if (isApproveTransaction(sourceItem)) {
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
      const displayMeta = getTransactionDisplayMeta(
        sourceItem as Record<string, unknown>,
        normalizedAddress,
        nativeSymbol,
      );
      const status = normalizeExplorerStatus(
        String(sourceItem.status ?? sourceItem.tx_status ?? sourceItem.state ?? 'ok'),
      );
      const rawTimestamp = Number(
        sourceItem.timestamp
          ?? sourceItem.block_timestamp
          ?? sourceItem.time_stamp
          ?? sourceItem.created_at
          ?? sourceItem.time
          ?? 0,
      );
      const parsedTimestamp = Number.isFinite(rawTimestamp)
        ? rawTimestamp
        : Date.parse(String(sourceItem.timestamp ?? sourceItem.created_at ?? new Date().toISOString()));

      if (!hash) {
        return null;
      }

      const direction = parseTransactionDirection(normalizedAddress, txFrom, txTo);
      const isSwap = hasTokenTransferType && sourceTokenTransfers.length > 0;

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
        timestamp: Number.isFinite(parsedTimestamp) ? parsedTimestamp : Date.now(),
        direction,
        type: isSwap ? 'swap' : 'transfer',
        status,
      } satisfies TransactionHistoryItem;
    }),
  );

  const dedupedItems = normalizedCandidates
    .filter((value): value is TransactionHistoryItem => value !== null)
    .reduce<Map<string, TransactionHistoryItem>>((acc, item) => {
      const key = String(item.hash ?? '').toLowerCase();
      if (key && !acc.has(key)) {
        acc.set(key, item);
      }
      return acc;
    }, new Map());

  const sortedItems = Array.from(dedupedItems.values()).sort(
    (left, right) => (right?.timestamp ?? 0) - (left?.timestamp ?? 0),
  );

  return groupSwapPairs(sortedItems).slice(0, 50);
};
