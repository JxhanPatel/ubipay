import { memo } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowUpDown,
  ExternalLink,
} from 'lucide-react';
import type { TransactionHistoryItem } from '../../features/balance/balance';
import { formatDisplayBalance, formatTimestamp } from '../../features/balance/balance';

type TransactionHistoryProps = {
  transactions: TransactionHistoryItem[];
  activeChainKey: string;
  getExplorerUrlForChain: (chainKey: string) => string;
  onRefresh: () => void;
  isHistoryLoading: boolean;
  historyError: string | null;
};

export const TransactionHistory = memo(function TransactionHistory({
  transactions,
  activeChainKey,
  getExplorerUrlForChain,
  onRefresh,
  isHistoryLoading,
  historyError,
}: TransactionHistoryProps) {
  const transactionsForChain = transactions.filter((tx) => tx.chainKey === activeChainKey);

  if (transactionsForChain.length === 0) {
    return (
      <ul className="pr-1 custom-scrollbar scrollbar-hide overflow-y-auto">
        <li className="py-8 text-center text-sm text-[#A1A1AA]">No transactions yet.</li>
      </ul>
    );
  }

  return (
    <ul className="pr-1 custom-scrollbar scrollbar-hide overflow-y-auto space-y-4">
      {transactionsForChain.map((transaction) => {
        const isSwap = transaction.type === 'swap';
        const hasCombinedSwap = isSwap && transaction.inputSymbol && transaction.outputSymbol && transaction.inputValue && transaction.outputValue;
        const directionIcon = hasCombinedSwap ? (
          <ArrowUpDown className="h-4 w-4 text-[#C2885B]" />
        ) : transaction.direction === 'received' ? (
          <ArrowDownLeft className="h-4 w-4 text-emerald-500/70" />
        ) : (
          <ArrowUpRight className="h-4 w-4 text-rose-500/70" />
        );

        const counterparty = transaction.direction === 'sent' ? transaction.to : transaction.from;
        const tokenDisplay = formatDisplayBalance(transaction.value);
        const statusDisplay = {
          ok: { label: 'Success' },
          error: { label: 'Failed' },
          pending: { label: 'Pending' },
          confirming: { label: 'Confirming' },
        }[transaction.status] ?? { label: 'Pending' };

        const hasCombinedSwap2 = isSwap && transaction.inputSymbol && transaction.outputSymbol && transaction.inputValue && transaction.outputValue;

        const feeElement = transaction.feeValue && transaction.feeValue !== '0' ? (
          <p className="text-[11px] text-[#71717A] mt-0.5">
            Fee: {transaction.feeValue} {transaction.inputSymbol}
          </p>
        ) : null;

        return (
          <li key={transaction.hash}>
            <a
              href={`${getExplorerUrlForChain(activeChainKey)}/tx/${transaction.hash}`}
              target="_blank"
              rel="noreferrer"
              className={`block py-4 border-b-0 transition-colors duration-180 hover:bg-white/[0.025] cursor-pointer ${isSwap ? 'bg-[#16171C]/5 border-[#16171C]/20' : ''} ${transaction.status === 'error' ? 'opacity-50' : ''}`}
            >
              <div className="flex items-start justify-between gap-3 min-w-0">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1B1D26] border border-white/[0.07]">
                    {directionIcon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-[#F4F4F5] truncate">
                      {hasCombinedSwap2 ? 'Swap' : (transaction.direction === 'received' ? 'Received' : 'Sent')}
                    </p>
                    {hasCombinedSwap2 ? (
                      <p className="text-sm text-[#A1A1AA] truncate">
                        {transaction.inputSymbol} → {transaction.outputSymbol}
                      </p>
                    ) : (
                      <p className="text-sm text-[#A1A1AA] truncate">
                        {truncateAddress(counterparty)}
                      </p>
                    )}
                    <p className="text-xs text-[#71717A]">{formatTimestamp(transaction.timestamp)}</p>
                  </div>
                </div>
                <div className="text-right pl-2 shrink-0 flex flex-col items-end justify-between">
                  <div>
                    {hasCombinedSwap2 ? (
                      <>
                        <p className="font-semibold text-[#F4F4F5] font-variant-numeric-tabular">
                          -{transaction.inputValue} {transaction.inputSymbol}
                        </p>
                        <p className="font-medium text-[#A1A1AA] font-variant-numeric-tabular">
                          +{transaction.outputValue} {transaction.outputSymbol}
                        </p>
                        {feeElement}
                      </>
                    ) : (
                      <p className={`font-semibold ${transaction.direction === 'sent' ? 'text-rose-400' : 'text-emerald-400'} font-variant-numeric-tabular`}>
                        {transaction.direction === 'sent' ? '-' : '+'}{tokenDisplay} {transaction.tokenSymbol}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`inline-block text-xs mt-1 ${transaction.status === 'ok' ? 'text-emerald-500' : transaction.status === 'error' ? 'text-red-400' : 'text-[#71717A]'}`}>
                      {transaction.status === 'ok' ? 'OK' : statusDisplay.label}
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#71717A] opacity-60 group-hover:opacity-100 transition-opacity" />
                  </div>
                </div>
              </div>
            </a>
          </li>
        );
      })}
    </ul>
  );
});

function truncateAddress(value: string) {
  const normalized = String(value ?? '').trim();
  if (!normalized) return 'Unknown';
  if (normalized.length <= 10) return normalized;
  return `${normalized.slice(0, 6)}…${normalized.slice(-4)}`;
}