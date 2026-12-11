import { memo, useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';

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
  const title = mode === 'unlock' ? 'Enter PIN' : mode === 'create' ? 'Create PIN' : 'Confirm PIN';
  const submitLabel = mode === 'unlock' ? 'Unlock' : 'Continue';

  // Clear the entry when the flow changes step or reports a bad PIN.
  useEffect(() => {
    pinRef.current = '';
    setPin('');
  }, [mode, error]);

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
    <div className="min-h-screen bg-[#08090D] text-[#F5F3FF] flex items-center justify-center px-4 py-10">
      <div className="relative w-full max-w-sm rounded-xl surface-with-border p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C2885B]/[0.10]">
            <Lock className="h-5 w-5 text-[#C2885B]" />
          </div>
          <div>
            <p className="subhead text-[#71717A]">Security</p>
            <h1 className="text-heading font-display font-bold text-[#F5F3FF]">{title}</h1>
          </div>
        </div>

        <div
          className="mb-2 flex items-center justify-center gap-3"
          aria-label="PIN entry"
          role="textbox"
          tabIndex={0}
          aria-busy={isBusy || undefined}
          onKeyDown={(e) => {
            if (isBusy) return;
            if (/^[0-9]$/.test(e.key)) handleDigit(e.key);
            else if (e.key === 'Backspace') handleBackspace();
            else if (e.key === 'Enter' && pinRef.current.length === 4) onComplete(pinRef.current);
          }}
        >
          {Array.from({ length: 4 }).map((_, index) => {
            const filled = pin.length > index;
            return (
              <span
                key={index}
                className={`h-5 w-5 rounded-full border flex items-center justify-center transition-fast ${
                  filled ? 'border-[#C2885B]/60 bg-[#C2885B]/[0.08]' : 'border-white/[0.08] bg-[#0F1115]'
                }`}
              >
                {filled && <span className="h-1.5 w-1.5 rounded-full bg-[#C2885B]" />}
              </span>
            );
          })}
        </div>

        {isBusy ? (
          <p className="mb-4 text-center text-sm text-[#A1A1AA]" aria-live="polite">Unlocking…</p>
        ) : error ? (
          <p className="mb-4 text-center text-sm text-[#A85A4D]">{error}</p>
        ) : (
          <div className="mb-4 h-5" />
        )}

        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={isBusy}
              onClick={() => handleDigit(digit)}
              className="press-effect rounded-[14px] border border-white/[0.06] bg-[#0F1115] py-3 text-lg font-medium text-[#F5F3FF] transition-fast hover:border-[#C2885B]/40 hover:bg-[#12141B]"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            disabled={isBusy}
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="press-effect rounded-[14px] border border-white/[0.06] bg-[#0F1115] py-3 text-lg text-[#71717A] transition-fast hover:border-[#C2885B]/40 hover:bg-[#12141B]"
          >
            ⌫
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => handleDigit('0')}
            className="press-effect rounded-[14px] border border-white/[0.06] bg-[#0F1115] py-3 text-lg font-medium text-[#F5F3FF] transition-fast hover:border-[#C2885B]/40 hover:bg-[#12141B]"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => onComplete(pin)}
            disabled={pin.length < 4 || isBusy}
            className="press-effect rounded-[14px] bg-[#C2885B] py-3 text-lg font-medium text-white transition-normal hover:bg-[#C27750] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
});

export default PasscodePad;