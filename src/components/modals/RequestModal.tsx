import { memo } from 'react';
import { CheckCircle2, Copy } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import AssetSelector from '../dashboard/AssetSelector';
import logoForQrUrl from '../../assets/logo-for-qr.webp';
import type { AssetOption } from '../../features/app/assets';

type RequestModalProps = {
  requestAssets: AssetOption[];
  requestAssetKey: string;
  selectedRequestAsset: AssetOption;
  selectedRequestAssetDecimals: number;
  requestAmount: string;
  requestAmountError: string;
  requestNote: string;
  requestLink: string;
  requestLinkCopied: boolean;
  onClose: () => void;
  onChangeAsset: (key: string) => void;
  onChangeAmount: (value: string) => void;
  onChangeNote: (value: string) => void;
  onCopyRequestLink: () => void;
};

export const RequestModal = memo(function RequestModal({
  requestAssets,
  requestAssetKey,
  selectedRequestAsset,
  selectedRequestAssetDecimals,
  requestAmount,
  requestAmountError,
  requestNote,
  requestLink,
  requestLinkCopied,
  onClose,
  onChangeAsset,
  onChangeAmount,
  onChangeNote,
  onCopyRequestLink,
}: RequestModalProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D] px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-[#F5F3FF]">Request</h3>
          <button onClick={onClose} className="text-sm text-[#71717A]">
            Close
          </button>
        </div>
        <div className="mt-6 space-y-4">
          <AssetSelector
            id="request-asset"
            label="Asset"
            assets={requestAssets}
            value={requestAssetKey}
            onChange={onChangeAsset}
          />
          <label className="block text-sm text-[#71717A]">
            Amount
            <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#08090D] px-3 py-3">
              <input
                value={requestAmount}
                onChange={(e) => onChangeAmount(e.target.value)}
                className="w-full bg-transparent text-sm text-[#F5F3FF] outline-none"
                placeholder="12.50"
              />
              <span className="text-[11px] text-[#71717A]">{selectedRequestAsset.symbol}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[#71717A]">
              <span>Precision: {selectedRequestAssetDecimals}</span>
              <span>Default: {selectedRequestAsset.symbol}</span>
            </div>
            {requestAmountError ? <p className="mt-2 text-xs text-[#A85A4D]">{requestAmountError}</p> : null}
          </label>

          <label className="block text-sm text-[#71717A]">
            Note (optional)
            <textarea
              value={requestNote}
              onChange={(e) => onChangeNote(e.target.value.slice(0, 140))}
              rows={3}
              maxLength={140}
              className="mt-2 w-full rounded-xl border border-white/[0.06] bg-[#08090D] px-3 py-3 text-sm text-[#F5F3FF]:outline-none"
              placeholder="Dinner split"
            />
            <div className="mt-2 text-right text-[11px] text-[#71717A]">{requestNote.length}/140</div>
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
                  onClick={onCopyRequestLink}
                  className="flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#0F1115] px-4 py-2 text-sm text-[#F5F3FF]"
                >
                  {requestLinkCopied ? <CheckCircle2 className="h-4 w-4 text-[#3D7A5F]" /> : <Copy className="h-4 w-4" />}
                  {requestLinkCopied ? 'Copied' : 'Copy request link'}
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
});

export default RequestModal;
