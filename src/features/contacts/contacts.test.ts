import { beforeEach, describe, expect, it } from 'vitest';
import {
  CONTACTS_STORAGE_KEY,
  contactInitials,
  contactTint,
  filterContacts,
  getContacts,
  groupContactsByRecency,
  identiconCells,
  relativeLastUsed,
  restoreContact,
  saveContact,
  updateContactLabel,
  type Contact,
} from './contacts';

const createStorage = () => {
  const store = new Map<string, string>();

  return {
    getItem: (key: string) => (store.has(key) ? store.get(key) ?? null : null),
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  } as Storage;
};

describe('contacts', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createStorage(),
      configurable: true,
    });
  });

  it('upserts a contact by address and keeps the latest activity timestamp', () => {
    const address = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
    const first = saveContact(address, 'Alice');
    const second = saveContact(address.toLowerCase(), 'Alice Updated');

    expect(first).toHaveLength(1);
    expect(second).toHaveLength(1);
    expect(second[0]).toMatchObject({
      address,
      label: 'Alice Updated',
    });
    expect(second[0].lastUsedAt).toBeGreaterThanOrEqual(first[0].lastUsedAt);
  });

  it('sorts contacts by lastUsedAt descending', () => {
    const older = '0x1111111111111111111111111111111111111111';
    const newer = '0x2222222222222222222222222222222222222222';

    const items = [
      { id: older, label: 'Older', address: older, lastUsedAt: Date.now() - 60000 },
      { id: newer, label: 'Newer', address: newer, lastUsedAt: Date.now() },
    ];

    globalThis.localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(items));

    const contacts = getContacts();
    expect(contacts.map((contact) => contact.label)).toEqual(['Newer', 'Older']);
  });

  it('falls back to an empty array for corrupt localStorage data', () => {
    globalThis.localStorage.setItem(CONTACTS_STORAGE_KEY, '{not-valid-json');
    expect(getContacts()).toEqual([]);
  });

  it('renames without bumping lastUsedAt or recency order', () => {
    const older = '0x1111111111111111111111111111111111111111';
    const newer = '0x2222222222222222222222222222222222222222';
    const olderUsedAt = Date.now() - 30 * 86_400_000;
    globalThis.localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify([
      { id: newer, label: 'Newer', address: newer, lastUsedAt: Date.now() },
      { id: older, label: 'Older', address: older, lastUsedAt: olderUsedAt },
    ]));

    const renamed = updateContactLabel(older, 'Renamed Person');
    expect(renamed.map((c) => c.label)).toEqual(['Newer', 'Renamed Person']);
    expect(renamed[1].lastUsedAt).toBe(olderUsedAt);

    const cleared = updateContactLabel(older, '');
    expect(cleared.find((c) => c.address === older)?.label).toBe('');
    expect(cleared.find((c) => c.address === older)?.lastUsedAt).toBe(olderUsedAt);
  });

  it('restores a deleted contact verbatim for undo', () => {
    const address = '0x3333333333333333333333333333333333333333';
    const usedAt = Date.now() - 7 * 86_400_000;
    saveContact(address, 'Maya Chen');
    globalThis.localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify([
      { id: address, label: 'Maya Chen', address, lastUsedAt: usedAt },
    ]));

    const restored = restoreContact({ id: address, label: 'Maya Chen', address, lastUsedAt: usedAt });
    expect(restored).toHaveLength(1);
    expect(restored[0]).toMatchObject({ label: 'Maya Chen', address, lastUsedAt: usedAt });
  });
});

describe('identiconCells', () => {
  it('is deterministic and address-specific', () => {
    const a = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';
    const b = '0x1111111111111111111111111111111111111111';
    expect(identiconCells(a)).toEqual(identiconCells(a));
    expect(identiconCells(a)).toHaveLength(15);
    expect(identiconCells(a)).not.toEqual(identiconCells(b));
    expect(identiconCells(a).every((cell) => typeof cell === 'boolean')).toBe(true);
  });
});

