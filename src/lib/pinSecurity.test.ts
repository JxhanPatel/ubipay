import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearPinLockout,
  getAutoLockMinutes,
  getPinLockout,
  getStoredPinLength,
  isWeakPin,
  recordPinFailure,
  remainingLockoutMs,
  setAutoLockMinutes,
  setStoredPinLength,
} from './pinSecurity';
import { eraseWalletStorage } from './walletErase';

const createStorage = () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => (store.has(key) ? store.get(key) ?? null : null),
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); },
  } as Storage;
};

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: createStorage(),
    configurable: true,
  });
});

describe('pin lockout backoff', () => {
  it('allows the first four failures, then locks 30s doubling to a 120s cap', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i += 1) {
      expect(recordPinFailure(t0).lockoutUntil).toBe(0);
    }
    expect(recordPinFailure(t0).lockoutUntil).toBe(t0 + 30_000);
    expect(recordPinFailure(t0).lockoutUntil).toBe(t0 + 60_000);
    expect(recordPinFailure(t0).lockoutUntil).toBe(t0 + 120_000);
    expect(recordPinFailure(t0).lockoutUntil).toBe(t0 + 120_000);
    expect(getPinLockout().failures).toBe(8);
  });

  it('clears on success and reports remaining time', () => {
    const t0 = 5_000;
    for (let i = 0; i < 5; i += 1) recordPinFailure(t0);
    expect(remainingLockoutMs(t0 + 30_000, t0 + 10_000)).toBe(20_000);
    expect(remainingLockoutMs(t0 + 30_000, t0 + 31_000)).toBe(0);
    expect(remainingLockoutMs(null, t0)).toBe(0);
    clearPinLockout();
    expect(getPinLockout()).toEqual({ failures: 0, lockoutUntil: 0 });
  });
});

describe('isWeakPin', () => {
  it('rejects trivial PINs', () => {
    for (const pin of ['0000', '1111', '1234', '4321', '2580', '0852', '1990', '2024', '123456', '654321', '000000']) {
      expect(isWeakPin(pin), pin).toBe(true);
    }
  });

  it('accepts non-trivial PINs', () => {
    for (const pin of ['7391', '4820', '135790', '905417']) {
      expect(isWeakPin(pin), pin).toBe(false);
    }
  });
});

describe('lock preferences', () => {
  it('defaults auto-lock to 1 minute and round-trips valid values only', () => {
    expect(getAutoLockMinutes()).toBe(1);
    setAutoLockMinutes(15);
    expect(getAutoLockMinutes()).toBe(15);
    localStorage.setItem('arc_auto_lock_minutes', '3');
    expect(getAutoLockMinutes()).toBe(1);
  });

  it('defaults PIN length to 4 and round-trips 6', () => {
    expect(getStoredPinLength()).toBe(4);
    setStoredPinLength(6);
    expect(getStoredPinLength()).toBe(6);
  });
});

describe('eraseWalletStorage', () => {
  it('removes wallet secrets but keeps contacts', () => {
    localStorage.setItem('arc_wallet_pk', '{"salt":"x"}');
    localStorage.setItem('arc_wallet_seed_vault', '{"salt":"y"}');
    localStorage.setItem('arc_wallet_keystore', '{}');
    localStorage.setItem('arc_wallet_accounts_meta', JSON.stringify([
      { index: 0, label: 'Account 1', address: '0x1111111111111111111111111111111111111111', source: 'seed' },
    ]));
    localStorage.setItem('arc_contacts', '[{"label":"Maya"}]');
    recordPinFailure();

    eraseWalletStorage();

    expect(localStorage.getItem('arc_wallet_pk')).toBeNull();
    expect(localStorage.getItem('arc_wallet_seed_vault')).toBeNull();
    expect(localStorage.getItem('arc_wallet_keystore')).toBeNull();
    expect(localStorage.getItem('arc_wallet_accounts_meta')).toBeNull();
    expect(getPinLockout()).toEqual({ failures: 0, lockoutUntil: 0 });
    expect(localStorage.getItem('arc_contacts')).toContain('Maya');
  });
});
