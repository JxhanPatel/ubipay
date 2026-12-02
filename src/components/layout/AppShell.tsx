import { memo } from 'react';
import { Lock } from 'lucide-react';
import { QuickActions } from '../dashboard/QuickActions';

export type AppScreenState = 'setup' | 'unlock' | 'create-passcode' | 'confirm-passcode' | 'dashboard';

type AppShellProps = {
  appState: AppScreenState;
  walletAddress: string | null;
  activeChainKey: string;
  onLock: () => void;
  onSend: () => void;
  onReceive: () => void;
  onRequest: () => void;
  onSwap: () => void;
  onContacts: () => void;
  onScanner: () => void;
  onSettings: () => void;
  onHistory: () => void;
};

export const AppShell = memo(function AppShell({
  appState,
  walletAddress,
  activeChainKey,
  onLock,
  onSend,
  onReceive,
  onRequest,
  onSwap,
  onContacts,
  onScanner,
  onSettings,
  onHistory,
}: AppShellProps) {
  if (appState !== 'dashboard' || !walletAddress) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[#0D0C10] text-[#F2F0EC] px-4 pt-3 pb-28 sm:px-6 lg:px-8">
      <div className="relative mx-auto flex max-w-md flex-col gap-3">
        {/* Header */}
        <header className="flex items-center justify-between py-1.5 px-2">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9" />
            <div className="flex flex-col leading-tight flex">
              <span className="text-heading font-display font-bold text-[#F5F3FF] text-base sm:text-heading">UbiPay</span>
              <span className="subhead text-[#71717A]">Arc Network</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={onLock}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0F1115] text-[#71717A] transition-fast hover:border-[#C2885B]/40 hover:text-[#F5F3FF]"
              aria-label="Lock wallet"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {/* Quick Actions — Pill Action Dock */}
        <section className="px-2">
          <QuickActions
            onSend={onSend}
            onReceive={onReceive}
            onRequest={onRequest}
            onSwap={onSwap}
            onContacts={onContacts}
            onScanner={onScanner}
            onSettings={onSettings}
            onHistory={onHistory}
          />
        </section>
      </div>
    </div>
  );
});