describe('filterContacts diacritics', () => {
  it('matches accented labels without typing the accent', () => {
    const contacts: Contact[] = [
      { id: '1', label: 'José Álvarez', address: '0x123', lastUsedAt: 0 },
    ];
    expect(filterContacts(contacts, 'jose')).toEqual(contacts);
    expect(filterContacts(contacts, 'ALVAREZ')).toEqual(contacts);
  });
});

describe('filterContacts', () => {
  it('returns all contacts when query is empty', () => {
    const contacts = [
      { id: '1', label: 'Alice', address: '0x123', lastUsedAt: 0 },
      { id: '2', label: 'Bob', address: '0x456', lastUsedAt: 0 },
    ];
    
    const result = filterContacts(contacts, '');
    expect(result).toEqual(contacts);
  });

  it('returns all contacts when query is whitespace-only', () => {
    const contacts = [
      { id: '1', label: 'Alice', address: '0x123', lastUsedAt: 0 },
      { id: '2', label: 'Bob', address: '0x456', lastUsedAt: 0 },
    ];
    
    const result = filterContacts(contacts, '   ');
    expect(result).toEqual(contacts);
  });

  it('matches on label substring, case-insensitively', () => {
    const contacts = [
      { id: '1', label: 'Alice', address: '0x123', lastUsedAt: 0 },
      { id: '2', label: 'Bob', address: '0x456', lastUsedAt: 0 },
      { id: '3', label: 'Charlie', address: '0x789', lastUsedAt: 0 },
    ];
    
    // Case insensitive match
    expect(filterContacts(contacts, 'alice')).toEqual([{ id: '1', label: 'Alice', address: '0x123', lastUsedAt: 0 }]);
    expect(filterContacts(contacts, 'ALICE')).toEqual([{ id: '1', label: 'Alice', address: '0x123', lastUsedAt: 0 }]);
    expect(filterContacts(contacts, 'lic')).toEqual([{ id: '1', label: 'Alice', address: '0x123', lastUsedAt: 0 }]);
  });

  it('matches on address substring, case-insensitively', () => {
    const contacts = [
      { id: '1', label: 'Alice', address: '0x123abc', lastUsedAt: 0 },
      { id: '2', label: 'Bob', address: '0x456def', lastUsedAt: 0 },
      { id: '3', label: 'Charlie', address: '0x789ghi', lastUsedAt: 0 },
    ];
    
    // Case insensitive match
    expect(filterContacts(contacts, '123ABC')).toEqual([{ id: '1', label: 'Alice', address: '0x123abc', lastUsedAt: 0 }]);
    expect(filterContacts(contacts, '456')).toEqual([{ id: '2', label: 'Bob', address: '0x456def', lastUsedAt: 0 }]);
    expect(filterContacts(contacts, 'DEF')).toEqual([{ id: '2', label: 'Bob', address: '0x456def', lastUsedAt: 0 }]);
  });

  it('returns an empty array when nothing matches', () => {
    const contacts = [
      { id: '1', label: 'Alice', address: '0x123', lastUsedAt: 0 },
      { id: '2', label: 'Bob', address: '0x456', lastUsedAt: 0 },
    ];
    
    const result = filterContacts(contacts, 'nonexistent');
    expect(result).toEqual([]);
  });

  it('handles contacts with an empty/undefined label gracefully', () => {
    const contacts = [
      { id: '1', label: '', address: '0x123abc', lastUsedAt: 0 },
      { id: '2', label: undefined as any, address: '0x456def', lastUsedAt: 0 },
      { id: '3', label: 'Bob', address: '0x789ghi', lastUsedAt: 0 },
    ];
    
    // Should still match by address even if label is empty/undefined
    expect(filterContacts(contacts, '123')).toEqual([{ id: '1', label: '', address: '0x123abc', lastUsedAt: 0 }]);
    expect(filterContacts(contacts, '456')).toEqual([{ id: '2', label: undefined as any, address: '0x456def', lastUsedAt: 0 }]);
  });

  it('matches on both label and address', () => {
    const contacts = [
      { id: '1', label: 'Alice', address: '0x123abc', lastUsedAt: 0 },
      { id: '2', label: 'Bob', address: '0x456def', lastUsedAt: 0 },
      { id: '3', label: 'Charlie', address: '0x789alice', lastUsedAt: 0 },
    ];

    // Should match both Alice (by label) and Charlie (by address containing 'alice')
    const result = filterContacts(contacts, 'alice');
    expect(result).toEqual([
      { id: '1', label: 'Alice', address: '0x123abc', lastUsedAt: 0 },
      { id: '3', label: 'Charlie', address: '0x789alice', lastUsedAt: 0 },
    ]);
  });
});

