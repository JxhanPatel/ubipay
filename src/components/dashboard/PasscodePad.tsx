import { memo, useEffect, useRef, useState } from 'react';
import { Delete, Lock } from 'lucide-react';
import logoUrl from '../../assets/logo.webp';
import { remainingLockoutMs, type PinLength } from '../../lib/pinSecurity';

type PasscodePadProps = {
  mode: 'unlock' | 'create' | 'confirm';
  error?: string | null;
  onComplete: (pin: string) => void;
  /** True while the submitted PIN is being verified/decrypted. */
  isBusy?: boolean;
  /** 'screen' = full lockscreen; 'embedded' = compact form inside a Sheet. */
  variant?: 'screen' | 'embedded';
  /** PIN length (4 or 6). Defaults to 4. */
  pinLength?: PinLength;
  /** Reports a length change from the create-mode 4/6 selector. */
  onPinLengthChange?: (length: PinLength) => void;
  /** Epoch ms until which entry is locked after too many failures. */
  lockoutUntil?: number | null;
  /** Unlock-mode account context, e.g. label + shortened address. */
  accountLabel?: string | null;
  accountAddress?: string | null;
  /** Overrides the computed heading (e.g. Change-PIN steps). */
  title?: string;
  /** Overrides the computed helper line. */
  subtitle?: string;
  /** Shows the "Forgot PIN?" recovery link (unlock mode only). */
  onForgotPin?: () => void;
};

const shortenAddress = (address: string): string =>
  address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;

