import { useState } from 'react';
import { CheckCircle2, Copy, Share2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Sheet } from '../ui/Sheet';

type ReceiveModalProps = {
  address: string;
  copied: boolean;
  networkName?: string;
  onCopyAddress: () => void;
  onClose: () => void;
};

export const ReceiveModal = ({
  address, copied, networkName, onCopyAddress, onClose,
}: ReceiveModalProps) => {
  const [shared, setShared] = useState(false);

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: 'UbiPay address', text: address });
      } else {
        await navigator.clipboard.writeText(address);
        setShared(true);
        window.setTimeout(() => setShared(false), 1300);
      }
    } catch {
      // User dismissed the share sheet or clipboard is unavailable — address stays visible.
    }
  };

  return (
    <Sheet open onClose={onClose} title="Receive" description={networkName ? `Scan to pay this address on ${networkName}` : undefined}>
      <div className="flex flex-col items-center gap-4">
        {/* Dark modules on white: the reliable print/camera orientation (UX-22).
            No centre logo — it costs scan reliability. */}
        <div className="rounded-[var(--radius-card)] bg-white p-4">
          <QRCodeSVG value={address} size={200} includeMargin bgColor="#FFFFFF" fgColor="#0D0C10" />
        </div>
        <p className="break-all text-center text-sm text-[color:var(--ink-2)]" translate="no">{address}</p>
        <p className="sr-only" role="status" aria-live="polite">{copied ? 'Address copied' : ''}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCopyAddress}
            className="focus-ring press-effect flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
          >
            {copied ? (
              <CheckCircle2 className="copy-pulse h-4 w-4 text-[color:var(--positive)]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            {copied ? 'Copied' : 'Copy address'}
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
    </Sheet>
  );
};

export default ReceiveModal;
