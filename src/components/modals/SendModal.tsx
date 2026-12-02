import { memo, useState } from 'react';
import { CheckCircle2, ExternalLink, LoaderCircle, Users } from 'lucide-react';
import AssetSelector from '../dashboard/AssetSelector';
import { formatDisplayBalance, getAssetDecimals, getAssetUsdValue } from '../../features/balance/balance';
import { buildFeeSummary } from '../../features/gas/gasEstimate';
import { type Contact, formatContactLabel } from '../../features/contacts/contacts';
import { getExplorerUrlForChain, looksLikeArcNameHandle } from '../../features/app/utils';
import type { AssetOption } from '../../features/app/assets';

const AMOUNT_PERCENTAGES = [25, 50, 75, 100] as const;

const formatAmountForInput = (amount: number | string, decimals: number) => {
  const numericValue = Number.parseFloat(String(amount));
  if (!Number.isFinite(numericValue) || numericValue < 0) {
    return '';
  }
  const maxDecimals = Number.isFinite(decimals) && decimals >= 0 ? decimals : 2;
  return numericValue.toFixed(maxDecimals).replace(/0+$/, '').replace(/\.$/, '');
};

type SendModalProps = {
  activeChainKey: string;
  nativeSymbol: string;
  sendAssets: AssetOption[];
  sendAssetKey: string;
  selectedSendAsset: AssetOption;
  sendAddress: string;
  sendAmount: string;
  sendTarget: string | null;
  sendReview: boolean;
  scannedRequestNote: string;
  sendRecipientError: string;
  sendAmountError: string;
  recipientResolutionStatus: 'idle' | 'checking' | 'resolved' | 'unsupported';
  resolvedSendAddress: string | null;
  resolvedArcHandle: string | null;
  isResolvingArcName: boolean;
  isEstimatingGasFee: boolean;
  gasFeeEstimate: string | null;
  gasFeeEstimateError: string | null;
  txState: 'idle' | 'pending' | 'confirming' | 'success' | 'error';
  txHash: string | null;
  txConfirmationTimedOut: boolean;
  txErrorDetail: string | null;
  error: string | null;
  contacts: Contact[];
  contactTargetAddress: string | null;
  contactLabelDraft: string;
  onChangeContactLabelDraft: (value: string) => void;
  onSaveCurrentContact: () => void;
  onClose: () => void;
  onChangeAsset: (key: string) => void;
  onChangeAddress: (value: string) => void;
  onSelectContact: (address: string) => void;
  onCheckArcName: () => void;
  onChangeAmount: (value: string) => void;
  onClearAmountError: () => void;
  onReview: () => void;
  onSend: () => void;
};

