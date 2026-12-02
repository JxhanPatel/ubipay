import { memo, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import {
  type Contact,
  filterContacts,
  formatContactLabel,
} from '../../features/contacts/contacts';

type ContactsModalProps = {
  contacts: Contact[];
  addContactInput: string;
  addContactLabel: string;
  addContactError: string | null;
  addContactStatus: 'idle' | 'resolving';
  onChangeAddContactInput: (value: string) => void;
  onChangeAddContactLabel: (value: string) => void;
  onAddContact: () => void;
  onSelectContact: (address: string) => void;
  onRemoveContact: (address: string) => void;
  onClose: () => void;
};

export const ContactsModal = memo(function ContactsModal({
  contacts,
  addContactInput,
  addContactLabel,
  addContactError,
  addContactStatus,
  onChangeAddContactInput,
  onChangeAddContactLabel,
  onAddContact,
  onSelectContact,
  onRemoveContact,
  onClose,
}: ContactsModalProps) {
  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [contactSearchQuery, setContactSearchQuery] = useState('');

  const filteredContacts = useMemo(
    () => filterContacts(contacts, contactSearchQuery),
    [contacts, contactSearchQuery],
  );

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D]/95 px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold">Contacts</h3>
          <button onClick={onClose} className="text-sm text-[#A1A1AA]">
            Close
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <button
            onClick={() => setIsAddContactOpen((prev) => !prev)}
            className={`w-full flex items-center justify-center gap-2 rounded-xl border ${
              isAddContactOpen
                ? 'border-[#C2885B] bg-[#C2885B]/10 text-[#C2885B]'
                : 'border-white/[0.06] bg-[#16171C] text-[#F5F3FF] hover:text-[#F5F3FF]'
            } py-2.5 text-sm font-medium transition`}
            aria-label="Add contact"
          >
            {isAddContactOpen ? <X size={18} /> : <Plus size={18} />}
            Add Contact
          </button>

          {isAddContactOpen ? (
            <div className="rounded-2xl border border-white/[0.06] bg-[#16171C] p-4">
              <p className="subhead mb-3 text-[#A1A1AA]">Add contact</p>
              <div className="space-y-3">
                <input
                  value={addContactInput}
                  onChange={(e) => onChangeAddContactInput(e.target.value)}
                  className="w-full rounded-xl border border-white/[0.06] bg-[#0B0C11] px-3 py-2.5 text-sm text-[#F5F3FF] outline-none"
                  placeholder="0x... or name.arc"
                />
                <input
                  value={addContactLabel}
                  onChange={(e) => onChangeAddContactLabel(e.target.value.trimStart())}
                  className="w-full rounded-xl border border-white/[0.06] bg-[#0B0C11] px-3 py-2.5 text-sm text-[#F5F3FF] outline-none"
                  placeholder="Label (optional)"
                />

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onAddContact();
                      if (!addContactError && addContactInput.trim() && addContactStatus !== 'resolving') {
                        setIsAddContactOpen(false);
                      }
                    }}
                    disabled={!addContactInput.trim() || addContactStatus === 'resolving'}
                    className="rounded-xl bg-[#C2885B] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#C27750] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Add
                  </button>
                  {addContactStatus === 'resolving' ? (
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#C2885B]/30 bg-[#0B0C11] px-3 py-1 text-[11px] text-[#C2885B]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#C2885B]" />
                      Resolving…
                    </div>
                  ) : null}
                </div>

                {addContactError ? <p className="text-xs text-rose-500/70">{addContactError}</p> : null}
              </div>
            </div>
          ) : null}

          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" />
            <input
              type="text"
              value={contactSearchQuery}
              onChange={(e) => setContactSearchQuery(e.target.value)}
              placeholder="Search contacts..."
              className="w-full rounded-xl border border-white/[0.06] bg-[#0B0C11] pl-10 pr-4 py-2.5 text-sm text-[#F5F3FF] outline-none"
            />
          </div>

          {filteredContacts.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-[#16171C] p-4 text-sm text-[#A1A1AA]">
              {contacts.length === 0 ? 'No saved contacts yet.' : 'No contacts match your search.'}
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {filteredContacts.map((contact) => (
                <div
                  key={contact.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#16171C] p-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectContact(contact.address)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C2885B]/15 text-[11px] font-semibold text-[#C2885B]">
                      {formatContactLabel(contact)
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part) => part[0]?.toUpperCase() ?? '')
                        .join('') || contact.address.slice(2, 4).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F5F3FF]">{formatContactLabel(contact)}</p>
                      <p className="truncate text-xs text-[#A1A1AA]">{contact.address}</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveContact(contact.address)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0B0C11] text-[#A1A1AA] transition hover:border-red-500/50 hover:text-red-300"
                    aria-label={`Delete ${formatContactLabel(contact)}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

export default ContactsModal;
