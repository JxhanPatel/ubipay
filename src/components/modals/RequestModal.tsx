import { memo, useState } from 'react';
import { CheckCircle2, Copy, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import AssetSelector from '../dashboard/AssetSelector';
import { Sheet } from '../ui/Sheet';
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
  const [shared, setShared] = useState(false);

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Payment request', text: requestLink });
      } else {
        await navigator.clipboard.writeText(requestLink);
        setShared(true);
        window.setTimeout(() => setShared(false), 1300);
      }
    } catch {
      // Share dismissed/unavailable — the QR and copy button remain.
    }
  };

  return (
    <Sheet open onClose={onClose} title="Request" description="Show this QR code to be paid the amount below.">
      <div className="space-y-4">
        <AssetSelector
          id="request-asset"
          label="Asset"
          assets={requestAssets}
          value={requestAssetKey}
          onChange={onChangeAsset}
        />
        <div>
          <label htmlFor="request-amount" className="block text-sm text-[color:var(--ink-2)]">
            Amount
          </label>
          <div className="mt-2 flex items-center gap-2 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--input)] px-3 py-3 transition-colors focus-within:border-[color:var(--accent)]/50">
            <input
              id="request-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              value={requestAmount}
              onChange={(e) => onChangeAmount(e.target.value)}
              className="w-full bg-transparent text-sm text-[color:var(--ink)] outline-none"
              placeholder="12.50"
              aria-invalid={requestAmountError ? true : undefined}
              aria-describedby={requestAmountError ? 'request-amount-error' : undefined}
            />
            <span className="text-[11px] text-[color:var(--ink-2)]" translate="no">{selectedRequestAsset.symbol}</span>
          </div>
          <p className="mt-2 text-xs text-[color:var(--ink-2)]">
            Up to {selectedRequestAssetDecimals} decimal places in {selectedRequestAsset.symbol}.
          </p>
          {requestAmountError ? (
            <p id="request-amount-error" role="alert" className="mt-2 text-xs text-[color:var(--negative)]">{requestAmountError}</p>
          ) : null}
        </div>

        <div>
          <label htmlFor="request-note" className="block text-sm text-[color:var(--ink-2)]">
            Note <span className="text-[color:var(--ink-3)]">(optional)</span>
          </label>
          <textarea
            id="request-note"
            name="note"
            value={requestNote}
            onChange={(e) => onChangeNote(e.target.value.slice(0, 140))}
            rows={3}
            maxLength={140}
            autoComplete="off"
            className="mt-2 w-full resize-none rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--input)] px-3 py-3 text-sm text-[color:var(--ink)] outline-none transition-colors placeholder:text-[color:var(--ink-3)] focus-visible:border-[color:var(--accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
            placeholder="Dinner split"
          />
          <div className="mt-2 text-right text-[11px] tabular-nums text-[color:var(--ink-2)]">{requestNote.length}/140</div>
        </div>

        {requestLink ? (
          <div className="space-y-3 rounded-[var(--radius-card)] border border-white/10 bg-[color:var(--surface)] p-4">
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-[var(--radius-card)] bg-white p-4">
                <QRCodeSVG value={requestLink} size={200} includeMargin bgColor="#FFFFFF" fgColor="#0D0C10" />
              </div>
              <p className="sr-only" role="status" aria-live="polite">{requestLinkCopied ? 'Request link copied' : ''}</p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCopyRequestLink}
                  className="focus-ring press-effect flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
                >
                  {requestLinkCopied ? <CheckCircle2 className="h-4 w-4 text-[color:var(--positive)]" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                  {requestLinkCopied ? 'Copied' : 'Copy request link'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleShare()}
                  className="focus-ring press-effect flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
                >
                  <Share2 className="h-4 w-4" aria-hidden="true" />
                  {shared ? 'Link copied' : 'Share'}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-[var(--radius-card)] border border-white/10 bg-[color:var(--surface)] p-4 text-sm text-[color:var(--ink-2)]">
            Enter a valid amount above zero to generate a shareable request QR code and deep link.
          </div>
        )}
      </div>
    </Sheet>
  );
});

export default RequestModal;
