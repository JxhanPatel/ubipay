import { Copy, CheckCircle2, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import logoForQrUrl from '../../assets/logo-for-qr.png';
import AssetSelector from '../dashboard/AssetSelector';
import { buildRequestLink } from '../../features/balance/balance';

type AssetOption = {
  key: string;
  symbol: string;
  balance: string;
  decimals: number;
};

type RequestModalProps = {
  isOpen: boolean;
  onClose: () => void;
  assets: AssetOption[];
  selectedAssetKey: string;
  onAssetChange: (key: string) => void;
  amount: string;
  onAmountChange: (value: string) => void;
  note: string;
  onNoteChange: (value: string) => void;
  amountError: string | null;
  validateAmount: (value: string) => boolean;
  selectedAsset: AssetOption | null;
  selectedAssetDecimals: number;
  requestLink: string;
  linkCopied: boolean;
  onCopyLink: () => void;
};

export const RequestModal = ({
  isOpen,
  onClose,
  assets,
  selectedAssetKey,
  onAssetChange,
  amount,
  onAmountChange,
  note,
  onNoteChange,
  amountError,
  validateAmount,
  selectedAsset,
  selectedAssetDecimals,
  requestLink,
  linkCopied,
  onCopyLink,
}: RequestModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D] px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-[#F5F3FF]">Request</h3>
          <button onClick={onClose} className="text-sm text-[#71717A]">Close</button>
        </div>
        <div className="mt-6 space-y-4">
          <AssetSelector
            id="request-asset"
            label="Asset"
            assets={assets}
            value={selectedAssetKey}
            onChange={onAssetChange}
          />
          <label className="block text-sm text-[#71717A]">
            <span className="mb-2 block">Amount</span>
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#08090D] px-3 py-3">
              <input
                value={amount}
                onChange={(e) => {
                  onAmountChange(e.target.value);
                  validateAmount(e.target.value);
                }}
                className="w-full bg-transparent text-sm text-[#F5F3FF] outline-none"
                placeholder="12.50"
              />
              <span className="text-[11px] text-[#71717A]">{selectedAsset?.symbol ?? ''}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[#71717A]">
              <span>Precision: {selectedAssetDecimals}</span>
              <span>Default: {selectedAsset?.symbol ?? ''}</span>
            </div>
            {amountError ? <p className="mt-2 text-xs text-[#A85A4D]">{amountError}</p> : null}
          </label>

          <label className="block text-sm text-[#71717A]">
            <span className="mb-2 block">Note (optional)</span>
            <textarea
              value={note}
              onChange={(e) => onNoteChange(e.target.value.slice(0, 140))}
              rows={3}
              maxLength={140}
              className="mt-2 w-full rounded-xl border border-white/[0.06] bg-[#08090D] px-3 py-3 text-sm text-[#F5F3FF] outline-none placeholder-text-[#71717A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D]"
              placeholder="Dinner split"
            />
            <div className="mt-2 text-right text-[11px] text-[#71717A]">{note.length}/140</div>
          </label>

          {requestLink ? (
            <div className="space-y-3 rounded-xl border border-white/[0.06] bg-[#0F1115] p-4">
              <div className="flex flex-col items-center gap-4">
                <div className="relative rounded-xl border border-white/[0.06] bg-[#0F1115] p-4">
                  <QRCodeSVG value={requestLink} size={180} includeMargin bgColor="#161616" fgColor="#FAFAFA" />
                  <img
                    src={logoForQrUrl}
                    alt=""
                    width={32}
                    height={32}
                    className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 pointer-events-none"
                  />
                </div>
                <button
                  onClick={onCopyLink}
                  className="flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#0F1115] px-4 py-2 text-sm text-[#F5F3FF] transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
                >
                  {linkCopied ? <CheckCircle2 className="h-4 w-4 text-[#3D7A5F]" /> : <Copy className="h-4 w-4" />}
                  {linkCopied ? 'Copied' : 'Copy request link'}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.06] bg-[#0F1115] p-4 text-sm text-[#71717A]">
              Enter a valid positive amount to generate a shareable request QR code and deep link.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RequestModal;
