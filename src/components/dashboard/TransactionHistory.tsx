import { ArrowDownLeft, ArrowUpRight, ArrowUpDown, ExternalLink } from 'lucide-react';
import { formatDisplayBalance, formatTimestamp, STATUS_DISPLAY, type TransactionHistoryItem } from '../../features/balance/balance';
import { getChainConfig, formatTxExplorerUrl } from '../../config/chains';

type TransactionHistoryProps = {
  transactions: TransactionHistoryItem[];
  activeChainKey: string;
  isHistoryLoading: boolean;
  historyError: string | null;
  showHistory: boolean;
  onRefreshHistory: () => void;
};

export const TransactionHistory = ({
  transactions,
  activeChainKey,
  isHistoryLoading,
  historyError,
  showHistory,
  onRefreshHistory,
}: TransactionHistoryProps) => {
  const chainConfig = getChainConfig(activeChainKey);
  const chainName = chainConfig?.shortName ?? 'Chain';

  const getDirectionIcon = (transaction: TransactionHistoryItem) => {
    const isSwap = transaction.type === 'swap';
    const hasCombinedSwap = isSwap && transaction.inputSymbol && transaction.outputSymbol && transaction.inputValue && transaction.outputValue;
    const isIncoming = transaction.direction === 'received';

    if (hasCombinedSwap) {
      return <ArrowUpDown className="h-4 w-4 text-[#C2885B]" />;
    }
    return isIncoming ? (
      <ArrowDownLeft className="h-4 w-4 text-emerald-500/70" />
    ) : (
      <ArrowUpRight className="h-4 w-4 text-rose-500/70" />
    );
  };

  const getStatusColor = (transaction: TransactionHistoryItem) => {
    const isSwap = transaction.type === 'swap';
    const hasCombinedSwap = isSwap && transaction.inputSymbol && transaction.outputSymbol && transaction.inputValue && transaction.outputValue;
    const isIncoming = transaction.direction === 'received';

    if (hasCombinedSwap) return 'text-[#C2885B]';
    return isIncoming ? 'text-emerald-500' : 'text-rose-500';
  };

  const formatTransactionLine = (transaction: TransactionHistoryItem) => {
    const isSwap = transaction.type === 'swap';
    const hasCombinedSwap = isSwap && transaction.inputSymbol && transaction.outputSymbol && transaction.inputValue && transaction.outputValue;
    const isIncoming = transaction.direction === 'received';
    const counterparty = isIncoming ? transaction.from : transaction.to;
    const tokenDisplay = formatDisplayBalance(transaction.value);
    const statusDisplay = STATUS_DISPLAY[transaction.status] ?? STATUS_DISPLAY.pending;
    const directionIcon = getDirectionIcon(transaction);
    const statusColor = getStatusColor(transaction);

    const transactionLine = hasCombinedSwap ? (
      <>
        <p className="text-sm text-[#F5F3FF] truncate">Swap</p>
        <div className="flex items-center gap-1.5 mt-0.5">
          <img
            src={`https://cryptologos.cc/logos/${String(transaction.inputSymbol ?? '').toLowerCase()}-${String(transaction.inputSymbol ?? '').toLowerCase()}-logo.png`}
            alt=""
            width={14}
            height={14}
            className="h-3.5 w-3.5 rounded-full"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          />
          <span className="text-xs text-[#A1A1AA] truncate">{transaction.inputSymbol} → {transaction.outputSymbol}</span>
          <img
            src={`https://cryptologos.cc/logos/${String(transaction.outputSymbol ?? '').toLowerCase()}-${String(transaction.outputSymbol ?? '').toLowerCase()}-logo.png`}
            alt=""
            width={14}
            height={14}
            className="h-3.5 w-3.5 rounded-full"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          />
        </div>
      </>
    ) : (
      <p className="text-sm text-[#F5F3FF] truncate">
        {transaction.direction === 'received' ? 'Received' : 'Sent'} {transaction.tokenSymbol} {isIncoming ? 'from' : 'to'}{' '}
        <span className="text-[#71717A] truncate">{counterparty}</span>
      </p>
    );

    const transactionAmount = hasCombinedSwap ? (
      <div className="flex flex-col items-end gap-0.5">
        <p className="font-mono text-xs font-medium text-rose-400">-{formatDisplayBalance(transaction.inputValue ?? '0')} {transaction.inputSymbol}</p>
        <p className="font-mono text-xs font-medium text-emerald-400">+{formatDisplayBalance(transaction.outputValue ?? '0')} {transaction.outputSymbol}</p>
      </div>
    ) : (
      <p className={`font-mono text-xs font-medium ${isIncoming ? 'text-emerald-400' : 'text-rose-400'}`}>
        {isIncoming ? '+' : '-'}{tokenDisplay} {transaction.tokenSymbol}
      </p>
    );

    const transactionStatus = (
      <span className={`inline-block text-xs mt-1 ${
        transaction.status === 'ok'
          ? 'text-emerald-500'
          : transaction.status === 'error'
            ? 'text-red-400'
            : 'text-[#71717A]'
      }`}>
        {transaction.status === 'ok' ? 'OK' : statusDisplay.label}
      </span>
    );

    const transactionTimestamp = (
      <p className="text-xs text-[#71717A]">{formatTimestamp(transaction.timestamp)}</p>
    );

    return { transactionLine, transactionAmount, transactionStatus, transactionTimestamp };
  };

  if (isHistoryLoading && transactions.length === 0) {
    return (
      <section className="px-2">
        <div className="rounded-[20px] border border-white/5 bg-[#111216] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-[#F5F3FF]">Recent Activity</h3>
            <button onClick={onRefreshHistory} className="text-xs text-[#C2885B] hover:text-[#A166FF] transition-colors">
              See All →
            </button>
          </div>
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="py-2.5 border-b-0">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1B1D26] border border-white/[0.07]">
                  <div className="h-4 w-4 rounded-full bg-[#2B2B2B]" />
                </div>
                <div className="flex-1">
                  <div className="h-4 w-24 rounded bg-[#2B2B2B] mb-1" />
                  <div className="h-3 w-32 rounded bg-[#1B1D26]" />
                </div>
                <div className="text-right">
                  <div className="h-4 w-16 rounded bg-[#2B2B2B] mb-1" />
                  <div className="h-3 w-20 rounded bg-[#1B1D26]" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="px-2">
      <div className="rounded-[20px] border border-white/5 bg-[#111216] p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#F5F3FF]">Recent Activity</h3>
          <button onClick={onRefreshHistory} className="text-xs text-[#C2885B] hover:text-[#A166FF] transition-colors">
            See All →
          </button>
        </div>
        <div className="space-y-1.5">
          {transactions.length === 0 && (
            <p className="py-4 text-center text-sm text-[#71717A]">No recent transactions</p>
          )}
          {!isHistoryLoading && !historyError && transactions.length > 0 && (
            <div className="pr-1 custom-scrollbar scrollbar-hide overflow-y-auto">
              {transactions
                .filter((tx) => tx.chainKey === activeChainKey)
                .slice(0, 2)
                .map((transaction) => {
                  const { transactionLine, transactionAmount, transactionStatus, transactionTimestamp } = formatTransactionLine(transaction);
                  return (
                    <div key={transaction.hash} className="flex items-center gap-3 py-2.5 px-3 rounded-lg hover:bg-white/[0.025] transition-colors duration-180">
                      {transactionStatus}
                      <div className="flex-1 min-w-0">
                        {transactionLine}
                      </div>
                      <div className="text-right">
                        {transactionAmount}
                      </div>
                      <div className="text-right text-xs text-[#71717A]">{transactionTimestamp}</div>
                    </div>
                  );
                })}
            </div>
          )}
          {historyError && (
            <p className="py-4 text-center text-sm text-rose-400">{historyError}</p>
          )}
        </div>
      </div>
    </section>
  );
};

export default TransactionHistory;