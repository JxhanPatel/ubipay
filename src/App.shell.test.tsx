import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('./WalletRuntime', () => ({
  default: () => <div>wallet-runtime-loaded</div>,
}));

describe('App lightweight shell', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows setup without loading the wallet runtime when no wallet exists', async () => {
    render(<App />);
    expect(await screen.findByText('Create New Wallet')).toBeInTheDocument();
    expect(screen.queryByText('wallet-runtime-loaded')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Create New Wallet'));
    expect(await screen.findByText('wallet-runtime-loaded')).toBeInTheDocument();
  });

  it('boots a legacy-keystore wallet into unlock, not setup', async () => {
    localStorage.setItem('arc_wallet_keystore', '{"ciphertext":"legacy"}');
    render(<App />);

    expect(await screen.findByLabelText('PIN entry')).toBeInTheDocument();
    expect(screen.queryByText('Create New Wallet')).not.toBeInTheDocument();

    for (const digit of ['1', '2', '3', '4']) {
      fireEvent.click(screen.getByRole('button', { name: digit }));
    }
    expect(await screen.findByText('wallet-runtime-loaded')).toBeInTheDocument();
  });
});