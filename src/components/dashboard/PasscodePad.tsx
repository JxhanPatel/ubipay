import { memo, useEffect, useRef, useState } from 'react';
import { Delete, Lock } from 'lucide-react';

type PasscodePadProps = {
  mode: 'unlock' | 'create' | 'confirm';
  error?: string | null;
  onComplete: (pin: string) => void;
  /** True while the submitted PIN is being verified/decrypted. */
  isBusy?: boolean;
};

export const PasscodePad = memo(({ mode, error, onComplete, isBusy }: PasscodePadProps) => {
  const [pin, setPin] = useState('');
  const pinRef = useRef('');
  const padRef = useRef<HTMLDivElement>(null);
  const title = mode === 'unlock' ? 'Enter PIN' : mode === 'create' ? 'Create PIN' : 'Confirm PIN';

  // Clear the entry when the flow changes step or reports a bad PIN.
  useEffect(() => {
    pinRef.current = '';
    setPin('');
  }, [mode, error]);

  // Land keyboard focus on the pad so hardware keyboards work immediately (UX-17).
  useEffect(() => {
    padRef.current?.focus();
  }, []);

  const handleDigit = (digit: string) => {
    if (isBusy || pinRef.current.length >= 4) return;
    const nextPin = pinRef.current + digit;
    pinRef.current = nextPin;
    setPin(nextPin);
    if (nextPin.length === 4) {
      onComplete(nextPin);
    }
  };

  const handleBackspace = () => {
    if (isBusy) return;
    const nextPin = pinRef.current.slice(0, -1);
    pinRef.current = nextPin;
    setPin(nextPin);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[color:var(--ground)] px-4 py-10 text-[color:var(--ink)]">
      <div className="surface-with-border relative w-full max-w-sm rounded-[var(--radius-card)] p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--accent)]/[0.10]">
            <Lock className="h-5 w-5 text-[color:var(--accent)]" aria-hidden="true" />
          </div>
          <div>
            <p className="subhead text-[color:var(--ink-2)]">Security</p>
            <h1 className="text-heading font-display font-bold text-[color:var(--ink)]">{title}</h1>
          </div>
        </div>

        <div
          ref={padRef}
          className="mb-2 flex items-center justify-center gap-3 rounded-[var(--radius-card)] outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface)]"
          aria-label="PIN entry"
          role="group"
          tabIndex={0}
          aria-busy={isBusy || undefined}
          aria-describedby="pin-status"
          onKeyDown={(e) => {
            if (isBusy) return;
            if (/^[0-9]$/.test(e.key)) handleDigit(e.key);
            else if (e.key === 'Backspace') handleBackspace();
            else if (e.key === 'Enter' && pinRef.current.length === 4) onComplete(pinRef.current);
          }}
        >
          {/* Dots are decorative: empty = transparent with a ring, filled = accent dot. */}
          {Array.from({ length: 4 }).map((_, index) => {
            const filled = pin.length > index;
            return (
              <span
                key={index}
                aria-hidden="true"
                className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                  filled ? 'border-[color:var(--accent)]/60' : 'border-white/15'
                }`}
              >
                {filled && <span className="h-2 w-2 rounded-full bg-[color:var(--accent)]" />}
              </span>
            );
          })}
        </div>
        <p id="pin-status" className="sr-only" role="status" aria-live="polite">
          {isBusy ? 'Checking your PIN…' : `${pin.length} of 4 digits entered`}
        </p>

        {isBusy ? (
          <p className="mb-4 text-center text-sm text-[color:var(--ink-2)]" aria-live="polite">Unlocking…</p>
        ) : error ? (
          <p role="alert" className="mb-4 text-center text-sm text-[color:var(--negative)]">{error}</p>
        ) : (
          <div className="mb-4 h-5" />
        )}

        <div className="grid grid-cols-3 gap-3" role="group" aria-label="PIN digits">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isBusy}
              onClick={() => handleDigit(digit)}
              aria-label={digit}
              className="focus-ring press-effect min-h-12 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--surface)] py-3 text-lg font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 disabled:opacity-50"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={isBusy}
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="focus-ring press-effect flex min-h-12 items-center justify-center rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--surface)] py-3 text-lg text-[color:var(--ink-2)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--ink)] disabled:opacity-50"
          >
            <Delete className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleDigit('0')}
            aria-label="0"
            className="focus-ring press-effect min-h-12 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--surface)] py-3 text-lg font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 disabled:opacity-50"
          >
            0
          </button>
          {/* No submit button: entry auto-submits at the 4th digit (UX-17). */}
          <span aria-hidden="true" />
        </div>
      </div>
    </div>
  );
});

export default PasscodePad;
