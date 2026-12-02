import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AccountSource,
  ACCOUNTS_META_KEY,
  ACTIVE_ACCOUNT_KEY,
  buildKeystoreKey,
  getActiveAccountIndex,
  getKeystoreForAccount,
  getNextDerivationIndex,
  getStoredAccountsMeta,
  migrateLegacyKeystoreToIndexZero,
  removeAccount,
  removeAllAccountData,
  removeKeystoreForAccount,
  renameAccount,
  saveAccountsMeta,
  setActiveAccountIndex,
  setKeystoreForAccount,
} from './AccountStore';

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

beforeEach(() => {
  vi.stubGlobal('localStorage', undefined);
});

describe('AccountStore — unlock (keystore + active index)', () => {
  it('persists keystore for account 0 and sets active index to 0', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    setKeystoreForAccount(0, '{"version":3}');
    setActiveAccountIndex(0);
    saveAccountsMeta([
      { index: 0, label: 'Account 1', address: '0xabc' },
    ]);

    expect(getKeystoreForAccount(0)).toBe('{"version":3}');
    expect(getActiveAccountIndex()).toBe(0);
    const meta = getStoredAccountsMeta();
    expect(meta).toHaveLength(1);
    expect(meta[0].source).toBeUndefined();
  });

  it('keystore write fails gracefully when storage is unavailable', () => {
    vi.stubGlobal('localStorage', null);
    expect(() => setKeystoreForAccount(0, '{}')).not.toThrow();
    expect(getKeystoreForAccount(0)).toBeNull();
  });
});

describe('AccountStore — create (seed wallet)', () => {
  it('stores seed-sourced account meta with source field', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([
      { index: 0, label: 'Account 1', address: '0xseed', source: 'seed' },
      { index: 1, label: 'Account 2', address: '0xseed2', source: 'seed' },
    ]);

    const meta = getStoredAccountsMeta();
    expect(meta).toHaveLength(2);
    expect(meta[0].source).toBe('seed');
    expect(meta[1].source).toBe('seed');
  });

  it('round-trips active account index', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    setActiveAccountIndex(1);
    expect(getActiveAccountIndex()).toBe(1);

    setActiveAccountIndex(5);
    expect(getActiveAccountIndex()).toBe(5);
  });
});

describe('AccountStore — import (private-key wallet)', () => {
  it('stores private-key-sourced account meta with source field', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([
      { index: 0, label: 'Imported', address: '0xpk', source: 'private-key' },
    ]);

    const meta = getStoredAccountsMeta();
    expect(meta[0].source).toBe('private-key');
  });

  it('ignores corrupt stored metadata', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);
    storage.setItem(ACCOUNTS_META_KEY, 'not-json');

    expect(getStoredAccountsMeta()).toEqual([]);
  });
});

describe('AccountStore — add (derived account)', () => {
  it('derives next index from existing accounts', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([
      { index: 0, label: 'A', address: '0xa' },
      { index: 1, label: 'B', address: '0xb' },
    ]);

    expect(getNextDerivationIndex()).toBe(2);
  });

  it('persists keystore for newly added account index', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    setKeystoreForAccount(3, '{"version":3,"new":true}');
    saveAccountsMeta([{ index: 3, label: 'New', address: '0xc' }]);
    setActiveAccountIndex(3);

    expect(getKeystoreForAccount(3)).toBe('{"version":3,"new":true}');
    expect(getActiveAccountIndex()).toBe(3);
  });
});

describe('AccountStore — switch', () => {
  it('updates active account index to the target', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    setActiveAccountIndex(0);
    setActiveAccountIndex(2);
    expect(getActiveAccountIndex()).toBe(2);
  });
});

