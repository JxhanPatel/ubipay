import { Wallet, Copy, CheckCircle2 } from 'lucide-react';
import { useState } from 'react';

type MnemonicRevealProps = {
  pendingMnemonic: string | null;
  hasConfirmedMnemonicSave: boolean;
  onConfirmMnemonicSave: () => void;
  onCancelMnemonicReveal: () => void;
  onCopyMnemonic: () => void;
};

export const MnemonicReveal = ({
  pendingMnemonic,
  hasConfirmedMnemonicSave,
  onConfirmMnemonicSave,
  onCancelMnemonicReveal,
  onCopyMnemonic,
}: MnemonicRevealProps) => {
  const [copied, setCopied] = useState(false);

  if (!pendingMnemonic) {
    return null;
  }

  const mnemonicWords = pendingMnemonic.split(' ');

  const handleCopy = async () => {
    onCopyMnemonic();
    setCopied(true);
    setTimeout(() => setCopied(false), 1300);
  };

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D] px-4">
      <div className="relative w-full max-w-md rounded-xl surface-with-border p-8">
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#C2885B]/[0.10]">
            <Wallet className="h-5 w-5 text-[#C2885B]" />
          </div>
          <div>
            <p className="subhead text-[#71717A]">Backup</p>
            <h1 className="text-heading font-display font-bold text-[#F5F3FF]">Save your recovery phrase</h1>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-4">
            <p className="text-small text-[#71717A]">
              This is your 12-word recovery phrase. Write it down and store it securely. This is the only way to recover your wallet if you lose access to this device.
            </p>

            <div className="grid grid-cols-3 gap-x-6 gap-y-2">
              {mnemonicWords.map((word, index) => (
                <div key={index} className="flex items-baseline gap-2.5 text-sm text-[#F5F3FF]">
                  <span className="text-sm text-[#555] font-medium tabular-nums w-4 shrink-0">{index + 1}</span>
                  <span className="font-medium">{word}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#0F1115] px-4 py-2 text-sm text-[#F5F3FF] transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
              >
                <Copy className="h-4 w-4" />
                {copied ? 'Copied!' : 'Copy phrase'}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="confirmMnemonic"
                checked={hasConfirmedMnemonicSave}
                onChange={(e) => e.target.checked ? onConfirmMnemonicSave() : undefined}
                className="mt-1 h-4 w-4 rounded border-white/[0.08] bg-[#08090D] text-[#C2885B] focus:ring-[#C2885B] focus:ring-offset-0"
              />
              <label htmlFor="confirmMnemonic" className="text-small text-[#71717A]">
                I have saved my recovery phrase somewhere safe.
              </label>
            </div>

            <button
              type="button"
              onClick={onConfirmMnemonicSave}
              disabled={!hasConfirmedMnemonicSave}
              className="press-effect w-full flex items-center justify-center gap-2 rounded-[14px] bg-[#C2885B] px-4 py-3.5 font-medium text-white transition-normal hover:bg-[#C27750] disabled:cursor-not-allowed disabled:opacity-70"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MnemonicReveal;
