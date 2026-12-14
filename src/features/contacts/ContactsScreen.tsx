import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Plus, Search, X } from 'lucide-react';
import {
  type Contact,
  filterContacts,
  formatContactLabel,
  groupContactsByRecency,
} from './contacts';
import { ContactRow } from './ContactRow';
import { ContactForm } from './ContactForm';
import { ContactAvatar } from './ContactAvatar';
import { ContactDetail, type ContactTransfer } from './ContactDetail';
import type { TransactionHistoryItem } from '../app/transactionHistory';

type ContactsScreenProps = {
  contacts: Contact[];
  transactions?: TransactionHistoryItem[];
  explorerUrl?: string;
  addContactInput: string;
  addContactLabel: string;
  addContactError: string | null;
  addContactStatus: 'idle' | 'resolving';
  onChangeAddContactInput: (value: string) => void;
  onChangeAddContactLabel: (value: string) => void;
  onAddContact: () => void;
  /** Open the send flow with this recipient. */
  onSendTo: (address: string) => void;
  onRemoveContact: (address: string) => void;
  onEditContactLabel: (address: string, label: string) => void;
  /** Optional reverse ArcName resolver (address -> handle). */
  resolveArcHandle?: (address: string) => Promise<string | null>;
  onClose: () => void;
};

