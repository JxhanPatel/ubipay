import { memo, useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink, LoaderCircle, Users } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import { getChainConfig } from '../../config/chains';
import AssetSelector from '../dashboard/AssetSelector';
import { formatAmountForInput, formatDisplayBalance, getAssetDecimals, getAssetUsdValue } from '../../features/balance/balance';
import { buildFeeSummary } from '../../features/gas/gasEstimate';
import { type Contact, filterContacts } from '../../features/contacts/contacts';
import { ContactRow } from '../../features/contacts/ContactRow';
import { getExplorerUrlForChain, looksLikeArcNameHandle } from '../../features/app/utils';
import type { AssetOption } from '../../features/app/assets';

const AMOUNT_PERCENTAGES = [25, 50, 75] as const;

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
  onBack: () => void;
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
  onBack,
  onSend,
}: SendModalProps) {
  const [showFullRecipient, setShowFullRecipient] = useState(false);
  const [showContactPicker, setShowContactPicker] = useState(false);
  const [showContactLabelInput, setShowContactLabelInput] = useState(false);
  const [contactQuery, setContactQuery] = useState('');

  const filteredPickerContacts = filterContacts(contacts, contactQuery);
  const typedRecipient = sendAddress.trim();
  const recipientSuggestions = (
    typedRecipient.length > 0
    && !showContactPicker
    && recipientResolutionStatus === 'idle'
    && !/^0x[a-fA-F0-9]{40}$/.test(typedRecipient)
  )
    ? filterContacts(contacts, typedRecipient)
      .filter((contact) => contact.address.toLowerCase() !== typedRecipient.toLowerCase())
      .slice(0, 4)
    : [];

  const successUnnamedContact = txState === 'success' && sendTarget
    ? contacts.find((contact) => contact.address.toLowerCase() === sendTarget.toLowerCase())
    : undefined;
  const needsContactName = Boolean(successUnnamedContact && !String(successUnnamedContact.label ?? '').trim());

  const explorerUrl = getExplorerUrlForChain(activeChainKey);
  const chainName = getChainConfig(activeChainKey)?.name ?? activeChainKey;
  const amountInputRef = useRef<HTMLInputElement>(null);
  const wasReviewRef = useRef(sendReview);
  useEffect(() => {
    // Returning from review (Back) lands focus back on the amount field.
    if (wasReviewRef.current && !sendReview) amountInputRef.current?.focus();
    wasReviewRef.current = sendReview;
  }, [sendReview]);
  const handleClose = () => {
    setShowFullRecipient(false);
    setShowContactPicker(false);
    setShowContactLabelInput(false);
    onClose();
  };

  return (
    <Sheet open onClose={handleClose} title="Send" dismissible={txState !== 'pending'}>
        <div className="space-y-4">
          {sendReview ? (
            <div className="space-y-4">
              <div className="rounded-[var(--radius-card)] border border-white/[0.06] bg-[color:var(--raised)] p-4">
                <div className="flex items-center justify-between text-sm text-[color:var(--ink-2)]">
                  <span>Asset</span>
                  <span className="text-[color:var(--ink)]">{selectedSendAsset.symbol}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm text-[color:var(--ink-2)]">
                  <span>Network</span>
                  <span className="text-[color:var(--ink)]">{chainName}</span>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm text-[color:var(--ink-2)]">
                  <span>Amount</span>
                  <div className="text-right">
                    <span className="text-[color:var(--ink)]">
                      {sendAmount} {selectedSendAsset.symbol}
                    </span>
                    {(() => {
                      const usdValue = getAssetUsdValue(selectedSendAsset.symbol, sendAmount);
                      return usdValue !== null ? (
                        <span className="ml-2 text-xs text-[color:var(--ink-2)]">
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
                    <div className="mt-3 flex items-center justify-between text-sm text-[color:var(--ink-2)]">
                      <span>Recipient</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[color:var(--ink)] font-mono text-xs">{recipientDisplay}</span> {/* taste-skill-ignore: recipient address is an ID/code context */}
                        {longEnough ? (
                          <button
                            type="button"
                            onClick={() => setShowFullRecipient((prev) => !prev)}
                            className="text-[10px] font-medium text-[color:var(--accent)] hover:text-[color:var(--ink)] underline decoration-[color:var(--accent)]/30"
                          >
                            {showFullRecipient ? 'Hide' : 'Show'}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })()}
                <div className="mt-3 flex items-center justify-between text-sm text-[color:var(--ink-2)]">
                  <span>Network Fee</span>
                  {isEstimatingGasFee ? (
                    <span className="flex items-center gap-1.5 text-xs text-[color:var(--ink-2)]">
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      Estimating…
                    </span>
                  ) : gasFeeEstimate !== null ? (
                    <div className="text-right">
                      <span className="text-[color:var(--ink)]">
                        {gasFeeEstimate} {nativeSymbol}
                      </span>
                      {(() => {
                        const feeUsd = getAssetUsdValue(nativeSymbol, gasFeeEstimate);
                        return feeUsd !== null ? (
                          <span className="ml-2 text-xs text-[color:var(--ink-2)]">
                            ≈ ${formatDisplayBalance(feeUsd)}
                          </span>
                        ) : null;
                      })()}
                    </div>
                  ) : (
                    <span className="text-xs text-[color:var(--ink-2)]">
                      {gasFeeEstimateError ?? 'Fee unavailable — you can still send'}
                    </span>
                  )}
                </div>
                {(() => {
                  const feeSummary = buildFeeSummary({
                    sentAmount: sendAmount,
                    sentSymbol: selectedSendAsset.symbol,
                    estimatedFeeUsdc: gasFeeEstimate,
                    nativeSymbol,
                  });
                  return feeSummary.showTotal && feeSummary.total !== null ? (
                    <div className="mt-3 flex items-center justify-between pt-3 text-sm">
                      <span className="font-medium text-[color:var(--ink)]">Total</span>
                      <span className="font-medium text-[color:var(--ink)]">{feeSummary.total} {nativeSymbol}</span>
                    </div>
                  ) : null;
                })()}
                {isResolvingArcName ? (
                  <div className="mt-3 rounded-[var(--radius-control)] border border-[color:var(--accent)]/30 bg-[color:var(--input)] p-3 text-sm text-[color:var(--accent)]">
                    Resolving ArcName handle…
                  </div>
                ) : null}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onBack}
                  disabled={txState === 'pending'}
                  className="focus-ring press-effect flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-3 text-sm font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </button>
                <button
                  type="button"
                  onClick={onSend}
                  disabled={txState === 'pending' || isResolvingArcName}
                  className="focus-ring press-effect flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[color:var(--accent)] px-4 py-3 font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {txState === 'pending' ? (
                    <>
                      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Sending…
                    </>
                  ) : 'Send'}
                </button>
              </div>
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
                <div className="rounded-[var(--radius-card)] border border-[color:var(--accent)]/30 bg-[color:var(--input)] p-3 text-sm text-[color:var(--accent)]">
                  <p className="subhead text-[color:var(--ink-2)]">Requested</p>
                  <p className="mt-2 break-words text-[color:var(--ink)]">{scannedRequestNote}</p>
                </div>
              ) : null}

              <div className="block text-sm text-[color:var(--ink-2)]">
                <label htmlFor="send-recipient" className="mb-2 block">Recipient</label>
                <div className="relative mt-2">
                  <div
                    className={`flex items-center gap-2 rounded-[var(--radius-control)] border bg-[color:var(--input)] px-3 py-2 transition-colors ${sendRecipientError ? 'border-[color:var(--negative)]/60' : 'border-white/10 focus-within:border-[color:var(--accent)]/50'}`}
                  >
                    <input
                      id="send-recipient"
                      name="recipient"
                      type="text"
                      autoComplete="off"
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-invalid={sendRecipientError ? true : undefined}
                      aria-describedby={sendRecipientError ? 'send-recipient-error' : undefined}
                      value={sendAddress}
                      onChange={(e) => {
                        setShowFullRecipient(false);
                        setShowContactLabelInput(false);
                        setShowContactPicker(false);
                        setContactQuery('');
                        onChangeAddress(e.target.value);
                      }}
                      className="min-w-0 flex-1 bg-transparent text-sm text-[color:var(--ink)] outline-none"
                      placeholder="0x… or name.arc"
                    />
                    <button
                      type="button"
                      onClick={() => setShowContactPicker((current) => !current)}
                      className="focus-ring -my-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[color:var(--surface)] text-[color:var(--ink-2)] transition-colors hover:border-[color:var(--accent)]/40 hover:text-[color:var(--ink)]"
                      aria-label="Open contacts"
                      aria-expanded={showContactPicker}
                    >
                      <Users className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {recipientResolutionStatus === 'resolved' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[color:var(--positive)]" aria-hidden="true" />
                    ) : null}
                    {recipientResolutionStatus === 'idle' && contactTargetAddress ? (
                      <button
                        type="button"
                        onClick={() => setShowContactLabelInput((current) => !current)}
                        className="focus-ring -my-1 min-h-11 shrink-0 rounded-full border border-white/10 bg-[color:var(--surface)] px-3 py-2 text-[11px] font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40"
                      >
                        Save
                      </button>
                    ) : null}
                    {looksLikeArcNameHandle(sendAddress) && recipientResolutionStatus !== 'resolved' ? (
                      <button
                        type="button"
                        onClick={onCheckArcName}
                        disabled={isResolvingArcName || recipientResolutionStatus === 'checking'}
                        className="focus-ring -my-1 min-h-11 shrink-0 rounded-full border border-[color:var(--accent)]/40 bg-[color:var(--surface)] px-3 py-2 text-[11px] font-medium text-[color:var(--accent)] transition-colors hover:border-[color:var(--accent)]/40 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {recipientResolutionStatus === 'checking' ? 'Checking…' : 'Check'}
                      </button>
                    ) : null}
                  </div>

                  {showContactPicker ? (
                    <div className="mt-2 rounded-[var(--radius-card)] bg-[color:var(--surface)] p-2">
                      {contacts.length === 0 ? (
                        <div className="px-3 py-2">
                          <p className="text-[13px] text-[color:var(--ink-2)]">
                            No contacts yet.
                            {contactTargetAddress
                              ? ' Save the address typed above:'
                              : ' Type a valid address above to save it here.'}
                          </p>
                          {contactTargetAddress ? (
                            <button
                              type="button"
                              onClick={() => {
                                setShowContactPicker(false);
                                setShowContactLabelInput(true);
                              }}
                              className="focus-ring press-effect mt-2 min-h-11 rounded-full bg-[color:var(--accent)] px-4 text-xs font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)]"
                            >
                              Save this address
                            </button>
                          ) : null}
                        </div>
                      ) : (
                        <>
                          <label htmlFor="send-contact-search" className="sr-only">Search contacts</label>
                          <input
                            id="send-contact-search"
                            name="contactSearch"
                            type="search"
                            autoComplete="off"
                            autoCapitalize="off"
                            autoCorrect="off"
                            spellCheck={false}
                            value={contactQuery}
                            onChange={(e) => setContactQuery(e.target.value)}
                            placeholder="Search contacts"
                            className="mb-1 min-h-11 w-full rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--input)] px-3 py-2 text-sm text-[color:var(--ink)] outline-none transition-colors placeholder:text-[color:var(--ink-3)] focus-visible:border-[color:var(--accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
                          />
                          {filteredPickerContacts.length === 0 ? (
                            <p className="px-3 py-3 text-[13px] text-[color:var(--ink-2)]">
                              No contacts match “{contactQuery.trim()}”.
                            </p>
                          ) : (
                            <div className="max-h-48 overflow-y-auto flex flex-col gap-1">
                              {filteredPickerContacts.map((contact) => (
                                <ContactRow
                                  key={contact.id}
                                  contact={contact}
                                  compact
                                  onSelect={(contactAddress) => {
                                    setShowContactPicker(false);
                                    setContactQuery('');
                                    onSelectContact(contactAddress);
                                  }}
                                />
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ) : null}

                  {recipientSuggestions.length > 0 ? (
                    <div className="mt-2 rounded-[var(--radius-card)] bg-[color:var(--surface)] p-2" role="group" aria-label="Suggested contacts">
                      <p className="px-3 pb-1 pt-1 text-[11px] font-medium text-[color:var(--ink-3)]">
                        Contacts
                      </p>
                      <div className="flex flex-col gap-1">
                        {recipientSuggestions.map((contact) => (
                          <ContactRow
                            key={contact.id}
                            contact={contact}
                            compact
                            onSelect={(contactAddress) => {
                              setShowContactPicker(false);
                              setContactQuery('');
                              onSelectContact(contactAddress);
                            }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>

                {showContactLabelInput && contactTargetAddress ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      aria-label="Contact label"
                      name="contactLabel"
                      autoComplete="off"
                      value={contactLabelDraft}
                      onChange={(e) => onChangeContactLabelDraft(e.target.value.slice(0, 40))}
                      className="min-h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--input)] px-3 py-2 text-sm text-[color:var(--ink)] outline-none transition-colors focus-visible:border-[color:var(--accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
                      placeholder="Optional label"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setShowContactLabelInput(false);
                        onSaveCurrentContact();
                      }}
                      className="focus-ring press-effect min-h-11 shrink-0 rounded-full bg-[color:var(--accent)] px-4 py-2 text-xs font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)]"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowContactLabelInput(false);
                        onChangeContactLabelDraft('');
                      }}
                      className="focus-ring min-h-11 shrink-0 px-2 text-xs text-[color:var(--ink-2)]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : null}

                {sendRecipientError ? (
                  <p id="send-recipient-error" role="alert" className="mt-2 text-xs text-[color:var(--negative)]">{sendRecipientError}</p>
                ) : null}
                {recipientResolutionStatus === 'resolved' && resolvedArcHandle ? (
                  <div className="mt-3 border-l-2 border-[color:var(--accent)] pl-3">
                    <p className="arc-reveal font-display text-[28px] leading-[1.15] tracking-[-0.03em] text-[color:var(--ink)]">
                      {resolvedArcHandle}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[color:var(--ink-2)]">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[color:var(--accent)]" />
                      <span className="tabular-nums">
                        {resolvedSendAddress
                          ? `${resolvedSendAddress.slice(0, 10)}…${resolvedSendAddress.slice(-6)}`
                          : 'Resolved'}
                      </span>
                    </p>
                  </div>
                ) : null}
                {recipientResolutionStatus === 'unsupported' ? (
                  <p className="mt-2 text-xs text-[color:var(--ink-2)]">
                    This name isn&apos;t resolvable yet: enter a 0x address instead.
                  </p>
                ) : null}
                {isResolvingArcName ? (
                  <div className="mt-2 inline-flex items-center gap-2 rounded-full border border-[color:var(--accent)]/30 bg-[color:var(--input)] px-3 py-1 text-[11px] text-[color:var(--accent)]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[color:var(--accent)]" />{/* taste-skill-ignore: transient loading indicator, not a resting attention loop */}
                    Resolving ArcName handle…
                  </div>
                ) : null}
              </div>

              <div className="block text-sm text-[color:var(--ink-2)]">
                <label htmlFor="send-amount">Amount</label>
                <div className={`mt-2 flex items-center gap-2 rounded-[var(--radius-control)] border bg-[color:var(--input)] px-3 py-3 transition-colors ${sendAmountError ? 'border-[color:var(--negative)]/60' : 'border-white/10 focus-within:border-[color:var(--accent)]/50'}`}>
                  <input
                    ref={amountInputRef}
                    id="send-amount"
                    name="amount"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={sendAmountError ? true : undefined}
                    aria-describedby={sendAmountError ? 'send-amount-error' : undefined}
                    value={sendAmount}
                    onChange={(e) => onChangeAmount(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-sm text-[color:var(--ink)] outline-none"
                    placeholder="0.00"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onChangeAmount(selectedSendAsset.balance);
                      onClearAmountError();
                    }}
                    disabled={txState === 'pending'}
                    className="focus-ring min-h-9 shrink-0 rounded-full border border-white/10 bg-[color:var(--raised)] px-3 py-1 text-[11px] font-medium text-[color:var(--ink-2)] transition-colors hover:border-[color:var(--accent)]/30 hover:text-[color:var(--ink)]"
                  >
                    Max
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-xs text-[color:var(--ink-2)]">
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
                      className="focus-ring min-h-11 flex-1 rounded-full border border-white/10 bg-[color:var(--raised)] px-2.5 py-1.5 text-xs font-medium text-[color:var(--ink-2)] transition-colors hover:border-[color:var(--accent)]/30 hover:text-[color:var(--ink)]"
                    >
                      {percent}%
                    </button>
                  ))}
                </div>
                {sendAmountError ? <p id="send-amount-error" role="alert" className="mt-2 text-xs text-[color:var(--negative)]">{sendAmountError}</p> : null}
              </div>

              <button
                type="button"
                onClick={onReview}
                disabled={txState === 'pending' || isResolvingArcName}
                className="focus-ring press-effect flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[color:var(--accent)] px-4 py-3 font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-70"
              >
                {txState === 'pending' ? 'Confirming…' : 'Review payment'}
              </button>
            </>
          )}

          {txState === 'confirming' && txHash ? (
            <div className="rounded-[var(--radius-card)] border border-[color:var(--accent)]/40 bg-[color:var(--accent)]/10 p-3 text-sm text-[color:var(--accent)]">
              <div className="flex items-center gap-2">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                <p>{txConfirmationTimedOut ? 'Still confirming — check the explorer' : 'Confirming on-chain…'}</p>
              </div>
              <a
                href={`${explorerUrl}/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-2 text-[color:var(--accent)]"
              >
                View on explorer <ExternalLink className="h-4 w-4" />
              </a>
            </div>
          ) : null}
          {txState === 'success' && txHash ? (
            <div role="status" className="rounded-[var(--radius-card)] border border-[color:var(--positive)]/40 bg-[color:var(--positive)]/10 p-3 text-sm text-[color:var(--positive)]">
              <p>Transaction confirmed on-chain.</p>
              {needsContactName ? (
                <form
                  className="mt-3 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveCurrentContact();
                  }}
                >
                  <input
                    aria-label="Name this contact"
                    name="successContactLabel"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={40}
                    value={contactLabelDraft}
                    onChange={(e) => onChangeContactLabelDraft(e.target.value.slice(0, 40))}
                    placeholder="Name this contact (optional)"
                    className="min-h-11 w-full min-w-0 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--input)] px-3 py-2 text-sm text-[color:var(--ink)] outline-none transition-colors placeholder:text-[color:var(--ink-3)] focus-visible:border-[color:var(--accent)]/50 focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
                  />
                  <button
                    type="submit"
                    className="focus-ring press-effect min-h-11 shrink-0 rounded-full bg-[color:var(--accent)] px-4 py-2 text-xs font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)]"
                  >
                    Save name
                  </button>
                </form>
              ) : null}
              <a
                href={`${explorerUrl}/tx/${txHash}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-2 text-[color:var(--positive)] underline"
              >
                View on explorer <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          ) : null}
          {txState === 'error' ? (
            <div role="alert" className="rounded-[var(--radius-card)] border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/10 p-3 text-sm text-[color:var(--negative)]">
              <p>{txErrorDetail ?? error ?? 'Transaction failed.'}</p>
              {txHash ? (
                <a
                  href={`${explorerUrl}/tx/${txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-2 text-[color:var(--negative)] underline"
                >
                  View on explorer <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          ) : null}
        </div>
    </Sheet>
  );
});

export default SendModal;
