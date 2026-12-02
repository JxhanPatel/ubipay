import { ethers } from 'ethers';
import { getChainConfig, getTokenAddress } from '../../config/chains';
import { formatTokenBalance, getAssetDecimals } from '../balance/balance';
import {
  ERC20_TRANSFER_ABI,
  NATIVE_VALUE_DECIMALS,
  getNativeAssetKeys,
  parseDisplayedToRaw,
} from './utils';
import type { TransactionHistoryItem } from './transactionHistory';

export type SendAssetPlan =
  | {
      kind: 'native';
      tx: {
        to: string;
        value: bigint;
      };
    }
  | {
      kind: 'token';
      tokenAddress: string;
      abi: string[];
      args: [string, bigint];
    };

export const buildSendTransactionPlan = (
  selectedSendAsset: { key: string; symbol: string; balance: string; decimals?: number },
  resolvedRecipient: string,
  sendAmount: string,
  chainKey?: string,
): SendAssetPlan => {
  const resolvedChainKey = chainKey ?? 'arc-testnet';
  const chainConfig = getChainConfig(resolvedChainKey);

  if (selectedSendAsset.symbol === chainConfig?.nativeCurrency?.symbol) {
    const nativeDecimals = chainConfig?.nativeCurrency?.decimals ?? NATIVE_VALUE_DECIMALS;
    const value = ethers.parseUnits(sendAmount, nativeDecimals);
    return {
      kind: 'native',
      tx: {
        to: resolvedRecipient,
        value,
      },
    };
  }

  const decimals = selectedSendAsset.decimals ?? getAssetDecimals(selectedSendAsset.symbol);
  const value = ethers.parseUnits(sendAmount, decimals);

  let tokenAddress = selectedSendAsset.key;
  if (!/^0x[a-fA-F0-9]{40}$/.test(tokenAddress)) {
    const configuredAddress = getTokenAddress(resolvedChainKey, selectedSendAsset.symbol);
    if (configuredAddress && /^0x[a-fA-F0-9]{40}$/.test(configuredAddress)) {
      tokenAddress = configuredAddress;
    }
  }
  if (!/^0x[a-fA-F0-9]{40}$/.test(tokenAddress)) {
    throw new Error(`Unable to determine the ${selectedSendAsset.symbol} contract address.`);
  }

  return {
    kind: 'token',
    tokenAddress,
    abi: ERC20_TRANSFER_ABI,
    args: [resolvedRecipient, value],
  };
};

export type SendableAssetEntry = {
  key: string;
  symbol: string;
  balance: string;
  decimals: number;
};

export type OptimisticBalanceSnapshot = {
  balance: string;
  assetBalances: SendableAssetEntry[];
  tokenAssets: SendableAssetEntry[];
};

export type OptimisticSendUpdate = {
  historyItem: TransactionHistoryItem;
  snapshot: OptimisticBalanceSnapshot;
  nextBalance: string;
  nextAssetBalances: SendableAssetEntry[];
  nextTokenAssets: SendableAssetEntry[];
};

export const decrementDisplayedBalance = (
  displayedBalance: string,
  sentAmount: string,
  decimals: number,
): string => {
  try {
    const currentRaw = parseDisplayedToRaw(displayedBalance, decimals);
    const amountRaw = parseDisplayedToRaw(sentAmount, decimals);
    const nextRaw = currentRaw > amountRaw ? currentRaw - amountRaw : 0n;
    return formatTokenBalance(nextRaw, decimals);
  } catch {
    return String(displayedBalance ?? '0');
  }
};

export const applyOptimisticAssetDecrement = (
  assets: SendableAssetEntry[],
  matchKeys: string[],
  sentAmount: string,
): SendableAssetEntry[] => {
  const normalizedKeys = new Set(matchKeys.map((key) => String(key).toLowerCase()));
  return assets.map((asset) =>
    normalizedKeys.has(String(asset.key).toLowerCase())
      ? { ...asset, balance: decrementDisplayedBalance(asset.balance, sentAmount, asset.decimals) }
      : asset,
  );
};

export const createOptimisticSendUpdate = (input: {
  hash: string;
  from: string;
  to: string;
  assetKey: string;
  symbol: string;
  amount: string;
  decimals: number;
  balance: string;
  assetBalances: SendableAssetEntry[];
  tokenAssets: SendableAssetEntry[];
  chainKey: string;
}): OptimisticSendUpdate => {
  const { hash, from, to, assetKey, symbol, amount, decimals, chainKey } = input;

  const snapshot: OptimisticBalanceSnapshot = {
    balance: input.balance,
    assetBalances: input.assetBalances.map((asset) => ({ ...asset })),
    tokenAssets: input.tokenAssets.map((asset) => ({ ...asset })),
  };

  let amountRaw = 0n;
  try {
    amountRaw = parseDisplayedToRaw(amount, decimals);
  } catch {
    amountRaw = 0n;
  }

  const historyItem: TransactionHistoryItem = {
    hash,
    from,
    to,
    value: formatTokenBalance(amountRaw, decimals),
    tokenSymbol: symbol,
    decimals,
    timestamp: Date.now(),
    chainKey,
    direction: 'sent',
    status: 'confirming',
  };

  const chainConfig = getChainConfig(chainKey);
  const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
  const isNativeSend = symbol === nativeSymbol || assetKey.startsWith('native-');
  const nativeAssetKeys = getNativeAssetKeys(chainKey);

  return {
    historyItem,
    snapshot,
    nextBalance: isNativeSend
      ? decrementDisplayedBalance(input.balance, amount, decimals)
      : input.balance,
    nextAssetBalances: applyOptimisticAssetDecrement(
      input.assetBalances,
      isNativeSend ? [...nativeAssetKeys, assetKey] : [assetKey],
      amount,
    ),
    nextTokenAssets: applyOptimisticAssetDecrement(
      input.tokenAssets,
      isNativeSend ? [...nativeAssetKeys, assetKey] : [assetKey],
      amount,
    ),
  };
};

export const reconcileOptimisticTransaction = (
  transactions: TransactionHistoryItem[],
  hash: string,
  status: 'ok' | 'error',
): TransactionHistoryItem[] => {
  const normalizedHash = String(hash ?? '').toLowerCase();
  return transactions.map((transaction) => {
    if (transaction.status !== 'confirming') {
      return transaction;
    }
    const ownHash = String(transaction.hash).toLowerCase();
    const hashesMatch = Array.isArray(transaction.hashes)
      ? transaction.hashes.some((h) => String(h).toLowerCase() === normalizedHash)
      : false;
    if (ownHash === normalizedHash || hashesMatch) {
      return { ...transaction, status };
    }
    return transaction;
  });
};

export const mergeFetchedTransactions = (
  current: TransactionHistoryItem[],
  fetched: TransactionHistoryItem[],
): TransactionHistoryItem[] => {
  const seenHashes = new Set(fetched.map((transaction) => String(transaction.hash).toLowerCase()));
  for (const transaction of fetched) {
    if (Array.isArray(transaction.hashes)) {
      for (const h of transaction.hashes) {
        seenHashes.add(String(h).toLowerCase());
      }
    }
  }
  const retained: TransactionHistoryItem[] = [];
  for (const transaction of current) {
    const normalizedHash = String(transaction.hash).toLowerCase();
    if (!seenHashes.has(normalizedHash)) {
      seenHashes.add(normalizedHash);
      retained.push(transaction);
    }
  }

  return [
    ...retained.filter((transaction) => transaction.status === 'confirming'),
    ...fetched,
    ...retained.filter((transaction) => transaction.status !== 'confirming'),
  ];
};
