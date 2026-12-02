/**
 * AccountStore — pure storage helpers for the accounts module.
 *
 * This file contains ONLY storage-read/write operations that were previously
 * inline in src/features/accounts/accounts.ts. It knows nothing about
 * business logic, derivation, or session seeds. All functions are synchronous
 * and use only localStorage (or null if unavailable).
 *
 * Accounts (accounts.ts) will import from this module instead of re-implementing
 * the same storage logic. This is the "deepening" step: the module becomes a
 * dedicated seam with a single responsibility.
 */

export const getStorage = (): Storage | null => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }

    if ('localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore storage access errors.
  }

  return null;
};

export const KEYSTORE_PREFIX = 'arc_wallet_keystore_';
export const ACCOUNTS_META_KEY = 'arc_wallet_accounts_meta';
export const ACTIVE_ACCOUNT_KEY = 'arc_wallet_active_index';

export const buildKeystoreKey = (index: number): string => {
  return `${KEYSTORE_PREFIX}${index}`;
};

export type AccountMeta = {
  index: number;
  label: string;
  address: string;
  /**
   * How the wallet was originally brought onto this device.
   * - 'seed': imported/created from a BIP44 seed phrase (extra accounts derivable).
   * - 'private-key': imported from a raw 0x private key (no derivable seed).
   * Optional because wallets created before this field existed have no value —
   * those are the pre-fix users handled by the one-time migration messaging.
   */
  source?: AccountSource;
};

export type AccountSource = 'seed' | 'private-key';

export const getStoredAccountsMeta = (): AccountMeta[] => {
  const storage = getStorage();
  if (!storage) {
    return [];
  }

  try {
    const raw = storage.getItem(ACCOUNTS_META_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.flatMap((item) => {
      if (typeof item !== 'object' || item === null) {
        return [];
      }

      const candidate = item as Partial<Record<string, unknown>>;
      const index = Number(candidate.index);
      const label = typeof candidate.label === 'string' ? candidate.label : '';
      const address = typeof candidate.address === 'string' ? candidate.address : '';
      const source =
        candidate.source === 'seed' || candidate.source === 'private-key'
          ? (candidate.source as AccountSource)
          : undefined;

      if (!Number.isFinite(index) || !address) {
        return [];
      }

      // `source` is only included when present so legacy payloads round-trip
      // without gaining a spurious field.
      return [
        (source ? { index, label, address, source } : { index, label, address }) satisfies AccountMeta,
      ];
    });
  } catch {
    return [];
  }
};

export const saveAccountsMeta = (accounts: AccountMeta[]): void => {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(ACCOUNTS_META_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore write failures.
  }
};

export const getActiveAccountIndex = (): number => {
  const storage = getStorage();
  if (!storage) {
    return 0;
  }

  try {
    const raw = storage.getItem(ACTIVE_ACCOUNT_KEY);
    if (raw === null) {
      return 0;
    }

    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
};

export const setActiveAccountIndex = (index: number): void => {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(ACTIVE_ACCOUNT_KEY, String(index));
  } catch {
    // Ignore write failures.
  }
};

export const getKeystoreForAccount = (index: number): string | null => {
  const storage = getStorage();
  if (!storage) {
    return null;
  }

  try {
    return storage.getItem(buildKeystoreKey(index));
  } catch {
    return null;
  }
};

export const setKeystoreForAccount = (index: number, keystoreJson: string): void => {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  try {
    storage.setItem(buildKeystoreKey(index), keystoreJson);
  } catch {
    // Ignore write failures.
  }
};

export const removeKeystoreForAccount = (index: number): void => {
  const storage = getStorage();
  if (!storage) {
    return;
  }

  try {
    storage.removeItem(buildKeystoreKey(index));
  } catch {
    // Ignore write failures.
  }
};

export const removeAccount = (
  index: number,
): { accounts: AccountMeta[]; activeIndex: number } | null => {
  const accounts = getStoredAccountsMeta();
  if (accounts.length <= 1) {
    return null;
  }

  const activeIndex = getActiveAccountIndex();
  const filtered = accounts.filter((a) => a.index !== index);

  removeKeystoreForAccount(index);
  saveAccountsMeta(filtered);

  let nextActive = activeIndex;
  if (activeIndex === index) {
    nextActive = filtered[0]?.index ?? 0;
    setActiveAccountIndex(nextActive);
  }

  return { accounts: filtered, activeIndex: nextActive };
};

export const removeAllAccountData = (): void => {
  const accounts = getStoredAccountsMeta();
  for (const account of accounts) {
    removeKeystoreForAccount(account.index);
  }

  const storage = getStorage();
  if (storage) {
    try {
      storage.removeItem(ACCOUNTS_META_KEY);
      storage.removeItem(ACTIVE_ACCOUNT_KEY);
    } catch {
      // Ignore write failures.
    }
  }
};

export const renameAccount = (index: number, label: string): AccountMeta[] => {
  const accounts = getStoredAccountsMeta();
  const next = accounts.map((a) =>
    a.index === index ? { ...a, label } : a,
  );
  saveAccountsMeta(next);
  return next;
};

export const getNextDerivationIndex = (): number => {
  const accounts = getStoredAccountsMeta();
  if (accounts.length === 0) {
    return 0;
  }

  return Math.max(...accounts.map((a) => a.index)) + 1;
};

/**
 * One-time migration: if the legacy single-account keystore (`arc_wallet_keystore`)
 * exists but no per-index keystore for account 0 (`arc_wallet_keystore_0`) has been
 * written yet, copy the legacy keystore into the new per-index scheme and ensure
 * `arc_wallet_accounts_meta` has a matching entry for index 0.
 *
 * Idempotent — safe to call on every app load. Returns true if a migration was
 * performed, false if nothing needed to be done.
 */
export const migrateLegacyKeystoreToIndexZero = (
  legacyKeystoreJson: string,
  address: string,
): boolean => {
  // Nothing to migrate from (fresh install / missing legacy data) — no-op.
  if (!legacyKeystoreJson || !legacyKeystoreJson.trim()) {
    return false;
  }

  // If arc_wallet_keystore_0 already exists, nothing to migrate.
  const existing = getKeystoreForAccount(0);
  if (existing !== null) {
    return false;
  }

  // Write the legacy keystore into the per-index slot for account 0.
  setKeystoreForAccount(0, legacyKeystoreJson);

  // Verify the write succeeded before touching metadata.
  const verify = getKeystoreForAccount(0);
  if (verify === null) {
    return false;
  }

  // Ensure accounts_meta has an entry for index 0.
  const accounts = getStoredAccountsMeta();
  const hasIndexZero = accounts.some((a) => a.index === 0);
  if (!hasIndexZero) {
    const next: AccountMeta[] = [
      { index: 0, label: 'Main', address },
      ...accounts,
    ];
    saveAccountsMeta(next);
  }

  return true;
};