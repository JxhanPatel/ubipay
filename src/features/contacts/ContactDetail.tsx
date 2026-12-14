import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Copy } from 'lucide-react';
import { type Contact, formatContactLabel, relativeLastUsed } from './contacts';
import { ContactAvatar } from './ContactAvatar';

export type ContactTransfer = {
  hash: string;
  value: string;
  symbol: string;
  timestamp: number;
  direction: 'sent' | 'received';
};

type ContactDetailProps = {
  contact: Contact;
  arcHandle?: string | null;
  /** Every transfer with this address, newest first. */
  transfers?: ContactTransfer[];
  explorerUrl?: string;
  editStatus?: 'idle' | 'resolving';
  editError?: string | null;
  onClose: () => void;
  onSend: (address: string) => void;
  onEditLabel: (label: string) => void;
  onDelete: (address: string) => void;
};

const formatTransferDate = (timestamp: number): string =>
  new Date(timestamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export const ContactDetail = memo(function ContactDetail({
  contact,
  arcHandle = null,
  transfers = [],
  explorerUrl,
  onClose,
  onSend,
  onEditLabel,
  onDelete,
}: ContactDetailProps) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [labelDraft, setLabelDraft] = useState(contact.label ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  // Land focus on the contact name when the detail opens, and inside the
  // name field when editing starts (previously focus fell to <body>).
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  useEffect(() => {
    if (isEditing) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [isEditing]);

  const hasLabel = Boolean(String(contact.label ?? '').trim());
  const displayName = useMemo(() => {
    if (hasLabel) {
      return String(contact.label).trim();
    }
    return arcHandle ?? 'Unnamed contact';
  }, [contact.label, arcHandle, hasLabel]);

  const lastUsed = relativeLastUsed(contact.lastUsedAt);
  const lastUsedExact = contact.lastUsedAt > 0
    ? new Date(contact.lastUsedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : null;

  const sentCount = transfers.filter((t) => t.direction === 'sent').length;
  const receivedCount = transfers.length - sentCount;
  const lastTransferAt = transfers.reduce((latest, t) => Math.max(latest, t.timestamp), 0);

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(contact.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1300);
    } catch {
      // Clipboard unavailable — the address stays selectable.
    }
  };

  const saveEdit = () => {
    onEditLabel(labelDraft.trim());
    setIsEditing(false);
  };

  const cancelEdit = () => {
    setLabelDraft(contact.label ?? '');
    setIsEditing(false);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="focus-ring flex min-h-11 items-center gap-1.5 rounded-full pr-3 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="py-1">Contacts</span>
        </button>
      </div>

      <div className="flex items-center gap-3">
        <ContactAvatar contact={contact} size={56} />
        <div className="min-w-0 flex-1">
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="truncate text-[20px] font-medium leading-tight text-[color:var(--ink)] outline-none"
          >
            {displayName}
          </h1>
          {arcHandle ? (
            <p className="truncate text-[13px] text-[color:var(--accent)]">{arcHandle}</p>
          ) : hasLabel ? (
            <p className="truncate text-[13px] tabular-nums text-[color:var(--ink-3)]">
              {`${contact.address.slice(0, 6)}…${contact.address.slice(-4)}`}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-[color:var(--ink-2)]">Address</p>
        <div className="flex items-start gap-2 rounded-[12px] bg-[color:var(--surface)] p-3">
          <code className="min-w-0 flex-1 break-all font-mono text-[12.5px] leading-relaxed text-[color:var(--ink)]">
            {contact.address}
          </code>
          <button
            type="button"
            onClick={() => void copyAddress()}
            aria-label={copied ? 'Copied' : 'Copy address'}
            className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[color:var(--ink-2)] transition-fast hover:bg-[color:var(--raised)] hover:text-[color:var(--ink)]"
          >
            {copied ? (
              <Check className="copy-pulse h-4 w-4 text-[color:var(--accent)]" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <span role="status" className="sr-only">
          {copied ? 'Address copied to clipboard' : ''}
        </span>
      </div>

      <dl className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[13px] text-[color:var(--ink-2)]">Last used</dt>
          <dd className="text-right text-[13px] tabular-nums text-[color:var(--ink)]">
            {lastUsedExact ? `${lastUsed} · ${lastUsedExact}` : lastUsed}
          </dd>
        </div>
      </dl>

      {isEditing ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="contact-edit-name" className="block">
            <span className="mb-2 block text-[13px] font-medium text-[color:var(--ink-2)]">
              Name <span className="text-[12px] font-normal text-[color:var(--ink-3)]">optional — leave empty to clear</span>
            </span>
            <input
              ref={editInputRef}
              id="contact-edit-name"
              value={labelDraft}
              onChange={(event) => setLabelDraft(event.target.value.slice(0, 40))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  saveEdit();
                } else if (event.key === 'Escape') {
                  event.preventDefault();
                  event.stopPropagation();
                  cancelEdit();
                }
              }}
              name="contactName"
              autoComplete="off"
              spellCheck={false}
              maxLength={40}
              placeholder="e.g. Barney Stinson"
              className="w-full rounded-[12px] bg-[color:var(--surface)] px-3.5 text-[15px] text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
              style={{ height: 44 }}
            />
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={saveEdit}
              className="focus-ring press-effect min-h-11 rounded-full bg-[color:var(--ink)] px-4 text-[14px] font-medium text-[color:var(--ground)] transition-normal hover:opacity-90"
            >
              Save
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              className="focus-ring min-h-11 rounded-full px-3 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSend(contact.address)}
              className="focus-ring press-effect min-h-11 rounded-full bg-[color:var(--accent)] px-5 text-[14px] font-medium text-[color:var(--accent-ink)] transition-normal hover:bg-[color:var(--accent-hover)]"
            >
              Send
            </button>
            <button
              type="button"
              onClick={() => {
                setLabelDraft(contact.label ?? '');
                setIsEditing(true);
              }}
              className="focus-ring min-h-11 rounded-full border border-white/10 px-4 text-[14px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
            >
              Edit name
            </button>
          </div>
          {!hasLabel ? (
            <p className="text-[12px] text-[color:var(--ink-3)]">
              Give this address a name so it&apos;s easy to find next time.
            </p>
          ) : null}
        </div>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[13px] font-medium text-[color:var(--ink-2)]">Transfers</h2>
          <span className="text-[12px] tabular-nums text-[color:var(--ink-3)]">
            {transfers.length}
          </span>
        </div>
        {transfers.length > 0 ? (
          <p className="text-[12px] tabular-nums text-[color:var(--ink-3)]">
            {sentCount} sent · {receivedCount} received
            {lastTransferAt > 0 ? <> · Last {formatTransferDate(lastTransferAt)}</> : null}
          </p>
        ) : null}
        {transfers.length === 0 ? (
          <p className="rounded-[12px] bg-[color:var(--surface)] p-3 text-[13px] text-[color:var(--ink-3)]">
            No transfers with this address yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {transfers.map((transfer) => {
              const rowContent = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] tabular-nums text-[color:var(--ink)]">
                      {transfer.direction === 'sent' ? 'Sent ' : 'Received '}
                      {transfer.value} {transfer.symbol}
                    </span>
                    <span className="mt-0.5 block text-[12px] tabular-nums text-[color:var(--ink-3)]">
                      {formatTransferDate(transfer.timestamp)}
                    </span>
                  </span>
                  {explorerUrl ? (
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[color:var(--ink-2)]" aria-hidden="true" />
                  ) : null}
                </>
              );
              return (
                <li key={transfer.hash}>
                  {explorerUrl ? (
                    <a
                      href={`${explorerUrl}/tx/${transfer.hash}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${transfer.direction === 'sent' ? 'Sent' : 'Received'} ${transfer.value} ${transfer.symbol} on ${formatTransferDate(transfer.timestamp)}. View on explorer.`}
                      className="focus-ring flex min-h-11 items-center gap-3 rounded-[12px] bg-[color:var(--surface)] p-3 transition-fast hover:bg-[color:var(--raised)]"
                    >
                      {rowContent}
                    </a>
                  ) : (
                    <div className="flex min-h-11 items-center gap-3 rounded-[12px] bg-[color:var(--surface)] p-3">
                      {rowContent}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {confirmDelete ? (
        <div className="rounded-[12px] bg-[color:var(--surface)] p-3">
          <p className="text-[13px] text-[color:var(--ink)]">
            Delete {formatContactLabel(contact)}? You can undo this right after.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                onDelete(contact.address);
              }}
              className="focus-ring min-h-11 rounded-full bg-[color:var(--negative)] px-4 text-[13px] font-medium text-white transition-normal hover:opacity-90"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="focus-ring min-h-11 rounded-full px-3 text-[13px] text-[color:var(--ink-2)] transition-fast hover:text-[color:var(--ink)]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="focus-ring min-h-11 self-start rounded-full px-3 text-[13px] text-[color:var(--negative)] transition-fast hover:opacity-80"
        >
          Delete contact
        </button>
      )}
    </div>
  );
});

export default ContactDetail;
