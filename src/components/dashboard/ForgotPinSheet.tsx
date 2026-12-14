import { memo, useState } from 'react';
import { Sheet } from '../ui/Sheet';

type ForgotPinSheetProps = {
  open: boolean;
  onClose: () => void;
  /** Erases the wallet from this device; the caller reloads/resets state. */
  onErase: () => void;
};

/**
 * Forgot-PIN recovery path: the PIN cannot be recovered, so the only way
 * back in is restoring from the recovery phrase. Two-step inline confirm
 * (no typed-phrase friction on mobile) before the destructive erase.
 */
export const ForgotPinSheet = memo(function ForgotPinSheet({ open, onClose, onErase }: ForgotPinSheetProps) {
  const [confirming, setConfirming] = useState(false);

  const handleClose = () => {
    setConfirming(false);
    onClose();
  };

  return (
    <Sheet open={open} onClose={handleClose} title="Forgot your PIN?">
      <div className="flex flex-col gap-4 text-[15px] leading-relaxed text-[color:var(--ink-2)]">
        <p>
          Your PIN can&apos;t be recovered or reset. It only decrypts the wallet stored on this
          device.
        </p>
        <p>
          To get back in, erase the wallet from this device and restore it with your{' '}
          <span className="font-medium text-[color:var(--ink)]">12-word recovery phrase</span>.
          Without that phrase, the wallet can&apos;t be recovered.
        </p>
        {!confirming ? (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="focus-ring press-effect min-h-11 rounded-full bg-[color:var(--negative)] px-4 text-sm font-medium text-white transition-normal hover:opacity-90"
            >
              Erase and restore
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="focus-ring min-h-11 rounded-full px-3 text-sm text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
            >
              Keep my wallet
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-[var(--radius-card)] border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/10 p-4">
            <p className="text-sm text-[color:var(--negative)]">
              This permanently deletes the wallet from this device. Continue only if you have
              your recovery phrase.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  onErase();
                }}
                className="focus-ring press-effect min-h-11 rounded-full bg-[color:var(--negative)] px-4 text-sm font-medium text-white transition-normal hover:opacity-90"
              >
                Yes, erase wallet
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="focus-ring min-h-11 rounded-full px-3 text-sm text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
});

export default ForgotPinSheet;
