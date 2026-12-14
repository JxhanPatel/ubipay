import { useState, useRef, useEffect, memo } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowUpDown, ChevronDown, CheckCircle2, Loader2, AlertTriangle, Clock } from 'lucide-react';
import { ethers } from 'ethers';
import { getSwapQuote, buildSwapTransactionPlan, buildTokenApprovalPlan, validateSwapAmount, getTokenAddress, UNISWAP_V3_ROUTER_ABI, UNISWAP_V3_ROUTER_ADDRESS, ERC20_ALLOWANCE_ABI, DEFAULT_SLIPPAGE_TOLERANCE, SWAP_DEADLINE_SECONDS } from '../features/swap/swap';
import { estimateNetworkFee } from '../features/send/networkFee';
import { getChainConfig } from '../config/chains';
import { formatGasFeeUsdc } from '../features/gas/gasEstimate';
import { formatUsd, getAssetUsdValue, getAssetDecimals } from '../features/balance/balance';
import { TokenIcon } from './ui/TokenIcon';

type AssetOption = {
  key: string;
  symbol: string;
  balance: string;
  decimals?: number;
};

type SwapProps = {
  provider: any;
  wallet: any;
  assetBalances: AssetOption[];
  tokenAssets: AssetOption[];
  onSwapSuccess?: () => void;
  chainKey?: string;
};

