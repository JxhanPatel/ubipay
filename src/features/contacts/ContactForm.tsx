import { memo, useState } from 'react';

type ContactFormProps = {
  /** Address or ArcName handle. */
  input: string;
  label: string;
  status: 'idle' | 'resolving';
  error: string | null;
  submitLabel?: string;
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
  onChangeInput,
  onChangeLabel,
  onSubmit,
  onCancel,
}: ContactFormProps) {
  const [touched, setTouched] = useState(false);
  const isResolving = status === 'resolving';
  const canSubmit = Boolean(input.trim()) && !isResolving;
  const showMissing = touched && !input.trim();

  const handleSubmit = () => {
    setTouched(true);
    if (!canSubmit) {
      return;
    }
    onSubmit();
  };

  return (
    <div className="flex flex-col gap-5">
      <label className="block">
        <span className="mb-2 block text-[13px] font-medium text-[color:var(--contact-ink-2)]">
          Wallet address or ArcName
        </span>
        <input
          value={input}
          onChange={(event) => onChangeInput(event.target.value)}
          onBlur={() => setTouched(true)}
          placeholder="0x… or name.arc"
          spellCheck={false}
          autoComplete="off"
          autoFocus
          className="w-full rounded-[12px] bg-[color:var(--contact-raised)] px-3.5 text-[16px] text-[color:var(--contact-ink)] outline-none placeholder:text-[color:var(--contact-ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--contact-surface)]"
          style={{ height: 48 }}
        />
        <span className="mt-2 block min-h-[16px] text-[12px]">
          {isResolving ? (
            <span className="text-[color:var(--contact-ink-2)]">Resolving {input.trim()}…</span>
          ) : error ? (
            <span className="text-[color:var(--contact-negative)]">{error}</span>
          ) : showMissing ? (
            <span className="text-[color:var(--contact-negative)]">
              Enter a 0x address or a name ending in .arc.
            </span>
          ) : (
            <span className="text-[color:var(--contact-ink-3)]">
              We&apos;ll check the checksum and resolve any .arc name.
            </span>
          )}
        </span>
      </label>

      <label className="block">
        <span className="mb-2 flex items-baseline gap-1.5 text-[13px] font-medium text-[color:var(--contact-ink-2)]">
          Name
          <span className="text-[12px] font-normal text-[color:var(--contact-ink-3)]">optional</span>
        </span>
        <input
          value={label}
          onChange={(event) => onChangeLabel(event.target.value.slice(0, 40))}
          placeholder="e.g. Barney Stinson"
          className="w-full rounded-[12px] bg-[color:var(--contact-surface)] px-3.5 text-[15px] text-[color:var(--contact-ink)] outline-none placeholder:text-[color:var(--contact-ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--contact-surface)]"
          style={{ height: 44 }}
        />
      </label>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="press-effect rounded-full bg-[color:var(--contact-ink)] px-5 text-[14px] font-medium text-[color:var(--contact-ground)] transition-normal hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          style={{ height: 40 }}
        >
          {isResolving ? 'Resolving…' : submitLabel}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-4 text-[14px] text-[color:var(--contact-ink-2)] transition-fast hover:text-[color:var(--contact-ink)]"
            style={{ height: 40 }}
          >
            Cancel
          </button>
        ) : null}
      </div>
    </div>
  );
});

export default ContactForm;