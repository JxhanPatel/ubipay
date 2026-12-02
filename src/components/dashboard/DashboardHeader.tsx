import { Copy, Lock, X, Settings } from 'lucide-react';
import logoUrl from '../../assets/logo.png';
import type { AccountMeta } from '../../features/accounts/accounts';

type DashboardHeaderProps = {
  accounts: AccountMeta[];
  activeAccountIndex: number;
  address: string;
  copied: boolean;
  onCopyAddress: () => void;
  onLock: () => void;
  onToggleAccountMenu: () => void;
  onCloseSettings?: () => void;
  onToggleSettings?: () => void;
  showSettings?: boolean;
};

export const DashboardHeader = ({
  accounts,
  activeAccountIndex,
  address,
  copied,
  onCopyAddress,
  onLock,
  onToggleAccountMenu,
  onCloseSettings,
  onToggleSettings,
  showSettings = false,
}: DashboardHeaderProps) => {
  const activeLabel = accounts.find((a) => a.index === activeAccountIndex)?.label ?? 'Arc Network';

  return (
    <header className="flex items-center justify-between py-1.5 px-2">
      <div className="flex items-center gap-2.5">
        <img src={logoUrl} alt="UbiPay" width={36} height={36} className="h-9 w-9 object-contain" />
        <div className="flex flex-col leading-tight flex">
          <span className="text-heading font-display font-bold text-[#F5F3FF] text-base sm:text-heading">
            UbiPay
          </span>
          <button
            type="button"
            onClick={onToggleAccountMenu}
            className="subhead text-[#71717A] hover:text-[#A1A1AA] transition-colors text-[11px] sm:text-xs truncate max-w-[120px]"
            aria-expanded={false}
            aria-label="Select account"
          >
            {activeLabel}
          </button>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onCopyAddress}
          className="group flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#0F1115] px-3 py-1.5 transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
          aria-label="Copy wallet address"
        >
          <span className="font-normal text-[11px] text-[#A1A1AA] transition-fast group-hover:text-[#F5F3FF]">
            {address.slice(0, 6)}…{address.slice(-4)}
          </span>
          <Copy
            key={copied ? 'pulse' : 'idle'}
            className={`h-3.5 w-3.5 text-[#71717A] transition-fast group-hover:text-[#A1A1AA] ${copied ? 'copy-pulse' : ''}`}
          />
        </button>
        <button
          type="button"
          onClick={onLock}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0F1115] text-[#71717A] transition-fast hover:border-[#C2885B]/40 hover:text-[#F5F3FF]"
          aria-label="Lock wallet"
        >
          <Lock className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => { onToggleSettings?.(); }}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0F1115] text-[#71717A] transition-fast hover:border-[#C2885B]/40 hover:text-[#F5F3FF]"
          aria-label="Settings"
        >
          <Settings className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
};

export default DashboardHeader;
