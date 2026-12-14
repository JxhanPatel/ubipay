import { memo, useState } from 'react';
import { ArrowDownLeft, ArrowUpDown, ArrowUpRight, ExternalLink, RefreshCcw } from 'lucide-react';
import { getChainConfig } from '../../config/chains';
import { formatDisplayBalance } from '../../features/balance/balance';
import type { TransactionHistoryItem } from '../../features/app/transactionHistory';
import {
  STATUS_DISPLAY,
  formatTimestamp,
  getExplorerUrlForChain,
  truncateAddress,
} from '../../features/app/utils';
import { ActivitySkeleton } from '../ui/ActivitySkeleton';
import { Sheet } from '../ui/Sheet';

type TransactionHistoryModalProps = {
  transactions: TransactionHistoryItem[];
  activeChainKey: string;
  isHistoryLoading: boolean;
  historyError: string | null;
  onRefresh: () => void;
  onClose: () => void;
};

const ROW_CAP = 50;

export const TransactionHistoryModal = memo(function TransactionHistoryModal({
  transactions,
  activeChainKey,
  isHistoryLoading,
  historyError,
  onRefresh,
  onClose,
}: TransactionHistoryModalProps) {
  const [showAll, setShowAll] = useState(false);
  const chainConfig = getChainConfig(activeChainKey);
  const chainName = chainConfig?.name ?? chainConfig?.shortName ?? 'Chain';
  const explorerUrl = getExplorerUrlForChain(activeChainKey);
  // Filter first, then decide emptiness (UX-25): transactions from other chains
  // must not turn this chain's empty state into a blank panel.
  const chainTransactions = transactions.filter((tx) => tx.chainKey === activeChainKey);
  const showSkeleton = isHistoryLoading && chainTransactions.length === 0;
  const visible = showAll ? chainTransactions : chainTransactions.slice(0, ROW_CAP);

  return (
    <Sheet
      open
      onClose={onClose}
      variant="full"
      title="Transaction history"
      description={chainName}
      headerActions={(
        <button
          type="button"
          onClick={onRefresh}
          className="focus-ring flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-3.5 py-2 text-xs text-[color:var(--ink-2)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Refresh
        </button>
      )}
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-[color:var(--ink-2)]">Recent transactions</p>
        {isHistoryLoading ? (
          <span role="status" className="flex items-center gap-1.5 text-[11px] text-[color:var(--ink-2)]">
            <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[color:var(--accent)]" />
            {showSkeleton ? 'Loading…' : 'Updating…'}
          </span>
        ) : null}
      </div>

      <div aria-busy={isHistoryLoading}>
        {showSkeleton ? <ActivitySkeleton rows={4} label="Loading transactions" /> : null}

        {!isHistoryLoading && historyError ? (
          <div role="alert" className="py-8 text-center">
            <p className="text-sm text-[color:var(--negative)]">{historyError}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="focus-ring mt-4 min-h-11 rounded-full border border-white/10 px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
            >
              Try again
            </button>
          </div>
        ) : null}

        {!isHistoryLoading && !historyError && chainTransactions.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm text-[color:var(--ink-2)]">No transactions on {chainName} yet.</p>
            <p className="mt-2 text-xs text-[color:var(--ink-3)]">Sends and receives on this network will appear here.</p>
          </div>
        ) : null}

        {visible.map((transaction) => {
          const counterparty = transaction.direction === 'sent' ? transaction.to : transaction.from;
          const tokenDisplay = formatDisplayBalance(transaction.value);
          const statusDisplay = STATUS_DISPLAY[transaction.status] ?? STATUS_DISPLAY.pending;
          const isSwap = transaction.type === 'swap';
          const hasCombinedSwap = Boolean(
            isSwap && transaction.inputSymbol && transaction.outputSymbol && transaction.inputValue && transaction.outputValue,
          );
          const isIncoming = transaction.direction === 'received';
          return (
            <a
              key={transaction.hash}
              href={`${explorerUrl}/tx/${transaction.hash}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`${hasCombinedSwap ? 'Swap' : isIncoming ? 'Received' : 'Sent'} ${tokenDisplay} ${transaction.tokenSymbol ?? ''}, ${statusDisplay.label}. View on explorer`}
              className={`focus-ring flex items-start justify-between gap-3 rounded-[var(--radius-control)] px-2 py-3.5 transition-colors hover:bg-white/[0.025] ${transaction.status === 'error' ? 'opacity-60' : ''}`}
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--raised)]">
                  {hasCombinedSwap ? (
                    <ArrowUpDown className="h-4 w-4 text-[color:var(--accent)]" aria-hidden="true" />
                  ) : isIncoming ? (
                    <ArrowDownLeft className="h-4 w-4 text-[color:var(--positive)]" aria-hidden="true" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-[color:var(--negative)]" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-[color:var(--ink)]">
                    {hasCombinedSwap ? 'Swap' : isIncoming ? 'Received' : 'Sent'}
                  </p>
                  <p className="truncate text-sm text-[color:var(--ink-2)]" translate="no">
                    {hasCombinedSwap ? `${transaction.inputSymbol} → ${transaction.outputSymbol}` : truncateAddress(counterparty)}
                  </p>
                  {isSwap && !hasCombinedSwap ? (
                    <p className="mt-1 inline-block rounded border border-[color:var(--accent)]/20 bg-[color:var(--accent)]/10 px-1.5 py-0.5 text-xs text-[color:var(--accent)]">
                      Router
                    </p>
                  ) : null}
                  <p className="text-xs tabular-nums text-[color:var(--ink-2)]">{formatTimestamp(transaction.timestamp)}</p>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end pl-2 text-right">
                {hasCombinedSwap ? (
                  <>
                    <p className="font-semibold tabular-nums text-[color:var(--negative)]">
                      -{transaction.inputValue} <span translate="no">{transaction.inputSymbol}</span>
                    </p>
                    <p className="font-medium tabular-nums text-[color:var(--positive)]">
                      +{transaction.outputValue} <span translate="no">{transaction.outputSymbol}</span>
                    </p>
                    {transaction.feeValue && transaction.feeValue !== '0' ? (
                      <p className="mt-0.5 text-[11px] tabular-nums text-[color:var(--ink-2)]">
                        Fee: {transaction.feeValue} {transaction.inputSymbol}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className={`flex items-center gap-1 font-semibold tabular-nums ${isIncoming ? 'text-[color:var(--positive)]' : 'text-[color:var(--negative)]'}`}>
                    {isIncoming ? '+' : '-'}{tokenDisplay} <span translate="no">{transaction.tokenSymbol}</span>
                  </p>
                )}
                <p className="mt-1 flex items-center gap-1.5 text-xs tabular-nums">
                  <span className={transaction.status === 'ok' ? 'text-[color:var(--positive)]' : transaction.status === 'error' ? 'text-[color:var(--negative)]' : 'text-[color:var(--ink-2)]'}>
                    {statusDisplay.label}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-[color:var(--ink-3)]" aria-hidden="true" />
                </p>
              </div>
            </a>
          );
        })}

        {!showAll && chainTransactions.length > ROW_CAP ? (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="focus-ring mx-auto mt-2 flex min-h-11 items-center rounded-full border border-white/10 px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
          >
            Show all {chainTransactions.length} transactions
          </button>
        ) : null}
      </div>
    </Sheet>
  );
});

export default TransactionHistoryModal;
