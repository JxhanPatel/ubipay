import { memo } from 'react';
import { type Contact, formatContactLabel, relativeLastUsed } from './contacts';
import { ContactAvatar } from './ContactAvatar';

type ContactRowProps = {
  contact: Contact;
  onSelect: (address: string) => void;
  selected?: boolean;
  /** Compact variant for the inline picker in Send (56px, no rail). */
  compact?: boolean;
  /** Show the relative "last used" rail (default true, ignored when compact). */
  showRail?: boolean;
}

export const ContactRow = memo(function ContactRow({
  contact,
  onSelect,
  selected = false,
  compact = false,
  showRail = true,
}: ContactRowProps) {
  const label = formatContactLabel(contact);
  const rail = relativeLastUsed(contact.lastUsedAt);
  const hasLabel = Boolean(String(contact.label ?? '').trim());
  const displayName = hasLabel ? label : shortenAddress(contact.address);

  const surface = selected
    ? 'bg-[color:var(--raised)]'
    : 'bg-[color:var(--surface)] hover:bg-[color:var(--raised)]';

  const accessibleName = hasLabel
    ? `${label}, ${shortenAddress(contact.address)}, last used ${rail.toLowerCase()}. View contact details.`
    : `Unnamed contact, ${shortenAddress(contact.address)}, last used ${rail.toLowerCase()}. View contact details and add a name.`;

  if (compact) {
    return (
      <button
        type="button"
        onClick={() => onSelect(contact.address)}
        data-contact-address={contact.address}
        aria-label={accessibleName}
        className={`flex w-full items-center gap-3 rounded-[12px] px-3 text-left transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)] ${surface}`}
        style={{ minHeight: 56 }}
      >
        <ContactAvatar contact={contact} size={36} />
        <span className="min-w-0 flex-1" aria-hidden="true">
          <span className="block truncate text-[15px] font-medium text-[color:var(--ink)]">
            {displayName}
          </span>
          <span className="block truncate text-[12px] tabular-nums text-[color:var(--ink-2)]">
            {hasLabel ? shortenAddress(contact.address) : 'Unnamed contact'}
          </span>
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(contact.address)}
      data-contact-address={contact.address}
      aria-label={accessibleName}
      className={`relative flex w-full items-center gap-3 rounded-[var(--radius-card)] px-3 text-left transition-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)] ${surface}`}
      style={{ minHeight: 72 }}
    >
      {selected ? (
        <span
          aria-hidden="true"
          className="absolute left-0 top-1/2 h-8 w-[2px] -translate-y-1/2 rounded-full bg-[color:var(--accent)]"
        />
      ) : null}
      <ContactAvatar contact={contact} size={48} />
      <span className="min-w-0 flex-1" aria-hidden="true">
        <span className="block truncate text-[15px] font-medium leading-tight text-[color:var(--ink)]">
          {displayName}
        </span>
        <span className="mt-0.5 block truncate text-[12.5px] tabular-nums leading-tight text-[color:var(--ink-2)]">
          {hasLabel ? shortenAddress(contact.address) : 'Unnamed contact'}
        </span>
      </span>
      {showRail ? (
        <span className="shrink-0 pl-2 text-[12px] tabular-nums text-[color:var(--ink-2)]" aria-hidden="true">
          {rail}
        </span>
      ) : null}
    </button>
  );
});

const shortenAddress = (address: string): string => {
  const value = String(address ?? '').trim();
  if (value.length <= 12) {
    return value;
  }
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
};

export default ContactRow;
