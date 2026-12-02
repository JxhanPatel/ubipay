import { DashboardHeader } from './DashboardHeader';
import { QuickActions } from './QuickActions';
import { Holdings } from './Holdings';
import { TransactionHistory } from './TransactionHistory';
import { NetworkSwitcher } from '../ui/NetworkSwitcher';
import { RefreshCcw, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import type { TransactionHistoryItem } from '../../features/balance/balance';

type DashboardProps = {
  accounts: import('../../features/accounts/accounts').AccountMeta[];
  activeAccountIndex: number;
  address: string;
  copied: boolean;
  onCopyAddress: () => void;
  onLock: () => void;
  onToggleAccountMenu: () => void;
  onToggleSettings: () => void;
  showSettings: boolean;
  transactions: TransactionHistoryItem[];
  isHistoryLoading: boolean;
  historyError: string | null;
  onRefreshHistory: () => void;
  visibleAssets: import('../../features/balance/balance').SendableAssetEntry[];
  getAssetUsdValue: (symbol: string, balance: string) => number | null;
  refreshGenerationRef: { current: number };
  lastAbortRef: { native?: unknown; token?: unknown } | null;
  selectedAssetDetail: string | null;
  showSelectedAssetDetail: boolean;
};

export const Dashboard = ({
  accounts,
  activeAccountIndex,
  address,
  copied,
  onCopyAddress,
  onLock,
  onToggleAccountMenu,
  onToggleSettings,
  showSettings,
  transactions,
  isHistoryLoading,
  historyError,
  onRefreshHistory,
  visibleAssets,
  getAssetUsdValue,
  refreshGenerationRef,
  lastAbortRef,
  selectedAssetDetail,
  showSelectedAssetDetail,
}: DashboardProps) => {
  return (
    <div className="min-h-screen bg-[#0D0C10] text-[#F2F0EC] px-4 pt-3 pb-28 sm:px-6 lg:px-8">
      <DashboardHeader
        accounts={accounts}
        activeAccountIndex={activeAccountIndex}
        address={address}
        copied={copied}
        onCopyAddress={onCopyAddress}
        onLock={onLock}
        onToggleAccountMenu={onToggleAccountMenu}
        onToggleSettings={onToggleSettings}
        showSettings={showSettings}
      />

      {/* Total Balance — hero block */}
      <section className="px-2" aria-label="Total balance">
        <div className="flex items-baseline justify-between gap-4 flex-wrap">
          <div>
            <p className="subhead text-[#8A8187] mb-2">Total Balance</p>
            <h2 className="text-display font-display font-medium text-[#F2F0EC] tabular-nums leading-[0.9]">
              ${visibleAssets.reduce((total, asset) => {
                const value = getAssetUsdValue(asset.symbol, asset.balance);
                return total + (value ?? 0);
              }, 0).toFixed(2)}
            </h2>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <NetworkSwitcher activeChainKey="arc-testnet" onSwitch={() => {}} />
            <button
              onClick={() => {}}
              className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0F1115] transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
              aria-label="Refresh"
            >
              <RefreshCcw className="h-3.5 w-3.5 text-[#71717A] transition-fast group-hover:text-[#C2885B]" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Dashboard;