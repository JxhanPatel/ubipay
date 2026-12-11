import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import logoUrl from './assets/logo.webp';
import {
  filterNonZeroAssetBalances,
  formatDisplayBalance,
  getAssetDecimals,
  getAssetUsdValue,
} from './features/balance/balance';
import { useWalletData } from './features/wallet/useWalletData';
import type { SendExecutionPayload, SendPreset } from './features/send/SendFlow';
import { clearTransactionDetailCache } from './features/app/transactionHistory';
import {
  type Contact,
  getContacts,
  removeContact,
  saveContact,
} from './features/contacts/contacts';
import { resolveArcName, resolveArcNameReverse, clearArcNameCache } from './lib/arcName';
import {
  decryptPrivateKey,
  encryptPrivateKey,
  encryptSeedPhrase,
  getVaultFromStorage,
  parseVaultPayload,
  removeSeedVaultFromStorage,
  removeVaultFromStorage,
  serializeVaultPayload,
  setSeedVaultInStorage,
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
  decryptSessionSeedFromVault,
  getActiveAccountIndex,
  getAddAccountUnavailableReason,
  getKeystoreForAccount,
  getSessionSeed,
  getStoredAccountsMeta,
  migrateLegacyKeystoreToIndexZero,
  removeAccount,
  removeAllAccountData,
  renameAccount,
  saveAccountsMeta,
  setActiveAccountIndex,
  setKeystoreForAccount,
  setSessionSeed,
  type AccountMeta,
} from './features/accounts/accounts';
import { getChainConfig } from './config/chains';
import { cancelFetch, isLatestRefresh, resetNativeAssetPlaceholder } from './utils/fetchUtils';
import { PasscodePad } from './components/dashboard/PasscodePad';
import { NetworkSwitcher } from './components/ui/NetworkSwitcher';
import { AccountMenu } from './components/dashboard/AccountMenu';
import { HoldingsList } from './components/dashboard/HoldingsList';
import { RecentActivityWidget } from './components/dashboard/RecentActivityWidget';
import { BottomNavigation } from './components/layout/BottomNavigation';
import {
  ARC_CHAIN_ID,
  ARC_EXPLORER_API_URL,
  ARC_RPC_URL,
  NATIVE_VALUE_DECIMALS,
  getExplorerUrlForChain,
  isValidPrivateKey,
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

// Lazy-loaded heavy components and modals (bundle-dynamic-imports)
const Swap = lazy(() => import('./components/Swap'));
const SetupScreen = lazy(() => import('./components/modals/SetupScreen'));
const MnemonicReveal = lazy(() => import('./components/modals/MnemonicReveal'));
const AssetDetailModal = lazy(() => import('./components/modals/AssetDetailModal'));
const TransactionHistoryModal = lazy(() => import('./components/dashboard/TransactionHistoryModal'));
const SettingsScreen = lazy(() => import('./components/dashboard/SettingsScreen'));
const ReceiveModal = lazy(() => import('./components/modals/ReceiveModal'));
const RequestFlow = lazy(() => import('./features/assets/RequestFlow'));
const ScannerModal = lazy(() => import('./components/modals/ScannerModal'));
const ContactsScreen = lazy(() => import('./features/contacts/ContactsScreen'));
const SendFlow = lazy(() => import('./features/send/SendFlow'));



export type WalletRuntimeSetupAction =
  | { type: 'create' }
  | { type: 'import'; input: string }
  | { type: 'test' };

export type WalletRuntimeProps = {
  bootstrapPin?: string;
  initialSetupAction?: WalletRuntimeSetupAction | null;
  onBootstrapPinConsumed?: () => void;
  onSetupActionConsumed?: () => void;
};

function App({
  bootstrapPin,
  initialSetupAction,
  onBootstrapPinConsumed,
  onSetupActionConsumed,
}: WalletRuntimeProps) {
  const [wallet, setWallet] = useState<ArcWallet | null>(null);
  const [importInput, setImportInput] = useState(
    initialSetupAction?.type === 'import' ? initialSetupAction.input : '',
  );
  const [showReceive, setShowReceive] = useState(false);
  const [showSend, setShowSend] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSwap, setShowSwap] = useState(false);
  const [showContacts, setShowContacts] = useState(false);

  // Settings and Contacts are full-screen siblings at the same z-index, so
  // opening one must close the other (otherwise the later-rendered screen
  // stacks on top and the toggle appears to do nothing).
  const openSettings = useCallback(() => {
    setShowContacts(false);
    setShowSettings(true);
  }, []);
  const openContacts = useCallback(() => {
    setShowSettings(false);
    setShowContacts(true);
  }, []);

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
  const {
    refreshWalletData,
    refreshTransactionHistory,
    clearWalletData,
    balance,
    isLoading,
    setIsLoading,
    assetBalances,
    tokenAssets,
    transactions,
    isHistoryLoading,
    historyError,
    error,
    setError,
    setBalance,
    setAssetBalances,
    setTokenAssets,
    setTransactions,
  } = useWalletData(wallet, activeChainKey);
  const [contacts, setContacts] = useState<Contact[]>(() => getContacts());
  const [selectedAssetDetail, setSelectedAssetDetail] = useState<string | null>(null);
  const activeChainConfig = getChainConfig(activeChainKey ?? 'arc-testnet');
  const nativeSymbol = activeChainConfig?.nativeCurrency?.symbol ?? 'USDC';
  const [txState, setTxState] = useState<'idle' | 'pending' | 'confirming' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txConfirmationTimedOut, setTxConfirmationTimedOut] = useState(false);
  const [txErrorDetail, setTxErrorDetail] = useState<string | null>(null);
  const [sendPreset, setSendPreset] = useState<SendPreset | null>(null);
  const [copied, setCopied] = useState(false);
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
    // The lightweight shell in App.tsx already collected the PIN and handed
    // it over via `bootstrapPin`; the bootstrap effect below decrypts with
    // it right after mount. Start in 'unlocking' so that first render shows
    // the loading screen instead of flashing a fresh, empty PasscodePad
    // (which 'unlock' would render) for the duration of the decrypt. A
    // failed bootstrap decrypt falls back to 'unlock' in handleUnlock.
    if (bootstrapPin) {
      return 'unlocking'; /* taste-skill-ignore: PIN-vault security state */
    }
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
      if (!wallet || !activeChainConfig?.arcNameSupported) {
        setArcIdentity(null);
        return;
      }
      try {
        const handle = await resolveArcNameReverse(wallet.address, provider);
        if (mounted) setArcIdentity(handle ?? null);
      } catch {
        if (mounted) setArcIdentity(null);
      }
    };
    void resolveIdentity();
    return () => {
      mounted = false;
    };
  }, [wallet, provider, activeChainConfig?.arcNameSupported]);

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
      clearSessionSeed();

      let decryptedWallet: ethers.Wallet;
      let seedPromise: Promise<string | null>;
      if (vaultPayload) {
        seedPromise = decryptSessionSeedFromVault(pin);
        const privateKeyValue = await decryptPrivateKey(vaultPayload, pin);
        decryptedWallet = new ethers.Wallet(privateKeyValue);
      } else {
        const activeIndex = getActiveAccountIndex();
        const keystore = getKeystoreForAccount(activeIndex) ?? getKeystoreFromStorage();
        if (!keystore) {
          throw new Error('Keystore not found');
        }

        seedPromise = decryptSessionSeedFromVault(pin);
        decryptedWallet = await decryptWallet(keystore, pin);
      }

      const connectedWallet = decryptedWallet.connect(provider);
      // The private wallet is valid. Only now commit the independently
      // decrypted seed to the unlocked session.
      const sessionMnemonic = await seedPromise;
      if (sessionMnemonic) {
        setSessionSeed(sessionMnemonic);
      }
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
      clearSessionSeed();
      // A failed bootstrap unlock started in 'unlocking' — surface the pad
      // (with the generic error) so the user can retry. No-op when the PIN
      // was typed directly on the pad, which is already in 'unlock'.
      setAppState('unlock');
      setPasscodeError('Incorrect PIN. Try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const bootstrapStartedRef = useRef(false);
  useEffect(() => {
    if (!bootstrapPin || bootstrapStartedRef.current) return;
    bootstrapStartedRef.current = true;
    onBootstrapPinConsumed?.();
    void handleUnlock(bootstrapPin);
  }, [bootstrapPin]);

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

  const setupActionStartedRef = useRef(false);
  useEffect(() => {
    if (!initialSetupAction || setupActionStartedRef.current) return;
    setupActionStartedRef.current = true;
    onSetupActionConsumed?.();
    if (initialSetupAction.type === 'create') {
      void handleCreateWallet();
    } else if (initialSetupAction.type === 'import') {
      void handleImportWallet(initialSetupAction.input);
    } else {
      handleTryTestWallet();
    }
  }, [initialSetupAction]);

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

        // Start all independent KDF/encryption work together. Nothing is
        // persisted until every required encryption has succeeded.
        const walletSource = pendingSessionSeed ? 'seed' : 'private-key';
        const [vaultPayload, keystore, seedPayload] = await Promise.all([
          encryptPrivateKey(pendingPrivateKey, pin),
          encryptWallet(pendingPrivateKey, pin),
          pendingSessionSeed
            ? encryptSeedPhrase(pendingSessionSeed, pin)
            : Promise.resolve(null),
        ]);

        setVaultInStorage(serializeVaultPayload(vaultPayload));
        setKeystoreInStorage(keystore);
        setKeystoreForAccount(0, keystore);

        if (pendingSessionSeed && seedPayload) {
          setSeedVaultInStorage(serializeVaultPayload(seedPayload));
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
    setWallet(null);
    clearWalletData();
    clearTransactionDetailCache();
    clearArcNameCache();
    setShowReceive(false);
    setShowSend(false);
    setShowRequest(false);
    setShowHistory(false);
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




  const openSendModal = (preset?: SendPreset) => {
    setSendPreset(preset ?? null);
    setTxState('idle');
    setTxHash(null);
    setTxConfirmationTimedOut(false);
    setTxErrorDetail(null);
    setError(null);
    setShowSend(true);
  };

  const handleShowHistory = useCallback(() => setShowHistory(true), []);
  const handleChainSwitch = useCallback((chainId: 'arc-testnet' | 'aevum-testnet') => {
    setActiveChain(chainId);
    try {
      localStorage.setItem('arc_wallet_active_chain_key', chainId);
    } catch {
      // Ignore storage failures.
    }
    void refreshWalletData(undefined, chainId);
  }, [refreshWalletData]);

  const copyAddress = async () => {
    if (!wallet?.address) return;
    await navigator.clipboard.writeText(wallet.address);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1300);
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

  const handleEditContactLabel = (address: string, label: string) => {
    const nextContacts = saveContact(address, label || undefined);
    setContacts(nextContacts);
  };

  const handleConfirmMnemonicSave = () => {
    setPendingMnemonic(null);
    setShowMnemonicReveal(false);
    setAppState('create-passcode');
    setPasscodeError(null);
  };

  const openRequestModal = () => setShowRequest(true);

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

  const handleScanPayload = (decodedValue: string): boolean => {
    const parsedPayload = parseScanPayload(decodedValue);
    if (!parsedPayload) {
      throw new Error("This QR code isn't a valid ArcPay link");
    }

    const preset = parsedPayload.kind === 'request'
      ? {
        recipient: parsedPayload.id,
        amount: parsedPayload.amount,
        note: parsedPayload.note,
      }
      : { recipient: parsedPayload.id };

    window.setTimeout(() => {
      setShowScanner(false);
      openSendModal(preset);
    }, 700);
    return true;
  };

  // Restores the exact pre-send balances captured before the optimistic
  // decrement — no recomputation, the snapshot values are reapplied verbatim.
  const rollbackOptimisticSend = (update: OptimisticSendUpdate) => {
    setBalance(update.snapshot.balance);
    setAssetBalances(update.snapshot.assetBalances);
    setTokenAssets(update.snapshot.tokenAssets);
  };

  const handleExecuteSend = async ({
    resolvedRecipient,
    amount,
    asset,
  }: SendExecutionPayload) => {
    if (!wallet) return;

    setTxState('pending');
    setError(null);
    setTxHash(null);
    setTxConfirmationTimedOut(false);
    setTxErrorDetail(null);

    try {
      const plan = buildSendTransactionPlan(asset, resolvedRecipient, amount, activeChainKey);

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
        : asset.decimals ?? getAssetDecimals(asset.symbol);

      const sendOptimistic = createOptimisticSendUpdate({
        hash: txHashValue,
        from: wallet.address,
        to: resolvedRecipient,
        assetKey: asset.key,
        symbol: asset.symbol,
        amount,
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

      // Save contact in background without performing storage writes inside a
      // React state updater (updaters must stay pure under StrictMode).
      const isSaved = contacts.some(
        (contact) => contact.address.toLowerCase() === resolvedRecipient.toLowerCase(),
      );
      if (!isSaved) {
        setContacts(saveContact(resolvedRecipient));
      }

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
    if (selectedAssetDetail && transactions.length === 0 && !isHistoryLoading) {
      void refreshTransactionHistory();
    }
  }, [selectedAssetDetail]);

  const handleCloseSendModal = useCallback(() => {
    setShowSend(false);
    setShowContacts(false);
  }, []);

  const handleRemoveWallet = useCallback(() => {
    removeAllAccountData();
    localStorage.removeItem(STORAGE_KEY_LEGACY);
    removeKeystoreFromStorage();
    removeVaultFromStorage();
    removeSeedVaultFromStorage();
    setWallet(null);
    clearWalletData();
    clearTransactionDetailCache();
    clearArcNameCache();
    setShowReceive(false);
    setShowSend(false);
    setShowRequest(false);
    setShowHistory(false);
    setShowSettings(false);
    setTxHash(null);
    setTxState('idle');
    setAppState('setup');
    clearSessionSeed();
    setHasSessionSeed(false);
    setAddAccountHint(null);
    setPendingSessionSeed(null);
    sessionPinRef.current = '';
  }, [clearWalletData]);

  if (appState === 'unlocking') {
    // Bootstrap decrypt in progress (PIN already entered in the shell).
    // Markup/text intentionally identical to App.tsx's Suspense fallback,
    // so the chunk-load -> decrypt handoff reads as one loading state
    // instead of flashing the PIN pad in between.
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#08090D] text-sm text-[#A1A1AA]">
        Loading secure wallet…
      </div>
    );
  }

  if (appState === 'unlock') {
    return <PasscodePad mode="unlock" error={passcodeError} onComplete={handlePasscodeComplete} isBusy={isProcessing} />;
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
                onClick={() => void refreshWalletData(undefined, undefined, { force: true })}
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

        <RecentActivityWidget
          transactions={transactions}
          isHistoryLoading={isHistoryLoading}
          onSeeAll={handleShowHistory}
        />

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
          <SettingsScreen
            accounts={accounts}
            activeAccountIndex={activeAccountIndex}
            hasSessionSeed={hasSessionSeed}
            addAccountHint={addAccountHint}
            addAccountError={addAccountError}
            isAddingAccount={isAddingAccount}
            onClose={() => setShowSettings(false)}
            onOpenContacts={openContacts}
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

        {showRequest && wallet ? (
          <RequestFlow
            assetBalances={assetBalances}
            tokenAssets={tokenAssets}
            activeChainKey={activeChainKey}
            walletAddress={wallet.address}
            onClose={() => setShowRequest(false)}
          />
        ) : null}

        {showScanner ? (
          <ScannerModal
            onDecode={handleScanPayload}
            onClose={() => setShowScanner(false)}
          />
        ) : null}

        {showContacts ? (
          <ContactsScreen
            contacts={contacts}
            transactions={transactions}
            explorerUrl={getExplorerUrlForChain(activeChainKey)}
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
            onSendTo={(contactAddress) => {
              setShowContacts(false);
              openSendModal({ recipient: contactAddress });
            }}
            onRemoveContact={(contactAddress) => {
              setContacts(removeContact(contactAddress));
            }}
            onEditContactLabel={handleEditContactLabel}
            resolveArcHandle={(contactAddress) => resolveArcNameReverse(contactAddress, provider)}
            onClose={() => setShowContacts(false)}
          />
        ) : null}

        {showSend && wallet ? (
          <SendFlow
            wallet={wallet}
            provider={provider}
            activeChainKey={activeChainKey}
            nativeSymbol={nativeSymbol}
            sendAssets={sendAssets}
            contacts={contacts}
            initialPreset={sendPreset}
            txState={txState}
            txHash={txHash}
            txConfirmationTimedOut={txConfirmationTimedOut}
            txErrorDetail={txErrorDetail}
            error={error}
            onClose={handleCloseSendModal}
            onExecuteSend={(payload) => {
              void handleExecuteSend(payload);
            }}
            onContactsChange={setContacts}
            onRefreshHistory={() => void refreshTransactionHistory()}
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
        setShowContacts={(value) => (value ? openContacts() : setShowContacts(false))}
        showScanner={showScanner}
        setShowScanner={setShowScanner}
        showSettings={showSettings}
        setShowSettings={(value) => (value ? openSettings() : setShowSettings(false))}
      />
    </div>
  );
}

export default App;