import { memo } from 'react';
import { ArrowDownLeft, ArrowUpRight, RefreshCcw, Send, Upload, X } from 'lucide-react';
import { formatDisplayBalance } from '../../features/balance/balance';
import { ASSET_ICON_URLS, type AssetOption } from '../../features/app/assets';
import type { TransactionHistoryItem } from '../../features/app/transactionHistory';
import { STATUS_DISPLAY, truncateAddress } from '../../features/app/utils';

type AssetDetailModalProps = {
  selectedAssetKey: string;
  visibleAssets: AssetOption[];
  transactions: TransactionHistoryItem[];
  isHistoryLoading: boolean;
  onClose: () => void;
  onSend: (assetKey: string) => void;
  onReceive: () => void;
  onRefreshHistory: () => void;
};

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
  const iconUrl =
    ASSET_ICON_URLS[detailAsset.symbol] ??
    `https://cryptologos.cc/logos/${detailAsset.symbol.toLowerCase()}-${detailAsset.symbol.toLowerCase()}-logo.png`;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D] px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6 flex flex-col h-full">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <img
              src={iconUrl}
              alt={`${detailAsset.symbol} icon`}
              width={32}
              height={32}
              className="h-8 w-8 rounded-full"
              onError={(event) => {
                event.currentTarget.style.display = 'none';
                const f = document.createElement('div');
                f.className =
                  'flex h-8 w-8 items-center justify-center rounded-full border border-[#C2885B]/20 bg-[#C2885B]/[0.06] text-[11px] font-semibold text-[#C2885B]';
                f.textContent = detailAsset.symbol.slice(0, 2).toUpperCase();
                event.currentTarget.parentElement?.appendChild(f);
              }}
            />
            <div>
              <h3 className="text-xl font-semibold text-[#F5F3FF]">{detailAsset.symbol}</h3>
              <p className="text-small text-[#71717A]">Available · {detailAsset.balance}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex items-center justify-center w-8 h-8 rounded-full text-[#71717A] hover:bg-[#C2885B]/[0.06] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D]"
            aria-label="Close"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <button
            onClick={() => onSend(selectedAssetKey)}
            className="flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#C2885B] px-4 py-2.5 text-sm font-medium text-white transition-normal hover:bg-[#C27750] active:scale-98"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
          <button
            onClick={onReceive}
            className="flex flex-1 items-center justify-center gap-2 rounded-[10px] border border-white/[0.08] bg-[#0F1115] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#12141B] hover:border-[#C2885B]/20 active:scale-98"
          >
            <Upload className="h-4 w-4" />
            Receive
          </button>
        </div>

        <div className="mb-3 flex items-center justify-between pb-2 pt-1">
          <p className="text-small text-[#71717A]">Activity</p>
          <button
            onClick={onRefreshHistory}
            className="flex items-center gap-1.5 text-xs text-[#A1A1AA] transition-colors duration-180 hover:text-[#C2885B]"
          >
            <RefreshCcw className="h-3 w-3" />
            Refresh
          </button>
        </div>

        <div className="pr-1 custom-scrollbar scrollbar-hide overflow-y-auto">
          {isHistoryLoading && transactions.length === 0 ? (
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

          {!isHistoryLoading && assetTransactions.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#A1A1AA]">
              No {detailAsset.symbol} transactions yet.
            </div>
          ) : null}

          {assetTransactions.map((transaction) => {
            const isSwap = transaction.type === 'swap';
            const counterparty = transaction.direction === 'sent' ? transaction.to : transaction.from;
            const tokenDisplay = formatDisplayBalance(transaction.value);
            const statusDisplay = STATUS_DISPLAY[transaction.status] ?? STATUS_DISPLAY.pending;
            const directionIcon =
              transaction.direction === 'received' ? (
                <ArrowDownLeft className="h-4 w-4 text-emerald-500/70" />
              ) : (
                <ArrowUpRight className="h-4 w-4 text-rose-500/70" />
              );

            return (
              <div
                key={transaction.hash}
                className={`py-4 border-b-0 transition-colors duration-180 hover:bg-white/[0.025] ${isSwap ? 'bg-[#16171C]/5 border-[#16171C]/20' : ''} ${transaction.status === 'error' ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1B1D26] border border-white/[0.07]">
                      {directionIcon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#F4F4F5] truncate">
                        {transaction.direction === 'received' ? 'Received' : 'Sent'}
                      </p>
                      <p className="text-sm text-[#A1A1AA] truncate">{truncateAddress(counterparty)}</p>
                    </div>
                  </div>
                  <div className="text-right pl-2">
                    <p
                      className={`font-semibold ${isSwap ? 'text-[#A1A1AA]' : transaction.direction === 'sent' ? 'text-rose-400' : 'text-emerald-400'} font-variant-numeric-tabular`}
                    >
                      {transaction.direction === 'sent' ? '-' : '+'}
                      {tokenDisplay} {transaction.tokenSymbol}
                    </p>
                    <span
                      className={`inline-block text-xs mt-1 ${
                        transaction.status === 'ok'
                          ? 'text-emerald-500'
                          : transaction.status === 'error'
                            ? 'text-red-400'
                            : 'text-[#71717A]'
                      }`}
                    >
                      {transaction.status === 'ok' ? 'OK' : statusDisplay.label}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export default AssetDetailModal;
