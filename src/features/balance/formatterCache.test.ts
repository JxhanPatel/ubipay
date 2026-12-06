import { afterEach, describe, expect, it, vi } from 'vitest';

describe('formatter and validation caches', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    vi.resetModules();
  });

  it('reuses NumberFormat instances for repeated balances with the same precision', async () => {
    const numberFormatSpy = vi.spyOn(Intl, 'NumberFormat');
    vi.resetModules();
    const { formatDisplayBalance } = await import('./balance');

    expect(formatDisplayBalance('1.234')).toBe('1.23');
    expect(formatDisplayBalance('2.345')).toBe('2.35');
    expect(formatDisplayBalance('3.456')).toBe('3.46');
    expect(numberFormatSpy).toHaveBeenCalledTimes(1);
  });

  it('reuses the timestamp formatter and keeps output stable', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-05T12:00:00Z'));
    const dateTimeFormatSpy = vi.spyOn(Intl, 'DateTimeFormat');
    vi.resetModules();
    const { formatTimestamp } = await import('./balance');

    const oldTimestamp = new Date('2026-11-01T09:30:00Z').getTime();
    expect(formatTimestamp(oldTimestamp)).toContain('Nov');
    expect(formatTimestamp(oldTimestamp - 1000)).toContain('Nov');
    expect(dateTimeFormatSpy).toHaveBeenCalledTimes(1);
  });

  it('accepts the same decimal syntax as the previous dynamic RegExp', async () => {
    const { hasValidDecimalPrecision } = await import('./balance');

    expect(hasValidDecimalPrecision('1', 6)).toBe(true);
    expect(hasValidDecimalPrecision('1.', 6)).toBe(true);
    expect(hasValidDecimalPrecision('1.123456', 6)).toBe(true);
    expect(hasValidDecimalPrecision('1.1234567', 6)).toBe(false);
    expect(hasValidDecimalPrecision('.1', 6)).toBe(false);
    expect(hasValidDecimalPrecision('1.2.3', 6)).toBe(false);
  });
});