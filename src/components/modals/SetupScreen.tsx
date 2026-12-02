import { memo } from 'react';
import { Download, Upload, Wallet } from 'lucide-react';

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
  return (
    <div className="min-h-screen bg-[#08090D] text-[#F5F3FF] flex items-center justify-center px-4 py-10">
      <div className="relative w-full max-w-md rounded-xl surface-with-border p-8">
        <div className="mb-8 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C2885B]/[0.10]">
              <Wallet className="h-5 w-5 text-[#C2885B]" />
            </div>
            <div>
              <p className="subhead text-[#71717A]">Self-custodial</p>
              <h1 className="text-heading font-display font-bold text-[#F5F3FF]">Arc Wallet</h1>
            </div>
          </div>
          <button
            onClick={onTryTestWallet}
            disabled={isLoading || isProcessing}
            className="group flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#0F1115] px-4 py-3.5 text-sm font-medium text-[#F5F3FF] transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/30 focus-visible:ring-offset-2 min-h-[44px] min-w-[44px]"
            aria-label="Try with a test wallet"
          >
            <span className="text-sm">Try with a test wallet</span>
          </button>
        </div>

        <div className="mb-6 space-y-2">
          <h2 className="text-heading font-display font-bold text-[#F5F3FF]">Secure your Arc Testnet wallet</h2>
          <p className="text-small text-[#71717A]">Create a fresh wallet or import an existing one directly in your browser.</p>
        </div>

        <div className="space-y-3">
          <button
            onClick={onCreateWallet}
            disabled={isLoading || isProcessing}
            className="press-effect flex w-full items-center justify-center gap-2 rounded-[14px] bg-[#C2885B] px-4 py-3.5 font-medium text-white transition-normal hover:bg-[#C27750]"
          >
            <Download className="h-4 w-4" />
            {isLoading || isProcessing ? 'Preparing…' : 'Create New Wallet'}
          </button>

          <div className="rounded-[14px] border border-white/[0.06] bg-[#0F1115]/60 p-4">
            <label className="mb-2 block text-sm font-medium text-[#71717A]">Import wallet</label>
            <textarea
              value={importInput}
              onChange={(e) => setImportInput(e.target.value)}
              rows={4}
              placeholder="12/15/18/21/24-word seed phrase or 0x private key"
              className="w-full rounded-xl border border-white/[0.06] bg-[#08090D] px-3 py-2.5 text-sm text-[#F5F3FF] outline-none ring-0 placeholder:text-[#71717A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D] transition-fast"
            />
            <button
              onClick={onImportWallet}
              disabled={isLoading || isProcessing}
              className="press-effect mt-3 flex w-full items-center justify-center gap-2 rounded-[14px] border border-white/[0.06] bg-[#0F1115] px-4 py-3 text-sm font-medium text-[#F5F3FF] transition-normal hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.06]"
            >
              <Upload className="h-4 w-4" />
              Import Wallet
            </button>
          </div>
        </div>

        {error ? <p className="mt-4 text-sm text-rose-500/70">{error}</p> : null}
      </div>
    </div>
  );
});

export default SetupScreen;
