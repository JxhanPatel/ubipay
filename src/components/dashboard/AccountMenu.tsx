import { memo, type RefObject } from 'react';
import { Plus } from 'lucide-react';
import type { AccountMeta } from '../../features/accounts/accounts';

type AccountMenuProps = {
  menuRef: RefObject<HTMLDivElement>;
  accounts: AccountMeta[];
  activeAccountIndex: number;
  hasSessionSeed: boolean;
  onClose: () => void;
  onSwitchAccount: (index: number) => void;
  onAddAccount: () => void;
};

export const AccountMenu = memo(function AccountMenu({
  menuRef,
  accounts,
  activeAccountIndex,
  hasSessionSeed,
  onClose,
  onSwitchAccount,
  onAddAccount,
}: AccountMenuProps) {
  return (
    <div ref={menuRef} className="relative">
      <div
        className="absolute z-50 mt-1 w-full max-w-sm rounded-[var(--radius-control)] border border-white/[0.08] bg-[color:var(--surface)] overflow-hidden surface-with-border"
        role="menu"
        aria-label="Account selector"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <div className="px-4 py-3">
          <p className="subhead text-[color:var(--ink-2)]">Account</p>
        </div>
        <div className="py-1">
          {accounts.map((account) => {
            const isActive = account.index === activeAccountIndex;
            return (
              <button
                key={account.index}
                type="button"
                role="menuitem"
                tabIndex={0}
                onClick={() => {
                  if (!isActive) onSwitchAccount(account.index);
                  onClose();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!isActive) onSwitchAccount(account.index);
                    onClose();
                  }
                }}
                className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-fast ${
                  isActive ? 'bg-[color:var(--accent)]/[0.06]' : 'hover:bg-white/[0.04]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-sm font-medium text-[color:var(--ink)]">{account.label}</p>
                    {isActive ? (
                      <span className="rounded-full bg-[color:var(--accent)]/[0.1] px-2 py-0.5 text-xs font-medium text-[color:var(--accent)]">
                        Active
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[color:var(--ink-2)] tabular-nums">
                    {account.address.slice(0, 6)}…{account.address.slice(-4)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        <div className="p-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddAccount();
            }}
            disabled={!hasSessionSeed}
            className="flex w-full items-center gap-2 rounded-[var(--radius-control)] px-3 py-2.5 text-sm font-medium text-[color:var(--accent)] transition-fast hover:bg-[color:var(--accent)]/[0.08] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add Account
          </button>
        </div>
      </div>
    </div>
  );
});

export default AccountMenu;
