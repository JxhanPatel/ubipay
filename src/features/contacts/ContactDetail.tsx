import { memo, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Check, Copy } from 'lucide-react';
import { type Contact, formatContactLabel, relativeLastUsed } from './contacts';
import { ContactAvatar } from './ContactAvatar';

export type ContactTransfer = {
  hash: string;
  value: string;
  symbol: string;
  timestamp: number;
};

type ContactDetailProps = {
  contact: Contact;
  arcHandle?: string | null;
  /** Every transfer made to this address, newest first. */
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

  const displayName = useMemo(() => {
    const label = String(contact.label ?? '').trim();
    if (label) {
      return label;
    }
    return arcHandle ?? 'Unnamed contact';
  }, [contact.label, arcHandle]);

  const lastUsed = relativeLastUsed(contact.lastUsedAt);
  const lastUsedExact = contact.lastUsedAt > 0
    ? new Date(contact.lastUsedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : null;

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(contact.address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1300);
    } catch {
      // Clipboard unavailable — the address stays selectable.
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 rounded-full py-1 pr-3 text-[14px] text-[color:var(--contact-ink-2)] transition-fast hover:text-[color:var(--contact-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Contacts
        </button>
      </div>

      <div className="flex items-center gap-3">
        <ContactAvatar contact={contact} size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[20px] font-medium leading-tight text-[color:var(--contact-ink)]">
            {displayName}
          </h2>
          {arcHandle ? (
            <p className="truncate text-[13px] text-[color:var(--contact-accent)]">{arcHandle}</p>
          ) : (
            <p className="truncate text-[13px] text-[color:var(--contact-ink-3)]">No ArcName</p>
          )}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-[color:var(--contact-ink-2)]">Address</p>
        <div className="flex items-start gap-2 rounded-[12px] bg-[color:var(--contact-surface)] p-3">
          <code className="min-w-0 flex-1 break-all font-mono text-[12.5px] leading-relaxed text-[color:var(--contact-ink)]">
            {contact.address}
          </code>
          <button
            type="button"
            onClick={() => void copyAddress()}
            aria-label="Copy address"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[color:var(--contact-ink-2)] transition-fast hover:bg-[color:var(--contact-raised)] hover:text-[color:var(--contact-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)]"
          >
            {copied ? (
              <Check className="copy-pulse h-4 w-4 text-[color:var(--contact-accent)]" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      <dl className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-[13px] text-[color:var(--contact-ink-2)]">Last used</dt>
          <dd className="text-right text-[13px] tabular-nums text-[color:var(--contact-ink)]">
            {lastUsedExact ? `${lastUsed} · ${lastUsedExact}` : lastUsed}
          </dd>
        </div>
      </dl>

      {isEditing ? (
        <div className="flex flex-col gap-2">
          <label className="block">
            <span className="mb-2 block text-[13px] font-medium text-[color:var(--contact-ink-2)]">
              Name <span className="text-[12px] font-normal text-[color:var(--contact-ink-3)]">optional</span>
            </span>
            <input
              value={labelDraft}
              onChange={(event) => setLabelDraft(event.target.value.slice(0, 40))}
              autoFocus
              placeholder="e.g. Barney Stinson"
              className="w-full rounded-[12px] bg-[color:var(--contact-surface)] px-3.5 text-[15px] text-[color:var(--contact-ink)] outline-none placeholder:text-[color:var(--contact-ink-3)] focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--contact-ground)]"
              style={{ height: 44 }}
            />
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onEditLabel(labelDraft.trim());
                setIsEditing(false);
              }}
              className="rounded-full bg-[color:var(--contact-ink)] px-4 text-[14px] font-medium text-[color:var(--contact-ground)] transition-normal hover:opacity-90"
              style={{ height: 36 }}
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setLabelDraft(contact.label ?? '');
                setIsEditing(false);
              }}
              className="rounded-full px-3 text-[14px] text-[color:var(--contact-ink-2)] transition-fast hover:text-[color:var(--contact-ink)]"
              style={{ height: 36 }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSend(contact.address)}
            className="press-effect rounded-full bg-[color:var(--contact-ink)] px-5 text-[14px] font-medium text-[color:var(--contact-ground)] transition-normal hover:opacity-90"
            style={{ height: 40 }}
          >
            Send
          </button>
          <button
            type="button"
            onClick={() => {
              setLabelDraft(contact.label ?? '');
              setIsEditing(true);
            }}
            className="rounded-full px-4 text-[14px] text-[color:var(--contact-ink-2)] transition-fast hover:text-[color:var(--contact-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--contact-accent)]"
            style={{ height: 40 }}
          >
            Edit name
          </button>
        </div>
      )}

      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <h3 className="text-[13px] font-medium text-[color:var(--contact-ink-2)]">Transfers</h3>
          <span className="text-[12px] tabular-nums text-[color:var(--contact-ink-3)]">
            {transfers.length}
          </span>
        </div>
        {transfers.length === 0 ? (
          <p className="rounded-[12px] bg-[color:var(--contact-surface)] p-3 text-[13px] text-[color:var(--contact-ink-3)]">
            No transfers to this address yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {transfers.map((transfer) => (
              <li
                key={transfer.hash}
                className="flex items-center justify-between gap-3 rounded-[12px] bg-[color:var(--contact-surface)] p-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] tabular-nums text-[color:var(--contact-ink)]">
                    {transfer.value} {transfer.symbol}
                  </p>
                  <p className="mt-0.5 text-[12px] tabular-nums text-[color:var(--contact-ink-3)]">
                    {formatTransferDate(transfer.timestamp)}
                  </p>
                </div>
                {explorerUrl ? (
                  <a
                    href={`${explorerUrl}/tx/${transfer.hash}`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="View transfer on explorer"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[color:var(--contact-ink-2)] transition-fast hover:bg-[color:var(--contact-raised)] hover:text-[color:var(--contact-ink)]"
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirmDelete ? (
        <div className="rounded-[12px] bg-[color:var(--contact-surface)] p-3">
          <p className="text-[13px] text-[color:var(--contact-ink)]">
            Delete {formatContactLabel(contact)}? This can&apos;t be undone.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                onDelete(contact.address);
              }}
              className="rounded-full bg-[color:var(--contact-negative)] px-4 text-[13px] font-medium text-white transition-normal hover:opacity-90"
              style={{ height: 34 }}
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-full px-3 text-[13px] text-[color:var(--contact-ink-2)] transition-fast hover:text-[color:var(--contact-ink)]"
              style={{ height: 34 }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="self-start rounded-full px-1 text-[13px] text-[color:var(--contact-negative)] transition-fast hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--contact-negative)]"
          style={{ height: 32 }}
        >
          Delete contact
        </button>
      )}
    </div>
  );
});

export default ContactDetail;