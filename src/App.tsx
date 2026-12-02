import { Suspense, lazy, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ethers } from 'ethers';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Copy,
  Lock,
  QrCode,
  RefreshCcw,
  Send,
} from 'lucide-react';
import type { BrowserQRCodeReader } from '@zxing/browser';
import logoUrl from './assets/logo.png';
import {
  buildRequestLink,
  filterNonZeroAssetBalances,
  formatDisplayBalance,
  getAssetDecimals,
  getAssetUsdValue,
  isStableUsdPegged,
  parseNativeBalance,
  parseTokenBalances,
} from './features/balance/balance';
import { formatGasFeeUsdc } from './features/gas/gasEstimate';
import {
  type Contact,
  getContacts,
  removeContact,
  saveContact,
} from './features/contacts/contacts';
import { resolveArcName, resolveArcNameReverse } from './lib/arcName';
import {
  decryptPrivateKey,
  encryptPrivateKey,
  getVaultFromStorage,
  parseVaultPayload,
  removeSeedVaultFromStorage,
  removeVaultFromStorage,
  serializeVaultPayload,
  setVaultInStorage,
} from './lib/pinVault';
import {
  decryptWallet,
  encryptWallet,
  getKeystoreFromStorage,
  hasLegacyKey,
  removeKeystoreFromStorage,
  setKeystoreInStorage,
  STORAGE_KEY_LEGACY,
} from './lib/walletStorage';
import {
  ADD_ACCOUNT_UNAVAILABLE_MESSAGES,
  addDerivedAccount,
  clearSessionSeed,
  getActiveAccountIndex,
  getAddAccountUnavailableReason,
  getKeystoreForAccount,
  getSessionSeed,
  getStoredAccountsMeta,
  loadSessionSeedFromVault,
  migrateLegacyKeystoreToIndexZero,
  persistSeedVault,
  removeAccount,
  removeAllAccountData,
  renameAccount,
  saveAccountsMeta,
  setActiveAccountIndex,
  setKeystoreForAccount,
  setSessionSeed,
  type AccountMeta,
} from './features/accounts/accounts';
import { getChainConfig, getExplorerUrl, formatTxExplorerUrl, getTokenAddress } from './config/chains';
import { cancelFetch, isLatestRefresh, resetNativeAssetPlaceholder } from './utils/fetchUtils';
import { PasscodePad } from './components/dashboard/PasscodePad';
import { AccountMenu } from './components/dashboard/AccountMenu';
import { HoldingsList } from './components/dashboard/HoldingsList';
import { RecentActivityWidget } from './components/dashboard/RecentActivityWidget';
import { BottomNavigation } from './components/layout/BottomNavigation';
import {
  ARC_CHAIN_ID,
  ARC_EXPLORER_API_URL,
  ARC_RPC_URL,
  NATIVE_VALUE_DECIMALS,
  isValidPrivateKey,
  looksLikeArcNameHandle,
  parseScanPayload,
  parseWalletInput,
  type ArcWallet,
} from './features/app/utils';
import type {
  AppScreenState,
  AssetOption,
  BarcodeDetectorCtor,
} from './features/app/assets';
import {
  fetchTransactionHistory,
  type TransactionHistoryItem,
} from './features/app/transactionHistory';
import {
  buildSendTransactionPlan,
  createOptimisticSendUpdate,
  mergeFetchedTransactions,
  reconcileOptimisticTransaction,
  type OptimisticBalanceSnapshot,
  type OptimisticSendUpdate,
  type SendAssetPlan,
  type SendableAssetEntry,
} from './features/app/optimisticSend';

// Re-export pure helpers and types for existing unit tests
export {
  buildSendTransactionPlan,
  decrementDisplayedBalance,
  applyOptimisticAssetDecrement,
  createOptimisticSendUpdate,
  reconcileOptimisticTransaction,
  mergeFetchedTransactions,
  type SendAssetPlan,
  type SendableAssetEntry,
  type OptimisticBalanceSnapshot,
  type OptimisticSendUpdate,
} from './features/app/optimisticSend';
export { fetchTransactionHistory, type TransactionHistoryItem } from './features/app/transactionHistory';
export { ERC20_TRANSFER_ABI, parseScanPayload } from './features/app/utils';

// Lazy-loaded heavy components and modals (bundle-dynamic-imports)
const NetworkSwitcher = lazy(() => import('./components/ui/NetworkSwitcher'));
const Swap = lazy(() => import('./components/Swap'));
const SetupScreen = lazy(() => import('./components/modals/SetupScreen'));
const MnemonicReveal = lazy(() => import('./components/modals/MnemonicReveal'));
const AssetDetailModal = lazy(() => import('./components/modals/AssetDetailModal'));
const TransactionHistoryModal = lazy(() => import('./components/dashboard/TransactionHistoryModal'));
const SettingsModal = lazy(() => import('./components/dashboard/SettingsModal'));
const ReceiveModal = lazy(() => import('./components/modals/ReceiveModal'));
const RequestModal = lazy(() => import('./components/modals/RequestModal'));
const ScannerModal = lazy(() => import('./components/modals/ScannerModal'));
const ContactsModal = lazy(() => import('./components/modals/ContactsModal'));
const SendModal = lazy(() => import('./components/modals/SendModal'));



