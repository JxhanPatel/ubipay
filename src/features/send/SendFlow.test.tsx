import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ArcWallet } from '../app/utils';
import { SendFlow, type SendExecutionPayload } from './SendFlow';

const FALLBACK_ARC_ADDRESS = '0x742d35Cc6634C0532925a3b844Bc454e4438f44e';

const makeWallet = () => ({
  address: '0x1111111111111111111111111111111111111111',
  sendTransaction: vi.fn(),
}) as unknown as ArcWallet;

describe('SendFlow', () => {
  it('uses the resolved ArcName address for gas estimation and send execution', async () => {
    const provider = {
      estimateGas: vi.fn().mockResolvedValue(21_000n),
      getFeeData: vi.fn().mockResolvedValue({ gasPrice: 1_000_000_000n }),
    };
    const onExecuteSend = vi.fn<(payload: SendExecutionPayload) => void>();

    render(
      <SendFlow
        wallet={makeWallet()}
        provider={provider as never}
        activeChainKey="arc-testnet"
        nativeSymbol="USDC"
        sendAssets={[{ key: 'native-usdc', symbol: 'USDC', balance: '10', decimals: 18 }]}
        contacts={[]}
        txState="idle"
        txHash={null}
        txConfirmationTimedOut={false}
        txErrorDetail={null}
        error={null}
        onClose={vi.fn()}
        onExecuteSend={onExecuteSend}
        onContactsChange={vi.fn()}
        onRefreshHistory={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('0x… or name.arc'), {
      target: { value: 'jxhan.arc' },
    });
    fireEvent.change(screen.getByPlaceholderText('0.00'), {
      target: { value: '1' },
    });
    fireEvent.click(screen.getByText('Review payment'));

    await waitFor(() => expect(provider.estimateGas).toHaveBeenCalled());
    expect(provider.estimateGas).toHaveBeenCalledWith(expect.objectContaining({
      to: FALLBACK_ARC_ADDRESS,
    }));

    // Back returns to the form with the entered amount intact (UX-11).
    fireEvent.click(await screen.findByRole('button', { name: 'Back' }));
    expect(screen.getByPlaceholderText('0.00')).toHaveValue('1');
    fireEvent.click(screen.getByText('Review payment'));

    fireEvent.click(await screen.findByRole('button', { name: 'Send' }));
    expect(onExecuteSend).toHaveBeenCalledWith(expect.objectContaining({
      resolvedRecipient: FALLBACK_ARC_ADDRESS,
      amount: '1',
    }));
  });

  it('suggests matching contacts while typing the recipient', async () => {
    const provider = {
      estimateGas: vi.fn().mockResolvedValue(21_000n),
      getFeeData: vi.fn().mockResolvedValue({ gasPrice: 1_000_000_000n }),
    };

    render(
      <SendFlow
        wallet={makeWallet()}
        provider={provider as never}
        activeChainKey="arc-testnet"
        nativeSymbol="USDC"
        sendAssets={[{ key: 'native-usdc', symbol: 'USDC', balance: '10', decimals: 18 }]}
        contacts={[{
          id: FALLBACK_ARC_ADDRESS,
          label: 'Maya Chen',
          address: FALLBACK_ARC_ADDRESS,
          lastUsedAt: Date.now(),
        }]}
        txState="idle"
        txHash={null}
        txConfirmationTimedOut={false}
        txErrorDetail={null}
        error={null}
        onClose={vi.fn()}
        onExecuteSend={vi.fn()}
        onContactsChange={vi.fn()}
        onRefreshHistory={vi.fn()}
      />,
    );

    const recipient = screen.getByPlaceholderText('0x… or name.arc');
    fireEvent.change(recipient, { target: { value: 'may' } });

    const suggestion = await screen.findByRole('button', { name: /maya chen/i });
    fireEvent.click(suggestion);
    expect(recipient).toHaveValue(FALLBACK_ARC_ADDRESS);
  });
});