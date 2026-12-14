import { memo, useState } from 'react';
import { Copy, Wallet } from 'lucide-react';

type MnemonicRevealProps = {
  mnemonic: string;
  hasConfirmedMnemonicSave: boolean;
  onConfirmChange: (checked: boolean) => void;
  onContinue: () => void;
};

export const MnemonicReveal = memo(function MnemonicReveal({
  mnemonic,
  hasConfirmedMnemonicSave,
  onConfirmChange,
  onContinue,
}: MnemonicRevealProps) {
  const [copiedPhrase, setCopiedPhrase] = useState(false);
  const mnemonicWords = mnemonic.split(' ');

  const copyMnemonic = async () => {
    await navigator.clipboard.writeText(mnemonic);
    setCopiedPhrase(true);
    window.setTimeout(() => setCopiedPhrase(false), 1300);
  };

  return (
    <div className="min-h-screen bg-[color:var(--ground)] text-[color:var(--ink)] flex items-center justify-center px-4 py-10">
      <div className="relative w-full max-w-md rounded-[var(--radius-control)] surface-with-border p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--accent)]/[0.10]">
            <Wallet className="h-5 w-5 text-[color:var(--accent)]" />
          </div>
          <div>
            <p className="subhead text-[color:var(--ink-2)]">Backup</p>
            <h1 className="text-heading font-display font-bold text-[color:var(--ink)]">Save your recovery phrase</h1>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-4">
            <p className="text-small text-[color:var(--ink-2)]">
              This is your 12-word recovery phrase. Write it down and store it securely. This is the only way to recover your wallet if you lose access to this device.
            </p>

            <div className="grid grid-cols-3 gap-x-6 gap-y-2">
              {mnemonicWords.map((word, index) => (
                <div
                  key={index}
                  className="flex items-baseline gap-2.5 text-sm text-[color:var(--ink)]"
                >
                  <span className="text-sm text-[color:var(--ink-3)] font-medium tabular-nums w-4 shrink-0">{index + 1}</span>
                  <span className="font-medium">{word}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={copyMnemonic}
                className="focus-ring flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--accent)]"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                {copiedPhrase ? 'Copied' : 'Copy phrase'}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="confirmMnemonic"
                checked={hasConfirmedMnemonicSave}
                onChange={(e) => onConfirmChange(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-white/[0.08] bg-[color:var(--ground)] text-[color:var(--accent)] focus:ring-[color:var(--accent)] focus:ring-offset-0"
              />
              <label htmlFor="confirmMnemonic" className="text-small text-[color:var(--ink-2)]">
                I have saved my recovery phrase somewhere safe.
              </label>
            </div>

            <button
              type="button"
              onClick={onContinue}
              disabled={!hasConfirmedMnemonicSave}
              className="focus-ring press-effect flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--accent)] px-4 py-3.5 font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)] disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

export default MnemonicReveal;