function App() {
  const [privateKey, setPrivateKey] = useState<string | null>(null);
  const [wallet, setWallet] = useState<ArcWallet | null>(null);
  const [balance, setBalance] = useState<string>('0');
  const [isLoading, setIsLoading] = useState(false);
  const [importInput, setImportInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showReceive, setShowReceive] = useState(false);
  const [showSend, setShowSend] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSwap, setShowSwap] = useState(false);
  const [showContacts, setShowContacts] = useState(false);

  const getStoredActiveChain = (): 'arc-testnet' | 'aevum-testnet' => {
    try {
      if (typeof window !== 'undefined') {
        const stored = localStorage.getItem('arc_wallet_active_chain_key');
        if (stored && stored in { 'arc-testnet': true, 'aevum-testnet': true }) {
          return stored as 'arc-testnet' | 'aevum-testnet';
        }
      }
    } catch {
      // ignore
    }
    return 'arc-testnet';
  };

  const [activeChainKey, setActiveChain] = useState<'arc-testnet' | 'aevum-testnet'>(
    () => getStoredActiveChain()
  );
  const [contacts, setContacts] = useState<Contact[]>(() => getContacts());
  const [transactions, setTransactions] = useState<TransactionHistoryItem[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [sendAddress, setSendAddress] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const defaultChainConfigForSend = getChainConfig(activeChainKey ?? 'arc-testnet');
  const defaultNativeSymbolForSend = defaultChainConfigForSend?.nativeCurrency?.symbol ?? 'USDC';
  const [sendAssetKey, setSendAssetKey] = useState(`native-${defaultNativeSymbolForSend.toLowerCase()}`);
  const [sendReview, setSendReview] = useState(false);
  const [gasFeeEstimate, setGasFeeEstimate] = useState<string | null>(null);
  const [isEstimatingGasFee, setIsEstimatingGasFee] = useState(false);
  const [gasFeeEstimateError, setGasFeeEstimateError] = useState<string | null>(null);
  const [selectedAssetDetail, setSelectedAssetDetail] = useState<string | null>(null);
  const [sendRecipientError, setSendRecipientError] = useState('');
  const [recipientResolutionStatus, setRecipientResolutionStatus] = useState<'idle' | 'checking' | 'resolved' | 'unsupported'>('idle');
  const [sendAmountError, setSendAmountError] = useState('');
  const activeChainConfig = getChainConfig(activeChainKey ?? 'arc-testnet');
  const nativeSymbol = activeChainConfig?.nativeCurrency?.symbol ?? 'USDC';
  const [requestAssetKey, setRequestAssetKey] = useState(`native-${nativeSymbol.toLowerCase()}`);
  const [requestAmount, setRequestAmount] = useState('');
  const [requestNote, setRequestNote] = useState('');
  const [requestAmountError, setRequestAmountError] = useState('');
  const [requestLinkCopied, setRequestLinkCopied] = useState(false);
  const [txState, setTxState] = useState<'idle' | 'pending' | 'confirming' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txConfirmationTimedOut, setTxConfirmationTimedOut] = useState(false);
  const [txErrorDetail, setTxErrorDetail] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const defaultChainConfig = getChainConfig('arc-testnet');
  const defaultNativeSymbol = defaultChainConfig?.nativeCurrency?.symbol ?? 'USDC';
  const defaultNativeDecimals = defaultChainConfig?.nativeCurrency?.decimals ?? 18;
  const [assetBalances, setAssetBalances] = useState<Array<{ key: string; symbol: string; balance: string; decimals: number }>>([
    { key: `native-${defaultNativeSymbol.toLowerCase()}`, symbol: defaultNativeSymbol, balance, decimals: defaultNativeDecimals },
  ]);
  const [tokenAssets, setTokenAssets] = useState<Array<{ key: string; symbol: string; balance: string; decimals: number }>>([]);
  const [resolvedSendAddress, setResolvedSendAddress] = useState<string | null>(null);
  const [resolvedArcHandle, setResolvedArcHandle] = useState<string | null>(null);
  const [isResolvingArcName, setIsResolvingArcName] = useState(false);
  const [scannerError, setScannerError] = useState<string | null>(null);
  const [scannerSuccess, setScannerSuccess] = useState(false);
  const [scannedRequestNote, setScannedRequestNote] = useState('');
  const [contactLabelDraft, setContactLabelDraft] = useState('');
  const [addContactInput, setAddContactInput] = useState('');
  const [addContactLabel, setAddContactLabel] = useState('');
  const [addContactStatus, setAddContactStatus] = useState<'idle' | 'resolving'>('idle');
  const [addContactError, setAddContactError] = useState<string | null>(null);

  // Account management state
  const [accounts, setAccounts] = useState<AccountMeta[]>(() => getStoredAccountsMeta());
  const [activeAccountIndex, setActiveAccountIndexState] = useState<number>(getActiveAccountIndex());
  // Whether an unlocked session currently holds the decrypted mnemonic in
  // memory (module-level variable inside src/accounts.ts — deliberately NOT
  // React state, so the plaintext seed never appears in state inspectors).
  // Only this boolean flag is mirrored into React for rendering.
  const [hasSessionSeed, setHasSessionSeed] = useState<boolean>(() => getSessionSeed() !== null);
  // Why "Add Account" is unavailable when hasSessionSeed is false. Two distinct
  // states: raw-private-key wallets can never derive more accounts, while
  // pre-fix seed-phrase wallets get a one-time "re-import once" migration ask.
  const [addAccountHint, setAddAccountHint] = useState<string | null>(null);
  const [isAddingAccount, setIsAddingAccount] = useState(false);
  const [addAccountError, setAddAccountError] = useState<string | null>(null);

  // Wallet security / screen-flow state
  const [appState, setAppState] = useState<AppScreenState>(() => {
    // A valid encrypted vault under `arc_wallet_pk` means a wallet exists on
    // this device — start locked and require the PIN. A leftover plaintext
    // value from before the vault existed is NOT a valid vault and falls
    // through to the create/import screen instead of crashing.
    if (parseVaultPayload(getVaultFromStorage() ?? '')) {
      return 'unlock'; /* taste-skill-ignore: PIN-vault security state */
    }
    if (getKeystoreForAccount(getActiveAccountIndex()) ?? getKeystoreFromStorage()) {
      return 'unlock'; /* taste-skill-ignore: PIN-vault security state */
    }
    return 'setup';
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [pendingPrivateKey, setPendingPrivateKey] = useState<string | null>(null);
  const [pendingWallet, setPendingWallet] = useState<ArcWallet | null>(null);

  // Close account menu when clicking outside
  useEffect(() => {
    if (!showAccountMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setShowAccountMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showAccountMenu]);

  // Seed phrase reveal state
  const [pendingMnemonic, setPendingMnemonic] = useState<string | null>(null);
  const [showMnemonicReveal, setShowMnemonicReveal] = useState(false);
  const [hasConfirmedMnemonicSave, setHasConfirmedMnemonicSave] = useState(false);
  // Holds the mnemonic captured during create/import until the wallet is finalized,
  // at which point it is encrypted into `arc_wallet_seed_vault` AND held in
  // in-memory session storage (see src/accounts.ts). In-memory only.
  const [pendingSessionSeed, setPendingSessionSeed] = useState<string | null>(null);

  // Monotonic refresh generation used to discard stale async responses from
  // superseded account / network switches. Only the response matching the
  // latest generation may commit balance / holdings state.
  const refreshGenerationRef = useRef(0);

  // Holds the AbortControllers of the most recent refresh so superseded
  // requests can be cancelled immediately when a new switch starts.
  const lastAbortRef = useRef<{ native?: AbortController; token?: AbortController } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scannerStreamRef = useRef<MediaStream | null>(null);
  const scannerLoopRef = useRef<number | null>(null);
  const fallbackReaderRef = useRef<BrowserQRCodeReader | null>(null);
  // Holds the PIN captured at unlock/create/import time for the lifetime of the
  // unlocked session. Lets keystore writes (e.g. Add Account) reuse the same PIN
  // without ever re-prompting the user. Cleared on lock/logout.
  const sessionPinRef = useRef<string>('');

  const provider = useMemo(() => {
    const activeChainConfig = getChainConfig(activeChainKey ?? 'arc-testnet');
    const rpcUrls = activeChainConfig?.rpcUrls;
    const chainId = activeChainConfig?.chainId ?? ARC_CHAIN_ID;
    // Pin the provider to the active chain so sends are never detected as being
    // on the wrong network (e.g. after an Arc -> Aevum network switch).
    return rpcUrls && rpcUrls.length > 0
      ? new ethers.JsonRpcProvider(rpcUrls[0], chainId, { staticNetwork: true })
      : new ethers.JsonRpcProvider(ARC_RPC_URL, ARC_CHAIN_ID, { staticNetwork: true });
  }, [activeChainKey]);

  // Keep the wallet bound to the provider of the currently active chain.
  // The provider is recreated when the user switches networks (e.g. Arc -> Aevum),
  // but the stored wallet keeps the provider it was originally unlocked with.
  // Without rebinding, all subsequent sends would broadcast on the wrong chain.
  useEffect(() => {
    if (!wallet) return;
    if (wallet.provider === provider) return;
    setWallet(wallet.connect(provider));
  }, [provider, wallet]);

  // .arc identity for the active wallet — reverse-resolved once on unlock, then
  // used as the live hero element on the dashboard (large serif handle reveal).
  const [arcIdentity, setArcIdentity] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const resolveIdentity = async () => {
      if (!wallet) return;
      try {
        const handle = await resolveArcNameReverse(wallet.address, provider);
        if (mounted) setArcIdentity(handle ?? null);
      } catch {
        if (mounted) setArcIdentity(null);
      }
    };
    resolveIdentity();
    return () => {
      mounted = false;
    };
  }, [wallet, provider]);

  const refreshBalance = async (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    generation?: number,
  ) => {
    const targetWallet = currentWallet ?? wallet;
    if (!targetWallet) return;

    try {
      // Fetch both native balance and token balances in parallel.
      // An explicit chain key is always used so this refresh never reads a
      // stale `activeChainKey` closure value from a just-completed switch.
      const resolvedChainKey = chainKeyOverride ?? activeChainKey;
      const activeChainConfig = getChainConfig(resolvedChainKey);
      const explorerApiUrl = activeChainConfig?.apiUrl ?? ARC_EXPLORER_API_URL;
      const address = targetWallet.address;

      // AbortControllers for this refresh so a newer switch can cancel stale
      // in-flight requests before they overwrite the current wallet's state.
      const nativeCtrl = new AbortController();
      const tokenCtrl = new AbortController();

      // Cancel any in-flight requests for this target.
      const prevNative = lastAbortRef.current?.native ?? null;
      const prevToken = lastAbortRef.current?.token ?? null;
      cancelFetch(prevNative);
      cancelFetch(prevToken);
      lastAbortRef.current = { native: nativeCtrl, token: tokenCtrl };

      // Reset state to placeholders BEFORE any network request so the previous
      // account / chain balance is never shown while the refresh is in flight.
      setBalance('0');
      setTokenAssets([]);
      setAssetBalances([
        resetNativeAssetPlaceholder(
          activeChainConfig?.nativeCurrency?.symbol ?? 'USDC',
          activeChainConfig?.nativeCurrency?.decimals ?? 18,
        ),
      ]);
      setError(null);
      setIsLoading(true);

      const [nativeResponse, tokenResponse] = await Promise.all([
        fetch(`${explorerApiUrl}/addresses/${address}`, { signal: nativeCtrl.signal }),
        fetch(`${explorerApiUrl}/addresses/${address}/token-balances`, { signal: tokenCtrl.signal }),
      ]);

      if (!nativeResponse.ok) {
        throw new Error(`Unable to fetch native balance from ${activeChainConfig?.name ?? 'chain'} explorer.`);
      }
      if (!tokenResponse.ok) {
        throw new Error(`Unable to fetch token balances from ${activeChainConfig?.name ?? 'chain'} explorer.`);
      }

      const nativePayload = await nativeResponse.json();
      const tokenPayload = await tokenResponse.json();

      // Parse native balance (18 decimals, native gas token).
      // The native currency symbol is chain-aware: USDC on Arc, tQDAY on Aevum.
      const nativeSymbol = activeChainConfig?.nativeCurrency?.symbol ?? 'USDC';
      const nativeBalance = parseNativeBalance(nativePayload, address);
      const nativeBalanceFormatted = nativeBalance?.coinBalanceFormatted ?? '0';

      // Parse token balances (ERC-20 tokens)
      const tokenBalances = parseTokenBalances(tokenPayload, address);

      // Normalize token balances to AssetBalance format
      const normalizedAssets = tokenBalances
        .filter((balance) => Number(balance.balanceFormatted) > 0)
        .map((balance) => ({
          key: balance.tokenAddress,
          symbol: balance.symbol,
          balance: balance.balanceFormatted,
          decimals: balance.decimals,
        }));

      // Combine native currency with token assets for asset balances display
      // Native currency should be first since it's the primary balance
      const nativeDecimals = activeChainConfig?.nativeCurrency?.decimals ?? 18;
      const assetBalancesWithNative = [
        {
          key: `native-${nativeSymbol.toLowerCase()}`,
          symbol: nativeSymbol,
          balance: nativeBalanceFormatted,
          decimals: nativeDecimals,
        },
        ...normalizedAssets.filter((asset) => asset.symbol !== nativeSymbol),
      ];

      // Discard results from a superseded refresh (a newer account / network
      // switch already started) so an out-of-order response can never
      // overwrite the current wallet's balances.
      if (generation !== undefined && !isLatestRefresh(generation, refreshGenerationRef.current)) {
        return;
      }

      // Set the primary balance to native USDC (coin_balance)
      // This is what funds sends and pays gas
      setBalance(nativeBalanceFormatted);

      // Store token assets separately
      setTokenAssets(normalizedAssets);

      setAssetBalances(assetBalancesWithNative);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch balance.');
    } finally {
      setIsLoading(false);
    }
  };

  const refreshTransactionHistory = async (
    currentWallet?: ArcWallet | null,
    chainKeyOverride?: string,
    generation?: number,
  ) => {
    const targetWallet = currentWallet ?? wallet;
    if (!targetWallet) return;
    setIsHistoryLoading(true);
    setHistoryError(null);

    try {
      const resolvedChainKey = chainKeyOverride ?? activeChainKey;
      const nextTransactions = await fetchTransactionHistory(targetWallet.address, resolvedChainKey);
      // Discard results from a superseded refresh (a newer account / chain
      // switch whose response arrives after this one) so stale history from a
      // previous account can never land on top of the current one.
      if (generation !== undefined && !isLatestRefresh(generation, refreshGenerationRef.current)) {
        return;
      }
      // Merge (not replace): any still-'confirming' optimistic item whose hash
      // has not shown up on-chain yet stays pinned at the top; once the
      // explorer returns the real record for a hash it wins, so we never end
      // up with two entries for the same hash.
      setTransactions((current) => mergeFetchedTransactions(current, nextTransactions));
    } catch (err) {
      if (generation !== undefined && !isLatestRefresh(generation, refreshGenerationRef.current)) {
        return;
      }
      setHistoryError(err instanceof Error ? err.message : 'Unable to fetch transaction history.');
      // Keep in-flight optimistic items so a transient explorer failure does
      // not make a pending send vanish from history.
      setTransactions((current) => current.filter((tx) => tx.status === 'confirming'));
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const refreshWalletData = async (currentWallet?: ArcWallet | null, chainKeyOverride?: string) => {
    const targetWallet = currentWallet ?? wallet;
    if (!targetWallet) return;

    // Keep only pending sends; drop stale history from the previous account / chain
    // so that switching accounts or networks does not inherit the old account's
    // transactions. Non-confirming items are cleared; confirming items survive
    // (they will be repopulated by the new fetch or re-optimistically set on send).
    setTransactions((current) => current.filter((tx) => tx.status === 'confirming'));

    // Mark this refresh as the latest generation so only its results commit.
    const generation = ++refreshGenerationRef.current;

    const resolvedChainKey = chainKeyOverride ?? activeChainKey;
    try {
      await Promise.all([
        refreshBalance(targetWallet, resolvedChainKey, generation),
        refreshTransactionHistory(targetWallet, resolvedChainKey, generation),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh wallet data.');
    }
  };

  // Handle wallet unlock with PIN. The AES-GCM vault payload stored under
  // `arc_wallet_pk` is the primary source of truth for the active account;
  // the ethers keystore path remains as a fallback for devices whose data
  // predates the vault.
  const handleUnlock = async (pin: string) => {
    setIsProcessing(true);
    setPasscodeError(null);

    try {
      const vaultRaw = getVaultFromStorage();
      const vaultPayload = vaultRaw ? parseVaultPayload(vaultRaw) : null;

      let decryptedWallet: ethers.Wallet;
      if (vaultPayload) {
        const privateKeyValue = await decryptPrivateKey(vaultPayload, pin);
        decryptedWallet = new ethers.Wallet(privateKeyValue);
      } else {
        const activeIndex = getActiveAccountIndex();
        const keystore = getKeystoreForAccount(activeIndex) ?? getKeystoreFromStorage();
        if (!keystore) {
          throw new Error('Keystore not found');
        }

        decryptedWallet = await decryptWallet(keystore, pin);
      }

      const connectedWallet = decryptedWallet.connect(provider);
      // The PIN has now been proven correct. Decrypt the seed vault (if present)
      // into in-memory session storage so HD accounts can be derived later
      // without re-prompting. Wallets without a seed vault (raw-private-key
      // imports, or pre-fix wallets awaiting one-time re-import) leave the
      // session seed unset — Add Account then explains which case applies.
      const sessionMnemonic = await loadSessionSeedFromVault(pin);
      setHasSessionSeed(sessionMnemonic !== null);
      const unavailableReason = sessionMnemonic ? null : getAddAccountUnavailableReason();
      setAddAccountHint(unavailableReason ? ADD_ACCOUNT_UNAVAILABLE_MESSAGES[unavailableReason] : null);
      // Remember the PIN for this unlocked session so later keystore writes
      // (Add Account) can reuse it without re-prompting.
      sessionPinRef.current = pin;
      setWallet(connectedWallet);
      setAppState('dashboard');
      setPasscodeError(null);
      void refreshWalletData(connectedWallet);

      // One-time migration: if the legacy single-account keystore exists but no
      // per-index keystore for account 0 has been written yet, backfill it so that
      // switchAccount works for index 0.
      const legacyKeystore = getKeystoreFromStorage();
      if (legacyKeystore && !getKeystoreForAccount(0)) {
        migrateLegacyKeystoreToIndexZero(legacyKeystore, connectedWallet.address);
        setAccounts(getStoredAccountsMeta());
      }
    } catch {
      // Never reveal whether the PIN was wrong vs. the stored data being
      // corrupted — both paths fail identically.
      setPasscodeError('Incorrect PIN. Try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle new wallet creation - show mnemonic first, then passcode
  const handleCreateWallet = async () => {
    setIsProcessing(true);
    setError(null);

    try {
      const created = ethers.Wallet.createRandom().connect(provider);

      // Extract mnemonic for new wallet creation
      const mnemonic = created.mnemonic?.phrase;
      if (mnemonic) {
        setPendingMnemonic(mnemonic);
        // Stash the phrase so it can be cached as the session seed once the
        // wallet is finalized (after the PIN step) — never written to storage.
        setPendingSessionSeed(mnemonic);
        setShowMnemonicReveal(true);
      }

      // Store the wallet temporarily in state, but don't set it yet.
      // We'll finalize after the user confirms the mnemonic and sets a PIN.
      setPendingPrivateKey(created.privateKey);
      setPendingWallet(created);
      setAppState('create-passcode');
    } catch {
      setError('Wallet creation failed');
    } finally {
      setIsProcessing(false);
    }
  };

// Fixed test seed phrase used by the "Try with a test wallet" button.
  const TEST_WALLET_SEED =
    'invest parade outside vanish twice wood picnic abandon jump rocket globe car';

  // Fill the import field with the test seed phrase (only when empty so we
  // never silently overwrite user-typed content) and trigger import. The
  // phrase is passed explicitly to avoid a stale-state race: React batches
  // the setState call, so reading importInput inside handleImportWallet
  // would still be empty on the first click.
  const handleTryTestWallet = () => {
    if (!importInput.trim()) {
      setImportInput(TEST_WALLET_SEED);
    }
    void handleImportWallet(TEST_WALLET_SEED);
  };

  // Handle import wallet with PIN. Accepts an optional `input` override so
  // callers can supply a value directly (avoids reading state before a
  // pending setState has flushed).
  const handleImportWallet = async (input?: string) => {
    const value = input ?? importInput;
    try {
      setIsLoading(true);
      setError(null);
      if (!isValidPrivateKey(value)) {
        throw new Error('Enter a valid 12/15/18/21/24-word seed phrase or a raw private key.');
      }
      const imported = parseWalletInput(value).connect(provider);
      const privateKeyValue = imported.privateKey;

      const importedMnemonic = (imported as { mnemonic?: { phrase?: string } }).mnemonic?.phrase;
      setPendingSessionSeed(typeof importedMnemonic === 'string' && importedMnemonic ? importedMnemonic : null);

      setPendingPrivateKey(privateKeyValue);
      setPendingWallet(imported);
      setAppState('create-passcode');
      setImportInput('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wallet import failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePasscodeComplete = async (pin: string) => {
    if (appState === 'unlock') {
      await handleUnlock(pin);
      return;
    }

    if (appState === 'create-passcode') {
      setPinDraft(pin);
      setPasscodeError(null);
      setAppState('confirm-passcode');
      return;
    }

    if (appState === 'confirm-passcode') {
      if (pin !== pinDraft) {
        setPasscodeError("Passcodes didn't match, try again");
        setPinDraft('');
        setAppState('create-passcode');
        return;
      }

      setIsProcessing(true);
      setPasscodeError(null);

      try {
        if (!pendingPrivateKey || !pendingWallet) throw new Error('No pending wallet');

        // Encrypt the private key into the PIN vault (AES-GCM via Web Crypto).
        // Only this ciphertext ever touches localStorage — never the plaintext key.
        const vaultPayload = await encryptPrivateKey(pendingPrivateKey, pin);
        setVaultInStorage(serializeVaultPayload(vaultPayload));

        const keystore = await encryptWallet(pendingPrivateKey, pin);
        setKeystoreInStorage(keystore);
        setKeystoreForAccount(0, keystore);

        // If this wallet came from a seed phrase, encrypt the mnemonic with the
        // same PIN-derived key and persist it under its own dedicated storage
        // key (`arc_wallet_seed_vault`) so future unlocks can restore HD
        // derivation. Raw-private-key wallets have no derivable seed — record
        // that on the account so Add Account can explain it distinctly.
        const walletSource = pendingSessionSeed ? 'seed' : 'private-key';
        if (pendingSessionSeed) {
          await persistSeedVault(pendingSessionSeed, pin);
          setSessionSeed(pendingSessionSeed);
          setHasSessionSeed(true);
          setAddAccountHint(null);
        } else {
          clearSessionSeed();
          setHasSessionSeed(false);
          setAddAccountHint(ADD_ACCOUNT_UNAVAILABLE_MESSAGES['private-key']);
        }

        saveAccountsMeta([
          { index: 0, label: 'Account 1', address: pendingWallet.address, source: walletSource },
        ]);
        setActiveAccountIndex(0);
        setAccounts(getStoredAccountsMeta());
        setActiveAccountIndexState(0);

        setWallet(pendingWallet);
        sessionPinRef.current = pin;
        setPendingSessionSeed(null);
        
        setPendingPrivateKey(null);
        setPendingWallet(null);
        setPinDraft('');
        setAppState('dashboard');
        
        setPendingMnemonic(null);
        setShowMnemonicReveal(false);
        
        setAppState('dashboard');
        void refreshWalletData(pendingWallet);
      } catch (err) {
        setPasscodeError('Wallet setup failed');
      } finally {
        setIsProcessing(false);
      }
    }
  };

  // Handle lock - preserve keystore, just clear state
  const handleLock = () => {
    setPrivateKey(null);
    setWallet(null);
    setBalance('0');
    setError(null);
    setShowReceive(false);
    setShowSend(false);
    setShowRequest(false);
    setShowHistory(false);
    setTransactions([]);
    setHistoryError(null);
    setTxHash(null);
    setTxState('idle');
    setAppState('unlock');
    setPasscodeError(null);
    setPendingMnemonic(null);
    // Drop the plaintext mnemonic from memory — it must not outlive the
    // unlocked session. The encrypted copy stays in `arc_wallet_seed_vault`.
    clearSessionSeed();
    setHasSessionSeed(false);
    setAddAccountHint(null);
    setPendingSessionSeed(null);
    sessionPinRef.current = '';
  };

  // --- Account management helpers ---
  const setActiveAccountIndexWithState = (index: number) => {
    setActiveAccountIndexState(index);
    setActiveAccountIndex(index);
  };

  // Adds a derived HD account using the in-memory session seed. No PIN prompt:
  // the wallet is already unlocked, so we reuse the same session lifetime as the
  // decrypted active wallet held in state. When no seed is available, surfaces
  // the reason-specific message (raw private key vs. one-time re-import).
  const handleAddAccount = async () => {
    if (!hasSessionSeed || isAddingAccount) {
      return;
    }

    setIsAddingAccount(true);
    setAddAccountError(null);

    try {
      const outcome = await addDerivedAccount(sessionPinRef.current);
      if (outcome.status === 'unavailable') {
        setAddAccountError(ADD_ACCOUNT_UNAVAILABLE_MESSAGES[outcome.reason]);
        return;
      }

      const { account: newAccount, privateKey } = outcome;

      // Keep the PIN vault in sync with the newly active account so the next
      // unlock restores this exact account.
      const vaultPayload = await encryptPrivateKey(privateKey, sessionPinRef.current);
      setVaultInStorage(serializeVaultPayload(vaultPayload));

      // Optimistic UI update — accounts list reflects the new entry immediately.
      setAccounts(getStoredAccountsMeta());
      setActiveAccountIndexWithState(newAccount.index);

      const connectedWallet = new ethers.Wallet(privateKey).connect(provider);
      setWallet(connectedWallet);
      void refreshWalletData(connectedWallet);
    } catch (err) {
      setAddAccountError(err instanceof Error ? err.message : 'Unable to add account.');
    } finally {
      setIsAddingAccount(false);
    }
  };

  // Switching accounts stays instant: keystores are already encrypted on disk and
  // the session is already unlocked, so no PIN or re-derivation is needed.
  const switchAccount = async (index: number) => {
    const keystore = getKeystoreForAccount(index);
    if (!keystore) {
      throw new Error('Keystore not found for this account');
    }

    const decrypted = await decryptWallet(keystore, sessionPinRef.current);
    const connectedWallet = decrypted.connect(provider);
    // Keep the PIN vault in sync with the newly active account so the next
    // unlock restores this exact account.
    const vaultPayload = await encryptPrivateKey(decrypted.privateKey, sessionPinRef.current);
    setVaultInStorage(serializeVaultPayload(vaultPayload));
    setWallet(connectedWallet);
    setActiveAccountIndexWithState(index);
    // Pass the currently active chain explicitly so this refresh never reads
    // a stale closure value from a just-completed network switch.
    void refreshWalletData(connectedWallet, activeChainKey);
  };

  const handleRenameAccount = (index: number, label: string) => {
    const trimmed = label.trim();
    if (!trimmed) return;
    const updated = renameAccount(index, trimmed);
    setAccounts(updated);
  };

  const handleSwitchAccountClick = (index: number) => {
    void switchAccount(index).catch(() => {
      if (index === 0) {
        setAddAccountError('Main account needs to be re-encrypted — re-enter your PIN to fix this.');
      } else {
        setAddAccountError('Unable to switch to this account.');
      }
    });
  };

  const handleRemoveAccountConfirm = (index: number) => {
    const result = removeAccount(index);
    if (!result) {
      return;
    }

    setAccounts(result.accounts);
    setActiveAccountIndexWithState(result.activeIndex);
    const nextKeystore = getKeystoreForAccount(result.activeIndex);
    if (nextKeystore && sessionPinRef.current) {
      void decryptWallet(nextKeystore, sessionPinRef.current)
        .then(async (decrypted) => {
          const connectedWallet = decrypted.connect(provider);
          // Keep the PIN vault in sync with the remaining active account.
          const vaultPayload = await encryptPrivateKey(decrypted.privateKey, sessionPinRef.current);
          setVaultInStorage(serializeVaultPayload(vaultPayload));
          setWallet(connectedWallet);
          void refreshWalletData(connectedWallet);
        })
        .catch(() => {
          setAddAccountError('Unable to load the remaining account.');
        });
    }
  };
  // --- End account management helpers ---




  const openSendModal = (scanDetails?: { recipient?: string; amount?: string; note?: string; presetAssetKey?: string }) => {
    const allAssets = [...tokenAssets, ...assetBalances];
    const presetKey = scanDetails?.presetAssetKey;
    const chainConfig = getChainConfig(activeChainKey);
    const defaultAsset = (presetKey ? allAssets.find((asset) => asset.key === presetKey) : null)
      ?? allAssets.find((asset) => asset.symbol === chainConfig?.nativeCurrency?.symbol)
      ?? allAssets.find((asset) => Number(asset.balance) > 0)
      ?? { key: `native-${chainConfig?.nativeCurrency?.symbol?.toLowerCase() ?? 'usdc'}`, symbol: chainConfig?.nativeCurrency?.symbol ?? 'USDC', balance: '0', decimals: chainConfig?.nativeCurrency?.decimals ?? 6 };

    setSendAssetKey(defaultAsset.key);
    setSendAddress(scanDetails?.recipient ?? '');
    setSendAmount(scanDetails?.amount ?? '');
    setScannedRequestNote(scanDetails?.note ?? '');
    setSendReview(false);
    setGasFeeEstimate(null);
    setIsEstimatingGasFee(false);
    setGasFeeEstimateError(null);
    setSendRecipientError('');
    setSendAmountError('');
    setResolvedSendAddress(null);
    setIsResolvingArcName(false);
    setTxState('idle');
    setTxHash(null);
    setShowSend(true);
  };

  const copyAddress = async () => {
    if (!wallet?.address) return;
    await navigator.clipboard.writeText(wallet.address);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1300);
  };

  const getContactTargetAddress = () => {
    const rawAddress = String(sendAddress ?? '').trim();
    if (resolvedSendAddress) {
      return resolvedSendAddress;
    }

    if (!/^0x[a-fA-F0-9]{40}$/.test(rawAddress)) {
      return null;
    }

    try {
      return ethers.getAddress(rawAddress);
    } catch {
      return null;
    }
  };

  const refreshContactsState = () => {
    setContacts(getContacts());
  };

  const handleSaveCurrentContact = () => {
    const targetAddress = getContactTargetAddress();
    if (!targetAddress) {
      return;
    }

    const nextContacts = saveContact(targetAddress, contactLabelDraft);
    setContacts(nextContacts);
    setContactLabelDraft('');
  };

  const handleAddContact = async () => {
    const input = addContactInput.trim();
    const label = addContactLabel.trim();

    if (!input) {
      setAddContactError('Enter a valid address or ArcName handle.');
      return;
    }

    if (addContactStatus === 'resolving') {
      return;
    }

    if (/^0x[a-fA-F0-9]{40}$/.test(input)) {
      try {
        const checksum = ethers.getAddress(input);
        const nextContacts = saveContact(checksum, label || undefined);
        setContacts(nextContacts);
        setAddContactInput('');
        setAddContactLabel('');
        setAddContactError(null);
        setAddContactStatus('idle');
      } catch {
        setAddContactError('Enter a valid 0x address.');
      }
      return;
    }

    if (!input.endsWith('.arc')) {
      setAddContactError('Enter a valid 0x address or a handle ending in .arc.');
      return;
    }

    setAddContactError(null);
    setAddContactStatus('resolving');

    try {
      const resolvedAddress = await resolveArcName(input, provider);
      const nextContacts = saveContact(resolvedAddress, label || undefined);
      setContacts(nextContacts);
      setAddContactInput('');
      setAddContactLabel('');
      setAddContactStatus('idle');
    } catch (err) {
      setAddContactError(err instanceof Error ? err.message : 'Unable to resolve ArcName handle.');
      setAddContactStatus('idle');
    }
  };

  const handleConfirmMnemonicSave = () => {
    setPendingMnemonic(null);
    setShowMnemonicReveal(false);
    setAppState('create-passcode');
    setPasscodeError(null);
  };

  const requestAssets: AssetOption[] = useMemo(() => {
    const chainConfig = getChainConfig(activeChainKey);
    const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
    const nativeDecimals = chainConfig?.nativeCurrency?.decimals ?? 18;
    const nativeUsdc = assetBalances.find((asset) => asset.symbol === nativeSymbol);
    const merged = nativeUsdc
      ? [nativeUsdc, ...tokenAssets.filter((t) => t.symbol !== nativeSymbol)]
      : tokenAssets;
    const filtered = filterNonZeroAssetBalances(merged, nativeSymbol);
    // Ensure we always have at least one asset (native) as fallback
    return filtered.length > 0 
      ? (filtered as unknown as AssetOption[]) 
      : [{ key: nativeSymbol.toLowerCase(), symbol: nativeSymbol, balance: '0', decimals: nativeDecimals }];
  }, [assetBalances, tokenAssets, activeChainKey]);

  const openRequestModal = () => {
    const chainConfig = getChainConfig(activeChainKey);
    const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
    const nativeDecimals = chainConfig?.nativeCurrency?.decimals ?? 18;
    const defaultAsset = requestAssets.find((asset) => asset.symbol === nativeSymbol)
      ?? requestAssets.find((asset) => Number(asset.balance) > 0)
      // Fallback to native currency even if balance is zero or assets haven't loaded yet
      ?? { key: `native-${nativeSymbol.toLowerCase()}`, symbol: nativeSymbol, balance: '0', decimals: nativeDecimals };

    setRequestAssetKey(defaultAsset.key);
    setRequestAmount('');
    setRequestNote('');
    setRequestAmountError('');
    setShowRequest(true);
  };

  const getRequestAmountError = (value: string, asset = selectedRequestAsset) => {
    const normalized = value.trim();
    if (!normalized) {
      return 'Enter an amount to request.';
    }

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

  const validateRequestAmount = (value: string) => {
    const error = getRequestAmountError(value, selectedRequestAsset);
    setRequestAmountError(error);
    return !error;
  };

  const sendAssets: AssetOption[] = useMemo(() => {
    const chainConfig = getChainConfig(activeChainKey);
    const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
    const nativeDecimals = chainConfig?.nativeCurrency?.decimals ?? 18;
    const nativeUsdc = assetBalances.find((asset) => asset.symbol === nativeSymbol);
    const merged = nativeUsdc
      ? [nativeUsdc, ...tokenAssets.filter((t) => t.symbol !== nativeSymbol)]
      : tokenAssets;
    const filtered = filterNonZeroAssetBalances(merged, nativeSymbol);
    return filtered.length > 0 
      ? (filtered as unknown as AssetOption[]) 
      : [{ key: nativeSymbol.toLowerCase(), symbol: nativeSymbol, balance: '0', decimals: nativeDecimals }];
  }, [assetBalances, tokenAssets, activeChainKey]);

  const selectedSendAsset = useMemo(() => {
    const chainConfig = getChainConfig(activeChainKey);
    const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
    return sendAssets.find((asset) => asset.key === sendAssetKey)
      ?? sendAssets.find((asset) => asset.symbol === nativeSymbol)
      ?? sendAssets[0]
      ?? { key: `native-${nativeSymbol.toLowerCase()}`, symbol: nativeSymbol, balance: '0', decimals: chainConfig?.nativeCurrency?.decimals ?? 6 };
  }, [sendAssetKey, sendAssets]);

  const selectedRequestAsset = useMemo(() => {
    const chainConfig = getChainConfig(activeChainKey);
    const nativeSymbol = chainConfig?.nativeCurrency?.symbol ?? 'USDC';
    return requestAssets.find((asset) => asset.key === requestAssetKey)
      ?? requestAssets.find((asset) => asset.symbol === nativeSymbol)
      ?? requestAssets[0]
      ?? { key: `native-${nativeSymbol.toLowerCase()}`, symbol: nativeSymbol, balance: '0', decimals: chainConfig?.nativeCurrency?.decimals ?? 6 };
  }, [requestAssetKey, requestAssets]);

  const selectedSendAssetDecimals = selectedSendAsset.decimals ?? 6;
  const selectedRequestAssetDecimals = selectedRequestAsset.decimals ?? 6;

  const stopScannerStream = () => {
    if (scannerLoopRef.current) {
      window.clearInterval(scannerLoopRef.current);
      scannerLoopRef.current = null;
    }

    if (scannerStreamRef.current) {
      scannerStreamRef.current.getTracks().forEach((track) => track.stop());
      scannerStreamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const handleScanPayload = (decodedValue: string) => {
    const parsedPayload = parseScanPayload(decodedValue);

    if (!parsedPayload) {
      setScannerError('This QR code isn\'t a valid ArcPay link');
      return;
    }

    if (parsedPayload.kind === 'address') {
      setScannerSuccess(true);
      window.setTimeout(() => {
        setShowScanner(false);
        setScannerError(null);
        setScannerSuccess(false);
        openSendModal({ recipient: parsedPayload.id });
      }, 700);
      return;
    }

    if (parsedPayload.kind === 'pay') {
      setScannerSuccess(true);
      window.setTimeout(() => {
        setShowScanner(false);
        setScannerError(null);
        setScannerSuccess(false);
        openSendModal({ recipient: parsedPayload.id });
      }, 700);
      return;
    }

    setScannerSuccess(true);
    window.setTimeout(() => {
      setShowScanner(false);
      setScannerError(null);
      setScannerSuccess(false);
      openSendModal({
        recipient: parsedPayload.id,
        amount: parsedPayload.amount,
        note: parsedPayload.note,
      });
    }, 700);
  };

  const requestLink = useMemo(() => {
    if (!wallet) {
      return '';
    }

    const amountError = getRequestAmountError(requestAmount, selectedRequestAsset);
    if (amountError) {
      return '';
    }

    return buildRequestLink(wallet.address, requestAmount, requestNote);
  }, [requestAmount, requestNote, selectedRequestAsset, wallet]);

  const sendTarget = resolvedSendAddress ?? sendAddress;

  const handleCheckArcName = async () => {
    const input = String(sendAddress ?? '').trim();
    if (!looksLikeArcNameHandle(input)) {
      return;
    }

    setRecipientResolutionStatus('checking');
    setIsResolvingArcName(true);

    try {
      const resolved = await resolveRecipientAddress(input);
      setResolvedSendAddress(resolved);
      setResolvedArcHandle(input);
      setRecipientResolutionStatus('resolved');
    } catch {
      setResolvedSendAddress(null);
      setResolvedArcHandle(null);
      setRecipientResolutionStatus('unsupported');
    } finally {
      setIsResolvingArcName(false);
    }
  };

  const resolveRecipientAddress = async (value: string) => {
    const input = String(value).trim();
    if (!input) {
      throw new Error('Enter a recipient address or ArcName handle.');
    }

    const looksLikeAddress = /^0x[a-fA-F0-9]{40}$/.test(input);
    if (looksLikeAddress) {
      const checksum = ethers.getAddress(input);
      setResolvedSendAddress(checksum);
      setResolvedArcHandle(null);
      setIsResolvingArcName(false);
      return checksum;
    }

    const normalizedLower = input.toLowerCase();
    if (!normalizedLower.endsWith('.arc')) {
      throw new Error('Enter a valid checksummed address or a handle ending in .arc.');
    }

    setIsResolvingArcName(true);
    try {
      const resolved = await resolveArcName(input, provider);
      setResolvedSendAddress(resolved);
      setResolvedArcHandle(input);
      return resolved;
    } catch (err) {
      setResolvedSendAddress(null);
      setResolvedArcHandle(null);
      throw err;
    } finally {
      setIsResolvingArcName(false);
    }
  };

  const validateSendRecipient = (value: string) => {
    const input = String(value).trim();
    if (!input) {
      setSendRecipientError('Enter a recipient address or ArcName handle.');
      setRecipientResolutionStatus('idle');
      return false;
    }

    const looksLikeAddress = /^0x[a-fA-F0-9]{40}$/.test(input);
    const looksLikeArcName = looksLikeArcNameHandle(input);

    if (looksLikeAddress) {
      const checksum = ethers.getAddress(input);
      setSendRecipientError('');
      setResolvedSendAddress(checksum);
      setRecipientResolutionStatus('idle');
      setIsResolvingArcName(false);
      return true;
    }

    if (looksLikeArcName) {
      setSendRecipientError('');
      setResolvedSendAddress(null);
      setRecipientResolutionStatus('idle');
      setIsResolvingArcName(false);
      return true;
    }

    setSendRecipientError('Enter a valid checksummed address or a handle ending in .arc.');
    setResolvedSendAddress(null);
    setRecipientResolutionStatus('idle');
    setIsResolvingArcName(false);
    return false;
  };

  const validateSendAmount = (value: string) => {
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
    if (!new RegExp(`^\\d+(\\.\\d{0,${maxDecimals}})?$`).test(normalized)) {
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

  const startScanner = async () => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setScannerError('Camera scanning is not supported in this browser.');
      return;
    }

    setScannerError(null);
    setScannerSuccess(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      scannerStreamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Wait for video to be ready before starting detection
      await new Promise<void>((resolve) => {
        const checkReady = () => {
          if (!videoRef.current) return;
          if (videoRef.current.readyState >= videoRef.current.HAVE_ENOUGH_DATA) {
            resolve();
          } else {
            requestAnimationFrame(checkReady);
          }
        };
        checkReady();
      });

      const BarcodeDetectorConstructor = (window as Window & typeof globalThis & {
        BarcodeDetector?: BarcodeDetectorCtor;
      }).BarcodeDetector;

      if (BarcodeDetectorConstructor) {
        const detector = new BarcodeDetectorConstructor({ formats: ['qr_code'] });
        scannerLoopRef.current = window.setInterval(async () => {
          if (!videoRef.current || !showScanner) {
            return;
          }

          try {
            const detected = await detector.detect(videoRef.current);
            const firstResult = detected[0]?.rawValue?.trim();
            if (firstResult) {
              window.clearInterval(scannerLoopRef.current ?? undefined);
              handleScanPayload(firstResult);
            }
          } catch {
            // Ignore frame detection errors and keep trying.
          }
        }, 700);
        return;
      }

      const { BrowserQRCodeReader } = await import('@zxing/browser');
      const reader = new BrowserQRCodeReader();
      fallbackReaderRef.current = reader;
      scannerLoopRef.current = window.setInterval(async () => {
        if (!videoRef.current || !showScanner) {
          return;
        }

        try {
          const result = await reader.decodeOnceFromVideoDevice(undefined, videoRef.current);
          // Robustly extract text: handle getText() returning string, null, or undefined
          const decoded = typeof result?.getText === 'function' ? result.getText() : null;
          const cleanedDecoded = decoded ? String(decoded).trim() : '';
          if (cleanedDecoded) {
            window.clearInterval(scannerLoopRef.current ?? undefined);
            handleScanPayload(cleanedDecoded);
          }
        } catch {
          // Ignore decode errors and keep trying.
        }
      }, 1000);
    } catch {
      setScannerError('Camera permission was denied or no camera is available.');
    }
  };

  useEffect(() => {
    if (showScanner) {
      void startScanner();
    } else {
      stopScannerStream();
    }

    return () => {
      stopScannerStream();
    };
  }, [showScanner]);

  const handleSendReview = async () => {
    const recipientValid = validateSendRecipient(sendAddress);
    const amountValid = validateSendAmount(sendAmount);
    if (!recipientValid || !amountValid || !wallet) {
      return;
    }

    try {
      const nextSendTarget = await resolveRecipientAddress(sendTarget);
      setResolvedSendAddress(nextSendTarget);
    } catch (err) {
      setSendRecipientError(err instanceof Error ? err.message : 'Unable to resolve ArcName handle.');
      return;
    }

    setSendReview(true);
    setTxState('idle');
    setError(null);

    // Kick off gas estimation asynchronously — do not block the review screen.
    estimateSendGasFee();
  };

  const estimateSendGasFee = async () => {
    if (!wallet) return;

    setGasFeeEstimate(null);
    setGasFeeEstimateError(null);
    setIsEstimatingGasFee(true);

    try {
      const resolvedRecipient = resolvedSendAddress ?? sendTarget;
      const plan = buildSendTransactionPlan(selectedSendAsset, resolvedRecipient, sendAmount, activeChainKey);

      let gasLimit: bigint;
      if (plan.kind === 'native') {
        gasLimit = await provider.estimateGas({
          from: wallet.address,
          to: plan.tx.to,
          value: plan.tx.value,
        });
      } else {
        const tokenContract = new ethers.Contract(plan.tokenAddress, plan.abi, wallet);
        gasLimit = await tokenContract.transfer.estimateGas(...plan.args);
      }

      const feeData = await provider.getFeeData();
      const gasPrice = feeData.gasPrice ?? feeData.maxFeePerGas;

      if (gasPrice === null || gasPrice === undefined) {
        setGasFeeEstimateError('Unable to retrieve gas price from the network.');
        return;
      }

      const formattedFee = formatGasFeeUsdc(gasLimit, gasPrice);
      setGasFeeEstimate(formattedFee);
    } catch (err) {
      setGasFeeEstimateError(
        err instanceof Error ? err.message : 'Gas estimation failed.',
      );
    } finally {
      setIsEstimatingGasFee(false);
    }
  };

  // Restores the exact pre-send balances captured before the optimistic
  // decrement — no recomputation, the snapshot values are reapplied verbatim.
  const rollbackOptimisticSend = (update: OptimisticSendUpdate) => {
    setBalance(update.snapshot.balance);
    setAssetBalances(update.snapshot.assetBalances);
    setTokenAssets(update.snapshot.tokenAssets);
  };

  const handleSend = async () => {
    if (!wallet) return;
    const amountValid = validateSendAmount(sendAmount);
    const recipientValid = validateSendRecipient(sendAddress);
    if (!amountValid || !recipientValid) {
      return;
    }

    setTxState('pending');
    setError(null);
    setTxHash(null);
    setTxConfirmationTimedOut(false);
    setTxErrorDetail(null);

    try {
      const resolvedRecipient = await resolveRecipientAddress(sendAddress);
      const plan = buildSendTransactionPlan(selectedSendAsset, resolvedRecipient, sendAmount, activeChainKey);

      let txHashValue: string;
      if (plan.kind === 'native') {
        const response = await wallet.sendTransaction(plan.tx);
        txHashValue = response.hash;
        setTxHash(txHashValue);
      } else {
        const tokenContract = new ethers.Contract(plan.tokenAddress, plan.abi, wallet);
        const response = await tokenContract.transfer(...plan.args);
        txHashValue = response.hash;
        setTxHash(txHashValue);
      }

      // --- Optimistic post-send updates ---
      // The moment we hold a hash, reflect the send in history and Holdings
      // instead of waiting for the next explorer poll to index it.
      const isNativeSend = plan.kind === 'native';
      // History items for native transfers use the 18-decimal basis the
      // explorer reports; ERC-20 transfers use the token's own decimals.
      const optimisticDecimals = isNativeSend
        ? NATIVE_VALUE_DECIMALS
        : selectedSendAsset.decimals ?? getAssetDecimals(selectedSendAsset.symbol);

      const sendOptimistic = createOptimisticSendUpdate({
        hash: txHashValue,
        from: wallet.address,
        to: resolvedRecipient,
        assetKey: selectedSendAsset.key,
        symbol: selectedSendAsset.symbol,
        amount: sendAmount.trim(),
        decimals: optimisticDecimals,
        balance,
        assetBalances,
        tokenAssets,
        chainKey: activeChainKey,
      });

      setTransactions((current) => [
        sendOptimistic.historyItem,
        ...current.filter((tx) => tx.hash.toLowerCase() !== txHashValue.toLowerCase()),
      ]);
      setAssetBalances(sendOptimistic.nextAssetBalances);
      setTokenAssets(sendOptimistic.nextTokenAssets);
      // Only native sends (plan.kind === 'native') deduct the hero balance;
      // ERC-20 sends only affect the specific token entry in Holdings.
      if (isNativeSend) {
        setBalance(sendOptimistic.nextBalance);
      }

      // Move to 'confirming' state immediately so UI shows hash + spinner
      setTxState('confirming');
      setSendReview(false);
      setGasFeeEstimate(null);
      setIsEstimatingGasFee(false);
      setGasFeeEstimateError(null);

      // Save contact in background
      setContacts((current) => {
        const isSaved = current.some((contact) => contact.address.toLowerCase() === resolvedRecipient.toLowerCase());
        return isSaved ? current : saveContact(resolvedRecipient);
      });

      // Poll for confirmation with 120s timeout
      const CONFIRMATION_TIMEOUT_MS = 120_000;
      let confirmationTimedOut = false;
      const timeoutId = window.setTimeout(() => {
        confirmationTimedOut = true;
        setTxConfirmationTimedOut(true);
      }, CONFIRMATION_TIMEOUT_MS);

      try {
        const receipt = await provider.waitForTransaction(txHashValue);
        window.clearTimeout(timeoutId);

        if (confirmationTimedOut) {
          // Timed out but we still got a receipt — check its status
          if (receipt?.status === 1) {
            setTxState('success');
            setTransactions((current) => reconcileOptimisticTransaction(current, txHashValue, 'ok'));
            void refreshTransactionHistory();
          } else if (receipt?.status === 0) {
            setTxState('error');
            setTxErrorDetail('Transaction reverted on-chain.');
            rollbackOptimisticSend(sendOptimistic);
            setTransactions((current) => reconcileOptimisticTransaction(current, txHashValue, 'error'));
            void refreshTransactionHistory();
          } else {
            // Receipt without clear status after timeout — leave in confirming with timed-out flag
            setTxState('confirming');
          }
        } else if (receipt?.status === 1) {
          setTxState('success');
          // Confirmed: flip the synthesized item to 'ok' right away; the
          // explorer fetch below then supersedes it with the real record
          // (real timestamp, confirmations, …) via hash dedupe.
          setTransactions((current) => reconcileOptimisticTransaction(current, txHashValue, 'ok'));
          void refreshTransactionHistory();
        } else if (receipt?.status === 0) {
          setTxState('error');
          setTxErrorDetail('Transaction reverted on-chain.');
          // Reverted: restore the exact pre-send balances captured before the
          // optimistic decrement, and keep the history entry visible as failed.
          rollbackOptimisticSend(sendOptimistic);
          setTransactions((current) => reconcileOptimisticTransaction(current, txHashValue, 'error'));
          void refreshTransactionHistory();
        } else {
          // No receipt or unknown status
          setTxState('confirming');
          setTxConfirmationTimedOut(true);
        }
      } catch (waitErr) {
        window.clearTimeout(timeoutId);
        // If waitForTransaction itself throws (e.g. network error), treat as timeout-like
        setTxState('confirming');
        setTxConfirmationTimedOut(true);
      }
    } catch (err) {
      setTxState('error');
      setTxErrorDetail(err instanceof Error ? err.message : 'Transaction failed.');
      setError(err instanceof Error ? err.message : 'Transaction failed.');
    }
  };

  const address = wallet?.address ?? '';
  const visibleAssets = useMemo(() => {
    const rawAssets = sendAssets.map((asset) => ({ ...asset, balance: formatDisplayBalance(asset.balance) }));
    return rawAssets;
  }, [sendAssets]);
  const totalPortfolioValue = useMemo(() => {
    return formatDisplayBalance(
      visibleAssets.reduce((total, asset) => {
        const value = getAssetUsdValue(asset.symbol, asset.balance);
        return total + (value ?? 0);
      }, 0),
    );
  }, [visibleAssets]);

  useEffect(() => {
    setAssetBalances((current) => {
      const hasNativeChange = current.some(
        (asset) => asset.key.startsWith('native-') && asset.balance !== balance,
      );
      if (!hasNativeChange) {
        return current;
      }
      return current.map((asset) =>
        asset.key.startsWith('native-') ? { ...asset, balance } : asset,
      );
    });
  }, [balance]);

  useEffect(() => {
    if (selectedAssetDetail && transactions.length === 0 && !isHistoryLoading) {
      void refreshTransactionHistory();
    }
  }, [selectedAssetDetail]);

  const handleCloseSendModal = useCallback(() => {
    setShowSend(false);
    setShowContacts(false);
    setContactLabelDraft('');
    setSendReview(false);
    setGasFeeEstimate(null);
    setIsEstimatingGasFee(false);
    setGasFeeEstimateError(null);
    setSendAmount('');
    setSendAddress('');
    setSendAmountError('');
    setSendRecipientError('');
    setRecipientResolutionStatus('idle');
    setResolvedSendAddress(null);
    setResolvedArcHandle(null);
    setScannedRequestNote('');
    setIsResolvingArcName(false);
  }, []);

  const handleCloseRequestModal = useCallback(() => {
    setShowRequest(false);
    setRequestAssetKey(`native-${(activeChainConfig?.nativeCurrency?.symbol ?? 'USDC').toLowerCase()}`);
    setRequestAmount('');
    setRequestNote('');
    setRequestAmountError('');
    setRequestLinkCopied(false);
  }, [activeChainConfig?.nativeCurrency?.symbol]);

  const handleRemoveWallet = useCallback(() => {
    removeAllAccountData();
    localStorage.removeItem(STORAGE_KEY_LEGACY);
    removeKeystoreFromStorage();
    removeVaultFromStorage();
    removeSeedVaultFromStorage();
    setPrivateKey(null);
    setWallet(null);
    setBalance('0');
    setError(null);
    setShowReceive(false);
    setShowSend(false);
    setShowRequest(false);
    setShowHistory(false);
    setShowSettings(false);
    setTransactions([]);
    setHistoryError(null);
    setTxHash(null);
    setTxState('idle');
    setAppState('setup');
    clearSessionSeed();
    setHasSessionSeed(false);
    setAddAccountHint(null);
    setPendingSessionSeed(null);
    sessionPinRef.current = '';
  }, []);

  if (appState === 'unlock') {
    return <PasscodePad mode="unlock" error={passcodeError} onComplete={handlePasscodeComplete} />;
  }

  if (appState === 'create-passcode') {
    return <PasscodePad mode="create" error={passcodeError} onComplete={handlePasscodeComplete} />;
  }

  if (appState === 'confirm-passcode') {
    return <PasscodePad mode="confirm" error={passcodeError} onComplete={handlePasscodeComplete} />;
  }

  // Mnemonic reveal screen - shown immediately after wallet creation
  if (showMnemonicReveal && pendingMnemonic) {
    return (
      <Suspense fallback={null}>
        <MnemonicReveal
          mnemonic={pendingMnemonic}
          hasConfirmedMnemonicSave={hasConfirmedMnemonicSave}
          onConfirmChange={setHasConfirmedMnemonicSave}
          onContinue={handleConfirmMnemonicSave}
        />
      </Suspense>
    );
  }

  // No wallet - show create/import screen
  if (appState === 'setup' && !wallet) {
    return (
      <Suspense fallback={null}>
        <SetupScreen
          isLoading={isLoading}
          isProcessing={isProcessing}
          importInput={importInput}
          setImportInput={setImportInput}
          error={error}
          onCreateWallet={handleCreateWallet}
          onImportWallet={() => handleImportWallet()}
          onTryTestWallet={handleTryTestWallet}
        />
      </Suspense>
    );
  }

  if (appState !== 'dashboard' && !wallet) return null;

  return (
    <div className="min-h-screen bg-[#0D0C10] text-[#F2F0EC] px-4 pt-3 pb-28 sm:px-6 lg:px-8">
      <div className="relative mx-auto flex max-w-md flex-col gap-3">
        {/* Header */}
        <header className="flex items-center justify-between py-1.5 px-2">
          <div className="flex items-center gap-2.5">
            <img src={logoUrl} alt="UbiPay" width={36} height={36} className="h-9 w-9 object-contain" />
            <div className="flex flex-col leading-tight flex">
              <span className="text-heading font-display font-bold text-[#F5F3FF] text-base sm:text-heading">UbiPay</span>
              <button
                type="button"
                onClick={() => setShowAccountMenu((prev) => !prev)}
                className="subhead text-[#71717A] hover:text-[#A1A1AA] transition-colors text-[11px] sm:text-xs truncate max-w-[120px]"
                aria-expanded={showAccountMenu}
                aria-label="Select account"
              >
                {accounts.find((a) => a.index === activeAccountIndex)?.label ?? 'Arc Network'}
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={copyAddress}
              className="group flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-[#0F1115] px-3 py-1.5 transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
              aria-label="Copy wallet address"
            >
              <span className="font-normal text-[11px] text-[#A1A1AA] transition-fast group-hover:text-[#F5F3FF]">
                {address.slice(0, 6)}…{address.slice(-4)}
              </span>
              <Copy key={copied ? 'pulse' : 'idle'} className={`h-3.5 w-3.5 text-[#71717A] transition-fast group-hover:text-[#A1A1AA] ${copied ? 'copy-pulse' : ''}`} />
            </button>
            <button
              onClick={handleLock}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0F1115] text-[#71717A] transition-fast hover:border-[#C2885B]/40 hover:text-[#F5F3FF]"
              aria-label="Lock wallet"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          </div>
        </header>

        {showAccountMenu ? (
          <AccountMenu
            menuRef={accountMenuRef}
            accounts={accounts}
            activeAccountIndex={activeAccountIndex}
            hasSessionSeed={hasSessionSeed}
            onClose={() => setShowAccountMenu(false)}
            onSwitchAccount={handleSwitchAccountClick}
            onAddAccount={() => void handleAddAccount()}
          />
        ) : null}

        {/* Total Balance — hero block, no card container */}
        <section className="px-2" aria-label="Total balance">
          {/* .arc identity reveal — large serif handle when resolved */}
          <div className="mb-0 min-h-[0.75rem]">
            {arcIdentity ? (
              <h1 className="arc-reveal text-display font-display font-medium text-[#F2F0EC] tabular-nums leading-[0.85] tracking-[-0.05em]">
                {arcIdentity}
              </h1>
            ) : null}
          </div>
          <div className="flex items-baseline justify-between gap-4 flex-wrap">
            <div>
              <p className="subhead text-[#8A8187] mb-2">Total Balance</p>
              <h2 className="balance-rise text-display font-display font-medium text-[#F2F0EC] tabular-nums leading-[0.9]">
                ${totalPortfolioValue}
              </h2>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Suspense fallback={null}>
                <NetworkSwitcher
                  activeChainKey={activeChainKey}
                  onSwitch={(chainId) => {
                    setActiveChain(chainId);
                    try {
                      if (typeof window !== 'undefined') {
                        localStorage.setItem('arc_wallet_active_chain_key', chainId);
                      }
                    } catch {
                      // ignore
                    }
                    void refreshWalletData(undefined, chainId);
                  }}
                />
              </Suspense>
              <button
                onClick={() => void refreshWalletData()}
                className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.06] bg-[#0F1115] transition-fast hover:border-[#C2885B]/40 hover:bg-[#C2885B]/[0.08]"
                aria-label="Refresh"
              >
                <RefreshCcw className="h-3.5 w-3.5 text-[#71717A] transition-fast group-hover:text-[#C2885B]" />
              </button>
            </div>
          </div>
        </section>

        {/* Quick Actions — Pill Action Dock */}
        <nav aria-label="Wallet actions" className="px-2">
          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center sm:justify-center sm:gap-2.5">
            {[
              { label: 'Send', icon: Send, action: () => openSendModal(), primary: true },
              { label: 'Receive', icon: QrCode, action: () => setShowReceive(true), primary: false },
              { label: 'Request', icon: ArrowUpRight, action: openRequestModal, primary: false },
              { label: 'Swap', icon: ArrowLeftRight, action: () => setShowSwap(true), primary: false },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={`press-effect transition-all rounded-xl py-3 px-4 flex items-center justify-center gap-2 text-sm font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2885B]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08090D] ${
                  item.primary
                    ? 'bg-[#C2885B] border-[#C2885B]'
                    : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.06]'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        <HoldingsList visibleAssets={visibleAssets} onSelectAsset={setSelectedAssetDetail} />

        <RecentActivityWidget transactions={transactions} onSeeAll={() => setShowHistory(true)} />

        {copied ? <p className="text-center text-[11px] font-medium text-[#C2885B]">Address copied</p> : null}
      </div>

      <Suspense fallback={null}>
        {selectedAssetDetail ? (
          <AssetDetailModal
            selectedAssetKey={selectedAssetDetail}
            visibleAssets={visibleAssets}
            transactions={transactions}
            isHistoryLoading={isHistoryLoading}
            onClose={() => setSelectedAssetDetail(null)}
            onSend={(assetKey) => {
              setSelectedAssetDetail(null);
              openSendModal({ presetAssetKey: assetKey });
            }}
            onReceive={() => {
              setSelectedAssetDetail(null);
              openRequestModal();
            }}
            onRefreshHistory={() => void refreshTransactionHistory()}
          />
        ) : null}

        {showHistory ? (
          <TransactionHistoryModal
            transactions={transactions}
            activeChainKey={activeChainKey}
            isHistoryLoading={isHistoryLoading}
            historyError={historyError}
            onRefresh={() => void refreshTransactionHistory()}
            onClose={() => setShowHistory(false)}
          />
        ) : null}

        {showSettings ? (
          <SettingsModal
            accounts={accounts}
            activeAccountIndex={activeAccountIndex}
            hasSessionSeed={hasSessionSeed}
            addAccountHint={addAccountHint}
            addAccountError={addAccountError}
            isAddingAccount={isAddingAccount}
            onClose={() => setShowSettings(false)}
            onOpenContacts={() => {
              setShowSettings(false);
              setShowContacts(true);
            }}
            onSwitchAccount={handleSwitchAccountClick}
            onRenameAccount={handleRenameAccount}
            onRemoveAccount={handleRemoveAccountConfirm}
            onAddAccount={() => void handleAddAccount()}
            onRemoveWallet={handleRemoveWallet}
          />
        ) : null}

        {showReceive ? (
          <ReceiveModal
            address={address}
            copied={copied}
            onCopyAddress={copyAddress}
            onClose={() => setShowReceive(false)}
          />
        ) : null}

        {showRequest ? (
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
            onClose={handleCloseRequestModal}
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
              setCopied(true);
              setRequestLinkCopied(true);
              window.setTimeout(() => setCopied(false), 1300);
              window.setTimeout(() => setRequestLinkCopied(false), 1300);
            }}
          />
        ) : null}

        {showScanner ? (
          <ScannerModal
            videoRef={videoRef}
            scannerSuccess={scannerSuccess}
            scannerError={scannerError}
            onClose={() => setShowScanner(false)}
          />
        ) : null}

        {showContacts ? (
          <ContactsModal
            contacts={contacts}
            addContactInput={addContactInput}
            addContactLabel={addContactLabel}
            addContactError={addContactError}
            addContactStatus={addContactStatus}
            onChangeAddContactInput={(value) => {
              setAddContactInput(value);
              if (addContactError) {
                setAddContactError(null);
              }
            }}
            onChangeAddContactLabel={setAddContactLabel}
            onAddContact={() => void handleAddContact()}
            onSelectContact={(contactAddress) => {
              setSendAddress(contactAddress);
              setResolvedSendAddress(contactAddress);
              setRecipientResolutionStatus('idle');
              validateSendRecipient(contactAddress);
              setShowContacts(false);
            }}
            onRemoveContact={(contactAddress) => {
              setContacts(removeContact(contactAddress));
            }}
            onClose={() => setShowContacts(false)}
          />
        ) : null}

        {showSend ? (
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
            onClose={handleCloseSendModal}
            onChangeAsset={(key) => {
              setSendAssetKey(key);
              setSendAmountError('');
            }}
            onChangeAddress={(value) => {
              setSendAddress(value);
              setResolvedSendAddress(null);
              setResolvedArcHandle(null);
              setRecipientResolutionStatus('idle');
              setContactLabelDraft('');
              validateSendRecipient(value);
            }}
            onSelectContact={(contactAddress) => {
              setSendAddress(contactAddress);
              setResolvedSendAddress(contactAddress);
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
            onSend={() => void handleSend()}
          />
        ) : null}

        {showSwap ? (
          <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#08090D]/95 px-4">
            <div className="w-full max-w-md rounded-xl surface-with-border p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold">Swap</h3>
                <button onClick={() => setShowSwap(false)} className="text-sm text-[#A1A1AA]">Close</button>
              </div>
              <div className="mt-6 space-y-4">
                <Swap
                  provider={provider}
                  wallet={wallet}
                  assetBalances={assetBalances}
                  tokenAssets={tokenAssets}
                  onSwapSuccess={() => setShowSwap(false)}
                  chainKey={activeChainKey}
                />
              </div>
            </div>
          </div>
        ) : null}
      </Suspense>

      <BottomNavigation
        showContacts={showContacts}
        setShowContacts={setShowContacts}
        showScanner={showScanner}
        setShowScanner={setShowScanner}
        showSettings={showSettings}
        setShowSettings={setShowSettings}
      />
    </div>
  );
}

export default App;