export const PasscodePad = memo(function PasscodePad({
  mode,
  error,
  onComplete,
  isBusy = false,
  variant = 'screen',
  pinLength = 4,
  onPinLengthChange,
  lockoutUntil = null,
  accountLabel = null,
  accountAddress = null,
  title: titleOverride,
  subtitle: subtitleOverride,
  onForgotPin,
}: PasscodePadProps) {
  const [pin, setPin] = useState('');
  const [lengthChoice, setLengthChoice] = useState<PinLength>(pinLength);
  const [errorFlash, setErrorFlash] = useState(false);
  const [flashPin, setFlashPin] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const pinRef = useRef('');
  const padRef = useRef<HTMLDivElement>(null);

  const embedded = variant === 'embedded';
  const lockoutRemainingMs = remainingLockoutMs(lockoutUntil, now);
  const isLockedOut = lockoutRemainingMs > 0;
  const effectivelyBusy = isBusy || isLockedOut;

  // Tick the lockout countdown (and switch controls back on when it ends).
  useEffect(() => {
    if (!isLockedOut) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [isLockedOut, lockoutUntil]);

  // Capture the entered PIN for the error flash BEFORE the clear effect
  // below wipes it (effects run in declaration order).
  useEffect(() => {
    if (!error) return undefined;
    setFlashPin(pinRef.current);
    setErrorFlash(true);
    try {
      navigator.vibrate?.(200);
    } catch {
      // Haptics unsupported — ignore.
    }
    const timer = window.setTimeout(() => setErrorFlash(false), 450);
    return () => window.clearTimeout(timer);
  }, [error]);

  // Clear the entry when the flow changes step or reports a bad PIN.
  useEffect(() => {
    pinRef.current = '';
    setPin('');
  }, [mode, error]);

  // Land keyboard focus on the pad so hardware keyboards work immediately.
  useEffect(() => {
    padRef.current?.focus();
  }, []);

  useEffect(() => {
    setLengthChoice(pinLength);
  }, [pinLength]);

  const requiredLength = lengthChoice;
  const title = titleOverride ?? (mode === 'unlock' ? 'Enter your PIN' : mode === 'create' ? 'Create a PIN' : 'Confirm your PIN');
  const defaultSubtitle = mode === 'unlock'
    ? accountLabel
      ? `${accountLabel}${accountAddress ? ` · ${shortenAddress(accountAddress)}` : ''}`
      : 'Unlock your wallet to continue'
    : mode === 'create'
      ? 'Used every time you open the wallet'
      : 'Enter the same PIN again';
  const subtitle = subtitleOverride ?? defaultSubtitle;
  const busyText = mode === 'unlock' ? 'Unlocking…' : 'Setting up your wallet…';

  const handleDigit = (digit: string) => {
    if (effectivelyBusy || pinRef.current.length >= requiredLength) return;
    const nextPin = pinRef.current + digit;
    pinRef.current = nextPin;
    setPin(nextPin);
    if (nextPin.length === requiredLength) {
      onComplete(nextPin);
    }
  };

  const handleBackspace = () => {
    if (effectivelyBusy) return;
    const nextPin = pinRef.current.slice(0, -1);
    pinRef.current = nextPin;
    setPin(nextPin);
  };

  const handleLengthChoice = (next: PinLength) => {
    if (next === lengthChoice) return;
    setLengthChoice(next);
    pinRef.current = '';
    setPin('');
    onPinLengthChange?.(next);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (effectivelyBusy) return;
    if (/^[0-9]$/.test(e.key)) handleDigit(e.key);
    else if (e.key === 'Backspace' || e.key === 'Delete') handleBackspace();
  };

  const shownPin = errorFlash ? flashPin : pin;
  const lockoutSeconds = Math.ceil(lockoutRemainingMs / 1000);

  const keyClass = embedded
    ? 'h-16 w-16 text-xl'
    : 'h-[76px] w-[76px] text-[22px]';

  const padContent = (
    <div className={embedded ? 'flex w-full flex-col items-center text-center' : 'flex w-full max-w-sm flex-col items-center text-center'}>
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--accent)]/[0.10]" aria-hidden="true">
        <Lock className="h-6 w-6 text-[color:var(--accent)]" />
      </div>
      <h1 className={`${embedded ? 'mt-4 text-xl' : 'mt-5 text-heading'} font-display font-bold text-[color:var(--ink)]`}>{title}</h1>
      <p className="mt-1.5 flex min-h-10 max-w-[320px] items-start justify-center text-sm leading-snug text-[color:var(--ink-2)]">{subtitle}</p>

      {mode === 'create' ? (
        <div className="mt-4 flex items-center gap-1 rounded-full border border-white/10 bg-[color:var(--surface)] p-1" role="group" aria-label="PIN length">
          {([4, 6] as PinLength[]).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={lengthChoice === n}
              onClick={() => handleLengthChoice(n)}
              disabled={effectivelyBusy}
              className={`focus-ring min-h-11 rounded-full px-4 text-sm font-medium transition-colors ${
                lengthChoice === n
                  ? 'bg-[color:var(--ink)] text-[color:var(--ground)]'
                  : 'text-[color:var(--ink-2)] hover:text-[color:var(--ink)]'
              } disabled:opacity-50`}
            >
              {n} digits
            </button>
          ))}
        </div>
      ) : null}

      <div
        ref={padRef}
        className={`mt-5 flex items-center justify-center gap-3.5 rounded-[var(--radius-card)] outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface)] ${errorFlash ? 'pin-shake' : ''}`}
        aria-label="PIN entry"
        role="group"
        tabIndex={0}
        aria-busy={effectivelyBusy || undefined}
        aria-describedby="pin-status"
      >
        {Array.from({ length: requiredLength }).map((_, index) => {
          const filled = shownPin.length > index;
          return (
            <span
              key={index}
              aria-hidden="true"
              className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border transition-colors ${
                errorFlash && filled
                  ? 'border-[color:var(--negative)] bg-[color:var(--negative)]'
                  : filled
                    ? 'border-[color:var(--accent)] bg-[color:var(--accent)]'
                    : 'border-white/40 bg-transparent'
              } ${filled ? 'pin-dot-pop' : ''}`}
            />
          );
        })}
      </div>
      <p id="pin-status" className="sr-only" role="status" aria-live="polite">
        {isLockedOut
          ? 'PIN entry temporarily locked due to too many incorrect attempts'
          : isBusy
            ? 'Checking your PIN…'
            : `${pin.length} of ${requiredLength} digits entered`}
      </p>

      <div className="mb-1 mt-2 flex min-h-5 items-center">
        {isLockedOut ? (
          <p className="text-center text-sm text-[color:var(--negative)]">
            Too many incorrect attempts. Try again in {lockoutSeconds}s
          </p>
        ) : isBusy ? (
          <p className="text-center text-sm text-[color:var(--ink-2)]">{busyText}</p>
        ) : error ? (
          <p role="alert" className="text-center text-sm text-[color:var(--negative)]">{error}</p>
        ) : null}
      </div>

      <div className="mt-3 grid w-full max-w-[300px] grid-cols-3 items-center justify-items-center gap-x-2 gap-y-3" role="group" aria-label="PIN digits">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
          <button
            key={digit}
            type="button"
            disabled={effectivelyBusy}
            onClick={() => handleDigit(digit)}
            aria-label={digit}
            className={`focus-ring press-effect ${keyClass} flex items-center justify-center rounded-full border border-white/10 bg-[color:var(--surface)] font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 active:bg-[color:var(--raised)] disabled:opacity-50`}
          >
            {digit}
          </button>
        ))}
        {/* Bottom row: empty slot (future biometric), 0, delete — standard phone layout. */}
        <span aria-hidden="true" className={keyClass} />
        <button
          type="button"
          disabled={effectivelyBusy}
          onClick={() => handleDigit('0')}
          aria-label="0"
          className={`focus-ring press-effect ${keyClass} flex items-center justify-center rounded-full border border-white/10 bg-[color:var(--surface)] font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 active:bg-[color:var(--raised)] disabled:opacity-50`}
        >
          0
        </button>
        <button
          type="button"
          disabled={effectivelyBusy || pin.length === 0}
          onClick={handleBackspace}
          aria-label="Delete last digit"
          className={`focus-ring press-effect ${keyClass} flex items-center justify-center rounded-full text-[color:var(--ink-2)] transition-colors hover:text-[color:var(--ink)] disabled:opacity-30`}
        >
          <Delete className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>

      {mode === 'unlock' && onForgotPin ? (
        <button
          type="button"
          onClick={onForgotPin}
          disabled={effectivelyBusy}
          className="focus-ring mt-5 min-h-11 rounded-full px-3 text-sm text-[color:var(--ink-3)] transition-fast hover:text-[color:var(--ink)] disabled:opacity-50"
        >
          Forgot PIN?
        </button>
      ) : null}
    </div>
  );

  if (embedded) {
    return (
      <div className="w-full" onKeyDown={handleKeyDown}>
        {padContent}
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[color:var(--ground)] text-[color:var(--ink)]" onKeyDown={handleKeyDown}>
      <header className="flex items-center gap-2.5 px-5 pt-5" aria-hidden="true">
        <img src={logoUrl} alt="" width={32} height={32} className="h-8 w-8 rounded-[var(--radius-control)] object-cover" />
        <span className="font-display text-lg font-semibold text-[color:var(--ink)]">UbiPay</span>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-10 pt-2">
        {padContent}
      </main>
    </div>
  );
});

export default PasscodePad;
