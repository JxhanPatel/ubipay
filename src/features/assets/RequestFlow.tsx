import { useMemo, useState } from 'react';
import { buildRequestLink, filterNonZeroAssetBalances } from '../balance/balance';
import type { AssetOption } from '../app/assets';
import { getChainConfig } from '../../config/chains';
import { RequestModal } from '../../components/modals/RequestModal';
import type { AssetBalanceEntry, TokenAssetEntry } from '../wallet/useWalletData';

type RequestFlowProps = {
  assetBalances: AssetBalanceEntry[];
  tokenAssets: TokenAssetEntry[];
  activeChainKey: string;
  walletAddress: string;
  onClose: () => void;
};

export function RequestFlow({
  assetBalances,
  tokenAssets,
  activeChainKey,
  walletAddress,
  onClose,
}: RequestFlowProps) {
  const chainConfig = useMemo(() => getChainConfig(activeChainKey), [activeChainKey]);
  const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
  const nativeDecimals = chainConfig?.nativeCurrency?.decimals ?? 18;

  const requestAssets: AssetOption[] = useMemo(() => {
    const nativeAsset = assetBalances.find((asset) => asset.symbol === nativeSymbol);
    const merged = nativeAsset
      ? [nativeAsset, ...tokenAssets.filter((asset) => asset.symbol !== nativeSymbol)]
      : tokenAssets;
    const filtered = filterNonZeroAssetBalances(merged, nativeSymbol);
    return filtered.length > 0
      ? (filtered as AssetOption[])
      : [{
        key: `native-${nativeSymbol.toLowerCase()}`,
        symbol: nativeSymbol,
        balance: '0',
        decimals: nativeDecimals,
      }];
  }, [assetBalances, tokenAssets, nativeSymbol, nativeDecimals]);

  const [requestAssetKey, setRequestAssetKey] = useState(() => (
    requestAssets.find((asset) => asset.symbol === nativeSymbol)?.key
    ?? requestAssets[0]?.key
    ?? `native-${nativeSymbol.toLowerCase()}`
  ));
  const [requestAmount, setRequestAmount] = useState('');
  const [requestNote, setRequestNote] = useState('');
  const [requestAmountError, setRequestAmountError] = useState('');
  const [requestLinkCopied, setRequestLinkCopied] = useState(false);

  const selectedRequestAsset = useMemo(() => (
    requestAssets.find((asset) => asset.key === requestAssetKey)
    ?? requestAssets.find((asset) => asset.symbol === nativeSymbol)
    ?? requestAssets[0]
    ?? {
      key: `native-${nativeSymbol.toLowerCase()}`,
      symbol: nativeSymbol,
      balance: '0',
      decimals: nativeDecimals,
    }
  ), [requestAssets, requestAssetKey, nativeSymbol, nativeDecimals]);

  const selectedRequestAssetDecimals = selectedRequestAsset.decimals ?? 6;

  const getRequestAmountError = (value: string, asset: AssetOption = selectedRequestAsset): string => {
    const normalized = value.trim();
    if (!normalized) return 'Enter an amount to request.';
    const numericAmount = Number(normalized);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return 'Enter a valid amount greater than zero.';
    }
    const [whole, fraction = ''] = normalized.split('.');
    if (whole.startsWith('-') || whole === '') {
      return 'Enter a valid amount greater than zero.';
    }
    const decimals = asset.decimals ?? 6;
    if (fraction.length > decimals) {
      return `Amount exceeds ${asset.symbol} precision (${decimals} decimals max).`;
    }
    return '';
  };

  const validateRequestAmount = (value: string): boolean => {
    const error = getRequestAmountError(value);
    setRequestAmountError(error);
    return !error;
  };

  const requestLink = useMemo(() => {
    const amountError = getRequestAmountError(requestAmount, selectedRequestAsset);
    if (amountError) return '';
    return buildRequestLink(walletAddress, requestAmount, requestNote);
  }, [requestAmount, requestNote, selectedRequestAsset, walletAddress]);

  return (
    <RequestModal
      requestAssets={requestAssets}
      requestAssetKey={requestAssetKey}
      selectedRequestAsset={selectedRequestAsset}
      selectedRequestAssetDecimals={selectedRequestAssetDecimals}
      requestAmount={requestAmount}
      requestAmountError={requestAmountError}
      requestNote={requestNote}
      requestLink={requestLink}
      requestLinkCopied={requestLinkCopied}
      onClose={onClose}
      onChangeAsset={(key) => {
        setRequestAssetKey(key);
        setRequestAmountError('');
      }}
      onChangeAmount={(value) => {
        setRequestAmount(value);
        validateRequestAmount(value);
      }}
      onChangeNote={setRequestNote}
      onCopyRequestLink={async () => {
        if (!requestLink) return;
        await navigator.clipboard.writeText(requestLink);
        setRequestLinkCopied(true);
        window.setTimeout(() => setRequestLinkCopied(false), 1300);
      }}
    />
  );
}

export default RequestFlow;