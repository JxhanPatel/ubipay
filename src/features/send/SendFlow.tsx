import { useEffect, useMemo, useRef, useState } from 'react';
import { ethers } from 'ethers';
import { SendModal } from '../../components/modals/SendModal';
import type { AssetOption } from '../app/assets';
import { buildSendTransactionPlan } from '../app/optimisticSend';
import { formatGasFeeUsdc } from '../gas/gasEstimate';
import { getAssetDecimals, hasValidDecimalPrecision } from '../balance/balance';
import { getChainConfig } from '../../config/chains';
import { resolveArcName } from '../../lib/arcName';
import type { ArcWallet } from '../app/utils';
import { looksLikeArcNameHandle } from '../app/utils';
import { estimateNetworkFee } from './networkFee';
import { type Contact, saveContact } from '../contacts/contacts';

export type SendPreset = {
  recipient?: string;
  amount?: string;
  note?: string;
  presetAssetKey?: string;
};

export type SendExecutionPayload = {
  resolvedRecipient: string;
  amount: string;
  asset: AssetOption;
};

type SendFlowProps = {
  wallet: ArcWallet;
  provider: ethers.JsonRpcProvider;
  activeChainKey: string;
  nativeSymbol: string;
  sendAssets: AssetOption[];
  contacts: Contact[];
  initialPreset?: SendPreset | null;
  txState: 'idle' | 'pending' | 'confirming' | 'success' | 'error';
  txHash: string | null;
  txConfirmationTimedOut: boolean;
  txErrorDetail: string | null;
  error: string | null;
  onClose: () => void;
  onExecuteSend: (payload: SendExecutionPayload) => void;
  onContactsChange: (contacts: Contact[]) => void;
  onRefreshHistory: () => void;
};

