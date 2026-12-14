import { memo } from 'react';
import { ArrowDownLeft, ArrowUpDown, ArrowUpRight } from 'lucide-react';
import { formatDisplayBalance } from '../../features/balance/balance';
import type { TransactionHistoryItem } from '../../features/app/transactionHistory';
import { truncateAddress } from '../../features/app/utils';
import { ActivitySkeleton } from '../ui/ActivitySkeleton';
import { TokenIcon } from '../ui/TokenIcon';

type RecentActivityWidgetProps = {
  transactions: TransactionHistoryItem[];
  isHistoryLoading: boolean;
  onSeeAll: () => void;
};

export const RecentActivityWidget = memo(function RecentActivityWidget({
  transactions,
  isHistoryLoading,
  onSeeAll,
}: RecentActivityWidgetProps) {
  const showSkeleton = isHistoryLoading && transactions.length === 0;

  return (
    <section className="px-2">
      <div className="rounded-[var(--radius-sheet)] border border-white/5 bg-[color:var(--surface)] p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-[color:var(--ink)]">Recent activity</h2>
          <div className="flex items-center gap-3">
            {isHistoryLoading ? (
              <span className="flex items-center gap-1.5 text-[11px] text-[color:var(--ink-2)]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-[color:var(--accent)]"
                />
                {showSkeleton ? 'Loading…' : 'Updating…'}
              </span>
            ) : null}
            <button
              onClick={onSeeAll}
              className="focus-ring flex min-h-11 items-center rounded-full px-2 text-xs font-medium text-[color:var(--accent)] transition-colors hover:text-[color:var(--accent-soft)]"
            >
              See All →
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          {showSkeleton ? <ActivitySkeleton rows={2} compact label="Loading recent activity" /> : null}
          {!showSkeleton && transactions.slice(0, 2).map((transaction) => {
            const isSwap = transaction.type === 'swap';
            const hasCombinedSwap =
              isSwap &&
              transaction.inputSymbol &&
              transaction.outputSymbol &&
              transaction.inputValue &&
              transaction.outputValue;
            const isIncoming = transaction.direction === 'received';
            const counterparty = isIncoming ? transaction.from : transaction.to;
            const tokenDisplay = formatDisplayBalance(transaction.value);
            const StatusIcon = hasCombinedSwap
              ? ArrowUpDown
              : isIncoming
                ? ArrowDownLeft
                : ArrowUpRight;
            const statusColor = hasCombinedSwap
              ? 'text-[color:var(--accent)]'
              : isIncoming
                ? 'text-[color:var(--positive)]'
                : 'text-[color:var(--negative)]';
            const actionText = hasCombinedSwap ? 'Swap' : isIncoming ? 'Received' : 'Sent';
            const preposition = isIncoming ? 'from' : 'to';

            return (
              <div
                key={transaction.hash}
                className={`flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-white/[0.025] transition-colors duration-180 ${hasCombinedSwap ? 'bg-[color:var(--raised)]/5' : ''}`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.03] ${statusColor}`}
                >
                  <StatusIcon className={`h-4 w-4 ${statusColor}`} />
                </div>
                <div className="flex-1 min-w-0">
                  {hasCombinedSwap ? (
                    <>
                      <p className="text-sm text-[color:var(--ink)] truncate">Swap</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <TokenIcon
                          symbol={transaction.inputSymbol ?? ''}
                          size={14}
                          className="h-3.5 w-3.5 text-[8px]"
                        />
                        <span className="text-xs text-[color:var(--ink-2)] truncate">
                          {transaction.inputSymbol} → {transaction.outputSymbol}
                        </span>
                        <TokenIcon
                          symbol={transaction.outputSymbol ?? ''}
                          size={14}
                          className="h-3.5 w-3.5 text-[8px]"
                        />
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-[color:var(--ink)] truncate">
                      {actionText} {transaction.tokenSymbol} {preposition}{' '}
                      <span className="text-[color:var(--ink-2)] truncate">{truncateAddress(counterparty)}</span>
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  {hasCombinedSwap ? (
                    <div className="flex flex-col items-end gap-0.5">
                      <p className="tabular-nums text-xs font-medium text-[color:var(--negative)]">
                        -{formatDisplayBalance(transaction.inputValue ?? '0')} {transaction.inputSymbol}
                      </p>
                      <p className="tabular-nums text-xs font-medium text-[color:var(--positive)]">
                        +{formatDisplayBalance(transaction.outputValue ?? '0')} {transaction.outputSymbol}
                      </p>
                    </div>
                  ) : (
                    <p
                      className={`tabular-nums text-xs font-medium ${isIncoming ? 'text-[color:var(--positive)]' : 'text-[color:var(--negative)]'}`}
                    >
                      {isIncoming ? '+' : '-'}
                      {tokenDisplay} {transaction.tokenSymbol}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
          {!isHistoryLoading && transactions.length === 0 ? (
            <p className="py-4 text-center text-sm text-[color:var(--ink-2)]">No recent transactions</p>
          ) : null}
        </div>
      </div>
    </section>
  );
});

export default RecentActivityWidget;
