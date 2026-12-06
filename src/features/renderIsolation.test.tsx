import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RequestFlow } from './assets/RequestFlow';
import { SendFlow } from './send/SendFlow';
import type { ArcWallet } from './app/utils';

const wallet = { address: '0x1111111111111111111111111111111111111111' } as ArcWallet;
const provider = {
  estimateGas: vi.fn(),
  getFeeData: vi.fn(),
};
const assets = [{ key: 'native-usdc', symbol: 'USDC', balance: '10', decimals: 18 }];

describe('modal render isolation', () => {
  it('does not rerender the parent while typing a request amount', () => {
    let parentRenders = 0;
    function Parent() {
      parentRenders += 1;
      return (
        <RequestFlow
          assetBalances={assets}
          tokenAssets={[]}
          activeChainKey="arc-testnet"
          walletAddress={wallet.address}
          onClose={vi.fn()}
        />
      );
    }
    render(<Parent />);
    const initialRenders = parentRenders;

    fireEvent.change(screen.getByPlaceholderText('12.50'), { target: { value: '1.25' } });

    expect(parentRenders).toBe(initialRenders);
  });

  it('does not rerender the parent while typing a send amount', () => {
    let parentRenders = 0;
    function Parent() {
      parentRenders += 1;
      return (
        <SendFlow
          wallet={wallet}
          provider={provider as never}
          activeChainKey="arc-testnet"
          nativeSymbol="USDC"
          sendAssets={assets}
          contacts={[]}
          txState="idle"
          txHash={null}
          txConfirmationTimedOut={false}
          txErrorDetail={null}
          error={null}
          onClose={vi.fn()}
          onExecuteSend={vi.fn()}
          onContactsChange={vi.fn()}
          onRefreshHistory={vi.fn()}
        />
      );
    }
    render(<Parent />);
    const initialRenders = parentRenders;

    fireEvent.change(screen.getByPlaceholderText('0.10'), { target: { value: '1.25' } });

    expect(parentRenders).toBe(initialRenders);
  });
});