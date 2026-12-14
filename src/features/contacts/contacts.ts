import { ethers } from 'ethers';

export type Contact = {
  id: string;
  label: string;
  address: string;
  lastUsedAt: number;
};

export const CONTACTS_STORAGE_KEY = 'arc_contacts';

const normalizeAddress = (value: string) => {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) {
    return '';
  }

  try {
    return ethers.getAddress(trimmed);
  } catch {
    return '';
  }
};

const getStorage = (): Storage | null => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }

    if ('localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors and fall back to an empty list.
  }

  return null;
};

const sortContacts = (items: Contact[]) => {
  return [...items].sort((left, right) => (right.lastUsedAt ?? 0) - (left.lastUsedAt ?? 0));
};

export const getContacts = (): Contact[] => {
  const storage = getStorage();
  if (!storage) {
    return [];
  }

  try {
    const raw = storage.getItem(CONTACTS_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const nextContacts = parsed.flatMap((item) => {
      if (typeof item !== 'object' || item === null) {
        return [];
      }

      const candidate = item as Partial<Record<string, unknown>>;
      const normalizedAddress = normalizeAddress(String(candidate.address ?? ''));
      if (!normalizedAddress) {
        return [];
      }

      const label = typeof candidate.label === 'string' ? candidate.label.trim() : '';
      const lastUsedAt = Number(candidate.lastUsedAt ?? 0);

      return [{
        id: normalizedAddress,
        label,
        address: normalizedAddress,
        lastUsedAt: Number.isFinite(lastUsedAt) ? lastUsedAt : 0,
      } satisfies Contact];
    });

    return sortContacts(nextContacts);
  } catch {
    return [];
  }
};

export const saveContact = (address: string, label?: string): Contact[] => {
  const normalizedAddress = normalizeAddress(address);
  if (!normalizedAddress) {
    return getContacts();
  }

  const storage = getStorage();
  const nextLabel = typeof label === 'string' ? label.trim() : '';
  const existingContacts = getContacts();
  const matchIndex = existingContacts.findIndex((contact) => contact.address.toLowerCase() === normalizedAddress.toLowerCase());

  const nextContacts = [...existingContacts];
  const nextEntry: Contact = {
    id: normalizedAddress,
    label: nextLabel || existingContacts[matchIndex]?.label || '',
    address: normalizedAddress,
    lastUsedAt: Date.now(),
  };

  if (matchIndex >= 0) {
    nextContacts[matchIndex] = nextEntry;
  } else {
    nextContacts.push(nextEntry);
  }

  const sortedContacts = sortContacts(nextContacts);

  if (storage) {
    try {
      storage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(sortedContacts));
    } catch {
      // Ignore write failures for unavailable localStorage.
    }
  }

  return sortedContacts;
};

/**
 * Renames a contact WITHOUT touching lastUsedAt. Editing a name is not
 * "using" the contact, so it must not jump to the "Today" recency group.
 */
export const updateContactLabel = (address: string, label: string): Contact[] => {
  const normalizedAddress = normalizeAddress(address);
  if (!normalizedAddress) {
    return getContacts();
  }

  const storage = getStorage();
  const nextLabel = typeof label === 'string' ? label.trim() : '';
  const existingContacts = getContacts();
  const matchIndex = existingContacts.findIndex((contact) => contact.address.toLowerCase() === normalizedAddress.toLowerCase());
  if (matchIndex < 0) {
    return existingContacts;
  }

  const nextContacts = [...existingContacts];
  nextContacts[matchIndex] = { ...nextContacts[matchIndex], label: nextLabel };

  const sortedContacts = sortContacts(nextContacts);
  if (storage) {
    try {
      storage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(sortedContacts));
    } catch {
      // Ignore write failures for unavailable localStorage.
    }
  }
  return sortedContacts;
};

/** Re-inserts a previously removed contact verbatim (delete-undo). */
export const restoreContact = (contact: Contact): Contact[] => {
  const normalizedAddress = normalizeAddress(contact.address);
  if (!normalizedAddress) {
    return getContacts();
  }

  const storage = getStorage();
  const restored: Contact = {
    id: normalizedAddress,
    label: typeof contact.label === 'string' ? contact.label.trim() : '',
    address: normalizedAddress,
    lastUsedAt: Number.isFinite(Number(contact.lastUsedAt)) ? Number(contact.lastUsedAt) : 0,
  };
  const existingContacts = getContacts().filter(
    (item) => item.address.toLowerCase() !== normalizedAddress.toLowerCase(),
  );
  const sortedContacts = sortContacts([...existingContacts, restored]);

  if (storage) {
    try {
      storage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(sortedContacts));
    } catch {
      // Ignore write failures for unavailable localStorage.
    }
  }
  return sortedContacts;
};

export const removeContact = (address: string): Contact[] => {
  const normalizedAddress = normalizeAddress(address);
  if (!normalizedAddress) {
    return getContacts();
  }

  const storage = getStorage();
  const remainingContacts = getContacts().filter((contact) => contact.address.toLowerCase() !== normalizedAddress.toLowerCase());

  if (storage) {
    try {
      storage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(remainingContacts));
    } catch {
      // Ignore write failures for unavailable localStorage.
    }
  }

  return remainingContacts;
};

