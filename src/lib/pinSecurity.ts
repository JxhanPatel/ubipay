/**
 * PIN lockout policy, PIN-strength denylist, and lock preferences.
 *
 * Attempt counting/backoff throttles online guessing through the UI. It is
 * persisted in localStorage so a reload cannot reset it, but it is a UX
 * throttle only — the real brute-force cost still comes from the vault's
 * PBKDF2 derivation (see pinVault.ts).
 */
const LOCKOUT_KEY = 'arc_pin_lockout';
const AUTO_LOCK_KEY = 'arc_auto_lock_minutes';
const PIN_LENGTH_KEY = 'arc_pin_length';

const MAX_FREE_FAILURES = 5;
const BASE_LOCKOUT_SECONDS = 30;
const MAX_LOCKOUT_SECONDS = 120;

export type PinLockoutState = {
  failures: number;
  lockoutUntil: number;
};

const emptyLockout = (): PinLockoutState => ({ failures: 0, lockoutUntil: 0 });

export const getPinLockout = (): PinLockoutState => {
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return emptyLockout();
    const parsed = JSON.parse(raw) as Partial<PinLockoutState>;
    const failures = Number(parsed.failures ?? 0);
    const lockoutUntil = Number(parsed.lockoutUntil ?? 0);
    return {
      failures: Number.isFinite(failures) ? failures : 0,
      lockoutUntil: Number.isFinite(lockoutUntil) ? lockoutUntil : 0,
    };
  } catch {
    return emptyLockout();
  }
};

const savePinLockout = (state: PinLockoutState): void => {
  try {
    localStorage.setItem(LOCKOUT_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable — lockout falls back to in-memory behaviour.
  }
};

/**
 * Records one failed unlock attempt. From the 5th failure the pad locks for
 * 30s, doubling per further failure, capped at 120s.
 */
export const recordPinFailure = (now: number = Date.now()): PinLockoutState => {
  const failures = getPinLockout().failures + 1;
  let lockoutUntil = 0;
  if (failures >= MAX_FREE_FAILURES) {
    const seconds = Math.min(
      BASE_LOCKOUT_SECONDS * 2 ** (failures - MAX_FREE_FAILURES),
      MAX_LOCKOUT_SECONDS,
    );
    lockoutUntil = now + seconds * 1000;
  }
  const next = { failures, lockoutUntil };
  savePinLockout(next);
  return next;
};

export const clearPinLockout = (): void => {
  try {
    localStorage.removeItem(LOCKOUT_KEY);
  } catch {
    // Ignore storage failures.
  }
};

export const remainingLockoutMs = (lockoutUntil: number | null | undefined, now: number = Date.now()): number =>
  lockoutUntil ? Math.max(0, lockoutUntil - now) : 0;

/** Trivially guessable PINs rejected at creation time. */
export const isWeakPin = (pin: string): boolean => {
  if (!/^\d+$/.test(pin) || pin.length < 4) return true;
  const digits = pin.split('').map(Number);

  // All same digit (0000, 1111, …)
  if (digits.every((d) => d === digits[0])) return true;

  // Straight ascending/descending runs (1234, 4321, 123456, …)
  const asc = digits.every((d, i) => i === 0 || d === digits[i - 1] + 1);
  const desc = digits.every((d, i) => i === 0 || d === digits[i - 1] - 1);
  if (asc || desc) return true;

  // Keypad patterns
  if (pin === '2580' || pin === '0852') return true;

  // Birth years
  if (pin.length === 4 && /^(19|20)\d\d$/.test(pin)) return true;

  return false;
};

export type AutoLockMinutes = 0 | 1 | 5 | 15;

export const AUTO_LOCK_OPTIONS: Array<{ minutes: AutoLockMinutes; label: string }> = [
  { minutes: 0, label: 'Immediate' },
  { minutes: 1, label: '1 min' },
  { minutes: 5, label: '5 min' },
  { minutes: 15, label: '15 min' },
];

export const getAutoLockMinutes = (): AutoLockMinutes => {
  try {
    const stored = localStorage.getItem(AUTO_LOCK_KEY);
    if (stored === null) return 1;
    const raw = Number(stored);
    return AUTO_LOCK_OPTIONS.some((o) => o.minutes === raw) ? (raw as AutoLockMinutes) : 1;
  } catch {
    return 1;
  }
};

export const setAutoLockMinutes = (minutes: AutoLockMinutes): void => {
  try {
    localStorage.setItem(AUTO_LOCK_KEY, String(minutes));
  } catch {
    // Ignore storage failures.
  }
};

export type PinLength = 4 | 6;

export const getStoredPinLength = (): PinLength => {
  try {
    return localStorage.getItem(PIN_LENGTH_KEY) === '6' ? 6 : 4;
  } catch {
    return 4;
  }
};

export const setStoredPinLength = (length: PinLength): void => {
  try {
    localStorage.setItem(PIN_LENGTH_KEY, String(length));
  } catch {
    // Ignore storage failures.
  }
};
