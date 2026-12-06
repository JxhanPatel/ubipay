import { describe, expect, it, vi } from 'vitest';
import { createDeferred } from '../../test/asyncTestUtils';
import { estimateNetworkFee } from './networkFee';

describe('estimateNetworkFee', () => {
  it('starts gas-limit and fee-data work in the same tick', async () => {
    const gas = createDeferred<bigint>();
    const fee = createDeferred<{ gasPrice: bigint }>();
    const estimateGas = vi.fn(() => gas.promise);
    const getFeeData = vi.fn(() => fee.promise);

    const pending = estimateNetworkFee({ estimateGas, getFeeData });
    expect(estimateGas).toHaveBeenCalledTimes(1);
    expect(getFeeData).toHaveBeenCalledTimes(1);

    gas.resolve(21_000n);
    fee.resolve({ gasPrice: 2_000_000_000n });
    await expect(pending).resolves.toEqual({
      gasLimit: 21_000n,
      gasPrice: 2_000_000_000n,
    });
  });

  it('rejects when the network returns no gas price', async () => {
    await expect(estimateNetworkFee({
      estimateGas: async () => 21_000n,
      getFeeData: async () => ({ gasPrice: null, maxFeePerGas: null }),
    })).rejects.toThrow('Unable to retrieve gas price');
  });
});