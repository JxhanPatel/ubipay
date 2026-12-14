import { memo, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardPaste, QrCode } from 'lucide-react';
import { ethers } from 'ethers';
import { parseScanPayload } from '../app/utils';

type ContactFormProps = {
  /** Address or ArcName handle. */
  input: string;
  label: string;
  status: 'idle' | 'resolving';
  error: string | null;
  submitLabel?: string;
  /** Label of the existing contact with this address, when it is a duplicate. */
  duplicateLabel?: string | null;
  /** Opens the QR scanner to fill the address field. */
  onScan?: () => void;
  onChangeInput: (value: string) => void;
  onChangeLabel: (value: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
};

/** Address-first form with a clearly secondary, optional name. */
export const ContactForm = memo(function ContactForm({
  input,
  label,
  status,
  error,
  submitLabel = 'Save',
  duplicateLabel = null,
  onScan,
  onChangeInput,
  onChangeLabel,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const [touched, setTouched] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const isResolving = status === 'resolving';
  const canSubmit = Boolean(input.trim()) && !isResolving;
  const showMissing = touched && !input.trim();

  const checksummedAddress = useMemo(() => {
    const trimmed = input.trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(trimmed)) return null;
    try {
      return ethers.getAddress(trimmed);
    } catch {
      return null;
    }
  }, [input]);

  const handleSubmit = () => {
    setTouched(true);
    if (!canSubmit) {
      return;
    }
    onSubmit();
  };

  const handlePaste = async () => {
    setPasteError(null);
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setPasteError('Clipboard is empty.');
        return;
      }
      const parsed = parseScanPayload(text);
      onChangeInput(parsed ? parsed.id : text);
      setTouched(true);
    } catch {
      setPasteError('Couldn’t read the clipboard. Paste into the field instead.');
    }
  };

  const hintId = 'contact-address-hint';
  const errorId = 'contact-address-error';
  const describedBy = error || showMissing ? errorId : hintId;

  return (
    <div className="flex flex-col gap-5">
      <div className="block">
        <label htmlFor="contact-address" className="mb-2 block text-[13px] font-medium text-[color:var(--ink-2)]">
          Wallet address
        </label>
        <input
          id="contact-address"
          name="contactAddress"
          value={input}
          onChange={(event) => onChangeInput(event.target.value)}
          onBlur={() => setTouched(true)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="0x… or name.arc"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={Boolean(error || showMissing)}
          aria-describedby={describedBy}
          className="w-full rounded-[12px] bg-[color:var(--raised)] px-3.5 text-[16px] text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface)]"
          style={{ height: 48 }}
        />
        {isResolving ? (
          <p role="status" className="mt-2 min-h-[16px] text-[12px] text-[color:var(--ink-2)]">
            Resolving {input.trim()}…
          </p>
        ) : error ? (
          <p id={errorId} role="alert" className="mt-2 min-h-[16px] text-[12px] text-[color:var(--negative)]">
            {error}
          </p>
        ) : showMissing ? (
          <p id={errorId} role="alert" className="mt-2 min-h-[16px] text-[12px] text-[color:var(--negative)]">
            Enter a 0x address or a name ending in .arc.
          </p>
        ) : (
          <p id={hintId} className="mt-2 min-h-[16px] text-[12px]">
            {checksummedAddress ? (
              <span className="inline-flex items-center gap-1.5 text-[color:var(--positive)]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Valid address
              </span>
            ) : (
              <span className="text-[color:var(--ink-3)]">
                We&apos;ll check the checksum and resolve any .arc name.
              </span>
            )}
          </p>
        )}
        {duplicateLabel !== null ? (
          <p role="status" className="mt-1.5 text-[12px] text-[color:var(--ink-2)]">
            Already saved{duplicateLabel ? <> as “{duplicateLabel}”</> : ''} — saving will update this contact.
          </p>
        ) : null}
        {pasteError ? (
          <p role="alert" className="mt-1.5 text-[12px] text-[color:var(--negative)]">
            {pasteError}
          </p>
        ) : null}
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handlePaste()}
            className="focus-ring flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 text-[14px] font-medium text-[color:var(--ink)] transition-fast hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
          >
            <ClipboardPaste className="h-4 w-4 shrink-0" aria-hidden="true" />
            Paste address
          </button>
          {onScan ? (
            <button
              type="button"
              onClick={onScan}
              className="focus-ring flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 text-[14px] font-medium text-[color:var(--ink)] transition-fast hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
            >
              <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
              Scan QR
            </button>
          ) : null}
        </div>
      </div>

      <label htmlFor="contact-label" className="block">
        <span className="mb-2 flex items-baseline gap-1.5 text-[13px] font-medium text-[color:var(--ink-2)]">
          Name
          <span className="text-[12px] font-normal text-[color:var(--ink-3)]">optional</span>
        </span>
        <input
          id="contact-label"
          name="contactLabel"
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          value={label}
          onChange={(event) => onChangeLabel(event.target.value.slice(0, 40))}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleSubmit();
            }
          }}
          placeholder="e.g. Barney Stinson"
          className="w-full rounded-[12px] bg-[color:var(--surface)] px-3.5 text-[15px] text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--surface)]"
          style={{ height: 44 }}
        />
      </label>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="press-effect min-h-11 rounded-full bg-[color:var(--ink)] px-5 text-[14px] font-medium text-[color:var(--ground)] transition-normal hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isResolving ? 'Resolving…' : duplicateLabel !== null ? 'Update contact' : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="focus-ring min-h-11 rounded-full px-4 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
          >
            Cancel
          </button>
        ) : null}
      </div>
    </div>
  );
});

export default ContactForm;
