import { memo } from 'react';
import { type Contact, contactInitials, contactTint } from './contacts';

type ContactAvatarProps = {
  contact: Contact;
  size?: number;
};

/** Stable initial on a pale, per-contact tint. Never the brand accent. */
export const ContactAvatar = memo(function ContactAvatar({ contact, size = 48 }: ContactAvatarProps) {
  const tint = contactTint(contact);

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