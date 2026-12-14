import { memo, useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, ChevronRight, KeyRound, LoaderCircle, Lock, Plus, Trash2 } from 'lucide-react';
import type { AccountMeta } from '../../features/accounts/accounts';
import { AUTO_LOCK_OPTIONS, type AutoLockMinutes } from '../../lib/pinSecurity';

type SettingsScreenProps = {
  accounts: AccountMeta[];
  activeAccountIndex: number;
  hasSessionSeed: boolean;
  addAccountHint: string | null;
  addAccountError: string | null;
  isAddingAccount: boolean;
  onClose: () => void;
  onOpenContacts: () => void;
  onSwitchAccount: (index: number) => void;
  onRenameAccount: (index: number, label: string) => void;
  onRemoveAccount: (index: number) => void;
  onAddAccount: () => void;
  onRemoveWallet: () => void;
  /** Opens the Change PIN flow (verify current → new → confirm). */
  onChangePin?: () => void;
  /** Locks the wallet immediately. */
  onLockNow?: () => void;
  autoLockMinutes?: AutoLockMinutes;
  onChangeAutoLockMinutes?: (minutes: AutoLockMinutes) => void;
  /** One-line confirmation shown after a security change (e.g. PIN changed). */
  securityNotice?: string | null;
};

export const SettingsScreen = memo(function SettingsScreen({
  accounts,
  activeAccountIndex,
  hasSessionSeed,
  addAccountHint,
  addAccountError,
  isAddingAccount,
  onClose,
  onOpenContacts,
  onSwitchAccount,
  onRenameAccount,
  onRemoveAccount,
  onAddAccount,
  onRemoveWallet,
  onChangePin,
  onLockNow,
  autoLockMinutes = 1,
  onChangeAutoLockMinutes,
  securityNotice = null,
}: SettingsScreenProps) {
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [editingAccountIndex, setEditingAccountIndex] = useState<number | null>(null);
  const [editingAccountLabel, setEditingAccountLabel] = useState('');
  const [confirmAccountRemoval, setConfirmAccountRemoval] = useState(false);
  const [removalTargetIndex, setRemovalTargetIndex] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[5] overflow-y-auto bg-[color:var(--ground)] pb-28">
      <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[color:var(--ink-2)] transition-fast hover:bg-[color:var(--surface)] hover:text-[color:var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-[20px] font-medium leading-tight text-[color:var(--ink)]">
              Settings
            </h1>
          </div>
        </div>

        <div className="contact-sheet-enter flex flex-col gap-4">
          <button
            type="button"
            onClick={onOpenContacts}
            className="flex w-full items-center justify-between rounded-[var(--radius-card)] bg-[color:var(--surface)] px-4 py-3.5 text-left text-[color:var(--ink)] transition-fast hover:bg-[color:var(--raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
          >
            <span className="text-[15px] font-medium">Manage Contacts</span>
            <ChevronRight className="h-4 w-4 text-[color:var(--ink-2)]" />
          </button>

          <div className="flex flex-col gap-3">
            <p className="px-1 text-[13px] font-medium text-[color:var(--ink-2)]">Accounts</p>
            <div className="flex flex-col gap-2">
              {accounts.map((account) => {
                const isActive = account.index === activeAccountIndex;
                const isEditing = editingAccountIndex === account.index;
                const isConfirmingRemoval =
                  confirmAccountRemoval && removalTargetIndex === account.index;

                return (
                  <div
                    key={account.index}
                    className="rounded-[var(--radius-card)] border border-white/[0.06] bg-[color:var(--surface)] p-3"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          aria-label="Account name"
                          name="accountName"
                          autoComplete="off"
                          spellCheck={false}
                          value={editingAccountLabel}
                          onChange={(e) => setEditingAccountLabel(e.target.value.slice(0, 40))}
                          className="min-h-11 min-w-0 flex-1 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--ground)] px-3 py-1.5 text-sm text-[color:var(--ink)] outline-none transition-colors focus-visible:border-[color:var(--accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onRenameAccount(account.index, editingAccountLabel);
                            setEditingAccountIndex(null);
                            setEditingAccountLabel('');
                          }}
                          className="rounded-lg bg-[color:var(--accent)] px-2.5 py-1.5 text-xs font-medium text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAccountIndex(null);
                            setEditingAccountLabel('');
                          }}
                          className="text-xs text-[color:var(--ink-2)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-[color:var(--ink)]">{account.label}</p>
                            {isActive ? (
                              <span className="rounded-full bg-[color:var(--accent)]/20 px-2 py-0.5 text-[10px] font-medium text-[color:var(--accent)]">
                                Active
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[color:var(--ink-2)] tabular-nums">
                            {account.address.slice(0, 6)}…{account.address.slice(-4)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!isActive ? (
                            <button
                              type="button"
                              onClick={() => onSwitchAccount(account.index)}
                              className="focus-ring min-h-9 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--ground)] px-3 py-1 text-[11px] text-[color:var(--ink)] transition hover:border-[color:var(--accent)]/40"
                            >
                              Switch
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAccountIndex(account.index);
                              setEditingAccountLabel(account.label);
                            }}
                            className="focus-ring min-h-9 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--ground)] px-3 py-1 text-[11px] text-[color:var(--ink-2)] transition hover:text-[color:var(--ink)]"
                          >
                            Rename
                          </button>
                          {accounts.length > 1 ? (
                            isConfirmingRemoval ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onRemoveAccount(account.index);
                                    setConfirmAccountRemoval(false);
                                    setRemovalTargetIndex(null);
                                  }}
                                  className="rounded-lg bg-[color:var(--negative)] px-3 py-1 min-h-9 text-[11px] font-semibold text-[color:var(--accent-ink)]"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmAccountRemoval(false);
                                    setRemovalTargetIndex(null);
                                  }}
                                  className="text-[11px] text-[color:var(--ink-2)]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmAccountRemoval(true);
                                  setRemovalTargetIndex(account.index);
                                }}
                                className="focus-ring min-h-9 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--ground)] px-3 py-1 text-[11px] text-[color:var(--ink-2)] transition hover:border-[color:var(--negative)]/60 hover:text-[color:var(--negative)]"
                              >
                                Remove
                              </button>
                            )
                          ) : null}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {!hasSessionSeed && addAccountHint ? (
              <p className="rounded-[var(--radius-card)] border border-white/[0.06] bg-[color:var(--surface)] px-3 py-2 text-xs text-[color:var(--ink-2)]">
                {addAccountHint}
              </p>
            ) : null}

            <button
              type="button"
              onClick={onAddAccount}
              disabled={!hasSessionSeed || isAddingAccount}
              className="press-effect flex w-full items-center justify-center gap-2 rounded-full border border-[color:var(--accent)]/20 bg-[color:var(--accent)]/[0.06] px-4 py-2.5 text-sm font-medium text-[color:var(--accent)] transition-normal hover:border-[color:var(--accent)]/40 hover:bg-[color:var(--accent)]/[0.10] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isAddingAccount ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Adding…
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add Account
                </>
              )}
            </button>

            {addAccountError ? (
              <p className="text-xs text-[color:var(--negative)]">{addAccountError}</p>
            ) : null}
          </div>

          {(onChangePin || onLockNow || onChangeAutoLockMinutes) ? (
            <div className="flex flex-col gap-3">
              <p className="px-1 text-[13px] font-medium text-[color:var(--ink-2)]">Security</p>

              {securityNotice ? (
                <p role="status" className="rounded-[var(--radius-card)] border border-[color:var(--positive)]/40 bg-[color:var(--positive)]/10 px-3 py-2 text-xs text-[color:var(--positive)]">
                  {securityNotice}
                </p>
              ) : null}

              {onChangePin ? (
                <button
                  type="button"
                  onClick={onChangePin}
                  className="focus-ring flex min-h-11 w-full items-center justify-between rounded-[var(--radius-card)] bg-[color:var(--surface)] px-4 py-3 text-left text-[color:var(--ink)] transition-fast hover:bg-[color:var(--raised)]"
                >
                  <span className="flex items-center gap-2.5">
                    <KeyRound className="h-4 w-4 shrink-0 text-[color:var(--ink-2)]" aria-hidden="true" />
                    <span className="text-[15px] font-medium">Change PIN</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--ink-3)]" aria-hidden="true" />
                </button>
              ) : null}

              {onLockNow ? (
                <button
                  type="button"
                  onClick={onLockNow}
                  className="focus-ring flex min-h-11 w-full items-center justify-between rounded-[var(--radius-card)] bg-[color:var(--surface)] px-4 py-3 text-left text-[color:var(--ink)] transition-fast hover:bg-[color:var(--raised)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Lock className="h-4 w-4 shrink-0 text-[color:var(--ink-2)]" aria-hidden="true" />
                    <span className="text-[15px] font-medium">Lock now</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--ink-3)]" aria-hidden="true" />
                </button>
              ) : null}

              {onChangeAutoLockMinutes ? (
                <div className="flex flex-col gap-2 rounded-[var(--radius-card)] bg-[color:var(--surface)] p-4">
                  <p className="text-[13px] font-medium text-[color:var(--ink)]">Auto-lock when you leave the app</p>
                  <p className="text-[12px] leading-relaxed text-[color:var(--ink-3)]">
                    Locks the wallet after switching away or closing the tab for this long.
                  </p>
                  <div className="flex items-center gap-1 rounded-full border border-white/10 bg-[color:var(--ground)] p-1" role="group" aria-label="Auto-lock interval">
                    {AUTO_LOCK_OPTIONS.map((option) => (
                      <button
                        key={option.minutes}
                        type="button"
                        aria-pressed={autoLockMinutes === option.minutes}
                        onClick={() => onChangeAutoLockMinutes(option.minutes)}
                        className={`focus-ring min-h-11 flex-1 rounded-full px-2 text-[13px] font-medium transition-colors ${
                          autoLockMinutes === option.minutes
                            ? 'bg-[color:var(--ink)] text-[color:var(--ground)]'
                            : 'text-[color:var(--ink-2)] hover:text-[color:var(--ink)]'
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-3">
            <p className="px-1 text-[13px] font-medium text-[color:var(--negative)]">Danger zone</p>
            {!confirmRemoval ? (
              <button
                onClick={() => setConfirmRemoval(true)}
                className="w-full flex items-center justify-center gap-2 rounded-[var(--radius-card)] border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/10 px-4 py-3 min-h-12 text-sm font-medium text-[color:var(--negative)] transition-colors hover:bg-[color:var(--negative)]/20"
              >
                <Trash2 className="h-4 w-4" />
                Remove wallet from this device
              </button>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="rounded-[var(--radius-card)] border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/10 p-4 text-sm text-[color:var(--negative)]">
                  <div className="flex items-center gap-2 mb-2">
                    <AlertTriangle className="h-4 w-4 flex-shrink-0" />
                    <strong>Warning:</strong>
                  </div>
                  <p>
                    This action will permanently delete your wallet from this device. Make sure you
                    have your seed phrase or private key backed up securely.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setConfirmRemoval(false);
                      onRemoveWallet();
                    }}
                    className="flex-1 rounded-[var(--radius-card)] bg-[color:var(--negative)] px-4 py-3 min-h-12 text-sm font-medium text-[color:var(--accent-ink)] transition-colors hover:opacity-90"
                  >
                    Yes, remove wallet
                  </button>
                  <button
                    onClick={() => setConfirmRemoval(false)}
                    className="flex-1 rounded-[var(--radius-card)] border border-white/[0.06] bg-[color:var(--surface)] px-4 py-3 text-sm font-medium text-[color:var(--ink)] transition hover:border-[color:var(--accent)]/40"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});

export default SettingsScreen;