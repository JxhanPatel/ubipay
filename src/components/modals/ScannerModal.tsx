import { memo, useState } from 'react';
import { ClipboardPaste, Flashlight, FlashlightOff } from 'lucide-react';
import { useScanner } from '../../features/scan/useScanner';
import { Sheet } from '../ui/Sheet';

type ScannerModalProps = {
  onDecode: (decodedValue: string) => boolean | Promise<boolean>;
  onClose: () => void;
};

export const ScannerModal = memo(function ScannerModal({ onDecode, onClose }: ScannerModalProps) {
  const { videoRef, scannerError, scannerSuccess, torchSupported, torchOn, toggleTorch } = useScanner({
    active: true,
    onDecode,
  });
  const [pasteValue, setPasteValue] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const handlePasteSubmit = async () => {
    const value = pasteValue.trim();
    if (!value) return;
    setPasteError(null);
    try {
      const accepted = await onDecode(value);
      if (!accepted) setPasteError('This doesn’t look like a UbiPay link or address. Check it and try again.');
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : 'Unable to read that link. Check it and try again.');
    }
  };

  return (
    <Sheet open onClose={onClose} title="Scan QR" description="Point your camera at a UbiPay payment QR.">
      <div className="relative mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-[var(--radius-card)] border border-white/10 bg-black">
        <video ref={videoRef} className="h-full w-full object-cover" playsInline muted autoPlay aria-label="Camera preview" />
        {/* Single centred reticle (UX-23) */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[68%] -translate-x-1/2 -translate-y-1/2 rounded-[var(--radius-card)] border-2 border-[color:var(--accent)]/80" />
        {scannerSuccess ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[color:var(--accent)]/10" role="status">
            <div className="rounded-full border border-[color:var(--accent)]/40 bg-[color:var(--input)]/80 px-4 py-2 text-sm font-medium text-[color:var(--accent)]">
              Scan complete
            </div>
          </div>
        ) : null}
      </div>

      {torchSupported ? (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => void toggleTorch()}
            aria-pressed={torchOn}
            className="focus-ring flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
          >
            {torchOn ? <FlashlightOff className="h-4 w-4" aria-hidden="true" /> : <Flashlight className="h-4 w-4" aria-hidden="true" />}
            {torchOn ? 'Turn torch off' : 'Turn torch on'}
          </button>
        </div>
      ) : null}

      {scannerError ? (
        <div role="alert" className="mt-4 rounded-[var(--radius-card)] border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/10 p-3 text-sm text-[color:var(--negative)]">
          {scannerError} You can paste the link below instead.
        </div>
      ) : null}

      <div className="mt-5">
        <label htmlFor="scanner-paste" className="block text-sm text-[color:var(--ink-2)]">
          Paste a link or address instead
        </label>
        <div className="mt-2 flex items-center gap-2">
          <input
            id="scanner-paste"
            name="pasteLink"
            type="text"
            value={pasteValue}
            onChange={(e) => setPasteValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void handlePasteSubmit(); }}
            placeholder="ubipay://request?… or 0x…"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--input)] px-3 py-2.5 text-sm text-[color:var(--ink)] outline-none transition-colors placeholder:text-[color:var(--ink-3)] focus-visible:border-[color:var(--accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
          />
          <button
            type="button"
            onClick={() => void handlePasteSubmit()}
            disabled={!pasteValue.trim()}
            className="focus-ring press-effect flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
            Use link
          </button>
        </div>
        {pasteError ? (
          <p role="alert" className="mt-2 text-xs text-[color:var(--negative)]">{pasteError}</p>
        ) : null}
      </div>
    </Sheet>
  );
});

export default ScannerModal;
