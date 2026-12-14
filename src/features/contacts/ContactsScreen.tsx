import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Plus, QrCode, Search, Users, X } from 'lucide-react';
import { ethers } from 'ethers';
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
  /** Restores a deleted contact verbatim (undo). */
  onRestoreContact?: (contact: Contact) => void;
  onEditContactLabel: (address: string, label: string) => void;
  /** Optional reverse ArcName resolver (address -> handle). */
  resolveArcHandle?: (address: string) => Promise<string | null>;
  /** Optional forward resolver (.arc handle -> address) for the compose preview. */
  resolveArcHandleForInput?: (handle: string) => Promise<string | null>;
  /** Opens the QR scanner to fill the compose form or start a new contact. */
  onScanContact?: () => void;
  /** Incremented by the runtime after a successful contact scan to open compose. */
  openComposeSignal?: number;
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
  onRestoreContact,
  onEditContactLabel,
  resolveArcHandle,
  resolveArcHandleForInput,
  onScanContact,
  openComposeSignal,
  onClose,
}: ContactsScreenProps) {
  const [query, setQuery] = useState('');
  const [isComposing, setIsComposing] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [arcHandle, setArcHandle] = useState<string | null>(null);
  const [pendingDeleted, setPendingDeleted] = useState<Contact | null>(null);
  const [resolvedPreview, setResolvedPreview] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const listScrollTopRef = useRef(0);
  const lastSelectedAddressRef = useRef<string | null>(null);
  const prevSelectedAddressRef = useRef<string | null>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  const composeHeadingRef = useRef<HTMLHeadingElement>(null);
  const composeSignalRef = useRef(openComposeSignal ?? 0);

  // Escape steps back one view at a time: detail -> list -> close. A Sheet
  // (e.g. the QR scanner) layered above owns Escape while it is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (document.querySelector('[role="dialog"]')) return;
      if (selectedAddress) {
        setSelectedAddress(null);
      } else if (isComposing) {
        setIsComposing(false);
      } else {
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, isComposing, selectedAddress]);

  // Returning from detail restores list scroll and focus to the row that
  // was opened (or to the list heading if that contact was deleted).
  useEffect(() => {
    const wasSelected = prevSelectedAddressRef.current;
    prevSelectedAddressRef.current = selectedAddress;
    if (wasSelected && !selectedAddress) {
      const container = scrollContainerRef.current;
      if (container) container.scrollTop = listScrollTopRef.current;
      const restoreTo = lastSelectedAddressRef.current;
      const row = restoreTo
        ? container?.querySelector<HTMLElement>(`[data-contact-address="${restoreTo}"]`)
        : null;
      if (row) {
        row.focus();
      } else {
        listHeadingRef.current?.focus();
      }
    }
  }, [selectedAddress]);

  // Land focus on the compose heading when the form opens.
  useEffect(() => {
    if (isComposing) composeHeadingRef.current?.focus();
  }, [isComposing]);

  // A successful contact scan (from the empty state) opens the compose form
  // with the scanned address already filled in.
  useEffect(() => {
    const signal = openComposeSignal ?? 0;
    if (signal !== composeSignalRef.current) {
      composeSignalRef.current = signal;
      if (signal > 0) setIsComposing(true);
    }
  }, [openComposeSignal]);

  // Auto-dismiss the delete-undo toast.
  useEffect(() => {
    if (!pendingDeleted) return undefined;
    const timer = window.setTimeout(() => setPendingDeleted(null), 5000);
    return () => window.clearTimeout(timer);
  }, [pendingDeleted]);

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

  // Resolve a typed .arc handle for the compose preview (debounced).
  const trimmedInput = addContactInput.trim();
  useEffect(() => {
    setResolvedPreview(null);
    if (!resolveArcHandleForInput || !trimmedInput.toLowerCase().endsWith('.arc')) {
      return undefined;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void resolveArcHandleForInput(trimmedInput)
        .then((address) => {
          if (!cancelled) setResolvedPreview(address);
        })
        .catch(() => {
          if (!cancelled) setResolvedPreview(null);
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedInput, resolveArcHandleForInput]);

  const filtered = useMemo(() => filterContacts(contacts, query), [contacts, query]);
  const groups = useMemo(() => groupContactsByRecency(filtered), [filtered]);
  const isSearching = query.trim().length > 0;

  const transfersFor = (address: string): ContactTransfer[] =>
    transactions
      .filter((tx) =>
        (tx.direction === 'sent' && tx.to?.toLowerCase() === address.toLowerCase()) ||
        (tx.direction === 'received' && tx.from?.toLowerCase() === address.toLowerCase()),
      )
      .map((tx) => ({
        hash: tx.hash,
        value: tx.value,
        symbol: tx.tokenSymbol,
        timestamp: tx.timestamp,
        direction: tx.direction === 'sent' ? 'sent' as const : 'received' as const,
      }))
      .sort((a, b) => b.timestamp - a.timestamp);

  const handleSelectContact = (address: string) => {
    listScrollTopRef.current = scrollContainerRef.current?.scrollTop ?? 0;
    lastSelectedAddressRef.current = address;
    setSelectedAddress(address);
  };

  const handleDeleteContact = (address: string) => {
    const contact = contacts.find((c) => c.address.toLowerCase() === address.toLowerCase()) ?? null;
    onRemoveContact(address);
    setSelectedAddress(null);
    if (contact && onRestoreContact) {
      setPendingDeleted(contact);
    }
  };

  const checksummedPreview = useMemo(() => {
    if (!/^0x[a-fA-F0-9]{40}$/.test(trimmedInput)) return null;
    try {
      return ethers.getAddress(trimmedInput);
    } catch {
      return null;
    }
  }, [trimmedInput]);

  const duplicateContact = useMemo(
    () => contacts.find((c) => c.address.toLowerCase() === trimmedInput.toLowerCase()) ?? null,
    [contacts, trimmedInput],
  );

  const previewContact: Contact = {
    id: 'preview',
    label: addContactLabel || duplicateContact?.label || '',
    address: addContactInput,
    lastUsedAt: 0,
  };

  return (
    <div ref={scrollContainerRef} className="fixed inset-0 z-[5] overflow-y-auto bg-[color:var(--ground)] pb-28">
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
              onDelete={handleDeleteContact}
            />
          </div>
        ) : isComposing ? (
          <div className="contact-sheet-enter flex flex-col gap-5">
            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setIsComposing(false)}
                className="focus-ring flex min-h-11 items-center gap-1.5 rounded-full pr-3 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="py-1">Contacts</span>
              </button>
              <h1 ref={composeHeadingRef} tabIndex={-1} className="sr-only outline-none">New contact</h1>
            </div>

            <div className="flex items-center gap-3 rounded-[var(--radius-card)] bg-[color:var(--surface)] p-4">
              <ContactAvatar contact={previewContact} size={48} />
              <div className="min-w-0">
                <p className="truncate text-[15px] font-medium text-[color:var(--ink)]">
                  {addContactLabel.trim() || formatContactLabel(previewContact)}
                </p>
                <p className="truncate text-[12px] tabular-nums text-[color:var(--ink-3)]">
                  {resolvedPreview ?? checksummedPreview ?? (trimmedInput || 'Address preview')}
                </p>
                {resolvedPreview ? (
                  <p className="truncate text-[11px] text-[color:var(--accent)]">
                    Resolved from {trimmedInput}
                  </p>
                ) : null}
              </div>
            </div>

            <ContactForm
              input={addContactInput}
              label={addContactLabel}
              status={addContactStatus}
              error={addContactError}
              duplicateLabel={duplicateContact ? duplicateContact.label : null}
              onScan={onScanContact}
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
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <div>
                  <h1 ref={listHeadingRef} tabIndex={-1} className="text-[20px] font-medium leading-tight text-[color:var(--ink)] outline-none">
                    Contacts
                  </h1>
                  {contacts.length > 0 ? (
                    <p className="text-[12px] tabular-nums text-[color:var(--ink-3)]">
                      {contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'}
                    </p>
                  ) : null}
                </div>
              </div>
              {contacts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setIsComposing(true)}
                  className="press-effect flex items-center gap-1.5 rounded-full bg-[color:var(--ink)] px-3.5 text-[14px] font-medium text-[color:var(--ground)] transition-normal hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
                  style={{ height: 44 }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add
                </button>
              ) : null}
            </div>

            {contacts.length > 0 ? (
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--ink-3)]" aria-hidden="true" />
                <label htmlFor="contact-search" className="sr-only">Search contacts</label>
                <input
                  id="contact-search"
                  name="search"
                  type="search"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search by name or address"
                  spellCheck={false}
                  className="w-full rounded-full bg-[color:var(--surface)] pl-9 pr-11 text-[15px] text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
                  style={{ height: 44 }}
                />
                {isSearching ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="focus-ring absolute right-0.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[color:var(--ink-3)] transition-fast hover:text-[color:var(--ink)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}

            {isSearching ? (
              <p className="text-[12px] tabular-nums text-[color:var(--ink-2)]">
                {filtered.length} of {contacts.length} contacts
              </p>
            ) : null}

            {filtered.length === 0 ? (
              contacts.length === 0 ? (
                <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] bg-[color:var(--surface)] px-5 py-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--raised)] text-[color:var(--ink-2)]" aria-hidden="true">
                    <Users className="h-5 w-5" />
                  </span>
                  <p className="text-[15px] font-medium text-[color:var(--ink)]">No contacts yet</p>
                  <p className="max-w-[280px] text-[13px] leading-relaxed text-[color:var(--ink-2)]">
                    Save people you pay so you never have to type a long wallet address again.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsComposing(true)}
                    className="focus-ring press-effect mt-1 min-h-11 rounded-full bg-[color:var(--ink)] px-4 text-[14px] font-medium text-[color:var(--ground)] transition-normal hover:opacity-90"
                  >
                    Add a contact
                  </button>
                  {onScanContact ? (
                    <button
                      type="button"
                      onClick={onScanContact}
                      className="focus-ring flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
                    >
                      <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                      Scan a QR code
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="rounded-[var(--radius-card)] bg-[color:var(--surface)] p-5">
                  <p className="text-[15px] leading-relaxed text-[color:var(--ink)]">
                    No contacts match “{query.trim()}”.
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="focus-ring mt-3 min-h-11 rounded-full px-3 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
                  >
                    Clear search
                  </button>
                </div>
              )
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
                            onSelect={handleSelectContact}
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

      {pendingDeleted ? (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-20 mx-auto flex max-w-md items-center gap-2 rounded-full border border-white/10 bg-[color:var(--raised)] py-1.5 pl-4 pr-1.5"
        >
          <p className="min-w-0 flex-1 truncate text-[13px] text-[color:var(--ink)]">
            {formatContactLabel(pendingDeleted)} deleted
          </p>
          {onRestoreContact ? (
            <button
              type="button"
              onClick={() => {
                onRestoreContact(pendingDeleted);
                setPendingDeleted(null);
              }}
              className="focus-ring min-h-11 shrink-0 rounded-full px-3 text-[14px] font-medium text-[color:var(--accent)] transition-fast hover:text-[color:var(--ink)]"
            >
              Undo
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setPendingDeleted(null)}
            aria-label="Dismiss"
            className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
});

export default ContactsScreen;