export const SendModal = memo(function SendModal({
  activeChainKey,
  nativeSymbol,
  sendAssets,
  sendAssetKey,
  selectedSendAsset,
  sendAddress,
  sendAmount,
  sendTarget,
  sendReview,
  scannedRequestNote,
  sendRecipientError,
  sendAmountError,
  recipientResolutionStatus,
  resolvedSendAddress,
  resolvedArcHandle,
  isResolvingArcName,
  isEstimatingGasFee,
  gasFeeEstimate,
  gasFeeEstimateError,
  txState,
  txHash,
  txConfirmationTimedOut,
  txErrorDetail,
  error,
  contacts,
  contactTargetAddress,
  contactLabelDraft,
  onChangeContactLabelDraft,
  onSaveCurrentContact,
  onClose,
  onChangeAsset,
  onChangeAddress,
  onSelectContact,
  onCheckArcName,
  onChangeAmount,
  onClearAmountError,
  onReview,
  onSend,
}: SendModalProps) {
  const [showFullRecipient, setShowFullRecipient] = useState(false);
  const [showContactPicker, setShowContactPicker] = useState(false);
  const [showContactLabelInput, setShowContactLabelInput] = useState(false);

  const explorerUrl = getExplorerUrlForChain(activeChainKey);

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D]/95 px-4">
      <div className="w-full max-w-md rounded-xl surface-with-border p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-semibold">Send</h3>
          <button
            onClick={() => {
              setShowFullRecipient(false);
              setShowContactPicker(false);
              setShowContactLabelInput(false);
              onClose();
            }}
            className="text-sm text-[#A1A1AA]"
          >
            Close
          </button>
        </div>
        <div className="mt-6 space-y-4">
          {sendReview ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-white/[0.06] bg-[#16171C] p-4">
                <div className="flex items-center justify-between text-sm text-[#A1A1AA]">
                  <span>Asset</span>
                  <span className="text-[#F5F3FF]">{selectedSendAsset.symbol}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm text-[#A1A1AA]">
                  <span>Amount</span>
                  <div className="text-right">
                    <span className="text-[#F5F3FF]">
                      {sendAmount} {selectedSendAsset.symbol}
                    </span>
                    {(() => {
                      const usdValue = getAssetUsdValue(selectedSendAsset.symbol, sendAmount);
                      return usdValue !== null ? (
                        <span className="ml-2 text-xs text-[#71717A]">
                          ≈ ${formatDisplayBalance(usdValue)}
                        </span>
                      ) : null;
                    })()}
                  </div>
                </div>
                {(() => {
                  const recipientValue = String(sendTarget ?? '');
                  const longEnough = recipientValue.length > 14;
                  const recipientDisplay =
                    showFullRecipient || !longEnough
                      ? recipientValue
                      : `${recipientValue.slice(0, 10)}…${recipientValue.slice(-4)}`;
                  return (
                    <div className="mt-3 flex items-center justify-between text-sm text-[#A1A1AA]">
                      <span>Recipient</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[#F5F3FF] font-mono text-xs">{recipientDisplay}</span>
                        {longEnough ? (
                          <button
                            type="button"
                            onClick={() => setShowFullRecipient((prev) => !prev)}
                            className="text-[10px] font-medium text-[#C2885B] hover:text-[#F5F3FF] underline decoration-[#C2885B]/30"
                          >
                            {showFullRecipient ? 'Hide' : 'Show'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })()}
                <div className="mt-3 flex items-center justify-between text-sm text-[#A1A1AA]">
                  <span>Network Fee</span>
                  {isEstimatingGasFee ? (
                    <span className="flex items-center gap-1.5 text-xs text-[#71717A]">
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      Estimating…
                    </span>
                  ) : gasFeeEstimate !== null ? (
                    <div className="text-right">
                      <span className="text-[#F5F3FF]">
                        {gasFeeEstimate} {nativeSymbol}
                      </span>
                      {(() => {
                        const feeUsd = getAssetUsdValue(nativeSymbol, gasFeeEstimate);
                        return feeUsd !== null ? (
                          <span className="ml-2 text-xs text-[#71717A]">
                            ≈ ${formatDisplayBalance(feeUsd)}
                          </span>
                        ) : null;
                      })()}
                    </div>
                  ) : (
                    <span className="text-xs text-[#71717A]">
                      {gasFeeEstimateError ?? 'Fee unavailable — you can still send'}
                    </span>
                  )}
                </div>
                {(() => {
                  const feeSummary = buildFeeSummary({
                    sentAmount: sendAmount,
                    sentSymbol: selectedSendAsset.symbol,
                    estimatedFeeUsdc: gasFeeEstimate,
                  });
                  return feeSummary.showTotal && feeSummary.total !== null ? (
                    <div className="mt-3 flex items-center justify-between pt-3 text-sm">
                      <span className="font-medium text-[#F5F3FF]">Total</span>
                      <span className="font-medium text-[#F5F3FF]">{feeSummary.total} USDC</span>
                    </div>
                  ) : null;
                })()}
                {isResolvingArcName ? (
                  <div className="mt-3 rounded-xl border border-[#C2885B]/30 bg-[#0B0C11] p-3 text-sm text-[#C2885B]">
                    Resolving ArcName handle…
                  </div>
                ) : null}
              </div>

              <button
                onClick={onSend}
                disabled={txState === 'pending' || isResolvingArcName}
                className="w-full rounded-2xl bg-[#C2885B] px-4 py-3 font-medium text-white transition hover:bg-[#C27750] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {txState === 'pending' ? 'Sending…' : 'Send Now'}
              </button>
            </div>
          ) : (
            <>
              <AssetSelector
                id="send-asset"
                label="Asset"
                assets={sendAssets}
                value={sendAssetKey}
                onChange={onChangeAsset}
              />

              {scannedRequestNote ? (
                <div className="rounded-2xl border border-[#C2885B]/30 bg-[#0B0C11] p-3 text-sm text-[#C2885B]">
                  <p className="subhead text-[#A1A1AA]">Requested</p>
                  <p className="mt-2 break-words text-[#F5F3FF]">{scannedRequestNote}</p>
                </div>
              ) : null}

              <label className="block text-sm text-[#A1A1AA]">
                <span className="mb-2 block">Recipient</span>
                <div className="relative mt-2">
                  <div
                    className={`flex items-center gap-2 rounded-[14px] border bg-[#0B0C11] px-3 py-2 transition-fast ${sendRecipientError ? 'border-red-500/60' : 'border-white/[0.06] focus-within:border-[#C2885B]/30'}`}
                  >
                    <input
                      value={sendAddress}
                      onChange={(e) => {
                        setShowFullRecipient(false);
                        setShowContactLabelInput(false);
                        setShowContactPicker(false);
                        onChangeAddress(e.target.value);
                      }}
                      className="w-full bg-transparent text-sm text-[#F5F3FF] outline-none"
                      placeholder="0x... or name.arc"
                    />
                    <button
                      type="button"
                      onClick={() => setShowContactPicker((current) => !current)}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.06] bg-[#111216] text-[#A1A1AA] transition hover:border-[#C2885B]/40 hover:text-[#F5F3FF]"
                      aria-label="Open contacts"
                    >
                      <Users className="h-4 w-4" />
                    </button>
                    {recipientResolutionStatus === 'resolved' ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500/70" />
                    ) : null}
                    {recipientResolutionStatus === 'idle' && contactTargetAddress ? (
                      <button
                        type="button"
                        onClick={() => setShowContactLabelInput((current) => !current)}
                        className="rounded-full border border-white/[0.06] bg-[#111216] px-2.5 py-1 text-[11px] font-medium text-[#F5F3FF] transition hover:border-[#C2885B]/40"
                      >
                        Save
                      </button>
                    ) : null}
                    {looksLikeArcNameHandle(sendAddress) && recipientResolutionStatus !== 'resolved' ? (
                      <button
                        type="button"
                        onClick={onCheckArcName}
                        disabled={isResolvingArcName || recipientResolutionStatus === 'checking'}
                        className="rounded-full border border-[#C2885B]/40 bg-[#111216] px-2.5 py-1 text-[11px] font-medium text-[#C2885B] transition hover:border-[#C2885B]/40 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {recipientResolutionStatus === 'checking' ? 'Checking…' : 'Check'}
                      </button>
                    ) : null}
                  </div>

                  {showContactPicker ? (
                    <div className="mt-2 rounded-2xl border border-white/[0.06] bg-[#111216] p-2">
                      {contacts.length === 0 ? (
                        <div className="rounded-xl border border-white/[0.06] bg-[#16171C] px-3 py-3 text-xs text-[#A1A1AA]">
                          No saved contacts yet.
                        </div>
                      ) : (
                        <div className="max-h-48 space-y-2 overflow-y-auto">
                          {contacts.map((contact) => (
                            <button
                              key={contact.id}
                              type="button"
                              onClick={() => {
                                setShowContactPicker(false);
                                onSelectContact(contact.address);
                              }}
                              className="flex w-full items-center gap-2 rounded-xl border border-white/[0.06] bg-[#16171C] px-3 py-2 text-left transition hover:border-[#C2885B]/40"
                            >
                              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#C2885B]/15 text-[10px] font-semibold text-[#C2885B]">
                                {formatContactLabel(contact)
                                  .split(/\s+/)
                                  .filter(Boolean)
                                  .slice(0, 2)
                                  .map((part) => part[0]?.toUpperCase() ?? '')
                                  .join('') || contact.address.slice(2, 4).toUpperCase()}
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-xs font-medium text-[#F5F3FF]">
                                  {formatContactLabel(contact)}
                                </p>
                                <p className="truncate text-[11px] text-[#A1A1AA]">{contact.address}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>

                {showContactLabelInput && contactTargetAddress ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      value={contactLabelDraft}
                      onChange={(e) => onChangeContactLabelDraft(e.target.value.slice(0, 40))}
                      className="w-full rounded-xl border border-white/[0.06] bg-[#0B0C11] px-3 py-2 text-sm text-[#F5F3FF] outline-none"
                      placeholder="Optional label"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setShowContactLabelInput(false);
                        onSaveCurrentContact();
                      }}
                      className="rounded-xl bg-[#C2885B] px-3 py-2 text-xs font-medium text-white"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowContactLabelInput(false);
                        onChangeContactLabelDraft('');
                      }}
                      className="text-xs text-[#A1A1AA]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : null}

                {sendRecipientError ? (
                  <p className="mt-2 text-xs text-rose-500/70">{sendRecipientError}</p>
                ) : null}
                {recipientResolutionStatus === 'resolved' && resolvedArcHandle ? (
                  <div className="mt-3 border-l-2 border-[#C2885B] pl-3">
                    <p className="arc-reveal font-display text-[28px] leading-[1.15] tracking-[-0.03em] text-[#F5F3FF]">
                      {resolvedArcHandle}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#71717A]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#C2885B]" />
                      <span className="tabular-nums">
                        {resolvedSendAddress
                          ? `${resolvedSendAddress.slice(0, 10)}…${resolvedSendAddress.slice(-6)}`
                          : 'Resolved'}
                      </span>
                    </p>
                  </div>
                ) : null}
                {recipientResolutionStatus === 'unsupported' ? (
                  <p className="mt-2 text-xs text-[#A1A1AA]">
                    This name isn&apos;t resolvable yet: enter a 0x address instead.
                  </p>
                ) : null}
                {isResolvingArcName ? (
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#C2885B]/30 bg-[#0B0C11] px-3 py-1 text-[11px] text-[#C2885B]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#C2885B]" />
                    Resolving ArcName handle…
                  </div>
                ) : null}
              </label>

              <label className="block text-sm text-[#A1A1AA]">
                Amount
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0B0C11] px-3 py-3">
                  <input
                    value={sendAmount}
                    onChange={(e) => onChangeAmount(e.target.value)}
                    className="w-full bg-transparent text-sm text-[#F5F3FF] outline-none"
                    placeholder="0.10"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onChangeAmount(selectedSendAsset.balance);
                      onClearAmountError();
                    }}
                    disabled={txState === 'pending'}
                    className="rounded-full border border-white/[0.06] bg-[#16171C] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition-fast hover:border-[#C2885B]/30 hover:text-[#F5F3FF]"
                  >
                    Max
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-[#A1A1AA]">
                  <span>
                    Available: {formatDisplayBalance(selectedSendAsset.balance)} {selectedSendAsset.symbol}
                  </span>
                </div>
                <div className="mt-2 flex gap-2">
                  {AMOUNT_PERCENTAGES.map((percent) => (
                    <button
                      key={percent}
                      type="button"
                      onClick={() => {
                        const bal = parseFloat(selectedSendAsset.balance);
                        onChangeAmount(
                          formatAmountForInput(
                            bal * (percent / 100),
                            selectedSendAsset.decimals ?? getAssetDecimals(selectedSendAsset.symbol),
                          ),
                        );
                        onClearAmountError();
                      }}
                      disabled={txState === 'pending'}
                      className="flex-1 rounded-full border border-white/[0.06] bg-[#16171C] px-2.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-fast hover:border-[#C2885B]/30 hover:text-[#F5F3FF]"
                    >
                      {percent}%
                    </button>
                  ))}
                </div>
                {sendAmountError ? <p className="mt-2 text-xs text-rose-500/70">{sendAmountError}</p> : null}
              </label>

              <button
                onClick={onReview}
                disabled={txState === 'pending' || isResolvingArcName}
                className="w-full rounded-2xl bg-[#C2885B] px-4 py-3 font-medium text-white transition hover:bg-[#C27750] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {txState === 'pending' ? 'Confirming…' : 'Confirm payment'}
              </button>
            </>
          )}

          {txState === 'confirming' && txHash ? (
            <div className="rounded-2xl border border-[#C2885B]/40 bg-[#C2885B]/10 p-3 text-sm text-[#C2885B]">
              <div className="flex items-center gap-2">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                <p>{txConfirmationTimedOut ? 'Still confirming — check the explorer' : 'Confirming on-chain…'}</p>
              </div>
              <a
                href={`${explorerUrl}/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-2 text-[#C2885B]"
              >
                View on explorer <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          ) : null}
          {txState === 'success' && txHash ? (
            <div className="rounded-2xl border border-emerald-700/40 bg-emerald-500/10 p-3 text-sm text-emerald-300">
              <p>Transaction confirmed on-chain.</p>
              <a
                href={`${explorerUrl}/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-2 text-emerald-200"
              >
                View on explorer <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          ) : null}
          {txState === 'error' ? (
            <div className="rounded-2xl border border-red-700/40 bg-red-500/10 p-3 text-sm text-red-300">
              <p>{txErrorDetail ?? error ?? 'Transaction failed.'}</p>
              {txHash ? (
                <a
                  href={`${explorerUrl}/tx/${txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-2 text-red-200"
                >
                  View on explorer <ExternalLink className="h-4 w-4" />
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
});

export default SendModal;