export const Swap = memo(function Swap({ provider, wallet, assetBalances, tokenAssets, onSwapSuccess, chainKey = 'arc-testnet' }: SwapProps) {
  type ActionStage = 'get-quote' | 'review' | 'swap';

  // Maps raw ethers/fetch errors to user-friendly messages. A raw
  // "Failed to fetch" from an unreachable RPC is useless to a user —
  // surface a clear, actionable message instead.
  const friendlySwapError = (err: unknown): string => {
    const message = err instanceof Error ? err.message : String(err ?? '');
    const lower = message.toLowerCase();
    if (
      lower.includes('failed to fetch') ||
      lower.includes('network error') ||
      lower.includes('fetch failed') ||
      lower.includes('rpc') ||
      lower.includes('network') ||
      lower.includes('connection')
    ) {
      return `Network error — could not reach the ${getChainConfig(chainKey)?.name ?? 'network'} RPC. Check your connection and try again.`;
    }
    return message || 'Swap failed';
  };

  type SwapStatus = 'idle' | 'processing' | 'success' | 'failed';

  const [fromToken, setFromToken] = useState('USDC');
  const [toToken, setToToken] = useState('EURC');
  const [amount, setAmount] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [actionStage, setActionStage] = useState<ActionStage>('get-quote');
  const [quote, setQuote] = useState<{ from: string; inputAmount: string; outputAmount: string; rate: string; deadline?: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState<'from' | 'to' | null>(null);
  const [swapStatus, setSwapStatus] = useState<SwapStatus>('idle');
  
  // Gas fee estimation states
  const [gasFeeUsdc, setGasFeeUsdc] = useState<string | null>(null);
  const [isEstimatingGasFee, setIsEstimatingGasFee] = useState(false);
  const [gasFeeError, setGasFeeError] = useState<string | null>(null);
  const [gasFeeWarning, setGasFeeWarning] = useState<string | null>(null);

  // State to store dropdown positions for portal rendering
  const [dropdownPositions, setDropdownPositions] = useState<Record<'from' | 'to', { x: number; y: number; width: number } | null>>({
    from: null,
    to: null
  });

  const fromDropdownRef = useRef<HTMLDivElement>(null);
  const toDropdownRef = useRef<HTMLDivElement>(null);
  const gasGenerationRef = useRef(0);

  // Swap (Uniswap router-based) is only live on Arc Testnet. On Aevum Testnet
  // there is no swap router/liquidity configured yet, so surface a coming-soon
  // state instead of presenting a broken form.
  const activeChain = getChainConfig(chainKey ?? 'arc-testnet');
  const isSwapComingSoon = activeChain?.id === 'aevum-testnet';

  // Update dropdown positions when refs change or open state changes
  useEffect(() => {
    const updatePosition = (type: 'from' | 'to') => {
      const ref = type === 'from' ? fromDropdownRef : toDropdownRef;
      if (ref.current && openDropdown === type) {
        const rect = ref.current.getBoundingClientRect();
        const width = Math.max(rect.width, 240);
        const maxAvailableWidth = window.innerWidth - 16;
        const clampedWidth = width > maxAvailableWidth ? maxAvailableWidth : width;
        const height = rect.height;
        const x = Math.min(rect.left, window.innerWidth - clampedWidth - 8);
        const y = Math.min(rect.bottom, window.innerHeight - height - 8);
        setDropdownPositions(prev => ({
          ...prev,
          [type]: { x, y, width: clampedWidth }
        }));
      } else if (openDropdown !== type) {
        // Clear position when dropdown is closed
        setDropdownPositions(prev => ({
          ...prev,
          [type]: null
        }));
      }
    };

    // Always update both positions when openDropdown changes
    updatePosition('from');
    updatePosition('to');
  }, [openDropdown, fromDropdownRef, toDropdownRef]);

  // Update positions on window resize or scroll
  useEffect(() => {
    if (!openDropdown) return;
    let frame = 0;

    const update = () => {
      const ref = openDropdown === 'from' ? fromDropdownRef : toDropdownRef;
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const width = Math.min(Math.max(rect.width, 240), window.innerWidth - 16);
      const x = Math.min(rect.left, window.innerWidth - width - 8);
      const y = Math.min(rect.bottom, window.innerHeight - rect.height - 8);
      setDropdownPositions((prev) => ({
        ...prev,
        [openDropdown]: { x, y, width },
      }));
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };

    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule);
    };
  }, [openDropdown]);

  // Combine all assets for dropdown display, deduplicating by symbol
  const seen = new Set<string>();
  const combinedAssets: AssetOption[] = [];

  // Helper to add an asset if its symbol hasn't been seen yet
  const addIfUnique = (asset: AssetOption) => {
    if (!seen.has(asset.symbol)) {
      seen.add(asset.symbol);
      combinedAssets.push(asset);
    }
  };

  // Format balance to 2 decimal places
  const formatBalance = (balance: string | undefined): string => {
    if (balance === undefined || balance === '') return '0.00';
    const num = Number(balance);
    if (isNaN(num)) return '0.00';
    return num.toFixed(2);
  };

  // Add USDC first if present in assetBalances
  const usdcFromBalances = assetBalances.find((a) => a.symbol === 'USDC');
  if (usdcFromBalances) addIfUnique(usdcFromBalances);

  // Add remaining tokens from assetBalances (skip USDC since we handled it)
  for (const asset of assetBalances) {
    if (asset.symbol !== 'USDC') addIfUnique(asset);
  }

  // Add tokens from tokenAssets that haven't been seen yet
  for (const asset of tokenAssets) {
    if (asset.symbol !== 'USDC') addIfUnique(asset);
  }

  // Ensure all supported tokens are present (fill in missing ones)
  const SUPPORTED_TOKENS = ['USDC', 'EURC'] as const;
  for (const symbol of SUPPORTED_TOKENS) {
    if (!seen.has(symbol)) {
      // Find the asset from either source
      const existing = assetBalances.find((a) => a.symbol === symbol) || tokenAssets.find((a) => a.symbol === symbol);
      if (existing) addIfUnique(existing);
    }
  }

  const assetOptions: AssetOption[] = combinedAssets.filter(a => a.symbol !== 'cirBTC');

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;

      // If the click is inside a dropdown option (rendered via portal), do not close.
      // The option's own onClick will handle selection and closing.
      if (target.closest?.('[role="listbox"]')) {
        return;
      }

      if (openDropdown === 'from' && fromDropdownRef.current && !fromDropdownRef.current.contains(target)) {
        setOpenDropdown(null);
      }
      if (openDropdown === 'to' && toDropdownRef.current && !toDropdownRef.current.contains(target)) {
        setOpenDropdown(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openDropdown]);

  // UX-12: the review stage rests until the user taps Swap. No auto-advance,
  // and a failed swap is never auto-dismissed — Retry/Dismiss are explicit.

  // A quote commits to its input amount, so amount edits do not trigger gas
  // work. Editing the amount invalidates the quote in updateAmount().
  useEffect(() => {
    if (quote && wallet?.address) {
      void estimateGasFee();
    } else {
      setGasFeeUsdc(null);
      setGasFeeError(null);
    }
  }, [quote, fromToken, toToken, wallet?.address]);

  // Prevent selecting the same token for both from and to
  const canSelectFrom = (token: string) => token !== toToken;
  const canSelectTo = (token: string) => token !== fromToken;

  const getTokenBalance = (symbol: string): string => {
    const asset = assetBalances.find((a) => a.symbol === symbol);
    if (asset) return asset.balance;
    const token = tokenAssets.find((a) => a.symbol === symbol);
    return token?.balance ?? '0';
  };

  const getTokenOption = (symbol: string): AssetOption | undefined => {
    const asset = assetBalances.find((a) => a.symbol === symbol);
    if (asset) return asset;
    return tokenAssets.find((a) => a.symbol === symbol);
  };

  const updateAmount = (value: string) => {
    setAmount(value);
    setQuote(null);
    setActionStage('get-quote');
    setGasFeeUsdc(null);
    setGasFeeError(null);
    setGasFeeWarning(null);
  };

  const handleGetQuote = async () => {
    setIsLoading(true);
    setError(null);
    setSwapStatus('idle');
    try {
      validateSwapAmount(amount, fromToken, getTokenBalance(fromToken));
      const result = await getSwapQuote(fromToken, toToken, amount, { provider });
      setQuote({ from: fromToken, inputAmount: result.inputAmount, outputAmount: result.outputAmount, rate: result.rate });
      setActionStage('review'); // Transition to review stage after getting quote
    } catch (e: any) {
      setError(friendlySwapError(e));
    } finally {
      setIsLoading(false);
    }
  };

  // UX-12: after "Get quote" the component rests on the review stage, which
  // shows the quote panel and a Swap button that executes. Nothing auto-advances.
  const handleBackToAmount = () => {
    setActionStage('get-quote');
    setQuote(null);
    setSwapStatus('idle');
    setError(null);
  };

  // Fallback gas limit for swaps when gas estimation fails (e.g., missing revert data)
  const DEFAULT_SWAP_GAS_LIMIT = 250000n;

  const estimateGasFee = async () => {
    if (!quote) return;
    const generation = ++gasGenerationRef.current;

    setIsEstimatingGasFee(true);
    setGasFeeError(null);
    setGasFeeWarning(null);

    try {
      const plan = buildSwapTransactionPlan(quote, wallet.address || '0x');
      const routerInterface = new ethers.Interface(UNISWAP_V3_ROUTER_ABI);
      const fromTokenAddress = getTokenAddress(fromToken);
      const toTokenAddress = getTokenAddress(toToken);
      const path = [fromTokenAddress, toTokenAddress];
      const inputAmount = ethers.parseUnits(quote.inputAmount, getAssetDecimals(fromToken));
      const amountOutMinimum = ethers.parseUnits(quote.outputAmount, getAssetDecimals(toToken));
      const deadline = quote.deadline || (Math.floor(Date.now() / 1000) + SWAP_DEADLINE_SECONDS);
      const calldata = routerInterface.encodeFunctionData('swapExactTokensForTokens', [
        inputAmount,
        amountOutMinimum,
        path,
        wallet.address || '0x',
        deadline,
      ]);

      const { gasLimit, gasPrice } = await estimateNetworkFee({
        estimateGas: async () => {
          try {
            return await provider.estimateGas({
              from: wallet.address || '0x',
              to: plan.router,
              data: calldata,
            });
          } catch (err) {
            const error = err as any;
            if (error?.code === 'CALL_EXCEPTION' && error?.message?.includes('missing revert data')) {
              if (generation === gasGenerationRef.current) {
                setGasFeeWarning('Gas estimation unavailable — using default estimate');
              }
              return DEFAULT_SWAP_GAS_LIMIT;
            }
            throw err;
          }
        },
        getFeeData: () => provider.getFeeData(),
      });

      if (generation !== gasGenerationRef.current) return;
      setGasFeeUsdc(formatGasFeeUsdc(gasLimit, gasPrice));
    } catch (err) {
      if (generation !== gasGenerationRef.current) return;
      setGasFeeError(friendlySwapError(err) || 'Gas estimation failed');
    } finally {
      if (generation === gasGenerationRef.current) {
        setIsEstimatingGasFee(false);
      }
    }
  };

  const handleTokenSwap = () => {
    // Swap fromToken and toToken
    const temp = fromToken;
    setFromToken(toToken);
    setToToken(temp as 'USDC' | 'EURC');
    // Clear any existing quote and error states
    setQuote(null);
    setError(null);
    setActionStage('get-quote'); // Reset to initial stage
    setSwapStatus('idle');
  };

  const handleSwap = async () => {
    if (!quote) return;

    setIsLoading(true);
    setError(null);
    setSwapStatus('processing');

    try {
      validateSwapAmount(amount, fromToken, getTokenBalance(fromToken));
    } catch (e: any) {
      setError(e.message || 'Invalid swap amount');
      setIsLoading(false);
      return;
    }

    if (!wallet?.address) {
      setError('Wallet not connected');
      setIsLoading(false);
      return;
    }

    if (!onSwapSuccess) {
      setError('Swap callback not available');
      setIsLoading(false);
      return;
    }

    try {
      // Read allowance first so a swap does not send a redundant approval.
      const approvalToken = new ethers.Contract(
        getTokenAddress(fromToken),
        ERC20_ALLOWANCE_ABI,
        provider,
      );
      const currentAllowance = await approvalToken.allowance(
        wallet.address,
        UNISWAP_V3_ROUTER_ADDRESS,
      ) as bigint;
      const approvalPlan = buildTokenApprovalPlan(
        fromToken,
        wallet.address,
        quote.inputAmount,
        currentAllowance,
      );

      if (approvalPlan) {
        const approveInterface = new ethers.Interface(ERC20_ALLOWANCE_ABI);
        const approvalCalldata = approveInterface.encodeFunctionData('approve', [
          approvalPlan.spender,
          BigInt(approvalPlan.amount),
        ]);

        const approvalTx = await wallet.sendTransaction({
          to: approvalPlan.tokenAddress,
          data: approvalCalldata,
          value: 0n,
        });
        await approvalTx.wait();
      }

      // Build the swap transaction (Uniswap V2)
      const tokensFrom = getTokenAddress(fromToken);
      const tokensTo = getTokenAddress(toToken);
      
      // Check if user has enough USDC balance (getTokenBalance returns string)
      const usdcBalance = getTokenBalance(fromToken);
      if (Number(usdcBalance) <= 0) {
        setError('Insufficient USDC balance to perform swap.');
        setIsLoading(false);
        return;
      }

      const path = [tokensFrom, tokensTo];

      const amountIn = ethers.parseUnits(quote.inputAmount, getAssetDecimals(fromToken));
      const amountOutMinimum = ethers.parseUnits(quote.outputAmount, getAssetDecimals(toToken));
      if (amountOutMinimum <= 0n) {
        throw new Error('Unable to determine a positive swap output; check pool liquidity.');
      }

      const recipients = wallet.address;
      const deadline = quote.deadline ?? (Math.floor(Date.now() / 1000) + SWAP_DEADLINE_SECONDS);

      const routerInterface = new ethers.Interface(UNISWAP_V3_ROUTER_ABI);
      const calldata = routerInterface.encodeFunctionData('swapExactTokensForTokens', [
        amountIn,
        amountOutMinimum,
        path,
        recipients,
        deadline,
      ]);

      const tx = await wallet.sendTransaction({
        to: UNISWAP_V3_ROUTER_ADDRESS,
        data: calldata,
        value: 0n,
      });
      await tx.wait();

      // onSwapSuccess(); // called on Done button click only
      setSwapStatus('success');
    } catch (e: any) {
      setError(friendlySwapError(e));
      setSwapStatus('failed');
    } finally {
      setIsLoading(false);
    }
  };

  const isFromSelected = (symbol: string) => fromToken === symbol;
  const isToSelected = (symbol: string) => toToken === symbol;

  // Coming Soon — swap execution is not live on Aevum Testnet yet (no swap
  // router/liquidity configured for the QDay token set). Render a friendly
  // placeholder instead of the swap form until it ships.
  if (isSwapComingSoon) {
    const comingSoonChainName = activeChain?.shortName ?? activeChain?.name ?? 'this network';
    return (
      <div className="swap-modal">
        <div className="send-card rounded-[var(--radius-card)] surface-with-border p-4">
          <div className="flex flex-col items-center text-center py-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[color:var(--accent)]/30 bg-[color:var(--accent)]/10">
              <Clock className="h-6 w-6 text-[color:var(--accent)]" />
            </div>
            <p className="mt-4 text-sm font-medium text-[color:var(--ink)]">Coming Soon</p>
            <p className="mt-2 text-xs leading-relaxed text-[color:var(--ink-2)] max-w-[260px]">
              Swaps on {comingSoonChainName} aren't live yet.
            </p>
            <p className="mt-3 text-[11px] text-[color:var(--ink-3)]">
              Check back soon to start swapping on {comingSoonChainName}.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="swap-modal">
      {/* --- Send Card --- */}
      <div className="send-card mb-4 rounded-[var(--radius-card)] surface-with-border p-4">
        <label htmlFor="swap-amount" className="text-xs font-medium text-[color:var(--ink-2)] mb-3 block">Send</label>

        <div className="flex items-end gap-3">
          {/* Amount input on left */}
          <div className="min-w-0 flex-1">
            <input
              id="swap-amount"
              name="amount"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              spellCheck={false}
              placeholder="0.0"
              value={amount}
              onChange={(e) => updateAmount(e.target.value)}
              className="min-w-0 w-full bg-transparent text-3xl font-display font-medium text-[color:var(--ink)] placeholder:text-[color:var(--ink-3)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
            />
            <p className="mt-1 text-xs tabular-nums text-[color:var(--ink-2)]">
              Balance: {formatBalance(getTokenBalance(fromToken))} <span translate="no">{fromToken}</span>
            </p>
            <div className="mt-1 flex items-center gap-1 text-sm text-[color:var(--ink-2)]">
              {amount && !isNaN(Number(amount)) ? (
                <>
                  {(() => {
                    const usdValue = getAssetUsdValue(fromToken, amount);
                    if (usdValue === null || !Number.isFinite(usdValue)) return '$--';
                    return `≈ ${formatUsd(usdValue)}`;
                  })()}
                  <span className="mb-1 text-xs">↓</span>
                </>
              ) : (
                '≈ $0.00'
              )}
            </div>
          </div>

          {/* Token selector on right */}
          <div ref={fromDropdownRef} className="relative">
            <button
              type="button"
              className="group flex items-center gap-2 rounded-full border border-white/[0.06] bg-[color:var(--raised)] px-3 py-2 transition-colors duration-200 hover:border-[color:var(--accent)]/30 hover:bg-[color:var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
              onClick={() => setOpenDropdown(openDropdown === 'from' ? null : 'from')}
              aria-label={`From: ${fromToken}`}
              aria-haspopup="listbox"
              aria-expanded={openDropdown === 'from'}
            >
              <TokenIcon symbol={fromToken} size={24} className="h-6 w-6" />
              <span className="text-sm font-medium text-[color:var(--ink)]">{fromToken}</span>
              <ChevronDown className="h-3 w-3 text-[color:var(--accent)] opacity-70" />
            </button>

            {/* Dropdown rendered via portal to avoid clipping */}
            {openDropdown === 'from' && (
              createPortal(
                <div
                  role="listbox"
                  aria-label="From token options"
                  style={{
                    position: 'fixed',
                    zIndex: 50,
                    left: dropdownPositions.from?.x ?? 0,
                    top: dropdownPositions.from?.y ?? 0,
                    width: dropdownPositions.from?.width ?? 0,
                    minWidth: 240,
                  }}
                  className="max-h-[90vh] sm:max-h-72 overflow-y-auto overflow-x-hidden rounded-[var(--radius-control)] surface-with-border p-1"
                >
                  {assetOptions.map((option) => {
                    const isSelected = isFromSelected(option.symbol);
                    const isZero = Number(option.balance ?? 0) <= 0;
                    const canSelect = canSelectFrom(option.symbol);
                    return (
                      <button
                        key={option.key}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        aria-label={`${option.symbol}, ${formatBalance(option.balance ?? '0')} available`}
                        onClick={() => {
                          if (canSelect) {
                            setFromToken(option.symbol as 'USDC' | 'EURC' | 'cirBTC');
                            setOpenDropdown(null);
                          }
                        }}
                        disabled={!canSelect}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-fast ${
                          isSelected ? 'bg-[color:var(--accent)]/10' : 'hover:bg-white/[0.04]'
                        } ${!canSelect ? 'opacity-60 cursor-not-allowed' : ''}`}
                      >
                        <TokenIcon symbol={option.symbol} size={32} className="h-8 w-8" />
                        <div className="min-w-0 flex-1">
                          <span className={`block text-sm font-medium truncate ${isZero ? 'text-[color:var(--ink-2)]' : 'text-[color:var(--ink)]'}`}>
                            {option.symbol}
                          </span>
                          <span className={`block text-[11px] font-variant-numeric-tabular ${isZero ? 'text-[color:var(--ink-3)]' : 'text-[color:var(--ink-2)]'}`}>
                            {formatBalance(option.balance ?? '0')} available
                          </span>
                        </div>
                        {isSelected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[color:var(--accent)]" />}
                      </button>
                    );
                  })}
                </div>,
                document.body
              )
            )}
          </div>
        </div>
                  {/* Percentage options */}
            <div className="mt-3 grid grid-cols-4 gap-2">
              {(() => {
                const balanceStr = getTokenBalance(fromToken);
                const balanceNum = Number(balanceStr || '0');
                const pct = (frac: number) => String(parseFloat((balanceNum * frac).toFixed(6)));
                const options = [
                  { label: '25%', value: pct(0.25) },
                  { label: '50%', value: pct(0.5) },
                  { label: '75%', value: pct(0.75) },
                  { label: 'Max', value: balanceStr || '0' },
                ];
                return options.map(({ label, value }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => updateAmount(value)}
                    disabled={balanceNum <= 0}
                    className="focus-ring min-h-9 rounded-[var(--radius-control)] border border-white/10 bg-[color:var(--raised)] px-2.5 py-1.5 text-xs font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/30 hover:text-[color:var(--ink)] disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.96]"
                  >
                    {label}
                  </button>
                ));
              })()}
            </div>
        </div>

      {/* --- Center Divider (Swap Direction) --- */}
      <div className="my-4 flex justify-center">
        <button
          onClick={handleTokenSwap}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.06] bg-[color:var(--raised)] transition-colors duration-200 hover:border-[color:var(--accent)]/50 hover:bg-[color:var(--raised)] hover:scale-105 cursor-pointer"
          aria-label="Swap tokens"
        >
          <ArrowUpDown className="h-5 w-5 text-[color:var(--accent)]" />
        </button>
      </div>

      {/* --- Receive Card --- */}
      <div className="receive-card mb-4 rounded-[var(--radius-card)] surface-with-border p-4">
        <label htmlFor="swap-output" className="text-xs font-medium text-[color:var(--ink-2)] mb-3 block">Receive</label>

        <div className="flex items-end gap-3">
          {/* Output amount on left */}
          <div className="min-w-0 flex-1">
            <input
              id="swap-output"
              name="outputAmount"
              type="text"
              inputMode="decimal"
              placeholder="0.0"
              value={quote?.outputAmount ?? ''}
              readOnly
              aria-describedby="swap-output-help"
              className="w-full bg-transparent text-3xl font-display font-medium text-[color:var(--ink)] placeholder:text-[color:var(--ink-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[color:var(--ground)]"
            />
            {/* Fiat value underneath */}
            <div id="swap-output-help" className="mt-1 flex items-center gap-1 text-sm text-[color:var(--ink-2)]">
              {quote?.outputAmount ? (
                <>
                  {(() => {
                    const usdValue = getAssetUsdValue(toToken, quote.outputAmount);
                    if (usdValue === null || !Number.isFinite(usdValue)) return '≈ $--';
                    return `≈ ${formatUsd(usdValue)}`;
                  })()}
                  <span className="mb-1 text-xs">↓</span>
                </>
              ) : (
                '≈ $0.00'
              )}
            </div>
          </div>

          {/* Token selector on right */}
          <div ref={toDropdownRef} className="relative">
            <button
              type="button"
              className="group flex items-center gap-2 rounded-full border border-white/[0.06] bg-[color:var(--raised)] px-3 py-2 transition-colors duration-200 hover:border-[color:var(--accent)]/30 hover:bg-[color:var(--raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--accent)]/40"
              onClick={() => setOpenDropdown(openDropdown === 'to' ? null : 'to')}
              aria-label={`To: ${toToken}`}
              aria-haspopup="listbox"
              aria-expanded={openDropdown === 'to'}
            >
              <TokenIcon symbol={toToken} size={24} className="h-6 w-6" />
              <span className="text-sm font-medium text-[color:var(--ink)]">{toToken}</span>
              <ChevronDown className="h-3 w-3 text-[color:var(--accent)] opacity-70" />
            </button>

            {/* Dropdown rendered via portal to avoid clipping */}
            {openDropdown === 'to' && (
              createPortal(
                <div
                  role="listbox"
                  aria-label="To token options"
                  style={{
                    position: 'fixed',
                    zIndex: 50,
                    left: dropdownPositions.to?.x ?? 0,
                    top: dropdownPositions.to?.y ?? 0,
                    width: dropdownPositions.to?.width ?? 0,
                    minWidth: 240,
                  }}
                  className="max-h-[90vh] sm:max-h-72 overflow-y-auto overflow-x-hidden rounded-[var(--radius-control)] surface-with-border p-1"
                >
                  {assetOptions.map((option) => {
                    const isSelected = isToSelected(option.symbol);
                    const isZero = Number(option.balance ?? 0) <= 0;
                    const canSelect = canSelectTo(option.symbol);
                    return (
                      <button
                        key={option.key}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        aria-label={`${option.symbol}, ${formatBalance(option.balance ?? '0')} available`}
                        onClick={() => {
                          if (canSelect) {
                            setToToken(option.symbol as 'USDC' | 'EURC' | 'cirBTC');
                            setOpenDropdown(null);
                          }
                        }}
                        disabled={!canSelect}
                        className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-fast ${
                          isSelected ? 'bg-[color:var(--accent)]/10' : 'hover:bg-white/[0.04]'
                        } ${!canSelect ? 'opacity-60 cursor-not-allowed' : ''}`}
                      >
                        <TokenIcon symbol={option.symbol} size={32} className="h-8 w-8" />
                        <div className="min-w-0 flex-1">
                          <span className={`block text-sm font-medium truncate ${isZero ? 'text-[color:var(--ink-2)]' : 'text-[color:var(--ink)]'}`}>
                            {option.symbol}
                          </span>
                          <span className={`block text-[11px] font-variant-numeric-tabular ${isZero ? 'text-[color:var(--ink-3)]' : 'text-[color:var(--ink-2)]'}`}>
                            {formatBalance(option.balance ?? '0')} available
                          </span>
                        </div>
                        {isSelected && <CheckCircle2 className="h-4 w-4 shrink-0 text-[color:var(--accent)]" />}
                      </button>
                    );
                  })}
                </div>,
                document.body
              )
            )}
          </div>
        </div>
      </div>

      {/* --- Progressive Action Button (UX-12) --- */}
      <div className="mb-4 flex gap-2">
        {actionStage === 'review' && swapStatus !== 'processing' && swapStatus !== 'success' ? (
          <button
            type="button"
            onClick={handleBackToAmount}
            className="focus-ring press-effect flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/10 bg-[color:var(--surface)] px-4 py-3 text-sm font-medium text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40 disabled:opacity-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to amount
          </button>
        ) : null}
        <button
          type="button"
          onClick={
            swapStatus === 'success'
              ? () => onSwapSuccess?.()
              : actionStage === 'get-quote'
                ? handleGetQuote
                : handleSwap
          }
          disabled={
            swapStatus === 'processing' ||
            (actionStage === 'get-quote' ? (isLoading || !amount) : isLoading || !quote || !amount)
          }
          className="focus-ring press-effect flex min-h-12 flex-1 items-center justify-center rounded-full bg-[color:var(--accent)] px-4 py-3 font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {swapStatus === 'processing' ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Swapping…
            </span>
          ) : swapStatus === 'success' ? (
            'Done'
          ) : isLoading ? (
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {actionStage === 'get-quote' ? 'Getting quote…' : 'Swapping…'}
            </span>
          ) : actionStage === 'get-quote' ? (
            'Get quote'
          ) : (
            'Swap'
          )}
        </button>
      </div>

      {/* --- Separate Success Message --- */}
      {swapStatus === 'success' && quote && (
        <div role="status" className="mb-4 rounded-[var(--radius-card)] border border-[color:var(--positive)]/40 bg-[color:var(--positive)]/10 p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[color:var(--positive)]" aria-hidden="true" />
            <div className="flex-1">
              <p className="text-sm font-medium text-[color:var(--positive)]">Swap complete</p>
              <p className="mt-1 text-xs text-[color:var(--positive)]/80">
                Swapped {quote.inputAmount} {fromToken} → {quote.outputAmount} {toToken}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* --- Separate Failed Message (persists until Retry/Dismiss — UX-12) --- */}
      {swapStatus === 'failed' && (
        <div role="alert" className="mb-4 rounded-[var(--radius-card)] border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[color:var(--negative)]" aria-hidden="true" />
            <div className="flex-1">
              <p className="text-sm font-medium text-[color:var(--negative)]">Swap failed</p>
              <p className="mt-1 text-xs text-[color:var(--negative)]/80">{error}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleSwap()}
                  disabled={isLoading}
                  className="focus-ring press-effect min-h-11 rounded-full bg-[color:var(--accent)] px-4 py-2 text-sm font-medium text-[color:var(--accent-ink)] transition-colors hover:bg-[color:var(--accent-hover)] disabled:opacity-50"
                >
                  Retry swap
                </button>
                <button
                  type="button"
                  onClick={() => { setSwapStatus('idle'); setError(null); }}
                  className="focus-ring min-h-11 rounded-full border border-white/10 px-4 py-2 text-sm text-[color:var(--ink)] transition-colors hover:border-[color:var(--accent)]/40"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- Quote & Exchange Rate --- */}
      {quote && (
        <div className="mb-3 rounded-[var(--radius-card)] border border-white/[0.06] bg-[color:var(--raised)] p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[color:var(--ink-2)]">Network fee ({activeChain?.nativeCurrency?.symbol ?? 'USDC'})</span>
            <div className="flex flex-col items-end">
              <span className="font-medium text-[color:var(--ink)]">
                {isEstimatingGasFee ? 'Estimating…' : gasFeeError ? 'Unable to estimate' : gasFeeUsdc}
              </span>
              {gasFeeWarning && (
                <span className="text-xs text-[color:var(--accent)] mt-0.5">{gasFeeWarning}</span>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm pt-3">
            <span className="text-[color:var(--ink-2)]">Exchange Rate</span>
            <span className="font-medium text-[color:var(--ink)]">1 {fromToken} ≈ {quote.rate} {toToken}</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-sm pt-3">
            <span className="text-[color:var(--ink-2)]">Estimated Output</span>
            <div className="text-right">
              <span className="font-medium text-[color:var(--ink)]">{quote.outputAmount} {toToken}</span>
              <span className="ml-2 text-xs text-[color:var(--ink-2)]">{(() => {
                const usdValue = getAssetUsdValue(toToken, quote.outputAmount);
                if (usdValue === null || !Number.isFinite(usdValue)) return '≈ $--';
                return `≈ ${formatUsd(usdValue)}`;
              })()}</span>
            </div>
          </div>
        </div>
      )}

      {/* --- Error Display --- */}
      {error && swapStatus !== 'failed' && (
        <div role="alert" className="mt-4 rounded-[var(--radius-card)] border border-[color:var(--negative)]/40 bg-[color:var(--negative)]/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[color:var(--negative)]" aria-hidden="true" />
            <div className="flex-1">
              <p className="text-sm font-medium text-[color:var(--negative)]">Swap error</p>
              <p className="mt-1 text-xs text-[color:var(--negative)]/80">{error}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

export default Swap;