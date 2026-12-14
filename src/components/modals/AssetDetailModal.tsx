import { memo } from 'react';
import { ArrowDownLeft, ArrowUpRight, RefreshCcw, Send } from 'lucide-react';
import { formatDisplayBalance, formatUsd, getAssetUsdValue } from '../../features/balance/balance';
import { type AssetOption } from '../../features/app/assets';
import type { TransactionHistoryItem } from '../../features/app/transactionHistory';
import { STATUS_DISPLAY, truncateAddress } from '../../features/app/utils';
import { ActivitySkeleton } from '../ui/ActivitySkeleton';
import { Sheet } from '../ui/Sheet';
import { TokenIcon } from '../ui/TokenIcon';

type AssetDetailModalProps = {
  selectedAssetKey: string;
  visibleAssets: AssetOption[];
  transactions: TransactionHistoryItem[];
  isHistoryLoading: boolean;
  onClose: () => void;
  onSend: (assetKey: string) => void;
  /** Opens the payment-request flow for this asset (labelled "Request"). */
  onReceive: () => void;
  onRefreshHistory: () => void;
};

const ROW_CAP = 50;

export const AssetDetailModal = memo(function AssetDetailModal({
  selectedAssetKey,
  visibleAssets,
  transactions,
  isHistoryLoading,
  onClose,
  onSend,
  onReceive,
  onRefreshHistory,
}: AssetDetailModalProps) {
  const detailAsset = visibleAssets.find((a) => a.key === selectedAssetKey) ?? {
    key: selectedAssetKey,
    symbol: 'TOKEN',
    balance: '0',
    decimals: 6,
  };
  const assetTransactions = transactions.filter((tx) => tx.tokenSymbol === detailAsset.symbol);
  const showSkeleton = isHistoryLoading && assetTransactions.length === 0;
  const usdValue = getAssetUsdValue(detailAsset.symbol, detailAsset.balance);

  return (
    <Sheet
      open
      onClose={onClose}
      variant="full"
      title={(
        <span className="flex items-center gap-3">
          <TokenIcon symbol={detailAsset.symbol} size={32} className="h-8 w-8 shrink-0" />
          <span>{detailAsset.symbol}</span>
        </span>
      )}
      description={`Available · ${detailAsset.balance}${usdValue !== null ? ` (${formatUsd(usdValue)})` : ''}`}
    >
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onSend(selectedAssetKey)}
          className="focus-ring press-effect flex min-h-12 items-center justify-center gap-2 rounded-full bg-[color:var(--accent)] px-4 py-2.5 text-sm font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)]"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          Send
        </button>
        <button
          type="button"
          onClick={onReceive}
          className="focus-ring press-effect flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-2.5 text-sm font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
        >
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          Request
        </button>
      </div>

      <div className="mb-3 mt-5 flex items-center justify-between pb-2 pt-1">
        <p className="text-sm text-[color:var(--ink-2)]">Activity</p>
        <div className="flex items-center gap-3">
          {isHistoryLoading ? (
            <span role="status" className="flex items-center gap-1.5 text-[11px] text-[color:var(--ink-2)]">
              <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[color:var(--accent)]" />
              {showSkeleton ? 'Loading…' : 'Updating…'}
            </span>
          ) : null}
          <button
            type="button"
            onClick={onRefreshHistory}
            className="focus-ring flex min-h-11 items-center gap-1.5 rounded-full px-2 text-xs text-[color:var(--ink-2)] transition-colors hover:text-[color:var(--accent)]"
          >
            <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>
      </div>

      <div aria-busy={isHistoryLoading}>
        {showSkeleton ? <ActivitySkeleton rows={4} label="Loading asset activity" /> : null}

        {!isHistoryLoading && assetTransactions.length === 0 ? (
          <div className="py-8 text-center text-sm text-[color:var(--ink-2)]">
            No {detailAsset.symbol} transactions yet.
          </div>
        ) : null}

        {assetTransactions.slice(0, ROW_CAP).map((transaction) => {
          const isSwap = transaction.type === 'swap';
          const counterparty = transaction.direction === 'sent' ? transaction.to : transaction.from;
          const tokenDisplay = formatDisplayBalance(transaction.value);
          const statusDisplay = STATUS_DISPLAY[transaction.status] ?? STATUS_DISPLAY.pending;
          const isIncoming = transaction.direction === 'received';
          return (
            <div
              key={transaction.hash}
              className={`flex items-center justify-between gap-3 rounded-[var(--radius-control)] px-2 py-3.5 transition-colors hover:bg-white/[0.025] ${transaction.status === 'error' ? 'opacity-60' : ''}`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--raised)]">
                  {isIncoming ? (
                    <ArrowDownLeft className="h-4 w-4 text-[color:var(--positive)]" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-[color:var(--negative)]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[color:var(--ink)]">
                    {isIncoming ? 'Received' : 'Sent'}
                  </p>
                  <p className="truncate text-sm text-[color:var(--ink-2)]" translate="no">{truncateAddress(counterparty)}</p>
                </div>
              </div>
              <div className="shrink-0 pl-2 text-right">
                <p
                  className={`font-semibold tabular-nums ${isSwap ? 'text-[color:var(--ink-2)]' : isIncoming ? 'text-[color:var(--positive)]' : 'text-[color:var(--negative)]'}`}
                >
                  {isIncoming ? '+' : '-'}
                  {tokenDisplay} <span translate="no">{transaction.tokenSymbol}</span>
                </p>
                <p className={`mt-1 text-xs tabular-nums ${transaction.status === 'error' ? 'text-[color:var(--negative)]' : transaction.status === 'ok' ? 'text-[color:var(--positive)]' : 'text-[color:var(--ink-2)]'}`}>
                  {statusDisplay.label}
                </p>
              </div>
            </div>
          );
        })}
        {assetTransactions.length > ROW_CAP ? (
          <p className="py-3 text-center text-xs text-[color:var(--ink-2)]">
            Showing {ROW_CAP} of {assetTransactions.length} — open Transaction history for the full list.
          </p>
        ) : null}
      </div>
    </Sheet>
  );
});

export default AssetDetailModal;
