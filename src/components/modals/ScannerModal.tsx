import { memo, useEffect, useRef } from 'react';
import { QrCode, RefreshCcw, ExternalLink, CheckCircle2, X, Search } from 'lucide-react';
import { BrowserQRCodeReader } from '@zxing/browser';
import logoForQrUrl from '../../assets/logo-for-qr.png';

type ScanPayload = { kind: 'pay' | 'request' | 'address'; id: string; amount?: string; note?: string };

type ScannerModalProps = {
  isOpen: boolean;
  onClose: () => void;
  scannerError: string | null;
  scannerSuccess: boolean;
  onHandleScanPayload: (payload: string) => void;
  onSetScannerError: (value: string | null) => void;
  onSetScannerSuccess: (value: boolean) => void;
};

const ScannerModal = memo(function ScannerModal({
  isOpen,
  onClose,
  scannerError,
  scannerSuccess,
  onHandleScanPayload,
  onSetScannerError,
  onSetScannerSuccess,
}: ScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerStreamRef = useRef<MediaStream | null>(null);
  const scannerLoopRef = useRef<number | null>(null);
  const fallbackReaderRef = useRef<BrowserQRCodeReader | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    void startScanner();

    return () => {
      stopScannerStream();
    };
  }, [isOpen]);

  const stopScannerStream = () => {
    if (scannerLoopRef.current) {
      window.clearInterval(scannerLoopRef.current);
      scannerLoopRef.current = null;
    }
    if (scannerStreamRef.current) {
      scannerStreamRef.current.getTracks().forEach((track) => track.stop());
      scannerStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const startScanner = async () => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onSetScannerError('Camera scanning is not supported in this browser.');
      return;
    }

    onSetScannerError(null);
    onSetScannerSuccess(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      scannerStreamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      await new Promise<void>((resolve) => {
        const checkReady = () => {
          if (!videoRef.current) return;
          if (videoRef.current.readyState >= videoRef.current.HAVE_ENOUGH_DATA) {
            resolve();
          } else {
            requestAnimationFrame(checkReady);
          }
        };
        checkReady();
      });

      const BarcodeDetectorConstructor = (window as Window & typeof globalThis & {
        BarcodeDetector?: { new (options?: { formats?: string[] }): { detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } };
      }).BarcodeDetector;

      if (BarcodeDetectorConstructor) {
        const detector = new BarcodeDetectorConstructor({ formats: ['qr_code'] });
        scannerLoopRef.current = window.setInterval(async () => {
          if (!videoRef.current || !isOpen) {
            return;
          }
          try {
            const detected = await detector.detect(videoRef.current);
            const firstResult = detected[0]?.rawValue?.trim();
            if (firstResult) {
              window.clearInterval(scannerLoopRef.current ?? undefined);
              onHandleScanPayload(firstResult);
            }
          } catch {
            // Ignore frame detection errors and keep trying.
          }
        }, 700);
        return;
      }

      const reader = new BrowserQRCodeReader();
      fallbackReaderRef.current = reader;
      scannerLoopRef.current = window.setInterval(async () => {
        if (!videoRef.current || !isOpen) {
          return;
        }
        try {
          const result = await reader.decodeOnceFromVideoDevice(undefined, videoRef.current);
          const decoded = typeof result?.getText === 'function' ? result.getText() : null;
          const cleanedDecoded = decoded ? String(decoded).trim() : '';
          if (cleanedDecoded) {
            window.clearInterval(scannerLoopRef.current ?? undefined);
            onHandleScanPayload(cleanedDecoded);
          }
        } catch {
          // Ignore decode errors and keep trying.
        }
      }, 1000);
    } catch {
      onSetScannerError('Camera permission was denied or no camera is available.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#08090D] px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-semibold text-[#F5F3FF]">Scan QR</h3>
            <p className="text-xs text-[#71717A]">Point your camera at an ArcPay deep link.</p>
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