import { memo } from 'react';
import { Plus, X, Search, Users, Trash2 } from 'lucide-react';
import { filterContacts, removeContact, formatContactLabel, type Contact } from '../../features/contacts/contacts';

type ContactsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  contacts: Contact[];
  onSelectContact: (contact: Contact) => void;
  onRemoveContact: (id: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
};

export const ContactsModal = memo(function ContactsModal({
  isOpen,
  onClose,
  contacts,
  onSelectContact,
  onRemoveContact,
  searchQuery,
  onSearchChange,
}: ContactsModalProps) {
  if (!isOpen) return null;

  const filteredContacts = contacts.filter((c) =>
    c.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.address.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D]/95 px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold text-[#F5F3FF]">Contacts</h3>
          <button onClick={onClose} className="text-sm text-[#71717A]">Close</button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A1A1AA]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search contacts..."
              className="w-full rounded-xl border border-white/[0.06] bg-[#0B0C11] pl-10 pr-4 py-2.5 text-sm text-[#F5F3FF] outline-none"
            />
          </div>

          {/* Contacts list */}
          {filteredContacts.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.06] bg-[#16171C] p-4 text-sm text-[#A1A1AA]">
              {contacts.length === 0 ? 'No saved contacts yet.' : 'No contacts match your search.'}
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {filteredContacts.map((contact) => (
                <div key={contact.id} className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-[#16171C] p-3">
                  <button
                    type="button"
                    onClick={() => onSelectContact(contact)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C2885B]/15 text-[11px] font-semibold text-[#C2885B]">
                      {formatContactLabel(contact)
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((part: string) => part[0]?.toUpperCase() ?? '')
                        .join('') || contact.address.slice(2, 4).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#F5F3FF]">{formatContactLabel(contact)}</p>
                      <p className="truncate text-xs text-[#A1A1AA]">{contact.address}</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveContact(contact.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0B0C11] text-[#A1A1AA] transition hover:border-red-500/50 hover:text-red-300"
                    aria-label={`Delete ${formatContactLabel(contact)}`}
                  >
                    <Trash2 className="h-4 w-4" />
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