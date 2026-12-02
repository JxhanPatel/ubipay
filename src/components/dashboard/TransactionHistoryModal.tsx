import { memo } from 'react';
import { ArrowDownLeft, ArrowUpDown, ArrowUpRight, ExternalLink, RefreshCcw, X } from 'lucide-react';
import { getChainConfig } from '../../config/chains';
import { formatDisplayBalance } from '../../features/balance/balance';
import { CHAIN_LOGO } from '../../features/app/assets';
import type { TransactionHistoryItem } from '../../features/app/transactionHistory';
import {
  STATUS_DISPLAY,
  formatTimestamp,
  getExplorerUrlForChain,
  truncateAddress,
} from '../../features/app/utils';

type TransactionHistoryModalProps = {
  transactions: TransactionHistoryItem[];
  activeChainKey: string;
  isHistoryLoading: boolean;
  historyError: string | null;
  onRefresh: () => void;
  onClose: () => void;
};

export const TransactionHistoryModal = memo(function TransactionHistoryModal({
  transactions,
  activeChainKey,
  isHistoryLoading,
  historyError,
  onRefresh,
  onClose,
}: TransactionHistoryModalProps) {
  const chainConfig = getChainConfig(activeChainKey);
  const chainLogo = CHAIN_LOGO[activeChainKey];
  const chainName = chainConfig?.name ?? chainConfig?.shortName ?? 'Chain';
  const explorerUrl = getExplorerUrlForChain(activeChainKey);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D]/95 px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-7 flex flex-col h-full">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-[#F4F4F5]">Transaction History</h3>
          <div className="flex items-center gap-2">
            <button
              onClick={onRefresh}
              className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#11131A] px-3 py-2 text-xs text-[#A1A1AA] transition-colors duration-180 hover:text-[#C2885B] hover:border-white/[0.12]"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              onClick={onClose}
              className="flex items-center justify-center w-8 h-8 rounded-full text-[#A1A1AA] hover:bg-white/[0.05] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D]"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-5 flex-1 flex flex-col overflow-y-auto">
          <div className="mb-4 flex items-center justify-between pb-2 pt-1">
            <p className="text-[11px] text-[#A1A1AA]">Recent Transactions</p>
          </div>
          <div className="pr-1 custom-scrollbar scrollbar-hide overflow-y-auto">
            {isHistoryLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="py-4 border-b-0">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B1D26] border border-white/[0.07]">
                      <div className="h-4 w-4 rounded-full bg-[#2B2B2B]" />
                    </div>
                    <div className="flex-1">
                      <div className="h-4 w-24 rounded bg-[#2B2B2B] mb-1"></div>
                      <div className="h-3 w-32 rounded bg-[#1B1D26]"></div>
                    </div>
                    <div className="text-right">
                      <div className="h-4 w-16 rounded bg-[#2B2B2B] mb-1"></div>
                      <div className="h-3 w-20 rounded bg-[#1B1D26]"></div>
                    </div>
                  </div>
                </div>
              ))
            ) : null}

            {!isHistoryLoading && historyError ? (
              <div className="py-8 text-center text-sm text-red-400">{historyError}</div>
            ) : null}

            {!isHistoryLoading && !historyError && transactions.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#A1A1AA]">No transactions yet.</div>
            ) : null}

            {!isHistoryLoading && !historyError && transactions.length > 0 ? (
              <div className="pr-1 custom-scrollbar scrollbar-hide overflow-y-auto">
                {transactions
                  .filter((tx) => tx.chainKey === activeChainKey)
                  .map((transaction) => {
                    const counterparty =
                      transaction.direction === 'sent' ? transaction.to : transaction.from;
                    const tokenDisplay = formatDisplayBalance(transaction.value);
                    const statusDisplay = STATUS_DISPLAY[transaction.status] ?? STATUS_DISPLAY.pending;
                    const isSwap = transaction.type === 'swap';
                    const hasCombinedSwap =
                      isSwap &&
                      transaction.inputSymbol &&
                      transaction.outputSymbol &&
                      transaction.inputValue &&
                      transaction.outputValue;
                    const directionIcon = hasCombinedSwap ? (
                      <ArrowUpDown className="h-4 w-4 text-[#C2885B]" />
                    ) : transaction.direction === 'received' ? (
                      <ArrowDownLeft className="h-4 w-4 text-emerald-500/70" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4 text-rose-500/70" />
                    );

                    return (
                      <a
                        key={transaction.hash}
                        href={`${explorerUrl}/tx/${transaction.hash}`}
                        target="_blank"
                        rel="noreferrer"
                        className={`block py-4 border-b-0 transition-colors duration-180 hover:bg-white/[0.025] cursor-pointer ${isSwap ? 'bg-[#16171C]/5 border-[#16171C]/20' : ''} ${transaction.status === 'error' ? 'opacity-50' : ''}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#1B1D26] border border-white/[0.07]">
                              {directionIcon}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-[#F4F4F5] truncate">
                                {hasCombinedSwap
                                  ? 'Swap'
                                  : transaction.direction === 'received'
                                    ? 'Received'
                                    : 'Sent'}
                              </p>
                              {hasCombinedSwap ? (
                                <p className="text-sm text-[#A1A1AA] truncate">
                                  {transaction.inputSymbol} → {transaction.outputSymbol}
                                </p>
                              ) : (
                                <p className="text-sm text-[#A1A1AA] truncate">
                                  {truncateAddress(counterparty)}
                                </p>
                              )}
                              {isSwap ? (
                                <p className="inline-block text-xs mt-1 ml-2 bg-[#C2885B]/10 text-[#C2885B] rounded border-[#C2885B]/20 px-1.5 py-0.5">
                                  Router
                                </p>
                              ) : null}
                              <p className="text-xs text-[#71717A]">
                                {formatTimestamp(transaction.timestamp)}
                              </p>
                            </div>
                          </div>
                          <div className="text-right pl-2 shrink-0 flex flex-col items-end justify-between">
                            <div>
                              {hasCombinedSwap ? (
                                <>
                                  <p className="font-semibold text-[#F4F4F5] font-variant-numeric-tabular">
                                    -{transaction.inputValue} {transaction.inputSymbol}
                                  </p>
                                  <p className="font-medium text-[#A1A1AA] font-variant-numeric-tabular">
                                    +{transaction.outputValue} {transaction.outputSymbol}
                                  </p>
                                  {transaction.feeValue && transaction.feeValue !== '0' ? (
                                    <p className="text-[11px] text-[#71717A] mt-0.5">
                                      Fee: {transaction.feeValue} {transaction.inputSymbol}
                                    </p>
                                  ) : null}
                                </>
                              ) : (
                                <p
                                  className={`font-semibold ${transaction.direction === 'sent' ? 'text-rose-400' : 'text-emerald-400'} font-variant-numeric-tabular`}
                                >
                                  {transaction.direction === 'sent' ? '-' : '+'}
                                  {tokenDisplay} {transaction.tokenSymbol}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <span
                                className={`inline-block text-xs ${
                                  transaction.status === 'ok'
                                    ? 'text-emerald-500'
                                    : transaction.status === 'error'
                                      ? 'text-red-400'
                                      : 'text-[#71717A]'
                                }`}
                              >
                                {transaction.status === 'ok' ? 'OK' : statusDisplay.label}
                              </span>
                              <ExternalLink className="h-3.5 w-3.5 text-[#71717A] opacity-60 group-hover:opacity-100 transition-opacity" />
                              {chainLogo ? (
                                <span className="flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#16171C] pl-1 pr-2 py-0.5">
                                  <img
                                    src={chainLogo}
                                    alt=""
                                    className="h-3.5 w-3.5 rounded-full object-cover ring-1 ring-white/10"
                                  />
                                  <span className="text-[10px] font-medium text-[#A1A1AA] leading-none">
                                    {chainName}
                                  </span>
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      </a>
                    );
                  })}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
});

export default TransactionHistoryModal;
