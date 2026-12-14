import { Component, Suspense, lazy, useRef, useState, type ReactNode } from 'react';
import { PasscodePad } from './components/dashboard/PasscodePad';
import { getVaultFromStorage, parseVaultPayload } from './lib/pinVault';
import { getActiveAccountIndex, getKeystoreForAccount } from './features/accounts/AccountStore';
import type { WalletRuntimeSetupAction } from './WalletRuntime';

const SetupScreen = lazy(() => import('./components/modals/SetupScreen'));
const WalletRuntime = lazy(() => import('./WalletRuntime'));

const LEGACY_KEYSTORE_KEY = 'arc_wallet_keystore';

const hasStoredWallet = (): boolean => {
  try {
    if (parseVaultPayload(getVaultFromStorage() ?? '')) return true;
    if (getKeystoreForAccount(getActiveAccountIndex())) return true;
    return localStorage.getItem(LEGACY_KEYSTORE_KEY) !== null;
  } catch {
    return false;
  }
};

const RuntimeFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-[color:var(--ground)] text-sm text-[color:var(--ink-2)]">
    Loading secure wallet…
  </div>
);

class RuntimeErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[color:var(--ground)] px-4 text-center">
          <p className="text-sm text-[color:var(--ink)]">The wallet could not be loaded.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-[color:var(--ink)]"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [hasWallet] = useState(hasStoredWallet);
  const [runtimeRequested, setRuntimeRequested] = useState(false);
  const bootstrapPinRef = useRef<string>();
  const setupActionRef = useRef<WalletRuntimeSetupAction | null>(null);
  const [importInput, setImportInput] = useState('');

  if (runtimeRequested) {
    return (
      <RuntimeErrorBoundary>
        <Suspense fallback={<RuntimeFallback />}>
          <WalletRuntime
            bootstrapPin={bootstrapPinRef.current}
            initialSetupAction={setupActionRef.current}
            onBootstrapPinConsumed={() => {
              bootstrapPinRef.current = undefined;
            }}
            onSetupActionConsumed={() => {
              setupActionRef.current = null;
            }}
          />
        </Suspense>
      </RuntimeErrorBoundary>
    );
  }

  if (hasWallet) {
    return (
      <PasscodePad
        mode="unlock"
        onComplete={(pin) => {
          bootstrapPinRef.current = pin;
          setRuntimeRequested(true);
        }}
      />
    );
  }

  return (
    <Suspense fallback={<RuntimeFallback />}>
      <SetupScreen
        isLoading={false}
        isProcessing={false}
        importInput={importInput}
        setImportInput={setImportInput}
        error={null}
        onCreateWallet={() => {
          setupActionRef.current = { type: 'create' };
          setRuntimeRequested(true);
        }}
        onImportWallet={() => {
          setupActionRef.current = { type: 'import', input: importInput };
          setRuntimeRequested(true);
        }}
        onTryTestWallet={() => {
          setupActionRef.current = { type: 'test' };
          setRuntimeRequested(true);
        }}
      />
    </Suspense>
  );
}

export default App;