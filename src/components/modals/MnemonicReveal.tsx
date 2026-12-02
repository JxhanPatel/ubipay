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
    <div className="min-h-screen bg-[#08090D] text-[#F5F3FF] flex items-center justify-center px-4 py-10">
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
                <div
                  key={index}
                  className="flex items-baseline gap-2.5 text-sm text-[#F5F3FF]"
                >
                  <span className="text-sm text-[#555] font-medium tabular-nums w-4 shrink-0">{index + 1}</span>
                  <span className="font-medium">{word}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={copyMnemonic}
                className="flex items-center gap-2 rounded-full border border-white/[0.06] bg-[#0F1115] px-4 py-2 text-sm text-[#F5F3FF] transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
              >
                <Copy className="h-4 w-4" />
                {copiedPhrase ? 'Copied!' : 'Copy phrase'}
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
                className="mt-1 h-4 w-4 rounded border-white/[0.08] bg-[#08090D] text-[#C2885B] focus:ring-[#C2885B] focus:ring-offset-0"
              />
              <label htmlFor="confirmMnemonic" className="text-small text-[#71717A]">
                I have saved my recovery phrase somewhere safe.
              </label>
            </div>

            <button
              type="button"
              onClick={onContinue}
              disabled={!hasConfirmedMnemonicSave}
              className="press-effect w-full flex items-center justify-center gap-2 rounded-[14px] bg-[#C2885B] px-4 py-3.5 font-medium text-white transition-normal hover:bg-[#C27750] disabled:opacity-70"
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