describe('contactInitials', () => {
  it('uses up to two label words', () => {
    expect(contactInitials({ id: 'a', label: 'Maya Chen', address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', lastUsedAt: 0 }))
      .toBe('MC');
    expect(contactInitials({ id: 'b', label: 'Cher', address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', lastUsedAt: 0 }))
      .toBe('C');
  });

  it('falls back to the first address characters when there is no label', () => {
    expect(contactInitials({ id: 'c', label: '', address: '0xd5f5f93bbd8fc3c2fa3f4c21be731d1811efa8b7e0868803b4fa151053e5a366', lastUsedAt: 0 }))
      .toBe('D5');
  });
});

describe('contactTint', () => {
  it('is deterministic for the same address', () => {
    const contact: Contact = { id: 'x', label: 'A', address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', lastUsedAt: 0 };
    expect(contactTint(contact)).toEqual(contactTint(contact));
  });

  it('returns a pale background and a readable ink', () => {
    const tint = contactTint({ id: 'x', label: 'A', address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e', lastUsedAt: 0 });
    expect(tint.bg).toMatch(/^#[0-9a-f]{6}$/i);
    expect(tint.ink).toMatch(/^#[0-9a-f]{6}$/i);
  });
});

describe('relativeLastUsed', () => {
  const now = new Date('2026-12-06T15:00:00').getTime();

  it('returns Never for a missing timestamp', () => {
    expect(relativeLastUsed(0, now)).toBe('Never');
  });

  it('returns Today and Yesterday by calendar day', () => {
    expect(relativeLastUsed(new Date('2026-12-06T09:00:00').getTime(), now)).toBe('Today');
    expect(relativeLastUsed(new Date('2026-12-05T23:00:00').getTime(), now)).toBe('Yesterday');
  });

  it('counts days and weeks', () => {
    expect(relativeLastUsed(new Date('2026-12-02T12:00:00').getTime(), now)).toBe('4 days');
    expect(relativeLastUsed(new Date('2026-11-20T12:00:00').getTime(), now)).toBe('2 weeks');
  });
});

describe('groupContactsByRecency', () => {
  const now = new Date('2026-12-06T15:00:00').getTime();
  const at = (iso: string) => new Date(iso).getTime();

  it('groups contacts into Today, This week and Earlier', () => {
    const contacts: Contact[] = [
      { id: '1', label: 'Today Person', address: '0x1111111111111111111111111111111111111111', lastUsedAt: at('2026-12-06T08:00:00') },
      { id: '2', label: 'Week Person', address: '0x2222222222222222222222222222222222222222', lastUsedAt: at('2026-12-03T08:00:00') },
      { id: '3', label: 'Earlier Person', address: '0x3333333333333333333333333333333333333333', lastUsedAt: at('2026-10-01T08:00:00') },
    ];

    const groups = groupContactsByRecency(contacts, now);
    expect(groups.map((group) => group.label)).toEqual(['Today', 'This week', 'Earlier']);
    expect(groups[0].contacts.map((c) => c.id)).toEqual(['1']);
    expect(groups[1].contacts.map((c) => c.id)).toEqual(['2']);
    expect(groups[2].contacts.map((c) => c.id)).toEqual(['3']);
  });

  it('drops empty groups', () => {
    const contacts: Contact[] = [
      { id: '1', label: 'Today Person', address: '0x1111111111111111111111111111111111111111', lastUsedAt: at('2026-12-06T08:00:00') },
    ];
    expect(groupContactsByRecency(contacts, now).map((group) => group.label)).toEqual(['Today']);
  });
});
