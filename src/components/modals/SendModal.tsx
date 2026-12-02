import { Users } from 'lucide-react';
import AssetSelector from '../dashboard/AssetSelector';
import { formatDisplayBalance } from '../../features/balance/balance';

type AssetOption = {
  key: string;
  symbol: string;
  balance: string;
  decimals: number;
};

type SendModalProps = {
  isOpen: boolean;
  onClose: () => void;
  sendAddress: string;
  setSendAddress: (value: string) => void;
  sendAmount: string;
  setSendAmount: (value: string) => void;
  setSendAmountError: (value: string) => void;
  sendAssets: AssetOption[];
  sendAssetKey: string;
  setSendAssetKey: (key: string) => void;
  selectedSendAsset: AssetOption;
  validateSendRecipient: (value: string) => boolean;
  validateSendAmount: (value: string) => boolean;
  sendRecipientError: string;
  sendAmountError: string;
  onHandleSendReview: () => void;
};

export const SendModal = ({
  isOpen,
  onClose,
  sendAddress,
  setSendAddress,
  sendAmount,
  setSendAmount,
  setSendAmountError,
  sendAssets,
  sendAssetKey,
  setSendAssetKey,
  selectedSendAsset,
  validateSendRecipient,
  validateSendAmount,
  sendRecipientError,
  sendAmountError,
  onHandleSendReview,
}: SendModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D]/95 px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-[#F5F3FF]">Send</h3>
          <button onClick={onClose} className="text-sm text-[#A1A1AA]">Close</button>
        </div>
        <div className="mt-6 space-y-4">
          <AssetSelector
            id="send-asset"
            label="Asset"
            assets={sendAssets}
            value={sendAssetKey}
            onChange={(key) => {
              setSendAssetKey(key);
              setSendAmountError('');
            }}
          />

          <label className="block text-sm text-[#A1A1AA]">
            <span className="mb-2 block">Recipient</span>
            <div className="relative mt-2">
              <div className="flex items-center gap-2 rounded-[14px] border bg-[#0B0C11] px-3 py-2 transition-fast">
                <input
                  value={sendAddress}
                  onChange={(e) => {
                    setSendAddress(e.target.value);
                  }}
                  className="w-full bg-transparent text-sm text-[#F5F3FF] outline-none"
                  placeholder="0x... or name.arc"
                />
                <button
                  type="button"
                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.06] bg-[#111216] text-[#A1A1AA] transition hover:border-[#C2885B]/40 hover:text-[#F5F3FF]"
                  aria-label="Open contacts"
                >
                  <Users className="h-4 w-4" />
                </button>
              </div>
              {sendRecipientError ? <p className="mt-2 text-xs text-rose-500/70">{sendRecipientError}</p> : null}
            </div>
          </label>

          <label className="block text-sm text-[#A1A1AA]">
            <span className="mb-2 block">Amount</span>
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0B0C11] px-3 py-3">
              <input
                value={sendAmount}
                onChange={(e) => {
                  setSendAmount(e.target.value);
                  validateSendAmount(e.target.value);
                }}
                className="w-full bg-transparent text-sm text-[#F5F3FF] outline-none"
                placeholder="0.10"
              />
              <button
                type="button"
                onClick={() => {
                  setSendAmount(selectedSendAsset.balance);
                  setSendAmountError('');
                }}
                className="rounded-full border border-white/[0.06] bg-[#16171C] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition hover:border-[#C2885B]/30 hover:text-[#F5F3FF]"
              >
                Max
              </button>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>Available: {formatDisplayBalance(selectedSendAsset.balance)} {selectedSendAsset.symbol}</span>
            </div>
            {sendAmountError ? <p className="mt-2 text-xs text-rose-500/70">{sendAmountError}</p> : null}
          </label>

          <button
            onClick={onHandleSendReview}
            className="w-full rounded-2xl bg-[#C2885B] px-4 py-3 font-medium text-white transition hover:bg-[#C27750] disabled:cursor-not-allowed disabled:opacity-70"
          >
            Confirm payment
          </button>
        </div>
      </div>
    </div>
  );
};

export default SendModal;