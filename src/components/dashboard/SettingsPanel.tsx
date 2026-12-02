import { Settings, LogOut, Shield, RefreshCcw, ChevronRight, Users } from 'lucide-react';
import { useState } from 'react';

type SettingsPanelProps = {
  showSettings: boolean;
  setShowSettings: (visible: boolean) => void;
  accounts: any[];
  activeAccountIndex: number;
  onAccountSelect: (index: number) => void;
  onLogout: () => void;
  onRefresh: () => void;
};

export const SettingsPanel = ({
  showSettings,
  setShowSettings,
  accounts,
  activeAccountIndex,
  onAccountSelect,
  onLogout,
  onRefresh,
}: SettingsPanelProps) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="px-2">
      <div className="rounded-[20px] border border-white/5 bg-[#111216] p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-[#F5F3FF]">Settings</h3>
          <button
            onClick={() => setShowSettings(false)}
            className="text-xs text-[#71717A] hover:text-[#A1A1AA] transition-colors"
            aria-label="Close settings"
          >
            ←
          </button>
        </div>

        <div className="space-y-3">
          {/* Account Management */}
          <div>
            <p className="subhead text-[#71717A] mb-2">Accounts</p>
            {accounts.map((account, idx) => (
              <div
                key={account.index}
                className={`flex items-center gap-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors ${
                  idx === activeAccountIndex ? 'bg-[#C2885B]/[0.06]' : ''
                }`}
              >
                <span className="text-sm font-medium text-[#F5F3FF]">{account.label}</span>
                <span className="text-xs text-[#71717A]">{account.address?.slice(0, 6)}…{account.address?.slice(-4)}</span>
              </div>
            ))}
          </div>

          {/* Security Settings */}
          <div>
            <p className="subhead text-[#71717A] mb-2">Security</p>
            <button
              onClick={onLogout}
              className="w-full flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0F1115] px-4 py-2.5 text-sm font-medium text-[#F5F3FF] transition-normal hover:bg-[#C2885B]/60"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4 text-[#A1A1AA]" />
              Log Out
            </button>
          </div>

          {/* Network Refresh */}
          <div>
            <p className="subhead text-[#71717A] mb-2">Network</p>
            <button
              onClick={onRefresh}
              className="w-full flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0F1115] px-4 py-2.5 text-sm font-medium text-[#F5F3FF] transition-normal hover:bg-[#C2885B]/60"
              aria-label="Refresh network"
            >
              <RefreshCcw className="h-4 w-4 text-[#71717A]" />
              Refresh Network
            </button>
          </div>

          {/* Contacts */}
          <div>
            <p className="subhead text-[#71717A] mb-2">Contacts</p>
            <button
              onClick={() => setExpanded(!expanded)}
              className="w-full flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#0F1115] px-4 py-2.5 text-sm font-medium text-[#F5F3FF] transition-normal hover:bg-[#C2885B]/60"
              aria-label="Manage contacts"
            >
              <ChevronRight className={`h-4 w-4 text-[#71717A] transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`} />
              {expanded ? 'Hide Contacts' : 'Manage Contacts'}
              <Users className="h-4 w-4 text-[#A1A1AA] ml-2 opacity-60" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default SettingsPanel;