export const ContactsScreen = memo(function ContactsScreen({
  contacts,
  transactions = [],
  explorerUrl,
  addContactInput,
  addContactLabel,
  addContactError,
  addContactStatus,
  onChangeAddContactInput,
  onChangeAddContactLabel,
  onAddContact,
  onSendTo,
  onRemoveContact,
  onEditContactLabel,
  resolveArcHandle,
  onClose,
}: ContactsScreenProps) {
  const [query, setQuery] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [arcHandle, setArcHandle] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const selectedContact = useMemo(
    () => contacts.find((contact) => contact.address.toLowerCase() === selectedAddress?.toLowerCase()) ?? null,
    [contacts, selectedAddress],
  );

  // Close the detail if the selected contact is removed.
  useEffect(() => {
    if (selectedAddress && !selectedContact) {
      setSelectedAddress(null);
    }
  }, [selectedAddress, selectedContact]);

  // Close the compose view once an add succeeds (the runtime clears the input).
  const prevInput = useRef(addContactInput);
  useEffect(() => {
    const hadInput = prevInput.current.trim().length > 0;
    const nowEmpty = addContactInput.trim().length === 0;
    if (isComposing && hadInput && nowEmpty && addContactStatus === 'idle' && !addContactError) {
      setIsComposing(false);
      setQuery('');
    }
    prevInput.current = addContactInput;
  }, [addContactInput, addContactStatus, addContactError, isComposing]);

  // Resolve an ArcName handle for the open contact, when a resolver is provided.
  useEffect(() => {
    let cancelled = false;
    setArcHandle(null);
    if (!selectedContact || !resolveArcHandle) {
      return undefined;
    }
    void resolveArcHandle(selectedContact.address)
      .then((handle) => {
        if (!cancelled) {
          setArcHandle(handle);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setArcHandle(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedContact, resolveArcHandle]);

  const filtered = useMemo(() => filterContacts(contacts, query), [contacts, query]);
  const groups = useMemo(() => groupContactsByRecency(filtered), [filtered]);
  const isSearching = query.trim().length > 0;

  const transfersFor = (address: string): ContactTransfer[] =>
    transactions
      .filter((tx) => tx.direction === 'sent' && tx.to?.toLowerCase() === address.toLowerCase())
      .map((tx) => ({
        hash: tx.hash,
        value: tx.value,
        symbol: tx.tokenSymbol,
        timestamp: tx.timestamp,
      }));

  const previewContact: Contact = {
    id: 'preview',
    label: addContactLabel,
    address: addContactInput,
    lastUsedAt: 0,
  };

  return (
    <div className="fixed inset-0 z-[5] overflow-y-auto bg-[color:var(--ground)] pb-28">
      <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-3">
        {selectedContact ? (
          <div className="contact-sheet-enter">
            <ContactDetail
              contact={selectedContact}
              arcHandle={arcHandle}
              transfers={transfersFor(selectedContact.address)}
              explorerUrl={explorerUrl}
              editStatus={addContactStatus}
              editError={addContactError}
              onClose={() => setSelectedAddress(null)}
              onSend={(address) => onSendTo(address)}
              onEditLabel={(label) => onEditContactLabel(selectedContact.address, label)}
              onDelete={(address) => {
                onRemoveContact(address);
                setSelectedAddress(null);
              }}
            />
          </div>
        ) : isComposing ? (
          <div className="contact-sheet-enter flex flex-col gap-5">
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setIsComposing(false)}
                className="flex items-center gap-1.5 rounded-full py-1 pr-3 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]"
              >
                <ArrowLeft className="h-4 w-4" />
                Contacts
              </button>
              <h1 className="sr-only">New contact</h1>
            </div>

            <div className="flex items-center gap-3 rounded-[var(--radius-card)] bg-[color:var(--surface)] p-4">
              <ContactAvatar contact={previewContact} size={48} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium text-[color:var(--ink)]">
                  {addContactLabel.trim() || formatContactLabel(previewContact)}
                </p>
                <p className="truncate text-[12px] tabular-nums text-[color:var(--ink-3)]">
                  {addContactInput.trim() || 'Address preview'}
                </p>
              </div>
            </div>

            <ContactForm
              input={addContactInput}
              label={addContactLabel}
              status={addContactStatus}
              error={addContactError}
              onChangeInput={onChangeAddContactInput}
              onChangeLabel={onChangeAddContactLabel}
              onSubmit={onAddContact}
              onCancel={() => setIsComposing(false)}
            />
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close contacts"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[color:var(--ink-2)] transition-fast hover:bg-[color:var(--surface)] hover:text-[color:var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h1 className="text-[20px] font-medium leading-tight text-[color:var(--ink)]">
                  Contacts
                </h1>
              </div>
              <button
                type="button"
                onClick={() => setIsComposing(true)}
                className="press-effect flex items-center gap-1.5 rounded-full bg-[color:var(--ink)] px-3.5 text-[14px] font-medium text-[color:var(--ground)] transition-normal hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
                style={{ height: 44 }}
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--ink-3)]" />
              <label htmlFor="contact-search" className="sr-only">Search contacts</label>
              <input
                id="contact-search"
                name="search"
                type="text"
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by name or address"
                spellCheck={false}
                className="w-full rounded-full bg-[color:var(--surface)] pl-9 pr-9 text-[15px] text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
                style={{ height: 44 }}
              />
              {isSearching ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[color:var(--ink-3)] transition-fast hover:text-[color:var(--ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>

            {isSearching ? (
              <p className="text-[12px] tabular-nums text-[color:var(--ink-2)]">
                {filtered.length} of {contacts.length} contacts
              </p>
            ) : null}

            {filtered.length === 0 ? (
              <div className="rounded-[var(--radius-card)] bg-[color:var(--surface)] p-5">
                <p className="text-[15px] leading-relaxed text-[color:var(--ink)]">
                  {contacts.length === 0
                    ? 'No contacts yet. Save an address after a send, or add one now.'
                    : `No contacts match “${query.trim()}”.`}
                </p>
                {contacts.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setIsComposing(true)}
                    className="mt-4 rounded-full bg-[color:var(--ink)] px-4 text-[14px] font-medium text-[color:var(--ground)] transition-normal hover:opacity-90"
                    style={{ height: 44 }}
                  >
                    Add a contact
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="mt-4 rounded-full px-1 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
                    style={{ height: 32 }}
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {groups.map((group) => (
                  <section key={group.label} className="flex flex-col gap-2">
                    <h2 className="px-1 text-[13px] font-medium text-[color:var(--ink-2)]">
                      {group.label}
                    </h2>
                    <ul className="flex flex-col gap-2">
                      {group.contacts.map((contact) => (
                        <li key={contact.id}>
                          <ContactRow
                            contact={contact}
                            selected={false}
                            onSelect={(address) => setSelectedAddress(address)}
                          />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
});

export default ContactsScreen;