export function SendFlow({
  wallet,
  provider,
  activeChainKey,
  nativeSymbol,
  sendAssets,
  contacts,
  initialPreset,
  txState,
  txHash,
  txConfirmationTimedOut,
  txErrorDetail,
  error,
  onClose,
  onExecuteSend,
  onContactsChange,
  onRefreshHistory,
}: SendFlowProps) {
  const chainConfig = useMemo(() => getChainConfig(activeChainKey), [activeChainKey]);
  const [sendAssetKey, setSendAssetKey] = useState(() => (
    initialPreset?.presetAssetKey
    ?? sendAssets.find((asset) => asset.symbol === (chainConfig?.nativeCurrency?.symbol ?? nativeSymbol))?.key
    ?? sendAssets.find((asset) => Number(asset.balance) > 0)?.key
    ?? sendAssets[0]?.key
    ?? `native-${nativeSymbol.toLowerCase()}`
  ));
  const [sendAddress, setSendAddress] = useState(initialPreset?.recipient ?? '');
  const [sendAmount, setSendAmount] = useState(initialPreset?.amount ?? '');
  const [scannedRequestNote, setScannedRequestNote] = useState(initialPreset?.note ?? '');
  const [sendReview, setSendReview] = useState(false);
  const [sendRecipientError, setSendRecipientError] = useState('');
  const [sendAmountError, setSendAmountError] = useState('');
  const [recipientResolutionStatus, setRecipientResolutionStatus] = useState<'idle' | 'checking' | 'resolved' | 'unsupported'>('idle');
  const [resolvedSendAddress, setResolvedSendAddress] = useState<string | null>(null);
  const [resolvedArcHandle, setResolvedArcHandle] = useState<string | null>(null);
  const [isResolvingArcName, setIsResolvingArcName] = useState(false);
  const [gasFeeEstimate, setGasFeeEstimate] = useState<string | null>(null);
  const [isEstimatingGasFee, setIsEstimatingGasFee] = useState(false);
  const [gasFeeEstimateError, setGasFeeEstimateError] = useState<string | null>(null);
  const [contactLabelDraft, setContactLabelDraft] = useState('');

  const resolutionGenerationRef = useRef(0);
  const gasEstimateGenerationRef = useRef(0);
  const resolvedRecipientKeyRef = useRef('');

  const selectedSendAsset = useMemo(() => (
    sendAssets.find((asset) => asset.key === sendAssetKey)
    ?? sendAssets.find((asset) => asset.symbol === nativeSymbol)
    ?? sendAssets[0]
    ?? {
      key: `native-${nativeSymbol.toLowerCase()}`,
      symbol: nativeSymbol,
      balance: '0',
      decimals: chainConfig?.nativeCurrency?.decimals ?? 6,
    }
  ), [sendAssets, sendAssetKey, nativeSymbol, chainConfig]);

  const sendTarget = resolvedSendAddress ?? sendAddress;
  const getRecipientResolutionKey = (value: string) =>
    `${activeChainKey}:${wallet.address.toLowerCase()}:${String(value).trim().toLowerCase()}`;

  const resolveRecipientAddress = async (
    value: string,
    generationOverride?: number,
    keySource = value,
  ): Promise<string> => {
    const generation = generationOverride ?? ++resolutionGenerationRef.current;
    const input = String(value).trim();
    const resolutionKey = getRecipientResolutionKey(keySource);
    if (!input) throw new Error('Enter a recipient address or ArcName handle.');

    const commitResolution = (address: string, handle: string | null) => {
      if (generation !== resolutionGenerationRef.current) return;
      resolvedRecipientKeyRef.current = resolutionKey;
      setResolvedSendAddress(address);
      setResolvedArcHandle(handle);
      setIsResolvingArcName(false);
    };

    if (/^0x[a-fA-F0-9]{40}$/.test(input)) {
      const checksum = ethers.getAddress(input);
      commitResolution(checksum, null);
      return checksum;
    }

    if (!input.toLowerCase().endsWith('.arc')) {
      throw new Error('Enter a valid checksummed address or a handle ending in .arc.');
    }

    if (generation === resolutionGenerationRef.current) setIsResolvingArcName(true);
    try {
      const resolved = await resolveArcName(input, provider);
      commitResolution(resolved, input);
      return resolved;
    } catch (error) {
      if (generation === resolutionGenerationRef.current) {
        resolvedRecipientKeyRef.current = '';
        setResolvedSendAddress(null);
        setResolvedArcHandle(null);
      }
      throw error;
    } finally {
      if (generation === resolutionGenerationRef.current) setIsResolvingArcName(false);
    }
  };

  const validateSendRecipient = (value: string): boolean => {
    const input = String(value).trim();
    if (!input) {
      setSendRecipientError('Enter a recipient address or ArcName handle.');
      setRecipientResolutionStatus('idle');
      return false;
    }
    if (/^0x[a-fA-F0-9]{40}$/.test(input)) {
      const checksum = ethers.getAddress(input);
      resolvedRecipientKeyRef.current = getRecipientResolutionKey(input);
      setSendRecipientError('');
      setResolvedSendAddress(checksum);
      setRecipientResolutionStatus('idle');
      setIsResolvingArcName(false);
      return true;
    }
    if (looksLikeArcNameHandle(input)) {
      setSendRecipientError('');
      setRecipientResolutionStatus('idle');
      setIsResolvingArcName(false);
      return true;
    }
    resolvedRecipientKeyRef.current = '';
    setSendRecipientError('Enter a valid checksummed address or a handle ending in .arc.');
    setResolvedSendAddress(null);
    setRecipientResolutionStatus('idle');
    setIsResolvingArcName(false);
    return false;
  };

  const validateSendAmount = (value: string): boolean => {
    const normalized = value.trim();
    if (!normalized) {
      setSendAmountError('Enter an amount to send.');
      return false;
    }
    const numericAmount = Number(normalized);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setSendAmountError('Enter a valid amount greater than zero.');
      return false;
    }
    const assetDecimals = selectedSendAsset.decimals ?? getAssetDecimals(selectedSendAsset.symbol);
    const maxDecimals = Number.isFinite(assetDecimals) && assetDecimals > 0 ? assetDecimals : 2;
    if (!hasValidDecimalPrecision(normalized, maxDecimals)) {
      setSendAmountError(`Amount cannot exceed ${maxDecimals} decimal places.`);
      return false;
    }
    const availableBalance = Number.parseFloat(selectedSendAsset.balance);
    if (Number.isFinite(availableBalance) && numericAmount > availableBalance) {
      setSendAmountError(`Amount exceeds available ${selectedSendAsset.symbol} balance.`);
      return false;
    }
    setSendAmountError('');
    return true;
  };

  const estimateSendGasFee = async (resolvedRecipient: string) => {
    const generation = ++gasEstimateGenerationRef.current;
    setGasFeeEstimate(null);
    setGasFeeEstimateError(null);
    setIsEstimatingGasFee(true);
    try {
      const plan = buildSendTransactionPlan(selectedSendAsset, resolvedRecipient, sendAmount, activeChainKey);
      const { gasLimit, gasPrice } = await estimateNetworkFee({
        estimateGas: () => plan.kind === 'native'
          ? provider.estimateGas({
            from: wallet.address,
            to: plan.tx.to,
            value: plan.tx.value,
          })
          : new ethers.Contract(plan.tokenAddress, plan.abi, wallet)
            .transfer.estimateGas(...plan.args),
        getFeeData: () => (provider as ethers.JsonRpcProvider).getFeeData(),
      });
      if (generation !== gasEstimateGenerationRef.current) return;
      setGasFeeEstimate(formatGasFeeUsdc(gasLimit, gasPrice));
    } catch (error) {
      if (generation !== gasEstimateGenerationRef.current) return;
      setGasFeeEstimateError(error instanceof Error ? error.message : 'Gas estimation failed.');
    } finally {
      if (generation === gasEstimateGenerationRef.current) setIsEstimatingGasFee(false);
    }
  };

  const handleSendReview = async () => {
    const recipientValid = validateSendRecipient(sendAddress);
    const amountValid = validateSendAmount(sendAmount);
    if (!recipientValid || !amountValid) return;

    const generation = ++resolutionGenerationRef.current;
    try {
      const nextSendTarget = await resolveRecipientAddress(sendTarget, generation, sendAddress);
      if (generation !== resolutionGenerationRef.current) return;
      setResolvedSendAddress(nextSendTarget);
      setSendReview(true);
      setGasFeeEstimateError(null);
      void estimateSendGasFee(nextSendTarget);
    } catch (error) {
      if (generation !== resolutionGenerationRef.current) return;
      setSendRecipientError(error instanceof Error ? error.message : 'Unable to resolve ArcName handle.');
    }
  };

  const handleCheckArcName = async () => {
    const input = String(sendAddress ?? '').trim();
    if (!looksLikeArcNameHandle(input)) return;
    const generation = ++resolutionGenerationRef.current;
    setRecipientResolutionStatus('checking');
    setIsResolvingArcName(true);
    try {
      const resolved = await resolveRecipientAddress(input, generation, input);
      if (generation !== resolutionGenerationRef.current) return;
      setResolvedSendAddress(resolved);
      setResolvedArcHandle(input);
      setRecipientResolutionStatus('resolved');
    } catch {
      if (generation !== resolutionGenerationRef.current) return;
      setResolvedSendAddress(null);
      setResolvedArcHandle(null);
      setRecipientResolutionStatus('unsupported');
    } finally {
      if (generation === resolutionGenerationRef.current) setIsResolvingArcName(false);
    }
  };

  const getContactTargetAddress = (): string | null => {
    if (resolvedSendAddress) return resolvedSendAddress;
    const rawAddress = String(sendAddress ?? '').trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(rawAddress)) return null;
    try {
      return ethers.getAddress(rawAddress);
    } catch {
      return null;
    }
  };

  const handleSaveCurrentContact = () => {
    const targetAddress = getContactTargetAddress();
    if (!targetAddress) return;
    onContactsChange(saveContact(targetAddress, contactLabelDraft));
    setContactLabelDraft('');
  };

  const handleSend = () => {
    if (!validateSendAmount(sendAmount) || !validateSendRecipient(sendAddress)) return;
    const resolutionKey = getRecipientResolutionKey(sendAddress);
    const resolvedRecipient = resolvedSendAddress && resolvedRecipientKeyRef.current === resolutionKey
      ? resolvedSendAddress
      : null;
    if (!resolvedRecipient) {
      setSendRecipientError('Resolve the recipient before sending.');
      return;
    }
    onExecuteSend({
      resolvedRecipient,
      amount: sendAmount.trim(),
      asset: selectedSendAsset,
    });
  };

  useEffect(() => {
    if (txState === 'confirming' || txState === 'success') {
      setSendReview(false);
      setGasFeeEstimate(null);
      setIsEstimatingGasFee(false);
      setGasFeeEstimateError(null);
    }
  }, [txState]);

  useEffect(() => () => {
    resolutionGenerationRef.current += 1;
    gasEstimateGenerationRef.current += 1;
  }, []);

  return (
    <SendModal
      activeChainKey={activeChainKey}
      nativeSymbol={nativeSymbol}
      sendAssets={sendAssets}
      sendAssetKey={sendAssetKey}
      selectedSendAsset={selectedSendAsset}
      sendAddress={sendAddress}
      sendAmount={sendAmount}
      sendTarget={sendTarget}
      sendReview={sendReview}
      scannedRequestNote={scannedRequestNote}
      sendRecipientError={sendRecipientError}
      sendAmountError={sendAmountError}
      recipientResolutionStatus={recipientResolutionStatus}
      resolvedSendAddress={resolvedSendAddress}
      resolvedArcHandle={resolvedArcHandle}
      isResolvingArcName={isResolvingArcName}
      isEstimatingGasFee={isEstimatingGasFee}
      gasFeeEstimate={gasFeeEstimate}
      gasFeeEstimateError={gasFeeEstimateError}
      txState={txState}
      txHash={txHash}
      txConfirmationTimedOut={txConfirmationTimedOut}
      txErrorDetail={txErrorDetail}
      error={error}
      contacts={contacts}
      contactTargetAddress={getContactTargetAddress()}
      contactLabelDraft={contactLabelDraft}
      onChangeContactLabelDraft={setContactLabelDraft}
      onSaveCurrentContact={handleSaveCurrentContact}
      onClose={onClose}
      onChangeAsset={(key) => {
        setSendAssetKey(key);
        setSendAmountError('');
        gasEstimateGenerationRef.current += 1;
        setGasFeeEstimate(null);
        setIsEstimatingGasFee(false);
      }}
      onChangeAddress={(value) => {
        resolutionGenerationRef.current += 1;
        gasEstimateGenerationRef.current += 1;
        resolvedRecipientKeyRef.current = '';
        setSendAddress(value);
        setResolvedSendAddress(null);
        setResolvedArcHandle(null);
        setRecipientResolutionStatus('idle');
        setContactLabelDraft('');
        setIsEstimatingGasFee(false);
        validateSendRecipient(value);
      }}
      onSelectContact={(contactAddress) => {
        setSendAddress(contactAddress);
        setResolvedSendAddress(contactAddress);
        resolvedRecipientKeyRef.current = getRecipientResolutionKey(contactAddress);
        setRecipientResolutionStatus('idle');
        validateSendRecipient(contactAddress);
      }}
      onCheckArcName={() => void handleCheckArcName()}
      onChangeAmount={(value) => {
        setSendAmount(value);
        validateSendAmount(value);
      }}
      onClearAmountError={() => setSendAmountError('')}
      onReview={() => void handleSendReview()}
      onBack={() => {
        gasEstimateGenerationRef.current += 1;
        setSendReview(false);
        setGasFeeEstimate(null);
        setGasFeeEstimateError(null);
        setIsEstimatingGasFee(false);
      }}
      onSend={handleSend}
    />
  );
}

export default SendFlow;