describe('AccountStore — remove', () => {
  it('removes a non-active account without changing active index', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([
      { index: 0, label: 'A', address: '0xa' },
      { index: 1, label: 'B', address: '0xb' },
      { index: 2, label: 'C', address: '0xc' },
    ]);
    setActiveAccountIndex(2);

    const result = removeAccount(1);
    expect(result?.accounts).toHaveLength(2);
    expect(result?.activeIndex).toBe(2);
    expect(getKeystoreForAccount(1)).toBeNull();
  });

  it('returns null when trying to remove the last remaining account', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([{ index: 0, label: 'A', address: '0xa' }]);

    const result = removeAccount(0);
    expect(result).toBeNull();
  });

  it('switches active index when the active account is removed', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([
      { index: 0, label: 'A', address: '0xa' },
      { index: 1, label: 'B', address: '0xb' },
    ]);
    setActiveAccountIndex(0);

    const result = removeAccount(0);
    expect(result?.activeIndex).toBe(1);
    expect(getActiveAccountIndex()).toBe(1);
  });
});

describe('AccountStore — rename', () => {
  it('updates the label for the matching account index', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([
      { index: 0, label: 'Old Name', address: '0xa' },
    ]);
    const updated = renameAccount(0, 'New Name');

    expect(updated[0].label).toBe('New Name');
    expect(getStoredAccountsMeta()[0].label).toBe('New Name');
  });
});

describe('AccountStore — legacy migration', () => {
  it('migrates legacy keystore into per-index slot when keystore_0 is missing', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    const legacyKey = '{"legacy":true}';
    const performed = migrateLegacyKeystoreToIndexZero(legacyKey, '0xaddr');

    expect(performed).toBe(true);
    expect(getKeystoreForAccount(0)).toBe(legacyKey);
    const meta = getStoredAccountsMeta();
    expect(meta.some((a) => a.index === 0 && a.address === '0xaddr')).toBe(true);
  });

  it('is idempotent — running twice does not duplicate index 0', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    const performed1 = migrateLegacyKeystoreToIndexZero('{"legacy":true}', '0xaddr');
    const performed2 = migrateLegacyKeystoreToIndexZero('{"legacy":true}', '0xaddr');

    expect(performed1).toBe(true);
    expect(performed2).toBe(false);
    const meta = getStoredAccountsMeta();
    expect(meta.filter((a) => a.index === 0)).toHaveLength(1);
  });

  it('is a no-op when keystore_0 already exists', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    setKeystoreForAccount(0, '{"existing":true}');
    const performed = migrateLegacyKeystoreToIndexZero('{"legacy":true}', '0xaddr');

    expect(performed).toBe(false);
    expect(getKeystoreForAccount(0)).toBe('{"existing":true}');
  });

  it('is a no-op when no legacy keystore is provided', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    const performed = migrateLegacyKeystoreToIndexZero('', '0xaddr');
    expect(performed).toBe(false);
  });
});

describe('AccountStore — removeAllAccountData', () => {
  it('clears all account metadata and active index', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    setKeystoreForAccount(0, 'k0');
    setKeystoreForAccount(1, 'k1');
    saveAccountsMeta([
      { index: 0, label: 'A', address: '0xa' },
      { index: 1, label: 'B', address: '0xb' },
    ]);
    setActiveAccountIndex(1);

    removeAllAccountData();

    expect(getKeystoreForAccount(0)).toBeNull();
    expect(getKeystoreForAccount(1)).toBeNull();
    expect(getStoredAccountsMeta()).toEqual([]);
    expect(getActiveAccountIndex()).toBe(0);
    expect(storage.getItem(ACCOUNTS_META_KEY)).toBeNull();
    expect(storage.getItem(ACTIVE_ACCOUNT_KEY)).toBeNull();
  });
});

describe('AccountStore — source type', () => {
  it('AccountSource accepts only valid values', () => {
    const storage = createStorage();
    vi.stubGlobal('localStorage', storage);

    saveAccountsMeta([
      { index: 0, label: 'A', address: '0xa', source: 'seed' as AccountSource },
      { index: 1, label: 'B', address: '0xb', source: 'private-key' as AccountSource },
    ]);

    const meta = getStoredAccountsMeta();
    expect(meta[0].source).toBe('seed');
    expect(meta[1].source).toBe('private-key');
  });
});
