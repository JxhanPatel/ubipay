import { memo } from 'react';
import { Download, FlaskConical, Upload, Wallet } from 'lucide-react';

type SetupScreenProps = {
  isLoading: boolean;
  isProcessing: boolean;
  importInput: string;
  setImportInput: (value: string) => void;
  error: string | null;
  onCreateWallet: () => void;
  onImportWallet: () => void;
  onTryTestWallet: () => void;
};

export const SetupScreen = memo(function SetupScreen({
  isLoading,
  isProcessing,
  importInput,
  setImportInput,
  error,
  onCreateWallet,
  onImportWallet,
  onTryTestWallet,
}: SetupScreenProps) {
  const busy = isLoading || isProcessing;
  return (
    <div className="flex min-h-screen items-center justify-center bg-[color:var(--ground)] px-4 py-10 text-[color:var(--ink)]">
      <div className="surface-with-border relative w-full max-w-md rounded-[var(--radius-card)] p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--accent)]/[0.10]">
            <Wallet className="h-5 w-5 text-[color:var(--accent)]" aria-hidden="true" />
          </div>
          <div>
            <p className="subhead text-[color:var(--ink-2)]">Self-custodial</p>
            <h1 className="text-heading font-display font-bold text-[color:var(--ink)]">UbiPay</h1>
          </div>
        </div>

        <div className="mb-6 space-y-2">
          <h2 className="text-heading font-display font-bold text-[color:var(--ink)]">Secure your wallet</h2>
          <p className="text-small text-[color:var(--ink-2)]">Create a fresh wallet or import an existing one directly in your browser. Your keys never leave this device.</p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={onCreateWallet}
            disabled={busy}
            className="focus-ring press-effect flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--accent)] px-4 py-3.5 font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)] disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Preparing…' : 'Create new wallet'}
          </button>

          <div className="rounded-[var(--radius-card)] border border-white/10 bg-[color:var(--input)] p-4">
            <label htmlFor="import-seed" className="mb-2 block text-sm font-medium text-[color:var(--ink-2)]">Import wallet</label>
            <textarea
              id="import-seed"
              name="seedPhrase"
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              rows={4}
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'setup-error' : undefined}
              placeholder="12/15/18/21/24-word seed phrase or 0x private key"
              className="w-full rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--ground)] px-3 py-2.5 text-sm text-[color:var(--ink)] outline-none transition-colors placeholder:text-[color:var(--ink-3)] focus-visible:border-[color:var(--accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
            />
            <button
              type="button"
              onClick={onImportWallet}
              disabled={busy}
              className="focus-ring press-effect mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-3 text-sm font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 hover:bg-[color:var(--accent)]/[0.06] disabled:opacity-60"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import wallet
            </button>
          </div>

          <button
            type="button"
            onClick={onTryTestWallet}
            disabled={busy}
            className="focus-ring flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-[color:var(--ink-2)] transition-colors hover:text-[color:var(--accent)] disabled:opacity-60"
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Try with a test wallet
          </button>
        </div>

        {error ? (
          <p id="setup-error" role="alert" className="mt-4 text-sm text-[color:var(--negative)]">{error}</p>
        ) : null}
      </div>
    </div>
  );
});

export default SetupScreen;
