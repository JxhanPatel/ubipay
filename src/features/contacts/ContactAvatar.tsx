import { memo, type ReactNode } from 'react';
import { type Contact, contactInitials, contactTint, identiconCells } from './contacts';

type ContactAvatarProps = {
  contact: Contact;
  size?: number;
};

/**
 * Labelled contacts show initials on their stable tint; unlabelled contacts
 * show a deterministic identicon pattern so similar 0x… addresses stay
 * distinguishable at a glance. Never the brand accent.
 */
export const ContactAvatar = memo(function ContactAvatar({ contact, size = 48 }: ContactAvatarProps) {
  const tint = contactTint(contact);
  const hasLabel = Boolean(String(contact.label ?? '').trim());

  if (!hasLabel) {
    const cells = identiconCells(contact.address);
    const rects: ReactNode[] = [];
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        if (!cells[row * 3 + col]) continue;
        rects.push(<rect key={`${row}-${col}`} x={col} y={row} width={1} height={1} />);
        rects.push(<rect key={`${row}-${col}-m`} x={4 - col} y={row} width={1} height={1} />);
      }
    }
    return (
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center justify-center overflow-hidden rounded-full"
        style={{ width: size, height: size, backgroundColor: tint.bg }}
      >
        <svg
          viewBox="0 0 5 5"
          width={size * 0.72}
          height={size * 0.72}
          fill={tint.ink}
          aria-hidden="true"
        >
          {rects}
        </svg>
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full font-medium"
      style={{
        width: size,
        height: size,
        backgroundColor: tint.bg,
        color: tint.ink,
        fontSize: Math.round(size * 0.34),
      }}
    >
      {contactInitials(contact)}
    </span>
  );
});

export default ContactAvatar;
