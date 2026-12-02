import { memo, useState } from 'react';
import { AlertTriangle, ChevronRight, LoaderCircle, Plus, Trash2, Users } from 'lucide-react';
import type { AccountMeta } from '../../features/accounts/accounts';

type SettingsModalProps = {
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

export const SettingsModal = memo(function SettingsModal({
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
}: SettingsModalProps) {
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [editingAccountIndex, setEditingAccountIndex] = useState<number | null>(null);
  const [editingAccountLabel, setEditingAccountLabel] = useState('');
  const [confirmAccountRemoval, setConfirmAccountRemoval] = useState(false);
  const [removalTargetIndex, setRemovalTargetIndex] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D]/95 px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold">Settings</h3>
          <button
            onClick={() => {
              setConfirmRemoval(false);
              onClose();
            }}
            className="text-sm text-[#A1A1AA]"
          >
            Close
          </button>
        </div>
        <div className="mt-6 space-y-3">
          <button
            onClick={onOpenContacts}
            className="flex w-full items-center justify-between rounded-2xl border border-white/[0.06] bg-[#16171C] px-4 py-3 text-left text-[#F5F3FF] transition hover:border-[#C2885B]/40"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.06] bg-[#111216]">
                <Users className="h-4 w-4 text-[#C2885B]" />
              </div>
              <span className="text-sm font-medium">Manage Contacts</span>
            </div>
            <ChevronRight className="h-4 w-4 text-[#A1A1AA]" />
          </button>

          <div className="mb-1 pt-2">
            <p className="text-sm font-medium text-[#A1A1AA] mb-3">Accounts</p>
            <div className="space-y-2">
              {accounts.map((account) => {
                const isActive = account.index === activeAccountIndex;
                const isEditing = editingAccountIndex === account.index;
                const isConfirmingRemoval =
                  confirmAccountRemoval && removalTargetIndex === account.index;

                return (
                  <div
                    key={account.index}
                    className="rounded-xl border border-white/[0.06] bg-[#16171C] p-3"
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={editingAccountLabel}
                          onChange={(e) => setEditingAccountLabel(e.target.value.slice(0, 40))}
                          className="flex-1 rounded-lg border border-white/[0.06] bg-[#0B0C11] px-2 py-1.5 text-sm text-[#F5F3FF] outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => {
                            onRenameAccount(account.index, editingAccountLabel);
                            setEditingAccountIndex(null);
                            setEditingAccountLabel('');
                          }}
                          className="rounded-lg bg-[#C2885B] px-2.5 py-1.5 text-xs font-medium text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAccountIndex(null);
                            setEditingAccountLabel('');
                          }}
                          className="text-xs text-[#A1A1AA]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-medium text-[#F5F3FF]">{account.label}</p>
                            {isActive ? (
                              <span className="rounded-full bg-[#C2885B]/20 px-2 py-0.5 text-[10px] font-medium text-[#C2885B]">
                                Active
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#A1A1AA] tabular-nums">
                            {account.address.slice(0, 6)}...{account.address.slice(-4)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!isActive ? (
                            <button
                              type="button"
                              onClick={() => onSwitchAccount(account.index)}
                              className="rounded-lg border border-white/[0.06] bg-[#111216] px-2 py-1 text-[11px] text-[#F5F3FF] transition hover:border-[#C2885B]/40"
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
                            className="rounded-lg border border-white/[0.06] bg-[#111216] px-2 py-1 text-[11px] text-[#A1A1AA] transition hover:text-[#F5F3FF]"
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
                                  className="text-[11px] text-[#A1A1AA]"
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
                                className="rounded-lg border border-white/[0.06] bg-[#111216] px-2 py-1 text-[11px] text-[#A1A1AA] transition hover:border-red-500/50 hover:text-red-300"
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
              <p className="mt-3 rounded-xl border border-white/[0.06] bg-[#16171C] px-3 py-2 text-xs text-[#A1A1AA]">
                {addAccountHint}
              </p>
            ) : null}

            <button
              type="button"
              onClick={onAddAccount}
              disabled={!hasSessionSeed || isAddingAccount}
              className="press-effect mt-3 flex w-full items-center justify-center gap-2 rounded-[14px] border border-[#C2885B]/20 bg-[#C2885B]/[0.06] px-4 py-2.5 text-sm font-medium text-[#C2885B] transition-normal hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.10] disabled:cursor-not-allowed disabled:opacity-50"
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
              <p className="mt-2 text-xs text-rose-500/70">{addAccountError}</p>
            ) : null}
          </div>

          <div className="mb-1 pt-2">
            <p className="text-sm font-medium text-rose-500/80 mb-3">Danger zone</p>
            {!confirmRemoval ? (
              <button
                onClick={() => setConfirmRemoval(true)}
                className="w-full flex items-center justify-center gap-2 rounded-2xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-300 transition hover:bg-red-500/20"
              >
                <Trash2 className="h-4 w-4" />
                Remove wallet from this device
              </button>
            ) : (
              <div className="space-y-3">
                <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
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
                    className="flex-1 rounded-2xl bg-red-500 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-600"
                  >
                    Yes, remove wallet
                  </button>
                  <button
                    onClick={() => setConfirmRemoval(false)}
                    className="flex-1 rounded-2xl border border-white/[0.06] bg-[#16171C] px-4 py-3 text-sm font-medium text-[#F5F3FF] transition hover:border-[#C2885B]/40"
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

export default SettingsModal;
