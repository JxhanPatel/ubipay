/**
 * Pure utility functions extracted from App.tsx.
 *
 * These functions have no React state dependency and can be unit-tested
 * in isolation without rendering a component.
 */

import { ethers } from 'ethers';
import { getChainConfig } from '../../config/chains';
import { formatTokenBalance } from '../../features/balance/balance';

export const ARC_RPC_URL = 'https://rpc.testnet.arc.io';
export const ARC_CHAIN_ID = 5042002;
export const ARC_NETWORK_NAME = 'Arc Testnet';
export const ARC_CURRENCY_SYMBOL = 'USDC';
export const ARC_EXPLORER_API_URL = 'https://explorer.testnet.arc.io/api/v2';
export const NATIVE_VALUE_DECIMALS = 18;

export const CHAIN_LOGO: Record<string, string> = {};

export const getExplorerUrlForChain = (chainKey: string) => {
  const chain = getChainConfig(chainKey);
  return chain?.explorerUrl ?? 'https://testnet.arcscan.app';
};

export const ERC20_TRANSFER_ABI = [
  'function transfer(address to, uint256 amount) returns (bool)',
];

export const ASSET_ICON_URLS: Record<string, string> = {};

export const isValidPrivateKey = (input: string) => {
  const normalized = input.trim();
  if (!normalized) return false;
  if (/^0x[0-9a-fA-F]{64}$/.test(normalized)) return true;

  const parts = normalized.split(/\s+/);
  const validLengths = [12, 15, 18, 21, 24];
  const isValidWordCount = validLengths.includes(parts.length);

  return isValidWordCount && parts.every((part) => part.length > 0);
};

export type ArcWallet = (ethers.Wallet & { mnemonic?: { phrase: string } }) | ethers.HDNodeWallet;

export type ScanPayload =
  | { kind: 'pay'; id: string }
  | { kind: 'request'; id: string; amount: string; note: string }
  | { kind: 'address'; id: string };

export const parseScanPayload = (rawInput: string): ScanPayload | null => {
  const trimmed = String(rawInput ?? '').trim();
  if (!trimmed) {
    return null;
  }

  const looksLikeAddress = /^0x[a-fA-F0-9]{40}$/.test(trimmed);
  if (looksLikeAddress) {
    return { kind: 'address', id: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (protocol !== 'ubipay:' && protocol !== 'arcpay:') {
      return null;
    }

    const host = parsed.host.toLowerCase();
    const lookupId = parsed.searchParams.get('id');

    if (host === 'pay' && lookupId) {
      return { kind: 'pay', id: lookupId };
    }

    if (host === 'request' && lookupId) {
      const amount = parsed.searchParams.get('amount') ?? '';
      const note = parsed.searchParams.get('note') ?? '';
      return {
        kind: 'request',
        id: lookupId,
        amount,
        note,
      };
    }

    return null;
  } catch {
    return null;
  }
};

export const parseWalletInput = (input: string): ArcWallet => {
  const normalized = input.trim();
  if (/^0x[0-9a-fA-F]{64}$/.test(normalized)) {
    return new ethers.Wallet(normalized);
  }

  const words = normalized.split(/\s+/);
  const validLengths = [12, 15, 18, 21, 24];
  if (validLengths.includes(words.length)) {
    return ethers.Wallet.fromPhrase(normalized);
  }

  throw new Error('Enter a valid 12/15/18/21/24-word seed phrase or a raw private key.');
};

export const toBigInt = (value: unknown) => {
  if (typeof value === 'bigint') {
    return value;
  }

  const rawValue = String(value ?? '0').trim();
  if (!rawValue) {
    return 0n;
  }

  if (/^0x[0-9a-fA-F]+$/.test(rawValue)) {
    return BigInt(rawValue);
  }

  return BigInt(rawValue);
};

export const formatTimestamp = (timestamp: number) => {
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return 'Just now';
  }

  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) {
    return 'Just now';
  }

  if (diffSeconds < 3600) {
    return `${Math.floor(diffSeconds / 60)}m ago`;
  }

  if (diffSeconds < 86400) {
    return `${Math.floor(diffSeconds / 3600)}h ago`;
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(timestamp);
};

export const truncateAddress = (value: string) => {
  const normalized = String(value ?? '').trim();
  if (!normalized) {
    return 'Unknown';
  }

  if (normalized.length <= 10) {
    return normalized;
  }

  return `${normalized.slice(0, 6)}...${normalized.slice(-4)}`;
};

export const STATUS_DISPLAY: Record<string, { label: string; className: string }> = {
  ok: {
    label: 'Success',
    className: 'border-emerald-700/40 bg-emerald-500/10 text-emerald-300',
  },
  error: {
    label: 'Failed',
    className: 'border-red-700/40 bg-red-500/10 text-rose-500/70',
  },
  pending: {
    label: 'Pending',
    className: 'border-white/[0.06] bg-[#16171C] text-[#A1A1AA]',
  },
  confirming: {
    label: 'Confirming',
    className: 'border-amber-600/40 bg-amber-500/10 text-amber-300 animate-pulse',
  },
};

export const normalizeExplorerStatus = (value: string) => {
  const status = String(value ?? '').trim().toLowerCase();
  if (status.includes('pending')) {
    return 'pending' as const;
  }

  if (status.includes('fail') || status.includes('error') || status.includes('rejected')) {
    return 'error' as const;
  }

  if (status === 'ok' || status === 'success') {
    return 'ok' as const;
  }

  return 'pending' as const;
};

export const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

export const isObjectRecord = (value: unknown): value is Record<string, unknown> => {
  return isPlainObject(value);
};

export const fetchTransactionDetail = async (hash: string, chainKey?: string) => {
  const chainConfig = getChainConfig(chainKey ?? 'arc-testnet');
  const explorerApiUrl = chainConfig?.apiUrl ?? ARC_EXPLORER_API_URL;
  const detailResponse = await fetch(`${explorerApiUrl}/transactions/${hash}`);
  if (!detailResponse.ok) {
    return null;
  }

  return detailResponse.json() as Promise<Record<string, unknown> | null>;
};

export const getNativeAssetKeys = (chainKey: string) => {
  const chainConfig = getChainConfig(chainKey);
  const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
  const nativeKey = `native-${nativeSymbol.toLowerCase()}`;
  return [nativeSymbol.toLowerCase(), nativeKey];
};

const ARC_NAME_HANDLE_REGEX = /^[a-z0-9][a-z0-9-]*\.arc$/i;

export const looksLikeArcNameHandle = (value: string) => {
  const input = String(value ?? '').trim();
  return ARC_NAME_HANDLE_REGEX.test(input);
};

export const parseDisplayedToRaw = (displayed: string, decimals: number) => {
  const normalized = String(displayed ?? '').replace(/,/g, '').trim() || '0';
  return ethers.parseUnits(normalized, decimals);
};