export const formatContactLabel = (contact: Contact): string => {
  const normalizedLabel = String(contact.label ?? '').trim();
  if (normalizedLabel) {
    return normalizedLabel;
  }

  const address = String(contact.address ?? '').trim();
  if (!address) {
    return 'Unknown';
  }

  if (address.length <= 10) {
    return address;
  }

  return `${address.slice(0, 6)}…${address.slice(-4)}`;
};

/** Case- and diacritic-insensitive search folding ("jose" matches "José"). */
const foldForSearch = (value: string): string =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const filterContacts = (contacts: Contact[], query: string): Contact[] => {
  const trimmedQuery = foldForSearch(query.trim());

  if (!trimmedQuery) {
    return contacts;
  }

  return contacts.filter(contact => {
    const label = foldForSearch(contact.label ?? '');
    const address = (contact.address ?? '').toLowerCase();

    return label.includes(trimmedQuery) || address.includes(trimmedQuery);
  });
};

const CONTACT_TINTS: Array<{ bg: string; ink: string }> = [
  { bg: '#2b2118', ink: '#d4a676' },
  { bg: '#1f2a24', ink: '#7fae8f' },
  { bg: '#242028', ink: '#b3a0c4' },
  { bg: '#2a2020', ink: '#c98f8a' },
  { bg: '#1e2630', ink: '#8aa6c4' },
  { bg: '#2a2714', ink: '#c4b36a' },
];

const hashAddress = (address: string): number => {
  const normalized = String(address ?? '').toLowerCase();
  let hash = 0;
  for (let index = 0; index < normalized.length; index += 1) {
    hash = (hash * 31 + normalized.charCodeAt(index)) >>> 0;
  }
  return hash;
};

/** Stable, pale identity tint for a contact — never the brand accent. */
export const contactTint = (contact: Contact): { bg: string; ink: string } => {
  const index = hashAddress(contact.address) % CONTACT_TINTS.length;
  return CONTACT_TINTS[index];
};

/**
 * Deterministic 3x5 identicon cells (left half; the renderer mirrors it)
 * seeded by the address. Gives unlabelled contacts a recognisable face
 * instead of meaningless address hex characters.
 */
export const identiconCells = (address: string): boolean[] => {
  let seed = hashAddress(address) || 1;
  const nextBit = (): boolean => {
    // xorshift32
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    return (seed & 1) === 1;
  };
  return Array.from({ length: 15 }, () => nextBit());
};

/** Up to two initials from the label, or the first address characters. */
export const contactInitials = (contact: Contact): string => {
  const label = String(contact.label ?? '').trim();
  if (label) {
    const parts = label.split(/\s+/).filter(Boolean).slice(0, 2);
    const initials = parts.map((part) => part[0]?.toUpperCase() ?? '').join('');
    if (initials) {
      return initials;
    }
  }

  const address = String(contact.address ?? '').trim();
  return address.length >= 4 ? address.slice(2, 4).toUpperCase() : '··';
};

const DAY_MS = 86_400_000;

const startOfDay = (value: number): number => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
};

/** Human, relative "last used" label: Today, Yesterday, N days, N weeks. */
export const relativeLastUsed = (lastUsedAt: number, now: number = Date.now()): string => {
  const used = Number(lastUsedAt ?? 0);
  if (!Number.isFinite(used) || used <= 0) {
    return 'Never';
  }

  const dayDiff = Math.round((startOfDay(now) - startOfDay(used)) / DAY_MS);
  if (dayDiff <= 0) {
    return 'Today';
  }
  if (dayDiff === 1) {
    return 'Yesterday';
  }
  if (dayDiff < 7) {
    return `${dayDiff} days`;
  }
  if (dayDiff < 30) {
    const weeks = Math.floor(dayDiff / 7);
    return `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  }
  if (dayDiff < 365) {
    const months = Math.floor(dayDiff / 30);
    return `${months} ${months === 1 ? 'month' : 'months'}`;
  }
  const years = Math.floor(dayDiff / 365);
  return `${years} ${years === 1 ? 'year' : 'years'}`;
};

export type ContactRecencyGroup = 'Today' | 'This week' | 'Earlier';

export type ContactGroup = {
  label: ContactRecencyGroup;
  contacts: Contact[];
};

/** Groups an already recency-sorted list into Today / This week / Earlier. */
export const groupContactsByRecency = (
  contacts: Contact[],
  now: number = Date.now(),
): ContactGroup[] => {
  const todayStart = startOfDay(now);
  const weekStart = todayStart - 6 * DAY_MS;

  const groups: ContactGroup[] = [
    { label: 'Today', contacts: [] },
    { label: 'This week', contacts: [] },
    { label: 'Earlier', contacts: [] },
  ];

  for (const contact of contacts) {
    const used = Number(contact.lastUsedAt ?? 0);
    const usedStart = startOfDay(used > 0 ? used : 0);
    if (usedStart >= todayStart) {
      groups[0].contacts.push(contact);
    } else if (usedStart >= weekStart) {
      groups[1].contacts.push(contact);
    } else {
      groups[2].contacts.push(contact);
    }
  }

  return groups.filter((group) => group.contacts.length > 0);
};
