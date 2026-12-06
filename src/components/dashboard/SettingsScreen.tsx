import { memo, useState } from 'react';
import { AlertTriangle, ArrowLeft, ChevronRight, LoaderCircle, Plus, Trash2 } from 'lucide-react';
import type { AccountMeta } from '../../features/accounts/accounts';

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
}: SettingsScreenProps) {
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [editingAccountIndex, setEditingAccountIndex] = useState<number | null>(null);
  const [editingAccountLabel, setEditingAccountLabel] = useState('');
  const [confirmAccountRemoval, setConfirmAccountRemoval] = useState(false);
  const [removalTargetIndex, setRemovalTargetIndex] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 z-[5] overflow-y-auto bg-[color:var(--contact-ground)] pb-28">
      <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close settings"
              className="flex h-9 w-9 items-center justify-center rounded-full text-[color:var(--contact-ink-2)] transition-fast hover:bg-[color:var(--contact-surface)] hover:text-[color:var(--contact-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--contact-ground)]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="text-[20px] font-medium leading-tight text-[color:var(--contact-ink)]">
              Settings
            </h1>
          </div>
        </div>

        <div className="contact-sheet-enter flex flex-col gap-4">
          <button
            type="button"
            onClick={onOpenContacts}
            className="flex w-full items-center justify-between rounded-[16px] bg-[color:var(--contact-surface)] px-4 py-3.5 text-left text-[color:var(--contact-ink)] transition-fast hover:bg-[color:var(--contact-raised)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--contact-ground)]"
          >
            <span className="text-[15px] font-medium">Manage Contacts</span>
            <ChevronRight className="h-4 w-4 text-[color:var(--contact-ink-2)]" />
          </button>

          <div className="flex flex-col gap-3">
            <p className="px-1 text-[13px] font-medium text-[color:var(--contact-ink-2)]">Accounts</p>
            <div className="flex flex-col gap-2">
              {accounts.map((account) => {
                const isActive = account.index === activeAccountIndex;
                const isEditing = editingAccountIndex === account.index;
                const isConfirmingRemoval =
                  confirmAccountRemoval && removalTargetIndex === account.index;

                return (
                  <div
                    key={account.index}
                    className="rounded-[16px] border border-white/[0.06] bg-[color:var(--contact-surface)] p-3"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={editingAccountLabel}
                          onChange={(e) => setEditingAccountLabel(e.target.value.slice(0, 40))}
                          className="flex-1 rounded-lg border border-white/[0.06] bg-[color:var(--contact-ground)] px-2 py-1.5 text-sm text-[color:var(--contact-ink)] outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onRenameAccount(account.index, editingAccountLabel);
                            setEditingAccountIndex(null);
                            setEditingAccountLabel('');
                          }}
                          className="rounded-lg bg-[color:var(--contact-accent)] px-2.5 py-1.5 text-xs font-medium text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAccountIndex(null);
                            setEditingAccountLabel('');
                          }}
                          className="text-xs text-[color:var(--contact-ink-2)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-[color:var(--contact-ink)]">{account.label}</p>
                            {isActive ? (
                              <span className="rounded-full bg-[color:var(--contact-accent)]/20 px-2 py-0.5 text-[10px] font-medium text-[color:var(--contact-accent)]">
                                Active
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[color:var(--contact-ink-2)] tabular-nums">
                            {account.address.slice(0, 6)}...{account.address.slice(-4)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!isActive ? (
                            <button
                              type="button"
                              onClick={() => onSwitchAccount(account.index)}
                              className="rounded-lg border border-white/[0.06] bg-[color:var(--contact-ground)] px-2 py-1 text-[11px] text-[color:var(--contact-ink)] transition hover:border-[color:var(--contact-accent)]/40"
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
                            className="rounded-lg border border-white/[0.06] bg-[color:var(--contact-ground)] px-2 py-1 text-[11px] text-[color:var(--contact-ink-2)] transition hover:text-[color:var(--contact-ink)]"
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
                                  className="rounded-lg bg-red-500 px-2 py-1 text-[11px] text-white"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmAccountRemoval(false);
                                    setRemovalTargetIndex(null);
                                  }}
                                  className="text-[11px] text-[color:var(--contact-ink-2)]"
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
                                className="rounded-lg border border-white/[0.06] bg-[color:var(--contact-ground)] px-2 py-1 text-[11px] text-[color:var(--contact-ink-2)] transition hover:border-red-500/50 hover:text-red-300"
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
              <p className="rounded-[16px] border border-white/[0.06] bg-[color:var(--contact-surface)] px-3 py-2 text-xs text-[color:var(--contact-ink-2)]">
                {addAccountHint}
              </p>
            ) : null}

            <button
              type="button"
              onClick={onAddAccount}
              disabled={!hasSessionSeed || isAddingAccount}
              className="press-effect flex w-full items-center justify-center gap-2 rounded-full border border-[color:var(--contact-accent)]/20 bg-[color:var(--contact-accent)]/[0.06] px-4 py-2.5 text-sm font-medium text-[color:var(--contact-accent)] transition-normal hover:border-[color:var(--contact-accent)]/40 hover:bg-[color:var(--contact-accent)]/[0.10] disabled:cursor-not-allowed disabled:opacity-50"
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
              <p className="text-xs text-rose-500/70">{addAccountError}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-3">
            <p className="px-1 text-[13px] font-medium text-rose-500/80">Danger zone</p>
            {!confirmRemoval ? (
              <button
                onClick={() => setConfirmRemoval(true)}
                className="w-full flex items-center justify-center gap-2 rounded-[16px] border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300 transition hover:bg-red-500/20"
              >
                <Trash2 className="h-4 w-4" />
                Remove wallet from this device
              </button>
            ) : (
              <div className="flex flex-col gap-3">
                <div className="rounded-[16px] border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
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
                    className="flex-1 rounded-[16px] bg-red-500 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-600"
                  >
                    Yes, remove wallet
                  </button>
                  <button
                    onClick={() => setConfirmRemoval(false)}
                    className="flex-1 rounded-[16px] border border-white/[0.06] bg-[color:var(--contact-surface)] px-4 py-3 text-sm font-medium text-[color:var(--contact-ink)] transition hover:border-[color:var(--contact-accent)]/40"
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