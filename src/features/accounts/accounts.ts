import { ethers } from 'ethers';
import {
  decryptPrivateKey,
  encryptPrivateKey,
  getSeedVaultFromStorage,
  parseVaultPayload,
  removeSeedVaultFromStorage,
  serializeVaultPayload,
  setSeedVaultInStorage,
} from '../../lib/pinVault';
import { encryptWallet } from '../../lib/walletStorage';
import {
  AccountMeta,
  AccountSource,
  ACCOUNTS_META_KEY,
  ACTIVE_ACCOUNT_KEY,
  getStoredAccountsMeta,
  saveAccountsMeta,
  getKeystoreForAccount,
  setKeystoreForAccount,
  removeKeystoreForAccount,
  getActiveAccountIndex,
  setActiveAccountIndex,
  removeAccount,
  removeAllAccountData,
  renameAccount,
  getNextDerivationIndex,
  migrateLegacyKeystoreToIndexZero,
  buildKeystoreKey,
} from './AccountStore';

// Re-export AccountStore storage helpers so existing importers (App.tsx, tests)
// continue to import from './features/accounts/accounts' unchanged.
export {
  getStoredAccountsMeta,
  saveAccountsMeta,
  getKeystoreForAccount,
  setKeystoreForAccount,
  removeKeystoreForAccount,
  getActiveAccountIndex,
  setActiveAccountIndex,
  removeAccount,
  removeAllAccountData,
  renameAccount,
  getNextDerivationIndex,
  migrateLegacyKeystoreToIndexZero,
  buildKeystoreKey,
};

// Re-export canonical types
export type { AccountMeta, AccountSource };
export { ACCOUNTS_META_KEY, ACTIVE_ACCOUNT_KEY };

// --- Session seed handling (module-level variable) ---
//
// The plaintext mnemonic is held in a module-level variable (NOT React state)
// so it does not show up in component state inspectors. It exists only for the
// lifetime of an unlocked session:
//   - set at unlock time when `arc_wallet_seed_vault` decrypts successfully,
//     or at create/import finalize before the first lock;
//   - cleared on lock/logout/wallet removal.
// It is never written to localStorage, console, or any network request.

let sessionSeedMnemonic: string | null = null;

export const setSessionSeed = (mnemonic: string | null): void => {
  sessionSeedMnemonic = typeof mnemonic === 'string' && mnemonic ? mnemonic : null;
};

export const getSessionSeed = (): string | null => {
  return sessionSeedMnemonic;
};

export const clearSessionSeed = (): void => {
  sessionSeedMnemonic = null;
};

// --- Seed vault persistence (encrypted at rest) -----------------------------

/** Encrypts the mnemonic with the PIN and persists it under `arc_wallet_seed_vault`. */
export const persistSeedVault = async (mnemonic: string, pin: string): Promise<void> => {
  const payload = await encryptPrivateKey(mnemonic, pin);
  setSeedVaultInStorage(serializeVaultPayload(payload));
};

/**
 * Decrypts `arc_wallet_seed_vault` with the PIN and holds the plaintext
 * mnemonic in memory for the unlocked session. Returns the mnemonic, or null
 * when no seed vault exists (e.g. raw-private-key imports) or decryption fails.
 */
/**
 * Decrypts the seed vault without changing session state. Callers that need
 * all-or-nothing unlock semantics can run this in parallel with private-key
 * decryption, then commit the returned mnemonic only after the wallet unlock
 * has succeeded.
 */
export const decryptSessionSeedFromVault = async (pin: string): Promise<string | null> => {
  const raw = getSeedVaultFromStorage();
  if (!raw) {
    return null;
  }

  const payload = parseVaultPayload(raw);
  if (!payload) {
    return null;
  }

  try {
    const mnemonic = await decryptPrivateKey(payload, pin);
    return mnemonic || null;
  } catch {
    return null;
  }
};

export const loadSessionSeedFromVault = async (pin: string): Promise<string | null> => {
  // Any previously held seed belongs to a prior locked session.
  clearSessionSeed();
  const mnemonic = await decryptSessionSeedFromVault(pin);
  if (mnemonic) {
    sessionSeedMnemonic = mnemonic;
  }
  return mnemonic;
};

