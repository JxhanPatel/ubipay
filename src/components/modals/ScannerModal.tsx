import { memo } from 'react';
import { useScanner } from '../../features/scan/useScanner';

type ScannerModalProps = {
  onDecode: (decodedValue: string) => boolean | Promise<boolean>;
  onClose: () => void;
};

export const ScannerModal = memo(function ScannerModal({ onDecode, onClose }: ScannerModalProps) {
  const { videoRef, scannerError, scannerSuccess } = useScanner({
    active: true,
    onDecode,
  });

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#08090D] px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-semibold text-[#F5F3FF]">Scan QR</h3>
            <p className="text-xs text-[#71717A]">Point your camera at a UbiPay deep link QR.</p>
          </div>
          <button onClick={onClose} className="text-sm text-[#71717A]">Close</button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.06] bg-[#0F1115]">
          <div className="relative w-full bg-black">
            <video ref={videoRef} className="h-full w-full object-contain" playsInline muted autoPlay />
            <div className="pointer-events-none absolute inset-4 rounded-3xl border-2 border-[#C2885B]/80" />
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/20" />
            {scannerSuccess ? (
              <div className="absolute inset-0 flex items-center justify-center bg-[#C2885B]/10">
                <div className="rounded-full border border-[#C2885B]/40 bg-[#111216]/80 px-4 py-2 text-sm font-medium text-[#C2885B]">
                  Scan complete
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {scannerError ? (
          <div className="mt-4 rounded-2xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">
            {scannerError}
          </div>
        ) : null}
      </div>
    </div>
  );
});

export default ScannerModal;