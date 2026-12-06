export type NetworkFeeResult = {
  gasLimit: bigint;
  gasPrice: bigint;
};

/** Starts independent gas-limit and fee-data reads together. */
export const estimateNetworkFee = async ({
  estimateGas,
  getFeeData,
}: {
  estimateGas: () => Promise<bigint>;
  getFeeData: () => Promise<{
    gasPrice?: bigint | null;
    maxFeePerGas?: bigint | null;
  }>;
}): Promise<NetworkFeeResult> => {
  const [gasLimit, feeData] = await Promise.all([estimateGas(), getFeeData()]);
  const gasPrice = feeData.gasPrice ?? feeData.maxFeePerGas;
  if (gasPrice === null || gasPrice === undefined) {
    throw new Error('Unable to retrieve gas price from the network.');
  }
  return { gasLimit, gasPrice };
};