// --- Add Account ------------------------------------------------------------

export type AddAccountUnavailableReason = 'private-key' | 'migration';

/**
 * Distinct, user-facing explanations for why additional accounts can't be
 * derived right now. Deliberately two different messages:
 * - 'private-key': the wallet was imported from a raw 0x key — there is no
 *   seed to derive from, ever; they'd need to import a seed phrase instead.
 * - 'migration': pre-fix wallets have keystore_0 but no persisted seed vault.
 *   The seed cannot be recovered retroactively, so ask for a one-time
 *   re-import; after that it persists and this message never appears again.
 */
export const ADD_ACCOUNT_UNAVAILABLE_MESSAGES: Record<AddAccountUnavailableReason, string> = {
  'private-key':
    "This wallet was imported with a raw private key, which can't derive additional accounts. Import your seed phrase instead if you want multiple accounts.",
  migration:
    'Re-import your seed phrase once to enable multiple accounts — after that it will be remembered securely.',
};

/**
 * Why "Add Account" is unavailable right now, or null when derivation is
 * possible (an unlocked session holds the seed).
 *
 * Resolution order matters:
 * 1. Session seed present → available.
 * 2. Index-0 account explicitly marked 'private-key' → distinct not-derivable message.
 * 3. Everything else (keystore_0 present but no source flag and no seed vault,
 *    i.e. the pre-fix bug) → one-time migration message ONLY.
 */
export const getAddAccountUnavailableReason = (): AddAccountUnavailableReason | null => {
  if (sessionSeedMnemonic) {
    return null;
  }

  const primary = getStoredAccountsMeta().find((account) => account.index === 0);
  if (primary?.source === 'private-key') {
    return 'private-key';
  }

  return 'migration';
};

export type AddAccountOutcome =
  | {
      status: 'ok';
      /** Newly created account metadata (also appended to accounts_meta). */
      account: AccountMeta;
      /** Private key of the new account — in-memory only, never persisted in plaintext. */
      privateKey: string;
      /** Encrypted keystore JSON written to `arc_wallet_keystore_{index}`. */
      keystoreJson: string;
    }
  | { status: 'unavailable'; reason: AddAccountUnavailableReason };

/**
 * Derives the next sequential HD account (m/44'/60'/0'/0/{index}) from the
 * in-memory session seed, encrypts its private key into a fresh per-index
 * keystore, appends it to accounts_meta, and returns the result. No prompts:
 * requires only the already-unlocked session seed and the session PIN.
 *
 * Returns `{ status: 'unavailable' }` instead of throwing when there is no
 * derivable seed, so callers can surface reason-specific messaging.
 */
export const addDerivedAccount = async (pin: string): Promise<AddAccountOutcome> => {
  const unavailableReason = getAddAccountUnavailableReason();
  if (unavailableReason || !sessionSeedMnemonic) {
    return { status: 'unavailable', reason: unavailableReason ?? 'migration' };
  }

  const seed = sessionSeedMnemonic;
  const nextIndex = getNextDerivationIndex();
  const derived = deriveAccountAtIndex(seed, nextIndex);
  const keystoreJson = await encryptWallet(derived.privateKey, pin);

  setKeystoreForAccount(nextIndex, keystoreJson);

  const nextAccounts: AccountMeta[] = [
    ...getStoredAccountsMeta(),
    { index: nextIndex, label: `Account ${nextIndex + 1}`, address: derived.address },
  ];
  saveAccountsMeta(nextAccounts);

  return {
    status: 'ok',
    account: nextAccounts[nextAccounts.length - 1],
    privateKey: derived.privateKey,
    keystoreJson,
  };
};

export const deriveAccountAtIndex = (
  mnemonic: string,
  index: number,
): { address: string; privateKey: string } => {
  const path = `m/44'/60'/0'/0/${index}`;
  const hdNode = ethers.HDNodeWallet.fromPhrase(mnemonic, undefined, path);
  return {
    address: hdNode.address,
    privateKey: hdNode.privateKey,
  };
};