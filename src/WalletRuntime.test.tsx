import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import WalletRuntime from './WalletRuntime';
import {
  encryptPrivateKey,
  serializeVaultPayload,
  setVaultInStorage,
} from './lib/pinVault';

// Deterministic test inputs — no network, no RPC, no shared state.
const CORRECT_PIN = '1234';
const WRONG_PIN = '9876';
const PRIVATE_KEY =
  '0x1111111111111111111111111111111111111111111111111111111111111111';

describe('WalletRuntime bootstrap unlock', () => {
  beforeEach(async () => {
    localStorage.clear();
    const payload = await encryptPrivateKey(PRIVATE_KEY, CORRECT_PIN);
    setVaultInStorage(serializeVaultPayload(payload));
  });

  it('shows loading, not a fresh PIN pad, while the bootstrap PIN decrypts', async () => {
    render(<WalletRuntime bootstrapPin={WRONG_PIN} />);

    // Regression: the shell already collected this PIN, so the runtime's
    // first paint must be the loading screen — never a second, empty
    // PasscodePad flashed while the bootstrap decrypt is pending.
    expect(screen.getByText('Loading secure wallet…')).toBeInTheDocument();
    expect(screen.queryByLabelText('PIN entry')).not.toBeInTheDocument();

    // A failed decrypt falls back to the pad with the generic error
    // instead of being stuck on the loading screen.
    expect(await screen.findByLabelText('PIN entry')).toBeInTheDocument();
    expect(await screen.findByText('Incorrect PIN. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('Loading secure wallet…')).not.toBeInTheDocument();
  });

  it('shows the PIN pad immediately when locked without a bootstrap PIN', () => {
    render(<WalletRuntime />);

    expect(screen.getByLabelText('PIN entry')).toBeInTheDocument();
    expect(screen.queryByText('Loading secure wallet…')).not.toBeInTheDocument();
  });
});
