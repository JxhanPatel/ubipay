import { Copy, CheckCircle2, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import logoForQrUrl from '../../assets/logo-for-qr.webp';

type ReceiveModalProps = {
  address: string;
  copied: boolean;
  onCopyAddress: () => void;
  onClose: () => void;
};

export const ReceiveModal = ({
  address,
  copied,
  onCopyAddress,
  onClose,
}: ReceiveModalProps) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D] px-4">
      <div className="relative w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-[#F5F3FF]">Receive</h3>
          <button onClick={onClose} className="text-sm text-[#71717A]">Close</button>
        </div>
        <div className="mt-6 flex flex-col items-center gap-4">
          <div className="relative rounded-xl border border-white/[0.06] bg-[#0F1115] p-4">
            <QRCodeSVG value={address} size={180} includeMargin bgColor="#161616" fgColor="#FAFAFA" />
            <img
              src={logoForQrUrl}
              alt=""
              width={32}
              height={32}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 pointer-events-none"
            />
          </div>
          <p className="break-all text-center text-small text-[#71717A]">{address}</p>
          <button
            onClick={onCopyAddress}
            className="press-effect flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#0F1115] px-4 py-2 text-sm text-[#F5F3FF] transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
          >
            {copied ? (
              <CheckCircle2 className="h-4 w-4 text-[#3D7A5F] copy-pulse" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            {copied ? 'Copied' : 'Copy address'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReceiveModal;
