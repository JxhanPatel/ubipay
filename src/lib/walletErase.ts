/**
 * Erases every wallet secret from this device (Forgot-PIN restore and
 * remove-wallet share this). Contacts and the auto-lock preference are
 * deliberately kept; the PIN length/lockout state reset with the wallet.
 *
 * Kept in its own module (dynamically imported by App.tsx) so the accounts /
 * keystore graph stays out of the initial bundle.
 */
import { removeAllAccountData } from '../features/accounts/accounts';
import { removeSeedVaultFromStorage, removeVaultFromStorage } from './pinVault';
import { removeKeystoreFromStorage, STORAGE_KEY_LEGACY } from './walletStorage';
import { clearPinLockout } from './pinSecurity';

const PIN_LENGTH_KEY = 'arc_pin_length';

export const eraseWalletStorage = (): void => {
  removeAllAccountData();
  removeVaultFromStorage();
  removeSeedVaultFromStorage();
  removeKeystoreFromStorage();
  try {
    localStorage.removeItem(STORAGE_KEY_LEGACY);
    localStorage.removeItem(PIN_LENGTH_KEY);
  } catch {
    // Ignore storage failures.
  }
  clearPinLockout();
};
